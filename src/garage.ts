import { FINISHES, VEHICLES } from './vehicle'
import { demonstration } from './rocket'
import { EFFECTS } from './celebration'

function settings(key: string, defaults: number[], options: readonly unknown[]) {
  const values = defaults.slice()
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]')
    values.forEach((_, i) => {
      if (Number.isInteger(saved[i]) && options[saved[i]]) values[i] = saved[i]
    })
  } catch {
    // Play with defaults if storage is unavailable.
  }
  return {
    values,
    save(draft: number[]) {
      values.splice(0, 4, ...draft)
      try {
        localStorage.setItem(key, JSON.stringify(values))
      } catch {
        /* Retain choices for this visit. */
      }
    },
  }
}
const paint = settings('rakettiliiga.colors.v1', [0, 1, 2, 6], FINISHES)
const model = settings('rakettiliiga.models.v1', [0, 1, 2, 3], VEHICLES)
const effect = settings('rakettiliiga.effects.v1', [0, 1, 2, 3], EFFECTS)
export const paintIds = paint.values,
  modelIds = model.values,
  effectIds = effect.values

const botModels = [2, 4, 0, 5, 1, 3, 6, 8]
// Spectator audio and every viewport must follow the same car, even when
// a bot gives its seat to a player halfway through a match.
export function modelFor(id: number, bot: boolean, teamMatch: boolean) {
  return bot ? botModels[teamMatch ? id : id - 2] : modelIds[id]
}

function arrow(action: string, label: string, forward = false) {
  return `<button data-do="${action}" aria-label="${label}"><svg viewBox="0 0 24 24"><path d="${forward ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/></svg></button>`
}
export class Garage {
  draft = [...paintIds]
  models = [...modelIds]
  effects = [...effectIds]
  angles = paintIds.map(() => -0.8)
  views: { seat: number; rect: DOMRect }[] = []
  previewAge = Infinity
  jetAge = Infinity
  constructor(
    public seat: number,
    public players: number[] = [],
  ) {}
  get split() {
    return this.players.length > 1
  }
  get seats() {
    return this.split ? this.players : [0, 1, 2, 3]
  }
  nextSeat(step: number) {
    const seats = this.seats
    return seats[(seats.indexOf(this.seat) + step + seats.length) % seats.length]
  }
  // Measure only when the garage changes or the viewport resizes. The CSS
  // grid is also the source of the WebGL scissor bounds and pointer targets.
  layout() {
    this.views = Array.from(document.querySelectorAll<HTMLElement>('.garage-view'), (pane) => ({
      seat: Number(pane.dataset.view),
      rect: pane.getBoundingClientRect(),
    }))
  }
  get inspection() {
    return this.jetAge < 3.2 ? demonstration(this.jetAge) : undefined
  }
  get finish() {
    return this.draft[this.seat]
  }
  get model() {
    return this.models[this.seat]
  }
  get effect() {
    return this.effects[this.seat]
  }
  apply() {
    paint.save(this.draft)
    model.save(this.models)
    effect.save(this.effects)
  }
  change(action: string) {
    this.previewAge = Infinity
    this.jetAge = action === 'jets' ? 0 : Infinity
    if (action.startsWith('seat')) this.seat = Number(action.slice(-1))
    if (action.startsWith('paint')) this.draft[this.seat] = Number(action.slice(-1))
    const sign = action.endsWith('Next') ? 1 : -1
    if (action.startsWith('model'))
      this.models[this.seat] = (this.model + sign + VEHICLES.length) % VEHICLES.length
    if (action.startsWith('effect'))
      this.effects[this.seat] = (this.effect + sign + EFFECTS.length) % EFFECTS.length
    if (action.startsWith('effect') || action === 'preview') this.previewAge = 0
  }
  markup(arena: string) {
    const car = VEHICLES[this.model],
      fx = EFFECTS[this.effect]
    const jets =
      car.file === 'newroadster'
        ? '<button class="demo-jets" data-do="jets"><b>△ / Y</b> Test thrusters</button>'
        : ''
    const previews = this.players
      .map((i) => {
        const selected = i === this.seat
        return `<div class="garage-view" data-view="${i}">
        <button class="view-car" data-do="seat${i}" aria-pressed="${selected}" aria-label="Select player ${i + 1}, ${VEHICLES[this.models[i]].name}">
          <span><b>P${i + 1}</b>${VEHICLES[this.models[i]].name.replace('Tesla ', '')}</span>
        </button>
        ${selected ? jets : ''}
      </div>`
      })
      .join('')
    return `<section class="home garage${this.split ? ' split-garage' : ''}">
      <div class="location"><span class="flag"></span>${arena.toUpperCase()} &nbsp; / &nbsp; FINLAND</div>
      ${this.split ? `<div class="garage-views">${previews}</div>` : jets}
      <div class="paint-panel">
        <h2>Garage</h2>
        <div class="seats">${this.seats.map((i) => '<button aria-pressed="' + (i === this.seat) + '" data-do="seat' + i + '"><i style="background:' + FINISHES[this.draft[i]].hex + '"></i>P' + (i + 1) + '</button>').join('')}</div>
        <div class="kicker">Car &nbsp; ${this.model + 1} / ${VEHICLES.length}<small class="shortcut">L1 · R1 &nbsp; / &nbsp; Q · E</small></div>
        <div class="picker">${arrow('modelPrev', 'Previous car')}<strong class="vehicle-name">${car.name}</strong>${arrow('modelNext', 'Next car', true)}</div>
        <div class="kicker">Body colour <small>${FINISHES[this.finish].name}</small></div>
        <div class="swatches">${FINISHES.map((f, i) => '<button data-do="paint' + i + '" title="' + f.name + '" aria-label="' + f.name + '" aria-pressed="' + (i === this.finish) + '" style="--finish:' + f.hex + '"></button>').join('')}</div>
        <div class="kicker">Goal explosion <small class="shortcut">L2 · R2 &nbsp; / &nbsp; A · D</small></div>
        <div class="picker" style="--burst:${fx.color}">${arrow('effectPrev', 'Previous goal explosion')}<strong class="fx-name">${fx.name}</strong><button class="preview" title="Preview explosion (Square / X)" data-do="preview"><svg viewBox="0 0 24 24"><path d="M7 4L20 12 7 20Z" fill="currentColor"/></svg>Preview</button>${arrow('effectNext', 'Next goal explosion', true)}</div>
        <div class="save"><button class="action selected" data-do="apply">Apply</button><button class="discard" data-do="cancel">Cancel</button></div>
      </div>
      <div class="under">↑ ↓ &nbsp; Player &nbsp; · &nbsp; ← → &nbsp; Colour &nbsp; · &nbsp; Cross / A &nbsp; Apply &nbsp; · &nbsp; Circle / B &nbsp; Cancel</div>
      <div class="badge"><div><strong>${car.subtitle}</strong><small>Right stick or drag to rotate</small></div></div>
    </section>`
  }
}
