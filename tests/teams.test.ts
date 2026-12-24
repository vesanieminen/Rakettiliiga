import test from 'node:test'
import assert from 'node:assert/strict'
import { difficulties } from '../src/bots.ts'
import { HZ, MAGNET_RANGE, Session } from '../src/session.ts'

const dt = 1 / HZ
function run(g: Session, ticks: number) {
  for (let i = 0; i < ticks; i++) g.tick(dt)
}

test('bot-only kickoffs mirror every lane, with one spectator camera and a view per car', () => {
  for (const size of [1, 2, 3, 4] as const) {
    const g = new Session('teams', { size })
    assert.equal(g.spectating, true)
    assert.equal(g.waiting, false)
    assert.equal(g.countdown, 3)
    assert.equal(g.drivers.length, 2 * size)
    assert.equal(g.humans.length, 0)
    assert.equal(g.settings.difficulty, 'Normal')
    assert.equal(g.follow, -1)
    for (const [i, p] of g.drivers.entries()) {
      g.cycleView()
      assert.equal(g.follow, i)
      assert.equal(p.car.id, i)
      assert.equal(p.car.team, +(i >= size))
      assert.equal(p.magnet, false)
      const other = g.drivers[(i + size) % (2 * size)].car
      assert.equal(p.car.pos.x + other.pos.x, 0)
      assert.equal(p.car.pos.z + other.pos.z, 0)
      assert.ok(g.drivers.every((d) => d === p || p.car.pos.distanceTo(d.car.pos) > 6))
    }
    g.cycleView()
    assert.equal(g.follow, -1)
    g.cycleView(-1)
    assert.equal(g.follow, 2 * size - 1)
  }
})

for (const size of [3, 4] as const) {
  test(`${size}v${size} co-op fills both teams after warm-up and keeps seats on a rematch`, () => {
    const g = new Session('coop', { size, difficulty: 'Hard', magnet: true })
    g.join('keys')
    run(g, HZ)
    assert.ok(g.waiting && g.size === size && g.clock === 180)
    assert.equal(g.join('keys'), undefined)
    g.join('pad1')
    assert.equal(g.waiting, false)
    assert.equal(g.countdown, 3)
    assert.equal(g.drivers.length, size * 2)
    assert.equal(g.humans.length, 2)
    const coral = g.drivers.slice(size)
    for (const [i, p] of g.drivers.slice(0, size).entries()) {
      assert.equal(p.team, 0)
      assert.equal(p.bot, i >= 2)
      assert.equal(p.magnet, !p.bot)
      assert.ok(coral[i].bot && coral[i].team === 1 && !coral[i].magnet)
      assert.equal(p.car.pos.x + coral[i].car.pos.x, 0)
      assert.equal(p.car.pos.z + coral[i].car.pos.z, 0)
    }
    run(g, 4 * HZ)
    assert.ok(g.drivers.filter((p) => p.bot).every((p) => p.car.vel.length() > 0))
    const ball = g.ball,
      clock = g.clock
    for (let i = 2; i < size; i++) assert.equal(g.join('pad' + i)?.car.id, i)
    assert.equal(g.join('extra'), undefined)
    g.leave('keys')
    assert.ok(g.drivers[0].bot && g.drivers.length === size * 2)
    assert.equal(g.ball, ball)
    assert.equal(g.clock, clock)
    const again = g.rematch()
    assert.deepEqual(again.settings, g.settings)
    assert.deepEqual(
      again.humans.map((p) => [p.device, p.car.id]),
      g.humans.map((p) => [p.device, p.car.id]),
    )
    assert.equal(again.countdown, 3)
    assert.equal(again.join('keys')?.car.id, 0)
    assert.deepEqual(
      again.drivers.filter((p) => p.bot).map((p) => p.team),
      Array(size).fill(1),
    )
  })
}

test('players joining out of order keep their garage slots without displacing other cars', () => {
  const game = new Session('coop', { size: 4 })
  assert.equal(game.join('pad3', 3)?.car.id, 3)
  assert.equal(game.join('pad1', 1)?.car.id, 1)
  assert.deepEqual(
    game.drivers.map((d) => d.car.id),
    [0, 1, 2, 3, 4, 5, 6, 7],
  )
  assert.deepEqual(
    game.humans.map((p) => p.device),
    ['pad1', 'pad3'],
  )
  assert.equal(game.join('pad2', 2)?.car.id, 2)
  assert.equal(game.join('keys', 2)?.car.id, 0)
  assert.equal(game.join('extra', 4), undefined)
  assert.ok(game.drivers.slice(4).every((p) => p.bot && p.team === 1))
  const small = new Session('coop', { size: 2 })
  assert.equal(small.join('pad3', 3)?.car.id, 0)
  assert.equal(small.join('pad0', 0)?.car.id, 1)
  assert.equal(small.join('extra', 2), undefined)
})

