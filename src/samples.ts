// Offsets and lengths in seconds in court.mp3. Every sustained sound
// has matching audio before and after the loop to protect the seam.
export const clips = {
  rotor: [0.225, 3.35877],
  inverter: [3.92877, 2.29688],
  regen: [6.57065, 3.48535],
  road: [10.401, 3.94],
  wind: [14.686, 3.44],
  slide: [18.471, 0.775],
  arena: [19.591, 4.8],
  air: [24.736, 2.39],
  electric: [27.471, 3.04],
  pulse: [30.856, 3.15],
  airStart: [34.226, 0.327],
  airStop: [34.648, 0.609],
  electricStart: [35.352, 0.327],
  electricStop: [35.774, 0.609],
  pulseStart: [36.478, 0.327],
  pulseStop: [36.9, 0.609],
  move: [37.604, 0.135],
  press: [37.834, 0.189],
  join: [38.118, 0.462],
  refill: [38.675, 0.485],
  magnetOn: [39.255, 0.617],
  magnetOff: [39.967, 0.617],
  lift: [40.679, 0.888],
  flip: [41.662, 0.883],
  land: [42.64, 0.637],
  touch: [43.372, 0.66],
  shot: [44.127, 0.704],
  bounce: [44.926, 0.466],
  post: [45.487, 0.971],
  bump: [46.553, 0.549],
  crash: [47.197, 0.703],
  demolition: [47.995, 1.559],
  fireworks: [49.649, 2.393],
  aurora: [52.137, 2.815],
  supernova: [55.047, 2.572],
  confetti: [57.714, 2.414],
  crowd: [60.223, 4.865],
  victory: [65.183, 3.028],
} as const

export type Clip = keyof typeof clips
const loops = [
  'rotor',
  'inverter',
  'regen',
  'road',
  'wind',
  'slide',
  'arena',
  'air',
  'electric',
  'pulse',
] as const
export type Loop = (typeof loops)[number]

// Decode just once. The live AudioContext stays locked until a user gesture,
// including when an iOS Home Screen app launches offline.
export async function decodeSamples(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Could not load game audio')
  const decoder = new OfflineAudioContext(2, 1, 44100)
  const buffer = await decoder.decodeAudioData(await response.arrayBuffer())
  if (buffer.duration < clips.victory[0] + clips.victory[1]) throw Error('Incomplete game audio')
  // Each loop has a copy of its beginning after the end. Blend between
  // equivalent samples after decoding to remove MP3 seam differences.
  for (const name of loops) {
    const [start, duration] = clips[name]
    const first = Math.round((start + padding(buffer)) * buffer.sampleRate)
    const last = first + Math.round(duration * buffer.sampleRate)
    const blend = Math.ceil(0.032 * buffer.sampleRate)
    for (let i = 0; i < buffer.numberOfChannels; i++) {
      const channel = buffer.getChannelData(i)
      for (let j = 0; j < blend; j++) {
        channel[first + j] += (channel[last + j] - channel[first + j]) * (1 - j / blend)
      }
    }
  }
  return buffer
}

// Some decoders retain the MP3 encoder and decoder delay instead of
// applying the gapless trim. The source bank was encoded at 48 kHz.
function padding(buffer: AudioBuffer) {
  const [start, length] = clips.victory
  const gaplessDuration = start + length + 0.095 // silence following the last clip
  return buffer.duration > gaplessDuration + 0.014 ? 1105 / 48000 : 0
}

export class Samples {
  constructor(
    readonly ctx: BaseAudioContext,
    readonly buffer: AudioBuffer,
  ) {}
  play(name: Clip, output: AudioNode, level: number, rate = 1, t = this.ctx.currentTime) {
    const [start, length] = clips[name]
    const source = this.ctx.createBufferSource()
    const gain = this.ctx.createGain()
    gain.gain.value = level
    source.buffer = this.buffer
    source.playbackRate.value = rate
    source.connect(gain).connect(output)
    source.start(t, start + padding(this.buffer), length)
    return source
  }

  // An idle car doesn't keep a collection of silent sources running.
  // Stop after a short fade. Offset identical cars to avoid phasing.
  loop(name: Loop, output: AudioNode, phase = 0) {
    const [start, length] = clips[name]
    const offset = start + padding(this.buffer)
    let active: { source: AudioBufferSourceNode; gain: GainNode } | undefined
    let level = 0,
      rate = 0
    return (gain: number, speed: number, t = this.ctx.currentTime, slew = 0.035) => {
      if (gain < 0.0001) {
        if (!active) return
        active.gain.gain.setTargetAtTime(0, t, 0.016)
        active.source.stop(t + 0.16)
        active = undefined
        return
      }
      if (!active) {
        const source = this.ctx.createBufferSource()
        const amp = this.ctx.createGain()
        source.buffer = this.buffer
        source.loop = true
        source.loopStart = offset
        source.loopEnd = offset + length
        source.playbackRate.value = speed
        amp.gain.value = 0
        source.connect(amp).connect(output)
        source.start(t, offset + length * phase)
        active = { source, gain: amp }
        level = 0
        rate = speed
      }
      if (gain !== level) active.gain.gain.setTargetAtTime(gain, t, slew)
      if (speed !== rate) active.source.playbackRate.setTargetAtTime(speed, t, 0.045)
      level = gain
      rate = speed
    }
  }
}
