import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildArena } from './arena'
import { createVehicle, loadVehicle } from './vehicle'
import { paintIds, type Garage } from './garage'
import { surface } from './physics'
import type { Driver, Session } from './session'
import { splitRects, type Rect } from './positions'
const V = T.Vector3,
  UP = new V(0, 1, 0),
  FORWARD = new V(0, 0, -1),
  SIDE = new V(1, 0, 0)
const clamp = T.MathUtils.clamp
const TAU = Math.PI * 2
function fabric() {
  const cnv = document.createElement('canvas')
  cnv.width = 1536
  cnv.height = 768
  const g = cnv.getContext('2d')!
  const w = cnv.width,
    h = cnv.height
  g.fillStyle = '#fffae7'
  g.fillRect(0, 0, w, h)
  function band(width: number, offset: number, color: string) {
    g.beginPath()
    for (let i = 0; i <= w; i++) g.lineTo(i, h / 2 + offset + Math.sin((TAU * 2 * i) / w) * 134)
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke()
  }
  for (const s of [-1, 1]) {
    band(3, s * 135, '#c9bda9')
    band(1, s * 130, 'white')
  }
  band(89, 0, '#1c203c')
  band(67, 0, '#393865')
  band(7, -37, '#d7f440')
  band(3, 36, '#9b93df')
  for (let i = 0; i < w; i += 6)
    for (let j = 0; j < h; j += 5) {
      g.fillStyle = 'rgba(20,25,30,0.18)'
      g.fillRect(i + (j % 2) * 3, j, 2, 2)
    }
  const map = new T.CanvasTexture(cnv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function shadow(w: number, l: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!,
    grad = ctx.createRadialGradient(64, 64, 5, 64, 64, 64)
  grad.addColorStop(0, 'rgba(2,7,19,.98)')
  grad.addColorStop(0.52, 'rgba(2,7,19,.63)')
  grad.addColorStop(1, 'rgba(2,7,19,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const m = new T.Mesh(
    new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }),
  )
  return m
}

class Chase {
  camera = new T.PerspectiveCamera(60, 1, 0.08, 700)
  private orientation = new T.Quaternion()
  private look = new T.Quaternion()
  private ready = false
  private wasAttached = false
  private airtime = 0
  private yaw = 0
  private pitch = 0
  private targetBlend = 0
  adjust(player: Driver, world: Session, r: Rect, dt: number) {
    const c = player.car,
      cam = this.camera
    const basis = c.q.clone()
    if (!this.ready) this.orientation.copy(basis)
    this.airtime = c.grounded ? 0 : this.airtime + dt
    if (c.grounded) {
      // Follow steering without the old yaw delay on a flat driving surface.
      // Keep the horizon smooth through curved banks and aerial recoveries.
      const normal = UP.clone().applyQuaternion(basis)
      const aligned = normal.dot(UP.clone().applyQuaternion(this.orientation)) > 0.99999
      if (this.wasAttached && aligned && this.orientation.angleTo(basis) < 0.65)
        this.orientation.copy(basis)
      else this.orientation.slerp(basis, 1 - Math.exp(-dt * 23))
    } else if (c.flipTime <= 0) {
      // Keep the launch frame briefly. Then level the horizon during a long
      // fall so the camera never has to flip by 180 degrees at touchdown.
      if (this.airtime > 0.16) {
        const ahead = FORWARD.clone().applyQuaternion(this.orientation)
        if (Math.abs(ahead.y) > 0.995) ahead.copy(UP).applyQuaternion(this.orientation).multiplyScalar(-1)
        const heading = Math.atan2(-ahead.x, -ahead.z)
        const level = new T.Quaternion().setFromAxisAngle(UP, heading)
        this.orientation.rotateTowards(level, 3.2 * dt)
      }
      const up = UP.clone().applyQuaternion(this.orientation)
      const aim = FORWARD.clone().applyQuaternion(basis)
      const projected = aim.clone().projectOnPlane(up)
      if (projected.lengthSq() > 0.08) {
        const ahead = FORWARD.clone().applyQuaternion(this.orientation)
        const angle = Math.atan2(ahead.clone().cross(projected).dot(up), ahead.dot(projected))
        this.orientation.multiply(new T.Quaternion().setFromAxisAngle(UP, angle * (1 - Math.exp(-dt * 6))))
      }
    }
    const up = UP.clone().applyQuaternion(this.orientation)
    const forward = FORWARD.clone().applyQuaternion(this.orientation)
    const orbit = player.orbitX !== 0 || player.orbitY !== 0
    if (orbit) {
      this.yaw = T.MathUtils.euclideanModulo(this.yaw - player.orbitX * dt * 4.2 + Math.PI, TAU) - Math.PI
      this.pitch = clamp(this.pitch + player.orbitY * dt * 2, -0.68, 1.08)
    } else {
      this.yaw *= Math.exp(-dt * 8)
      this.pitch *= Math.exp(-dt * 8)
    }
    const aim = world.ball.pos.clone().sub(c.pos)
    const ballDistance = aim.length()
    this.targetBlend = T.MathUtils.damp(this.targetBlend, player.tracking && !orbit ? 1 : 0, 7, dt)
    const horizontal = aim.clone().projectOnPlane(up)
    if (horizontal.lengthSq() > 0.7) {
      const theta = Math.atan2(forward.clone().cross(horizontal).dot(up), forward.dot(horizontal))
      this.look.slerp(new T.Quaternion().setFromAxisAngle(UP, theta), 1 - Math.exp(-dt * 10))
    }
    forward
      .applyQuaternion(new T.Quaternion().slerp(this.look, this.targetBlend))
      .applyAxisAngle(up, this.yaw)
    const distance = 9.6 + (1.4 * c.vel.length()) / 36
    const elevation = 0.32 + this.pitch
    cam.position
      .copy(c.pos)
      .addScaledVector(forward, -Math.cos(elevation) * distance)
      .addScaledVector(up, Math.sin(elevation) * distance)
    const clip = surface(cam.position)
    if (clip.distance < 0.65) cam.position.addScaledVector(clip.normal, 0.65 - clip.distance)
    const target = c.pos.clone().addScaledVector(forward, 4.8).addScaledVector(up, 1.06)
    if (ballDistance > 0.01)
      target.lerp(c.pos.clone().addScaledVector(aim, Math.min(0.5, 6 / ballDistance)), this.targetBlend)
    cam.up.copy(up)
    cam.lookAt(target)
    cam.aspect = r.w / r.h
    cam.fov =
      clamp((2 * Math.atan(Math.tan(0.78) / cam.aspect) * 180) / Math.PI, 46, 87) +
      (3 * c.vel.length()) / 36
    cam.updateProjectionMatrix()
    this.wasAttached = c.grounded
    this.ready = true
    return cam
  }
}

