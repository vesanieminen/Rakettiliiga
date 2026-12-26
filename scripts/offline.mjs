import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

// Package the exact same build as the Pages site. Inline modules run from
// file:// without a server provided they have no external imports.
const dist = new URL('../dist/', import.meta.url)
const read = (url) => readFileSync(new URL(url, dist), 'utf8')
const dataUri = (url, type) => `data:${type};base64,${readFileSync(new URL(url, dist)).toString('base64')}`

const page = read('index.html')
const script = page.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/)
const sheet = page.match(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/)
const chunks = readdirSync(new URL('assets/', dist)).filter((name) => name.endsWith('.js'))
if (!script || !sheet || chunks.length !== 1) {
  throw new Error('Offline packaging requires one bundled module and a stylesheet')
}

const css = read(sheet[1]).replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (original, _, path) => {
  if (path.startsWith('data:')) return original
  const font = path.match(/\.(woff2?)$/)
  if (!font) throw new Error(`Unhandled offline stylesheet asset: ${path}`)
  const url = new URL(path, new URL(sheet[1], dist))
  return `url("${dataUri(url, 'font/' + font[1])}")`
})
const sound = readdirSync(new URL('assets/', dist)).find((name) => name.endsWith('.mp3'))
if (!sound) throw Error('Game sound bank missing')
const assets = JSON.stringify({
  sound: dataUri('assets/' + sound, 'audio/mpeg'),
  vehicles: Object.fromEntries(
    readdirSync(new URL('models/', dist))
      .filter((name) => name.endsWith('.glb'))
      .map((name) => [name.slice(0, -4), dataUri('models/' + name, 'model/gltf-binary')]),
  ),
  notices: read('notices.txt'),
}).replaceAll('<', '\\u003c')
const js = read(script[1]).replace(/<\/script/gi, '<\\/script')

// Use replacement functions so dollar signs in the JS are copied verbatim.
const html = page
  .replace(/<link\b[^>]*rel="manifest"[^>]*>/, '')
  .replace(/href="(\.\/icons\/[^"]+\.png)"/g, (_, url) => `href="${dataUri(url, 'image/png')}"`)
  .replace(sheet[0], () => `<style>${css}</style>`)
  .replace(
    script[0],
    () =>
      `<script type="application/json" id="offline-assets">${assets}</script>\n` +
      `<script type="module">${js}</script>`,
  )
writeFileSync(new URL('Rakettiliiga.html', dist), html)
writeFileSync(new URL('Tesla-League.html', dist), html)
console.log(`dist/Tesla-League.html  ${(Buffer.byteLength(html) / 1e6).toFixed(2)} MB (offline)`)
