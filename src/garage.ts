import { FINISHES } from './vehicle'
const storageKey = 'rakettiliiga.colors.v1'
export const paintIds = [0, 1, 2, 6]
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
  paintIds.forEach((v, i) => {
    if (Number.isInteger(saved[i]) && FINISHES[saved[i]]) paintIds[i] = saved[i]
  })
} catch {
  /* Play with defaults if storage is unavailable. */
}

export class Garage {
  draft = [...paintIds]
  angle = -0.8
  constructor(public seat: number) {}
  get finish() {
    return this.draft[this.seat]
  }
  apply() {
    paintIds.splice(0, 4, ...this.draft)
    try {
      localStorage.setItem(storageKey, JSON.stringify(this.draft))
    } catch {
      /* Retain choices for this visit. */
    }
  }
  markup() {
    return `<section class="home garage">
      <div class="location"><span class="flag"></span>SATAMA &nbsp; / &nbsp; FINLAND</div>
      <div class="paint-panel">
        <h2>Garage</h2>
        <div class="seats">${this.draft.map((f, i) => '<button aria-pressed="' + (i === this.seat) + '" data-do="seat' + i + '"><i style="background:' + FINISHES[f].hex + '"></i>P' + (i + 1) + '</button>').join('')}</div>
        <div class="kicker">Body colour</div>
        <p>${FINISHES[this.finish].name}</p>
        <div class="swatches">${FINISHES.map((f, i) => '<button data-do="paint' + i + '" title="' + f.name + '" aria-label="' + f.name + '" aria-pressed="' + (i === this.finish) + '" style="--finish:' + f.hex + '"></button>').join('')}</div>
        <button class="action selected" data-do="apply">Apply colours</button>
        <button class="discard" data-do="cancel">Cancel</button>
      </div>
      <div class="under">↑ ↓ &nbsp; Player &nbsp; · &nbsp; ← → &nbsp; Colour &nbsp; · &nbsp; Cross / A &nbsp; Apply &nbsp; · &nbsp; Circle / B &nbsp; Cancel</div>
      <div class="badge"><div><strong>Tesla Model Y Performance</strong><small>Right stick or drag to rotate</small></div></div>
    </section>`
  }
}
