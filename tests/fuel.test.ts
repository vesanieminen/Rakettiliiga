import assert from 'node:assert/strict'
import test from 'node:test'
import { Fuel, PADS } from '../src/fuel.ts'
import { HZ, Session } from '../src/session.ts'

const dt = 1 / HZ

function players() {
  const game = new Session('match')
  const first = game.join('pad0')!
  const second = game.join('pad1')!
  game.countdown = 0
  return { game, first, second }
}

test('six pads mirror across both axes and sit clear of the banks', () => {
  assert.equal(PADS.length, 6)
  assert.equal(PADS.filter((p) => p.z === 0).length, 2)
  for (const x of [-30, 30])
    for (const z of [-54, 54]) {
      assert.ok(
        PADS.some((p) => p.x === x && p.z === z),
        'missing corner at ' + x + ', ' + z,
      )
    }
  assert.equal(new Set(PADS.map(({ x, z }) => [x, z].join(','))).size, 6)
  for (const { x, z } of PADS) {
    assert.ok(PADS.some((p) => p.x === -x && p.z === z))
    assert.ok(PADS.some((p) => p.x === x && p.z === -z))
    assert.ok(Math.abs(x) + 2.4 < 32.5 && Math.abs(z) + 2.4 < 56.5)
  }
})

test('full, airborne, ceiling and out-of-range cars leave the pickup untouched', () => {
  const fuel = new Fuel()
  const { first } = players()
  const { x, z } = PADS[0]
  first.car.pos.set(x, 0.83, z)
  fuel.update([first], dt)
  assert.equal(fuel.times[0], 0)
  first.charge = 0.2
  first.car.grounded = false
  fuel.update([first], dt)
  first.car.grounded = true
  first.car.pos.y = 27.17
  fuel.update([first], dt)
  first.car.pos.set(x + 2.41, 0.83, z)
  fuel.update([first], dt)
  assert.equal(first.charge, 0.2)
  first.car.pos.x = x + 2.39
  fuel.update([first], dt)
  assert.equal(first.charge, 1)
  assert.equal(fuel.times[0], 8)
})

test('each pickup replenishes independently after exactly eight seconds of play', () => {
  const fuel = new Fuel()
  const { first, second } = players()
  first.charge = second.charge = 0
  first.car.pos.set(PADS[0].x, 0.83, PADS[0].z)
  second.car.pos.set(PADS[1].x, 0.83, PADS[1].z)
  fuel.update([first], dt)
  for (let i = 0; i < HZ; i++) fuel.update([second], dt)
  assert.equal(second.charge, 1)
  first.charge = 0
  for (let i = 1; i < 7 * HZ; i++) fuel.update([first], dt)
  assert.equal(first.charge, 0)
  assert.ok(fuel.times[0] > 0)
  fuel.update([first], dt)
  assert.equal(first.charge, 1)
  assert.equal(fuel.times[0], 8)
  assert.ok(fuel.times[1] > 0)
  fuel.reset()
  assert.deepEqual(fuel.times, [0, 0, 0, 0, 0, 0])
})

test('only the nearest eligible driver claims a contested pickup, regardless of join order', () => {
  for (const reverse of [false, true]) {
    const fuel = new Fuel()
    const { first, second } = players()
    const { x, z } = PADS[2]
    first.car.pos.set(x - 1.8, 0.83, z)
    second.car.pos.set(x + 0.8, 0.83, z)
    first.charge = second.charge = 0.25
    fuel.update(reverse ? [second, first] : [first, second], dt)
    assert.equal(first.charge, 0.25)
    assert.equal(second.charge, 1)
  }
})

test('a fast drive through a pad refills once, and the next kickoff resets all pads', () => {
  const { game, first } = players()
  first.car.pos.set(PADS[3].x, 0.83, 6)
  first.car.vel.z = -36
  first.charge = 0.25
  first.controls.boost = true
  for (let tick = 0; tick < 40; tick++) game.tick(dt)
  assert.equal(game.pickups, 1)
  assert.ok(first.charge > 0.9 && first.charge < 1)
  assert.ok(game.fuel.times[3] > 7)
  game.restart()
  assert.ok(game.fuel.times.every((time) => time === 0))
})
