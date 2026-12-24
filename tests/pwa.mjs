import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'

async function checkOfflineIcons(page, manifestURL, icons) {
  const links = await page
    .locator('link[rel$="icon"]')
    .evaluateAll((nodes) => nodes.map(({ rel, sizes, href }) => [rel, sizes.value, href]))
  for (const { purpose = 'any', sizes, src } of icons)
    links.push([purpose, sizes, new URL(src, manifestURL).href])
  const expected = { 'apple-touch-icon': [180, 167, 152], icon: [48], any: [192, 512], maskable: [512] }
  const seen = new Set()
  for (const [kind, sizes] of Object.entries(expected)) {
    for (const size of sizes) {
      const url = links.find(([role, dims]) => role === kind && dims === size + 'x' + size)?.[2]
      assert(url?.startsWith(base + 'icons/') && !seen.has(url), 'Missing or shared ' + kind + ' ' + size)
      seen.add(url)
      const [response, icon] = await Promise.all([
        page.waitForResponse(url),
        page.evaluate(async (src) => {
          // Inspect the same bytes the browser decodes. Some Chromium builds
          // return an empty body when DevTools rereads a cached response.
          const blob = await (await fetch(src)).blob()
          const bitmap = await createImageBitmap(blob)
          const { width, height } = bitmap
          bitmap.close()
          const png = new DataView(await blob.arrayBuffer())
          // PNG type 2 is RGB. A tRNS chunk could still add transparency.
          let transparent = false
          for (let i = 8; i < png.byteLength; i += png.getUint32(i) + 12) {
            if (png.getUint32(i + 4) === 0x74524e53) transparent = true
          }
          return { width, height, type: blob.type, colour: png.getUint8(25), transparent }
        }, url),
      ])
      assert(response.ok() && response.fromServiceWorker(), url)
      assert.deepEqual(
        icon,
        { width: size, height: size, type: 'image/png', colour: 2, transparent: false },
        url,
      )
    }
  }
  console.log('PASS Offline icons • Apple touch, favicon, regular and maskable RGB PNGs')
}

