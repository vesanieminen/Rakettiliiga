import type { Session } from './session'
import { driveVoice, makeAir } from './driveAudio'
let ctx: AudioContext | undefined, master: GainNode, air: AudioBufferSourceNode
const voices: ReturnType<typeof driveVoice>[] = []
let enabled = true
export const soundOn = () => enabled
export const audioLocked = () => enabled && ctx?.state === 'suspended'
export function unlock() {
  if (!enabled || !window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    air = makeAir(ctx)
    master = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 5
    limiter.knee.value = 6
    limiter.attack.value = 0.003
    limiter.release.value = 0.13
    master.connect(limiter).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
}
export function toggle() {
  enabled = !enabled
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
  if (!ctx || ctx.state !== 'running') return
  // Only the local cars feed the cockpit audio. AI boost must not sound like your own.
  const drivers = enabled && game && !game.countdown ? game.humans : []
  const mix = 1 / Math.sqrt(Math.max(1, drivers.length))
  const connected = drivers.map((p) => p.car.id)
  for (let id = 0; id < 4; id++) {
    const slot = connected.indexOf(id)
    if (slot < 0) {
      voices[id]?.()
      continue
    }
    const p = drivers[slot]
    voices[id] ??= driveVoice(ctx, air, master)
    voices[id](
      {
        speed: p.car.vel.length(),
        power: Math.max(p.controls.throttle, p.controls.brake),
        braking: p.controls.brake,
        attached: p.car.grounded,
        boost: p.controls.boost && p.charge > 0,
      },
      drivers.length > 1 ? (slot % 2 ? 0.36 : -0.36) : 0,
      mix,
    )
  }
}
