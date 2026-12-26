import assert from 'node:assert/strict'
import test from 'node:test'
import { HZ, Session, type Driver } from '../src/session.ts'
import { splitRects } from '../src/positions.ts'

function advance(game: Session, ticks: number) {
  for (let i = 0; i < ticks; i++) game.tick(1 / HZ)
}

function join(game: Session, device: string) {
  const player = game.join(device)
  assert.ok(player, `${device} should be able to join`)
  return player
}

function liveMatch() {
  const game = new Session('match')
  const mint = join(game, 'pad0')
  const coral = join(game, 'pad1')
  advance(game, 3 * HZ)
  return { game, mint, coral }
}

function near(value: number, expected: number) {
  assert.ok(Math.abs(value - expected) < 1e-8, `expected ${expected}, got ${value}`)
}

// Enter a goal from just short of the whole-ball threshold in one tick.
function score(game: Session, end: 1 | -1) {
  game.ball.pos.set(0, 3, 98.6 * end)
  game.ball.vel.set(0, 0, 36 * end)
  advance(game, 1)
}

test('every viewport partition covers the canvas exactly, including odd pixels', () => {
  for (const [width, height] of [
    [1920, 1080],
    [1365, 767],
    [3441, 1441],
    [729, 1081],
  ]) {
    for (let players = 1; players <= 4; players++) {
      const views = splitRects(players, width, height)
      assert.equal(views.length, players)
      let area = 0
      for (const [i, a] of views.entries()) {
        assert.ok(Object.values(a).every(Number.isInteger))
        assert.ok(a.w > 0 && a.h > 0 && a.left >= 0 && a.top >= 0)
        assert.ok(a.left + a.w <= width && a.top + a.h <= height)
        area += a.w * a.h
        for (const b of views.slice(i + 1)) {
          assert.ok(
            a.left + a.w <= b.left ||
              b.left + b.w <= a.left ||
              a.top + a.h <= b.top ||
              b.top + b.h <= a.top,
          )
        }
      }
      assert.equal(area, width * height)
    }
  }
})

test('two players stack on normal displays and sit side by side on ultrawide displays', () => {
  assert.deepEqual(
    splitRects(2, 1800, 800).map((r) => [r.left, r.top]),
    [
      [0, 0],
      [0, 400],
    ],
  )
  assert.deepEqual(
    splitRects(2, 3441, 1440).map((r) => [r.left, r.top]),
    [
      [0, 0],
      [1720, 0],
    ],
  )
  assert.deepEqual(splitRects(3, 1365, 767), [
    { left: 0, top: 0, w: 1365, h: 383 },
    { left: 0, top: 383, w: 682, h: 384 },
    { left: 682, top: 383, w: 683, h: 384 },
  ])
})

test('free play rejects duplicate devices and a fifth player, then reuses only the vacant ID', () => {
  const game = new Session('practice')
  const first = join(game, 'keys')
  assert.equal(game.join('keys'), undefined)
  const others = ['pad0', 'pad1', 'pad2'].map((id) => join(game, id))
  assert.equal(game.join('pad3'), undefined)
  assert.deepEqual(
    game.drivers.map((p) => p.car.id),
    [0, 1, 2, 3],
  )
  first.controls.throttle = 1
  others[1].controls.jump = true
  advance(game, 12)
  const keep = [first, others[1], others[2]]
  const state = structuredClone({ keep, ball: game.ball })
  game.leave('pad0')
  game.leave('unknown')
  const newcomer = join(game, 'pad3')
  assert.equal(newcomer.car.id, 1)
  assert.deepEqual(
    game.drivers.map((p) => p.car.id),
    [0, 2, 3, 1],
  )
  keep.forEach((p, i) => assert.equal(game.drivers[i], p))
  assert.deepEqual(structuredClone({ keep, ball: game.ball }), state)
  assert.equal(game.countdown, 0)
})

test('new drivers avoid both a parked car and a ball occupying the spawn lanes', () => {
  const game = new Session('practice')
  const parked = join(game, 'keys')
  parked.car.pos.x = 9
  game.ball.pos.set(-9, 2.7, 24)
  const newcomer = join(game, 'pad0')
  assert.ok(newcomer.car.pos.distanceTo(parked.car.pos) >= 6)
  assert.ok(newcomer.car.pos.distanceTo(game.ball.pos) > 5)
})

