import { celebration, fieldMix, raceSignal } from './stadiumAudio'
import { Samples, decodeSamples } from './samples'
import { soundUrl } from './assets'
import { modelFor } from './garage'
import { VEHICLES } from './vehicle'
import { Vector3 } from 'three'
import { maxSpeed, skidLevel, type Listener } from './physics'
import type { Session } from './session'
import { boostGains, driveVoice } from './driveAudio'
let ctx: AudioContext | undefined, master: GainNode, boostVolume: ConstantSourceNode
let clips: AudioBuffer | undefined, bank: Samples | undefined
let field: ReturnType<typeof fieldMix> | undefined
let stopGoal: ReturnType<typeof celebration> | undefined
let stopBurst: ReturnType<typeof celebration> | undefined
let loading: Promise<void> | undefined
export function prepareAudio() {
  if (!loading && typeof OfflineAudioContext !== 'undefined') {
    loading = decodeSamples(soundUrl)
      .then((buffer) => {
        clips = buffer
        if (ctx) bind(ctx)
      })
      .catch((error) => {
        // A broken download must not lock the player out of the game.
        console.warn('Game audio unavailable', error)
        loading = undefined
      })
  }
  return loading
}
function bind(context: AudioContext) {
  if (!clips) return
  bank = new Samples(context, clips)
  field = fieldMix(bank, master)
}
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
    stopGoal = stopBurst = undefined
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
    if (clips) bind(ctx)
    else void prepareAudio()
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
export function signal(kind: import('./matchSignals').Signal) {
  if (enabled && ctx?.state === 'running' && !document.hidden) raceSignal(master, kind)
}

const levels = { move: 0.105, press: 0.185, join: 0.36, magnetOn: 0.21, magnetOff: 0.2, refill: 0.39 }
export function cue(name: keyof typeof levels) {
  if (!bank || !enabled || document.hidden) return
  bank.play(name, master, levels[name])
}

// Physics calls this synchronously before resetting the ball or wreck.
export function listener(game: Session): Listener {
  return (kind, position, speed) => {
    if (enabled && ctx?.state === 'running') field?.contact(game, kind, position, speed)
  }
}
export function engine(game?: Session) {
  // Stop existing voices on pause even if the device has interrupted audio.
  if (!bank || !ctx || ctx.state === 'closed' || (game && ctx.state !== 'running')) return
  field?.ambience(enabled ? game : undefined)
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
  const connected = drivers.map((p, i) => (watch ? i : p.seat))
  for (let id = 0; id < 4; id++) {
    const slot = connected.indexOf(id)
    if (slot < 0) {
      voices[id]?.()
      continue
    }
    const p = drivers[slot]
    voices[id] ??= driveVoice(bank, master, boostVolume, boostSound, id)
    // Both triggers can either accelerate or brake depending on travel direction.
    const longitudinal = p.car.vel.dot(nose.set(0, 0, -1).applyQuaternion(p.car.q))
    const boost = p.controls.boost && p.charge > 0
    const pedal = boost ? 1 : p.controls.throttle - p.controls.brake
    voices[id](
      {
        model: VEHICLES[modelFor(p.seat, p.bot, game?.mode === 'teams')].file,
        speed: p.car.vel.length(),
        topSpeed: maxSpeed,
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

export function explosion(effect: number, level = 1, goal = false) {
  if (!bank || !enabled || bank.ctx.state !== 'running') return
  stopBurst?.()
  if (goal) {
    stopGoal?.()
    stopGoal = celebration(bank, master, effect, level, true)
    stopBurst = undefined
  } else stopBurst = celebration(bank, master, effect, level, false)
}
export function endMusic() {
  stopGoal?.()
  stopBurst?.()
  stopGoal = stopBurst = undefined
}

// Use the same jet voice in the Garage as on the field. The short lift and
// lateral vent test leads into a stronger forward burst.
export function previewGas(lift: number, rear: number, yaw: number) {
  if (!ctx || !bank || ctx.state !== 'running' || !enabled) return
  const level = 0.45 * lift + 0.72 * rear + 0.18 * Math.abs(yaw)
  if (level < 0.02) {
    voices[0]?.({ speed: 0, boost: false, power: 0, attached: false, braking: 0 }, 0, 0.72)
    return
  }
  voices[0] ??= driveVoice(bank, master, boostVolume, boostSound)
  voices[0]({ speed: 0, boost: true, power: 0, attached: false, braking: 0 }, 0.4 * yaw, level)
}
