import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Session, HZ } from '../src/session.ts'

function symmetric(g: Session) {
  const count = g.drivers.length
  const partners = g.drivers.filter((d) => d.team === 1)
  for (const p of g.drivers) {
    const { pos, q, vel } = p.car
    const radius = Math.hypot(pos.x, pos.z)
    assert.equal(radius, count > 2 ? 37.5 : 36)
    assert.equal(vel.length(), 0)
    const forward = new Vector3(0, 0, -1).applyQuaternion(q)
    assert(forward.dot(new Vector3(-pos.x, 0, -pos.z).normalize()) > 0.999999)
    if (p.team === 0 && count % 2 === 0) {
      assert(partners.some(({ car }) => pos.x === -car.pos.x && pos.z === -car.pos.z))
    }
    assert(g.drivers.every((d) => p === d || pos.distanceTo(d.car.pos) > 6))
  }
}

test('kickoff lanes face centre and are mirrored after joins, departures and goals', () => {
  for (const mode of ['solo', 'coop', 'match'] as const) {
    const g = new Session(mode)
    g.join('a')
    if (mode !== 'solo') g.join('b')
    symmetric(g)
    for (let i = 0; i < 37; i++) g.tick(1 / HZ)
    const left = g.countdown
    if (mode === 'match') {
      g.join('c')
      symmetric(g)
      g.join('d')
    }
    if (mode === 'solo') g.join('b')
    symmetric(g)
    assert.equal(g.countdown, left)
    g.leave('b')
    symmetric(g)
    g.join('next')
    symmetric(g)
    // Parking in the other car's next lane must not move that spawn.
    g.countdown = 0
    g.drivers[1].car.pos.set(-10.5, 0.83, 36)
    g.ball.pos.set(0, 3, -97.7)
    g.ball.vel.z = -36
    g.tick(1 / HZ)
    assert.equal(g.goals, 1)
    symmetric(g)
  }
})
test('four identical inputs give a simultaneous 2v2 kickoff and a vertical rebound', () => {
  const g = new Session('match')
  for (const device of ['a', 'b', 'c', 'd']) g.join(device)
  for (const d of g.drivers) d.controls.boost = true
  for (let n = 0; n < 3 * HZ + 175; n++) g.tick(1 / HZ)
  assert(g.ball.pos.y > 6)
  assert(Math.hypot(g.ball.pos.x, g.ball.pos.z) < 1e-6)
  assert.equal(g.demolitions, 0)
})