test('free play offers unlimited boost and separate car, shared ball and lob resets', () => {
  const game = new Session('practice')
  const a = join(game, 'pad0'),
    b = join(game, 'pad1')
  a.car.pos.x = -20
  a.controls.boost = true
  advance(game, 4 * HZ)
  assert.equal(a.charge, 1)
  assert.equal(game.clock, 180)
  const other = structuredClone(b)
  game.ball.pos.set(4, 12, 0)
  game.practiceAction(a, 'car')
  assert.deepEqual(game.ball.pos.toArray(), [4, 12, 0])
  assert.equal(a.car.vel.length(), 0)
  a.car.pos.z = 18
  game.practiceAction(a, 'ball')
  assert.equal(a.car.pos.z, 18)
  assert.deepEqual(game.ball.pos.toArray(), [0, 2.7, 0])
  game.practiceAction(a, 'lob')
  assert.equal(a.car.vel.z, -11)
  assert.equal(game.ball.pos.x, a.car.pos.x)
  assert.equal(a.car.pos.z - game.ball.pos.z, 20)
  assert.ok(game.ball.vel.y > 0)
  assert.deepEqual(structuredClone(b), other)
  const previous = a.car
  b.car.pos.set(0, 0.83, 24)
  score(game, 1)
  assert.equal(game.goals, 1)
  assert.notEqual(a.car, previous)
  assert.deepEqual(a.car.pos.toArray(), [0, 0.83, 24])
  assert.deepEqual(b.car.pos.toArray(), [9, 0.83, 24])
  assert.equal(a.car.vel.length() + b.car.vel.length(), 0)
  assert.deepEqual(game.ball.pos.toArray(), [0, 2.7, 0])
  assert.deepEqual(game.scores, [0, 0])
  assert.equal(game.countdown, 0)
})

test('waiting play cannot carry a shot into kickoff and countdown consumes jump presses', () => {
  const game = new Session('match')
  const a = join(game, 'pad0')
  assert.ok(game.waiting)
  a.controls.boost = true
  advance(game, HZ * 1.5)
  assert.equal(game.clock, 180)
  assert.deepEqual(game.scores, [0, 0])
  assert.ok(game.ball.vel.z < 0)
  const b = join(game, 'pad1')
  assert.equal(game.waiting, false)
  assert.equal(game.countdown, 3)
  assert.deepEqual(game.ball.pos.toArray(), [0, 2.7, 0])
  assert.equal(game.ball.vel.length(), 0)
  assert.equal(a.car.pos.z, 36)
  assert.equal(b.car.pos.z, -36)
  a.controls.jump = true
  advance(game, 3 * HZ)
  assert.equal(game.countdown, 0)
  assert.equal(game.clock, 180)
  assert.equal(a.controls.jump, false)
  advance(game, 1)
  near(game.clock, 180 - 1 / HZ)
  assert.ok(a.car.grounded)
})

test('mid-match join and leave preserve the rally, teams and remaining drivers', () => {
  const { game, mint, coral } = liveMatch()
  game.scores = [1, 2]
  mint.controls.boost = true
  coral.tracking = true
  coral.controls.jump = true
  game.ball.vel.set(5, 7, 3)
  advance(game, 24)
  const rally = () =>
    structuredClone({ mint, coral, ball: game.ball, scores: game.scores, clock: game.clock })
  const before = rally()
  const third = join(game, 'pad2'),
    fourth = join(game, 'keys')
  assert.deepEqual(
    game.drivers.map((p) => p.team),
    [0, 1, 0, 1],
  )
  game.leave(third.device)
  const replacement = join(game, 'pad3')
  assert.equal(replacement.car.id, third.car.id)
  assert.equal(replacement.team, 0)
  assert.equal(fourth.car.id, 3)
  assert.equal(game.countdown, 0)
  assert.deepEqual(rally(), before)
  game.leave(mint.device)
  game.leave(replacement.device)
  assert.ok(game.waiting)
  const pausedTime = game.clock
  advance(game, 10)
  assert.equal(game.clock, pausedTime)
  assert.equal(join(game, 'pad4').team, 0)
  assert.equal(game.countdown, 3)
  assert.deepEqual(game.scores, [1, 2])
})

