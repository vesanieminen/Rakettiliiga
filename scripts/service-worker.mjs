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
  ...files('assets/', /\.(js|css|woff2?)$/),
  ...files('models/', /\.glb$/),
  ...files('icons/', /\.png$/),
].sort()

let size = 0
const entries = paths.map((path) => {
  const data = readFileSync(new URL(path, dist))
  size += data.length
  return ['./' + path, 'sha256-' + createHash('sha256').update(data).digest('base64')]
})
const release = JSON.stringify(entries)
const version = createHash('sha256').update(template).update(release).digest('hex')
const script = template.replace('__REVISION__', version).replace('/* RELEASE_FILES */ []', () => release)
writeFileSync(new URL('sw.js', dist), script)
console.log(`dist/sw.js  ${paths.length} offline files, ${(size / 1e6).toFixed(2)} MB`)
