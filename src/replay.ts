import { Quaternion, Vector3 } from 'three'
import { gravity, surface, skidLevel, type Ball, type Input } from './physics'
import type { Driver } from './session'

const nose = new Vector3(0, 0, -1)

function capture(drivers: Driver[], inputs: Input[], ball: Ball, pads: number[]) {
  return {
    ball: { pos: ball.pos.clone(), q: ball.q.clone() },
    pads: pads.slice(),
    cars: drivers.map(({ car, seat, bot, team, jets, magnet }, i) => ({
      id: car.id,
      seat,
      respawn: car.respawn,
      grounded: car.grounded,
      skid: skidLevel(car, inputs[i]),
      jets: { ...jets },
      bot,
      magnet,
      team,
      pos: car.pos.clone(),
      q: car.q.clone(),
      speed: car.vel.dot(nose.clone().applyQuaternion(car.q)),
      steer: inputs[i].steer,
      brake: inputs[i].brake > 0.1,
      boost: inputs[i].boost,
    })),
  }
}
type Frame = ReturnType<typeof capture>
export type GoalClip = {
  velocities: Vector3[]
  frames: Frame[]
  hz: number
  side: number
  speed: number
  scorer?: Frame['cars'][number]
}

// Capture one pose per physics tick. The queue is bounded even in endless practice.
// Playback reads plain snapshots, never a second simulation of player or bot inputs.
export class GoalRecorder {
  private frames: Frame[] = []
  private head = 0
  constructor(private hz: number) {}
  reset() {
    this.frames = []
    this.head = 0
  }
  record(drivers: Driver[], inputs: Input[], ball: Ball, pads: number[], goal: number): GoalClip | undefined {
    this.frames[this.head] = capture(drivers, inputs, ball, pads)
    this.head = (this.head + 1) % (3 * this.hz + 1)
    if (!goal) return
    const frames = this.frames.slice(this.head).concat(this.frames.slice(0, this.head))
    this.reset()
    let scorer: GoalClip['scorer']
    for (let i = frames.length - 1; i >= 0 && !scorer; i--)
      scorer = frames[i].cars.find((c) => c.id === ball.lastTouch)
    return {
      velocities: drivers.map(({ car }) => car.vel.clone()),
      frames,
      hz: this.hz,
      side: goal,
      speed: ball.vel.length(),
      scorer,
    }
  }
}

const opening = 1.2
const rate = 0.8
const tail = 1.25

// Bake the brief post-goal flight once so the live blast and replay agree
// even when the frame rate changes or the player skips straight to kickoff.
const blastRate = 0.42
const step = 1 / 120
function launch(car: Frame['cars'][number], velocityAtGoal: Vector3, origin: Vector3, side: number) {
  const pos = car.pos.clone()
  const q = car.q.clone()
  const out = pos.clone().sub(origin)
  const strength = 1 / (1 + out.length() / 44)
  out.y = 0
  if (out.lengthSq() < 0.01) out.z = -side
  out.normalize()
  const velocity = velocityAtGoal
    .clone()
    .multiplyScalar(0.18)
    .addScaledVector(out, 10 + 22 * strength)
  velocity.y = Math.max(velocity.y, 0) + 13 + 13 * strength
  const axis = new Vector3(-out.z, 0.3, out.x).normalize()
  const spin = new Quaternion().setFromAxisAngle(axis, (4 + 6 * strength) * step)
  const poses = [{ pos: pos.clone(), q: q.clone() }]
  for (let t = 0; t < tail * blastRate; t += step) {
    velocity.y -= gravity * step
    pos.addScaledVector(velocity, step)
    q.premultiply(spin)
    const { normal, distance } = surface(pos)
    if (distance < 0.83) {
      pos.addScaledVector(normal, 0.83 - distance)
      velocity.addScaledVector(normal, -1.5 * Math.min(0, velocity.dot(normal)))
    }
    poses.push({ pos: pos.clone(), q: q.clone() })
  }
  return poses
}

export class Highlight {
  private flights = new Map<number, ReturnType<typeof launch>>()
  blastPose(id: number) {
    if (this.age < 0) return
    return this.flights.get(id)?.[Math.round((this.age * blastRate) / step)]
  }
  time = 0
  readonly duration: number
  constructor(
    readonly clip: GoalClip,
    readonly effect: number,
  ) {
    for (const [i, car] of this.final.cars.entries())
      if (!car.respawn) this.flights.set(car.id, launch(car, clip.velocities[i], this.final.ball.pos, clip.side))
    this.duration = (clip.frames.length - 1) / clip.hz / rate
  }
  get live() {
    return this.time < opening
  }
  get age() {
    return this.live ? this.time : this.time - opening - this.duration
  }
  get progress() {
    return Math.min(1, Math.max(0, (this.time - opening) / (this.duration + tail)))
  }
  get done() {
    return this.progress >= 1
  }
  get final() {
    return this.clip.frames[this.clip.frames.length - 1]
  }
  get frame() {
    if (this.age >= 0) return this.final
    return this.clip.frames[Math.floor((this.time - opening) * rate * this.clip.hz)]
  }
}