test('a solo rally continues through a co-op join and either teammate leaving', () => {
  for (const leaving of ['pad0', 'keys']) {
    const game = new Session('solo')
    const first = join(game, 'pad0')
    const opponent = game.drivers.find((p) => p.bot)
    assert.ok(opponent)
    assert.equal(game.countdown, 3)
    advance(game, 3 * HZ)
    game.scores = [2, 1]
    game.ball.vel.set(4, 9, -5)
    first.controls.boost = true
    first.tracking = true
    advance(game, 20)
    const rally = (player: Driver) =>
      structuredClone({ player, opponent, ball: game.ball, scores: game.scores, clock: game.clock })
    const beforeJoin = rally(first)
    const second = join(game, 'keys')
    assert.equal(game.mode, 'coop')
    assert.deepEqual(game.humans, [first, second])
    assert.equal(game.drivers.filter((p) => p.bot).length, 2)
    assert.ok(game.drivers.includes(opponent))
    assert.equal(game.countdown, 0)
    assert.deepEqual(rally(first), beforeJoin)

    second.controls.throttle = 1
    advance(game, 12)
    const remaining = leaving === first.device ? second : first
    const beforeLeave = rally(remaining)
    game.leave(leaving)
    assert.equal(game.mode, 'solo')
    assert.deepEqual(game.humans, [remaining])
    assert.deepEqual(game.drivers, [remaining, opponent])
    assert.equal(game.countdown, 0)
    assert.deepEqual(rally(remaining), beforeLeave)
    advance(game, 1)
    near(game.clock, beforeJoin.clock - 13 / HZ)
    game.leave(remaining.device)
    assert.equal(game.drivers.length, 0)
  }
})

test('co-op waits for two distinct humans and reserves the other two seats for bots', () => {
  const game = new Session('coop')
  const first = join(game, 'pad0')
  assert.equal(game.join(first.device), undefined)
  assert.ok(game.waiting)
  first.controls.throttle = 1
  advance(game, HZ / 2)
  assert.ok(first.car.pos.z < 36)
  assert.deepEqual(game.drivers, [first])
  assert.equal(game.clock, 180)
  assert.equal(game.countdown, 0)
  score(game, -1)
  assert.deepEqual(game.scores, [0, 0])

  const second = join(game, 'pad1')
  assert.equal(game.waiting, false)
  assert.equal(game.countdown, 3)
  assert.equal(first.car.pos.z, 36)
  assert.equal(game.join('keys'), undefined)
  assert.deepEqual(game.humans, [first, second])
  assert.deepEqual(
    game.drivers.map((p) => [p.bot, p.team]),
    [
      [false, 0],
      [false, 0],
      [true, 1],
      [true, 1],
    ],
  )
  assert.equal(new Set(game.drivers.map((p) => p.car.id)).size, 4)
})

test('a goal restarts bot matches with the same teams and fully charged cars', () => {
  for (const mode of ['solo', 'coop'] as const) {
    const game = new Session(mode)
    const first = join(game, 'pad0')
    if (mode === 'coop') join(game, 'pad1')
    const roster = () => game.drivers.map((p) => [p.device, p.bot, p.team, p.car.id])
    const lineup = roster()
    advance(game, 3 * HZ)
    first.controls.boost = true
    advance(game, 12)
    assert.ok(first.charge < 1)
    score(game, -1)
    assert.equal(game.mode, mode)
    assert.deepEqual(roster(), lineup)
    assert.deepEqual(game.scores, [1, 0])
    assert.equal(game.countdown, 3)
    assert.deepEqual(game.ball.pos.toArray(), [0, 2.7, 0])
    assert.ok(game.drivers.every((p) => p.charge === 1 && p.car.vel.length() === 0))
    const clock = game.clock
    advance(game, 3 * HZ)
    assert.equal(game.clock, clock)
    advance(game, 1)
    near(game.clock, clock - 1 / HZ)
  }
})

