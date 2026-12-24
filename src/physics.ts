import { Quaternion, Vector3 } from 'three'
import { ballRadius, bar, goalSurface, halfWidth, height, line, post, radius } from './goal'

// Only the live simulation supplies a listener. AI predictions and
// practice probes can run the exact same physics without audible events.
export type Contact = 'strike' | 'rebound' | 'frame' | 'cars' | 'landing' | 'blast' | 'lift' | 'flip'
export type Listener = (kind: Contact, position: Vector3, speed: number) => void

export type Input = {
  throttle: number
  brake: number
  steer: number
  pitch: number
  jump: boolean
  jumpDown?: boolean
  cancelFlip?: boolean
  boost: boolean
  slide: boolean
  airRoll?: boolean
  roll?: number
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
  readonly airJump: boolean
  jumpWindow: number
  liftTime: number
  liftAxis: Vector3
  flipDrive: number
  flipSpeed: number
  flipTorque: number
  flipBrake: number
  pitchAssist: boolean
  team?: number
  respawn: number
  demolishedBy?: number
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
const coreMin = new Vector3(radius - halfWidth, radius, radius - line)
const coreMax = new Vector3(halfWidth - radius, height - radius, line - radius)
const ride = 0.83
const gravity = 18
export const thrust = 48
export const maxSpeed = 54
const coastDeceleration = 22
const brakeDeceleration = 64
const steeringRate = 3.28
const sharpSteeringRate = 4.88
const jumpLift = 11.4
const liftAcceleration = 30
const jumpHold = 0.26
export const doubleWindow = 2
// A short thruster burn followed by angular braking. Integrating the two
// torque impulses from rest yields about one revolution in free space.
const flipBurn = 0.15
const spinAcceleration = 140
const peakSpin = flipBurn * spinAcceleration
const spinBrake = peakSpin ** 2 / (4 * Math.PI - peakSpin * flipBurn)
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
    get airJump() {
      return this.jumpWindow > 0
    },
    jumpWindow: 0,
    liftTime: 0,
    liftAxis: new Vector3(),
    flipDrive: 0,
    flipSpeed: 0,
    flipTorque: 0,
    flipBrake: 0,
    pitchAssist: false,
    respawn: 0,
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
  if (Math.abs(p.x) < post + 10 && Math.abs(p.z) > coreMax.z && p.y < height / 2) return goalSurface(p)
  const normal = p.clone().clamp(coreMin, coreMax).sub(p)
  const length = normal.length()
  if (length > 1e-10) return { normal: normal.divideScalar(length), distance: radius - length }
  // Inside the core, use the nearest flat face (also used by the camera).
  const x = halfWidth - Math.abs(p.x),
    y = height / 2 - Math.abs(p.y - height / 2),
    z = line - Math.abs(p.z)
  const distance = Math.min(x, y, z)
  if (distance === y) normal.set(0, p.y <= height / 2 ? 1 : -1, 0)
  else if (distance === x) normal.set(-Math.sign(p.x), 0, 0)
  else normal.set(0, 0, -Math.sign(p.z))
  return { normal, distance }
}

// The tyres absorb the normal impact. Retain the skid across a curved seam or
// a side hit, but a purely sideways landing cannot turn into forward drive.
function keepLongitudinalVelocity(car: Car) {
  const forward = nose.clone().applyQuaternion(car.q)
  const right = X.clone().applyQuaternion(car.q)
  const speed = car.vel.dot(forward)
  const limit = 1.5 * Math.abs(speed)
  const lateral = clamp(car.vel.dot(right), -limit, limit)
  car.vel.copy(forward).multiplyScalar(speed).addScaledVector(right, lateral)
}

