import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { updateBots } from '../src/bots.ts'
import { Fuel } from '../src/fuel.ts'
import { step } from '../src/physics.ts'
import { Session, HZ } from '../src/session.ts'

const dt = 1 / HZ
function start(mode: 'solo' | 'coop' = 'solo') {
  const game = new Session(mode)
  game.join('pad1')
  if (mode === 'coop') game.join('pad2')
  const bots = game.drivers.filter((d) => d.bot)
  game.countdown = 0
  return { game, bots }
}

test('the bots plan without changing human input, boost reserves, cars or ball', () => {
  const { game, bots } = start('coop')
  game.humans[0].controls.throttle = 0.6
  game.humans[1].controls.jump = true
  game.ball.vel.set(7, 12, -4)
  const snapshot = () => structuredClone([game.humans, game.ball, bots.map((b) => [b.car, b.charge])])
  const before = snapshot()
  updateBots(game.drivers, game.ball, dt)
  assert.deepEqual(snapshot(), before)
  assert.ok(bots.some((bot) => bot.controls.throttle || bot.controls.brake))
})

for (const mode of ['solo', 'coop'] as const) {
  test(mode + ' striker scores over idle opponents with normal boost consumption', () => {
    const { game, bots } = start(mode)
    for (let i = 0; i < HZ * 0.75; i++) game.tick(dt)
    assert.ok(bots[0].charge < 1)
    if (mode === 'coop') {
      assert.ok(bots[1].car.pos.z < bots[0].car.pos.z - 10)
      assert.equal(bots[1].charge, 1)
    }
    for (let i = 0; i < 4 * HZ && !game.goals; i++) game.tick(dt)
    assert.deepEqual(game.scores, [0, 1])
  })
}

test('the support car takes over when the striker overshoots', () => {
  const { game, bots } = start('coop')
  updateBots(game.drivers, game.ball, dt)
  assert.ok(bots[0].controls.boost)
  bots[0].car.pos.z = 31
  bots[1].car.pos.set(0, 0.83, -14)
  bots[1].car.q.set(0, 1, 0, 0) // Face the ball from the new centre lane.
  updateBots(game.drivers, game.ball, dt)
  assert.ok(!bots[0].controls.boost && bots[1].controls.boost)
})

test('a contested kickoff deflects out of the centre even against full boost', () => {
  const { game } = start()
  const player = game.humans[0]
  player.controls.throttle = 1
  player.controls.boost = true
  for (let i = 0; i < 3 * HZ && !game.goals; i++) game.tick(dt)
  assert.ok(game.goals > 0 || Math.hypot(game.ball.pos.x, game.ball.pos.z) > 2)
})

test('a defender intercepts an off-centre shot but can be beaten by a faster one', () => {
  for (const speed of [30, 45]) {
    const { game } = start()
    // At 28 m/s the defender can reach either shot 6 m off centre. Aim
    // closer to the post to test the edge of its interception range.
    game.ball.pos.x = 8
    game.ball.vel.z = -speed
    for (let i = 0; i < 3 * HZ && !game.goals && game.ball.vel.z < 0; i++) game.tick(dt)
    if (speed === 30) assert.ok(game.ball.vel.z > 0)
    else assert.deepEqual(game.scores, [1, 0])
  }
})

test('a striker jumps to strike a rising ball', () => {
  const { game, bots } = start()
  game.ball.vel.y = 11
  for (let i = 0; i < 2 * HZ && game.ball.vel.z < 1; i++) game.tick(dt)
  assert.ok(!bots[0].car.grounded)
  assert.ok(game.ball.pos.y > 3 && game.ball.vel.z > 10)
})

test('a stranded car jumps off the wall and returns to play', () => {
  const { game, bots } = start()
  const { car } = bots[0]
  car.pos.set(39.17, 12, 1)
  car.q.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-1, 0, 0))
  game.tick(dt)
  assert.ok(!car.grounded)
  for (let i = 0; i < 6 * HZ && !game.hits; i++) game.tick(dt)
  assert.ok(game.hits > 0)
})

function flankApproach() {
  const {
    game,
    bots: [bot],
  } = start()
  const fuel = new Fuel()
  bot.car.pos.set(24, 0.83, -10)
  bot.charge = 0.1
  game.ball.pos.set(13, 1.8, 43)
  return { game, bot, fuel }
}

test('a low-charge bot takes a short midfield detour, collects fuel and resumes its attack', () => {
  const { game, bot, fuel } = flankApproach()
  for (let i = 0; i < HZ && bot.charge < 1; i++) {
    updateBots(game.drivers, game.ball, dt, fuel)
    assert.equal(bot.controls.boost, false)
    step([bot.car], game.ball, [bot.controls], dt)
    fuel.update(game.drivers, dt)
  }
  assert.equal(bot.charge, 1)
  assert.equal(fuel.times[3], 8)
  updateBots(game.drivers, game.ball, dt, fuel)
  assert.ok(bot.controls.steer > 0)
})

test('bots skip unavailable or unnecessary fuel and prioritise shots and defence', () => {
  for (const scenario of ['empty pad', 'ample charge', 'shot', 'defence', 'incoming']) {
    const { game, bot, fuel } = flankApproach()
    if (scenario === 'empty pad') fuel.times[3] = 4
    if (scenario === 'ample charge') bot.charge = 0.9
    if (scenario === 'shot') game.ball.pos.set(20, 1.8, 3)
    if (scenario === 'defence') game.ball.pos.z = -2
    if (scenario === 'incoming') game.ball.vel.z = -18
    updateBots(game.drivers, game.ball, dt, fuel)
    // This car faces +Z. Turning right approaches the ball instead of the left-hand pad.
    assert.ok(bot.controls.steer > 0, scenario)
  }
})
