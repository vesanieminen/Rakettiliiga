import type { Device } from './input'

const glyph = {
  drive: '<path d="m5 17 7-7 7 7M5 10l7-7 7 7"/>',
  brake: '<path d="M5 5h14M5 11l7 7 7-7"/>',
  roll: '<path d="m3 11 3 3 3-3M6 14a7 7 0 1 1 5 5"/>',
  jump: '<path d="M12 16V3m-6 6 6-6 6 6M5 20h14"/>',
  boost: '<path d="M14 2 4 14h7l-2 8 11-13h-7z" fill="currentColor" stroke-width="1"/>',
  slide:
    '<g transform="rotate(-18 12 8)"><rect x="5" y="3" width="14" height="9" rx="3"/><path d="M8 9h1m6 0h1"/></g><path d="M7 16c-7 3 7 2 0 6m8-7c-7 3 7 2 0 6"/>',
  magnet: '<path d="M4 4h5v9a3 3 0 0 0 6 0V4h5v9a8 8 0 0 1-16 0ZM4 8h5m6 0h5"/>',
  track: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
  lob: '<circle cx="17" cy="6" r="3"/><path d="M3 20h18M5 17l1-4m2-4 2-2"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.5 4.5h-5L8 11zM12 3v5M4 9l4 2m8 0 4-2M7 19l2.5-3.5m5 0L17 19"/>',
}
type Key = keyof typeof glyph
const icon = (id: Key) => '<svg aria-hidden="true" viewBox="0 0 24 24">' + glyph[id] + '</svg>'
function key(id: Key, label: string, title = label) {
  return `<button data-touch="${id}" type="button" aria-label="${title}">${icon(id)}<span>${label}</span></button>`
}

const pad = (practice: boolean, magnet: boolean) => `
  <div id="touch-pad" role="group" aria-label="Touch controls">
    <div data-touch="look" aria-label="Drag to look around"></div>
    <div class="touch-tools">
      ${key('track', 'Cam', 'Toggle ball camera')}
      ${magnet ? key('magnet', 'Magnet', 'Toggle ball magnet') : ''}
      ${practice ? key('lob', 'Lob', 'Lob ball') + key('ball', 'Ball', 'Reset ball') + key('reset', 'Reset', 'Reset car') : ''}
    </div>
    <div data-touch="stick" aria-label="Steer and pitch">
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d="m43 15 7-7 7 7M43 85l7 7 7-7M15 43l-7 7 7 7M85 43l7 7-7 7"/></svg>
      <i></i>
    </div>
    <div class="touch-pedals">
      ${key('slide', 'Slide', 'Powerslide')}
      ${key('jump', 'Jump')}
      ${key('boost', 'Boost')}
      ${key('brake', 'Brake', 'Brake and reverse')}
      ${key('drive', 'Drive')}
    </div>
  </div>`

type Contact = { key: string; x: number; y: number; radius: number }
const dead = (n: number) => (Math.abs(n) < 0.12 ? 0 : n)

// A contact belongs to its original button until the finger comes up.
// Track each ID separately so releasing a jump never cancels steering.
export class TouchPad {
  private contacts = new Map<number, Contact>()
  private pressed = new Set<string>()
  private axes = [0, 0, 0, 0]
  private root?: HTMLElement
  private airborne = false
  private tracking = false
  private jumps = 0

  clear() {
    this.contacts.clear()
    this.pressed.clear()
    this.axes.fill(0)
    this.jumps = 0
    this.root = undefined
  }

