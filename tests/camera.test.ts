import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { bar, back, halfWidth, height, line, radius } from '../src/goal.ts'
import { step, surface } from '../src/physics.ts'
import { neutral, Session } from '../src/session.ts'
import { Chase, Sideline } from '../src/world.ts'

const viewport = { left: 0, top: 0, w: 1280, h: 720 }
const dt = 1 / 120
const up = new Vector3(0, 1, 0)
const nose = new Vector3(0, 0, -1)

function checkView(camera: PerspectiveCamera, ...targets: Vector3[]) {
  camera.updateMatrixWorld()
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
  assert.ok(Math.abs(right.y) < 1e-8, 'horizon rolls')
  assert.ok(up.clone().applyQuaternion(camera.quaternion).y > 0, 'camera upside down')
  assert.ok(surface(camera.position).distance > 0.6, 'camera clips through arena')
  for (const target of targets) {
    const { x, y, z } = target.clone().project(camera)
    assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1, 'target outside viewport')
  }
}

test('upright chase through side walls, end walls, corners and a ceiling transition', () => {
  for (const yaw of [0, Math.PI / 2, Math.atan2(halfWidth - radius, line - radius)]) {
    const game = new Session('practice')
    const p = game.join('pad0')!
    const { car } = p
    const chase = new Chase()
    car.pos.set(yaw === 0 ? -32 : 0, 0.83, 0)
    car.q.setFromAxisAngle(up, yaw)
    game.ball.pos.set(0, 2.7, 20)
    let crossed = false
    for (let frame = 0; frame < 1500; frame++) {
      const previous = chase.camera.quaternion.clone()
      car.vel.copy(nose).applyQuaternion(car.q).multiplyScalar(36)
      step([car], game.ball, [neutral()], dt)
      const camera = chase.adjust(p, game, viewport, dt)
      checkView(camera, car.pos)
      if (frame) assert.ok(previous.angleTo(camera.quaternion) < 0.09, 'sudden change of heading')
      if (car.pos.y > height - 1) crossed = true
      if (crossed && car.pos.y < 1) break
    }
    assert.ok(crossed && car.pos.y < 1)
  }
})

test('somersaults never rotate the view and a manual orbit releases back to chase', () => {
  const game = new Session('practice')
  const p = game.join('pad0')!
  const chase = new Chase()
  const car = p.car
  car.pos.y = 7
  car.grounded = false
  const rest = chase.adjust(p, game, viewport, dt).quaternion.clone()
  for (const axis of [new Vector3(1, 0, 0), nose]) {
    for (let i = 0; i <= 72; i++) {
      car.q.setFromAxisAngle(axis, (Math.PI * 2 * i) / 72)
      car.flipTime = (72 - i) * dt
      const camera = chase.adjust(p, game, viewport, dt)
      checkView(camera, car.pos)
      assert.ok(camera.quaternion.angleTo(rest) < 1e-6)
    }
  }
  p.orbitX = 1
  p.orbitY = 0.4
  for (let i = 0; i < 40; i++) checkView(chase.adjust(p, game, viewport, dt), car.pos)
  assert.ok(chase.camera.quaternion.angleTo(rest) > 1)
  p.orbitX = p.orbitY = 0
  for (let i = 0; i < 120; i++) checkView(chase.adjust(p, game, viewport, dt), car.pos)
  assert.ok(chase.camera.quaternion.angleTo(rest) < 0.01)
})

test('ball tracking fits overhead shots, high drops, wall and net cameras', () => {
  for (const h of [viewport.h, viewport.h / 2]) {
    for (const [x, y, z] of [
      [0, 0.83, 0],
      [0, height - 0.83, 0],
      [halfWidth - 0.83, 18, 0],
      [0, bar - 0.83, back - 2],
      [0, 0.83, back - 2],
    ]) {
      const game = new Session('practice')
      const p = game.join('pad0')!
      p.car.pos.set(x, y, z)
      p.car.q.setFromUnitVectors(up, surface(p.car.pos).normal)
      p.tracking = true
      const chase = new Chase()
      for (const ball of [
        [0, height - 2, 0],
        [1, 2, -15],
        [-20, 10, 23],
      ]) {
        game.ball.pos.fromArray(ball)
        for (let i = 0; i < 150; i++) chase.adjust(p, game, { ...viewport, h }, dt)
        checkView(chase.camera, p.car.pos, game.ball.pos)
      }
    }
  }
})

