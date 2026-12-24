const key = 'rakettiliiga.camera.v1'
export const standard = {
  fov: 90,
  distance: 270,
  height: 90,
  angle: -5,
  stiffness: 0.5,
  swivel: 6,
  transition: 1,
  shake: false,
  invert: false,
}
type Settings = typeof standard
type Slider = Exclude<keyof Settings, 'shake' | 'invert'>
export const sliders: Record<Slider, [string, number, number, number]> = {
  fov: ['Field of view', 70, 110, 1],
  distance: ['Distance', 180, 400, 5],
  height: ['Height', 40, 200, 5],
  angle: ['Angle', -15, 0, 1],
  stiffness: ['Stiffness', 0, 1, 0.05],
  swivel: ['Swivel speed', 1, 10, 0.25],
  transition: ['Transition speed', 0.5, 2, 0.1],
}
const fields = Object.keys(sliders) as Slider[]
const presets = [
  { name: 'Standard', values: standard },
  { name: 'Wide', values: { ...standard, fov: 110 } },
  { name: 'Close', values: { ...standard, distance: 220, height: 70, angle: -4, stiffness: 0.75 } },
  {
    name: 'Elevated',
    values: { ...standard, fov: 100, distance: 310, height: 150, angle: -9, stiffness: 0.4 },
  },
]
export function readCamera(storage: Pick<Storage, 'getItem'>) {
  const values = { ...standard }
  try {
    const saved = JSON.parse(storage.getItem(key) || '{}')
    for (const field of fields) {
      const [, min, max] = sliders[field]
      if (Number.isFinite(saved[field])) values[field] = Math.min(max, Math.max(min, saved[field]))
    }
    values.shake = saved.shake === true
    values.invert = saved.invert === true
  } catch {}
  return values
}

export const cameraSettings = { ...standard }
try {
  Object.assign(cameraSettings, readCamera(localStorage))
} catch {}
const presetIndex = () =>
  presets.findIndex((p) => fields.every((field) => p.values[field] === cameraSettings[field]))
const display = (field: Slider, value: number) =>
  field === 'fov' || field === 'angle' ? value + '°' : value.toFixed(sliders[field][3] < 1 ? 2 : 0)
const toggle = (field: 'shake' | 'invert', label: string) =>
  `<button data-do="${field}" class="cam-row cam-toggle">${label}<span></span></button>`
export function cameraMenu() {
  return `<section class="camera-setup">
    <div class="cam-panel">
      <header><h2>Camera</h2><small class="save-state"></small></header>
      <div class="cam-scroll">
        <button data-do="preset" class="cam-row cam-preset">Preset<span><i aria-hidden="true">‹</i><b></b><i aria-hidden="true">›</i></span></button>
        ${toggle('shake', 'Camera shake')}
        ${fields
          .map((field) => {
            const [name, min, max, step] = sliders[field]
            return `<label class="cam-row">${name}<input aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}" name="${field}"><output></output></label>`
          })
          .join('')}
        ${toggle('invert', 'Invert swivel')}
      </div>
      <footer><button data-do="resetCamera">Reset defaults</button><button data-do="back">Done</button></footer>
    </div>
  </section>`
}

// Keep the same slider DOM nodes during a drag, including on iOS.
export function syncCamera(ui: HTMLElement, save = false) {
  let available = true
  try {
    if (save) localStorage.setItem(key, JSON.stringify(cameraSettings))
    else localStorage.getItem(key)
  } catch {
    available = false
  }
  ui.querySelector('.save-state')!.textContent = available
    ? save
      ? 'Saved'
      : 'Auto-save on'
    : 'Session only'
  ui.querySelector('.cam-preset b')!.textContent = presets[presetIndex()]?.name ?? 'Custom'
  for (const field of ['shake', 'invert'] as const) {
    const row = ui.querySelector('[data-do="' + field + '"]')!
    row.setAttribute('aria-pressed', String(cameraSettings[field]))
    row.querySelector('span')!.textContent = cameraSettings[field] ? 'On' : 'Off'
  }
  for (const field of fields) {
    const input = ui.querySelector<HTMLInputElement>('input[name="' + field + '"]')!
    input.value = String(cameraSettings[field])
    input.nextElementSibling!.textContent = display(field, cameraSettings[field])
    input.style.setProperty('--fill', (100 * (+input.value - +input.min)) / (+input.max - +input.min) + '%')
  }
}
export function changeCamera(ui: HTMLElement, action: string, direction = 1) {
  if (action === 'preset') {
    const current = presetIndex()

    const next =
      ((current === -1 && direction < 0 ? 0 : current) + direction + presets.length) % presets.length
    for (const field of fields) cameraSettings[field] = presets[next].values[field]
  } else if (action === 'shake' || action === 'invert') cameraSettings[action] = !cameraSettings[action]
  else if (action === 'resetCamera') Object.assign(cameraSettings, standard)
  else return
  syncCamera(ui, true)
}
export function setSlider(ui: HTMLElement, input: HTMLInputElement) {
  const field = input.name as Slider
  if (!fields.includes(field)) return
  cameraSettings[field] = input.valueAsNumber
  syncCamera(ui, true)
}
