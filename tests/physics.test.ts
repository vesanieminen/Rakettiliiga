import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { type Car, type Input, spawnCar, spawnBall, surface, step } from '../src/physics.ts'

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

const flatSurfaces = [
  new Vector3(0, 0.83, 0),
  new Vector3(0, 27.17, 0),
  new Vector3(39.17, 14, 0),
  new Vector3(-39.17, 14, 0),
  new Vector3(0, 14, 63.17),
  new Vector3(0, 14, -63.17),
]

function assertNoSlip(car: Car) {
  assert.ok(car.grounded)
  const forward = nose.clone().applyQuaternion(car.q)
  near(car.vel.clone().cross(forward).length(), 0, 1e-9)
  near(car.vel.dot(surface(car.pos).normal), 0, 1e-9)
}

test('clearance is positive inside and continuous around banked corners', () => {
  near(surface(new Vector3(0, 14, 0)).distance, 14)
  near(surface(new Vector3(0, -1, 0)).distance, -1)
  near(surface(new Vector3(39.17, 15, 5)).distance, 0.83)
  const corner = surface(new Vector3(35.5, 23.5, -59.5))
  near(corner.distance, 7.5 - Math.sqrt(27))
  near(corner.normal.dot(new Vector3(-1, -1, 1).normalize()), 1)
})

