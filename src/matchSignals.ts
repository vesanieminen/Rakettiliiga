import type { Session } from './session'

export type Signal = 'ready' | 'go' | 'tick' | 'urgent'

// Ignore tiny remainders from the fixed physics step at whole-second boundaries.
export const seconds = (time: number) => Math.max(0, Math.ceil(time - 1e-7))

export function finalSeconds(game: Session) {
  const left = seconds(game.clock)
  return left <= 10 &&
    !game.countdown &&
    !game.overtime &&
    !game.ended &&
    game.mode !== 'practice' &&
    !game.waiting
    ? left
    : 0
}

// Sample only live play. Pausing, replaying or rebuilding the HUD cannot
// advance the sequence or repeat a second already announced before a goal.
export class MatchSignals {
  private ready = 0
  private lastTick = 0

  update(game: Session): Signal | undefined {
    const next = seconds(game.countdown)
    if (game.ended || game.mode === 'practice' || game.waiting) {
      this.ready = 0
      return
    }
    if (next !== this.ready) {
      this.ready = next
      return next ? 'ready' : 'go'
    }
    const left = finalSeconds(game)
    if (left && left !== this.lastTick) {
      this.lastTick = left
      return left <= 3 ? 'urgent' : 'tick'
    }
  }
}
