import { ballRadius, line } from './goal'
import { RESPAWN_TIME, spawnBall, spawnCar, step, type Car, type Input, type Listener } from './physics'
import { Vector3 } from 'three'
import { GoalRecorder, type GoalClip } from './replay'
import { advanceJets, idleJets, type JetState } from './thrust'
import { Fuel } from './fuel'
import { updateBots, resetBot, type Difficulty } from './bots'
export const HZ = 120
const kickoff = (line * 3) / 8
const flank = (kickoff * 7) / 24
const returnDepth = (line * 5) / 8
export const neutral = (): Input => ({
  throttle: 0,
  brake: 0,
  steer: 0,
  pitch: 0,
  jump: false,
  boost: false,
  slide: false,
})
export type Mode = 'practice' | 'match' | 'solo' | 'coop' | 'teams'
export type TeamSize = 1 | 2 | 3 | 4
export type MatchSettings = { size: TeamSize; difficulty: Difficulty; magnet: boolean; chooseTeams: boolean }
export const defaults: MatchSettings = { size: 1, difficulty: 'Normal', magnet: false, chooseTeams: false }
const localSeats = [0, 1, 2, 3]
function freeSeat(players: Driver[], preferred?: number) {
  const free = localSeats.filter((seat) => !players.some((p) => p.seat === seat))
  return free.find((seat) => seat === preferred) ?? free[0]
}
function smallerTeam(players: Driver[]) {
  return players.filter((p) => p.team === 0).length > players.length / 2 ? 1 : 0
}
export const MAX_CARS = 8
export const MAGNET_RANGE = 54
export const modeNames: Record<Mode, string> = {
  practice: 'Free play',
  match: 'Local versus',
  solo: 'Solo vs bot',
  coop: 'Co-op vs bots',
  teams: 'Team match',
}
export type Driver = {
  device: string
  // Local profile and viewport for humans. The physical car ID stays in its team lane.
  seat: number
  bot: boolean
  car: Car
  team: number
  charge: number
  jets: JetState
  magnet: boolean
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
  demolitions = 0
  readonly settings: MatchSettings
  private kickoffSide = 1
  follow = -1
  cycleView(direction = 1) {
    if (!this.spectating) return
    this.follow = ((this.follow + 1 + direction + this.drivers.length + 1) % (this.drivers.length + 1)) - 1
  }
  constructor(
    public mode: Mode,
    settings: Partial<MatchSettings> = {},
  ) {
    this.settings = { ...defaults, ...settings }
    if (mode === 'teams') this.fillTeams()
  }
  // Large co-op games use the same fixed seats as immediate bot matches,
  // but fill the open seats only once the second human finishes warm-up.
  private fillTeams() {
    this.mode = 'teams'
    const size = this.settings.size
    for (let i = 0; i < size * 2; i++) {
      if (!this.drivers.some((p) => p.car.id === i)) this.addDriver('bot' + (i + 1), i, +(i >= size), true)
    }
    this.drivers.sort((a, b) => a.car.id - b.car.id)
    this.kickoffSide = Math.random() < 0.5 ? -1 : 1
    this.restart()
  }
  get spectating() {
    return this.mode === 'teams' && this.drivers.every((p) => p.bot)
  }
  get size() {
    if (this.mode === 'teams') return this.settings.size
    if (this.mode === 'coop') return this.settings.size > 2 ? this.settings.size : 2
    return 1
  }
  label(id: number, bot: boolean) {
    return bot ? 'BOT ' + (this.mode === 'teams' ? id + 1 : id - 1) : 'P' + (id + 1)
  }
  get againstBots() {
    return this.mode === 'solo' || this.mode === 'coop' || this.mode === 'teams'
  }
  get humans() {
    if (!this.againstBots) return this.drivers
    const players = this.drivers.filter((d) => !d.bot)
    if (this.settings.chooseTeams) players.sort((a, b) => a.seat - b.seat)
    return players
  }
  get waiting() {
    if (this.mode === 'practice') return false
    return !this.drivers.some((p) => p.team === 0) || !this.drivers.some((p) => p.team === 1)
  }

  private addDriver(device: string, id: number, team: number, bot: boolean) {
    const p: Driver = {
      device,
      seat: id,
      bot,
      car: spawnCar(id),
      team,
      charge: 1,
      jets: idleJets(),
      tracking: false,
      magnet: !bot && this.againstBots && this.settings.magnet,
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

  private handover(p: Driver, device?: string, seat = p.car.id) {
    this.follow = -1
    p.seat = seat
    p.device = device ?? 'bot' + (p.car.id + 1)
    p.bot = !device
    p.controls = neutral()
    p.magnet = !p.bot && this.settings.magnet
    p.tracking = false
    p.orbitX = p.orbitY = 0
    resetBot(p.car)
    return p
  }
  rematch() {
    const next = new Session(this.mode, this.settings)
    for (const p of this.humans) {
      if (this.mode === 'teams') next.handover(next.drivers[p.car.id], p.device, p.seat)
      else next.join(p.device, p.seat)
    }
    return next
  }
  // Change who drives each car, never its physics, team or place in the replay.
  switchTeam(device: string, team: number) {
    if (!this.settings.chooseTeams) return false
    const from = this.humans.find((p) => p.device === device)
    if (!from || team === from.team) return false
    const side = this.drivers.filter((p) => p.team === team)
    const target =
      side.find((p) => p.bot) ??
      (this.humans.length === this.drivers.length ? side[from.car.id % this.size] : undefined)
    if (!target) return false
    const previous = { ...from }
    if (target.bot) this.handover(from)
    else this.transfer(from, target)
    this.transfer(target, previous)
    return true
  }
  private transfer(to: Driver, from: Driver) {
    this.handover(to, from.device, from.seat)
    to.magnet = from.magnet
    to.tracking = from.tracking
  }
  join(device: string, preferred?: number, requestedTeam?: number) {
    if (this.drivers.some((p) => p.device === device)) return
    if (this.mode === 'teams') {
      if (this.settings.chooseTeams) {
        const humans = this.humans
        const seat = freeSeat(humans, preferred)
        if (seat === undefined) return
        const side = requestedTeam ?? smallerTeam(humans)
        const car = this.drivers.find((p) => p.team === side && p.bot)
        if (car) return this.handover(car, device, seat)
        return
      }
      const available = this.drivers.filter((p) => p.team === 0 && p.bot)
      const seat = available.find((p) => p.car.id === preferred) ?? available[0]
      if (seat) return this.handover(seat, device)
      return
    }
    // Keep a driver's pre-match garage slot when it fits this team.
    // Solo can expand to 2v2, with IDs 2 and 3 reserved for opponents.
    const capacity = this.againstBots ? Math.max(2, this.size) : 4
    const available = localSeats.filter((i) => i < capacity && !this.drivers.some((p) => p.car.id === i))
    const id = available.find((i) => i === preferred) ?? available[0]
    if (id === undefined) return
    const waiting = this.waiting
    const balance = this.drivers.reduce((n, p) => n + (p.team === 0 ? 1 : -1), 0)
    const team = this.againstBots ? 0 : balance > 0 ? 1 : balance < 0 ? 0 : id % 2
    const p = this.addDriver(device, id, team, false)
    if (this.againstBots) {
      // The co-op lobby is a warm-up until a second controller joins. During
      // an active match a friend and a second opponent can enter mid-rally.
      if (this.humans.length === 2) {
        if (this.size > 2) {
          this.fillTeams()
          return p
        }
        this.mode = 'coop'
      }
      if (this.mode === 'solo' || this.humans.length === 2) {
        if (!this.drivers.some((d) => d.bot)) this.addDriver('bot1', 2, 1, true)
        if (this.mode === 'coop') this.addDriver('bot2', 3, 1, true)
      }
    }
    if (waiting && !this.waiting) this.restart()
    else if (this.countdown) this.lineUp()
    return p
  }
  leave(device: string) {
    const player = this.humans.find((p) => p.device === device)
    if (!player) return
    if (this.mode === 'teams') {
      this.handover(player)
      return
    }
    this.drivers = this.drivers.filter((d) => d.device !== device)
    if (this.againstBots) {
      // Dropping back to 1v1 preserves both remaining cars and the ball.
      this.drivers = this.drivers.filter((d) => !d.bot || d.car.id === 2)
      if (!this.humans.length) this.drivers = []
      else this.mode = 'solo'
    }
    if (this.waiting) this.countdown = 0
    else if (this.countdown) this.lineUp()
  }
  private resetCar(p: Driver) {
    const car = (p.car = spawnCar(p.car.id))
    if (this.mode !== 'practice') car.team = p.team
    p.controls = neutral()
    p.charge = 1
    p.jets = idleJets()
    return car
  }

  // At kickoff both teams get a half-turn of the same formation. Assign
  // every spot at once so the previous rally cannot block a starting lane.
  private lineUp() {
    const teams = [0, 1].map((team) => this.drivers.filter((p) => p.team === team))
    const depth = teams.some((t) => t.length > 1) ? Math.hypot(kickoff, flank) : kickoff
    for (const [team, players] of teams.entries()) {
      const side = team ? -1 : 1
      for (const [i, p] of players.entries()) {
        const c = this.resetCar(p)
        // The extra pair in 3v3/4v4 covers midfield. Every slot has a
        // corresponding opponent with exactly the same run-up.
        const x =
          players.length === 1
            ? 0
            : i < 2
              ? i
                ? flank
                : -flank
              : players.length === 3
                ? 0
                : i === 2
                  ? -25
                  : 25
        const z = i >= 2 ? kickoff + 16 : x ? kickoff : depth
        c.pos.set(x ? side * x : 0, 0.83, side * z)
        c.q.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(c.pos.x, c.pos.z))
      }
    }
  }

  position(p: Driver, returning = false, resetting = false) {
    const c = this.resetCar(p)
    const practice = this.mode === 'practice'
    const end = !practice && p.team === 1 ? -1 : 1
    const lane = practice ? [0, 9, -9, 18][c.id] : 0
    // A demolished car returns in its own half, away from the tackle.
    const lanes = returning
      ? [18, -18, 9, -9, 27, -27, 0, 36, -36, 45, -45]
      : [lane, 9, -9, 18, -18, 27, -27]
    for (const x of lanes) {
      c.pos.set(end * x, 0.83, (returning ? returnDepth : practice ? 24 : kickoff) * end)
      if (resetting) break
      if (
        this.ball.pos.distanceTo(c.pos) > ballRadius + 2.8 &&
        !this.drivers.some((d) => d !== p && !d.car.respawn && d.car.pos.distanceTo(c.pos) < 6)
      )
        break
    }
    const angle = returning ? Math.atan2(c.pos.x, c.pos.z) : end < 0 ? Math.PI : 0
    c.q.setFromAxisAngle(new Vector3(0, 1, 0), angle)
  }
  restart() {
    this.tape.reset()
    if (this.mode === 'teams') this.kickoffSide = -Math.sign(this.kickoffSide) * (0.7 + Math.random() * 0.6)
    this.fuel.reset()
    this.ball = spawnBall()
    if (this.mode === 'practice') for (const p of this.drivers) this.position(p, false, true)
    else this.lineUp()
    this.countdown = this.mode !== 'practice' && !this.waiting ? 3 : 0
  }
  practiceAction(p: Driver, action: 'car' | 'ball' | 'lob') {
    if (this.mode !== 'practice' || p.car.respawn) return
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
      this.ball.pos.set(p.car.pos.x, ballRadius + 0.01, 4)
      this.ball.vel.set(0, 13.8, 0)
    }
  }
  toggleMagnet(p: Driver) {
    if (this.againstBots && !p.bot) p.magnet = !p.magnet
  }
  private attract(dt: number) {
    // All pulls see the same incoming velocity and share one acceleration
    // budget. The ball remains free to bounce, be intercepted or fly past.
    let pull: Vector3 | undefined
    for (const p of this.drivers) {
      if (!p.magnet || p.bot || p.car.respawn) continue
      const toCar = p.car.pos.clone().sub(this.ball.pos)
      const distance = toCar.length()
      if (distance < 0.01 || distance >= MAGNET_RANGE) continue
      toCar.divideScalar(distance)
      const approach = this.ball.vel.dot(toCar) - p.car.vel.dot(toCar)
      const strength = Math.min(1, (MAGNET_RANGE - distance) / 22)
      pull ??= new Vector3()
      pull.addScaledVector(toCar, strength * Math.max(0, 30 - approach))
    }
    if (pull) this.ball.vel.addScaledVector(pull.clampLength(0, 32), dt)
  }
  tick(dt: number, contact?: Listener) {
    if (this.ended) return
    this.remaining = Math.max(0, this.remaining - dt)
    if (this.countdown > 0) {
      this.countdown = this.countdown <= dt + 1e-8 ? 0 : this.countdown - dt
      for (const p of this.drivers) p.controls.jump = false
      return
    }
    const match = this.mode !== 'practice' && !this.waiting
    for (const p of this.drivers) {
      if (!p.car.respawn) continue
      if (p.car.respawn <= dt + 1e-8) this.position(p, true)
      else p.car.respawn -= dt
    }
    if (match && this.againstBots)
      updateBots(
        this.drivers.filter((d) => !d.car.respawn),
        this.ball,
        dt,
        this.fuel,
        this.settings.difficulty,
        this.kickoffSide,
        this.goals,
      )
    if (match && this.againstBots) this.attract(dt)
    const before = this.ball.vel.clone()
    const inputs = this.drivers.map((p) => {
      if (p.car.respawn) return neutral()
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
      contact,
    )
    for (const p of this.drivers) if (p.car.respawn === RESPAWN_TIME) this.demolitions++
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
      } else if (this.mode === 'practice') this.restart()
      else this.ball = spawnBall()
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
