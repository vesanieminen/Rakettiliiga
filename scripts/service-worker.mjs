import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const template = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8')

// Include only files needed to install and play. The separate HTML download
// and social preview image would duplicate several MB on every phone.
function files(directory, pattern) {
  return readdirSync(new URL(directory, dist), { withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => directory + encodeURIComponent(entry.name))
}
const paths = [
  'index.html',
  'manifest.webmanifest',
  'notices.txt',
  ...files('assets/', /\.(js|css|woff2?|mp3)$/),
  ...files('models/', /\.glb$/),
  ...files('icons/', /\.png$/),
].sort()

// Give the document and worker the same release ID, even for an asset-only
// update. Normalise the marker so rebuilding an existing dist is repeatable.
const index = new URL('index.html', dist)
const marker = 'data-release=""'
const page = readFileSync(index, 'utf8').replace(/data-release="[^"]*"/, marker)
if (!page.includes(marker)) throw new Error('Missing game release marker')

const hash = (data) => createHash('sha256').update(data)
const integrity = (data) => 'sha256-' + hash(data).digest('base64')
let size = 0
const entries = paths.map((path) => {
  const data = path === 'index.html' ? page : readFileSync(new URL(path, dist))
  size += data.length
  return ['./' + path, integrity(data)]
})
const version = hash(template).update(JSON.stringify(entries)).digest('hex')
const html = page.replace(marker, `data-release="${version}"`)
writeFileSync(index, html)
entries.find(([file]) => file === './index.html')[1] = integrity(html)

const release = JSON.stringify(entries)
const script = template.replace('__REVISION__', version).replace('/* RELEASE_FILES */ []', () => release)
writeFileSync(new URL('sw.js', dist), script)
console.log(`dist/sw.js  ${paths.length} offline files, ${(size / 1e6).toFixed(2)} MB`)
