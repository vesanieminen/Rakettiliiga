import { ARENAS } from './arena'

const preference = 'rakettiliiga.arena.v1'
const skyline = [
  '<path d="M3 16h18l-3 4H6zm9-13v13M9 5l-5 8h5zm6 1 4 7h-4z"/>',
  '<path d="M2 14c7 0 5-10 12-10s1 12 8 12M4 20c7 0 6-12 10-12m-5 12 5-7 4 7z"/>',
  '<path d="M2 19 10 5l4 7 3-4 5 11zM7 11l3 2 3-2"/>',
  '<path d="M12 21V10m0 7Q2 17 3 6q9 0 9 11zm0-4Q12 3 21 3q0 11-9 10z"/>',
  '<path d="M2 9l2 9 8 3 8-3 2-9-10-4zM2 9l10 4 10-4M7 8v3m5-5v7m5-5v3"/>',
  '<path d="M2 20V9h6v11m0 0V4h7v16m0-12h6v12M5 12v4m7-8v6m6-3v5"/>',
  '<circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="12" ry="3" transform="rotate(-35,12,12)"/>',
  '<path d="M2 8q3-4 6 0t6 0 7 0M2 13q3-4 6 0t6 0 7 0M2 18q3-4 6 0t6 0 7 0"/>',
  '<circle cx="12" cy="11" r="5"/><path d="M2 18h20m-16 3h12M12 2v2m-9 7h2m14 0h2M5 4l2 2m10 0 2-2"/>',
  '<path d="M4 20 17 7M7 17Q-1 6 21 3q0 18-14 14m3-4 1-5m2 2 4 1"/>',
  '<path d="M2 20V4h4l1 9 6-4v4l8-5v12zM9 16v2m5-2v2m4-2v2"/>',
  '<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-1-1-4m15 7-4 1 1 4"/>',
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
        <div class="kicker"><i class="flag"></i> ${this.preview === 6 ? 'Space' : 'Finland'} &nbsp; / &nbsp; ${String(this.preview + 1).padStart(2, '0')} of ${ARENAS.length}</div>
        <h2>${venue.name}</h2><p>${venue.subtitle}</p>
        <div class="venue-options">
        <div class="venue-grid">
          ${ARENAS.map((a, i) => `<button data-do="venue${i}" aria-pressed="${this.preview === i}"><svg viewBox="0 0 24 24">${skyline[i]}</svg>${a.name}</button>`).join('')}
          </div>
          <div class="venue-actions"><button data-do="venuePrev" aria-label="Previous arena">‹</button><button data-do="venueNext" aria-label="Next arena">›</button>
          <button data-do="venueApply"><b>A</b> Select</button></div>
        </div>
      </div>
    </section>`
  }
}
