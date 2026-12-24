// Count completed frame intervals, including slow frames. The physics clock
// and the resolution controller both limit or smooth their time samples.
export class FrameRate {
  private start?: number
  private count = 0

  reset() {
    this.start = undefined
    this.count = 0
  }

  sample(now: number) {
    if (this.start === undefined) {
      this.start = now
      return
    }
    this.count++
    const elapsed = now - this.start
    if (elapsed < 500) return
    const fps = Math.round((1000 * this.count) / elapsed)
    this.count = 0
    this.start = now
    return fps
  }
}