test('crosses all four walls, ceiling and triple corners smoothly at sustained driving speeds', () => {
  for (const yaw of [0, Math.PI / 2, Math.atan2(32.5, 56.5)]) {
    for (const speed of [16, 28, 36]) {
      const { car, tick } = solo()
      // Drive beside the goal so the longitudinal route uses the main bank.
      car.pos.set(yaw === 0 ? -25 : 0, 0.83, 0)
      car.q.setFromAxisAngle(up, yaw)
      let ceiling = false,
        firstWall = false,
        secondWall = false
      // Across the diagonal, the farthest loop from here back to the floor
      // covers 3 half-diagonals of the core, 2 walls and 4 quarter circles.
      for (let i = 0; i < 285 / (speed * dt); i++) {
        const before = car.q.clone()
        // Constant-speed seam test, independent of throttle tuning.
        car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(speed)
        tick()
        const { normal, distance } = surface(car.pos)
        near(distance, 0.83)
        assertNoSlip(car)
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

test('a stopped car drops off every wall and the ceiling under gravity', () => {
  for (const pos of flatSurfaces.slice(1)) {
    const { car, tick } = solo()
    car.pos.copy(pos)
    car.q.setFromUnitVectors(up, surface(pos).normal)
    tick()
    assert.equal(car.grounded, false)
    for (let i = 0; i < 60; i++) tick()
    assert.ok(car.pos.y < pos.y - 2)
    assert.ok(car.vel.y < -8.9)
    for (let i = 0; i < 600; i++) tick()
    assert.ok(car.grounded && car.pos.y < 3)
  }
})

test('wall and ceiling grip use different speeds and still allow an intentional jump', () => {
  for (const pos of flatSurfaces.slice(1)) {
    const normal = surface(pos).normal
    const limit = normal.y < 0 ? 15 : 8
    for (const speed of [limit - 1, limit + 1, 28]) {
      const { car, tick } = solo()
      car.pos.copy(pos)
      car.q.setFromUnitVectors(up, normal)
      car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(speed)
      tick()
      assert.equal(car.grounded, speed > limit)
      if (!car.grounded) continue
      tick({ jump: true })
      assert.equal(car.grounded, false)
      assert.ok(car.vel.dot(normal) >= 9.59)
      near(up.clone().applyQuaternion(car.q).dot(normal), 1)
    }
  }
})

test('normal throttle reaches the roof, coasting detaches, and braking mid-climb drops the car', () => {
  for (const ceiling of [false, true]) {
    const { car, tick } = solo()
    car.pos.set(-25, 0.83, 0)
    for (let i = 0; i < 800 && car.pos.y < (ceiling ? 27.169 : 11); i++) {
      tick({ throttle: 1 })
      assertNoSlip(car)
    }
    assert.ok(car.pos.y >= (ceiling ? 27.169 : 11))
    for (let i = 0; i < 120 && car.grounded; i++) tick({ brake: ceiling ? 0 : 1 })
    assert.ok(!car.grounded)
    const releaseHeight = car.pos.y
    for (let i = 0; i < 145; i++) tick()
    assert.ok(car.pos.y < releaseHeight - 2)
    for (let i = 0; i < 440; i++) tick()
    assert.ok(car.grounded && car.pos.y < 3)
  }
})

test('low-speed roof impact does not latch regardless of vertical impact speed', () => {
  const { car, tick } = solo()
  car.pos.y = 27.1
  car.q.setFromAxisAngle(nose, Math.PI)
  car.grounded = false
  car.vel.y = 25
  tick()
  assert.ok(!car.grounded && car.vel.y < 0)
  for (let i = 0; i < 100; i++) tick()
  assert.ok(car.pos.y < 21)
})

test('throttle, braking, reverse, nose steering and boost without throttle', () => {
  const { car, tick } = solo()
  for (let i = 0; i < 180; i++) tick({ throttle: 1 })
  near(car.vel.z, -28)
  for (let i = 0; i < 120; i++) tick({ brake: 1 })
  assert.ok(car.vel.z > 0)
  for (let i = 0; i < 150; i++) tick({ boost: true })
  near(car.vel.z, -36)
  for (let i = 0; i < 25; i++) tick({ steer: 1, throttle: 1 })
  assert.ok(car.vel.x > 0)
})

test('reverse reaches 25 m/s in under a second, steers in reverse and brakes to a stop', () => {
  const { car, tick } = solo()
  for (let i = 0; i < 115; i++) tick({ brake: 1 })
  near(car.vel.z, 25)
  for (let i = 0; i < 24; i++) tick({ brake: 1, steer: 1 })
  near(car.vel.length(), 25)
  assert.ok(nose.clone().applyQuaternion(car.q).x < -0.3)
  assert.ok(car.vel.x > 6)
  for (let i = 0; i < 47; i++) tick({ throttle: 1 })
  near(car.vel.length(), 0)
})

const right = new Vector3(1, 0, 0)
const sideSpeed = (car: Car) => car.vel.dot(right.clone().applyQuaternion(car.q))

test('ordinary steering slips slightly and stays tangent on all driving surfaces', () => {
  const corner = new Vector3(32.5, 20.5, 56.5).addScalar(6.67 / Math.sqrt(3))
  for (const pos of [...flatSurfaces, corner]) {
    for (const speed of [28, -25, 36]) {
      const { car, ball, tick } = solo()
      ball.pos.set(-22, 1.8, -51)
      car.pos.copy(pos)
      car.q.setFromUnitVectors(up, surface(pos).normal)
      car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(speed)
      for (let i = 0; i < 20; i++) {
        tick({ throttle: +(speed > 0), brake: +(speed < 0), boost: speed === 36, steer: 1 })
        assert.ok(car.grounded)
        near(car.vel.dot(surface(car.pos).normal), 0)
        assert.ok(Math.abs(sideSpeed(car)) < 0.065 * car.vel.length())
      }
      assert.ok(sideSpeed(car) < -0.8)
      assert.ok(car.vel.dot(nose.clone().applyQuaternion(car.q)) * Math.sign(speed) > 20)
    }
  }
})

test('holding powerslide lets momentum lag the nose, releasing it restores grip progressively', () => {
  for (const speed of [28, -25, 36]) {
    for (const steer of [1, -1]) {
      const { car, ball, tick } = solo()
      ball.pos.set(-30, 1.8, -40)
      car.pos.z = 0
      car.vel.z = -speed
      const pedals = { throttle: +(speed > 0), brake: +(speed < 0), boost: speed === 36 }
      for (let i = 0; i < 12; i++) tick({ ...pedals, slide: true })
      near(car.vel.z, -speed)
      let early = 0
      for (let i = 1; i <= 105; i++) {
        const last = car.pos.clone()
        tick({ ...pedals, steer, slide: true })
        near(car.pos.distanceTo(last.addScaledVector(car.vel, dt)), 0)
        assert.ok(car.vel.length() <= 36 + 1e-8 && car.vel.length() > 19)
        if (i === 15) early = -steer * sideSpeed(car)
        if (i > 55) assert.ok(-steer * sideSpeed(car) > 13)
      }
      const sliding = -steer * sideSpeed(car)
      assert.ok(early > 5 && sliding > early * 1.8)
      assert.ok(nose.clone().applyQuaternion(car.q).z > 0.7)
      tick(pedals)
      assert.ok(-steer * sideSpeed(car) > sliding * 0.8)
      for (let i = 0; i < 29; i++) tick(pedals)
      assert.ok(Math.abs(sideSpeed(car)) < 0.05)
      near(car.vel.length(), Math.abs(speed))
    }
  }
})

test('a neutral jump carries the current skid without forcing a flip', () => {
  const { car, tick } = solo()
  car.vel.z = -28
  for (let i = 0; i < 48; i++) tick({ throttle: 1, slide: true, steer: 1 })
  const before = car.vel.clone()
  assert.ok(sideSpeed(car) < -10)
  tick({ jump: true, slide: true })
  assert.equal(car.grounded, false)
  near(car.flipTime, 0)
  near(car.vel.x, before.x)
  near(car.vel.z, before.z)
  assert.ok(car.vel.y > 9)
})

test('releasing the trigger stops the car promptly, braking stops it sooner and then reverses', () => {
  for (const brake of [0, 1]) {
    const { car, tick } = solo()
    let ticks = 0
    while (car.vel.length() < 28 && ticks++ < 120) tick({ throttle: 1 })
    near(car.vel.length(), 28)
    const start = car.pos.z
    ticks = 0
    while (car.vel.z < -1e-8 && ticks++ < 160) tick({ brake })
    near(car.vel.length(), 0)
    assert.ok(ticks * dt <= (brake ? 0.45 : 1.28))
    assert.ok(start - car.pos.z < (brake ? 6.1 : 18))
    for (let i = 0; i < 30; i++) tick({ brake })
    if (brake) assert.ok(car.vel.z > 0)
    else near(car.vel.length(), 0)
  }
})

test('landing and side impacts keep a brief tangent skid without throwing the car off the track', () => {
  for (const pos of flatSurfaces) {
    const frame = new Quaternion().setFromUnitVectors(up, surface(pos).normal)
    const local = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(frame)
    for (const event of ['landing', 'ball', 'car']) {
      const { car, ball, tick } = solo()
      car.pos.copy(pos)
      car.q.copy(frame)
      car.vel.copy(local(0, 0, -20))
      if (event === 'landing') {
        car.grounded = false
        car.pos.add(local(0, 0.02, 0))
        car.vel.copy(local(14, -8, -20))
        tick()
        assert.ok(car.vel.length() > 10)
      } else if (event === 'ball') {
        ball.pos.copy(pos).add(local(2.98, 0.97, 0))
        ball.vel.copy(local(-36, 0, 0))
        tick()
        assert.ok(ball.vel.dot(local(1, 0, 0)) > 0)
      } else {
        const other = spawnCar(1)
        other.pos.copy(pos).add(local(3.45, 0, 0))
        other.q.copy(frame).multiply(new Quaternion().setFromAxisAngle(up, Math.PI / 2))
        other.vel.copy(local(-22, 0, 0))
        step([car, other], ball, [control(), control()], dt)
        if (other.grounded) near(other.vel.dot(surface(other.pos).normal), 0)
        else assert.ok(pos.y > 1)
        assert.ok(other.vel.length() < 10)
      }
      assert.ok(car.grounded && Math.abs(sideSpeed(car)) > 1)
      near(car.vel.dot(surface(car.pos).normal), 0)
      for (let i = 0; i < 30; i++) tick({ throttle: 1 })
      assert.ok(Math.abs(sideSpeed(car)) < 0.1)
    }
  }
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
  for (const speed of [0, 11, 28, 32, 36]) {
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

test('air steering yaws about world up even on a pitched, banked car', () => {
  for (const steer of [1, -1]) {
    const { car, tick } = solo()
    car.grounded = false
    car.pos.y = 12
    car.q.setFromAxisAngle(right, 0.74).multiply(new Quaternion().setFromAxisAngle(nose, 1.1))
    const initial = nose.clone().applyQuaternion(car.q)
    for (let i = 0; i < 30; i++) tick({ steer, slide: true, boost: true })
    const forward = nose.clone().applyQuaternion(car.q)
    near(forward.y, initial.y)
    assert.ok(forward.x * steer > 0.35)
    assert.ok(car.vel.y > 0 && car.vel.x * steer > 0)
  }
})

test('air roll rotates around the current nose with boost, and allows simultaneous pitch', () => {
  const { car, tick } = solo()
  car.grounded = false
  car.pos.y = 12
  car.q.setFromAxisAngle(right, 0.74)
  const initial = nose.clone().applyQuaternion(car.q)
  for (let i = 0; i < 30; i++) tick({ steer: 1, airRoll: true, boost: true })
  near(nose.clone().applyQuaternion(car.q).distanceTo(initial), 0)
  assert.ok(up.clone().applyQuaternion(car.q).x > 0.7)
  assert.ok(car.vel.y > 0)
  for (let i = 0; i < 12; i++) tick({ steer: 1, airRoll: true, pitch: 1 })
  assert.ok(nose.clone().applyQuaternion(car.q).distanceTo(initial) > 0.1)
  assert.ok(car.angular.x > 1 && car.angular.z < -3)
})

test('a bank can interrupt a flip and a bad landing rolls back onto the tyres smoothly', () => {
  const { car, tick } = solo()
  car.pos.set(-25, 0.83, -50)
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

test('last touch changes on real hit impulses and survives separation, rebounds and the goal', () => {
  const { car, ball, tick } = solo()
  assert.equal(ball.lastTouch, null)
  car.vel.z = -17
  ball.pos.set(0, 1.8, 19.9)
  tick()
  assert.equal(ball.lastTouch, 0)
  const opponent = spawnCar(3)
  opponent.pos.set(0, 0.83, -24)
  opponent.q.setFromAxisAngle(up, Math.PI)
  ball.pos.set(0, 1.8, -20)
  ball.vel.set(0, 0, 5)
  // The overlap is resolved but the ball is already moving away.
  step([opponent], ball, [control()], dt)
  assert.equal(ball.lastTouch, 0)
  opponent.vel.z = 17
  step([opponent], ball, [control()], dt)
  assert.equal(ball.lastTouch, 3)
  ball.pos.set(38.1, 10, 0)
  ball.vel.set(35, 0, 0)
  step([], ball, [], dt)
  assert.ok(ball.vel.x < 0)
  assert.equal(ball.lastTouch, 3)
  ball.pos.set(0, 3, 65.7)
  ball.vel.set(0, 0, 36)
  assert.equal(step([], ball, [], dt), 1)
  assert.equal(ball.lastTouch, 3)
  assert.equal(spawnBall().lastTouch, null)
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