test('right-stick orbit near the wall and goal roof stays clear of the car', () => {
  for (const pos of [new Vector3(halfWidth - 0.83, height / 2, 0), new Vector3(0, bar - 0.83, back - 2)]) {
    const game = new Session('practice')
    const p = game.join('pad0')!
    const chase = new Chase()
    p.car.pos.copy(pos)
    p.car.q.setFromUnitVectors(up, surface(pos).normal)
    for (let frame = 0; frame < 600; frame++) {
      p.orbitX = 1
      p.orbitY = Math.sin(frame * 0.024)
      const camera = chase.adjust(p, game, viewport, dt)
      checkView(camera, pos)
      assert.ok(camera.position.distanceTo(pos) > 2.5, 'lens crosses the vehicle')
    }
  }
})

test('broadcast frames all eight cars at kickoff and follows high balls and corners', () => {
  const g = new Session('teams', { size: 4 })
  for (const [w, h] of [
    [1280, 720],
    [390, 844],
    [844, 390],
  ]) {
    const camera = new Sideline()
    g.restart()
    checkView(camera.adjust(g, w, h, dt), g.ball.pos, ...g.drivers.map((d) => d.car.pos))
    g.countdown = 0
    for (const x of [-68, 0, 28, 37, 40, 48, 52, 64, 69])
      for (const y of [2, 18, 30, 32, 33])
        for (const z of [-92, -86, -80, -70, -42, 0, 55, 80, 92]) {
          g.ball.pos.set(x, y, z)
          if (surface(g.ball.pos).distance < 2.7) continue
          const cam = camera.adjust(g, w, h, 1)
          checkView(cam, g.ball.pos)
          assert.ok(cam.position.distanceTo(g.ball.pos) > 8, 'camera too close at ' + [x, y, z])
        }
  }
})

test('camera loading handles malformed, unavailable and out-of-range preferences', async () => {
  const { standard, readCamera } = await import('../src/cameraSettings.ts')
  assert.deepEqual(
    readCamera({
      getItem() {
        throw Error('Storage disabled')
      },
    }),
    standard,
  )
  assert.deepEqual(readCamera({ getItem: () => '{' }), standard)
  const values = readCamera({
    getItem: () =>
      JSON.stringify({
        height: 500,
        angle: -999,
        fov: '85',
        swivel: 0,
        transition: null,
        shake: 'false',
        invert: true,
      }),
  })
  assert.deepEqual(values, { ...standard, height: 200, angle: -15, swivel: 1, invert: true })
})
test('camera extremes preserve clearance and the upright horizon, including inverted swivel', async (t) => {
  const { cameraSettings: settings, standard } = await import('../src/cameraSettings.ts')
  t.after(() => {
    Object.assign(settings, standard)
  })
  const game = new Session('practice')
  const driver = game.join('pad0')!
  const car = driver.car
  for (const [distance, height, fov, angle] of [
    [180, 40, 70, 0],
    [400, 200, 110, -15],
  ]) {
    Object.assign(settings, { distance, height, fov, angle })
    const base = new Chase().adjust(driver, game, viewport, dt).position.y
    for (const invert of [true, false]) {
      settings.invert = invert
      driver.orbitY = 1
      const camera = new Chase().adjust(driver, game, viewport, dt)
      assert.equal(camera.position.y < base, invert)
      driver.orbitY = 0
    }
    const chase = new Chase()
    const saved = car.pos.clone()
    for (const [x, y, z] of [
      [0, 0.83, 24],
      [71.17, 18, 0],
      [0, 35.17, 0],
      [0, 10.17, 102],
    ]) {
      car.pos.set(x, y, z)
      for (let i = 0; i < 130; i++) checkView(chase.adjust(driver, game, viewport, dt), car.pos)
    }
    car.pos.copy(saved)
  }
})
