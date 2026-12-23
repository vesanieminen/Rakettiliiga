import { stadiumCue } from './stadiumAudio'
import { Vector3 } from 'three'
import { skidLevel } from './physics'
import type { Session } from './session'
import { boostGains, driveVoice, makeAir } from './driveAudio'
let ctx: AudioContext | undefined,
  master: GainNode,
  air: AudioBufferSourceNode,
  boostVolume: ConstantSourceNode
const voices: ReturnType<typeof driveVoice>[] = []
const nose = new Vector3()
export const boostLevels = ['Off', 'Low', 'Medium', 'High'] as const
export const boostSounds = ['Air', 'Electric', 'Pulse'] as const
function preference(key: string, choices: readonly string[], fallback: number) {
  let selected = fallback
  try {
    const saved = localStorage.getItem(key)
    const index = choices.findIndex((_, i) => String(i) === saved)
    if (index >= 0) selected = index
  } catch {
    // Storage may be unavailable in private windows or standalone files.
  }
  return {
    get: () => selected,
    set(index: number) {
      if (!Number.isInteger(index) || index < 0 || index >= choices.length) return
      selected = index
      try {
        localStorage.setItem(key, String(index))
      } catch {
        // Keep the new setting for this session.
      }
    },
  }
}
const volume = preference('rakettiliiga.boost-volume.v1', boostLevels, 1)
const timbre = preference('rakettiliiga.boost-sound.v1', boostSounds, 1)
export const boostLevel = volume.get
export const boostSound = timbre.get
export const setBoostSound = timbre.set
export function setBoostLevel(index: number) {
  volume.set(index)
  if (ctx) boostVolume.offset.setTargetAtTime(boostGains[boostLevel()], ctx.currentTime, 0.012)
}

let enabled = true
export const soundOn = () => enabled
export const audioLocked = () => enabled && !!ctx && ctx.state !== 'running'

// iOS can route Web Audio through the ringer, including in Home Screen apps.
// Request the media volume channel while game sound is enabled.
function playback(active: boolean) {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    const type = active ? 'playback' : 'auto'
    if (session && session.type !== type) session.type = type
  } catch {
    // Older browsers can expose a read-only or restricted audio session.
  }
}

export function unlock() {
  if (!enabled || document.hidden || !window.AudioContext) return
  if (!ctx || ctx.state === 'closed') {
    playback(true)
    try {
      ctx = new AudioContext()
    } catch {
      return
    }
    voices.length = 0
    stopMusic = undefined
    air = makeAir(ctx)
    boostVolume = ctx.createConstantSource()
    boostVolume.offset.value = boostGains[boostLevel()]
    boostVolume.start()
    master = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 5
    limiter.knee.value = 6
    limiter.attack.value = 0.003
    limiter.release.value = 0.13
    master.connect(limiter).connect(ctx.destination)
  }
  // WebKit can also report "interrupted" after a phone call or app switch.
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}

export function suspendAudio() {
  if (ctx?.state === 'running') void ctx.suspend().catch(() => {})
}

export function restoreAudio() {
  // Don't create an audio context on page load. If autoplay is blocked,
  // the next touch or the Enable sound button retries inside a gesture.
  if (ctx && enabled && !document.hidden) {
    playback(true)
    unlock()
  }
}

