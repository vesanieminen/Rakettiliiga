import * as T from 'three'
import { LightBatch } from './celebration'
import { RESPAWN_TIME } from './physics'
import { MAX_CARS } from './session'

const burn = new T.Color(0xff4a0f),
  ash = new T.Color(0x364554)
const tau = Math.PI * 2
const { sin, cos, exp } = Math
const fade = (t: number, a: number, b: number) => 1 - T.MathUtils.smoothstep(t, a, b)

// Each burst is a function of its age so all views and the replay agree.
// One set of geometry is shared across up to eight simultaneous impacts.
export class Impacts {
  private root = new T.Group()
  private light = new LightBatch(this.root)
  private shrapnel = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.35 }),
    MAX_CARS * 42,
  )
  private fire = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial(),
    MAX_CARS * 16,
  )
  private shard = new T.Object3D()
  private color = new T.Color()
  constructor(scene: T.Scene) {
    this.shrapnel.frustumCulled = false
    this.shrapnel.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.fire.frustumCulled = false
    this.fire.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(this.shrapnel, this.fire)
    scene.add(this.root)
  }
  begin() {
    this.root.visible = false
    this.shrapnel.count = this.fire.count = 0
  }
  burst(pos: T.Vector3, remaining: number, team?: number) {
    const t = RESPAWN_TIME - remaining
    if (t > 1.45) return
    this.root.visible = true
    const { x, y, z } = pos
    const wave = 1 - exp(-5 * t)
    const core = fade(t, 0.04, 0.42)
    this.light.glow(x, y, z, 10, 0xff430f, core * 1.65)
    this.light.glow(x, y + t, z, 5, 0xffee8e, core * 2.15)
    // A rolling fireball cools to smoke before the final sparks fall.
    // Use fixed angles so a mutual knockout looks identical in the replay.
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4
      const age = t * (1 + (i % 5) * 0.14)
      const reach = 2.25 * wave * (0.7 + sin(9 * a) * 0.3)
      const size = (0.24 + 1.16 * wave) * (1 + 0.18 * cos(5 * a)) * fade(age, 0.24, 1.24)
      if (size < 0.02) continue
      this.shard.position.set(x + reach * cos(a), y + age * (2.5 + sin(a * 17)), z + reach * sin(a))
      this.shard.scale.setScalar(size)
      this.shard.rotation.set(a, age * 5, age * 3)
      this.shard.updateMatrix()
      this.fire.setMatrixAt(this.fire.count, this.shard.matrix)
      const heat = this.color.setHex(0xfff49e).lerp(burn, T.MathUtils.smoothstep(age, 0.04, 0.34))
      heat.lerp(ash, T.MathUtils.smoothstep(age, 0.24, 0.55))
      this.fire.setColorAt(this.fire.count++, heat)
    }
    const accent = team === 1 ? 0xff6548 : team === 0 ? 0x5dffc0 : 0x92edff
    const radius = 6.5 * wave
    for (let i = 0; i < 80; i++) {
      const a = (i * tau) / 80,
        b = ((i + 1) * tau) / 80
      const h = y - 0.48 + 0.12 * sin(a * 3 + t * 9)
      this.light.line(
        x + radius * cos(a),
        h,
        z + radius * sin(a),
        x + radius * cos(b),
        h,
        z + radius * sin(b),
        0.45,
        0.45,
        accent,
        1.2 * fade(t, 0.05, 0.47),
      )
    }
    for (let i = 0; i < 132; i++) {
      const a = i * 2.39996
      const life = 0.55 + 0.45 * cos(37 * i)
      const reach = 2.4 + 5.2 * life
      const r = reach * (1 - exp(-3.2 * t))
      const trail = reach * (1 - exp(-3.2 * Math.max(0, t - 0.098)))
      const lift = 5.8 + 5.4 * cos(i * 1.82)
      const at = (u: number) => Math.max(0.06, y + u * (lift - 9 * u))
      const px = x + r * cos(a),
        py = at(t),
        pz = z + r * sin(a)
      const intensity = fade(t, 0.09, 0.4 + life * 0.65)
      const tint = i % 5 ? (i % 3 ? 0xff7617 : 0xffc257) : accent
      this.light.line(
        x + trail * cos(a),
        at(Math.max(0, t - 0.098)),
        z + trail * sin(a),
        px,
        py,
        pz,
        0.025,
        0.19,
        tint,
        intensity,
      )
      this.light.glow(px, py, pz, 0.53, tint, intensity)
      if (i >= 42) continue
      this.light.glow(
        x + 0.44 * r * cos(a),
        y + wave * 2.2 * life,
        z + 0.44 * r * sin(a),
        2.4 + life,
        tint,
        0.21 * fade(t, 0.04, 0.51),
      )
      const size = (0.13 + 0.25 * life) * fade(t, 0.28 + life * 0.3, 0.95 + life * 0.5)
      const part = this.shard
      part.position.set(px, Math.max(0.08, py), pz)
      part.scale.set(size, size * 0.18, size * 0.63)
      part.rotation.set(a + 11 * t, 3 * a + 8 * t, 0.2 * i + t * 12)
      part.updateMatrix()
      const index = this.shrapnel.count++
      this.shrapnel.setMatrixAt(index, part.matrix)
      this.shrapnel.setColorAt(index, this.color.setHex(i % 4 ? 0x283444 : 0xff6630))
    }
  }
  end() {
    if (!this.root.visible) return
    this.fire.instanceMatrix.needsUpdate = true
    if (this.fire.instanceColor) this.fire.instanceColor.needsUpdate = true
    this.shrapnel.instanceMatrix.needsUpdate = true
    if (this.shrapnel.instanceColor) this.shrapnel.instanceColor.needsUpdate = true
    this.light.upload()
  }
}
