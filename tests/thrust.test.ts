import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, Session } from '../src/session.ts'
import { line } from '../src/goal.ts'
import { portPower, type JetState } from '../src/thrust.ts'

const outlets = (j: JetState) => Array.from({ length: 10 }, (_, i) => portPower(j, i))
function setup(mode: 'practice' | 'match' = 'practice') {
  const game = new Session(mode)
  const p = game.join('p')!
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) game.tick(1 / HZ)
  }
  return { game, p, tick }
}
test('Rocket rear outlets track actual boost, including an exhausted tank and reset', () => {
  const { p, game, tick } = setup('match')
  p.car.pos.x = 9
  p.controls.boost = true
  p.charge = 0.1
  tick(30)
  const jets = outlets(p.jets)
  assert(jets.slice(0, 4).every((v) => v > 0.98))
  assert(jets.slice(4).every((v) => v === 0))
  assert(p.jets.fan > 0 && p.jets.wing > 0.9)
  tick(50)
  assert.equal(p.charge, 0)
  assert(p.jets.rear < 0.005)
  game.restart()
  assert.deepEqual(outlets(p.jets), Array(10).fill(0))
  assert.equal(p.jets.wing, 0)
})
test('jump fires all lift jets, pitch and roll bias the correct pair and yaw uses the front ports', () => {
  const { p, tick } = setup()
  p.controls.jump = true
  tick(1)
  assert.deepEqual(outlets(p.jets), [0, 0, 0, 0, 1, 1, 1, 1, 0, 0])
  p.controls.pitch = 1
  tick(24)
  let ports = outlets(p.jets)
  assert(ports[4] > ports[6] && ports[5] > ports[7])
  p.controls.pitch = 0
  p.controls.steer = 1
  p.controls.slide = true
  tick(24)
  ports = outlets(p.jets)
  assert(ports[8] > 0.98 && ports[9] === 0)
  p.controls.airRoll = true
  tick(24)
  ports = outlets(p.jets)
  assert(ports[4] > ports[5] && ports[6] > ports[7])
  assert(ports[8] < 0.01 && ports[9] === 0)
})
test('lift jets start balanced and then follow held pitch and its reversal', () => {
  const { p, tick } = setup()
  p.controls.pitch = -1
  p.controls.throttle = 1
  p.controls.jump = true
  tick(1)
  assert.equal(p.jets.pitch, 0)
  assert.equal(portPower(p.jets, 4), portPower(p.jets, 6))
  tick(15)
  assert.ok(p.jets.pitch < 0 && p.car.angular.x < 0)
  assert.ok(portPower(p.jets, 6) > portPower(p.jets, 4))
  p.controls.pitch = 1
  tick(15)
  assert.ok(p.jets.pitch > 0 && p.car.angular.x > 0)
  assert.ok(portPower(p.jets, 4) > portPower(p.jets, 6))
})
test('both jumps pulse the lift jets once, a third press cannot fire them again', () => {
  const { p, tick } = setup()
  p.controls.jump = true
  p.controls.steer = 1
  tick(1)
  assert.deepEqual(outlets(p.jets), [0, 0, 0, 0, 1, 1, 1, 1, 0, 0])
  p.controls.steer = 0
  tick(32)
  assert.ok(p.jets.lift < 0.2)
  p.controls.jump = true
  tick(1)
  assert.deepEqual(outlets(p.jets), [0, 0, 0, 0, 1, 1, 1, 1, 0, 0])
  tick(32)
  p.controls.jump = true
  tick(1)
  assert.ok(p.jets.lift < 0.2 && !p.car.grounded)
})
test('the Rocket uses opposite pairs of jets to start and stop a second-press side flip', () => {
  const { p, tick } = setup()
  p.controls.jump = true
  tick(31)
  p.controls.steer = 1
  p.controls.jump = true
  tick(1)
  assert.ok(p.car.flipTime > 0)
  p.controls.steer = 0
  tick(15)
  const start = outlets(p.jets)
  assert.ok(start[4] > start[5] && start[6] > start[7])
  tick(36)
  const finish = outlets(p.jets)
  assert.ok(finish[4] < finish[5] && finish[6] < finish[7])
  assert.equal(finish[8] + finish[9], 0)
})
test('the replay retains actual thruster pulses even after the next kickoff resets them', () => {
  const { p, game, tick } = setup('match')
  game.join('other')
  tick(3 * HZ)
  p.controls.boost = true
  tick(25)
  const sample = { ...p.jets }
  p.controls.boost = false
  game.ball.pos.set(0, 3, -(line + 1.7))
  game.ball.vel.set(0, 0, -36)
  tick(1)
  assert.equal(p.jets.rear, 0)
  assert.deepEqual(game.goalClip?.frames[24].cars[0].jets, sample)
})
