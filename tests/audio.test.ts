import assert from 'node:assert/strict'
import test from 'node:test'

test('boost sound and volume persist independently and tolerate blocked storage', async (t) => {
  const key = 'rakettiliiga.boost-volume.v1'
  const soundKey = 'rakettiliiga.boost-sound.v1'
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (name: string) => data.get(name) ?? null,
      setItem: (name: string, value: string) => data.set(name, value),
    },
  })
  let load = 0
  const reload = (): Promise<typeof import('../src/audio.ts')> => import(`../src/audio.ts?volume=${load++}`)
  const audio = await reload()
  assert.deepEqual(audio.boostLevels, ['Off', 'Low', 'Medium', 'High'])
  assert.deepEqual(audio.boostSounds, ['Air', 'Electric', 'Pulse'])
  assert.equal(audio.boostLevel(), 1)
  assert.equal(audio.boostSound(), 1)
  for (const index of [0, 1, 2]) {
    audio.setBoostSound(index)
    assert.equal(data.get(soundKey), String(index))
    assert.equal((await reload()).boostSound(), index)
    assert.equal(audio.boostLevel(), 1)
  }
  for (const index of [0, 3, 2, 1]) {
    audio.setBoostLevel(index)
    assert.equal(data.get(key), String(index))
    assert.equal((await reload()).boostLevel(), index)
    assert.equal(audio.boostSound(), 2)
    assert.equal(audio.soundOn(), true)
  }
  for (const bad of [NaN, -1, 4, 1.5]) audio.setBoostLevel(bad)
  for (const bad of [NaN, -1, 3, 1.5]) audio.setBoostSound(bad)
  assert.equal(audio.boostLevel(), 1)
  assert.equal(audio.boostSound(), 2)
  data.set(key, '')
  data.set(soundKey, '3')
  assert.equal((await reload()).boostLevel(), 1)
  assert.equal((await reload()).boostSound(), 1)
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('Storage disabled')
    },
  })
  const privateSession = await reload()
  assert.equal(privateSession.boostLevel(), 1)
  assert.equal(privateSession.boostSound(), 1)
  privateSession.setBoostLevel(0)
  privateSession.setBoostSound(2)
  assert.equal(privateSession.boostLevel(), 0)
  assert.equal(privateSession.boostSound(), 2)
})
