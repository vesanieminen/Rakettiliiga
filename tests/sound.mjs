import { transformWithOxc } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Render the same Web Audio graph the game uses. No speakers or audio device needed.
export async function testSound(page) {
  const file = 'src/driveAudio.ts'
  const { code: source } = await transformWithOxc(readFileSync(file, 'utf8'), file)
  const rate = 44100
  const { rms, peak, pcm, comparison, timbres } = await page.evaluate(
    async ({ source, rate }) => {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      const { makeAir, driveVoice } = await import(url)
      URL.revokeObjectURL(url)
      const duration = 7
      const ctx = new OfflineAudioContext(2, duration * rate, rate)
      const voice = driveVoice(ctx, makeAir(ctx), ctx.destination)
      for (let frame = 0; frame < 60 * duration; frame++) {
        const t = frame / 60
        const boost = t >= 2.6 && t < 4.2
        const speed = Math.max(
          0,
          Math.min(28, (t - 0.4) * 28) +
            Math.min(8, Math.max(0, (t - 2.6) * 32)) -
            Math.max(0, t - 4.2) * 21,
        )
        voice(
          {
            speed,
            boost,
            attached: t < 2.8 || t >= 4.6,
            power: t > 0.4 && t < 2.6 ? 1 : 0,
            braking: t >= 4.6 ? 1 : 0,
          },
          0,
          1,
          t,
        )
      }
      const audio = await ctx.startRendering()
      const channel = audio.getChannelData(0)
      const windows = [
        [0, 0.35],
        [1, 2.4],
        [2.65, 4.2],
        [6.6, 7],
      ]
      const rms = windows.map(([a, b]) => {
        const block = channel.slice(Math.round(a * rate), Math.round(b * rate))
        return Math.sqrt(block.reduce((s, n) => s + n * n, 0) / block.length)
      })
      function encode(buffer) {
        const samples = new Int16Array(buffer.length * 2)
        let peak = 0
        for (let c = 0; c < 2; c++) {
          const data = buffer.getChannelData(c)
          for (let i = 0; i < data.length; i++) {
            peak = Math.max(peak, Math.abs(data[i]))
            samples[2 * i + c] = Math.round(data[i] * 32767)
          }
        }
        const bytes = new Uint8Array(samples.buffer)
        let pcm = ''
        for (let i = 0; i < bytes.length; i += 0x6000)
          pcm += btoa(String.fromCharCode(...bytes.subarray(i, i + 0x6000)))
        return { peak, pcm }
      }

      // Reuse a single stationary voice as in the Garage. At zero speed the
      // motor and tyres are silent, so this captures just the three presets.
      const interval = 2.5
      const demo = new OfflineAudioContext(2, 3 * interval * rate, rate)
      let selected = 0
      const gas = driveVoice(demo, makeAir(demo), demo.destination, undefined, () => selected)
      const idle = { speed: 0, power: 0, braking: 0, attached: false, boost: false }
      for (selected = 0; selected < 3; selected++) {
        const t = selected * interval
        gas(idle, 0, 1, t)
        gas({ ...idle, boost: true }, 0, 1, t + 0.12)
        gas(idle, 0, 1, t + 1.84)
        gas(undefined, 0, 1, t + 2.25)
      }
      const result = await demo.startRendering()
      const timbres = [0, 1, 2].map((i) => {
        const start = i * interval
        // Both channels contribute to the pressure and spectral measurements.
        // Differencing adjacent samples weights the higher frequencies, so
        // the bright air stream separates from the bass-heavy pulsed nozzle.
        const measure = (a, b) => {
          let energy = 0,
            edges = 0,
            whistle = 0
          const from = Math.round((start + a) * rate)
          const to = Math.round((start + b) * rate)
          for (let lane = 0; lane < 2; lane++) {
            const data = result.getChannelData(lane)
            let re = 0,
              im = 0
            for (let n = from; n < to; n++) {
              const sample = data[n]
              energy += sample * sample
              edges += (sample - data[n - 1]) ** 2
              const phase = (n * 2 * Math.PI * 355) / rate
              re += sample * Math.cos(phase)
              im += sample * Math.sin(phase)
            }
            whistle += re * re + im * im
          }
          return {
            rms: Math.sqrt(energy / ((to - from) * 2)),
            brightness: edges / energy,
            whistle: Math.sqrt(whistle / (energy * (to - from))),
          }
        }
        return {
          ...measure(0.76, 1.76),
          onset: measure(0.12, 0.18).rms,
          release: measure(1.86, 2.05).rms,
          stopped: measure(2.42, 2.48).rms,
        }
      })
      return { rms, ...encode(audio), comparison: encode(result), timbres }
    },
    { source, rate },
  )
  console.log('Audio levels', { rms, peak })
  assert(rms[0] === 0 && rms[1] > 0.005 && rms[2] > 0.01 && rms[3] < 0.0001 && peak < 0.98)
  writeWave('drive', rate, pcm)
  console.log('PASS Audio • silent idle, EV acceleration, thruster and release')
  const [air, electric, pulse] = timbres
  const amplitudes = timbres.map((sound) => sound.rms)
  console.log('Boost sound levels • Air, Electric, Pulse', amplitudes)
  assert(comparison.peak < 0.17 && Math.min(...amplitudes) > 0.01)
  assert(Math.max(...amplitudes) < Math.min(...amplitudes) * 1.25)
  assert(air.brightness > 1.5 * electric.brightness && electric.brightness > 1.15 * pulse.brightness)
  for (const voice of timbres) {
    assert(voice.whistle < 0.1, 'A steady 355 Hz boost whistle should not return')
    assert(voice.onset > 0.01 && voice.release > 0.002 && voice.release < voice.rms)
    assert(voice.stopped < 0.0001)
  }
  console.log('PASS Audio • distinct air, compressor and pulsed exhaust, pressure onset and release')
  writeWave('boost-sounds', rate, comparison.pcm)
  await testBoostMix(page, source, rate)
  await testSplitScreen(page, source)
  const cues = 'src/stadiumAudio.ts'
  const { code } = await transformWithOxc(readFileSync(cues, 'utf8'), cues)
  const sounds = await page.evaluate(
    async ({ source, rate }) => {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      const { stadiumCue, makeAir } = await import(url)
      URL.revokeObjectURL(url)
      const result = []
      for (const cue of ['goal', 'demolition']) {
        const duration = cue === 'goal' ? 4 : 1.4
        const context = new OfflineAudioContext(2, duration * rate, rate)
        stadiumCue(context, makeAir(context), context.destination, cue, 0.05)
        const buffer = await context.startRendering()
        const data = new Int16Array(buffer.length * 2)
        let peak = 0,
          tail = 0,
          energy = 0
        for (let lane = 0; lane < 2; lane++) {
          const channel = buffer.getChannelData(lane)
          for (let i = 0; i < channel.length; i++) {
            const value = channel[i]
            data[i * 2 + lane] = Math.round(value * 32767)
            peak = Math.max(peak, Math.abs(value))
            if (i > channel.length - 0.15 * rate) tail = Math.max(tail, Math.abs(value))
            if (i > rate * duration * 0.43 && i < rate * duration * 0.71) energy += value ** 2
          }
        }
        const bytes = new Uint8Array(data.buffer)
        let pcm = ''
        for (let i = 0; i < bytes.length; i += 0x6000)
          pcm += btoa(String.fromCharCode(...bytes.subarray(i, i + 0x6000)))
        result.push({ cue, peak, tail, energy, pcm })
      }
      return result
    },
    { source: source + '\n' + code, rate },
  )
  for (const { cue, peak, tail, energy, pcm } of sounds) {
    console.log(cue, { peak, tail, energy })
    assert(peak > 0.1 && peak < 0.99 && tail < 0.0001 && energy > 0.01)
    writeWave(cue, rate, pcm)
  }
  console.log('PASS Audio • goal fanfare, demolition impact, no clipping or stuck sound')
}

