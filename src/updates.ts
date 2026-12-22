// The current document already contains a complete, playable game. A worker
// may replace its cache at any point, but only reload from the main menu.
let pending = false
let reloading = false

export function applyUpdate() {
  if (!pending || reloading || document.hidden) return
  reloading = true
  location.reload()
}

export async function registerGame(atMenu: () => boolean) {
  const release = document.documentElement.dataset.release
  if (!import.meta.env.PROD || !release || !('serviceWorker' in navigator)) return
  try {
    const workers = navigator.serviceWorker
    // Compare the actual document with its controller. This covers updates
    // that finish during boot or while a Home Screen app is suspended. The
    // first installation and subsequent offline launches need no reload.
    const compare = () => workers.controller?.postMessage('rakettiliiga:version')
    workers.addEventListener('message', (event) => {
      if (event.source !== workers.controller || event.data?.type !== 'rakettiliiga:version') return
      pending = event.data.version !== release
      if (atMenu()) applyUpdate()
    })
    workers.addEventListener('controllerchange', compare)
    compare()

    const registration = await workers.register('./sw.js', { scope: './', updateViaCache: 'none' })
    const check = () => {
      if (document.hidden || reloading) return
      compare()
      if (registration.active && !registration.installing) {
        // Keep playing the last verified release when offline or mid-rollout.
        void registration.update().catch(() => {})
      }
    }
    check()
    window.addEventListener('online', check)
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    window.setInterval(check, 15 * 60 * 1000)
  } catch (error) {
    console.warn('Offline play unavailable', error)
  }
}
