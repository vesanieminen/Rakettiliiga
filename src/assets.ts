// Only the self-contained HTML includes this payload. The hosted version can
// cache its ordinary asset files across visits.
const embedded = typeof document === 'undefined' ? null : document.getElementById('offline-assets')
const assets: { vehicles: Record<string, string>; notices: string; sound: string } | null = embedded
  ? JSON.parse(embedded.textContent!)
  : null

export const soundUrl = assets?.sound ?? new URL('./court.mp3', import.meta.url).href
export const vehicleUrl = (file: string) => assets?.vehicles[file] ?? './models/' + file + '.glb'
// A blob opens as readable text in a new tab, even from a local file.
export const noticesUrl = assets
  ? URL.createObjectURL(new Blob([assets.notices], { type: 'text/plain;charset=utf-8' }))
  : './notices.txt'
