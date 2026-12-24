import { ballRadius, halfWidth, line, post, radius } from './goal'
import { MathUtils, Vector3 } from 'three'
import { PADS, type Fuel } from './fuel'
import { maxSpeed, step, type Ball, type Car } from './physics'
import type { Driver } from './session'

export const difficulties = ['Easy', 'Normal', 'Hard'] as const
export type Difficulty = (typeof difficulties)[number]
const skills = {
  Easy: { interval: 0.26, horizon: 10, pace: 21, steering: 3, aim: 2.8 },
  Normal: { interval: 0.06, horizon: 36, pace: maxSpeed, steering: 4.1, aim: 0 },
  Hard: { interval: 0.032, horizon: 47, pace: maxSpeed, steering: 5.2, aim: 0 },
}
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
    lane: number
  }
>()

export function resetBot(car: Car) {
  memory.delete(car)
}

// A new car is spawned on each kickoff, clearing any previous reversing or shot plan.
function state(car: Car) {
  let brain = memory.get(car)
  if (!brain) {
    brain = {
      striker: false,
      stuck: 0,
      reverse: 0,
      reverseSteer: 0,
      rethink: 0,
      intercept: new Vector3(),
      lane: 0,
    }
    memory.set(car, brain)
  }
  return brain
}

// Forecast a free ball, including rebounds off the curved walls. Only this
// disposable copy is simulated. Real cars and charge advance in Session.tick.
function predict(car: Car, ball: Ball, target: Vector3, horizon: number) {
  target.copy(ball.pos)
  if (ball.vel.lengthSq() < 0.1 && ball.pos.y < ballRadius + 0.2) return
  const future = { ...ball, pos: target, vel: ball.vel.clone(), spin: ball.spin.clone(), q: ball.q.clone() }
  const pace = clamp(car.vel.length() + 6, 18, maxSpeed)
  for (let i = 0; i < horizon; i++) {
    if (
      target.y < 5.7 &&
      Math.hypot(target.x - car.pos.x, target.z - car.pos.z) < ballRadius + 2 + (pace * i) / 24
    )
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
    // Take small pads along the route, but save longer detours for a full tank.
    const detour =
      distance + Math.hypot(target.x - pad.x, target.z - pad.z) - direct + (pad.amount < 1 ? 4 : 0)
    if (detour < extra) {
      extra = detour
      best = pad
    }
  }
  return best
}

type Role = 'striker' | 'cover' | 'wing' | 'keeper'

