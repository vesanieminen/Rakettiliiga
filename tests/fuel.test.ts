import assert from 'node:assert/strict'
import test from 'node:test'
import { Fuel, PADS, perimeterPads } from '../src/fuel.ts'
import { HZ, Session } from '../src/session.ts'

const dt = 1 / HZ

function players() {
  const game = new Session('match')
  const first = game.join('pad0')!
  const second = game.join('pad1')!
  game.countdown = 0
  return { game, first, second }
}

test('only the original six perimeter positions have pads, with full charge only in the corners', () => {
  assert.equal(PADS.length, 6)
  for (const x of [-62, 62])
    for (const z of [-86, 0, 86]) {
      const pad = PADS.find((p) => p.x === x && p.z === z)
      assert.ok(pad, 'missing pad at ' + x + ', ' + z)
      assert.equal(pad.amount, z === 0 ? 0.12 : 1)
      assert.ok(Math.abs(x) + pad.radius < 64.5 && Math.abs(z) + pad.radius < 88.5)
    }
})

test('longer fields scale from two to eight small pads in mirrored pairs along the side walls', () => {
  for (const [length, count] of [
    [120, 2],
    [192, 2],
    [280, 4],
    [360, 6],
    [450, 8],
    [640, 8],
  ]) {
    const pads = perimeterPads(160, length)
    assert.equal(pads.filter((p) => p.amount === 1).length, 4)
    assert.equal(pads.filter((p) => p.amount === 0.12).length, count)
    assert.equal(new Set(pads.map(({ x, z }) => [x, z].join(','))).size, pads.length)
    for (const { x, z, amount } of pads) {
      assert.equal(Math.abs(x), 70)
      assert.equal(amount === 1, Math.abs(z) === length / 2 - 10)
      assert.ok(pads.some((p) => p.x === -x && p.z === z && p.amount === amount))
      assert.ok(pads.some((p) => p.x === x && p.z === -z && p.amount === amount))
    }
  }
})

test('small pads add 12 percentage points, return after four seconds and cap at full', () => {
  const fuel = new Fuel()
  const { first } = players()
  const index = PADS.findIndex((p) => p.amount === 0.12)
  const { x, z } = PADS[index]
  first.charge = 0.8
  first.car.pos.set(x + 1.51, 0.83, z)
  assert.equal(fuel.update([first], dt), 0)
  first.car.pos.x = x
  assert.equal(fuel.update([first], dt), 1)
  assert.equal(first.charge, 0.92)
  assert.equal(fuel.times[index], 4)
  for (let i = 1; i < 4 * HZ; i++) fuel.update([first], dt)
  assert.equal(first.charge, 0.92)
  assert.equal(fuel.update([first], dt), 1)
  assert.equal(first.charge, 1)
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
  first.car.pos.y = 35.17
  fuel.update([first], dt)
  first.car.pos.set(x + 2.41, 0.83, z)
  fuel.update([first], dt)
  assert.equal(first.charge, 0.2)
  first.car.pos.x = x + 2.39
  fuel.update([first], dt)
  assert.equal(first.charge, 1)
  assert.equal(fuel.times[0], 8)
})

test('full pads replenish independently after exactly eight seconds of play', () => {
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
  assert.deepEqual(
    fuel.times,
    PADS.map(() => 0),
  )
})

test('only the nearest eligible driver claims a contested pickup, regardless of join order', () => {
  for (const reverse of [false, true]) {
    const fuel = new Fuel()
    const { first, second } = players()
    const { x, z } = PADS[0]
    first.car.pos.set(x - 1.8, 0.83, z)
    second.car.pos.set(x + 0.8, 0.83, z)
    first.charge = second.charge = 0.25
    fuel.update(reverse ? [second, first] : [first, second], dt)
    assert.equal(first.charge, 0.25)
    assert.equal(second.charge, 1)
  }
})

test('a fast drive through a corner refills once, and the next kickoff resets all pads', () => {
  const { game, first } = players()
  first.car.pos.set(PADS[1].x, 0.83, PADS[1].z + 6)
  first.car.vel.z = -36
  first.charge = 0.25
  first.controls.boost = true
  for (let tick = 0; tick < 40; tick++) game.tick(dt)
  assert.equal(game.pickups, 1)
  assert.ok(first.charge > 0.9 && first.charge < 1)
  assert.ok(game.fuel.times[1] > 7)
  game.restart()
  assert.ok(game.fuel.times.every((time) => time === 0))
})

test('a car boosting at top speed can collect a small bolt exactly once while crossing it', () => {
  const { game, first } = players()
  const pad = PADS.find((p) => p.amount === 0.12)!
  first.car.pos.set(pad.x, 0.83, pad.z + 5)
  first.car.vel.set(0, 0, -54)
  first.controls.boost = true
  first.charge = 0.5
  for (let i = 0; i < 30; i++) game.tick(dt)
  assert.equal(game.pickups, 1)
  assert.ok(Math.abs(first.charge - (0.5 + 0.12 - (30 * dt) / 3)) < 1e-8)
  assert.ok(first.car.pos.z < pad.z - pad.radius)
})
