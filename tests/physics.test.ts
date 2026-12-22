import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { type Input, spawnCar, spawnBall, surface, step } from '../src/physics.ts'

const dt = 1 / 120
const up = new Vector3(0, 1, 0)
const nose = new Vector3(0, 0, -1)
const control = (options: Partial<Input> = {}): Input => ({
  throttle: 0,
  brake: 0,
  steer: 0,
  pitch: 0,
  jump: false,
  boost: false,
  slide: false,
  ...options,
})
function near(actual: number, expected: number, tolerance = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} should be within ${tolerance} of ${expected}`,
  )
}
function solo() {
  const car = spawnCar(0),
    ball = spawnBall()
  ball.pos.x = 23
  const tick = (options: Partial<Input> = {}) => step([car], ball, [control(options)], dt)
  return { car, ball, tick }
}

test('clearance is positive inside and continuous around banked corners', () => {
  near(surface(new Vector3(0, 14, 0)).distance, 14)
  near(surface(new Vector3(0, -1, 0)).distance, -1)
  near(surface(new Vector3(39.17, 15, 5)).distance, 0.83)
  const corner = surface(new Vector3(35.5, 23.5, -59.5))
  near(corner.distance, 7.5 - Math.sqrt(27))
  near(corner.normal.dot(new Vector3(-1, -1, 1).normalize()), 1)
})

test('crosses all four walls, ceiling and triple corners smoothly across the range of speeds', () => {
  for (const yaw of [0, Math.PI / 2, Math.atan2(32.5, 56.5)]) {
    for (const speed of [4, 22, 36]) {
      const { car, tick } = solo()
      car.pos.set(0, 0.83, 0)
      car.q.setFromAxisAngle(up, yaw)
      let ceiling = false,
        firstWall = false,
        secondWall = false
      // Across the diagonal, the farthest loop from here back to the floor
      // covers 3 half-diagonals of the core, 2 walls and 4 quarter circles.
      for (let i = 0; i < 270 / ((speed - 0.1) * dt); i++) {
        const before = car.q.clone()
        // Constant-speed seam test, independent of throttle tuning.
        car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(speed)
        tick()
        const { normal, distance } = surface(car.pos)
        near(distance, 0.83)
        near(car.vel.dot(normal), 0)
        near(up.clone().applyQuaternion(car.q).dot(normal), 1)
        assert.ok(before.angleTo(car.q) < 0.05)
        if (normal.y < -0.999) ceiling = true
        if (Math.abs(normal.y) < 0.001) {
          if (ceiling) secondWall = true
          else firstWall = true
        }
        if (secondWall && normal.y > 0.999) break
      }
      assert.ok(firstWall && ceiling && secondWall)
      near(car.pos.y, 0.83, 0.01)
    }
  }
})

test('zero-throttle adhesive stop and local-up jump on walls and ceiling', () => {
  for (const pos of [new Vector3(39.17, 14, 0), new Vector3(0, 27.17, 0), new Vector3(0, 14, -63.17)]) {
    const { car, tick } = solo()
    car.pos.copy(pos)
    const normal = surface(pos).normal
    car.q.setFromUnitVectors(up, normal)
    for (let j = 0; j < 180; j++) tick()
    near(pos.distanceTo(car.pos), 0)
    tick({ jump: true })
    assert.equal(car.grounded, false)
    assert.ok(car.vel.dot(normal) >= 9.59)
    near(up.clone().applyQuaternion(car.q).dot(normal), 1)
  }
})

test('throttle, braking, reverse, nose steering and boost without throttle', () => {
  const { car, tick } = solo()
  for (let i = 0; i < 180; i++) tick({ throttle: 1 })
  near(car.vel.z, -22)
  for (let i = 0; i < 120; i++) tick({ brake: 1 })
  assert.ok(car.vel.z > 0)
  for (let i = 0; i < 150; i++) tick({ boost: true })
  near(car.vel.z, -36)
  for (let i = 0; i < 25; i++) tick({ steer: 1, throttle: 1 })
  assert.ok(car.vel.x > 0)
})

test('neutral tap and hold each launch once, preserving momentum and attitude', () => {
  for (const hold of [true, false]) {
    const { car, tick } = solo()
    car.vel.z = -11
    let peak = 0,
      landing = 0
    for (let i = 0; i < 180; i++) {
      tick({ jump: hold || i === 0 })
      if (!car.grounded) near(car.vel.z, -11)
      else if (!landing) landing = i
      near(car.q.angleTo(new Quaternion()), 0)
      peak = Math.max(peak, car.pos.y - 0.83)
    }
    near(peak, 2.56, 0.05)
    near(landing * dt, 1.07, 0.025)
    assert.equal(car.grounded, true)
  }
})

test('one press selects all eight car-relative flips at takeoff and clears the floor', () => {
  for (let i = 0; i < 8; i++) {
    const { car, tick } = solo()
    const heading = new Quaternion().setFromAxisAngle(up, i * 0.19)
    car.q.copy(heading)
    const angle = (Math.PI * i) / 4
    const direction = new Vector3(Math.sin(angle), 0, Math.cos(angle))
    tick({ jump: true, steer: direction.x, pitch: direction.z })
    direction.applyQuaternion(heading)
    assert.ok(car.vel.dot(direction) > 6)
    for (let j = 1; j <= 100; j++) {
      tick()
      if (j === 54) near(up.clone().applyQuaternion(car.q).dot(up), -1, 0.01)
      assert.equal(car.grounded, false)
    }
    near(car.q.angleTo(heading), 0)
    near(car.flipTime, 0)
  }
  const { car, tick } = solo()
  tick({ jump: true, steer: 0.49 })
  near(car.flipTime, 0)
  tick({ jump: false })
  tick({ jump: true, pitch: 1 })
  near(car.flipTime, 0)
})

test('front flips clear flat ground at full speed even if boost stops mid-rotation', () => {
  for (const speed of [0, 11, 22, 32, 36]) {
    for (const boostTicks of [0, 55, 180]) {
      const { car, tick } = solo()
      car.vel.z = -speed
      for (let i = 0; i < 92; i++) {
        tick({ jump: i === 0, pitch: i === 0 ? -1 : 0, boost: i < boostTicks })
        assert.ok(!car.grounded)
        if (i < 91) assert.ok(car.flipTime > 0)
        assert.ok(car.vel.length() <= 36 + 1e-8)
      }
      near(car.flipTime, 0)
      near(car.q.angleTo(new Quaternion()), 0)
      for (let i = 92; i < 180 && !car.grounded; i++) tick({ boost: i < boostTicks })
      assert.ok(car.grounded)
      assert.ok(car.vel.z < 0)
    }
  }
})

test('pulling back after launch produces sustained climb, releasing boost preserves horizontal momentum', () => {
  const { car, tick } = solo()
  tick({ jump: true })
  for (let i = 1; i < 42; i++) tick({ pitch: 1 })
  near(car.q.angleTo(new Quaternion()), Math.PI / 4, 0.04)
  for (let i = 0; i < 120; i++) tick({ boost: true })
  assert.ok(car.pos.y > 8 && car.vel.y > 0 && car.vel.z < -19)
  const velocity = car.vel.clone()
  for (let i = 0; i < 10; i++) tick()
  near(car.vel.z, velocity.z)
  near(car.vel.y, velocity.y - 1.5)
})

test('horizontal stick changes yaw until the roll modifier is held', () => {
  for (const slide of [false, true]) {
    const { car, tick } = solo()
    tick({ jump: true })
    for (let i = 0; i < 30; i++) tick({ steer: 1, slide })
    const forward = nose.clone().applyQuaternion(car.q)
    const top = up.clone().applyQuaternion(car.q)
    if (slide) {
      near(forward.x, 0)
      assert.ok(top.x > 0.5)
    } else {
      near(top.x, 0)
      assert.ok(forward.x > 0.45)
    }
  }
})

test('a bank can interrupt a flip and a bad landing rolls back onto the tyres smoothly', () => {
  const { car, tick } = solo()
  car.pos.z = -50
  car.vel.z = -25
  tick({ jump: true, pitch: -1 })
  assert.ok(car.flipTime > 0)
  for (let i = 0; i < 40; i++) tick()
  near(car.flipTime, 0)
  for (const pitch of [Math.PI / 4, Math.PI]) {
    const landing = solo()
    landing.car.grounded = false
    landing.car.pos.y = 4
    landing.car.q.setFromAxisAngle(new Vector3(1, 0, 0), pitch)
    for (let i = 0; i < 200; i++) {
      const before = landing.car.q.clone()
      const height = landing.car.pos.y
      landing.tick()
      assert.ok(before.angleTo(landing.car.q) < 0.051)
      assert.ok(Math.abs(height - landing.car.pos.y) < 0.2)
    }
    assert.ok(landing.car.grounded)
    near(landing.car.pos.y, 0.83)
    near(up.clone().applyQuaternion(landing.car.q).dot(up), 1)
  }
})

test('head-on car impact separates both drivers and reverses the normal velocity', () => {
  const a = spawnCar(0),
    b = spawnCar(1),
    ball = spawnBall()
  a.pos.set(0, 0.83, 2.45)
  b.pos.set(0, 0.83, -2.45)
  a.vel.z = -27
  b.vel.z = 27
  b.q.setFromAxisAngle(up, Math.PI)
  ball.pos.x = 15
  step([a, b], ball, [control(), control()], dt)
  assert.ok(a.vel.z > 0 && b.vel.z < 0)
  near(a.vel.z + b.vel.z, 0)
  near(a.pos.distanceTo(b.pos), 4.78)
})

test('a simultaneous kickoff sends the ball straight up in either player order', () => {
  for (const boost of [false, true]) {
    for (const reverse of [false, true]) {
      const a = spawnCar(0),
        b = spawnCar(1),
        ball = spawnBall()
      b.pos.set(0, 0.83, -24)
      b.q.setFromAxisAngle(up, Math.PI)
      const cars = reverse ? [b, a] : [a, b]
      let peak = 0
      for (let i = 0; i < 720; i++) {
        const command = control({ throttle: 1, boost: boost && i < 360 })
        assert.equal(step(cars, ball, [command, command], dt), 0)
        near(ball.pos.z, 0)
        near(ball.vel.z, 0)
        near(a.vel.z, -b.vel.z)
        peak = Math.max(peak, ball.pos.y)
      }
      assert.ok(peak > 5)
    }
  }
})

test('ground shots score and boost makes a faster shot, glancing hits deflect', () => {
  const speeds: number[] = []
  for (const boost of [false, true]) {
    const { ball, tick } = solo()
    ball.pos.x = 0
    let goal = 0,
      speed = 0
    for (let i = 0; i < 500 && !goal; i++) {
      goal = tick({ throttle: 1, boost })
      speed = Math.max(speed, ball.vel.length())
    }
    assert.equal(goal, -1)
    speeds.push(speed)
  }
  assert.ok(speeds[1] > speeds[0] + 10)
  const { ball, tick } = solo()
  ball.pos.x = 1.55
  for (let i = 0; i < 130; i++) tick({ boost: true })
  assert.ok(ball.vel.x > 6 && ball.vel.z < -6)
})

test('only a whole-ball crossing scores, once, at either end', () => {
  for (const end of [-1, 1]) {
    const ball = spawnBall()
    ball.pos.z = end * 65.2
    ball.vel.z = end * 60
    assert.equal(step([], ball, [], dt), 0)
    assert.equal(step([], ball, [], dt), end)
    for (let i = 0; i < 60; i++) assert.equal(step([], ball, [], dt), 0)
    assert.ok(ball.vel.z * end < 0)
  }
})

test('maximum-speed shots rebound from a post or the crossbar', () => {
  for (const [x, y] of [
    [11.7, 3],
    [0, 7.85],
  ]) {
    const ball = spawnBall()
    ball.pos.set(x, y, -60)
    ball.vel.z = -60
    for (let i = 0; i < 10; i++) assert.equal(step([], ball, [], dt), 0)
    assert.ok(ball.vel.z > 0)
    if (x > 0) assert.ok(ball.vel.x < 0)
    else assert.ok(ball.vel.y < -1.5)
  }
})

test('repeatable practice lob can be scored with a controlled aerial', () => {
  const { car, ball, tick } = solo()
  car.vel.z = -11
  ball.pos.set(0, 1.81, 4)
  ball.vel.y = 13.8
  let goal = 0
  for (let i = 0; i < 400 && !goal; i++) {
    goal = tick({ jump: i === 0, pitch: i > 0 && i < 33 ? 1 : 0, boost: i >= 42 && i < 125 })
    if (i === 120) {
      assert.ok(car.pos.y > 5 && !car.grounded)
      assert.ok(ball.vel.z < -30)
    }
  }
  assert.equal(goal, -1)
  assert.equal(car.grounded, true)
})
