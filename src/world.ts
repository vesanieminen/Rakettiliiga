import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { matchBall } from './ball'
import { venueLighting } from './lighting'
import { buildArena } from './arena'
import { setVehicleDetail, createVehicle, loadVehicle, VEHICLES } from './vehicle'
import { Impacts } from './impact'
import { Celebration } from './celebration'
import { PADS } from './fuel'
import { Pads } from './pads'
import type { Highlight } from './replay'
import { paintIds, modelIds, modelFor, type Garage } from './garage'
import { cameraSettings as settings } from './cameraSettings'
import { SpeedTrails } from './speedTrails'
import { maxSpeed, surface, skidLevel } from './physics'
import { ballRadius, bar, clipCamera, halfWidth, height, line, post } from './goal'
import { MAX_CARS, type Driver, type Session } from './session'
import { MagnetTrails } from './magnet'
import { splitRects, type Rect } from './positions'
const V = T.Vector3,
  UP = new V(0, 1, 0),
  FORWARD = new V(0, 0, -1),
  SIDE = new V(1, 0, 0)
const clamp = T.MathUtils.clamp

const demoSpot = new V(halfWidth * 0.16, 0.83, line * 0.19)
const previewGoal = new V(0, 3, -line - ballRadius)
function shadowMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!,
    grad = ctx.createRadialGradient(64, 64, 5, 64, 64, 64)
  grad.addColorStop(0, 'rgba(2,7,19,.98)')
  grad.addColorStop(0.52, 'rgba(2,7,19,.63)')
  grad.addColorStop(1, 'rgba(2,7,19,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
function shadow(w: number, l: number, contactShadow: T.Texture) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: contactShadow, transparent: true, depthWrite: false }),
  )
  return m
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const bearing = (v: T.Vector3) => Math.atan2(-v.x, -v.z)
const horizontal = (v: T.Vector3) => Math.hypot(v.x, v.z)
const elevation = (v: T.Vector3) => Math.atan2(v.y, horizontal(v))

function cameraArm(position: T.Vector3, center: T.Vector3, yaw: number, tilt: number, length: number) {
  position
    .set(0, Math.sin(tilt), -Math.cos(tilt))
    .applyAxisAngle(UP, yaw)
    .multiplyScalar(length)
    .add(center)
}

export class Chase {
  readonly camera = new T.PerspectiveCamera(60, 1, 0.08, 700)
  private ready = false
  private heading = 0
  private azimuth = 0
  private yaw = 0
  private pitch = 0
  private shakeTime = 0
  private targetBlend = 0
  private lastArm = new V()