export function toggle() {
  enabled = !enabled
  playback(enabled)
  if (enabled) unlock()
  if (ctx) master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.01)
}
export function tone(hz: number, end: number, secs: number, gain = 0.14) {
  if (!ctx || ctx.state !== 'running' || !enabled) return
  const t = ctx.currentTime,
    osc = ctx.createOscillator(),
    amp = ctx.createGain()
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + secs)
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(gain, t + 0.007)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  osc.connect(amp).connect(master)
  osc.start(t)
  osc.stop(t + secs + 0.03)
}
export function engine(game?: Session) {
  // Stop existing voices on pause even if the device has interrupted audio.
  if (!ctx || ctx.state === 'closed' || (game && ctx.state !== 'running')) return
  // Only the local cars feed the cockpit audio. AI boost must not sound like your own.
  const watch = game?.spectating
  const audible = watch
    ? game.follow < 0
      ? game.drivers
          .filter((d) => !d.car.respawn)
          .sort(
            (a, b) =>
              a.car.pos.distanceToSquared(game.ball.pos) - b.car.pos.distanceToSquared(game.ball.pos),
          )
          .slice(0, 2)
      : [game.drivers[game.follow]]
    : game?.humans
  const drivers = enabled && !game?.countdown && audible ? audible.filter((p) => !p.car.respawn) : []
  const mix = (watch ? 0.45 : 1) / Math.sqrt(Math.max(1, drivers.length))
  const connected = drivers.map((p, i) => (watch ? i : p.car.id))
  for (let id = 0; id < 4; id++) {
    const slot = connected.indexOf(id)
    if (slot < 0) {
      voices[id]?.()
      continue
    }
    const p = drivers[slot]
    voices[id] ??= driveVoice(ctx, air, master, boostVolume, boostSound, id)
    // Both triggers can either accelerate or brake depending on travel direction.
    const longitudinal = p.car.vel.dot(nose.set(0, 0, -1).applyQuaternion(p.car.q))
    const boost = p.controls.boost && p.charge > 0
    const pedal = boost ? 1 : p.controls.throttle - p.controls.brake
    voices[id](
      {
        speed: p.car.vel.length(),
        power: Math.abs(pedal),
        braking: longitudinal * pedal < 0 ? Math.abs(pedal) : 0,
        attached: p.car.grounded,
        skid: skidLevel(p.car, p.controls),
        boost,
      },
      drivers.length > 1 ? (slot % 2 ? 0.36 : -0.36) : 0,
      mix,
    )
  }
}

// A short pressure wave, a filtered tail and a different pitched accent per burst.
export function explosion(effect: number, level = 1) {
  if (!ctx || ctx.state !== 'running' || !enabled) return
  const t = ctx.currentTime,
    filter = ctx.createBiquadFilter(),
    amp = ctx.createGain()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(11500, t)
  filter.frequency.exponentialRampToValueAtTime(180, t + 0.74)
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(0.55 * level, t + 0.012)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.12)
  air.connect(filter).connect(amp).connect(master)
  const sub = ctx.createOscillator(),
    envelope = ctx.createGain()
  sub.frequency.setValueAtTime(155, t)
  sub.frequency.exponentialRampToValueAtTime(32, t + 0.34)
  envelope.gain.setValueAtTime(0, t)
  envelope.gain.linearRampToValueAtTime(0.39 * level, t + 0.014)
  envelope.gain.exponentialRampToValueAtTime(0.0001, t + 1)
  sub.connect(envelope).connect(master)
  sub.onended = () => air.disconnect(filter)
  sub.start(t)
  sub.stop(t + 1.13)
  const notes = [
    [740, 1480],
    [554, 830],
    [277, 138],
    [988, 1976],
  ][effect]
  tone(notes[0], notes[1], 0.63, 0.12 * level)
  tone(notes[0] * 1.5, notes[1] * 1.5, 0.86, 0.075 * level)
}

// Use the same jet voice in the Garage as on the field. The short lift and
// lateral vent test leads into a stronger forward burst.
export function previewGas(lift: number, rear: number, yaw: number) {
  if (!ctx || ctx.state !== 'running' || !enabled) return
  const level = 0.45 * lift + 0.72 * rear + 0.18 * Math.abs(yaw)
  if (level < 0.02) {
    voices[0]?.()
    return
  }
  voices[0] ??= driveVoice(ctx, air, master, boostVolume, boostSound)
  voices[0]({ speed: 0, boost: true, power: 0, attached: false, braking: 0 }, 0.4 * yaw, level)
}

let stopMusic: (() => void) | undefined
export function endMusic() {
  stopMusic?.()
  stopMusic = undefined
}
export function stadium(cue: 'goal' | 'demolition') {
  if (!ctx || ctx.state !== 'running' || !enabled) return
  if (cue === 'goal') {
    endMusic()
    stopMusic = stadiumCue(ctx, air, master, cue)
  } else stadiumCue(ctx, air, master, cue)
}
