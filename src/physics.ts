import { Quaternion, Vector3 } from 'three'

export type Input = {
  throttle: number
  brake: number
  steer: number
  pitch: number
  jump: boolean
  boost: boolean
  slide: boolean
}

export type Car = {
  id: number
  pos: Vector3
  vel: Vector3
  q: Quaternion
  grounded: boolean
  flipTime: number
  flipAxis: Vector3
  angular: Vector3
  jumpHeld: boolean
}

export type Ball = {
  pos: Vector3
  vel: Vector3
  q: Quaternion
  spin: Vector3
  scored: boolean
  lastTouch: number | null
}

const idle: Input = { throttle: 0, brake: 0, steer: 0, pitch: 0, jump: false, boost: false, slide: false }
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const nose = new Vector3(0, 0, -1)
const coreMin = new Vector3(-32.5, 7.5, -56.5)
const coreMax = new Vector3(32.5, 20.5, 56.5)
const radius = 7.5
const ride = 0.83
const ballRadius = 1.8
const gravity = 18
const thrust = 32
const maxSpeed = 36
const coastDeceleration = 22
const brakeDeceleration = 64
const steeringRate = 3.28
const sharpSteeringRate = 4.88
const flipLift = 12
const flipClearance = 0.16
const flipDuration = 0.6
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
const smooth = (x: number) => x * x * (3 - 2 * x)

export function spawnCar(id: number): Car {
  return {
    id,
    pos: new Vector3([0, 8, -8, 0][id] ?? 0, ride, id === 3 ? 32 : 24),
    vel: new Vector3(),
    q: new Quaternion(),
    grounded: true,
    flipTime: 0,
    flipAxis: new Vector3(),
    angular: new Vector3(),
    jumpHeld: false,
  }
}

export function spawnBall(): Ball {
  return {
    pos: new Vector3(0, ballRadius, 0),
    vel: new Vector3(),
    q: new Quaternion(),
    spin: new Vector3(),
    scored: false,
    lastTouch: null,
  }
}

// Inward gradient and signed clearance for a box swept by a sphere.
// The continuous normal lets wheels traverse seams without changing heading.
export function surface(p: Vector3): { normal: Vector3; distance: number } {
  const normal = p.clone().clamp(coreMin, coreMax).sub(p)
  const length = normal.length()
  if (length > 1e-10) return { normal: normal.divideScalar(length), distance: radius - length }
  // Inside the core, use the nearest flat face (also used by the camera).
  const x = 40 - Math.abs(p.x),
    y = 14 - Math.abs(p.y - 14),
    z = 64 - Math.abs(p.z)
  const distance = Math.min(x, y, z)
  if (distance === y) normal.set(0, p.y <= 14 ? 1 : -1, 0)
  else if (distance === x) normal.set(-Math.sign(p.x), 0, 0)
  else normal.set(0, 0, -Math.sign(p.z))
  return { normal, distance }
}

// Ground contact allows signed speed along the chassis and no lateral slip.
// Apply this immediately when landing or taking a hit, even on the ceiling.
function keepLongitudinalVelocity(car: Car) {
  car.vel.projectOnVector(nose.clone().applyQuaternion(car.q))
}

// The bank eases from full floor grip to a speed-dependent wall ride.
// Only momentum along the tyres counts. A head-on impact cannot pin a car
// to the glass, and the inverted section needs more speed than a wall.
function minimumRideSpeed(normalY: number) {
  return 8 * smooth(clamp(1 - normalY / 0.7, 0, 1)) + 7 * Math.max(0, -normalY)
}

function releaseIfSlow(car: Car) {
  const up = Y.clone().applyQuaternion(car.q)
  if (car.vel.length() >= minimumRideSpeed(up.y)) return
  car.grounded = false
  // Ease the tyres off vertical glass. Otherwise a gravity vector exactly
  // parallel to the wall could cause repeated contact on the next tick.
  car.vel.addScaledVector(up, 1.65 * (1 - Math.abs(up.y)))
}

function attach(car: Car, normal: Vector3, distance: number) {
  const up = Y.clone().applyQuaternion(car.q)
  const transport = new Quaternion().setFromUnitVectors(up, normal)
  car.pos.addScaledVector(normal, ride - distance)
  // Carry both orientation and momentum around the bend, even at zero throttle.
  if (car.grounded) car.vel.applyQuaternion(transport)
  car.q.premultiply(transport).normalize()
  keepLongitudinalVelocity(car)
  car.grounded = true
  car.angular.set(0, 0, 0)
  car.flipTime = 0
}

