import { Group, Vector3, type Scene } from 'three'
import { LightBatch } from './celebration'
import { ballRadius } from './goal'
import { MAGNET_RANGE } from './session'

// A broken double helix flows from the ball to each active magnet. Billboards
// use the same world positions in every viewport, including instant replay.
export class MagnetTrails {
  private root = new Group()
  private light = new LightBatch(this.root)
  constructor(scene: Scene) {
    scene.add(this.root)
  }
  draw(ball: Vector3, car: Vector3, time: number) {
    const axis = car.clone().sub(ball)
    const length = axis.length()
    if (length <= ballRadius + 0.2 || length >= MAGNET_RANGE) return
    axis.normalize()
    const right = new Vector3(0, 1, 0)
    if (Math.abs(axis.y) > 0.96) right.set(1, 0, 0)
    right.cross(axis).normalize()
    const up = axis.clone().cross(right)
    const opacity = Math.min(1, (MAGNET_RANGE - length) / 10)
    const a = new Vector3(),
      b = new Vector3()
    for (let strand = 0; strand < 2; strand++) {
      const colour = strand ? 0x7affde : 0xb5abff
      for (let i = 0; i <= 56; i++) {
        const f = i / 56
        const angle = f * 9 + strand * Math.PI - time * 4
        const radius = ballRadius + 0.14 - (ballRadius - 0.7) * f
        b.copy(ball)
          .addScaledVector(axis, f * length)
          .addScaledVector(right, radius * Math.cos(angle))
          .addScaledVector(up, radius * Math.sin(angle))
        const pulse = (f * 3 - time * 1.9 + 1e4) % 1
        if (i && pulse > 0.24) {
          this.light.line(a.x, a.y, a.z, b.x, b.y, b.z, 0.12, 0.12, colour, opacity * pulse)
          if (pulse > 0.94) this.light.glow(b.x, b.y, b.z, 0.55, colour, opacity)
        }
        a.copy(b)
      }
    }
  }
  upload() {
    this.light.upload()
  }
}
