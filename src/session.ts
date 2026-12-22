import { spawnBall, spawnCar, step, type Car, type Input } from './physics'
import { Vector3 } from 'three'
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
export type Mode = 'practice' | 'match'
export type Driver = {
  device: string
  car: Car
  team: number
  charge: number
  cool: number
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
  constructor(public mode: Mode) {}
  get waiting() {
    return this.mode === 'match' && new Set(this.drivers.map((p) => p.team)).size < 2
  }
  join(device: string) {
    if (this.drivers.length >= 4 || this.drivers.some((p) => p.device === device)) return
    const id = [0, 1, 2, 3].find((i) => !this.drivers.some((p) => p.car.id === i))!
    const waiting = this.waiting
    const balance = this.drivers.reduce((n, p) => n + (p.team === 0 ? 1 : -1), 0)
    const team = balance > 0 ? 1 : balance < 0 ? 0 : id % 2
    const p: Driver = {
      device,
      car: spawnCar(id),
      team,
      charge: 1,
      cool: 0,
      tracking: false,
      controls: neutral(),
      orbitX: 0,
      orbitY: 0,
    }
    this.position(p)
    this.drivers.push(p)
    if (waiting && !this.waiting) this.restart()
    return p
  }
  leave(device: string) {
    this.drivers = this.drivers.filter((d) => d.device !== device)
    if (this.waiting) this.countdown = 0
  }
  position(p: Driver) {
    const c = (p.car = spawnCar(p.car.id))
    const end = this.mode === 'match' && p.team === 1 ? -1 : 1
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
    p.cool = 0
  }
  restart() {
    this.ball = spawnBall()
    for (const p of this.drivers) this.position(p)
    this.countdown = this.mode === 'match' && !this.waiting ? 3 : 0
  }
  practiceAction(p: Driver, action: 'car' | 'ball' | 'lob') {
    if (this.mode !== 'practice') return
    this.remaining = 0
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
    const match = this.mode === 'match' && !this.waiting
    const before = this.ball.vel.clone()
    const inputs = this.drivers.map((p) => {
      let boost = p.controls.boost
      if (match) {
        if (boost && p.charge > 0) {
          p.charge = p.charge <= dt / 3 + 1e-8 ? 0 : p.charge - dt / 3
          p.cool = 0.5
        } else {
          if (!boost && p.car.grounded) {
            if (p.cool > 0) p.cool = p.cool <= dt + 1e-8 ? 0 : p.cool - dt
            else p.charge = Math.min(1, p.charge + dt / 4)
          } else p.cool = 0.5
          boost = false
        }
      }
      return { ...p.controls, boost }
    })
    const goal = step(
      this.drivers.map((d) => d.car),
      this.ball,
      inputs,
      dt,
    )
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