test('Free play and Local versus keep seats for humans when a player leaves', () => {
  for (const mode of ['practice', 'match'] as const) {
    const game = new Session(mode)
    const first = join(game, 'pad0')
    join(game, 'keys')
    advance(game, 3 * HZ + 1)
    assert.equal(game.drivers.length, 2)
    assert.ok(game.drivers.every((p) => !p.bot))
    game.leave('keys')
    advance(game, HZ)
    assert.deepEqual(game.drivers, [first])
    assert.equal(game.waiting, mode === 'match')
    assert.equal(game.mode, mode)
  }
})

test('practice shortcuts have no effect during a match', () => {
  const { game, mint } = liveMatch()
  mint.controls.boost = true
  advance(game, 15)
  game.ball.vel.set(1, 5, 1)
  const before = structuredClone(game)
  for (const action of ['ball', 'car', 'lob'] as const) game.practiceAction(mint, action)
  assert.deepEqual(structuredClone(game), before)
})

test('boost lasts three seconds and stays empty until a pad is collected', () => {
  const { game, mint, coral } = liveMatch()
  mint.car.pos.x = 10
  mint.controls.boost = true
  advance(game, 3 * HZ)
  assert.equal(mint.charge, 0)
  assert.equal(coral.charge, 1)
  advance(game, HZ)
  assert.equal(mint.charge, 0)
  assert.ok(mint.car.vel.length() < 36)
  mint.controls.boost = false
  advance(game, 7 * HZ)
  assert.equal(mint.charge, 0)
  game.position(mint)
  mint.charge = 0
  mint.car.pos.set(62, 0.83, 88.45)
  mint.controls.throttle = 1
  advance(game, HZ / 2)
  assert.equal(mint.charge, 1)
  assert.equal(game.pickups, 1)
  assert.ok(game.fuel.times[5] > 7)
  score(game, 1)
  assert.ok(game.fuel.times.every((t) => t === 0))
})

test('warmup uses match fuel, practice has unlimited boost', () => {
  for (const mode of ['practice', 'match', 'coop'] as const) {
    const game = new Session(mode)
    const driver = join(game, 'pad0')
    driver.car.pos.x = 10
    driver.controls.boost = true
    advance(game, HZ * 5)
    assert.equal(driver.charge, mode === 'practice' ? 1 : 0)
  }
})

test('driving the ball into either home net awards the opponent a point', () => {
  for (const end of [-1, 1]) {
    const { game, mint, coral } = liveMatch()
    const own: Driver = end === 1 ? mint : coral
    own.car.pos.z = end * 72
    own.car.q.set(0, end === 1 ? 1 : 0, 0, end === 1 ? 0 : 1)
    own.car.vel.z = end * 22
    own.controls.throttle = 1
    game.ball.pos.z = end * 80
    for (let i = 0; i < 2 * HZ && !game.goals; i++) advance(game, 1)
    assert.equal(game.lastGoal, end)
    assert.deepEqual(game.scores, end === 1 ? [0, 1] : [1, 0])
    assert.equal(game.countdown, 3)
    const time = game.clock
    advance(game, 3 * HZ)
    assert.equal(game.goals, 1)
    assert.equal(game.clock, time)
    assert.deepEqual(game.ball.pos.toArray(), [0, 2.7, 0])
  }
})

test('a final-tick equaliser forces overtime and the next goal ends it instantly', () => {
  const { game } = liveMatch()
  game.clock = 1 / HZ
  game.scores = [0, 1]
  score(game, -1)
  assert.deepEqual(game.scores, [1, 1])
  assert.equal(game.clock, 0)
  assert.ok(game.overtime && !game.ended)
  assert.equal(game.countdown, 3)
  advance(game, 4 * HZ)
  assert.equal(game.clock, 0)
  score(game, 1)
  assert.deepEqual(game.scores, [1, 2])
  assert.ok(game.ended)
  const final = structuredClone(game)
  advance(game, HZ)
  assert.deepEqual(structuredClone(game), final)
})

test('a lead at the end of regulation ends play without overtime', () => {
  const { game } = liveMatch()
  game.scores = [2, 1]
  game.clock = 2 / HZ
  advance(game, 1)
  assert.equal(game.ended, false)
  advance(game, 1)
  assert.ok(game.ended && !game.overtime)
  assert.equal(game.clock, 0)
  assert.deepEqual(game.scores, [2, 1])
})
