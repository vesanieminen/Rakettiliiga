import { spawnBall, spawnCar, step, type Car, type Input } from './physics'
import { Vector3 } from 'three'
import { GoalRecorder, type GoalClip } from './replay'
import { advanceJets, idleJets, type JetState } from './thrust'
import { Fuel } from './fuel'
import { updateBots } from './bots'
export const HZ = 120
export const neutral = (): Input => ({
  throttle: 0,
  brake: 0,
  steer: 0,
  pitch: 0,
  jump: false,
  boost: false,
  slide: false,
})
export type Mode = 'practice' | 'match' | 'solo' | 'coop'
export const modeNames: Record<Mode, string> = {
  practice: 'Free play',
  match: 'Local versus',
  solo: 'Solo vs bot',
  coop: 'Co-op vs bots',
}
export type Driver = {
  device: string
  bot: boolean
  car: Car
  team: number
  charge: number
  jets: JetState
  tracking: boolean
  controls: Input
  orbitX: number
  orbitY: number
}
export const TEAM = ['Mint', 'Coral']
export const PAINT = ['#8cfad0', '#ff906f', '#8fc1ff', '#ffd870']

export class Session {
  drivers: Driver[] = []
  ball = spawnBall()
  scores = [0, 0]
  clock = 180
  overtime = false
  countdown = 0
  ended = false
  message = ''
  remaining = 0
  goals = 0
  hits = 0
  lastGoal = 0
  readonly fuel = new Fuel()
  private readonly tape = new GoalRecorder(HZ)
  goalClip?: GoalClip
  pickups = 0
  constructor(public mode: Mode) {}
  get againstBots() {
    return this.mode === 'solo' || this.mode === 'coop'
  }
  get humans() {
    return this.againstBots ? this.drivers.filter((d) => !d.bot) : this.drivers
  }
  get waiting() {
    if (this.mode === 'practice') return false
    return !this.drivers.some((p) => p.team === 0) || !this.drivers.some((p) => p.team === 1)
  }

  private addDriver(device: string, id: number, team: number, bot: boolean) {
    const p: Driver = {
      device,
      bot,
      car: spawnCar(id),
      team,
      charge: 1,
      jets: idleJets(),
      tracking: false,
      controls: neutral(),
      orbitX: 0,
      orbitY: 0,
    }
    this.position(p)
    // Keep devices in join order, before AI cars. Only devices get viewports.
    if (bot) this.drivers.push(p)
    else this.drivers.splice(this.humans.length, 0, p)
    return p
  }

