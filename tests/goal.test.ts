import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { endSurfaces } from '../src/arena.ts'
import { clipCamera } from '../src/goal.ts'
import { type Input, spawnBall, spawnCar, step, surface } from '../src/physics.ts'

const dt = 1 / 120
const up = new Vector3(0, 1, 0)
const forward: Input = { throttle: 1, brake: 0, boost: false, jump: false, steer: 0, pitch: 0, slide: false }

test('the drawn banks, roof and all net panels follow the collision surface', () => {
  const mesh = endSurfaces()
  const positions = mesh.getAttribute('position')
  const point = new Vector3()
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i)
    assert.ok(Math.abs(surface(point).distance) < 0.00001)
  }
  // Also check between the sampled vertices, where a triangle can cut
  // across a curved panel. Tolerate at most 12 mm of chord error.
  const indices = mesh.index!.array
  const centre = new Vector3()
  for (let i = 0; i < indices.length; i += 3) {
    centre.set(0, 0, 0)
    for (let j = 0; j < 3; j++) centre.add(point.fromBufferAttribute(positions, indices[i + j]))
    assert.ok(Math.abs(surface(centre.divideScalar(3)).distance) < 0.012)
  }
  mesh.dispose()
})

test('driving into either goal climbs the rear net, follows the roof and exits above the bar', () => {
  for (const end of [-1, 1])
    for (const boost of [false, true]) {
      const car = spawnCar(0),
        ball = spawnBall()
      car.pos.set(0, 0.83, end * 55)
      if (end === 1) car.q.setFromAxisAngle(up, Math.PI)
      let floor = false,
        rear = false,
        roof = false,
        exit = false
      for (let i = 0; i < 260 && !exit; i++) {
        const before = car.q.clone()
        assert.equal(step([car], ball, [{ ...forward, boost }], dt), 0)
        const { normal, distance } = surface(car.pos)
        assert.ok(car.grounded)
        assert.ok(before.angleTo(car.q) < 0.36)
        assert.ok(Math.abs(distance - 0.83) < 1e-6)
        assert.ok(up.clone().applyQuaternion(car.q).dot(normal) > 0.99999)
        if (end * car.pos.z > 67 && normal.y > 0.999) floor = true
        if (floor && end * car.pos.z > 71 && normal.z * end < -0.999) rear = true
        if (rear && end * car.pos.z > 65 && normal.y < -0.999) roof = true
        if (roof && car.pos.y > 9 && end * car.pos.z < 64) exit = true
      }
      assert.ok(exit)
      assert.equal(ball.scored, false)
    }
})

test('both inside side walls are driveable and the roof requires speed', () => {
  for (const end of [-1, 1])
    for (const side of [-1, 1]) {
      const car = spawnCar(0),
        ball = spawnBall()
      car.pos.set(0, 0.83, end * 68.75)
      car.q.setFromAxisAngle(up, (-side * Math.PI) / 2)
      let sideWall = false
      for (let i = 0; i < 115; i++) {
        step([car], ball, [{ ...forward, boost: true }], dt)
        const { normal } = surface(car.pos)
        assert.ok(car.grounded)
        if (normal.x * side < -0.999 && side * car.pos.x > 11) sideWall = true
      }
      assert.ok(sideWall && car.pos.y > 7.16)
      car.vel.setScalar(0)
      step([car], ball, [], dt)
      assert.ok(!car.grounded)
      for (let i = 0; i < 55; i++) step([car], ball, [], dt)
      assert.ok(car.pos.y < 5.5 && car.vel.y < -8)
    }
})

test('a keeper can stop inside the net and save a ball before the whole-ball crossing', () => {
  for (const end of [-1, 1]) {
    const car = spawnCar(0),
      ball = spawnBall()
    car.pos.set(0, 0.83, end * 68)
    ball.pos.set(0, 1.8, end * 60)
    ball.vel.z = end * 28
    for (let i = 0; i < 40; i++) assert.equal(step([car], ball, [], dt), 0)
    assert.ok(car.pos.z * end > 67)
    assert.equal(ball.lastTouch, 0)
    assert.ok(ball.vel.z * end < 0)
    assert.ok(!ball.scored)
  }
})

test('low shots just inside either post still score once and only across the full-ball line', () => {
  for (const end of [-1, 1])
    for (const side of [-1, 1]) {
      const ball = spawnBall()
      ball.pos.set(side * 10.19, 1.8, end * 60)
      ball.vel.z = end * 35
      let scores = 0
      for (let i = 0; i < 100; i++) {
        const before = ball.pos.z * end
        const result = step([], ball, [], dt)
        if (!result) continue
        assert.equal(result, end)
        assert.ok(before < 65.8 && ball.pos.z * end >= 65.8)
        scores++
      }
      assert.equal(scores, 1)
    }
})

test('the camera arm clears the front posts and crossbar from inside and outside', () => {
  for (const end of [-1, 1]) {
    for (const [x, y, z] of [
      [0, 0.83, 67],
      [11.17, 4, 67],
      [0, 7.17, 66],
      [13, 3, 62],
      [0, 9, 63.17],
      [0, 4, 71.17],
    ]) {
      const car = new Vector3(x, y, z * end)
      for (let i = 0; i < 24; i++)
        for (const pitch of [-0.5, 0.32, 0.95]) {
          const yaw = (i * Math.PI) / 12
          const camera = new Vector3(
            Math.sin(yaw) * Math.cos(pitch),
            Math.sin(pitch),
            Math.cos(yaw) * Math.cos(pitch),
          )
            .multiplyScalar(11)
            .add(car)
          clipCamera(camera, car, 0.65, surface)
          assert.ok(surface(camera).distance > 0.64)
          for (let j = 1; j < 40; j++) assert.ok(surface(camera.clone().lerp(car, j / 40)).distance > 0.15)
        }
    }
  }
})
