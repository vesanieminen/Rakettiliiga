// The build fills these two values from the finished Pages release. Resolve
// every path relative to the registration so project subdirectories work too.
const version = '__REVISION__'
const release = /* RELEASE_FILES */ []
const scope = self.registration.scope
const page = new URL('./index.html', scope).href
const files = new Map(release.map(([path, integrity]) => [new URL(path, scope).href, integrity]))
const prefix = 'rakettiliiga:' + encodeURIComponent(scope) + ':'
const current = prefix + version

async function install() {
  const cache = await caches.open(current)
  try {
    // One atomic batch. Integrity also catches stale files during a rollout
    // and servers returning a 200 HTML fallback for a missing asset.
    const requests = Array.from(
      files,
      ([url, integrity]) =>
        new Request(url, { integrity, cache: 'reload', mode: 'same-origin', redirect: 'error' }),
    )
    await cache.addAll(requests)
  } catch (error) {
    await caches.delete(current)
    throw error
  }
  // Existing sessions have already loaded the complete game. Each window
  // decides when it is safe to reload its own document.
  await self.skipWaiting()
}
self.addEventListener('install', (event) => event.waitUntil(install()))

self.addEventListener('message', (event) => {
  if (event.data === 'rakettiliiga:version')
    event.source?.postMessage({ type: 'rakettiliiga:version', version })
})

async function activate() {
  const names = await caches.keys()
  const old = names.filter((name) => name.startsWith(prefix) && name !== current)
  await Promise.all(old.map((name) => caches.delete(name)))
  await self.clients.claim()
}
self.addEventListener('activate', (event) => event.waitUntil(activate()))

async function serve(key, request) {
  return (await caches.match(key, { cacheName: current })) ?? fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  // Preserve launch parameters in the address bar. Only the two document
  // aliases share a cache entry. Asset URLs must match the release exactly.
  if (request.mode === 'navigate') url.search = ''
  const key = url.href === scope || url.href === page ? page : request.url
  if (files.has(key)) event.respondWith(serve(key, request))
})