function drive(car: Car, input: Input, dt: number) {
  const forward = nose.clone().applyQuaternion(car.q)
  let speed = car.vel.dot(forward)
  const pedal = input.boost ? 1 : input.throttle - input.brake
  if (pedal === 0 || speed * pedal < 0) {
    const decel = pedal === 0 ? coastDeceleration : Math.abs(pedal) * brakeDeceleration
    speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - decel * dt)
  } else {
    const limit = pedal > 0 ? 28 : 13
    const accel = (pedal > 0 ? 40 : 32) * (1 - 0.5 * Math.min(1, Math.abs(speed) / limit))
    if (Math.abs(speed) < limit) speed = clamp(speed + pedal * accel * dt, -limit, limit)
    else if (!input.boost) speed = Math.sign(speed) * Math.max(limit, Math.abs(speed) - 14 * dt)
  }
  // Gravity opposes a climb and assists a descent, without introducing
  // any lateral sliding on the pitch. The motor can still sustain a climb.
  if (speed !== 0) speed -= gravity * forward.y * dt
  if (input.boost) speed += thrust * dt
  speed = clamp(speed, -maxSpeed, maxSpeed)
  // The same modifier that rolls in flight tightens the steering on a surface.
  const rate = (input.slide ? sharpSteeringRate : steeringRate) / (1 + Math.abs(speed) * 0.021)
  const yaw = -input.steer * rate * clamp(speed / 2.5, -1, 1) * dt
  car.q.multiply(new Quaternion().setFromAxisAngle(Y, yaw)).normalize()
  car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(speed)
}

function jump(car: Car, input: Input) {
  car.grounded = false
  const up = Y.clone().applyQuaternion(car.q)
  const amount = Math.hypot(input.steer, input.pitch)
  if (amount < 0.5) {
    car.vel.addScaledVector(up, 9.6)
    return
  }
  const direction = new Vector3(input.steer, 0, input.pitch).normalize()
  car.flipAxis.crossVectors(Y, direction)
  // Reserve enough vertical speed for a boosted forward flip. Clamping the
  // combined impulse alone robs a fast car of lift and drives its nose into
  // the floor before it can finish the rotation.
  car.vel.addScaledVector(direction.applyQuaternion(car.q), 7)
  const tangentLimit = Math.sqrt(maxSpeed ** 2 - flipLift ** 2)
  car.vel.projectOnPlane(up).clampLength(0, tangentLimit).addScaledVector(up, flipLift)
  car.flipTime = flipClearance + flipDuration
}

function fly(car: Car, input: Input, dt: number) {
  if (car.flipTime > 0) {
    // Delay the rotation until the 4.79 m body clears its launch surface.
    const phase = (remaining: number) => smooth(clamp(1 - remaining / flipDuration, 0, 1))
    const before = phase(car.flipTime)
    car.flipTime = Math.max(0, car.flipTime - dt)
    const angle = 2 * Math.PI * (phase(car.flipTime) - before)
    car.q.multiply(new Quaternion().setFromAxisAngle(car.flipAxis, angle))
  } else {
    const target = new Vector3(
      2.65 * input.pitch,
      input.slide ? 0 : -2.7 * input.steer,
      input.slide ? -4.5 * input.steer : 0,
    )
    car.angular.lerp(target, 1 - Math.exp(-22 * dt))
    const speed = car.angular.length()
    if (speed > 1e-6)
      car.q.multiply(new Quaternion().setFromAxisAngle(car.angular.clone().divideScalar(speed), speed * dt))
  }
  car.q.normalize()
  if (input.boost) car.vel.addScaledVector(nose.clone().applyQuaternion(car.q), thrust * dt)
  car.vel.y -= gravity * dt
  car.vel.clampLength(0, maxSpeed)
}

// Distance from the car's centre to its rounded box in the direction
// of the landing surface. Always at least the 0.83 m ride height.
function supportAlong(n: Vector3) {
  return 0.24 + 0.72 * Math.abs(n.x) + 0.59 * Math.abs(n.y) + 2.15 * Math.abs(n.z)
}

