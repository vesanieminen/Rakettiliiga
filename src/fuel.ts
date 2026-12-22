import type { Driver } from './session'

// The planar floor meets the banks at ±32.5 and ±56.5. Leave 2.5 m
// for the 2.4 m pickup radius so the whole corner pad is driveable.
export const PADS = [
  { x: -30, z: -54 },
  { x: 30, z: -54 },
  { x: -30, z: 0 },
  { x: 30, z: 0 },
  { x: -30, z: 54 },
  { x: 30, z: 54 },
] as const

const radius = 2.4
export const PAD_COOLDOWN = 8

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
      let nearest = radius ** 2
      for (const driver of drivers) {
        const { car, charge } = driver
        if (charge >= 1 || !car.grounded || car.pos.y > 1.5) continue
        const distance = (car.pos.x - pad.x) ** 2 + (car.pos.z - pad.z) ** 2
        if (distance > nearest) continue
        if (distance === nearest && winner && charge >= winner.charge) continue
        nearest = distance
        winner = driver
      }
      if (winner) {
        if (!winner.bot) humanPickups++
        winner.charge = 1
        this.times[i] = PAD_COOLDOWN
      }
    }
    return humanPickups
  }
}
