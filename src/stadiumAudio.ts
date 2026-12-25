import type { Clip, Samples } from './samples'
import type { Contact } from './physics'
import type { Session } from './session'
import type { Vector3 } from 'three'

const bursts = ['fireworks', 'aurora', 'supernova', 'confetti'] as const

// Share a bus so skipping the replay also releases the crowd and blast.
export function celebration(
  bank: Samples,
  output: AudioNode,
  effect: number,
  volume: number,
  goal: boolean,
  t = bank.ctx.currentTime,
) {
  const bus = bank.ctx.createGain()
  // Trim all four goal effects, including replay and garage auditions.
  // Leave the field, menu and demolition buses at their original levels.
  bus.gain.value = volume * 0.4
  bus.connect(output)
  const sources = [bank.play(bursts[effect], bus, [0.65, 0.42, 0.6, 0.6][effect], 1, t)]
  if (goal) {
    sources.push(bank.play('crowd', bus, 0.56, 1, t), bank.play('victory', bus, 0.56, 1, t + 0.14))
  }
  return (time = bank.ctx.currentTime) => {
    bus.gain.setTargetAtTime(0, time, 0.015)
    for (const source of sources) source.stop(time + 0.16)
  }
}

export function fieldMix(bank: Samples, destination: AudioNode) {
  const crowd = bank.loop('arena', destination)
  const last = new Map<Contact, number>()
  const ctx = bank.ctx
  let bus = ctx.createGain()
  bus.connect(destination)
  let playing = false
  return {
    ambience(game?: Session) {
      if (!game && playing) {
        // Release all impacts when leaving the pitch or pausing.
        bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
        bus = ctx.createGain()
        bus.connect(destination)
        last.clear()
      }
      playing = !!game
      crowd(game && game.mode !== 'practice' ? 0.042 : 0, 1, ctx.currentTime, 0.35)
    },
    contact(game: Session, kind: Contact, pos: Vector3, speed: number) {
      const t = ctx.currentTime
      // Resolve one sound per collision, even on a four-way split or
      // when two cars hit the ball in the same physics tick.
      if (t - (last.get(kind) ?? -1) < 0.055) return
      const { gain, pan } = perspective(game, pos)
      if (gain < 0.05) return
      last.set(kind, t)
      const force = Math.min(1, speed / 29)
      const sound: Record<Contact, [Clip, number, number]> = {
        strike: [speed > 14 ? 'shot' : 'touch', 0.2 + 0.49 * force, 1.04 - 0.22 * force],
        rebound: ['bounce', 0.07 + 0.33 * force, 1.14 - 0.29 * force],
        frame: ['post', 0.17 + 0.45 * force, 1.07 - 0.14 * force],
        cars: [speed > 16 ? 'crash' : 'bump', 0.14 + 0.52 * force, 1.09 - 0.24 * force],
        landing: ['land', 0.09 + 0.56 * force, 1.08 - 0.32 * force],
        blast: ['demolition', 0.85, 0.94],
        lift: ['lift', 0.3, 1],
        flip: ['flip', 0.25, 1.29],
      }
      const [clip, level, rate] = sound[kind]
      const spatial = ctx.createStereoPanner()
      spatial.pan.value = pan
      spatial.connect(bus)
      bank.play(clip, spatial, level * gain, rate * (0.965 + Math.random() * 0.07), t)
    },
  }
}

function perspective(game: Session, pos: Vector3) {
  const people = game.humans
  if (!people.length && game.follow < 0) {
    const focus = game.ball.pos
    return {
      gain: 0.78 / (1 + pos.distanceTo(focus) / 37),
      pan: Math.max(-0.8, Math.min(0.8, (focus.z - pos.z) / 46)),
    }
  }
  const seats = people.length ? people : [game.drivers[game.follow]]
  let distance = Infinity,
    pan = 0
  for (const [i, p] of seats.entries()) {
    const car = p.car
    const d = car.pos.distanceTo(pos)
    if (d >= distance) continue
    distance = d
    const local = pos.clone().sub(car.pos).applyQuaternion(car.q.clone().invert())
    pan = seats.length > 1 ? (i % 2 ? 0.36 : -0.36) : (0.74 * local.x) / (d + 2)
  }
  return { gain: 1 / (1 + (distance / 30) ** 1.43), pan }
}

// Short electronic race signals. Each pulse follows a simulated clock edge,
// so no future beeps are queued while the game is paused.
export function raceSignal(output: AudioNode, kind: import('./matchSignals').Signal) {
  const at = output.context.currentTime
  const ctx = output.context
  function pulse(hz: number, level: number, length: number, delay = 0) {
    const start = at + delay
    const tone = ctx.createOscillator()
    const envelope = ctx.createGain()
    tone.frequency.value = hz
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(level, start + 0.005)
    envelope.gain.setValueAtTime(level * 0.85, start + length * 0.58)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(envelope).connect(output)
    tone.start(start)
    tone.stop(start + length)
  }
  if (kind === 'ready' || kind === 'go') {
    const go = kind === 'go'
    const hz = go ? 960 : 480
    const length = go ? 0.46 : 0.19
    pulse(hz, go ? 0.083 : 0.09, length)
    pulse(hz * 2, 0.021, length * 0.75)
    pulse(hz, 0.014, length, 0.093)
  } else {
    pulse(760, 0.062, 0.105)
    pulse(1520, 0.026, 0.045)
    if (kind === 'urgent') pulse(760, 0.055, 0.095, 0.155)
  }
}