export class World {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private hero = new T.PerspectiveCamera(40, 1, 0.08, 700)
  private ball = new T.Mesh(
    new T.SphereGeometry(1.8, 56, 36),
    new T.MeshStandardMaterial({ map: fabric(), roughness: 0.65 }),
  )
  private ballShadow = shadow(5.4, 5.4)
  private ring = new T.Mesh(
    new T.RingGeometry(1.9, 1.97, 80).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xfffce2, transparent: true, opacity: 0.88, depthWrite: false }),
  )
  private models: ReturnType<typeof createVehicle>[] = []
  private shadows: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private cameras = new WeakMap<Driver['car'], Chase>()
  private width = 0
  private height = 0
  private scale = 0
  private elapsed = 0
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.autoClear = false
  }
  async load() {
    const prepare = loadVehicle()
    buildArena(this.scene)
    const pmrem = new T.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.scene.environment = pmrem.fromScene(room, 0.04).texture
    this.scene.environmentIntensity = 0.5
    room.dispose()
    pmrem.dispose()
    await prepare
    this.scene.add(this.ball, this.ballShadow, this.ring)
    for (let i = 0; i < 4; i++) {
      const m = createVehicle(i),
        s = shadow(4.5, 8.4)
      this.models.push(m)
      this.shadows.push(s)
      this.scene.add(m.root, s)
    }
  }
  draw(game: Session | undefined, dt: number, quality: number, garage?: Garage) {
    this.elapsed += dt
    const renderer = this.renderer
    const w = innerWidth,
      h = innerHeight
    const density = Math.min(devicePixelRatio, 1.6, Math.sqrt(2300000 / (w * h))) * quality
    if (w !== this.width || h !== this.height || this.scale !== density) {
      this.width = w
      this.height = h
      this.scale = density
      renderer.setPixelRatio(density)
      renderer.setSize(w, h, false)
    }
    const demo = !game
    const ball = this.ball
    if (game) {
      ball.position.copy(game.ball.pos)
      ball.quaternion.copy(game.ball.q)
    } else {
      ball.position.set(13.65, 2.26 + 0.1 * Math.sin(this.elapsed * 0.9), 6.8)
      ball.rotation.set(0.15, 0.06 * this.elapsed, -0.6)
    }
    this.ball.visible = this.ballShadow.visible = !garage && !(demo && w / h < 1.12)
    this.ballShadow.position.copy(ball.position)
    this.ballShadow.position.y = 0.027
    this.ballShadow.material.opacity = clamp(1.15 - ball.position.y * 0.09, 0.24, 0.98)
    this.ring.position.copy(this.ballShadow.position)
    this.ring.position.y = 0.039
    this.ring.visible = !demo
    const humans = game?.humans ?? []
    // Reserve both human finishes up front, so the first bot keeps its paint when a friend joins.
    const botPaint = game?.againstBots
      ? [1, 6, 2, 3, 5, 0, 4].filter((finish) => finish !== paintIds[0] && finish !== paintIds[1])
      : []
    for (let i = 0; i < 4; i++) {
      const view = this.models[i],
        shade = this.shadows[i],
        p = game?.drivers.find((p) => p.car.id === i)
      view.root.visible = shade.visible = demo ? i === 0 : !!p
      if (!view.root.visible) continue
      view.setFinish(garage ? garage.finish : p?.bot ? botPaint[i - 2] : paintIds[i])
      if (p) {
        const c = p.car
        view.root.position.copy(c.pos)
        view.root.quaternion.copy(c.q)
        const speed = c.vel.dot(FORWARD.clone().applyQuaternion(c.q))
        view.update(
          dt,
          speed,
          p.controls.steer,
          p.controls.boost && p.charge > 0 && !game!.countdown,
          p.controls.brake > 0.1,
        )
      } else {
        view.root.position.set(10, 0.83, 18)
        view.root.rotation.set(0, garage?.angle ?? -0.8, 0)
        view.update(1, 0, 0, false, false)
      }
      const pos = view.root.position
      shade.position.set(pos.x, 0.033, pos.z)
      const f = FORWARD.clone().applyQuaternion(view.root.quaternion)
      shade.rotation.y = Math.atan2(f.x, f.z)
      shade.material.opacity = clamp(1.2 - 0.15 * pos.y, 0.08, 0.98)
      shade.scale.setScalar(clamp(pos.y * 0.08 + 0.92, 0.98, 1.4))
    }
    renderer.setScissorTest(false)
    renderer.clear()
    if (!game) {
      const cam = this.hero,
        aspect = w / h
      const narrow = aspect < 1.12
      cam.position.set(10 + Math.sin(this.elapsed * 0.11) * 0.21, 2.3, 25.96)
      cam.lookAt(10, 1.03, 18)
      cam.fov = narrow ? Math.min(83, 46 / aspect) : Math.max(h < 500 ? 33 : 32, (38 * 1.6) / aspect)
      cam.setViewOffset(
        w,
        h,
        -w * (narrow ? 0.02 : 0.18),
        -h * (narrow ? (garage ? -0.085 : -0.013) : 0.066),
        w,
        h,
      )
      cam.updateProjectionMatrix()
      renderer.setViewport(0, 0, w, h)
      renderer.render(this.scene, cam)
      return []
    }
    const views = splitRects(humans.length, w, h)
    renderer.setScissorTest(true)
    const viewsHUD = humans.map((p, i) => {
      const r = views[i]
      if (!this.cameras.has(p.car)) this.cameras.set(p.car, new Chase())
      const camera = this.cameras.get(p.car)!.adjust(p, game, r, dt)
      renderer.setScissor(r.left, h - r.top - r.h, r.w, r.h)
      renderer.setViewport(r.left, h - r.top - r.h, r.w, r.h)
      renderer.render(this.scene, camera)
      const loc = ball.position.clone().applyMatrix4(camera.matrixWorldInverse)
      const ndc = ball.position.clone().project(camera)
      const arrow =
        loc.z < 0 && Math.abs(ndc.x) < 0.94 && Math.abs(ndc.y) < 0.9 ? null : Math.atan2(-loc.y, loc.x)
      // Project each other driver's tag using this specific viewport's camera.
      const tags = game.drivers
        .filter((d) => d !== p)
        .map(({ car }) => {
          const anchor = car.pos.clone().applyMatrix4(camera.matrixWorldInverse)
          if (anchor.z >= -2) return null
          anchor.y += 1.75
          anchor.applyMatrix4(camera.projectionMatrix)
          if (Math.abs(anchor.x) > 0.95 || Math.abs(anchor.y) > 0.94) return null
          // Keep the opponent visible at kickoff, above the ball instead of behind it.
          const radius = (-1.85 * camera.projectionMatrix.elements[5]) / loc.z
          if (
            loc.z < 0 &&
            Math.hypot((ndc.x - anchor.x) * camera.aspect, ndc.y - anchor.y) < radius + 0.055
          ) {
            anchor.y = ndc.y + radius + 0.055
            if (anchor.y > 0.88) return null
          }
          return { x: (1 + anchor.x) * 50, y: (1 - anchor.y) * 50 }
        })
      return { arrow, tags }
    })
    renderer.setScissorTest(false)
    return viewsHUD
  }
}
