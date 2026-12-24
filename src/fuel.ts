import type { Driver } from './session'

import { halfWidth, line, radius as bankRadius } from './goal'

// Inset by the pickup radius plus a small margin so the whole pad stays flat.
const full = { amount: 1, radius: 2.4, cooldown: 8 }
const small = { amount: 0.12, radius: 1.5, cooldown: 4 }
const inset = bankRadius + full.radius + 0.1

export function perimeterPads(width: number, length: number) {
  const wing = width / 2 - inset
  const end = length / 2 - inset
  // Keep the original 86 m spacing where possible, with one to four small
  // pickups between the two corners on each side wall.
  const gaps = Math.max(2, Math.min(5, Math.round((2 * end) / 86)))
  return Array.from({ length: gaps + 1 }, (_, i) => {
    const z = ((2 * i - gaps) * end) / gaps
    const pad = i === 0 || i === gaps ? full : small
    return [-wing, wing].map((x) => ({ x, z, ...pad }))
  }).flat()
}

export const PADS = perimeterPads(2 * halfWidth, 2 * line)

export class Fuel {
  times = PADS.map(() => 0)

  reset() {
    this.times.fill(0)
  }

  update(drivers: Driver[], dt: number) {
    let humanPickups = 0
    for (const [i, pad] of PADS.entries()) {
      this.times[i] = this.times[i] <= dt + 1e-8 ? 0 : this.times[i] - dt
      if (this.times[i] > 0) continue

      // Only one car can claim a pad. Resolve close races by distance instead
      // of giving the first player in the viewport list permanent priority.
      let winner: Driver | undefined
      let nearest = pad.radius ** 2
      for (const driver of drivers) {
        const { car, charge } = driver
        if (charge >= 1 || car.respawn || !car.grounded || car.pos.y > 1.5) continue
        const distance = (car.pos.x - pad.x) ** 2 + (car.pos.z - pad.z) ** 2
        if (distance > nearest) continue
        if (distance === nearest && winner && charge >= winner.charge) continue
        nearest = distance
        winner = driver
      }
      if (winner) {
        if (!winner.bot) humanPickups++
        winner.charge = Math.min(1, winner.charge + pad.amount)
        this.times[i] = pad.cooldown
      }
    }
    return humanPickups
  }
}
