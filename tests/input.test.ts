import assert from 'node:assert/strict'
import test from 'node:test'

test('gamepad and keyboard keep slide, roll, pitch, jump and boost independent', async (t) => {
  const events = new EventTarget()
  const pad = {
    connected: true,
    mapping: 'standard',
    index: 0,
    axes: [0.75, -0.5, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
  }
  for (const [name, value] of Object.entries({ window: events, navigator: { getGamepads: () => [pad] } })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
  const { poll } = await import('../src/input.ts')
  const read = () => poll(1 / 120).map((device) => device.input)
  for (const index of [0, 1, 2, 7]) pad.buttons[index].value = 1
  for (const code of ['Space', 'ShiftLeft', 'KeyX', 'KeyS', 'KeyA']) {
    events.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  }
  const [gamepad, keys] = read()
  for (const input of [gamepad, keys]) {
    assert.ok(input.slide && input.jump && input.boost && input.jumpDown)
    assert.equal(input.airRoll, false)
  }
  assert.deepEqual([gamepad.steer, gamepad.pitch, gamepad.throttle], [0.75, -0.5, 1])
  assert.deepEqual([keys.steer, keys.pitch, keys.brake], [-1, 1, 1])
  pad.buttons[6].value = 0.7
  events.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyQ' }))
  for (const input of read()) {
    assert.ok(input.slide && input.boost && input.airRoll)
    assert.equal(input.jump, false)
    assert.equal(input.jumpDown, true)
  }
  pad.buttons[0].value = 0
  pad.buttons[10].value = 1
  pad.buttons[2].value = 0
  pad.buttons[6].value = 0
  pad.buttons[4].value = 1
  events.dispatchEvent(new Event('blur'))
  const [shoulder, cleared] = read()
  assert.ok(shoulder.cancelFlip && !shoulder.jumpDown && !cleared.jumpDown)
  assert.ok(!shoulder.airRoll && !shoulder.slide)
  assert.ok(!cleared.slide && !cleared.boost && !cleared.airRoll && !cleared.brake)
  // Hard steering must never switch the magnet. Only the button edge toggles it.
  const magnets = () => poll(1 / 120).map((d) => d.magnet)
  pad.axes[0] = 1
  assert.deepEqual(magnets(), [false, false])
  for (const code of ['KeyM', 'Numpad6']) {
    pad.buttons[15].value = 1
    events.dispatchEvent(Object.assign(new Event('keydown'), { code }))
    assert.deepEqual(magnets(), [true, true])
    assert.deepEqual(magnets(), [false, false])
    pad.buttons[15].value = 0
    events.dispatchEvent(Object.assign(new Event('keyup'), { code }))
    assert.deepEqual(magnets(), [false, false])
  }
})
