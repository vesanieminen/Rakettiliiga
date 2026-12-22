export const boostGains = [0, 0.23, 0.42, 0.7] as const

// Each band specifies its base frequency, extra Hz at full speed and gain.
// The same nodes follow a new preset without restarting the current voice.
const sounds = [
  // Air has no whistle. The pressure swell comes entirely from moving air.
  { jet: [310, 170, 0.58], hiss: [1700, 850, 0.17], turbine: [355, 410, 0], exhaust: [740, 250, 0.28] },
  { jet: [118, 82, 0.94], hiss: [1120, 1160, 0.17], turbine: [355, 410, 0.046], exhaust: [460, 190, 0.34] },
  { jet: [151, 110, 0.67], hiss: [1280, 840, 0.11], turbine: [232, 205, 0.059], exhaust: [460, 205, 0.29] },
] as const

// One shared stereo noise source feeds the wind, road and jet filters.
// Each driver has an independently tuned electric motor and boost envelope.
export function makeAir(ctx: BaseAudioContext) {
  const noise = ctx.createBufferSource()
  const buffer = ctx.createBuffer(2, 3 * ctx.sampleRate, ctx.sampleRate)
  for (let lane = 0; lane < 2; lane++) {
    const samples = buffer.getChannelData(lane)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  noise.buffer = buffer
  noise.loop = true
  noise.start()
  return noise
}

type Drive = {
  speed: number
  power: number
  braking: number
  attached: boolean
  boost: boolean
  skid?: number
}

export function driveVoice(
  ctx: BaseAudioContext,
  noise: AudioNode,
  output: AudioNode,
  boostVolume?: AudioNode,
  boostSound: () => number = () => 1,
) {
  const pan = ctx.createStereoPanner()
  const level = ctx.createGain()
  pan.connect(level).connect(output)
  // Share the volume setting across cars, but keep each driver's stereo pan.
  // The ignition and release pass through the same gain as the steady plume.
  const thrusters = ctx.createGain()
  thrusters.gain.value = boostVolume ? 0 : boostGains[1]
  boostVolume?.connect(thrusters.gain)
  thrusters.connect(pan)
  function channel(source: AudioNode, destination: AudioNode) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(destination)
    return gain.gain
  }
  function sine(destination: AudioNode = pan) {
    const osc = ctx.createOscillator()
    const gain = channel(osc, destination)
    osc.start()
    return { gain, pitch: osc.frequency }
  }
  function band(q: number, destination: AudioNode = pan) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    noise.connect(filter)
    return { gain: channel(filter, destination), pitch: filter.frequency }
  }
  const rotor = sine(),
    coil = sine(),
    inverter = sine(),
    wind = band(0.72),
    road = band(1.1),
    scrub = band(3.2),
    squeal = band(17)
  const plume = ctx.createGain()
  plume.connect(thrusters)
  const jet = band(1.1, plume),
    hiss = band(1.9, plume),
    turbine = sine(plume),
    exhaust = band(1.45, plume)
  const pulse = ctx.createOscillator(),
    pulseDepth = ctx.createGain()
  pulse.frequency.value = 7
  pulseDepth.gain.value = 0
  pulse.connect(pulseDepth).connect(plume.gain)
  pulse.start()
  // Modulate the plume with a slow pressure wave so a held boost is not static.
  const ripple = ctx.createOscillator(),
    depth = ctx.createGain()
  ripple.frequency.value = 12.5
  depth.gain.value = 23
  ripple.connect(depth).connect(jet.pitch)
  depth.connect(squeal.pitch)
  ripple.start()
  let boosting = false
  let active = false
  let lastIgnition = -1
  function flare(t: number, sound: number) {
    if (sound === 0) return
    // A short descending chirp for Pulse, crossed sweeps for Electric.
    const notes =
      sound === 2
        ? [
            [360, 84, 0.19, 0.22],
            [1120, 390, 0.06, 0.26],
          ]
        : [
            [175, 47, 0.23, 0.27],
            [230, 1070, 0.055, 0.34],
          ]
    for (const [from, to, volume, duration] of notes) {
      const o = ctx.createOscillator(),
        envelope = ctx.createGain()
      o.frequency.setValueAtTime(from, t)
      o.frequency.exponentialRampToValueAtTime(to, t + duration)
      envelope.gain.setValueAtTime(0, t)
      envelope.gain.linearRampToValueAtTime(volume, t + 0.012)
      envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      o.connect(envelope).connect(thrusters)
      o.start(t)
      o.stop(t + duration + 0.01)
    }
  }
  return (drive?: Drive, balance = 0, mix = 1, t = ctx.currentTime) => {
    if (!drive && !active) return
    active = !!drive
    const boost = !!drive?.boost
    const sound = boostSound()
    const preset = sounds[sound]
    const v = Math.min(1, (drive?.speed ?? 0) / 36)
    const power = boost ? 1 : (drive?.power ?? 0)
    const regen = drive?.braking ?? 0
    const moving = Math.min(v * 10, 1)
    const load = moving * (drive?.attached ? 0.34 + 0.66 * power : 0.08)
    const smooth = (param: AudioParam, target: number, tau = 0.065) => param.setTargetAtTime(target, t, tau)
    smooth(pan.pan, balance)
    smooth(level.gain, drive ? mix : 0, 0.018)
    // Smooth, continuously rising motor tones with a brighter regenerative coast.
    // No idle note, stepped gears or combustion pulses.
    const fundamental = 83 + 324 * v
    smooth(rotor.pitch, fundamental)
    smooth(coil.pitch, fundamental * 2.013)
    smooth(inverter.pitch, 460 + 990 * v)
    smooth(rotor.gain, 0.031 * load)
    smooth(coil.gain, 0.017 * load + 0.009 * moving * regen)
    smooth(inverter.gain, 0.007 * load + 0.006 * moving * regen)
    smooth(wind.pitch, 370 + 730 * v)
    smooth(wind.gain, 0.126 * v * v)
    smooth(road.pitch, 90 + 105 * v)
    smooth(road.gain, drive?.attached ? 0.23 * v : 0)
    // Broad tread scrub gives way to a narrow rubber squeal as the rear
    // breaks loose. Wheels leaving the surface cut both sounds quickly.
    const skid = drive?.attached ? Math.min(1, Math.max(0, drive.skid ?? 0)) * moving : 0
    smooth(scrub.pitch, 380 + v * 300 + skid * 280, 0.04)
    smooth(squeal.pitch, 910 + v * 380 + skid * 240, 0.055)
    smooth(scrub.gain, 0.33 * skid, 0.028)
    smooth(squeal.gain, 0.48 * skid * skid, 0.032)
    if (boost && !boosting && t - lastIgnition > 0.16) {
      flare(t, sound)
      lastIgnition = t
    }
    smooth(pulse.frequency, 7 + 2 * v)
    smooth(pulseDepth.gain, sound === 2 ? 0.6 : 0, 0.025)
    function tune(
      layer: typeof jet,
      [base, rise, gain]: readonly number[],
      idle: number,
      glide: number,
      attack: number,
      release: number,
    ) {
      smooth(layer.pitch, boost ? base + rise * v : idle, glide)
      smooth(layer.gain, boost ? gain : 0, boost ? attack : release)
    }
    tune(jet, preset.jet, 100, 0.1, 0.034, 0.135)
    tune(hiss, preset.hiss, 560, 0.09, 0.066, 0.135)
    tune(turbine, preset.turbine, 122, boost ? 0.135 : 0.11, 0.08, 0.127)
    tune(exhaust, preset.exhaust, 170, boost ? 0.19 : 0.14, 0.105, 0.185)
    boosting = boost
  }
}