function constrainCar(car: Car, dt: number) {
  const { normal, distance } = surface(car.pos)
  if (car.grounded) return attach(car, normal, distance)
  // Rounded box support in the direction of the contact. Land wheels-first.
  const local = normal.clone().applyQuaternion(car.q.clone().invert())
  if (distance > supportAlong(local) + 1e-8) return
  car.flipTime = 0
  // Below the grip threshold, resolve penetration without catching the
  // car on the wall as it falls. A landing on the floor always has grip.
  const approach = car.vel.dot(normal)
  if (car.vel.lengthSq() - approach * approach + 1e-8 < minimumRideSpeed(normal.y) ** 2) {
    car.pos.addScaledVector(normal, supportAlong(local) - distance)
    if (approach < 0) car.vel.addScaledVector(normal, -1.08 * approach)
    return
  }
  const turn = 6 * dt
  if (local.y > Math.cos(turn)) return attach(car, normal, distance)
  if (approach < 0) car.vel.addScaledVector(normal, -(local.y < 0 ? 1.15 : 1) * approach)
  // Recover over a few ticks with the contact point on the surface, rather
  // than teleporting the centre down by a metre on a nose-first landing.
  // Preserve the nose direction when perfectly inverted.
  const up = Y.clone().applyQuaternion(car.q)
  const axis = up.cross(normal)
  if (axis.lengthSq() < 1e-8) axis.copy(nose).applyQuaternion(car.q)
  car.q.premultiply(new Quaternion().setFromAxisAngle(axis.normalize(), turn)).normalize()
  local.copy(normal).applyQuaternion(car.q.clone().invert())
  car.pos.addScaledVector(normal, supportAlong(local) - distance)
}

function moveCar(car: Car, input: Input, dt: number) {
  const launch = input.jump && !car.jumpHeld && car.grounded
  car.jumpHeld = input.jump
  if (launch) jump(car, input)
  if (car.grounded) drive(car, input, dt)
  else fly(car, input, dt)
  car.pos.addScaledVector(car.vel, dt)
  constrainCar(car, dt)
}

// Two longitudinal capsules give a stable contact even during side impacts.
function carContact(a: Car, b: Car, dt: number) {
  const offset = b.pos.clone().sub(a.pos)
  if (offset.lengthSq() > 25) return
  const u = nose.clone().applyQuaternion(a.q)
  const v = nose.clone().applyQuaternion(b.q)
  const uv = u.dot(v),
    x = u.dot(offset),
    y = v.dot(offset)
  const segment = (d: number) => clamp(d, -1.43, 1.43)
  let t = segment((x - uv * y) / Math.max(1e-8, 1 - uv * uv))
  const s = segment(uv * t - y)
  t = segment(x + uv * s)
  const n = offset.addScaledVector(v, s).addScaledVector(u, -t)
  const distance = n.length()
  if (distance >= 1.92) return
  if (distance < 1e-8) n.copy(X).applyQuaternion(a.q)
  else n.divideScalar(distance)
  a.pos.addScaledVector(n, -(1.92 - distance) / 2)
  b.pos.addScaledVector(n, (1.92 - distance) / 2)
  const impulse = Math.max(0, a.vel.dot(n) - b.vel.dot(n)) * 0.72
  a.vel.addScaledVector(n, -impulse).clampLength(0, maxSpeed)
  b.vel.addScaledVector(n, impulse).clampLength(0, maxSpeed)
  a.flipTime = b.flipTime = 0
  constrainCar(a, dt)
  constrainCar(b, dt)
}

// A rounded local box rotates with the chassis, including during somersaults.
const carHalf = new Vector3(0.74, 0.57, 2.17)
const carMin = carHalf.clone().negate()
function hitBall(car: Car, ball: Ball, contactPosition: Vector3, contactVelocity: Vector3) {
  const relative = contactPosition.clone().sub(car.pos)
  if (relative.lengthSq() > 25) return
  const local = relative.applyQuaternion(car.q.clone().invert())
  const n = local.clone().sub(local.clamp(carMin, carHalf))
  const distance = n.length()
  const combined = ballRadius + 0.22
  if (distance >= combined) return
  if (distance < 1e-8) n.copy(nose)
  else n.divideScalar(distance)
  n.applyQuaternion(car.q)
  ball.pos.addScaledVector(n, combined - distance)
  car.flipTime = 0
  const closing = car.vel.dot(n) - contactVelocity.dot(n)
  if (closing <= 0) return
  ball.lastTouch = car.id
  const impulse = closing * 1.64
  ball.vel.addScaledVector(n, impulse)
  car.vel.addScaledVector(n, -impulse * 0.085).clampLength(0, maxSpeed)
  if (car.grounded) keepLongitudinalVelocity(car)
  ball.spin.addScaledVector(n.cross(car.vel), -0.12)
}

