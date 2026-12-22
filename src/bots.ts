import { halfWidth, line, post, radius } from './goal'
import { MathUtils, Vector3 } from 'three'
import { PADS, type Fuel } from './fuel'
import { step, type Ball, type Car } from './physics'
import type { Driver } from './session'

const { clamp } = MathUtils
const memory = new WeakMap<
  Car,
  {
    striker: boolean
    stuck: number
    reverse: number
    reverseSteer: number
    rethink: number
    intercept: Vector3
  }
>()

// A new car is spawned on each kickoff, clearing any previous reversing or shot plan.
function state(car: Car) {
  let brain = memory.get(car)
  if (!brain) {
    brain = { striker: false, stuck: 0, reverse: 0, reverseSteer: 0, rethink: 0, intercept: new Vector3() }
    memory.set(car, brain)
  }
  return brain
}

// Forecast a free ball, including rebounds off the curved walls. Only this
// disposable copy is simulated. Real cars and charge advance in Session.tick.
function predict(car: Car, ball: Ball, target: Vector3) {
  target.copy(ball.pos)
  if (ball.vel.lengthSq() < 0.1 && ball.pos.y < 2) return
  const future = { ...ball, pos: target, vel: ball.vel.clone(), spin: ball.spin.clone(), q: ball.q.clone() }
  const pace = clamp(car.vel.length() + 6, 18, 35)
  for (let i = 0; i < 36; i++) {
    if (target.y < 5.7 && Math.hypot(target.x - car.pos.x, target.z - car.pos.z) < 4 + (pace * i) / 24)
      break
    if (step([], future, [], 1 / 24)) break
  }
}

// Reward a clear approach from the defending side, with a small preference
// for the current striker to keep close teammates from constantly swapping.
function cost({ car, team }: Driver, ball: Ball) {
  const wrongSide = (car.pos.z - ball.pos.z) * (team === 0 ? -1 : 1)
  const brain = state(car)
  return (
    car.pos.distanceTo(ball.pos) +
    clamp(wrongSide, 0, 15) +
    (car.pos.y > 4 ? 12 : 0) +
    (brain.reverse > 0 ? 14 : 0) -
    (brain.striker ? 7 : 0)
  )
}

// Pick up charge on the way to the next play. Ignore pads behind the car or
// far enough off its route to cost more than a short steering correction.
function nearbyPad(fuel: Fuel, pos: Vector3, forward: Vector3, target: Vector3) {
  const direct = Math.hypot(target.x - pos.x, target.z - pos.z)
  let best: (typeof PADS)[number] | undefined
  let extra = 6
  for (const [i, pad] of PADS.entries()) {
    if (fuel.times[i] > 0) continue
    const dx = pad.x - pos.x,
      dz = pad.z - pos.z
    const distance = Math.hypot(dx, dz)
    if (distance > 15 || dx * forward.x + dz * forward.z < 0.45 * distance) continue
    const detour = distance + Math.hypot(target.x - pad.x, target.z - pad.z) - direct
    if (detour < extra) {
      extra = detour
      best = pad
    }
  }
  return best
}