// Render the same noise and motor phases in parallel. Subtract a drive-only
// reference to measure the actual boost, including its ignition and decay.
async function testBoostMix(page, source, rate) {
  const { levels, engine, mutedError } = await page.evaluate(
    async ({ source, rate }) => {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      const { boostGains, driveVoice, makeAir } = await import(url)
      URL.revokeObjectURL(url)
      const mixes = [...boostGains, 1, null]
      const ctx = new OfflineAudioContext(mixes.length, rate * 3, rate)
      const noise = makeAir(ctx)
      const tracks = ctx.createChannelMerger(mixes.length)
      tracks.connect(ctx.destination)
      for (const [i, gain] of mixes.entries()) {
        const output = ctx.createChannelSplitter(2)
        output.connect(tracks, 0, i)
        const volume = ctx.createConstantSource()
        volume.offset.value = gain ?? 1
        volume.start()
        const voice = driveVoice(ctx, noise, output, volume)
        const boost = gain !== null
        const garage = { speed: 0, power: 0, braking: 0, attached: false, boost }
        const moving = { speed: 28, power: 1, braking: 0, attached: true, skid: 0.65, boost }
        voice(garage, 0.2, 0.72, 0)
        voice({ ...garage, boost: false }, 0, 1, 0.6)
        voice({ ...moving, boost: false }, 0, 1, 1.1)
        voice(moving, 0, 1, 1.65)
        voice({ ...moving, boost: false }, 0, 1, 2.4)
      }
      const audio = await ctx.startRendering()
      const baseline = audio.getChannelData(mixes.length - 1)
      function rms(channel, start, end, subtract = true) {
        const samples = audio.getChannelData(channel)
        let energy = 0
        for (let n = Math.round(start * rate); n < Math.round(end * rate); n++)
          energy += (samples[n] - (subtract ? baseline[n] : 0)) ** 2
        return Math.sqrt(energy / ((end - start) * rate))
      }
      const windows = [
        [0, 0.08],
        [0.35, 0.59],
        [0.61, 0.82],
        [1.65, 1.73],
        [2, 2.39],
        [2.41, 2.7],
      ]
      const levels = windows.map(([start, end]) => {
        const full = rms(boostGains.length, start, end)
        return boostGains.map((_, i) => rms(i, start, end) / full)
      })
      return { levels, engine: rms(0, 1.9, 2.4, false), mutedError: rms(0, 0, 3) }
    },
    { source, rate },
  )
  assert(engine > 0.01 && mutedError < 0.00001, 'Off must leave the entire driving mix intact')
  for (const row of levels) {
    assert.equal(row.length, 4)
    for (const [i, target] of [0, 0.23, 0.42, 0.7].entries())
      assert(Math.abs(row[i] - target) < 0.0001, `Boost gain ${row[i]} should be ${target}`)
  }
  console.log(
    'PASS Audio • Garage and driving boost gains',
    levels[0].map((gain) => gain.toFixed(2)),
  )
}

