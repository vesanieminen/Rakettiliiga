export const boostGains = [0, 0.23, 0.42, 0.7] as const

// Air emphasizes escaping gas, Electric the compressor inlet and Pulse
// the low exhaust. All three are driven by air, with no pitched boost notes.
const sounds = [
  { rate: 1.35, body: 0.31, jet: 2450, hiss: 0.18, inlet: 550, intake: 0.19, flutter: 0 },
  { rate: 0.96, body: 0.4, jet: 1580, hiss: 0.073, inlet: 1340, intake: 0.65, flutter: 0 },
  { rate: 0.72, body: 0.41, jet: 1100, hiss: 0.065, inlet: 335, intake: 0.28, flutter: 0.16 },
] as const

// The road, wind and stadium effects share a stereo excitation signal.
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

// Build the exhaust texture just once. A slow, irregular pressure envelope
// drives a deep turbulent core and a rough, higher-frequency mixing layer.
// The loop is deliberately longer than the air source and runs at a variable
// rate. Even a long uninterrupted boost in free play should keep moving.
const exhausts = new WeakMap<BaseAudioContext, AudioBuffer>()
function exhaust(ctx: BaseAudioContext) {
  const existing = exhausts.get(ctx)
  if (existing) return existing
  const rate = 16000
  const buffer = ctx.createBuffer(2, rate * 5, rate)
  for (let lane = 0; lane < 2; lane++) {
    const samples = buffer.getChannelData(lane)
    let flow = 0,
      core = 0,
      dc = 0,
      gust = 0
    for (let i = 0; i < samples.length; i++) {
      const air = Math.random() * 2 - 1
      flow += 0.42 * (air - flow)
      core += 0.052 * (air - core)
      dc += 0.014 * (air - dc)
      gust += 0.004 * (Math.random() * 2 - 1 - gust)
      const pressure = (2.8 * (core - dc) + 0.4 * (flow - core)) * (1 + 8 * gust)
      const fade = Math.min(1, i / 80, (samples.length - i - 1) / 80)
      samples[i] = (fade * pressure) / (1 + Math.abs(pressure))
    }
  }
  exhausts.set(ctx, buffer)
  return buffer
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
  seat = 0,
) {
  const pan = ctx.createStereoPanner()
  const level = ctx.createGain()
  pan.connect(level).connect(output)
  const thrusters = ctx.createGain()
  thrusters.gain.value = boostVolume ? 0 : boostGains[1]
  boostVolume?.connect(thrusters.gain)
  thrusters.connect(pan)
  // Offset each car's copy of the shared noise to avoid summing identical
  // waveforms when two players are at the same speed.
  if (seat) {
    const offset = ctx.createDelay(0.1)
    offset.delayTime.value = 0.021 * seat
    noise.connect(offset)
    noise = offset
  }
  function channel(source: AudioNode, destination: AudioNode) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(destination)
    return gain.gain
  }
  function band(q: number, destination: AudioNode = pan) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    noise.connect(filter)
    return { gain: channel(filter, destination), pitch: filter.frequency }
  }
  function motor(orders: number[]) {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(orders.length), Float32Array.from(orders)))
    osc.frequency.value = 15
    const gain = channel(osc, pan)
    osc.start()
    return { gain, pitch: osc.frequency }
  }
  // Motor, magnetic and gear-mesh components are multiples of shaft speed.
  // The mix shifts from mechanical vibration to higher orders under regen.
  const traction = motor([0, 0.5, 0.34, 0.62, 0, 0.13, 0.36, 0.13, 0, 0.17, 0, 0, 0.09, 0, 0.08])
  const recovery = motor([0, 0, 0.15, 0.18, 0, 0, 0.56, 0, 0.15, 0.15, 0, 0.12, 0.28])
  // Road contact is muffled by the cabin. Tyre slip and the external jets
  // bypass this filter, so their attack is audible over the rolling bed.
  const cabin = ctx.createBiquadFilter()
  cabin.type = 'lowpass'
  cabin.frequency.value = 1150
  cabin.Q.value = -2
  cabin.connect(pan)
  const road = band(0.8, cabin),
    tread = band(1.25, cabin),
    wind = band(0.88)
  const scrub = band(3.2),
    squeal = band(17)
  const core = ctx.createBufferSource()
  core.buffer = exhaust(ctx)
  core.loop = true
  core.playbackRate.value = 0.54
  const body = ctx.createGain()
  core.connect(body)
  core.start(0, seat * 1.11)
  const pressure = channel(body, thrusters)
  const ignition = channel(core, thrusters)
  const jet = band(0.88, thrusters)
  const inlet = band(14, thrusters)
  const vent = band(0.95, thrusters)
  const pulse = ctx.createOscillator()
  pulse.frequency.value = 13
  const flutter = ctx.createGain()
  const depth = flutter.gain
  depth.value = 0
  pulse.connect(flutter).connect(body.gain)
  pulse.start()

  // An opening valve sends a short, damped pressure wave into the nozzle.
  // Preparing this impulse once avoids creating new oscillators on taps.
  const shock = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.12), ctx.sampleRate)
  const impulse = shock.getChannelData(0)
  for (let i = 0; i < impulse.length; i++) {
    const t = i / ctx.sampleRate
    const burst = (1 - Math.exp(-t * 650)) * Math.exp(-t * 45)
    impulse[i] = burst * (0.33 * Math.sin(585 * t) + 0.17 * Math.sin(951 * t))
  }
  let active = false,
    boosting = false,
    lastIgnition = -1
  let lastTime = -1,
    lastSpeed = 0
  // Leave the audio clock to finish existing ramps at a steady speed.
  const targets = new Map<AudioParam, number>()
  return (drive?: Drive, balance = 0, mix = 1, t = ctx.currentTime) => {
    if (!drive && !active) return
    const smooth = (param: AudioParam, target: number, tau = 0.055) => {
      if (targets.get(param) === target) return
      targets.set(param, target)
      param.setTargetAtTime(target, t, tau)
    }
    const boost = !!drive?.boost
    const speed = drive?.speed ?? 0
    const v = Math.min(1, speed / 36)
    const moving = Math.min(1, speed * 0.3)
    const contact = drive?.attached ? moving : 0
    const pedal = boost ? 1 : (drive?.power ?? 0)
    const braking = drive?.braking ?? 0
    const acceleration = active && t > lastTime ? (speed - lastSpeed) / (t - lastTime) : 0
    const torque = Math.min(1, Math.max(0, acceleration / 16))
    const tractionLoad = Math.max(0, pedal - braking) * (0.29 + 0.71 * torque)
    const regen = Math.max(braking, 0.4 * (1 - pedal))
    // Apply the starting split-screen mix before any simultaneous valve hits.
    if (!targets.size) level.gain.setValueAtTime(mix, t)
    smooth(pan.pan, balance)
    smooth(level.gain, drive ? mix : 0, 0.018)

    // Single reduction (~9:1), 2.2 m tyre circumference. The motor quiets
    // down once acceleration stops and rolling noise takes over at speed.
    const shaft = Math.max(15, speed * 4.1)
    smooth(traction.pitch, shaft, 0.035)
    smooth(recovery.pitch, shaft, 0.035)
    smooth(traction.gain, 0.03 * contact * tractionLoad, 0.065)
    smooth(recovery.gain, 0.016 * contact * regen, 0.035)
    smooth(road.pitch, 72 + 62 * v)
    smooth(road.gain, contact * (0.064 + 0.16 * v), 0.035)
    smooth(tread.pitch, 260 + 380 * v)
    smooth(tread.gain, contact * (0.015 + 0.029 * v), 0.035)
    smooth(wind.pitch, 270 + 430 * v)
    smooth(wind.gain, 0.043 * v * v)
    const skid = Math.min(1, Math.max(0, drive?.skid ?? 0)) * contact
    smooth(scrub.pitch, 380 + v * 300 + skid * 280, 0.04)
    smooth(squeal.pitch, 910 + v * 380 + skid * 240)
    smooth(scrub.gain, 0.33 * skid, 0.028)
    smooth(squeal.gain, 0.48 * skid * skid, 0.032)

    // The valve cracks open before the compressor builds pressure. On
    // release, the short vent and the slower spool-down decay separately.
    const sound = sounds[boostSound()]
    if (boost && !boosting && t - lastIgnition > 0.14) {
      const valve = ctx.createBufferSource()
      valve.buffer = shock
      valve.connect(thrusters)
      valve.start(t)
      ignition.setTargetAtTime(0.71, t, 0.006)
      ignition.setTargetAtTime(0, t + 0.025, 0.044)
      vent.gain.setTargetAtTime(0.21, t, 0.004)
      vent.gain.setTargetAtTime(0, t + 0.016, 0.028)
      lastIgnition = t
    } else if (!boost && boosting && drive) {
      vent.gain.setTargetAtTime(0.067, t, 0.023)
      vent.gain.setTargetAtTime(0, t + 0.05, 0.116)
    }
    smooth(vent.pitch, boost ? 2900 : 820, 0.14)
    smooth(core.playbackRate, boost ? sound.rate * (1 + 0.32 * v) : 0.54, boost ? 0.27 : 0.23)
    smooth(pressure, boost ? sound.body * (1 + 0.16 * v) : 0, boost ? 0.134 : 0.147)
    smooth(jet.pitch, boost ? sound.jet * (1 + 0.32 * v) : 470, 0.12)
    smooth(jet.gain, boost ? sound.hiss : 0, boost ? 0.032 : 0.085)
    smooth(inlet.pitch, boost ? sound.inlet * (1 + 0.35 * v) : 295, boost ? 0.32 : 0.26)
    smooth(inlet.gain, boost ? sound.intake : 0, boost ? 0.24 : 0.2)
    smooth(pulse.frequency, boost ? 22 + 7 * v : 13, 0.4)
    smooth(depth, sound.flutter)
    lastTime = t
    lastSpeed = speed
    active = !!drive
    boosting = boost
  }
}
