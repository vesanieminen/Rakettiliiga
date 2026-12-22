type InstallPrompt = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
const root = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?(): void
}
const doc = document as Document & {
  webkitFullscreenElement?: Element
  webkitFullscreenEnabled?: boolean
  webkitExitFullscreen?(): void
}
const hosted = !document.getElementById('offline-assets') && /^https?:$/.test(location.protocol)
const appleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const inFullscreen = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement)
// Capture launch mode before the user enters native fullscreen, which also
// changes the display-mode media query in ordinary browser tabs.
const appWindow = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
const standalone = () => appWindow || (navigator as Navigator & { standalone?: boolean }).standalone

let prompt: InstallPrompt | undefined
let installed = false
export const canInstall = () => hosted && !installed && !standalone()
export const hasPrompt = () => !!prompt && canInstall()

function standard() {
  return doc.fullscreenEnabled !== false && typeof root.requestFullscreen === 'function'
}
function prefixed() {
  return doc.webkitFullscreenEnabled !== false && typeof root.webkitRequestFullscreen === 'function'
}
export function showFullscreen() {
  if (inFullscreen()) return true
  if (matchMedia('(display-mode: fullscreen)').matches) return false
  return standard() || prefixed() || canInstall()
}

// Call within the original tap. Waiting for audio or a frame loses the gesture
// on mobile. Older WebKit implementations signal errors via events only.
export async function toggleFullscreen() {
  try {
    if (doc.fullscreenElement) await doc.exitFullscreen()
    else if (doc.webkitFullscreenElement) await doc.webkitExitFullscreen!()
    else if (standard()) await root.requestFullscreen({ navigationUI: 'hide' })
    else if (prefixed()) await root.webkitRequestFullscreen!()
    else return false
    return true
  } catch {
    return false
  }
}

export function watchDisplay(refresh: () => void, failed: () => void) {
  document.addEventListener('fullscreenchange', refresh)
  document.addEventListener('webkitfullscreenchange', refresh)
  document.addEventListener('webkitfullscreenerror', failed)
  document.addEventListener('fullscreenerror', failed)
  if (!hosted || standalone()) return
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt = event as InstallPrompt
    refresh()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    prompt = undefined
    refresh()
  })
}

export async function requestInstall() {
  if (!prompt) return false
  const event = prompt
  prompt = undefined
  try {
    await event.prompt()
    return (await event.userChoice).outcome === 'accepted'
  } catch {
    return false
  }
}

export function installGuide() {
  if (!hosted)
    return 'Open <a href="https://vesanieminen.github.io/Rakettiliiga/" target="_blank" rel="noopener">the game website</a> to install Rakettiliiga.'
  if (installed) return 'Launch Rakettiliiga from its app icon to play without browser tabs.'
  if (standalone()) return 'You’re already in the app. Your device controls which system bars stay visible.'
  if (hasPrompt())
    return 'Install Rakettiliiga, then open its icon to play without browser tabs or an address bar.'
  if (appleMobile())
    return 'In Safari, tap <b>Share</b> and choose <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>. Open Rakettiliiga from its new icon.'
  if (/Android/i.test(navigator.userAgent))
    return 'In Chrome, open the <b>⋮ menu</b> and choose <b>Install app</b> or <b>Add to Home screen</b>. Select <b>Install</b>, then launch the game from its icon.'
  return 'In Chrome or Edge, choose <b>Install Rakettiliiga</b> in the address bar or browser menu. On Mac, use Safari’s <b>File → Add to Dock</b>. Open the app from its icon.'
}

export async function registerGame() {
  if (!import.meta.env.PROD || !hosted || !('serviceWorker' in navigator)) return
  // Storage policies can throw on access as well as reject registration.
  try {
    await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
  } catch (error) {
    console.warn('Offline play unavailable', error)
  }
}