const server = await preview({ base: '/Rakettiliiga/', preview: { host: '127.0.0.1', port: 4280 } })
const base = server.resolvedUrls.local[0]
let context
try {
  // Incognito profiles always fail Chromium's installation eligibility check.
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    executablePath:
      process.env.CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader'],
    viewport: { width: 720, height: 405 },
  })
  const page = context.pages()[0]
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Page.enable')

  // Simulate another Pages project and an older build sharing the same origin.
  const old = 'rakettiliiga:' + encodeURIComponent(base) + ':old'
  const other = 'rakettiliiga:' + encodeURIComponent(new URL('/other/', base).href) + ':old'
  await page.goto(base + 'notices.txt')
  await page.evaluate(
    async ([old, other]) => {
      await caches.open(old)
      const sibling = await caches.open(other)
      await sibling.put('/other/data', new Response('keep'))
    },
    [old, other],
  )
  await page.goto(base + '?playtest')
  // The registration can become active before the browser delivers
  // controllerchange to this document. Wait for the page to be controlled.
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  assert.equal(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state),
    'activated',
  )
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL), base + 'sw.js')
  const manifest = await cdp.send('Page.getAppManifest')
  assert.equal(manifest.url, base + 'manifest.webmanifest')
  assert.deepEqual(
    manifest.errors.filter((e) => e.critical),
    [],
  )
  const app = JSON.parse(manifest.data)
  assert.equal(app.display, 'fullscreen')
  for (const key of ['start_url', 'scope']) assert.equal(new URL(app[key], manifest.url).href, base)
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, [])
  console.log('PASS Installability • Chromium, fullscreen manifest and Pages subpath')

  // Same server, different origin. Neither this request nor the download may be intercepted.
  const outside = base.replace('127.0.0.1', 'localhost') + 'notices.txt'
  const [external] = await Promise.all([
    page.waitForResponse(outside),
    page.evaluate((url) => fetch(url, { mode: 'no-cors' }).then((res) => res.type), outside),
  ])
  assert.equal(external.fromServiceWorker(), false)
  const names = await page.evaluate(() => caches.keys())
  assert(!names.includes(old))
  assert(names.includes(other))
  assert.equal(await page.evaluate(async () => (await caches.match('/other/data')).text()), 'keep')
  const files = await page.evaluate(
    async (name) => {
      const cache = await caches.open(name)
      return (await cache.keys()).map((request) => request.url)
    },
    names.find((name) => name !== other),
  )
  assert(files.length > 0 && files.every((url) => url.startsWith(base)))
  assert(!files.includes(base + 'Rakettiliiga.html'))
  const tab = await context.newPage()
  // Let Chromium finish parsing the inline game before closing its tab.
  const download = await tab.goto(base + 'Rakettiliiga.html', { waitUntil: 'domcontentloaded' })
  assert(download.ok())
  assert.equal(download.fromServiceWorker(), false)
  await tab.close()
  console.log('PASS Isolation • neighbouring origin, project cache and standalone HTML')

  // Observe the actual game mix without changing playback or generating a test tone.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } })
    Object.defineProperty(navigator, 'standalone', { value: true })
    const create = AudioContext.prototype.createDynamicsCompressor
    AudioContext.prototype.createDynamicsCompressor = function () {
      const limiter = create.call(this)
      window.meter = limiter.connect(this.createAnalyser())
      return limiter
    }
  })
  await cdp.send('Network.clearBrowserCache')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await context.setOffline(true)
  const models = readdirSync('dist/models').filter((name) => name.endsWith('.glb'))
  const sounds = files.filter((path) => path.endsWith('.mp3'))
  assert.equal(sounds.length, 1)
  const missing = new Set([...sounds, ...models.map((name) => base + 'models/' + name)])
  page.on('response', (res) => {
    if (res.ok() && res.fromServiceWorker()) missing.delete(res.url())
  })
  const launch = await page.reload()
  assert(launch.fromServiceWorker())
  // A cache miss must fail. navigator.onLine is only a network adapter hint.
  const connected = await page.evaluate(() =>
    fetch('./notices.txt?uncached').then(
      () => true,
      () => false,
    ),
  )
  assert.equal(connected, false)
  await page.waitForFunction(() => window.playtest && !document.getElementById('loading'))
  assert.deepEqual([...missing], [])
  await checkOfflineIcons(page, manifest.url, app.icons)
  assert.equal(await page.locator('[data-do="install"]').count(), 0)
  await page.locator('[data-do="practice"]').click()
  await page.mouse.move(350, 218)
  await page.mouse.down()
  await page.waitForFunction(() => window.meter?.context.state === 'running')
  assert.equal(await page.evaluate(() => navigator.audioSession.type), 'playback')
  // Suspend the real audio graph, then emulate the additional WebKit
  // "interrupted" state until resume is called. No touch should be needed
  // to continue a session that already has permission to produce sound.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.waitForFunction(() => window.meter.context.state === 'suspended')
  await page.evaluate(() => {
    const ctx = window.meter.context
    Object.defineProperty(ctx, 'state', { configurable: true, value: 'interrupted' })
    ctx.resume = function () {
      delete this.state
      delete this.resume
      return this.resume()
    }
    window.dispatchEvent(new Event('pageshow'))
  })
  await page.waitForFunction(() => window.meter.context.state === 'running', null, { timeout: 5000 })
  const drive = await page.evaluate(() => {
    window.playtest.frames(42)
    return window.playtest.state()
  })
  assert.equal(drive.vehicles.length, models.length)
  assert(drive.players[0].speed > 25)
  await page.waitForFunction(
    () => {
      const samples = new Float32Array(window.meter.fftSize)
      window.meter.getFloatTimeDomainData(samples)
      return samples.some((sample) => Math.abs(sample) > 0.001)
    },
    null,
    { polling: 60 },
  )
  const goals = await page.evaluate(() => {
    window.playtest.frames(126, false)
    return window.playtest.state().goals
  })
  assert.equal(goals, 1)
  assert.deepEqual(errors, [])
  console.log(
    'PASS Offline launch • all ' + models.length + ' cars, audio after interruption, boost and a goal',
  )
} finally {
  await context?.close()
  await server.close()
}