  adjust(player: Driver, world: Session, r: Rect, dt: number) {
    const c = player.car
    const cam = this.camera
    const nose = FORWARD.clone().applyQuaternion(c.q)
    const aim = world.ball.pos.clone().sub(c.pos)
    const swivel = settings.swivel / 6
    const orbit = player.orbitX !== 0 || player.orbitY !== 0
    const tracking = player.tracking && !orbit

    // Only the horizontal projection controls heading. A vertical nose has
    // no compass bearing, so keep the last one until the projection returns.
    // If playback starts on a wall, the axle still defines a heading.
    const flat = horizontal(nose)
    if (!this.ready) {
      this.heading =
        flat > 0.1 ? bearing(nose) : bearing(UP.clone().cross(SIDE.clone().applyQuaternion(c.q)))
      this.azimuth = tracking && horizontal(aim) > 0.9 ? bearing(aim) : this.heading
      this.targetBlend = Number(tracking)
    } else if (c.flipTime <= 0 && flat > 0.1) {
      const turn = wrap(bearing(nose) - this.heading)
      const rate = T.MathUtils.smoothstep(flat, 0.1, 0.4) * (2.6 + 6.4 * settings.stiffness) * dt
      this.heading += clamp(turn, -rate, rate)
    }
    if (orbit) {
      if (this.targetBlend > 0.9) this.yaw = wrap(this.azimuth - this.heading)
      this.yaw = wrap(this.yaw - player.orbitX * dt * 4.2 * swivel)
      this.pitch = clamp(
        this.pitch + player.orbitY * dt * 2 * swivel * (settings.invert ? -1 : 1),
        -0.68,
        1.08,
      )
    } else {
      this.yaw *= Math.exp(-dt * 8 * settings.transition)
      this.pitch *= Math.exp(-dt * 8 * settings.transition)
    }
    const ballBearing = horizontal(aim) > 0.9 ? bearing(aim) : this.azimuth
    const turn = wrap((tracking ? ballBearing : this.heading + this.yaw) - this.azimuth)
    const follow = tracking ? 1 - Math.exp(-dt * 12 * settings.transition) : 1
    const turnLimit = Math.min(8, 6.5 * (orbit ? Math.max(1, swivel) : settings.transition)) * dt
    this.azimuth += clamp(turn * follow, -turnLimit, turnLimit)
    this.targetBlend = T.MathUtils.damp(this.targetBlend, Number(tracking), 7 * settings.transition, dt)
    this.ready = true

    const forward = FORWARD.clone().applyAxisAngle(UP, this.azimuth)
    const tall = !player.bot && VEHICLES[modelIds[player.seat]].file === 'semi'
    const speed = c.vel.length() / maxSpeed
    // Pull out and flatten the camera arm for a ball directly overhead or
    // beneath the car. Approach the ceiling from below with world up intact.
    const vertical = Math.abs(aim.y) / Math.max(1, aim.length())
    const overhead = this.targetBlend * vertical ** 2 * T.MathUtils.smoothstep(Math.abs(aim.y), 3, 21)
    const ceiling = 1 - 2 * T.MathUtils.smoothstep(c.pos.y, height - 11, height - 1)
    // Camera units are scaled to the car. Keep the two arm adjustments independent.
    const distance = settings.distance * 0.03375
    const lift = settings.height * 0.03355 + (tall ? 1.8 : 0)
    const pitch = clamp(
      Math.atan2(lift, distance) * ceiling * (1 - 0.92 * overhead) + this.pitch,
      -1.3,
      1.3,
    )
    const length = Math.hypot(distance, lift) + 1.4 * speed * (1.5 - settings.stiffness) + 8.5 * overhead
    cam.position
      .copy(c.pos)
      .addScaledVector(forward, -Math.cos(pitch) * length)
      .addScaledVector(UP, Math.sin(pitch) * length)
    clipCamera(cam.position, c.pos, 0.65, surface)
    // An end wall or net can leave the lens right on the bumper. Slide
    // along the wall on the same side as the previous frame if possible.
    const arm = cam.position.clone().sub(c.pos)
    const minArm = Math.min(5.5, Math.sqrt(Math.max(0, length ** 2 - arm.y ** 2)))
    if (horizontal(arm) < minArm - 0.001) {
      const side = forward.clone().cross(UP)
      const sign = Math.sign(this.lastArm.dot(side)) || Math.sign(arm.dot(side)) || 1
      const behind = Math.max(0, -arm.dot(forward))
      const shift = Math.sqrt(minArm ** 2 - behind ** 2)
      const sideArm = c.pos.clone().addScaledVector(forward, -behind)
      sideArm.y = c.pos.y + Math.sin(pitch) * length
      for (const direction of [sign, -sign]) {
        const alternative = sideArm.clone().addScaledVector(side, direction * shift)
        clipCamera(alternative, c.pos, 0.65, surface)
        const room = horizontal(arm.copy(alternative).sub(c.pos))
        if (room >= 3 || room > horizontal(arm.copy(cam.position).sub(c.pos)))
          cam.position.copy(alternative)
        if (room >= 3) break
      }
    }
    // Swing around the car if a post sends the camera to the opposite side.
    // Linear interpolation here can pass straight through the chassis.
    if (this.lastArm.lengthSq()) {
      arm.copy(cam.position).sub(c.pos)
      const delta = wrap(bearing(arm) - bearing(this.lastArm))
      const pitchDelta = elevation(arm) - elevation(this.lastArm)
      if (Math.abs(delta) > 8 * dt || Math.abs(pitchDelta) > 6 * dt) {
        const yaw = bearing(this.lastArm) + clamp(delta, -8 * dt, 8 * dt)
        const tilt = elevation(this.lastArm) + clamp(pitchDelta, -6 * dt, 6 * dt)
        const reach = arm.length()
        cameraArm(cam.position, c.pos, yaw, tilt, reach)
        clipCamera(cam.position, c.pos, 0.65, surface)
      }
    }
    this.lastArm.copy(cam.position).sub(c.pos)

    const car = this.lastArm.clone().negate()
    const ball = world.ball.pos.clone().sub(cam.position)
    const room = T.MathUtils.smoothstep(Math.min(car.length(), horizontal(car) + 1), 4.5, 9.6)
    const look = car.clone().addScaledVector(forward, 4.8 * room)
    look.y += 1.06 * ceiling * room
    const facing = horizontal(car) > 0.1 ? bearing(car) : this.azimuth
    const ballTurn = wrap(bearing(ball) - facing)
    const blend = this.targetBlend * (1 - T.MathUtils.smoothstep(Math.abs(ballTurn), 1.85, 2.65))
    const yaw = facing + T.MathUtils.lerp(wrap(bearing(look) - facing), ballTurn * 0.5, blend)
    const depth = Math.max(0.1, Math.cos(ballTurn * 0.5))
    const carTilt = Math.atan2(car.y, horizontal(car) * depth)
    const ballTilt = Math.atan2(ball.y, horizontal(ball) * depth)
    const tilt = T.MathUtils.lerp(elevation(look), (carTilt + ballTilt) * 0.5, blend)
    // Yaw then pitch only. No chassis rotation ever reaches the horizon.
    this.shakeTime += dt
    const shake = settings.shake ? speed * speed * (player.controls.boost ? 0.009 : 0.004) : 0
    const offset = T.MathUtils.degToRad(settings.angle + 5) * room * (1 - blend)
    cam.rotation.set(
      clamp(tilt + offset + shake * Math.sin(this.shakeTime * 65), -1.4, 1.4),
      yaw + shake * Math.sin(this.shakeTime * 49),
      0,
      'YXZ',
    )
    cam.aspect = r.w / r.h
    const lens = Math.tan(T.MathUtils.degToRad(settings.fov) * 0.5)
    const base = clamp(
      T.MathUtils.radToDeg(2 * Math.atan(lens / cam.aspect)),
      settings.fov * 0.5,
      settings.fov * 0.97,
    )
    const margin = Math.asin(
      Math.min(0.85, Math.max((tall ? 2.1 : 1.8) / car.length(), ballRadius / ball.length())),
    )
    const verticalFrame = Math.abs(carTilt - ballTilt) + 2 * margin
    const horizontalFrame = 2 * Math.atan(Math.abs(Math.tan(ballTurn * 0.5)) / cam.aspect)
    const frame = T.MathUtils.radToDeg(Math.max(verticalFrame, horizontalFrame)) * 1.1
    const normal = base + 3 * speed + 18 * (1 - room)
    cam.fov = T.MathUtils.lerp(normal, clamp(frame, normal, 108), blend)
    cam.updateProjectionMatrix()
    return cam
  }
}