test('four people can replace and return Mint bots without resetting the rally', () => {
  const g = new Session('teams', { size: 4, magnet: true })
  run(g, HZ * 4)
  g.cycleView()
  const ball = g.ball,
    clock = g.clock
  const cars = g.drivers.map((p) => p.car)
  const fuel = g.drivers.map((p) => p.charge)
  for (let i = 0; i < 4; i++) {
    const player = g.join('pad' + i)!
    assert.equal(player.car, cars[i])
    assert.equal(player.charge, fuel[i])
    assert.equal(player.team, 0)
    assert.equal(player.magnet, true)
    assert.equal(g.join('pad' + i), undefined)
  }
  assert.equal(g.spectating, false)
  assert.equal(g.follow, -1)
  assert.equal(g.join('keys'), undefined)
  assert.equal(g.humans.length, 4)
  g.leave('pad2')
  assert.equal(g.drivers[2].magnet, false)
  assert.equal(g.join('keys')!.car, cars[2])
  for (const p of g.humans) g.leave(p.device)
  assert.equal(g.spectating, true)
  assert.equal(g.drivers.filter((d) => d.bot && !d.magnet).length, 8)
  assert.equal(g.ball, ball)
  assert.equal(g.clock, clock)
  assert.equal(g.countdown, 0)
  run(g, HZ)
  assert.ok(g.ball.lastTouch !== null)
})

test('all three skill levels play both sides, Easy leaves boost in reserve', () => {
  for (const difficulty of difficulties) {
    const g = new Session('teams', { size: 4, difficulty })
    run(g, HZ * 4)
    for (const team of [0, 1]) {
      const side = g.drivers.filter((p) => p.team === team)
      assert.ok(side.every((p) => p.car.vel.length() > 0))
      assert.equal(
        side.some((p) => p.charge < 1),
        difficulty !== 'Easy',
      )
    }
    run(g, HZ * 2)
    assert.notEqual(g.ball.lastTouch, null)
    assert.ok(g.clock < 178)
  }
})

test('goals and replays include all eight cars and the scorer in the last slot', () => {
  const g = new Session('teams', { size: 4 })
  g.countdown = 0
  g.ball.lastTouch = 7
  g.ball.pos.set(0, 3, 98.6)
  g.ball.vel.z = 36
  run(g, 1)
  assert.deepEqual(g.scores, [0, 1])
  assert.equal(g.goalClip?.scorer?.id, 7)
  assert.equal(g.goalClip?.frames[0].cars.length, 8)
  assert.equal(g.countdown, 3)
  assert.equal(g.spectating, true)
})

test('magnet is opt-in, for human drivers against bots only, and preserves touch attribution', () => {
  for (const mode of ['practice', 'match'] as const) {
    const g = new Session(mode, { magnet: true })
    const p = g.join('a')!
    g.toggleMagnet(p)
    assert.equal(p.magnet, false)
  }
  const g = new Session('teams', { size: 2 })
  const p = g.join('a')!
  const bot = g.drivers[1]
  assert.equal(p.magnet, false)
  g.toggleMagnet(bot)
  assert.equal(bot.magnet, false)
  g.toggleMagnet(p)
  assert.equal(p.magnet, true)
  run(g, HZ * 3)
  assert.equal(g.ball.vel.length(), 0)
  p.car.pos.set(MAGNET_RANGE + 1, 0.83, 0)
  run(g, 1)
  assert.equal(g.ball.vel.x, 0)
  p.car.pos.x = 20
  p.car.respawn = 1
  run(g, 1)
  assert.equal(g.ball.vel.x, 0)
  p.car.respawn = 0
  run(g, 12)
  assert.ok(g.ball.vel.x > 2 && g.ball.vel.x < 3.2)
  assert.equal(g.ball.lastTouch, null)
  g.toggleMagnet(p)
  const speed = g.ball.vel.x
  run(g, 12)
  assert.ok(g.ball.vel.x <= speed)
})

test('multiple magnets share a force limit and can be switched independently', () => {
  const g = new Session('teams', { size: 2, magnet: true })
  const a = g.join('a')!,
    b = g.join('b')!
  g.countdown = 0
  a.car.pos.set(20, 0.83, -5)
  b.car.pos.set(20, 0.83, 5)
  run(g, 1)
  assert.ok(g.ball.vel.x > 29 * dt && g.ball.vel.x <= 32 * dt)
  assert.equal(g.ball.vel.z, 0)
  g.toggleMagnet(a)
  assert.equal(b.magnet, true)
  run(g, 1)
  assert.ok(g.ball.vel.z > 0)
})