  mount(parent: HTMLElement, practice: boolean, magnet: boolean) {
    parent.insertAdjacentHTML('beforeend', pad(practice, magnet))
    const root = (this.root = parent.querySelector<HTMLElement>('#touch-pad')!)
    const knob = root.querySelector<HTMLElement>('[data-touch="stick"] i')!
    const move = (e: PointerEvent) => {
      const touch = this.contacts.get(e.pointerId)
      if (!touch || !touch.radius) return
      const x = e.clientX - touch.x,
        y = e.clientY - touch.y
      const factor = Math.max(touch.radius, Math.hypot(x, y))
      if (touch.key === 'stick') {
        this.axes[0] = dead(x / factor)
        this.axes[1] = dead(y / factor)
        knob.style.transform = `translate(${(x / factor) * 74}%,${(y / factor) * 74}%)`
      } else {
        this.axes[2] = dead(x / factor)
        this.axes[3] = dead(y / factor)
      }
    }
    root.addEventListener('contextmenu', (e) => e.preventDefault())
    root.addEventListener('pointerdown', (e) => {
      const button = (e.target as Element).closest<HTMLElement>('[data-touch]')
      if (!button || e.button !== 0) return
      e.preventDefault()
      const key = button.dataset.touch!
      if (this.held(key)) return
      button.setPointerCapture(e.pointerId)
      button.classList.add('down')
      const box = button.getBoundingClientRect()
      const stick = key === 'stick'
      this.contacts.set(e.pointerId, {
        key,
        x: stick ? box.left + box.width / 2 : e.clientX,
        y: stick ? box.top + box.height / 2 : e.clientY,
        radius: stick ? box.width * 0.36 : key === 'look' ? 64 : 0,
      })
      // Preserve very short taps, even if both events arrive between frames.
      if (key === 'jump') this.jumps++
      else this.pressed.add(key)
      move(e)
    })
    root.addEventListener('pointermove', move)
    const release = (e: PointerEvent) => {
      const contact = this.contacts.get(e.pointerId)
      if (!contact) return
      const key = contact.key
      this.contacts.delete(e.pointerId)
      if (e.type !== 'pointerup') {
        this.pressed.delete(key)
        if (key === 'jump') this.jumps = 0
      }
      root.querySelector(`[data-touch="${key}"]`)?.classList.remove('down')
      if (key === 'stick') {
        this.axes[0] = this.axes[1] = 0
        knob.style.transform = ''
      } else if (key === 'look') this.axes[2] = this.axes[3] = 0
    }
    root.addEventListener('pointerup', release)
    root.addEventListener('pointercancel', release)
    root.addEventListener('lostpointercapture', release)
    this.airborne = this.tracking = false
    root.querySelector('[data-touch="track"]')!.setAttribute('aria-pressed', 'false')
  }

  update(airborne: boolean, tracking: boolean, extraJump: boolean, magnet: boolean) {
    const root = this.root
    if (!root) return
    if (this.airborne !== airborne) {
      this.airborne = airborne
      const brake = root.querySelector<HTMLElement>('[data-touch="brake"]')!
      brake.innerHTML = airborne ? icon('roll') + '<span>Roll</span>' : icon('brake') + '<span>Brake</span>'
      brake.setAttribute('aria-label', airborne ? 'Air roll' : 'Brake and reverse')
    }
    if (this.tracking !== tracking) {
      this.tracking = tracking
      root.querySelector('[data-touch="track"]')!.setAttribute('aria-pressed', String(tracking))
    }
    const button = root.querySelector('[data-touch="magnet"]')
    if (button && button.getAttribute('aria-pressed') !== String(magnet))
      button.setAttribute('aria-pressed', String(magnet))
    root.classList.toggle('extra-jump', extraJump)
  }

  private held(key: string) {
    for (const contact of this.contacts.values()) if (contact.key === key) return true
    return false
  }

  read(grounded: boolean): Device {
    const [steer, pitch, x, y] = this.axes
    const down = (key: string) => this.pressed.has(key) || this.held(key)
    const drive = down('drive'),
      brake = down('brake')
    // Vertical stick doubles as an analogue pedal on the ground, leaving
    // the other thumb free to slide or jump. Explicit pedals always win.
    const pedal = grounded && !drive && !brake ? Math.max(0, (Math.abs(pitch) - 0.24) / 0.76) : 0
    const jump = this.jumps > 0
    if (jump) this.jumps--
    const device = {
      id: 'touch',
      input: {
        steer,
        pitch,
        jump,
        jumpDown: this.held('jump'),
        throttle: drive ? 1 : pitch < 0 ? pedal : 0,
        brake: brake ? 1 : pitch > 0 ? pedal : 0,
        boost: down('boost'),
        slide: down('slide'),
        airRoll: brake,
      },
      x,
      y,
      tracker: this.pressed.has('track'),
      magnet: this.pressed.has('magnet'),
      car: this.pressed.has('reset'),
      lob: this.pressed.has('lob'),
      ball: this.pressed.has('ball'),
      launch: false,
      menu: false,
      exit: false,
      back: false,
      extra: false,
      nav: 0,
      side: 0,
      model: 0,
      effect: 0,
    }
    this.pressed.clear()
    return device
  }
}
