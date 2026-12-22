// Original one-shot cues. Scheduling on the audio clock keeps the attacks in
// time even during a four-way split or a change to the replay camera.
export function stadiumCue(
  ctx: BaseAudioContext,
  noise: AudioNode,
  out: AudioNode,
  cue: 'goal' | 'demolition',
  start = ctx.currentTime,
) {
  const bus = ctx.createGain()
  bus.connect(out)
  const filters: BiquadFilterNode[] = []
  function note(
    at: number,
    length: number,
    pitch: number,
    volume: number,
    wave: OscillatorType,
    pan = 0,
    end = pitch,
    sustain = 0.18,
  ) {
    const t = start + at
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    osc.type = wave
    osc.frequency.setValueAtTime(pitch, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + length * 0.46)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.009)
    gain.gain.linearRampToValueAtTime(volume * 0.7, t + length * sustain)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(stereo).connect(bus)
    osc.start(t)
    osc.stop(t + length)
    return osc
  }
  function hiss(at: number, duration: number, from: number, to: number, volume: number, attack = 0.004) {
    const t = start + at
    const filter = ctx.createBiquadFilter(),
      env = ctx.createGain()
    filter.type = 'bandpass'
    filter.Q.value = 0.88
    filter.frequency.setValueAtTime(from, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + duration * 0.68)
    env.gain.value = 0
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(volume, t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    env.gain.linearRampToValueAtTime(0, t + duration + 0.001)
    noise.connect(filter).connect(env).connect(bus)
    filters.push(filter)
  }
  const done = (last: OscillatorNode) => {
    last.onended = () => {
      for (const filter of filters) noise.disconnect(filter)
      bus.disconnect()
    }
  }
  if (cue === 'demolition') {
    bus.gain.value = 0.79
    // A metal snap immediately followed by a low thump and scattered debris.
    hiss(0, 0.38, 6800, 380, 0.44)
    hiss(0.028, 0.89, 680, 145, 0.68, 0.035)
    note(0, 0.33, 325, 0.16, 'triangle', 0, 38)
    for (let i = 0; i < 7; i++) {
      const t = 0.05 + i ** 1.3 * 0.042
      hiss(t, 0.11, 4800, 1800, 0.18)
      note(t, 0.16, 870 + 160 * (i % 3), 0.026, 'sine', i % 2 ? 0.55 : -0.55, 460 + i * 36)
    }
    done(note(0.013, 1, 115, 0.43, 'sine', 0, 29))
    return
  }
  // D major. A pickup over the impact, syncopated brass-like chords, a
  // stereo answer and a held tonic over a short stadium drum fill.
  const beat = 60 / 148
  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
  const when = (offset: number) => 0.12 + beat * offset
  hiss(0.02, 2.95, 550, 1850, 0.16, 0.32)
  for (const offset of [0, 1.5, 2, 3.5, 4, 5, 5.5, 6]) {
    const t = when(offset)
    note(t, 0.27, 149, 0.215, 'sine', 0, 46, 0.12)
    hiss(t, 0.1, 3400, 490, 0.11)
  }
  for (const offset of [1, 3, 4.75, 5, 5.5]) {
    hiss(when(offset), 0.23, 3400, 1250, 0.245)
    hiss(when(offset) + 0.024, 0.16, 1900, 3900, 0.14)
  }
  for (const [offset, root, third, fifth] of [
    [0, 50, 54, 57],
    [1.5, 47, 50, 54],
    [3, 43, 47, 50],
    [4, 45, 49, 52],
    [6, 50, 54, 57],
  ]) {
    const t = when(offset),
      tail = offset === 6 ? 0.84 : 0.53
    note(t, tail, hz(root - 12), 0.18, 'triangle', 0, hz(root - 12), 0.48)
    for (const [i, pitch] of [root, third, fifth].entries()) {
      const f = hz(pitch + 12)
      note(t, tail, f * 0.985, 0.032, 'sawtooth', i * 0.5 - 0.5, f, 0.29)
      note(t + 0.01, tail, f * 1.003, 0.042, 'triangle', 0.5 - i * 0.5, f, 0.36)
    }
  }
  for (const [offset, key, length] of [
    [0, 74, 0.5],
    [0.5, 78, 0.5],
    [1, 81, 0.4],
    [1.5, 83, 1],
    [2.5, 81, 0.5],
    [3, 79, 0.75],
    [4, 76, 0.45],
    [4.5, 78, 0.5],
    [5, 81, 0.75],
    [6, 86, 1.5],
  ]) {
    const t = when(offset),
      f = hz(key)
    note(t, length * beat + 0.15, f, 0.096, 'triangle', -0.14, f, 0.42)
    note(t + beat * 0.75, 0.36, f, 0.033, 'sine', 0.53)
  }
  hiss(when(6), 0.81, 9600, 4200, 0.13)
  done(note(when(6), 1.09, hz(74), 0.079, 'sine', 0.14, hz(74), 0.36))
  return () => bus.gain.setTargetAtTime(0, ctx.currentTime, 0.035)
}