function bounce(ball: Ball, normal: Vector3, distance: number, dt: number) {
  if (distance >= ballRadius) return
  ball.pos.addScaledVector(normal, ballRadius - distance)
  const approach = ball.vel.dot(normal)
  if (approach >= 0) return
  const resting = approach > -1
  ball.vel.addScaledVector(normal, -approach * (resting ? 1 : 1.67))
  if (resting) {
    ball.vel.multiplyScalar(Math.exp(-0.26 * dt))
    if (ball.vel.lengthSq() < 0.001) ball.vel.set(0, 0, 0)
  }
  const rolling = normal.clone().cross(ball.vel).divideScalar(ballRadius)
  ball.spin.lerp(rolling, resting ? 1 - Math.exp(-8 * dt) : 0.38)
}

// At the goals only the ball passes through the glass. The lower bank tapers
// smoothly away beside each opening so a rolling shot can reach the net.
function goalContact(ball: Ball, dt: number) {
  const p = ball.pos
  const sx = p.x < 0 ? -1 : 1,
    sz = Math.sign(p.z)
  const x = Math.abs(p.x),
    z = Math.abs(p.z)
  bounce(ball, Y, p.y, dt)
  if (z >= 64) {
    bounce(ball, new Vector3(-sx, 0, 0), 12 - x, dt)
    bounce(ball, new Vector3(0, -1, 0), 8 - p.y, dt)
    bounce(ball, new Vector3(0, 0, -sz), 72 - z, dt)
    return
  }
  const r = ballRadius + (radius - ballRadius) * smooth(clamp((x - 12) / 10, 0, 1))
  if (r > ballRadius && p.y < r && z > 64 - r) {
    const n = new Vector3(0, r - p.y, -sz * (z - (64 - r)))
    const length = n.length()
    bounce(ball, n.divideScalar(length), r - length, dt)
  } else {
    // Nearest points of the two solid half-planes around the mouth.
    const post = new Vector3(-sx * Math.max(0, 12 - x), 0, -sz * (64 - z))
    const postDistance = post.length()
    bounce(ball, post.normalize(), postDistance, dt)
    const bar = new Vector3(0, -Math.max(0, 8 - p.y), -sz * (64 - Math.abs(p.z)))
    const barDistance = bar.length()
    bounce(ball, bar.normalize(), barDistance, dt)
  }
}

function moveBall(cars: Car[], ball: Ball, dt: number): number {
  const lastZ = ball.pos.z
  ball.vel.y -= gravity * dt
  ball.vel.multiplyScalar(Math.exp(-0.045 * dt)).clampLength(0, 60)
  ball.pos.addScaledVector(ball.vel, dt)
  // Resolve simultaneous shots against one snapshot. Otherwise a second
  // driver would hit a ball already displaced and accelerated by the first.
  const contactPosition = ball.pos.clone(),
    contactVelocity = ball.vel.clone()
  for (const car of cars) hitBall(car, ball, contactPosition, contactVelocity)
  ball.vel.clampLength(0, 60)
  ball.spin.clampLength(0, 12)
  const p = ball.pos
  if (Math.abs(p.x) < 22 && Math.abs(p.z) > 56.5 && p.y < 14) goalContact(ball, dt)
  else {
    const { normal, distance } = surface(p)
    bounce(ball, normal, distance, dt)
  }
  const angularSpeed = ball.spin.length()
  if (angularSpeed > 1e-6) {
    const turn = new Quaternion().setFromAxisAngle(
      ball.spin.clone().divideScalar(angularSpeed),
      angularSpeed * dt,
    )
    ball.q.premultiply(turn).normalize()
  }
  const end = Math.sign(p.z)
  const line = 64 + ballRadius
  if (
    !ball.scored &&
    end * lastZ < line &&
    Math.abs(p.z) >= line &&
    Math.abs(p.x) <= 12 - ballRadius &&
    p.y <= 8 - ballRadius
  ) {
    ball.scored = true
    return end
  }
  return 0
}

// Called with a fixed 1/120 s tick. At the speed limits even a head-on
// car/ball pair closes by at most 0.8 m per tick, well below a ball radius.
export function step(cars: Car[], ball: Ball, inputs: Input[], dt: number): number {
  for (let i = 0; i < cars.length; i++) moveCar(cars[i], inputs[i] ?? idle, dt)
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) carContact(cars[i], cars[j], dt)
  }
  const goal = moveBall(cars, ball, dt)
  // Include any loss of momentum from car and ball contacts in this tick.
  for (const car of cars) if (car.grounded) releaseIfSlow(car)
  return goal
}
