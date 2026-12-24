import type { Samples } from './samples'
import type { VEHICLES } from './vehicle'

type Model = (typeof VEHICLES)[number]['file']
// Relative playback speed, motor body, inverter, rolling noise and wind.
// These are listening choices for this game, not factory specifications.
const profiles: Record<Model, [number, number, number, number, number]> = {
  juniper: [1, 1, 1, 1, 1],
  model3: [1.08, 0.88, 1.08, 0.94, 0.87],
  models: [0.96, 1.1, 1.12, 1.04, 0.82],
  modelx: [0.91, 1.14, 0.91, 1.07, 1.04],
  cybertruck: [0.83, 1.18, 0.88, 1.17, 1.13],
  roadster: [1.16, 0.95, 1.14, 0.92, 0.89],
  cybercab: [1.05, 0.78, 0.85, 0.85, 0.92],
  semi: [0.69, 1.33, 0.81, 1.33, 1.16],
  newroadster: [1.23, 0.89, 1.21, 0.97, 0.8],
}

export const boostGains = [0, 0.23, 0.42, 0.7] as const
const exhausts = ['air', 'electric', 'pulse'] as const
type Drive = {
  speed: number
  topSpeed?: number
  boost: boolean
  power: number
  braking: number
  attached: boolean
  model?: Model
  skid?: number
}

// Each driver has one stereo position. The boost control covers the
// valve, exhaust and release independently of all wheel and motor sound.
export function driveVoice(
  bank: Samples,
  destination: AudioNode,
  boostVolume?: ConstantSourceNode,
  boostSound = () => 1,
  seat = 0,
) {
  const { ctx } = bank
  const panner = ctx.createStereoPanner()
  const mix = ctx.createGain()
  const jet = ctx.createGain()
  jet.gain.value = boostVolume ? 0 : boostGains[1]
  boostVolume?.connect(jet.gain)
  jet.connect(mix)
  mix.connect(panner).connect(destination)
  const phase = seat * 0.219
  const rotor = bank.loop('rotor', mix, phase)
  const inverter = bank.loop('inverter', mix, phase)
  const regen = bank.loop('regen', mix, phase)
  const tyres = bank.loop('road', mix, phase)
  const wind = bank.loop('wind', mix, phase)
  const slide = bank.loop('slide', mix, phase)
  const jets = exhausts.map((name) => bank.loop(name, jet, phase))
  let active = false,
    nozzle = -1,
    lastIgnition = -1
  let lastPan = 0,
    lastMix = 1

  return (drive?: Drive, pan = 0, volume = 1, t = ctx.currentTime) => {
    if (!drive && !active) return
    if (pan !== lastPan) panner.pan.setTargetAtTime(pan, t, 0.022)
    const level = drive ? volume : 0
    if (level !== lastMix) mix.gain.setTargetAtTime(level, t, 0.012)
    lastPan = pan
    lastMix = level
    active = !!drive

    // A single reduction gear gives a continuous speed sweep. As torque
    // drops the inverter recedes. Braking brings out the generator instead.
    const speed = drive?.speed ?? 0
    const maxSpeed = drive?.topSpeed ?? 36
    // Keep the existing motor note up to cruise, then stretch the top
    // of the sweep over the longer boost range.
    const limit = 28 / 36
    const v = speed <= 28 ? speed / 36 : limit + (1 - limit) * Math.min(1, (speed - 28) / (maxSpeed - 28))
    const contact = drive?.attached ? Math.min(1, v * 13) : 0
    // Reduce torque at the speed limiter even with the accelerator held.
    const load =
      Math.max(0, (drive?.power ?? 0) - (drive?.braking ?? 0)) *
      (0.39 + 0.61 * Math.max(0, Math.min(1, (limit - v) * 7)))
    const brake = drive?.braking ?? 0
    const slip = drive?.skid ?? 0
    const [pitch, body, harmonics, road, air] = profiles[drive?.model ?? 'juniper']
    rotor(contact * body * (0.04 + 0.084 * load), pitch * (0.39 + 1.48 * v), t)
    inverter(contact * harmonics * (0.013 + 0.038 * load), pitch * (0.25 + 1.27 * v), t)
    regen(contact * brake * 0.096, pitch * (0.51 + 0.99 * v), t)
    tyres(contact * road * (0.046 + 0.108 * Math.sqrt(v)), Math.sqrt(pitch) * (0.58 + 0.74 * v), t)
    wind(air * 0.137 * v * v, 0.67 + 0.61 * v, t, 0.063)
    slide(contact * 0.137 * slip, Math.sqrt(pitch) * (0.68 + 0.23 * v + 0.12 * slip), t, 0.025)

    const next = drive?.boost ? boostSound() : -1
    if (next !== nozzle) {
      if (nozzle >= 0) {
        jets[nozzle](0, 1, t)
        if (drive && next < 0) {
          bank.play(`${exhausts[nozzle]}Stop`, jet, [0.38, 0.34, 0.23][nozzle], 1, t)
        }
      }
      if (next >= 0 && t - lastIgnition > 0.13) {
        bank.play(`${exhausts[next]}Start`, jet, [0.36, 0.41, 0.32][next], 1, t)
        lastIgnition = t
      }
      nozzle = next
    }
    if (nozzle >= 0) {
      const rate = [1.11, 0.86, 0.81][nozzle] * (1 + 0.21 * v)
      jets[nozzle](0.51 + 0.067 * v, rate, t, 0.109)
    }
  }
}
