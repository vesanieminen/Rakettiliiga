import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { existsSync, mkdirSync } from 'node:fs'
import { preview } from 'vite'
export async function browserRun(
  test,
  auto = false,
  width = 1280,
  height = 720,
  standalone = false,
  mobile = false,
) {
  mkdirSync('test-results', { recursive: true })
  const server = await preview({ base: '/Rakettiliiga/', preview: { host: '127.0.0.1', port: 4278 } })
  let browser
  try {
    browser = await chromium.launch({
      executablePath:
        process.env.CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
      args: ['--enable-unsafe-swiftshader'],
    })
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
    const errors = []
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
        console.error(msg.text())
      }
    })
    page.on('response', (resp) => {
      if (resp.status() >= 400) errors.push(resp.url())
    })
    await page.addInitScript(() => {
      window.pads = []
      Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads })
    })
    // CI also opens the download directly from disk. Locally, the same network
    // isolation check can run on managed browsers that restrict file URLs.
    const base =
      standalone && process.env.OFFLINE_FILE_TEST === '1'
        ? pathToFileURL('dist/Tesla-League.html').href
        : server.resolvedUrls.local[0] + (standalone ? 'Tesla-League.html' : '')
    const documentUrl = base + (auto ? '' : '?playtest')
    if (standalone) {
      // The distributable may never fetch anything after its own HTML.
      await page.route(/^https?:/, (route) => {
        if (route.request().url() === documentUrl) return route.continue()
        errors.push('Unexpected request in standalone build: ' + route.request().url())
        return route.abort()
      })
    }
    await page.goto(documentUrl)
    await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 40000 })
    await page.evaluate(() => document.fonts.ready)
    const capture = async (name) =>
      page.screenshot({ path: 'test-results/' + name + '.png', timeout: 30000 })
    const frames = (n = 1, draw = true) =>
      page.evaluate(
        ([n, d]) => {
          window.playtest.frames(n, d)
          return window.playtest.state()
        },
        [n, draw],
      )
    const pad = (id, buttons = [], axes = [0, 0, 0, 0]) =>
      page.evaluate(
        ([id, buttons, axes]) => {
          window.pads[id] =
            buttons === null
              ? null
              : {
                  index: id,
                  id: 'Virtual Pad ' + id,
                  connected: true,
                  mapping: 'standard',
                  axes,
                  buttons: Array.from({ length: 17 }, (_, j) => ({
                    pressed: buttons.includes(j),
                    value: +buttons.includes(j),
                  })),
                }
        },
        [id, buttons, axes],
      )
    await test({ page, capture, frames, pad })
    if (errors.length) throw Error(errors.join('\n'))
  } finally {
    await browser?.close()
    await server.close()
  }
}