function drive(
  driver: Driver,
  ball: Ball,
  role: Role,
  contested: boolean,
  dt: number,
  fuel: Fuel | undefined,
  difficulty: Difficulty,
  kickoffSide: number,
) {
  const skill = skills[difficulty]
  const striker = role === 'striker'
  const hard = difficulty === 'Hard'
  const easy = difficulty === 'Easy'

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
    predict(car, ball, brain.intercept, skill.horizon)
    brain.rethink = skill.interval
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
  if (role === 'wing') {
    // Offer a passing lane on the far side instead of chasing our striker.
    const side = Math.abs(contact.x) > 5 ? -Math.sign(contact.x) : attack
    target.x = side * 22 + contact.x * 0.16
    target.z = attack * clamp(attack * contact.z - 10, -line + 23, line - 20)
  } else if (role === 'keeper') {
    // Shade the near post. A better placed defender can take the next shot.
    target.x = clamp(contact.x * 0.56, -post + 2, post - 2)
    target.z = -attack * (line - 10 - clamp(attack * contact.z * 0.35, 0, 25))
  } else if (role === 'cover') {
    // Trail the play into either half. Start in the free kickoff lane, then
    // cross behind the striker for a rebound when we reach our passing lane.
    brain.lane ||= Math.sign(pos.x) || attack
    target.z = clamp(contact.z * 0.72 - attack * 23, 10 - line, line - 10)
    const centre = contact.x * 0.5
    if (Math.hypot(centre + brain.lane * 10 - pos.x, target.z - pos.z) < 3) brain.lane *= -1
    target.x = centre + brain.lane * 10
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
    // Two bots aiming for exactly opposite points can trap the ball on
    // the centre spot forever. Aim across the same flank on contested starts.
    target.x += kickoff && kickoffSide ? 1.35 * kickoffSide : 0.87 * attack
  }
  if (shoot && easy && distance < 20) target.x += skill.aim * Math.sin(pos.z * 0.06 + car.id)
  if (shoot && hard && !kickoff && distance < 12 && !nearWall) {
    // Cut across the ball to aim at the far side of the goal.
    target.x += clamp(contact.x / 16, -1, 1) * 0.65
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
  if ((role === 'keeper' || role === 'wing') && gap < 2) return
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
  input.steer = clamp(error * skill.steering, -1, 1)
  const cornerSpeed = turn > 0.95 ? 7 : turn > 0.48 ? 12 : turn > 0.2 ? 21 : maxSpeed
  const limit = Math.min(
    skill.pace,
    shoot || pad ? cornerSpeed : Math.min(cornerSpeed, Math.sqrt(44 * gap)),
  )
  input.brake = speed > limit + 2 ? 1 : 0
  input.throttle = speed < limit ? 1 : 0
  if (pad || easy) return
  const recovery = hard && !striker && defending && gap > 22 && charge > 0.3
  input.boost =
    charge > 0.04 &&
    speed < limit &&
    turn < (hard ? 0.19 : 0.14) &&
    pos.y < 1.6 &&
    (recovery || (striker && (shoot || gap > (hard ? 16 : 24)) && (behind > 1 || danger)))
  if (striker && turn < 0.14 && contact.y > 3.1 && contact.y < 5.7 && pos.y < 1.2 && speed > 7) {
    const arrival = (distance - 4) / speed
    if (arrival > 0.18 && arrival < 0.36) {
      input.jump = true
      input.steer = 0
      input.boost = false
    }
  }
}

export function updateBots(
  drivers: Driver[],
  ball: Ball,
  dt: number,
  fuel?: Fuel,
  difficulty: Difficulty = 'Normal',
  kickoffSide = 0,
  goals = 0,
) {
  for (const team of [0, 1]) {
    const allies = drivers.filter((d) => d.team === team)
    const bots = allies.filter((d) => d.bot)
    if (!bots.length) continue
    const opponents = drivers.filter((d) => d.team !== team)
    const contested = opponents.some((d) => d.car.pos.distanceToSquared(ball.pos) < 225)
    // Use the shared kickoff offset when both strikers can be bots, including
    // a local player on each side. Mirrored AI shots can otherwise repeat.
    const aiKickoff =
      opponents.some((d) => d.bot) && (allies.length === bots.length || opponents.some((d) => !d.bot))
    // Break the two equal starting distances in alternating order. As soon
    // as play starts, the usual cost and possession rules decide the striker.
    if (
      allies.length === 2 &&
      bots.length === 2 &&
      goals % 2 &&
      ball.lastTouch === null &&
      ball.pos.x === 0 &&
      ball.pos.z === 0
    )
      bots.reverse()
    // Let a human with a good approach take the shot. Resume attacking when
    // they pass the ball, stop short or rotate out of position.
    bots.sort((a, b) => cost(a, ball) - cost(b, ball))
    const attacking = allies.some((d) => {
      if (d.bot || cost(d, ball) > cost(bots[0], ball) + 7) return false
      return ball.pos.clone().sub(d.car.pos).normalize().dot(d.car.vel) > 7
    })
    const striker = attacking ? undefined : bots.shift()
    // Assign the deepest remaining car to goal and keep the wide player
    // separate from the central return lane. Roles rotate with possession.
    const sign = team ? -1 : 1
    const keeper =
      allies.length >= 3 && bots.length > 1
        ? bots.reduce((a, b) => (sign * a.car.pos.z >= sign * b.car.pos.z ? a : b))
        : undefined
    const wing = allies.length >= 3 && bots.length > 1 ? bots.find((d) => d !== keeper) : undefined
    if (striker)
      drive(striker, ball, 'striker', contested, dt, fuel, difficulty, aiKickoff ? kickoffSide : 0)
    for (const driver of bots) {
      const role = driver === keeper ? 'keeper' : driver === wing ? 'wing' : 'cover'
      drive(driver, ball, role, contested, dt, fuel, difficulty, 0)
    }
  }
}
