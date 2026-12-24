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
  new Vector3(0, 35.17, 0),
  new Vector3(71.17, 18, 0),
  new Vector3(-71.17, 18, 0),
  new Vector3(0, 18, 95.17),
  new Vector3(0, 18, -95.17),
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
  near(surface(new Vector3(71.17, 15, 5)).distance, 0.83)
  const corner = surface(new Vector3(67.5, 31.5, -91.5))
  near(corner.distance, 7.5 - Math.sqrt(27))
  near(corner.normal.dot(new Vector3(-1, -1, 1).normalize()), 1)
})

test('crosses all four walls, ceiling and triple corners smoothly at sustained driving speeds', () => {
  for (const yaw of [0, Math.PI / 2, Math.atan2(64.5, 88.5)]) {
    for (const speed of [35, 36]) {
      const { car, tick } = solo()
      // Drive beside the goal so the longitudinal route uses the main bank.
      car.pos.set(yaw === 0 ? -32 : 0, 0.83, 0)
      car.q.setFromAxisAngle(up, yaw)
      let ceiling = false,
        firstWall = false,
        secondWall = false
      // Across the diagonal, the farthest loop from here back to the floor
      // covers 3 half-diagonals of the core, 2 walls and 4 quarter circles.
      for (let i = 0; i < 435 / (speed * dt); i++) {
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
    const limit = normal.y < 0 ? 34 : 12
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

test('bend momentum carries the car to the roof, flat ceiling and slow walls release it', () => {
  for (const ceiling of [false, true]) {
    const { car, tick } = solo()
    car.pos.set(-32, 0.83, 0)
    for (let i = 0; i < 800 && car.pos.y < (ceiling ? 35.169 : 11); i++) {
      tick({ throttle: 1 })
      if (car.pos.y < 35.14) assertNoSlip(car)
    }
    assert.ok(car.pos.y >= (ceiling ? 35.169 : 11))
    for (let i = 0; i < (ceiling ? 2 : 60) && car.grounded; i++) tick({ brake: ceiling ? 0 : 1 })
    assert.ok(!car.grounded)
    const releaseHeight = car.pos.y
    for (let i = 0; i < (ceiling ? 60 : 195); i++) tick()
    assert.ok(car.vel.y < -8)
    assert.ok(car.pos.y < releaseHeight - 2)
    for (let i = 0; i < 440; i++) tick()
    assert.ok(car.grounded && car.pos.y < 3)
  }
})

test('ceiling contact ends as soon as downforce falls below weight, with no release delay', () => {
  for (const speed of [28, 36]) {
    const { car, tick } = solo()
    car.pos.copy(flatSurfaces[1])
    car.q.setFromAxisAngle(nose, Math.PI)
    car.vel.z = -speed
    let ticks = 0
    while (car.grounded && ticks < 20) {
      tick()
      ticks++
    }
    assert.ok(!car.grounded && !car.airJump)
    if (speed === 28) assert.equal(ticks, 1)
    else assert.ok(ticks > 1 && ticks <= 12)
    for (let i = 0; i < 60; i++) tick()
    assert.ok(car.pos.y < 33 && car.vel.y <= -8.99)
    assert.ok(car.vel.z < -26)
  }
})

test('only motion around an upper bend supplies cornering force', () => {
  const inward = new Vector3(-0.6, -0.8, 0)
  for (const along of [true, false]) {
    const { car, tick } = solo()
    car.pos.set(64.5, 28.5, 0).addScaledVector(inward, -6.67)
    car.q.setFromUnitVectors(up, inward)
    if (along) car.q.multiply(new Quaternion().setFromAxisAngle(up, -Math.PI / 2))
    car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(18)
    tick()
    assert.equal(car.grounded, along)
  }
})

test('tyres drift down a wall when gravity exceeds their lateral grip', () => {
  const { car, tick } = solo()
  car.pos.copy(flatSurfaces[2])
  car.q.setFromUnitVectors(up, surface(car.pos).normal)
  car.vel.z = -16
  tick()
  assert.ok(car.grounded && car.vel.y < 0 && car.pos.y < 18)
})

test('low-speed roof impact does not latch regardless of vertical impact speed', () => {
  const { car, tick } = solo()
  car.pos.y = 35.1
  car.q.setFromAxisAngle(nose, Math.PI)
  car.grounded = false
  car.vel.y = 25
  tick()
  assert.ok(!car.grounded && car.vel.y < 0)
  for (let i = 0; i < 100; i++) tick()
  assert.ok(car.pos.y < 29)
})

test('throttle, braking, reverse, nose steering and boost without throttle', () => {
  const { car, tick } = solo()
  for (let i = 0; i < 180; i++) tick({ throttle: 1 })
  near(car.vel.z, -28)
  for (let i = 0; i < 120; i++) tick({ brake: 1 })
  assert.ok(car.vel.z > 0)
  for (let i = 0; i < 150; i++) tick({ boost: true })
  near(car.vel.z, -54)
  for (let i = 0; i < 25; i++) tick({ steer: 1, throttle: 1 })
  assert.ok(car.vel.x > 0)
})

test('reverse reaches 25 m/s in under a second, steers in reverse and brakes to a stop', () => {
  const { car, tick } = solo()
  for (let i = 0; i < 115; i++) tick({ brake: 1 })
  near(car.vel.z, 25)
  for (let i = 0; i < 24; i++) tick({ brake: 1, steer: 1 })
  near(car.vel.length(), 25)
  assert.ok(nose.clone().applyQuaternion(car.q).x < -0.18)
  assert.ok(car.vel.x > 4)
  for (let i = 0; i < 47; i++) tick({ throttle: 1 })
  near(car.vel.length(), 0)
})

const right = new Vector3(1, 0, 0)
const sideSpeed = (car: Car) => car.vel.dot(right.clone().applyQuaternion(car.q))

test('ordinary steering slips slightly and stays tangent on all driving surfaces', () => {
  const corner = new Vector3(64.5, 28.5, 88.5).addScalar(6.67 / Math.sqrt(3))
  for (const pos of [...flatSurfaces, corner]) {
    for (const speed of pos.y > 28 ? [54] : [28, -25, 54]) {
      const { car, ball, tick } = solo()
      ball.pos.set(-22, 2.7, -51)
      car.pos.copy(pos)
      car.q.setFromUnitVectors(up, surface(pos).normal)
      car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(speed)
      for (let i = 0; i < 20; i++) {
        tick({ throttle: +(speed > 0), brake: +(speed < 0), boost: speed === 54, steer: 1 })
        assert.ok(car.grounded)
        near(car.vel.dot(surface(car.pos).normal), 0)
        assert.ok(Math.abs(sideSpeed(car)) < 0.065 * car.vel.length())
      }
      assert.ok(sideSpeed(car) < -0.4)
      assert.ok(car.vel.dot(nose.clone().applyQuaternion(car.q)) * Math.sign(speed) > 20)
    }
  }
})

test('holding powerslide lets momentum lag the nose, releasing it restores grip progressively', () => {
  for (const speed of [28, -25, 54]) {
    for (const steer of [1, -1]) {
      const { car, ball, tick } = solo()
      ball.pos.set(-30, 2.7, -40)
      car.pos.z = 0
      car.vel.z = -speed
      const pedals = { throttle: +(speed > 0), brake: +(speed < 0), boost: speed === 54 }
      for (let i = 0; i < 12; i++) tick({ ...pedals, slide: true })
      near(car.vel.z, -speed)
      let early = 0
      for (let i = 1; i <= 105; i++) {
        const last = car.pos.clone()
        tick({ ...pedals, steer, slide: true })
        near(car.pos.distanceTo(last.addScaledVector(car.vel, dt)), 0)
        assert.ok(car.vel.length() <= 54 + 1e-8 && car.vel.length() > 19)
        if (i === 15) early = -steer * sideSpeed(car)
        if (i > 55) assert.ok(-steer * sideSpeed(car) > 13)
      }
      const sliding = -steer * sideSpeed(car)
      assert.ok(early > 5 && sliding > early * 1.8)
      assert.ok(nose.clone().applyQuaternion(car.q).z > (speed === 54 ? 0.35 : 0.7))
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
    if (surface(pos).normal.y < 0) continue // 20 m/s cannot sustain upside-down driving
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
    for (let i = 0; i < 280; i++) {
      tick({ jump: hold || i === 0 })
      if (!car.grounded) near(car.vel.z, -11)
      else if (!landing) landing = i
      near(car.q.angleTo(new Quaternion()), 0)
      peak = Math.max(peak, car.pos.y - 0.83)
    }
    near(peak, hold ? 9.11 : 3.56, 0.06)
    near(landing * dt, hold ? 2.07 : 1.26, 0.025)
    assert.equal(car.grounded, true)
  }
})

test('a first jump with full steering always launches perpendicular to the driving surface', () => {
  for (const pos of flatSurfaces) {
    const { car, tick } = solo()
    const normal = surface(pos).normal
    car.pos.copy(pos)
    car.q.setFromUnitVectors(up, normal)
    tick({ jump: true, steer: 1, pitch: -1 })
    const impulse = car.vel.clone().addScaledVector(up, 18 * dt)
    near(impulse.distanceTo(normal.clone().multiplyScalar(11.4)), 0)
    near(up.clone().applyQuaternion(car.q).dot(normal), 1)
    assert.ok(!car.grounded && car.airJump && !car.flipTime)
  }
})

test('held forward dips the nose gently on a single jump and lands facing forward', () => {
  for (const boost of [false, true]) {
    const { car, tick } = solo()
    car.vel.z = -28
    const input = { throttle: 1, pitch: -1, boost }
    tick({ ...input, jump: true })
    near(car.q.angleTo(new Quaternion()), 0)
    for (let i = 1; i < 30; i++) tick(input)
    const dip = Math.asin(-nose.clone().applyQuaternion(car.q).y)
    assert.ok(dip > 0.22 && dip < 0.36)
    for (let i = 30; i < 180 && !car.grounded; i++) {
      assert.ok(car.airJump && !car.flipTime)
      assert.ok(up.clone().applyQuaternion(car.q).y > 0.5)
      tick(input)
    }
    assert.ok(car.grounded && car.vel.z < -25)
    near(car.q.angleTo(new Quaternion()), 0)
  }
})

test('airborne pitch responds in both directions without releasing throttle or centring', () => {
  const { car, tick } = solo()
  const push = { pitch: -1, throttle: 1 }
  tick({ ...push, jump: true })
  for (let i = 0; i < 20; i++) tick(push)
  assert.ok(nose.clone().applyQuaternion(car.q).y < -0.1)
  for (let i = 0; i < 20; i++) tick({ throttle: 1, pitch: 1 })
  assert.ok(nose.clone().applyQuaternion(car.q).y > 0.1)
  for (let i = 0; i < 48; i++) tick(push)
  assert.ok(nose.clone().applyQuaternion(car.q).y < -0.05)
})

test('held forward selects one full front flip, even at speed or late in the jump', () => {
  for (const speed of [0, 28, 54]) {
    for (const boost of [false, true]) {
      for (const gap of [2, 24, 65, ...(boost ? [] : [98])]) {
        const { car, tick } = solo()
        const input = { throttle: 1, pitch: -1, boost }
        car.vel.z = -speed
        for (let i = 0; i < gap; i++) tick({ ...input, jump: i === 0 })
        assert.ok(car.airJump && !car.flipTime)
        const start = car.q.clone()
        tick({ ...input, jump: true })
        assert.ok(!car.airJump && car.flipTime > 0)
        near(car.flipAxis.x, -1)
        let inverted = false
        for (let i = 0; i < 100 && car.flipTime > 0; i++) {
          tick(input)
          if (start.angleTo(car.q) > 3) inverted = true
        }
        assert.ok(inverted && !car.flipTime && !car.grounded)
        near(start.angleTo(car.q), 0, 0.09)
        for (let i = 0; i < 240 && !car.grounded; i++) tick(input)
        assert.ok(car.grounded && car.vel.z < 0)
        near(car.q.angleTo(new Quaternion()), 0)
      }
    }
  }
})

test('a forward flip continues through a ball hit and lands on the tyres', () => {
  // Free play kickoff. Hit the ball with the roof or the nose during the turn.
  for (const runUp of [76, 92]) {
    const car = spawnCar(0)
    const ball = spawnBall()
    const forward = control({ pitch: -1, throttle: 1 })
    const tick = (jump = false) => step([car], ball, [{ ...forward, jump }], dt)
    for (let i = 0; i < runUp; i++) tick()
    for (let i = 0; i < 32; i++) tick(i === 0)
    const start = car.q.clone()
    assert.equal(ball.lastTouch, null)
    tick(true)
    for (let i = 0; i < 72 && ball.lastTouch === null; i++) tick()
    assert.equal(ball.lastTouch, car.id)
    assert.ok(ball.vel.z < 0 && car.flipTime > 0)
    for (let i = 0; i < 72 && car.flipTime > 0; i++) tick()
    near(car.q.angleTo(start), 0, 0.09)
    for (let i = 0; i < 180 && !car.grounded; i++) tick()
    assert.ok(car.grounded && car.vel.z < 0)
    near(car.q.angleTo(new Quaternion()), 0)
  }
})

test('the second press samples the entire current stick, including held diagonal input', () => {
  const { car, tick } = solo()
  tick({ pitch: -0.8, steer: 0.6, jump: true })
  for (let i = 0; i < 12; i++) tick({ pitch: -0.8, steer: 0.6 })
  tick({ pitch: -0.8, steer: -0.6, jump: true })
  assert.ok(car.flipTime > 0)
  near(car.flipAxis.x, -0.8)
  near(car.flipAxis.z, 0.6)
})

test('a held pedal stays separate from pitch after losing wheel grip on a wall', () => {
  const { car, tick } = solo()
  car.pos.set(71.17, 18, 0)
  car.q.setFromUnitVectors(up, surface(car.pos).normal)
  const heading = car.q.clone()
  const drive = { throttle: 1 }
  for (let i = 0; i < 12; i++) tick(drive)
  assert.ok(!car.grounded && !car.airJump)
  near(car.q.angleTo(heading), 0)
  tick({ ...drive, jump: true })
  assert.ok(!car.flipTime && !car.airJump && car.vel.x > -2)
})

test('falling off a surface without a jump never grants a second impulse or flip', () => {
  for (const pos of flatSurfaces.slice(1)) {
    for (const steer of [0, 1]) {
      const { car, tick } = solo()
      car.pos.copy(pos)
      car.q.setFromUnitVectors(up, surface(pos).normal)
      tick()
      assert.ok(!car.grounded && !car.airJump)
      tick({ jump: true, steer })
      assert.equal(car.flipTime, 0)
      assert.ok(!car.airJump)
      tick()
      const before = car.vel.clone()
      tick({ jump: true })
      near(car.vel.distanceTo(before.addScaledVector(up, -18 * dt)), 0)
      assert.ok(!car.grounded && !car.airJump)
    }
  }
})

test('a high aerial dodge keeps the current trajectory and adds the directional impulse', () => {
  const { car, tick } = solo()
  tick({ jump: true })
  tick()
  car.pos.y = 14
  car.vel.set(2, 4, -17)
  tick({ jump: true, steer: 1 })
  near(car.vel.x, 9)
  near(car.vel.y, 4 - 18 * dt)
  near(car.vel.z, -17)
  near(car.flipTime, 0.6 - dt, 0.005)
})

test('only the second press selects a flip, in any of eight car-relative directions', () => {
  for (let i = 0; i < 8; i++) {
    const { car, tick } = solo()
    const heading = new Quaternion().setFromAxisAngle(up, i * 0.19)
    car.q.copy(heading)
    const angle = (Math.PI * i) / 4
    const direction = new Vector3(Math.sin(angle), 0, Math.cos(angle))
    tick({ jump: true, steer: -direction.x, pitch: -direction.z })
    near(car.q.angleTo(heading), 0)
    near(car.vel.x, 0)
    near(car.vel.z, 0)
    near(car.vel.y, 11.4 - 18 * dt)
    near(car.flipTime, 0)
    assert.ok(car.airJump)
    tick()
    tick({ jump: true, steer: direction.x, pitch: direction.z })
    assert.ok(!car.airJump && car.flipTime > 0)
    direction.applyQuaternion(heading)
    assert.ok(car.vel.dot(direction) > 6)
    let inverted = false
    for (let j = 1; j <= 100; j++) {
      tick()
      if (up.clone().applyQuaternion(car.q).dot(up) < -0.99) inverted = true
      assert.equal(car.grounded, false)
    }
    assert.ok(inverted)
    near(car.q.angleTo(heading), 0, 0.01)
    tick({ jump: true, pitch: 1 })
    near(car.flipTime, 0)
  }
})

test('a neutral second press adds height once and keeps horizontal momentum', () => {
  for (const [gap, expected] of [
    [2, 13.42],
    [32, 10.72],
    [64, 7.84],
  ]) {
    const { car, tick } = solo()
    car.vel.z = -11
    let peak = 0
    for (let i = 0; i < 360; i++) {
      // Try a third press, then keep holding through landing.
      tick({ jump: i === 0 || i === gap || i >= gap + 5 })
      if (car.grounded) break
      near(car.vel.z, -11)
      near(car.q.angleTo(new Quaternion()), 0)
      near(car.flipTime, 0)
      peak = Math.max(peak, car.pos.y - 0.83)
    }
    near(peak, expected, 0.02)
    assert.ok(car.grounded && !car.airJump)
    tick({ jump: true })
    assert.ok(car.grounded)
    tick()
    tick({ jump: true })
    assert.ok(!car.grounded && car.airJump)
    tick()
    tick({ jump: true })
    assert.ok(car.vel.y > 14 && !car.airJump)
  }
})

test('half stick selects the aerial flip and a held first press never consumes it', () => {
  for (const steer of [0.49, 0.5]) {
    const { car, tick } = solo()
    for (let i = 0; i < 28; i++) tick({ jump: true, steer: 1 })
    near(car.flipTime, 0)
    assert.ok(car.airJump)
    tick()
    tick({ jump: true, steer })
    assert.equal(car.flipTime > 0, steer >= 0.5)
    assert.ok(!car.airJump)
    if (steer < 0.5) assert.ok(car.vel.y > 13)
  }
})

test('early and delayed front flips clear the floor even if boost stops mid-rotation', () => {
  for (const gap of [2, 32, 65]) {
    for (const speed of [0, 11, 28, 36, 54]) {
      for (const boostTicks of [0, 37, 55, 180]) {
        const { car, tick } = solo()
        car.vel.z = -speed
        tick({ jump: true })
        for (let i = 1; i < gap; i++) tick()
        tick({ jump: true, pitch: -1, boost: boostTicks > 0 })
        let duration = 1
        while (car.flipTime > 0 && duration < 100) {
          tick({ boost: duration < boostTicks })
          assert.ok(!car.grounded)
          assert.ok(car.vel.length() <= 54 + 1e-8)
          duration++
        }
        assert.ok(duration >= 72 && duration <= 92)
        near(car.flipTime, 0)
        near(car.q.angleTo(new Quaternion()), 0, 0.01)
        for (let i = duration; i < 270 && !car.grounded; i++) tick({ boost: i < boostTicks })
        assert.ok(car.grounded)
        assert.ok(car.vel.z < 0)
      }
    }
  }
})

test('pulling back after launch produces sustained climb, releasing boost preserves horizontal momentum', () => {
  const { car, tick } = solo()
  tick({ jump: true })
  for (let i = 1; i < 24; i++) tick({ pitch: 1 })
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
  car.pos.set(-31, 0.83, -87)
  car.vel.z = -25
  tick({ jump: true })
  tick()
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
    ball.pos.z = end * 98.1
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
  ball.pos.set(0, 2.7, 19.9)
  tick()
  assert.equal(ball.lastTouch, 0)
  const opponent = spawnCar(3)
  opponent.pos.set(0, 0.83, -24)
  opponent.q.setFromAxisAngle(up, Math.PI)
  ball.pos.set(0, 2.7, -20)
  ball.vel.set(0, 0, 5)
  // The overlap is resolved but the ball is already moving away.
  step([opponent], ball, [control()], dt)
  assert.equal(ball.lastTouch, 0)
  opponent.vel.z = 17
  step([opponent], ball, [control()], dt)
  assert.equal(ball.lastTouch, 3)
  ball.pos.set(70.1, 10, 0)
  ball.vel.set(35, 0, 0)
  step([], ball, [], dt)
  assert.ok(ball.vel.x < 0)
  assert.equal(ball.lastTouch, 3)
  ball.pos.set(0, 3, 98.6)
  ball.vel.set(0, 0, 36)
  assert.equal(step([], ball, [], dt), 1)
  assert.equal(ball.lastTouch, 3)
  assert.equal(spawnBall().lastTouch, null)
})

test('maximum-speed shots rebound from a post or the crossbar', () => {
  for (const [x, y] of [
    [15.7, 3],
    [0, 10.85],
  ]) {
    const ball = spawnBall()
    ball.pos.set(x, y, -92)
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
  ball.pos.set(0, 2.71, 4)
  ball.vel.y = 13.8
  let goal = 0
  for (let i = 0; i < 520 && !goal; i++) {
    goal = tick({
      jump: i === 0,
      jumpDown: i < 2,
      pitch: i >= 2 && i < 8 ? 1 : 0,
      boost: i >= 32 && i < 110,
    })
    if (i === 96) {
      assert.ok(car.pos.y > 5 && !car.grounded)
      assert.ok(ball.vel.z < -30)
    }
  }
  assert.equal(goal, -1)
  assert.equal(car.grounded, true)
})

test('single jump steering switches cleanly between world yaw and trigger roll', () => {
  for (const steer of [-1, 1]) {
    const { car, tick } = solo()
    tick({ jump: true, steer })
    for (let i = 0; i < 20; i++) tick({ steer })
    const heading = nose.clone().applyQuaternion(car.q)
    assert.ok(heading.x * steer > 0.25)
    near(up.clone().applyQuaternion(car.q).distanceTo(up), 0)
    for (let i = 0; i < 18; i++) tick({ steer, airRoll: true })
    near(nose.clone().applyQuaternion(car.q).distanceTo(heading), 0)
    const bank = up.clone().applyQuaternion(car.q).y
    assert.ok(bank < 0.9)
    tick({ steer })
    near(car.angular.z, 0)
    near(up.clone().applyQuaternion(car.q).y, bank)
    assert.ok(nose.clone().applyQuaternion(car.q).distanceTo(heading) > 0.002)
  }
})

test('ground steering has one angular speed from a crawl to full boost, reversed when backing up', () => {
  for (const slide of [false, true]) {
    for (const steer of [-1, 0.4, 1]) {
      for (const speed of [-25, -1, 0, 0.1, 2, 6, 14, 28, 42, 54]) {
        const { car, tick } = solo()
        car.vel.z = -speed
        tick({ throttle: +(speed > 0), brake: +(speed < 0), boost: speed > 28, steer, slide })
        const yaw = 2 * Math.atan2(car.q.y, car.q.w)
        const rate = slide ? 3.5 : 3.28 / 2.5
        near(yaw / dt, -steer * Math.sign(speed) * rate)
      }
    }
  }
})
test('new airborne stick inputs double pitch and roll rates and preserve yaw', () => {
  for (const [input, axis, target] of [
    [{ pitch: -1 }, 'x', -2.1],
    [{ pitch: 1 }, 'x', 5.3],
    [{ steer: 1, airRoll: true }, 'z', -9],
    [{ steer: 1 }, 'y', -2.7],
  ] as const) {
    const { car, tick } = solo()
    tick({ jump: true })
    for (let i = 0; i < 60; i++) tick(input)
    near(car.angular[axis], target, 0.001)
  }
})
test('variable lift is proportional to hold time and stops on release for either jump', () => {
  for (const second of [false, true]) {
    let previous = 0
    for (const held of [0, 5, 10, 20, 36]) {
      const { car, tick } = solo()
      if (second) {
        tick({ jump: true })
        tick()
      }
      tick({ jump: true, jumpDown: held > 0 })
      const start = car.vel.y
      let peak = 0
      for (let i = 0; i < held; i++) tick({ jumpDown: true })
      near(car.vel.y, start + 30 * Math.min(held * dt, second ? 0.18 : 0.26) - 18 * held * dt)
      const release = car.vel.y
      tick({ jumpDown: false })
      near(car.vel.y, release - 18 * dt)
      near(car.liftTime, 0)
      for (let i = 0; i < 235; i++) {
        tick()
        peak = Math.max(peak, car.pos.y)
      }
      assert.ok(peak > previous)
      previous = peak
    }
  }
})

test('the last tick before two seconds allows a second press and the next tick expires it', () => {
  for (const frames of [239, 240, 241])
    for (const steer of [0, 1]) {
      const { car, tick } = solo()
      // A held first jump has just over two seconds of flight.
      for (let i = 0; i < frames; i++) tick({ jump: i === 0, jumpDown: i < 35 })
      assert.equal(car.grounded, false)
      assert.equal(car.airJump, frames < 240)
      const before = car.vel.clone()
      tick({ jump: true, steer })
      assert.equal(car.airJump, false)
      assert.equal(car.flipTime > 0, frames < 240 && steer !== 0)
      if (frames >= 240) near(car.vel.distanceTo(before.addScaledVector(up, -18 * dt)), 0)
      else assert.ok(car.vel.y > before.y)
    }
})

test('countersteer and a left-stick click brake an in-progress flip over multiple ticks', () => {
  for (const cancel of [{ pitch: 1 }, { cancelFlip: true }]) {
    const { car, tick } = solo()
    tick({ jump: true })
    tick()
    tick({ jump: true, pitch: -1 })
    const firstSpeed = car.flipSpeed
    for (let i = 0; i < 9; i++) tick()
    assert.ok(car.flipSpeed > firstSpeed)
    const before = car.q.clone(),
      speed = car.flipSpeed
    tick(cancel)
    assert.ok(car.flipSpeed > 0 && car.flipSpeed < speed)
    assert.ok(car.q.angleTo(before) > 0 && car.flipTorque < 0)
    for (let i = 0; i < 20; i++) tick()
    near(car.flipSpeed, 0)
    near(car.flipTime, 0)
    const canceled = car.q.angleTo(new Quaternion())
    assert.ok(canceled > 0.6 && canceled < 1.6)
    assert.ok(!car.airJump)
    tick({ pitch: 1 })
    assert.ok(car.q.angleTo(new Quaternion()) < canceled)
    for (let i = 0; i < 255 && !car.grounded; i++) tick()
    assert.ok(car.grounded)
    near(car.q.angleTo(new Quaternion()), 0)
  }
})
