import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, HZ } from '../src/session.ts'
import { RESPAWN_TIME } from '../src/physics.ts'

const dt = 1 / HZ
function run(g: Session, ticks: number) {
  for (let n = 0; n < ticks; n++) g.tick(dt)
}
function collision(mode: 'practice' | 'match' = 'match') {
  const g = new Session(mode)
  const a = g.join('a')!,
    b = g.join('b')!
  g.countdown = 0
  a.car.pos.set(0, 0.83, 2.5)
  b.car.pos.set(0, 0.83, -2.5)
  g.ball.pos.x = 18
  a.car.vel.z = -54
  a.controls.boost = true
  return { g, a, b }
}
test('a direct hit removes the car until a safe respawn, with no phantom pads or collisions', () => {
  const { g, a, b } = collision()
  run(g, 1)
  assert.equal(b.car.respawn, RESPAWN_TIME)
  assert.equal(g.demolitions, 1)
  assert.equal(b.car.demolishedBy, a.car.id)
  assert.equal(a.car.respawn, 0)
  assert.equal(a.car.vel.z, -54)
  const wreck = b.car
  a.controls.boost = false
  b.controls.jump = b.controls.boost = true
  b.charge = 0.25
  b.car.pos.set(62, 0.83, -86)
  g.ball.pos.copy(b.car.pos).y = 2.7
  run(g, HZ)
  assert.equal(g.pickups, 0)
  assert.equal(g.ball.lastTouch, null)
  assert.equal(b.charge, 0.25)
  assert.equal(b.car.vel.length(), 0)
  assert.deepEqual(b.car.pos.toArray(), [62, 0.83, -86])
  a.car.pos.set(-18, 0.83, -60)
  a.car.vel.set(0, 0, 0)
  g.ball.pos.set(18, 2.7, -60)
  run(g, (RESPAWN_TIME - 1) * HZ - 1)
  assert(b.car.respawn > 0)
  run(g, 1)
  assert.notEqual(b.car, wreck)
  assert.equal(b.car.respawn, 0)
  assert.equal(b.car.pos.z, -60)
  assert(b.car.pos.distanceTo(a.car.pos) > 6 && b.car.pos.distanceTo(g.ball.pos) > 6)
  assert.equal(b.charge, 1)
  assert.equal(g.countdown, 0)
  assert.equal(g.demolitions, 1)
})
test('ordinary speed, glancing contact, low closing speed and teammates do not cause demolitions', () => {
  for (const type of ['normal', 'side', 'chase', 'team']) {
    const { g, a, b } = collision()
    if (type === 'normal') {
      a.car.vel.z = -28
      a.controls.boost = false
    }
    if (type === 'side') b.car.pos.set(1.86, 0.83, -1.05)
    if (type === 'chase') {
      b.car.q.identity()
      b.car.pos.z = -2.285
      b.car.vel.z = -48
    }
    if (type === 'team') b.car.team = a.car.team
    run(g, 1)
    assert.equal(g.demolitions, 0, type)
    assert(a.car.vel.z > -54, type)
  }
})
test('equally fast nose-to-nose hits are mutual in either player order', () => {
  for (const reverse of [false, true]) {
    const { g, b } = collision()
    b.car.vel.z = 54
    b.controls.boost = true
    if (reverse) g.drivers.reverse()
    run(g, 1)
    assert.equal(g.demolitions, 2)
    assert(g.drivers.every((d) => d.car.respawn === RESPAWN_TIME))
  }
})
test('Free play supports demolitions, and a goal preserves the impact in replay', () => {
  const { g, a, b } = collision('practice')
  run(g, 1)
  assert.equal(g.demolitions, 1)
  g.practiceAction(b, 'car')
  assert(b.car.respawn > 0)
  g.ball.pos.set(0, 3, -98.6)
  g.ball.vel.z = -54
  run(g, 1)
  assert.equal(g.goals, 1)
  assert.equal(g.goalClip!.frames[0].cars[1].respawn, RESPAWN_TIME)
  assert.equal(g.goalClip!.frames[0].cars[0].respawn, 0)
  assert.equal(a.charge, 1)
})

test('the faster of two boosted opponents survives regardless of driver order', () => {
  for (const reverse of [false, true])
    for (const secondWins of [false, true]) {
      const { g, a, b } = collision()
      a.car.vel.z = secondWins ? -34 : -54
      b.car.vel.z = secondWins ? 54 : 34
      b.controls.boost = true
      if (reverse) g.drivers.reverse()
      run(g, 1)
      assert.equal(g.demolitions, 1)
      const [faster, slower] = secondWins ? [b, a] : [a, b]
      assert.equal(faster.car.respawn, 0)
      assert.equal(slower.car.respawn, RESPAWN_TIME)
      assert.equal(slower.car.demolishedBy, faster.car.id)
    }
})
