import { ARENAS } from './arena'

const preference = 'rakettiliiga.arena.v1'
const skyline = [
  '<path d="M3 16h18l-3 4H6zm9-13v13M9 5l-5 8h5zm6 1 4 7h-4z"/>',
  '<path d="M2 14c7 0 5-10 12-10s1 12 8 12M4 20c7 0 6-12 10-12m-5 12 5-7 4 7z"/>',
  '<path d="M2 19 10 5l4 7 3-4 5 11zM7 11l3 2 3-2"/>',
  '<path d="M12 21V10m0 7Q2 17 3 6q9 0 9 11zm0-4Q12 3 21 3q0 11-9 10z"/>',
]

export class Venues {
  active = 0
  preview = 0
  constructor() {
    try {
      const index = Number(localStorage.getItem(preference))
      if (Number.isInteger(index) && ARENAS[index]) this.active = index
    } catch {
      /* No storage is required for offline play. */
    }
  }
  get name() {
    return ARENAS[this.active].name
  }
  move(direction: number) {
    this.preview = (this.preview + direction + ARENAS.length) % ARENAS.length
  }
  apply() {
    this.active = this.preview
    try {
      localStorage.setItem(preference, String(this.active))
    } catch {
      /* Keep it for this visit. */
    }
  }
  markup() {
    const venue = ARENAS[this.preview]
    return `<section class="venues">
      <header><button data-do="venueBack" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>Choose arena</header>
      <div class="venue-bottom">
        <div class="kicker"><i class="flag"></i> Finland &nbsp; / &nbsp; 0${this.preview + 1}</div>
        <h2>${venue.name}</h2><p>${venue.subtitle}</p>
        <div class="venue-options">
          ${ARENAS.map((a, i) => `<button data-do="venue${i}" aria-pressed="${this.preview === i}"><svg viewBox="0 0 24 24">${skyline[i]}</svg>${a.name}</button>`).join('')}
          <button data-do="venueApply"><b>A</b> Select</button>
        </div>
      </div>
    </section>`
  }
}