// A wide opening shot shows both formations. As play approaches the
// camera rail, move along the sideline to keep high rebounds in view.
export class Sideline {
  readonly camera = new T.PerspectiveCamera(54, 1, 0.12, 700)
  private focus = new V()
  private ball?: Session['ball']
  private rail = 1
  adjust(game: Session, w: number, h: number, dt: number) {
    const cam = this.camera
    const ball = game.ball.pos
    if (this.ball !== game.ball) this.focus.copy(ball)
    this.ball = game.ball
    this.focus.lerp(ball, 1 - Math.exp(-7 * dt))
    this.focus.sub(ball).clampLength(0, 4).add(ball)
    const { x, y, z } = this.focus
    const near = T.MathUtils.smoothstep(x, 33, 59)
    // Pick the open end of the rail on approach. Hold it across midfield
    // so small bounces cannot alternate the camera from side to side.
    if (!near || z * this.rail > 60) this.rail = z < 0 ? 1 : -1
    const wide = T.MathUtils.smoothstep(game.countdown, 0, 1)
    cam.position.set(
      Math.min(66, x + 37 + 29 * wide),
      Math.min(height - 4, 20 + 10 * near + 11 * wide + y * 0.6),
      T.MathUtils.lerp(z * 0.79, z + 24 * this.rail, near),
    )
    clipCamera(cam.position, ball, 1, surface)
    const aim = this.focus.clone().lerp(ball, near * 0.7)
    cam.lookAt(aim)
    cam.aspect = w / h
    const field = clamp(73 / cam.aspect, 48, 96) + 10 * near
    const kickoff = T.MathUtils.radToDeg(2 * Math.atan(1.24 / cam.aspect))
    cam.fov = T.MathUtils.lerp(field, Math.max(field, kickoff), wide)
    cam.updateProjectionMatrix()
    return cam
  }
}