function drive(driver: Driver, ball: Ball, striker: boolean, contested: boolean, dt: number, fuel?: Fuel) {
  const { car, controls: input, charge } = driver
  const brain = state(car)
  const attack = driver.team === 0 ? -1 : 1
  const { pos } = car
  const forward = new Vector3(0, 0, -1).applyQuaternion(car.q)
  const right = new Vector3(1, 0, 0).applyQuaternion(car.q)
  const speed = car.vel.dot(forward)
  input.throttle = input.brake = input.pitch = input.steer = 0
  input.jump = input.boost = input.slide = false
  if (!car.grounded) return
  if (car.pos.y > 9) {
    // Drop off a wall or the ceiling, then let the landing assist catch the car.
    input.jump = true
    return
  }

  brain.rethink -= dt
  if (brain.rethink <= 0 || striker !== brain.striker) {
    predict(car, ball, brain.intercept)
    brain.rethink = 0.06
  }
  brain.striker = striker
  const contact = brain.intercept
  const delta = contact.clone().sub(pos)
  const distance = Math.hypot(delta.x, delta.z)
  const goal = new Vector3(-contact.x, 0, line * attack - contact.z).normalize()
  const behind = delta.x * goal.x + delta.z * goal.z
  const cross = delta.x * goal.z - delta.z * goal.x
  const danger =
    ball.pos.z * attack < 30 - line && Math.abs(ball.pos.x) < post + 5 && ball.vel.z * attack < -4
  const nearWall = Math.abs(contact.x) > halfWidth - radius - 2 || Math.abs(contact.z) > line - radius - 4
  const clear = behind > 1 && Math.abs(cross) < 1.2 + 0.12 * behind
  // The outside lanes face the centre at kickoff. Take the run-up at
  // speed, cutting in a little to put the nose squarely behind the ball.
  const kickoff = ball.pos.x === 0 && ball.pos.z === 0 && ball.vel.lengthSq() < 0.01 && behind > 2
  const shoot = striker && (nearWall || danger || clear || kickoff)
  const target = contact.clone()
  if (!striker) {
    // Cover the return lane between play and our goal, then rotate forward
    // when the first car overshoots a pass or takes itself up a wall.
    target.x = clamp(contact.x * 0.46, -post - 2, post + 2)
    target.z = attack * clamp(attack * contact.z - line * 0.4, 10 - line, -6)
  } else if (!shoot) {
    // Approach a spot in line with the goal. When on the wrong side, skirt
    // around the ball so the car can turn and attack from behind it.
    target.addScaledVector(goal, -12)
    if (behind < 3 && Math.abs(cross) < 8) {
      const side = cross > 0 ? -1 : 1
      target.x += side * 9 * goal.z
      target.z -= side * 9 * goal.x
    }
  } else {
    target.addScaledVector(goal, -clamp((distance - 4) * (kickoff ? 0.47 : 0.36), 0, kickoff ? 8 : 6))
  }
  // Angle contested approaches away from a head-on deadlock. A teammate
  // on the back line remains free to collect a deflection.
  if (striker && contested && clear && distance < 16 && Math.abs(ball.pos.x) < 24) {
    target.x += 0.87 * attack
  }
  // Meet a shot across its path instead of turning our back to chase a
  // forecast that is already beyond us. Keep the nose toward midfield.
  if (
    striker &&
    ball.vel.z * attack < -12 &&
    (ball.pos.z - pos.z) * attack > 0 &&
    Math.abs(ball.pos.x) < post + 1 &&
    behind < 4 &&
    pos.z * attack < 0
  )
    target.z = pos.z + attack * 1.5
  target.x = clamp(target.x, 6 - halfWidth, halfWidth - 6)
  target.z = clamp(target.z, 7 - line, line - 7)
  target.y = 0.83
  const defending = ball.pos.z * attack < 0 || contact.z * attack < 0 || ball.vel.z * attack < -10
  const shotRange = Math.max(18, speed * 0.85 + 3)
  const imminent = distance < shotRange || ball.pos.distanceTo(pos) < shotRange
  const pad =
    fuel && charge < 0.28 && !defending && !imminent && pos.y < 1.5
      ? nearbyPad(fuel, pos, forward, target)
      : undefined
  if (pad) target.set(pad.x, 0.83, pad.z)
  const aim = target.sub(pos)
  const error = Math.atan2(aim.dot(right), aim.dot(forward))
  const turn = Math.abs(error)
  const gap = aim.length()
  if (!striker && gap < 2) return
  brain.stuck = Math.abs(speed) < 1.5 ? brain.stuck + dt : 0
  // A mirrored kickoff can pin both noses under a vertical rebound. Leave
  // the landing zone and turn out of the tackle instead of pushing forever.
  const pinned =
    striker && ball.pos.y > 6 && speed < 12 && Math.hypot(pos.x - ball.pos.x, pos.z - ball.pos.z) < 5
  if (brain.reverse <= 0 && (brain.stuck > 0.4 || pinned)) {
    brain.stuck = 0
    brain.reverse = pinned ? 0.7 : 0.54
    brain.reverseSteer = error > 0.1 ? -0.7 : 0.7
  }
  if (brain.reverse > 0) {
    brain.reverse -= dt
    input.brake = 1
    input.steer = brain.reverseSteer
    return
  }

  input.slide = turn > 0.3
  input.steer = clamp(error * 4.1, -1, 1)
  const cornerSpeed = turn > 0.95 ? 7 : turn > 0.48 ? 12 : turn > 0.2 ? 21 : 36
  const limit = shoot || pad ? cornerSpeed : Math.min(cornerSpeed, Math.sqrt(44 * gap))
  input.brake = speed > limit + 2 ? 1 : 0
  input.throttle = speed < limit ? 1 : 0
  if (pad) return
  input.boost =
    striker && charge > 0.04 && turn < 0.14 && pos.y < 1.6 && (shoot || gap > 24) && (behind > 1 || danger)
  if (striker && turn < 0.14 && contact.y > 3.1 && contact.y < 5.7 && pos.y < 1.2 && speed > 7) {
    const arrival = (distance - 4) / speed
    if (arrival > 0.18 && arrival < 0.36) {
      input.jump = true
      input.steer = 0
      input.boost = false
    }
  }
}

export function updateBots(drivers: Driver[], ball: Ball, dt: number, fuel?: Fuel): void {
  const bots = drivers.filter((driver) => driver.bot)
  const leaders: Driver[] = []
  for (const driver of bots) {
    const incumbent = leaders[driver.team]
    if (!incumbent || cost(driver, ball) < cost(incumbent, ball)) leaders[driver.team] = driver
  }
  for (const driver of bots) {
    const contested = drivers.some(
      (other) => other.team !== driver.team && other.car.pos.distanceToSquared(ball.pos) < 225,
    )
    drive(driver, ball, leaders[driver.team] === driver, contested, dt, fuel)
  }
}