// Estimate normal force per unit mass. Gravity presses tyres into the floor
// and pulls them off an inverted surface. Track the changing normal along
// the actual direction of travel to get v²/r in a bend. Travelling across
// the bend (along its axis) does not supply that acceleration.
const aero = gravity / (34 * 34)
function wheelLoad(car: Car, normal: Vector3) {
  const tangent = car.vel.clone().projectOnPlane(normal)
  const speed = tangent.length()
  if (speed < 1e-5) return gravity * normal.y
  const probe = 0.12 / speed
  const ahead = surface(car.pos.clone().addScaledVector(tangent, probe)).normal
  const bend = Math.max(0, -ahead.sub(normal).dot(tangent) / probe)
  return gravity * normal.y + aero * speed * speed + bend
}

function supported(car: Car, normal: Vector3) {
  if (normal.y > 0.2) return true
  // On steep walls require a little tyre load for traction. On a flat
  // ceiling downforce alone must counter the full weight of the car.
  return wheelLoad(car, normal) > 2.25 * (1 - normal.y * normal.y)
}

function releaseIfUnsupported(car: Car) {
  const up = Y.clone().applyQuaternion(car.q)
  if (supported(car, up)) return
  car.grounded = false
  car.jumpWindow = 0
  // A small separation avoids catching the same vertical face as we fall.
  // Separation on the ceiling comes entirely from gravity.
  car.vel.addScaledVector(up, 1.2 * (1 - Math.abs(up.y)))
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
  car.jumpWindow = car.liftTime = 0
  car.pitchAssist = false
  car.angular.set(0, 0, 0)
  stopFlip(car)
}

function drive(car: Car, input: Input, dt: number) {
  const forward = nose.clone().applyQuaternion(car.q)
  const right = X.clone().applyQuaternion(car.q)
  const longitudinal = car.vel.dot(forward)
  const sign = Math.sign(longitudinal)
  // Grip recovers at walking pace. A near-stationary collision should not
  // turn a tiny sideways impulse into a new heading under reverse or boost.
  const slip =
    Math.atan2(sign * car.vel.dot(right), Math.abs(longitudinal)) *
    clamp(Math.abs(longitudinal) / 2.5, 0, 1)
  let speed = sign * car.vel.length()
  const pedal = input.boost ? 1 : input.throttle - input.brake
  if (pedal === 0 || speed * pedal < 0) {
    const decel = pedal === 0 ? coastDeceleration : Math.abs(pedal) * brakeDeceleration
    speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - decel * dt)
  } else {
    const limit = (pedal > 0 ? 28 : 25) * (input.slide ? 1 - 0.18 * Math.abs(input.steer) : 1)
    const accel = 40 * (1 - 0.5 * Math.min(1, Math.abs(speed) / limit))
    if (Math.abs(speed) < limit) speed = clamp(speed + pedal * accel * dt, -limit, limit)
    else if (!input.boost) speed = Math.sign(speed) * Math.max(limit, Math.abs(speed) - 14 * dt)
  }
  // Follow the direction of travel up a bank, even when the tail swings out.
  if (speed !== 0) speed -= gravity * (forward.y * Math.cos(slip) + right.y * Math.sin(slip)) * dt
  if (input.boost) speed += thrust * dt
  speed = clamp(speed, -maxSpeed, maxSpeed)
  // Retain low-speed manoeuvrability and the separate handbrake turn.
  const steering = 1 - 0.6 * smooth(clamp((Math.abs(speed) - 6) / 22, 0, 1))
  const rate = (input.slide ? sharpSteeringRate : steeringRate * steering) / (1 + Math.abs(speed) * 0.021)
  const yaw = -input.steer * rate * clamp(speed / 2.5, -1, 1) * dt
  car.q.multiply(new Quaternion().setFromAxisAngle(Y, yaw)).normalize()
  // Turning the chassis leaves momentum on the old heading. Lateral tyre
  // grip steers it back. A handbrake turn lets the tail move out for longer.
  const pace = smooth(clamp(Math.abs(speed) / 22, 0, 1))
  const skid = smooth(clamp(Math.abs(slip) / 0.64, 0, 1))
  const grip = input.slide ? 3.2 + 11 * (1 - pace) : 39 + 36 * (1 - pace) - 29 * skid
  const angle = clamp((slip + yaw) * Math.exp(-grip * dt), -0.95, 0.95)
  car.vel.set(Math.sin(angle), 0, -Math.cos(angle)).applyQuaternion(car.q).multiplyScalar(speed)
  // When crossing a steep wall, gravity can exceed lateral tyre friction.
  // Let the car drift downhill before contact gives way completely.
  if (Math.abs(right.y) > 0.12) {
    const load = Math.max(0, wheelLoad(car, Y.clone().applyQuaternion(car.q)))
    const downhill = Math.max(0, gravity * Math.abs(right.y) - 1.6 * load)
    car.vel.addScaledVector(right, -Math.sign(right.y) * downhill * dt).clampLength(0, maxSpeed)
  }
}

