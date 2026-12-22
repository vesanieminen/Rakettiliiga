import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Give each release its own bundle URL, then use the real build script to
// generate matching HTML, integrity digests and worker in a disposable copy.
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const next = (offset) => version.replace(/\d+$/, (patch) => String(Number(patch) + offset))
const html = readFileSync('dist/index.html', 'utf8')
const bundle = readdirSync('dist/assets').find((name) => name.endsWith('.js'))
const source = readFileSync(join('dist/assets', bundle), 'utf8')
assert(source.includes(version), 'Build the current package before testing updates')
const root = mkdtempSync(join(tmpdir(), 'rakettiliiga-'))
const index = join(root, 'dist/index.html')
let script = join(root, 'dist/assets', bundle)
function publish(tag) {
  const name = 'index-' + tag + '.js'
  const target = join(root, 'dist/assets', name)
  renameSync(script, target)
  script = target
  writeFileSync(script, source.replaceAll(version, tag))
  writeFileSync(index, html.replaceAll(bundle, name))
  execFileSync(process.execPath, [join(root, 'scripts/service-worker.mjs')])
}

let server, browser
try {
  for (const path of ['dist', 'scripts/service-worker.mjs', 'src/sw.js'])
    cpSync(path, join(root, path), { recursive: true })
  server = await preview({
    root,
    configFile: false,
    base: '/Rakettiliiga/',
    preview: { host: '127.0.0.1', port: 4281, headers: { 'Cache-Control': 'public, max-age=600' } },
  })
  const base = server.resolvedUrls.local[0]
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader'],
  })
  // Four complete game boots on software WebGL. Keep the menu at its usual
  // CSS size and reduce the resolution of the backing canvas.
  const context = await browser.newContext({ viewport: { width: 720, height: 405 }, deviceScaleFactor: 0.5 })
  context.setDefaultTimeout(60000)
  const errors = []
  let launches = 0
  context.on('page', (tab) => {
    tab.on('pageerror', (err) => errors.push(err.message))
    tab.on('framenavigated', (frame) => {
      if (frame === tab.mainFrame()) launches++
    })
  })
  async function home(tab, tag, count) {
    await tab.waitForFunction(
      (label) =>
        window.playtest?.state().screen === 'home' &&
        navigator.serviceWorker.controller?.state === 'activated' &&
        document.querySelector('.version')?.textContent.trim() === label,
      'v' + tag,
    )
    assert(await tab.locator('.version').isVisible())
    assert.equal(launches, count, 'Unexpected game reload')
  }
  const page = await context.newPage()
  await page.goto(base + '?playtest')
  await home(page, version, 1)

  // An edge cache still serving yesterday's HTML with a 200 response must
  // leave the installed release intact. Only the app initiates update checks.
  publish(next(1))
  const correct = readFileSync(index)
  writeFileSync(index, html)
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    registration.addEventListener('updatefound', () => (window.candidate = registration.installing), {
      once: true,
    })
    window.dispatchEvent(new Event('online'))
  })
  await page.waitForFunction(() => window.candidate?.state === 'redundant')
  await home(page, version, 1)
  writeFileSync(index, correct)
  const installed = await page.evaluate(async () =>
    (await fetch('./index.html', { cache: 'no-store' })).text(),
  )
  assert.equal(installed, html)
  console.log('PASS First install and failed update • one launch, previous release still available')

  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await home(page, next(1), 2)
  console.log('PASS Foreground update • automatic reload on the menu with the new version')

  const click = (action) => page.locator('[data-do="' + action + '"]').click()
  const advance = (n) =>
    page.evaluate((frames) => {
      window.playtest.frames(frames, false)
      return window.playtest.state()
    }, n)
  await click('matches')
  await click('solo')
  const rally = await advance(210)
  assert.equal(rally.mode, 'solo')
  assert.equal(rally.countdown, 0)
  publish(next(2))
  await page.evaluate(() => {
    window.previous = navigator.serviceWorker.controller
    window.dispatchEvent(new Event('online'))
  })
  await page.waitForFunction(
    () =>
      window.previous &&
      navigator.serviceWorker.controller !== window.previous &&
      navigator.serviceWorker.controller?.state === 'activated',
  )
  const continued = await advance(30)
  assert.equal(continued.screen, 'game')
  assert.equal(continued.mode, 'solo')
  assert(continued.clock < rally.clock)
  await click('pause')
  assert.equal((await advance(1)).screen, 'pause')
  assert.equal(launches, 2)
  await click('home')
  await home(page, next(2), 3)
  console.log('PASS Mid-match update • rally and pause survive, returning home refreshes once')

  await page.close()
  await context.setOffline(true)
  const offline = await context.newPage()
  const cdp = await context.newCDPSession(offline)
  await cdp.send('Network.clearBrowserCache')
  const response = await offline.goto(base + 'index.html?playtest')
  assert(response.fromServiceWorker())
  await home(offline, next(2), 4)
  assert.deepEqual(errors, [])
  console.log('PASS Offline relaunch • latest installed release without an HTTP cache')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(root, { force: true, recursive: true })
}