// Four simultaneous drivers at High with rapid valve taps and a pause in
// mid-boost. Measure the raw sum before the master compressor at phone rates.
async function testSplitScreen(page, source) {
  const { peak, rms, tail } = await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const { boostGains, makeAir, driveVoice } = await import(url)
    URL.revokeObjectURL(url)
    const rate = 48000
    const ctx = new OfflineAudioContext(2, 3 * rate, rate)
    const air = makeAir(ctx)
    const volume = ctx.createConstantSource()
    volume.offset.value = boostGains[3]
    volume.start()
    for (let seat = 0; seat < 4; seat++) {
      const voice = driveVoice(ctx, air, ctx.destination, volume, () => seat % 3, seat)
      for (let frame = 0; frame < 144; frame++) {
        const t = frame / 60
        const speed = Math.min(36, 60 * t)
        const boost = frame < 60 || frame % 10 < 5
        voice(
          { speed, boost, power: 1, braking: 0, attached: true, skid: +(t > 1.4) },
          seat % 2 ? 0.36 : -0.36,
          0.5,
          t,
        )
      }
      voice(undefined, 0, 1, 2.4)
    }
    const audio = await ctx.startRendering()
    let peak = 0,
      tail = 0,
      energy = 0
    for (let lane = 0; lane < 2; lane++) {
      const samples = audio.getChannelData(lane)
      for (let n = 0; n < samples.length; n++) {
        peak = Math.max(peak, Math.abs(samples[n]))
        if (n > 2.8 * rate) tail = Math.max(tail, Math.abs(samples[n]))
        energy += samples[n] * samples[n]
      }
    }
    return { peak, tail, rms: Math.sqrt(energy / (2 * audio.length)) }
  }, source)
  assert(peak < 0.98 && rms > 0.02 && rms < 0.15 && tail < 0.0001)
  console.log('PASS Audio • four drivers at High, repeated boosts and pause', { peak, rms, tail })
}

function writeWave(name, rate, pcm) {
  const data = Buffer.from(pcm, 'base64')
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(2, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 4, 28)
  header.writeUInt16LE(4, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  writeFileSync('test-results/' + name + '.wav', Buffer.concat([header, data]))
}
