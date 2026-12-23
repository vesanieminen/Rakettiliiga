import type { Input } from './physics'
export type Device = {
  id: string
  input: Input
  x: number
  y: number
  launch: boolean
  menu: boolean
  back: boolean
  tracker: boolean
  magnet: boolean
  exit: boolean
  car: boolean
  ball: boolean
  lob: boolean
  nav: number
  side: number
  model: number
  effect: number
  extra: boolean
}
const clamp = (v: number) => Math.max(-1, Math.min(v, 1))
const dead = (v: number) => (Math.abs(v) < 0.15 ? 0 : clamp(v))
const keys = new Set<string>()
// Keep taps that begin and end between two rendered frames.
const taps = new Set<string>()
let previous = new Map<string, boolean[]>()
const hold = new Map<string, number>()
const controlKeys = [
  'Space',
  'KeyE',
  'ShiftLeft',
  'ShiftRight',
  'KeyQ',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyR',
  'KeyF',
  'KeyT',
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyX',
  'KeyM',
  'Numpad6',
  'Enter',
  'Escape',
  'Backspace',
]
window.addEventListener('keydown', (e) => {
  if (!controlKeys.includes(e.code) || e.metaKey || e.ctrlKey || e.altKey) return
  e.preventDefault()
  if (!e.repeat) taps.add(e.code)
  keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  taps.clear()
})

export function gamepads() {
  try {
    return Array.from(navigator.getGamepads?.() || []).filter(
      (pad): pad is Gamepad => !!pad && pad.connected && pad.mapping === 'standard',
    )
  } catch {
    // Embedded browsers can disable Gamepad access via Permissions Policy.
    return []
  }
}

export function poll(dt: number) {
  const next = new Map<string, boolean[]>()
  function parse(id: string, v: number[], a: number[]): Device {
    const b = v.map((n) => n > 0.5)
    const old = previous.get(id) || []
    const edge = (i: number) => b[i] && !old[i]
    const axis = a[1] || 0
    b[16] = axis < -0.66
    b[17] = axis > 0.66
    b[21] = a[0] < -0.66
    b[22] = a[0] > 0.66
    next.set(id, b)
    const held = hold.get(id) || 0
    hold.set(id, b[8] ? held + dt : 0)
    return {
      id,
      input: {
        steer: dead(a[0] || 0),
        pitch: dead(axis),
        jump: edge(0),
        slide: b[2],
        // The keyboard brake also pitches up. Q is its independent roll key.
        airRoll: b[4] || (id !== 'keys' && v[6] > 0.2),
        boost: b[1],
        throttle: v[7],
        brake: v[6],
      },
      x: dead(a[2] || 0),
      y: dead(a[3] || 0),
      launch: edge(0),
      model: edge(4) ? -1 : edge(5) ? 1 : 0,
      effect: edge(6) ? -1 : edge(7) ? 1 : 0,
      extra: edge(2),
      menu: edge(9),
      back: edge(1),
      tracker: edge(3),
      magnet: edge(15),
      exit: b[8] && held < 0.8 && held + dt >= 0.8,
      car: edge(13),
      ball: edge(14),
      lob: edge(12),
      side: edge(14) || edge(21) ? -1 : edge(15) || edge(22) ? 1 : 0,
      nav: edge(12) || edge(16) ? -1 : edge(13) || edge(17) ? 1 : 0,
    }
  }
  const devices: Device[] = []
  for (const pad of gamepads()) {
    devices.push(
      parse(
        'pad' + pad.index,
        pad.buttons.map((b) => (b.pressed && b.value === 0 ? 1 : b.value)),
        Array.from(pad.axes),
      ),
    )
  }
  const k = (s: string) => Number(keys.has(s) || taps.has(s))
  const kb = parse(
    'keys',
    [
      k('Space'),
      k('ShiftLeft') || k('ShiftRight'),
      k('KeyX'),
      k('KeyE'),
      k('KeyQ'),
      0,
      k('KeyS'),
      k('KeyW'),
      k('Backspace'),
      k('Escape'),
      0,
      0,
      k('KeyT'),
      k('KeyR'),
      k('KeyF'),
      k('KeyM') || k('Numpad6'),
      0,
      0,
      k('Enter'),
      k('ArrowUp'),
      k('ArrowDown'),
      0,
      0,
      k('ArrowLeft'),
      k('ArrowRight'),
    ],
    [
      k('KeyD') - k('KeyA'),
      k('KeyS') - k('KeyW'),
      k('ArrowRight') - k('ArrowLeft'),
      k('ArrowDown') - k('ArrowUp'),
    ],
  )
  const old = previous.get('keys') || []
  kb.model = k('KeyQ') && !old[4] ? -1 : kb.tracker ? 1 : 0
  kb.effect = k('KeyA') && !old[21] ? -1 : k('KeyD') && !old[22] ? 1 : 0
  kb.launch = !!k('Enter') && !old[18]
  kb.side = k('ArrowRight') && !old[24] ? 1 : k('ArrowLeft') && !old[23] ? -1 : 0
  kb.nav = k('ArrowDown') && !old[20] ? 1 : k('ArrowUp') && !old[19] ? -1 : 0
  devices.push(kb)
  for (const id of hold.keys()) if (!next.has(id)) hold.delete(id)
  taps.clear()
  previous = next
  return devices
}