const botColours = [1, 6, 0, 2, 3, 4, 5, 0]

export class World {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private celebration = new Celebration(this.scene)
  private impacts = new Impacts(this.scene)
  private magnets = new MagnetTrails(this.scene)
  private sideline = new Sideline()
  private previewPads = PADS.map(() => 0)
  private pads = new Pads(this.scene)
  private broadcast = new T.PerspectiveCamera(48, 1, 0.12, 700)
  private hero = new T.PerspectiveCamera(40, 1, 0.08, 700)
  private venue?: T.Scene
  private venueId = -1
  private tour = new T.PerspectiveCamera(60, 1, 0.12, 700)
  private tourTime = 0
  private ball = matchBall()
  private high = false
  private room!: T.Texture
  private probe?: T.WebGLRenderTarget
  private rig?: ReturnType<typeof buildArena>
  stats() {
    const r = this.renderer
    return {
      shadows: r.shadowMap.enabled,
      reflection: !!this.rig?.mirror?.visible,
      environment: !!this.probe,
      ...r.info.memory,
      scale: this.scale,
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
    }
  }
  private speedTrails = new SpeedTrails()
  private contactShadow = shadowMap()
  private ballShadow = shadow(ballRadius * 3, ballRadius * 3, this.contactShadow)
  private ring = new T.Mesh(
    new T.RingGeometry(ballRadius + 0.1, ballRadius + 0.19, 80).rotateX(-Math.PI / 2),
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
    this.renderer.setClearColor(0x061724)
  }
  async load() {
    const prepare = loadVehicle()
    const pmrem = new T.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.room = this.scene.environment = pmrem.fromScene(room, 0.04).texture
    this.scene.environmentIntensity = 0.5
    room.dispose()
    pmrem.dispose()
    await prepare
    this.scene.add(this.ball, this.ballShadow, this.ring)
    for (let i = 0; i < MAX_CARS; i++) {
      const m = createVehicle(i),
        s = shadow(4.5, 8.4, this.contactShadow)
      this.models.push(m)
      this.shadows.push(s)
      this.scene.add(m.root, s)
    }
  }
  setArena(index: number, high = false) {
    if (index === this.venueId && high === this.high) return
    const renderer = this.renderer
    renderer.setScissorTest(false)
    renderer.shadowMap.enabled = false
    this.scene.environment = this.room
    this.scene.environmentIntensity = 0.5
    this.probe?.dispose()
    this.probe = undefined
    this.rig?.mirror?.dispose()
    this.rig?.sun.shadow.dispose()
    if (this.high !== high) {
      this.high = high
      this.scene.remove(this.ball)
      this.ball.geometry.dispose()
      for (const value of new Set(Object.values(this.ball.material)))
        if (value instanceof T.Texture) value.dispose()
      this.ball.material.dispose()
      this.ball = matchBall(high)
      this.scene.add(this.ball)
      renderer.toneMapping = high ? T.NeutralToneMapping : T.NoToneMapping
      renderer.toneMappingExposure = high ? 1.13 : 1
      setVehicleDetail(high)
    }
    // Sky and court maps are large. Keep only the active arena in GPU memory.
    // Vehicles, pads and effects live in the parent and survive the switch.
    if (this.venue) {
      this.scene.remove(this.venue)
      const textures = new Set<T.Texture>()
      const materials = new Set<T.Material>()
      this.venue.traverse((part) => {
        if (!(part instanceof T.Mesh || part instanceof T.Line || part instanceof T.Points)) return
        if (part instanceof T.InstancedMesh) part.dispose()
        part.geometry.dispose()
        for (const mat of [part.material].flat()) materials.add(mat)
      })
      for (const mat of materials) {
        for (const v of Object.values(mat)) if (v instanceof T.Texture) textures.add(v)
        if (mat instanceof T.ShaderMaterial) {
          for (const uniform of Object.values(mat.uniforms))
            if (uniform.value instanceof T.Texture) textures.add(uniform.value)
        }
        mat.dispose()
      }
      for (const map of textures) map.dispose()
      this.venue.clear()
    }
    this.venueId = index
    this.venue = new T.Scene()
    const rig = (this.rig = buildArena(this.venue, index, high))
    if (high) {
      this.probe = venueLighting(renderer, this.venue)
      this.scene.environment = this.probe.texture
      this.scene.environmentIntensity = 1.12
      renderer.shadowMap.type = T.PCFShadowMap
      renderer.shadowMap.enabled = true
      renderer.shadowMap.autoUpdate = false
      rig.sun.castShadow = true
      if (rig.mirror) this.venue.add(rig.mirror)
    }
    this.scene.add(this.venue)
    this.tourTime = 0
  }
  cameraState(car: Driver['car']) {
    const cam = this.cameras.get(car)?.camera
    if (!cam) return
    return {
      position: cam.position.toArray(),
      up: UP.clone().applyQuaternion(cam.quaternion).toArray(),
      right: SIDE.clone().applyQuaternion(cam.quaternion).toArray(),
      forward: cam.getWorldDirection(new V()).toArray(),
      carNDC: car.pos.clone().project(cam).toArray(),
      fov: cam.fov,
    }
  }
  // The replay uses one shared broadcast view even in a four-player match.
  private broadcastView(w: number, h: number, highlight?: Highlight, centred = false) {
    const cam = this.broadcast,
      side = highlight?.clip.side ?? -1
    const age = highlight?.age ?? 0
    const end = highlight?.final.ball.pos ?? previewGoal
    const target = new V(end.x * 0.45, bar * 0.54, side * (line - 1))
    const orbit = highlight?.live ? 6 - age * 4 : -5 - Math.max(0, age) * 2
    cam.position.set(end.x * 0.45 + orbit, bar * 0.7, side * (line - post * (highlight ? 2.15 : 2.75)))
    if (highlight && age >= 0) {
      const rise = T.MathUtils.smoothstep(age, 0, 1.2)
      cam.position.z -= side * 15 * rise
      cam.position.y += 6 * rise
      target.y += 3 * rise
    }
    if (highlight && age < 0) {
      const aim = highlight.frame.ball.pos
      // Settle into a wider view before the shot crosses the line.
      const chase = T.MathUtils.smoothstep(-age, 0, 1.3)
      // Frame the attacking car as well as the ball during the last touch.
      const scorer = highlight.frame.cars.find((car) => car.id === highlight.clip.scorer?.id)
      const focus = aim.clone()
      if (scorer) focus.add(scorer.pos.clone().sub(aim).multiplyScalar(0.35).clampLength(0, 4))
      target.lerp(focus, chase)
      cam.position.lerp(focus.clone().add(new V(-12, 6, -14 * side)), chase)
      clipCamera(cam.position, focus, 1, surface)
    }
    cam.lookAt(target)
    cam.fov = clamp(75 / (w / h), 48, 96)
    const narrow = w / h < 1.12
    if (centred) {
      cam.clearViewOffset()
      cam.aspect = w / h
    } else
      cam.setViewOffset(w, h, highlight || narrow ? 0 : -w * 0.18, !highlight && narrow ? h * 0.2 : 0, w, h)
    cam.updateProjectionMatrix()
    return cam
  }
  draw(
    game: Session | undefined,
    dt: number,
    quality: number,
    garage?: Garage,
    highlight?: Highlight,
    browse = false,
    cameraPreview = false,
  ) {
    this.elapsed += dt
    if (this.rig) this.rig.clock.value = this.elapsed
    this.rig?.crowd?.(this.elapsed, !!highlight && highlight.age >= 0, dt)
    const renderer = this.renderer
    const w = innerWidth,
      h = innerHeight
    const density = Math.min(devicePixelRatio, 1.6, Math.sqrt(2300000 / (w * h))) * quality
    if (w !== this.width || h !== this.height || this.scale !== density) {
      if (w !== this.width || h !== this.height) garage?.layout()
      this.width = w
      this.height = h
      this.scale = density
      renderer.setPixelRatio(density)
      renderer.setSize(w, h, false)
    }
    // A single shadow map serves all local views. Avoid a further scene
    // pass per player when the GPU is busy or the display is split.
    renderer.shadowMap.needsUpdate = this.high
    if (this.rig?.mirror)
      this.rig.mirror.visible = quality > 0.73 && !garage?.split && (game?.humans.length ?? 0) <= 1
    const demo = !game
    const ball = this.ball
    const frame = highlight?.frame
    const preview = garage && !garage.split && garage.previewAge[garage.seat] < 1.7
    this.pads.update(browse ? this.previewPads : (frame?.pads ?? game?.fuel.times), this.elapsed)
    if (preview)
      this.celebration.update(garage.effects[garage.seat], previewGoal, garage.previewAge[garage.seat])
    else if (highlight) this.celebration.update(highlight.effect, highlight.final.ball.pos, highlight.age)
    else this.celebration.hide()
    if (game) {
      const current = frame?.ball ?? game.ball
      ball.position.copy(current.pos)
      ball.quaternion.copy(current.q)
    } else {
      ball.position.set(demoSpot.x + 6.96, 2.8 + 0.08 * Math.sin(this.elapsed * 0.9), demoSpot.z - 28.5)
      ball.rotation.set(0.15, 0.06 * this.elapsed, -0.6)
    }
    this.ball.visible = this.ballShadow.visible =
      !garage && !browse && (!highlight || highlight.age < 0) && !(demo && w / h < 1.12)
    this.ballShadow.position.copy(ball.position)
    this.ballShadow.position.y = 0.027
    this.ballShadow.material.opacity = clamp(0.98 - (ball.position.y - ballRadius) * 0.09, 0.24, 0.98)
    this.ring.position.copy(this.ballShadow.position)
    this.ring.position.y = 0.039
    this.ring.visible = !demo && this.ball.visible
    const humans = game?.humans ?? []
    this.impacts.begin()
    for (let i = 0; i < MAX_CARS; i++) {
      const view = this.models[i],
        shade = this.shadows[i],
        p = game?.drivers.find((p) => p.car.id === i),
        snapshot = frame?.cars.find((c) => c.id === i)
      const displayed = garage?.split ? garage.players.some((p) => p.seat === i) : i === 0
      const seat = garage?.split ? i : (garage?.seat ?? 0)
      view.root.visible = shade.visible = demo
        ? displayed && !(garage && garage.previewAge[seat] < 1.7) && !browse
        : frame
          ? !!snapshot
          : !!p
      if (!view.root.visible) continue
      const body = snapshot ?? p?.car
      const team = game && game.mode !== 'practice' ? (snapshot?.team ?? p?.team) : undefined
      if (body?.respawn) {
        this.impacts.burst(body.pos, body.respawn, team)
        view.root.visible = shade.visible = false
        continue
      }
      const bot = snapshot?.bot ?? p?.bot
      const slot = game?.mode === 'teams' ? i : i - 2
      const profile = snapshot?.seat ?? p?.seat ?? i
      view.setModel(garage ? garage.models[seat] : modelFor(profile, !!bot, game?.mode === 'teams'))
      view.setFinish(
        garage ? garage.draft[seat] : bot ? botColours[slot] : paintIds[profile],
        team,
        body?.grounded,
      )
      if (body && (snapshot?.magnet ?? p?.magnet) && (frame || !game?.countdown) && this.ball.visible)
        this.magnets.draw(ball.position, body.pos, highlight?.age ?? this.elapsed)
      if (snapshot) {
        const pose = highlight!.blastPose(i) ?? snapshot
        view.root.position.copy(pose.pos)
        view.root.quaternion.copy(pose.q)
        view.update(
          highlight!.age >= 0 ? 0 : dt * 0.8,
          snapshot.speed,
          snapshot.steer,
          snapshot.boost,
          snapshot.brake,
          snapshot.jets,
          highlight!.age >= 0 ? undefined : snapshot.skid,
        )
      } else if (p) {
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
          p.jets,
          skidLevel(c, p.controls),
        )
      } else {
        const demo = garage?.inspection(seat)
        view.root.position.copy(demoSpot)
        // Separate bays share the arena, lighting and a single shadow pass.
        if (garage?.split) view.root.position.x = (i - 1.5) * 22
        view.root.position.y += demo?.height ?? 0
        view.root.rotation.set(0, garage?.angles[seat] ?? -0.8, 0)
        view.update(1, 0, 0, false, false, demo?.jets)
      }
      const pos = view.root.position
      shade.position.set(pos.x, 0.033, pos.z)
      const f = FORWARD.clone().applyQuaternion(view.root.quaternion)
      shade.rotation.y = Math.atan2(f.x, f.z)
      shade.material.opacity = clamp(1.2 - 0.15 * pos.y, 0.08, 0.98)
      shade.scale.setScalar(clamp(pos.y * 0.08 + 0.92, 0.98, 1.4))
    }
    this.impacts.end()
    this.magnets.upload()
    renderer.setScissorTest(false)
    renderer.clear()
    if (browse) {
      this.tourTime += dt
      const cam = this.tour
      cam.position.set(-halfWidth * 0.57 + 7 * Math.sin(0.17 * this.tourTime), height * 0.49, line * 0.5)
      cam.lookAt(halfWidth * 0.06, bar * 0.63, -line * 0.32)
      cam.aspect = w / h
      cam.fov = clamp(90 / (w / h), 54, 92)
      cam.updateProjectionMatrix()
      renderer.setViewport(0, 0, w, h)
      renderer.render(this.scene, cam)
      return []
    }
    if (garage?.split) {
      renderer.setScissorTest(true)
      for (const { seat, rect } of garage.views) {
        const { width, height } = rect
        if (width < 1 || height < 1) continue
        renderer.setScissor(rect.left, h - rect.bottom, width, height)
        renderer.setViewport(rect.left, h - rect.bottom, width, height)
        // Rebuild the shared particle batch for this viewport only.
        this.celebration.update(garage.effects[seat], previewGoal, garage.previewAge[seat])
        if (this.celebration.root.visible) {
          renderer.render(this.scene, this.broadcastView(width, height, undefined, true))
          continue
        }
        const car = this.models[seat].root.position
        const cam = this.hero
        cam.clearViewOffset()
        cam.aspect = width / height
        cam.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(0.255, 0.415 / cam.aspect)))
        cam.position.set(car.x, 2.52, car.z + 8.1)
        cam.lookAt(car.x, car.y + 0.04, car.z)
        cam.updateProjectionMatrix()
        renderer.render(this.scene, cam)
      }
      renderer.setScissorTest(false)
      return []
    }
    if (preview || highlight) {
      renderer.setViewport(0, 0, w, h)
      renderer.render(this.scene, this.broadcastView(w, h, highlight))
      return []
    }
    if (!game) {
      const cam = this.hero,
        aspect = w / h
      const narrow = aspect < 1.12
      cam.position.set(demoSpot.x + Math.sin(this.elapsed * 0.11) * 0.21, 2.3, demoSpot.z + 7.96)
      cam.lookAt(demoSpot.x, 1.03, demoSpot.z)
      cam.fov = narrow ? Math.min(83, 46 / aspect) : Math.max(h < 500 ? 33 : 32, (38 * 1.6) / aspect)
      cam.setViewOffset(
        w,
        h,
        -w * (narrow ? 0.02 : garage ? clamp(150 / w, 0.18, 0.26) : 0.18),
        -h * (narrow ? (garage ? -0.21 : -0.013) : 0.066),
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
    const viewsHUD = views.map((r, i) => {
      const p = humans[i]
      const subject = p ?? game.drivers[game.follow]
      let camera: T.PerspectiveCamera
      if (subject) {
        if (!this.cameras.has(subject.car)) this.cameras.set(subject.car, new Chase())
        const driver = p ?? { ...subject, tracking: true }
        camera = this.cameras.get(subject.car)!.adjust(driver, game, r, dt)
      } else camera = this.sideline.adjust(game, w, h, dt)
      if (cameraPreview) {
        if (w > h) camera.setViewOffset(w, h, -Math.min(w * 0.23, 234), 0, w, h)
        else camera.setViewOffset(w, h, 0, h * 0.32, w, h)
      }
      renderer.setScissor(r.left, h - r.top - r.h, r.w, r.h)
      renderer.setViewport(r.left, h - r.top - r.h, r.w, r.h)
      renderer.render(this.scene, camera)
      if (p && !p.car.respawn && !cameraPreview)
        this.speedTrails.render(renderer, camera, p.car.vel, this.elapsed, r.h)
      const loc = ball.position.clone().applyMatrix4(camera.matrixWorldInverse)
      const ndc = ball.position.clone().project(camera)
      const arrow =
        loc.z < 0 && Math.abs(ndc.x) < 0.94 && Math.abs(ndc.y) < 0.9 ? null : Math.atan2(-loc.y, loc.x)
      // Project each other driver's tag using this specific viewport's camera.
      const tags = game.drivers
        .filter((d) => d !== p)
        .map(({ car, bot, seat }) => {
          if (car.respawn || car === subject?.car) return null
          const anchor = car.pos.clone().applyMatrix4(camera.matrixWorldInverse)
          if (anchor.z >= -2) return null
          anchor.y += !bot && VEHICLES[modelIds[seat]].file === 'semi' ? 2.85 : 1.75
          anchor.applyMatrix4(camera.projectionMatrix)
          if (Math.abs(anchor.x) > 0.95 || Math.abs(anchor.y) > 0.94) return null
          // Keep the opponent visible at kickoff, above the ball instead of behind it.
          const radius = (-(ballRadius + 0.05) * camera.projectionMatrix.elements[5]) / loc.z
          if (
            loc.z < 0 &&
            Math.hypot((ndc.x - anchor.x) * camera.aspect, ndc.y - anchor.y) < radius + 0.055
          ) {
            anchor.y = ndc.y + radius + 0.055
            if (anchor.y > 0.88) return null
          }
          return { x: (1 + anchor.x) * 50, y: (1 - anchor.y) * 50 }
        })
      // Stack nearby labels instead of obscuring one with another.
      const taken: { x: number; y: number }[] = []
      for (const tag of tags) {
        if (!tag) continue
        while (
          taken.some(
            (other) => Math.abs(tag.x - other.x) * r.w < 5600 && Math.abs(tag.y - other.y) * r.h < 2250,
          )
        )
          tag.y -= 2300 / r.h
        taken.push(tag)
      }
      return { arrow, tags }
    })
    renderer.setScissorTest(false)
    return viewsHUD
  }
}
