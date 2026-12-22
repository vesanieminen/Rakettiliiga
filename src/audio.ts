import type { Session } from './session'
let ctx: AudioContext | undefined, motor: OscillatorNode, vol: GainNode
let enabled = true
export const soundOn = () => enabled
export function unlock() {
  if (!enabled || !window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    motor = ctx.createOscillator()
    motor.type = 'triangle'
    vol = ctx.createGain()
    vol.gain.value = 0
    motor.connect(vol).connect(ctx.destination)
    motor.start()
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
}
export function toggle() {
  enabled = !enabled
  if (!enabled && vol) vol.gain.value = 0
  else unlock()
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
  osc.connect(amp).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + secs + 0.03)
}
export function engine(game?: Session) {
  if (!ctx || !enabled) return
  const v = game ? Math.max(0, ...game.drivers.map((p) => p.car.vel.length())) : 0
  const b = game?.drivers.some((p) => p.controls.boost && p.charge > 0)
  motor.frequency.setTargetAtTime(54 + v * (b ? 6.3 : 4.7), ctx.currentTime, 0.11)
  vol.gain.setTargetAtTime((v / 36) * (b ? 0.048 : 0.024), ctx.currentTime, 0.05)
}