export function canJump(car: Car) {
  return !car.respawn && !car.jumpHeld && (car.grounded || car.airJump)
}

function stopFlip(car: Car) {
  car.flipTime = car.flipDrive = car.flipTorque = car.flipSpeed = car.flipBrake = 0
}

function jump(car: Car, input: Input) {
  const up = Y.clone().applyQuaternion(car.q)
  const first = car.grounded
  if (first) car.pitchAssist = input.throttle > 0 && input.pitch < -0.15
  car.jumpWindow = first ? doubleWindow : 0
  car.grounded = false
  car.liftTime = 0
  if (first || Math.hypot(input.steer, input.pitch) < 0.5) {
    // Initial suspension impulse followed by a finite burn. Remember the
    // launch normal so turning does not redirect the remaining jump thrust.
    car.liftAxis.copy(up)
    car.vel.addScaledVector(up, first ? jumpLift : 10.8)
    car.liftTime = first ? jumpHold : 0.18
    return
  }
  const direction = new Vector3(input.steer, 0, input.pitch).normalize()
  car.flipAxis.crossVectors(Y, direction)
  car.flipDrive = flipBurn
  car.vel.addScaledVector(direction.applyQuaternion(car.q), 7)

  // A low dodge needs clearance for the nose and an early downward boost.
  // Apply a normal impulse only near the takeoff surface.
  const { distance, normal } = surface(car.pos)
  const clearance = Math.max(0, distance - ride)
  if (up.dot(normal) > 0.5 && clearance < 5) {
    const lift = 16 * (1 - smooth(clearance / 5))
    car.vel.addScaledVector(normal, Math.max(0, lift - car.vel.dot(normal)))
  }
}

