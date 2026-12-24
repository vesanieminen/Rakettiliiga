import assert from 'node:assert/strict'
import { browserRun } from './browser.mjs'

const width = 844,
  height = 390

async function mobileDisplay(page, menu, capture) {
  const full = page.locator('[data-do="fullscreen"]')
  await menu('fullscreen')
  await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 })
  await page.locator('[aria-label="Exit fullscreen"]').waitFor({ timeout: 5000 })
  await menu('fullscreen')
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 })
  await page.locator('[aria-label="Fullscreen"]').waitFor({ timeout: 5000 })

  // Cover iPhone-style API absence, rejected requests and an already-installed launch.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'iPhone', configurable: true })
    const root = document.documentElement
    Object.defineProperty(root, 'requestFullscreen', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(root, 'webkitRequestFullscreen', { value: undefined, configurable: true })
  })
  await menu('fullscreen')
  assert.match(await page.locator('.install-copy').textContent(), /Add to Home Screen/)
  await capture('mobile-install')
  await menu('back')
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = () => Promise.reject(new Error('blocked'))
  })
  await menu('fullscreen')
  await page.locator('.install-panel').waitFor({ timeout: 5000 })
  await menu('back')
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    window.promptCount = 0
    event.prompt = async () => ++window.promptCount
    event.userChoice = Promise.resolve({ outcome: 'dismissed' })
    window.dispatchEvent(event)
  })
  await menu('install')
  assert.equal(await page.evaluate(() => window.promptCount), 0)
  await menu('promptInstall')
  assert.equal(await page.evaluate(() => window.promptCount), 1)
  assert.equal(await page.locator('[data-do="promptInstall"]').count(), 0)
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = undefined
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
  })
  await menu('back')
  assert.equal(await page.locator('[data-do="install"]').count(), 0)
  assert.equal(await full.count(), 0)
  await page.evaluate(() => {
    delete navigator.standalone
    delete navigator.userAgent
    delete document.documentElement.requestFullscreen
    delete document.documentElement.webkitRequestFullscreen
  })
  console.log(
    'PASS Mobile • fullscreen toggle, unsupported and denied requests, Home Screen and install prompt',
  )
}