  join(device: string) {
    if (this.drivers.length >= 4 || this.drivers.some((p) => p.device === device)) return
    const id = [0, 1, 2, 3].find((i) => !this.drivers.some((p) => p.car.id === i))!
    const waiting = this.waiting
    const balance = this.drivers.reduce((n, p) => n + (p.team === 0 ? 1 : -1), 0)
    const team = this.againstBots ? 0 : balance > 0 ? 1 : balance < 0 ? 0 : id % 2
    const p = this.addDriver(device, id, team, false)
    if (this.againstBots) {
      // The co-op lobby is a warm-up until a second controller joins. During
      // an active match a friend and a second opponent can enter mid-rally.
      if (this.humans.length === 2) this.mode = 'coop'
      if (this.mode === 'solo' || this.humans.length === 2) {
        if (!this.drivers.some((d) => d.bot)) this.addDriver('bot1', 2, 1, true)
        if (this.mode === 'coop') this.addDriver('bot2', 3, 1, true)
      }
    }
    if (waiting && !this.waiting) this.restart()
    return p
  }
  leave(device: string) {
    if (!this.humans.some((p) => p.device === device)) return
    this.drivers = this.drivers.filter((d) => d.device !== device)
    if (this.againstBots) {
      // Dropping back to 1v1 preserves both remaining cars and the ball.
      this.drivers = this.drivers.filter((d) => !d.bot || d.car.id === 2)
      if (!this.humans.length) this.drivers = []
      else this.mode = 'solo'
    }
    if (this.waiting) this.countdown = 0
  }
  position(p: Driver) {
    const c = (p.car = spawnCar(p.car.id))
    const end = this.mode !== 'practice' && p.team === 1 ? -1 : 1
    c.pos.set(this.mode === 'practice' ? [0, 9, -9, 18][c.id] : 0, 0.83, 24 * end)
    c.q.setFromAxisAngle(new Vector3(0, 1, 0), end < 0 ? Math.PI : 0)
    // Keep occupied spawn lanes free, even when someone joins during a rally.
    for (const x of [c.pos.x, 9, -9, 18, -18, 27, -27]) {
      c.pos.x = x
      if (
        this.ball.pos.distanceTo(c.pos) > 5 &&
        !this.drivers.some((d) => d !== p && d.car.pos.distanceTo(c.pos) < 6)
      )
        break
    }
    p.controls = neutral()
    p.charge = 1
    p.jets = idleJets()
  }
  restart() {
    this.tape.reset()
    this.fuel.reset()
    this.ball = spawnBall()
    for (const p of this.drivers) this.position(p)
    this.countdown = this.mode !== 'practice' && !this.waiting ? 3 : 0
  }
  practiceAction(p: Driver, action: 'car' | 'ball' | 'lob') {
    if (this.mode !== 'practice') return
    this.remaining = 0
    this.tape.reset()
    if (action === 'car') {
      this.position(p)
      return
    }
    this.ball = spawnBall()
    if (action === 'lob') {
      this.position(p)
      p.car.vel.set(0, 0, -11)
      this.ball.pos.set(p.car.pos.x, 1.81, 4)
      this.ball.vel.set(0, 13.8, 0)
    }
  }
  tick(dt: number) {
    if (this.ended) return
    this.remaining = Math.max(0, this.remaining - dt)
    if (this.countdown > 0) {
      this.countdown = this.countdown <= dt + 1e-8 ? 0 : this.countdown - dt
      for (const p of this.drivers) p.controls.jump = false
      return
    }
    const match = this.mode !== 'practice' && !this.waiting
    if (match && this.againstBots) updateBots(this.drivers, this.ball, dt, this.fuel)
    const before = this.ball.vel.clone()
    const inputs = this.drivers.map((p) => {
      const boost = p.controls.boost && p.charge > 0
      if (boost && this.mode !== 'practice') p.charge = p.charge <= dt / 3 + 1e-8 ? 0 : p.charge - dt / 3
      const input = { ...p.controls, boost }
      advanceJets(p.jets, p.car, input, dt)
      return input
    })
    const goal = step(
      this.drivers.map((d) => d.car),
      this.ball,
      inputs,
      dt,
    )
    if (this.mode !== 'practice') this.pickups += this.fuel.update(this.drivers, dt)
    const clip = this.tape.record(this.drivers, inputs, this.ball, this.fuel.times, goal)
    if (clip) this.goalClip = clip
    if (before.distanceTo(this.ball.vel) > 4) this.hits++
    for (const p of this.drivers) p.controls.jump = false
    if (goal) {
      this.goals++
      this.lastGoal = goal
      const team = goal < 0 ? 0 : 1
      this.message = match ? TEAM[team] + ' scores' : 'Goal!'
      this.remaining = 1.6
      if (match) {
        this.scores[team]++
        if (this.overtime) {
          this.ended = true
          return
        }
        this.restart()
      } else this.ball = spawnBall()
    }
    if (match && !this.overtime) {
      this.clock = Math.max(0, this.clock - dt)
      if (this.clock < 1e-7) {
        this.clock = 0
        if (this.scores[0] === this.scores[1]) {
          this.overtime = true
          this.restart()
        } else this.ended = true
      }
    }
  }
}