function fly(car: Car, input: Input, dt: number, launch: boolean) {
  car.jumpWindow = car.jumpWindow <= dt + 1e-8 ? 0 : car.jumpWindow - dt
  if (input.pitch >= -0.15) car.pitchAssist = false
  if (!launch) {
    if (!(input.jumpDown ?? input.jump)) car.liftTime = 0
    const burn = Math.min(dt, car.liftTime)
    car.vel.addScaledVector(car.liftAxis, liftAcceleration * burn)
    car.liftTime -= burn
  }

  // The stick selects a torque axis on the second press. An opposing
  // input cuts the motor and adds braking torque, never setting an angle.
  const flipping = car.flipDrive > 0 || car.flipSpeed > 0
  let spin = 0
  if (flipping) {
    const opposition = clamp(input.steer * car.flipAxis.z - input.pitch * car.flipAxis.x, 0, 1)
    if (!launch && (opposition > 0.3 || input.cancelFlip)) {
      car.flipDrive = 0
      car.flipBrake = Math.max(car.flipBrake, input.cancelFlip ? 1 : opposition)
    }
    const before = car.flipSpeed
    const burn = Math.min(dt, car.flipDrive)
    car.flipDrive = Math.max(0, car.flipDrive - burn)
    const brake = spinBrake + 64 * car.flipBrake
    car.flipSpeed = Math.max(0, before + spinAcceleration * burn - brake * (dt - burn))
    car.flipTorque = (car.flipSpeed - before) / dt
    spin = (before + car.flipSpeed) * 0.5
    // This estimate is for the camera and HUD only. Collisions and input
    // change the remaining spin on the very next tick.
    car.flipTime = car.flipDrive + (car.flipSpeed + spinAcceleration * car.flipDrive) / brake
    car.angular.multiplyScalar(Math.exp(-22 * dt))
  } else if (!launch) {
    // W doubles as throttle and pitch. If already held on takeoff, ease
    // off as the nose dips. A fresh pitch command has full authority.
    const dip = car.pitchAssist ? -nose.clone().applyQuaternion(car.q).dot(car.liftAxis) : 0
    const pitchRate = input.pitch < 0 ? 2.1 * clamp(1 - dip / 0.47, 0, 1) : 5.3
    const target = new Vector3(
      pitchRate * input.pitch,
      input.airRoll ? 0 : -2.7 * input.steer,
      -9 * (input.roll || (input.airRoll ? input.steer : 0)),
    )
    if (input.airRoll) car.angular.y = 0
    else if (!input.roll) car.angular.z = 0
    car.angular.lerp(target, 1 - Math.exp(-22 * dt))
  }
  // Heading is world-relative. Integrate both player and dodge torques in
  // the car's pitch/roll plane, preserving inertia during a change of input.
  car.q.premultiply(new Quaternion().setFromAxisAngle(Y, car.angular.y * dt))
  const local = new Vector3(car.angular.x, 0, car.angular.z).addScaledVector(car.flipAxis, spin)
  const speed = local.length()
  if (speed > 1e-6) car.q.multiply(new Quaternion().setFromAxisAngle(local.divideScalar(speed), speed * dt))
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

function constrainCar(car: Car, dt: number, contact?: Listener) {
  const { normal, distance } = surface(car.pos)
  if (car.grounded) return attach(car, normal, distance)
  // Rounded box support in the direction of the contact. Land wheels-first.
  const local = normal.clone().applyQuaternion(car.q.clone().invert())
  if (distance > supportAlong(local) + 1e-8) return
  stopFlip(car)
  // Below the grip threshold, resolve penetration without catching the
  // car on the wall as it falls. A landing on the floor always has grip.
  const approach = car.vel.dot(normal)
  if (approach < -3) contact?.('landing', car.pos, -approach)
  if (!supported(car, normal) || (normal.y < 0.2 && approach > 0.01)) {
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

function moveCar(car: Car, input: Input, dt: number, contact?: Listener) {
  const launch = input.jump && canJump(car)
  car.jumpHeld = input.jump
  if (launch) {
    contact?.(car.grounded ? 'lift' : 'flip', car.pos, car.vel.length())
    jump(car, input)
  }
  if (car.grounded) drive(car, input, dt)
  else fly(car, input, dt, launch)
  car.pos.addScaledVector(car.vel, dt)
  constrainCar(car, dt, contact)
}

// Only substantial lateral movement should create tyre scrub and smoke.
export function skidLevel(car: Car, input: Input) {
  if (!input.slide || !car.grounded) return 0
  const lateral = Math.abs(car.vel.dot(X.clone().applyQuaternion(car.q)))
  return smooth(clamp((lateral - 2) / 11, 0, 1))
}

const DEMO_SPEED = 33
export function atRammingSpeed(car: Car, forward = nose.clone().applyQuaternion(car.q)) {
  return car.vel.dot(forward) >= DEMO_SPEED
}
export const RESPAWN_TIME = 2.5

function demolish(target: Car, attacker: Car) {
  target.respawn = RESPAWN_TIME
  target.demolishedBy = attacker.id
  target.vel.set(0, 0, 0)
  target.angular.set(0, 0, 0)
  stopFlip(target)
  target.jumpWindow = target.liftTime = 0
  target.grounded = false
}

// Two longitudinal capsules give a stable contact even during side impacts.
function carContact(a: Car, b: Car, dt: number, contact?: Listener) {
  if (a.respawn || b.respawn) return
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
  // Qualify a direct, hard impact first, then compare the incoming speeds,
  // not the velocities after the collision impulse. Ignore numerical noise.
  const closing = a.vel.dot(n) - b.vel.dot(n)
  if (closing > 10 && (a.team === undefined || a.team !== b.team)) {
    const frontA = u.dot(n) > 0.72
    const frontB = v.dot(n) < -0.72
    if ((frontA && atRammingSpeed(a, u)) || (frontB && atRammingSpeed(b, v))) {
      const difference = a.vel.length() - b.vel.length()
      contact?.('blast', difference >= 0 ? b.pos : a.pos, closing)
      if (difference >= -1e-6) demolish(b, a)
      if (difference <= 1e-6) demolish(a, b)
      return
    }
  }
  a.pos.addScaledVector(n, -(1.92 - distance) / 2)
  b.pos.addScaledVector(n, (1.92 - distance) / 2)
  if (closing > 3) contact?.('cars', a.pos, closing)
  const impulse = Math.max(0, closing) * 0.72
  a.vel.addScaledVector(n, -impulse).clampLength(0, maxSpeed)
  b.vel.addScaledVector(n, impulse).clampLength(0, maxSpeed)
  stopFlip(a)
  stopFlip(b)
  constrainCar(a, dt)
  constrainCar(b, dt)
}

// A rounded local box rotates with the chassis, including during somersaults.
const carHalf = new Vector3(0.74, 0.57, 2.17)
const carMin = carHalf.clone().negate()
function hitBall(
  car: Car,
  ball: Ball,
  contactPosition: Vector3,
  contactVelocity: Vector3,
  contact?: Listener,
) {
  const relative = contactPosition.clone().sub(car.pos)
  if (relative.lengthSq() > (ballRadius + 2.6) ** 2) return
  const local = relative.applyQuaternion(car.q.clone().invert())
  const n = local.clone().sub(local.clamp(carMin, carHalf))
  const distance = n.length()
  const combined = ballRadius + 0.22
  if (distance >= combined) return
  if (distance < 1e-8) n.copy(nose)
  else n.divideScalar(distance)
  n.applyQuaternion(car.q)
  ball.pos.addScaledVector(n, combined - distance)
  // The ball can deflect the car, but a touch must not stop a somersault
  // mid-rotation and leave the driver stuck on the nose or roof.
  // A grounded bumper drives through the larger ball rather than
  // scooping under it. Keep the true sphere normal for penetration above.
  if (car.grounded && car.pos.y < 1 && contactPosition.y <= ballRadius + 0.1 && n.y > 0) {
    n.y *= 0.38
    n.normalize()
  }
  const closing = car.vel.dot(n) - contactVelocity.dot(n)
  if (closing <= 0) return
  if (closing > 1.3) contact?.('strike', car.pos, closing)
  ball.lastTouch = car.id
  const impulse = closing * 1.64
  ball.spin.addScaledVector(n.clone().cross(car.vel), -0.12)
  return n.multiplyScalar(impulse)
}

function bounce(ball: Ball, normal: Vector3, distance: number, dt: number, contact?: Listener) {
  if (distance >= ballRadius) return
  ball.pos.addScaledVector(normal, ballRadius - distance)
  const approach = ball.vel.dot(normal)
  if (approach >= 0) return
  if (approach < -2.5 && contact) {
    const { x, y, z } = ball.pos
    const nearLine = Math.abs(Math.abs(z) - line) < ballRadius + 0.35
    const upright = Math.abs(Math.abs(x) - post) < ballRadius + 0.35 && y < bar + ballRadius
    const crossbar = Math.abs(y - bar) < ballRadius + 0.35 && Math.abs(x) < post + ballRadius
    const metal = nearLine && (upright || crossbar) && normal.y < 0.95
    contact(metal ? 'frame' : 'rebound', ball.pos, -approach)
  }
  const resting = approach > -1
  ball.vel.addScaledVector(normal, -approach * (resting ? 1 : 1.67))
  if (resting) {
    ball.vel.multiplyScalar(Math.exp(-0.26 * dt))
    if (ball.vel.lengthSq() < 0.001) ball.vel.set(0, 0, 0)
  }
  const rolling = normal.clone().cross(ball.vel).divideScalar(ballRadius)
  ball.spin.lerp(rolling, resting ? 1 - Math.exp(-8 * dt) : 0.38)
}

function moveBall(cars: Car[], ball: Ball, dt: number, contact?: Listener): number {
  const lastZ = ball.pos.z
  ball.vel.y -= gravity * dt
  ball.vel.multiplyScalar(Math.exp(-0.045 * dt)).clampLength(0, 60)
  ball.pos.addScaledVector(ball.vel, dt)
  // Resolve simultaneous shots against one snapshot. Otherwise a second
  // driver would hit a ball already displaced and accelerated by the first.
  const contactPosition = ball.pos.clone(),
    contactVelocity = ball.vel.clone()
  const hits: { car: Car; impulse: Vector3 }[] = []
  for (const car of cars) {
    if (car.respawn) continue
    const impulse = hitBall(car, ball, contactPosition, contactVelocity, contact)
    if (impulse) {
      ball.vel.add(impulse)
      hits.push({ car, impulse })
    }
  }
  for (const { car, impulse } of hits) {
    // When the ball is squeezed, a fraction of the opposing impulse
    // returns through the ball. A single shot keeps the usual light recoil.
    let opposition = 0
    for (const other of hits) if (other.car !== car) opposition += Math.max(0, -other.impulse.dot(impulse))
    const blocked = Math.min(1, opposition / impulse.lengthSq())
    car.vel.addScaledVector(impulse, -(0.085 + 0.29 * blocked)).clampLength(0, maxSpeed)
    if (car.grounded) keepLongitudinalVelocity(car)
  }
  ball.vel.clampLength(0, 60)
  ball.spin.clampLength(0, 12)
  const p = ball.pos
  const { normal, distance } = surface(p)
  bounce(ball, normal, distance, dt, contact)
  const angularSpeed = ball.spin.length()
  if (angularSpeed > 1e-6) {
    const turn = new Quaternion().setFromAxisAngle(
      ball.spin.clone().divideScalar(angularSpeed),
      angularSpeed * dt,
    )
    ball.q.premultiply(turn).normalize()
  }
  const end = Math.sign(p.z)
  const crossing = line + ballRadius
  if (
    !ball.scored &&
    end * lastZ < crossing &&
    Math.abs(p.z) >= crossing &&
    Math.abs(p.x) <= post - ballRadius &&
    p.y <= bar - ballRadius
  ) {
    ball.scored = true
    return end
  }
  return 0
}

// Called with a fixed 1/120 s tick. At the speed limits even a head-on
// car/ball pair closes by at most 0.95 m per tick, well below a ball radius.
export function step(cars: Car[], ball: Ball, inputs: Input[], dt: number, contact?: Listener): number {
  for (let i = 0; i < cars.length; i++)
    if (!cars[i].respawn) moveCar(cars[i], inputs[i] ?? idle, dt, contact)
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) carContact(cars[i], cars[j], dt, contact)
  }
  const goal = moveBall(cars, ball, dt, contact)
  // Include any loss of momentum from car and ball contacts in this tick.
  for (const car of cars) if (car.grounded) releaseIfUnsupported(car)
  return goal
}
