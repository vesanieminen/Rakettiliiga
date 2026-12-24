import { FINISHES, VEHICLES } from './vehicle'
import { demonstration } from './rocket'
import { EFFECTS } from './celebration'
import { PAINT } from './session'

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
    save(draft: number[], seats: number[]) {
      for (const seat of seats) values[seat] = draft[seat]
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
export function deviceName(id: string) {
  if (id === 'keys') return 'Keyboard'
  if (id === 'touch') return 'Touch'
  return 'Gamepad ' + (Number(id.slice(3)) + 1)
}

type Player = { seat: number; device: string }

export class Garage {
  draft = [...paintIds]
  models = [...modelIds]
  effects = [...effectIds]
  angles = paintIds.map(() => -0.8)
  views: { seat: number; rect: DOMRect }[] = []
  previewAge = paintIds.map(() => Infinity)
  jetAge = paintIds.map(() => Infinity)
  done = new Map<number, string>()
  // With one controller the main menu can also prepare the other slots.
  seat = 0
  constructor(public players: Player[] = []) {
    this.seat = players[0]?.seat ?? 0
  }
  get split() {
    return this.players.length > 1
  }
  static lobby(owner: string, pads: string[]) {
    const devices = [...new Set([owner, ...pads])].slice(0, 4)
    return new Garage(devices.length > 1 ? devices.map((device, seat) => ({ device, seat })) : [])
  }
  get seats() {
    return this.players.length ? this.players.map((p) => p.seat) : [0, 1, 2, 3]
  }
  get finished() {
    return this.players.length > 0 && this.players.every((p) => this.done.has(p.seat))
  }
  remove(id: string) {
    const seat = this.seatFor(id)
    if (seat !== undefined) this.jetAge[seat] = this.previewAge[seat] = Infinity
    this.players = this.players.filter((p) => p.device !== id)
    this.seat = this.players[0]?.seat ?? 0
  }
  seatFor(id: string) {
    if (!this.players.length) return this.seat
    return this.players.find((p) => p.device === id)?.seat
  }
  // Measure only when the garage changes or the viewport resizes. The CSS
  // grid is also the source of the WebGL scissor bounds and pointer targets.
  layout() {
    this.views = Array.from(document.querySelectorAll<HTMLElement>('.garage-view'), (pane) => ({
      seat: Number(pane.dataset.view),
      rect: pane.getBoundingClientRect(),
    }))
  }
  inspection(seat: number) {
    return this.jetAge[seat] < 3.2 ? demonstration(this.jetAge[seat]) : undefined
  }
  advance(dt: number) {
    let jets = Infinity
    for (const seat of this.seats) {
      this.previewAge[seat] += dt
      this.jetAge[seat] += dt
      jets = Math.min(jets, this.jetAge[seat])
    }
    return jets < 3.2 ? demonstration(jets).jets : undefined
  }
  finish(seat: number, save: boolean) {
    this.previewAge[seat] = this.jetAge[seat] = Infinity
    if (save) {
      const seats = this.players.length ? [seat] : this.seats
      paint.save(this.draft, seats)
      model.save(this.models, seats)
      effect.save(this.effects, seats)
    } else {
      this.draft[seat] = paintIds[seat]
      this.models[seat] = modelIds[seat]
      this.effects[seat] = effectIds[seat]
    }
    this.done.set(seat, save ? 'Saved' : 'Unchanged')
  }
  change(action: string, seat: number) {
    this.previewAge[seat] = Infinity
    this.jetAge[seat] = action === 'jets' ? 0 : Infinity
    if (action === 'edit') this.done.delete(seat)
    if (action.startsWith('seat') && !this.players.length) this.seat = Number(action.slice(-1))
    if (action.startsWith('paint')) this.draft[seat] = Number(action.slice(-1))
    const sign = action.endsWith('Next') ? 1 : -1
    if (action.startsWith('model'))
      this.models[seat] = (this.models[seat] + sign + VEHICLES.length) % VEHICLES.length
    if (action.startsWith('effect'))
      this.effects[seat] = (this.effects[seat] + sign + EFFECTS.length) % EFFECTS.length
    if (action.startsWith('effect') || action === 'preview') this.previewAge[seat] = 0
  }
  private jets(seat: number) {
    return VEHICLES[this.models[seat]].file === 'newroadster'
      ? '<button class="demo-jets" data-do="jets"><b>△ / Y</b> Test thrusters</button>'
      : ''
  }
  private controls(seat: number, keys = false) {
    const model = this.models[seat],
      finish = this.draft[seat],
      fx = EFFECTS[this.effects[seat]]
    const name = VEHICLES[model].name
    const shade = FINISHES[finish].name
    const hint = (pad: string, keyboard: string) =>
      this.split ? (keys ? keyboard : pad) : pad + ' &nbsp; / &nbsp; ' + keyboard
    return `<div class="kicker">Car &nbsp; ${model + 1} / ${VEHICLES.length}<small class="shortcut">${hint('L1 · R1', 'Q · E')}</small></div>
        <div class="picker">${arrow('modelPrev', 'Previous car')}<strong class="vehicle-name">${this.split ? name.replace('Tesla ', '') : name}</strong>${arrow('modelNext', 'Next car', true)}</div>
        <div class="kicker">${this.split ? 'Colour' : 'Body colour'} <small>${this.split ? shade.replace(' Multi-Coat', '') : shade}</small></div>
        <div class="swatches">${FINISHES.map((f, i) => '<button data-do="paint' + i + '" title="' + f.name + '" aria-label="' + f.name + '" aria-pressed="' + (i === finish) + '" style="--finish:' + f.hex + '"></button>').join('')}</div>
        <div class="kicker">Goal explosion <small class="shortcut">${hint('L2 · R2', 'A · D')}</small></div>
        <div class="picker" style="--burst:${fx.color}">${arrow('effectPrev', 'Previous goal explosion')}<strong class="fx-name">${fx.name}</strong><button class="preview" aria-label="Preview goal explosion" title="Preview explosion (Square / X)" data-do="preview"><svg viewBox="0 0 24 24"><path d="M7 4L20 12 7 20Z" fill="currentColor"/></svg><span>Preview</span></button>${arrow('effectNext', 'Next goal explosion', true)}</div>
        <div class="save"><button class="action selected" data-do="apply">${this.split ? '<small>' + hint('✕ / A', 'Enter') + '</small>' : ''}Apply</button><button class="discard" data-do="cancel">${this.split ? '<small>' + hint('○ / B', 'Esc') + '</small>' : ''}Cancel</button></div>`
  }
  private panel({ seat, device }: Player) {
    const keys = device === 'keys'
    const status = this.done.get(seat)
    return `<header><b>P${seat + 1}</b><h2>Garage</h2><small>${deviceName(device)}</small></header>
      ${status ? `<div class="waiting"><strong>✓ ${status}</strong><span>Waiting for other players</span><button data-do="edit">Edit again</button></div>` : this.controls(seat, keys)}`
  }
  // Update just this panel. Another driver may be dragging a car, or holding
  // down a button in a different pane, while this one changes.
  refresh(seat: number) {
    const player = this.players.find((p) => p.seat === seat)!
    const bay = document.querySelector<HTMLElement>(`[data-bay="${seat}"]`)!
    bay.querySelector('.paint-panel')!.innerHTML = this.panel(player)
    bay.querySelector('.jet-control')!.innerHTML = this.done.has(seat) ? '' : this.jets(seat)
  }
  markup(arena: string) {
    if (this.split)
      return `<section class="split-garage" aria-label="Player garages">
        ${this.players
          .map((player) => {
            const i = player.seat
            return `<section class="garage-bay" data-bay="${i}" aria-label="Player ${i + 1} garage" style="--accent:${PAINT[i]}">
            <div class="garage-content">
            <div class="paint-panel">${this.panel(player)}</div>
            <div class="garage-view" data-view="${i}">
              <div class="view-car" aria-label="Rotate player ${i + 1} car"></div>
              <div class="jet-control">${this.done.has(i) ? '' : this.jets(i)}</div>
            </div>
            </div>
          </section>`
          })
          .join('')}
      </section>`
    const car = VEHICLES[this.models[this.seat]]
    return `<section class="home garage">
      <div class="location"><span class="flag"></span>${arena.toUpperCase()} &nbsp; / &nbsp; FINLAND</div>
      ${this.jets(this.seat)}
      <div class="paint-panel">
        <h2>${this.players.length ? 'P' + (this.seat + 1) + ' ' : ''}Garage</h2>
        ${this.players.length ? '' : `<div class="seats">${this.seats.map((i) => '<button aria-pressed="' + (i === this.seat) + '" data-do="seat' + i + '"><i style="background:' + FINISHES[this.draft[i]].hex + '"></i>P' + (i + 1) + '</button>').join('')}</div>`}
        ${this.controls(this.seat)}
      </div>
      <div class="under">${this.players.length ? '' : '↑ ↓ &nbsp; Player &nbsp; · &nbsp; '}← → &nbsp; Colour &nbsp; · &nbsp; Cross / A &nbsp; Apply &nbsp; · &nbsp; Circle / B &nbsp; Cancel</div>
      <div class="badge"><div><strong>${car.subtitle}</strong><small>Right stick or drag to rotate</small></div></div>
    </section>`
  }
}
