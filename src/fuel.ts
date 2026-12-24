import type { Driver } from './session'

import { halfWidth, line, radius as bankRadius } from './goal'

// Inset by the pickup radius plus a small margin so the whole pad stays flat.
const full = { amount: 1, radius: 2.4, cooldown: 8 }
const small = { amount: 0.12, radius: 1.5, cooldown: 4 }
const inset = bankRadius + full.radius + 0.1
const wing = halfWidth - inset
const end = line - inset
// Stagger the routes from each end to midfield. Mirror the same six
// positions into every quadrant so both teams have equal access.
const lanes = [
  [18, 22],
  [44, 22],
  [30, 44],
  [54, 44],
  [16, 68],
  [42, 68],
]
export const PADS = [
  ...[-end, 0, end].flatMap((z) => [-wing, wing].map((x) => ({ x, z, ...full }))),
  ...[-28, 28].map((x) => ({ x, z: 0, ...small })),
  ...lanes.flatMap(([dx, dz]) => [-dx, dx].flatMap((x) => [-dz, dz].map((z) => ({ x, z, ...small })))),
]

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