async function mobile({ page, frames, capture, pad }) {
  const cdp = await page.context().newCDPSession(page)
  const controls = page.locator('#touch-pad')
  const button = (name) => page.locator('[data-touch="' + name + '"]')
  const menu = (name) => page.locator('[data-do="' + name + '"]').tap({ timeout: 5000 })
  const tick = (n = 1) => frames(n, false)
  const driver = async (n = 1) => (await tick(n)).players[0]
  async function tap(name) {
    await button(name).tap({ timeout: 5000 })
    return tick()
  }
  async function point(name, id = 1) {
    const box = await button(name).boundingBox()
    assert.ok(box, 'Missing touch target: ' + name)
    const { width, height } = page.viewportSize()
    const { x, y, width: w, height: h } = box
    assert.ok(x >= -1 && x + w <= width + 1 && y >= -1 && y + h <= height + 1, name + ' offscreen')
    return { x: x + w / 2, y: y + h / 2, id }
  }
  // CDP drives real simultaneous contacts. Let Chromium deliver coalesced
  // pointer moves before polling the simulation's next fixed step.
  async function touch(type, ...touchPoints) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
  }
  const down = (...points) => touch('touchStart', ...points)
  const move = (...points) => touch('touchMove', ...points)
  const up = (...points) => touch('touchEnd', ...points)
  const idle = ({ controls: input }) => {
    for (const key of ['steer', 'pitch', 'throttle', 'brake', 'slide', 'boost', 'airRoll']) {
      assert.ok(!input[key], key + ' stayed pressed')
    }
  }

  assert.equal(await controls.isVisible(), false)
  await mobileDisplay(page, menu, capture)
  await menu('practice')
  const practice = await frames(1)
  assert.equal(practice.mode, 'practice')
  assert.equal(practice.players[0].device, 'touch')
  assert.ok(await controls.isVisible())
  await capture('mobile-landscape')

  // Keep the accelerator down as steering and powerslide change independently.
  const stick = await point('stick'),
    drive = await point('drive', 2),
    slide = await point('slide', 3)
  const right = { ...stick, x: stick.x + (await button('stick').boundingBox()).width * 0.39 }
  await down(stick, drive)
  assert.ok((await driver(40)).speed > 16)
  await move(right, drive)
  const turning = await driver(4)
  assert.ok(turning.controls.steer > 0.5 && turning.controls.throttle > 0.9 && turning.velocity[0] > 0)
  await down(right, drive, slide)
  const drifting = (await frames(17)).players[0]
  assert.ok(drifting.controls.slide && drifting.skid > 0.1)
  await capture('mobile-slide')
  await up(slide)
  const gripping = await driver()
  assert.ok(!gripping.controls.slide && gripping.controls.steer > 0.5 && gripping.controls.throttle > 0.9)
  await up()
  idle(await driver())
  await tap('reset')
  await down(await point('brake'))
  assert.ok((await driver(20)).velocity[2] > 5)
  await up()
  idle(await driver())

  // Keep the stick forward through both taps. The first jump pitches
  // gently for 0.2 seconds, the second flips toward the attacking goal.
  await tap('reset')
  const jump = await point('jump', 2),
    boost = await point('boost', 3)
  const forward = { ...stick, y: stick.y - 44 }
  await down(stick)
  await move(forward)
  assert.ok((await driver(18)).speed > 5)
  await down(forward, jump)
  const takeoff = await driver(12)
  assert.ok(takeoff.airJump && !takeoff.flip && takeoff.rot[0] < -0.001 && takeoff.rot[0] > -0.16)
  await up(jump)
  await tick(2)
  await down(forward, jump)
  const front = await driver()
  assert.ok(front.flip > 0 && !front.airJump && front.velocity[2] < takeoff.velocity[2] - 4)
  await up()
  idle(await driver())

  // The separate Drive pedal supplies throttle without commanding pitch.
  await tap('reset')
  const pedal = await point('drive')
  await down(pedal)
  assert.ok((await driver(18)).speed > 5)
  await down(pedal, jump)
  const rising = await driver(12)
  assert.ok(rising.airJump && !rising.flip && Math.abs(rising.rot[0]) < 0.001)
  await up(jump)
  await tick(2)
  await down(pedal, jump)
  const lift = await driver()
  assert.ok(!lift.flip && !lift.airJump && lift.velocity[1] > 12 && Math.abs(lift.rot[0]) < 0.001)
  await up()
  idle(await driver())

  // Holding the first jump must not spend the aerial press.
  await tap('reset')
  await down(stick, jump, boost)
  const airborne = await driver(9)
  assert.ok(airborne.airJump && !airborne.attached && airborne.pos[1] > 1.8)
  assert.ok(airborne.controls.boost && airborne.velocity[2] < -3)
  await up(jump)
  await move(right, boost)
  assert.ok((await driver(2)).airJump)
  await down(right, boost, jump)
  const flip = (await frames(7)).players[0]
  assert.ok(flip.flip > 0 && !flip.airJump && flip.velocity[0] > 4)
  await touch('touchCancel')
  idle(await driver())

  // Taps shorter than a frame should still register, including the second
  // press. In the air, pulling back pitches the car without braking.
  await tap('reset')
  assert.ok((await tap('jump')).players[0].airJump)
  await tick(14)
  const second = (await tap('jump')).players[0]
  assert.ok(!second.airJump && !second.flip && second.velocity[1] > 12)
  await down(stick)
  await move({ ...stick, y: stick.y + 44 })
  const pitched = await driver(10)
  assert.ok(pitched.controls.pitch > 0.5 && !pitched.controls.brake && pitched.rot[0] > 0.1)
  await up()
  await tap('reset')
  await down(right, await point('brake', 2), await point('jump', 3))
  const roll = await driver(12)
  assert.ok(roll.controls.airRoll && Math.abs(roll.rot[2]) > 0.1)
  await up()
  idle(await driver())
  console.log('PASS Touch • simultaneous steering, throttle, slide, reverse, boost, jumps and air roll')

  await tap('reset')
  const view = (await frames(1)).players[0].camera.position
  const look = await point('look')
  await down(look)
  await move({ ...look, x: look.x + 86 })
  const orbit = (await frames(8)).players[0]
  assert.ok(Math.abs(orbit.camera.position[0] - view[0]) > 0.5 && orbit.speed === 0)
  await up()
  assert.ok((await tap('track')).players[0].tracking)
  assert.ok(!(await tap('track')).players[0].tracking)
  await tap('lob')
  assert.ok((await tick(10)).ball[1] > 3)
  assert.deepEqual((await tap('ball')).ball, [0, 2.7, 0])

  await menu('pause')
  const paused = await tick()
  assert.equal(paused.screen, 'pause')
  assert.ok(!(await controls.isVisible()))
  assert.deepEqual((await tick(24)).players[0].pos, paused.players[0].pos)
  await menu('fullscreen')
  await page.locator('[aria-label="Exit fullscreen"]').waitFor({ timeout: 5000 })
  await menu('fullscreen')
  await page.locator('[aria-label="Fullscreen"]').waitFor({ timeout: 5000 })
  assert.equal((await tick()).screen, 'pause')
  await menu('audio')
  await menu('volume2')
  await menu('timbre0')
  await menu('testSound')
  await tick(65)
  assert.deepEqual(await page.locator('.sound-levels [aria-pressed=true]').allTextContents(), [
    'Medium',
    'Air',
  ])
  await capture('mobile-sound')
  await menu('back')
  assert.deepEqual((await tick()).players[0].pos, paused.players[0].pos)
  await menu('resume')
  await tap('reset')
  await page.setViewportSize({ width: height, height: width })
  await frames(1)
  assert.ok(await controls.isVisible())
  await capture('mobile-portrait')
  for (const name of ['drive', 'brake', 'boost', 'jump', 'slide', 'track', 'reset', 'lob', 'ball'])
    await point(name)
  const portrait = await point('stick')
  await down(portrait)
  await move({ ...portrait, y: portrait.y - 44 })
  assert.ok((await driver(15)).velocity[2] < -3)
  await move({ ...portrait, y: portrait.y + 44 })
  assert.ok((await driver(35)).velocity[2] > 2)
  await up()
  idle(await driver())
  console.log('PASS Touch • camera, practice actions, pause, rotation and single-stick driving')

  await page.setViewportSize({ width, height })
  await menu('pause')
  await menu('home')
  await menu('matches')
  await capture('mobile-setup')
  await menu('size3')
  await menu('spectate')
  const watching = await frames(215)
  assert.ok(watching.spectating && watching.players.length === 8)
  assert.equal(await controls.count(), 0)
  await menu('view')
  assert.equal((await tick()).follow, 0)
  await menu('join')
  assert.equal((await driver()).device, 'touch')
  await point('magnet')
  assert.equal((await tap('magnet')).players[0].magnet, true)
  await frames()
  assert.equal(await button('magnet').getAttribute('aria-pressed'), 'true')
  await capture('mobile-magnet')
  assert.equal((await tap('magnet')).players[0].magnet, false)
  await menu('pause')
  await menu('leave')
  assert.equal((await tick()).spectating, true)
  await menu('pause')
  await menu('home')
  console.log('PASS Touch • spectate, join 4v4, switch magnet and return to broadcast')
  await menu('matches')
  await menu('size0')
  await menu('solo')
  const match = await tick()
  assert.equal(match.mode, 'solo')
  assert.equal(match.players.filter((p) => p.bot).length, 1)
  assert.ok(match.countdown > 0)
  await tick(181)
  await down(await point('boost'))
  const live = await frames(20)
  await capture('mobile-match')
  assert.ok(live.clock < 180 && live.players[0].charge < 1 && live.players[1].speed > 0)
  // Connect without pressing Join. Both handoffs must preserve the ongoing
  // rally and the human's seat, speed and already depleted tank.
  async function handoff(previous, device) {
    const next = await tick()
    const p = next.players[0],
      before = previous.players[0]
    assert.equal(next.mode, 'solo')
    assert.equal(next.players.length, 2)
    assert.equal(p.device, device)
    assert.equal(p.id, before.id)
    assert.ok(next.clock < previous.clock && next.clock > previous.clock - 0.04)
    assert.ok(Math.abs(p.pos[2] - before.pos[2]) < 0.61 && p.speed > 5)
    assert.equal(p.charge, before.charge)
    assert.equal(await controls.isVisible(), device === 'touch')
    idle(p)
  }
  await pad(0, [])
  await handoff(live, 'pad0')
  await up()
  await pad(0, [7])
  const padDrive = await tick(6)
  assert.ok(padDrive.players[0].controls.throttle > 0.9)
  await pad(0, null)
  await handoff(padDrive, 'touch')
  await down(await point('drive'))
  assert.ok((await driver()).controls.throttle > 0.9)
  await up()
  idle(await driver())
  console.log('PASS Touch • 1v1 bot match and seamless controller connection and disconnection')
  await menu('pause')
  await menu('home')
  await pad(0, [])
  await menu('practice')
  assert.equal((await driver()).device, 'pad0')
  assert.ok(!(await controls.isVisible()))
  await pad(0, null)
  assert.equal((await driver()).device, 'touch')
  await menu('pause')
  await menu('home')
  await menu('audio')
  assert.deepEqual(await page.locator('.sound-levels [aria-pressed=true]').allTextContents(), [
    'Medium',
    'Air',
  ])
  console.log('PASS Touch • sound settings from pause, gamepad at launch, fallback to touch')
}

await browserRun(mobile, false, width, height, false, true)
