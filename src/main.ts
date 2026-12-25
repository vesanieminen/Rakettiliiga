import './style.css'
import './mobile.css'
import './display.css'
import './matches.css'
import './teamMenu.css'
import './camera.css'
import './garage.css'
import { cameraSettings, cameraMenu, syncCamera, changeCamera, setSlider } from './cameraSettings'
import { version } from '../package.json'
import { FrameRate } from './frameRate'
import { applyUpdate, registerGame } from './updates'
import {
  canInstall,
  hasPrompt,
  inFullscreen,
  installGuide,
  requestInstall,
  showFullscreen,
  toggleFullscreen,
  watchDisplay,
} from './display'
import { TouchPad } from './touch'
import { noticesUrl } from './assets'
import { Garage, modelIds, effectIds } from './garage'
import { Highlight } from './replay'
import { FINISHES, VEHICLES } from './vehicle'
import { Venues } from './venue'
import { World } from './world'
import {
  poll,
  gamepads,
  bindMouse,
  clearMouse,
  keyboardLayout,
  selectLayout,
  layouts,
  type Device,
} from './input'
import { Session, HZ, PAINT, TEAM, neutral, modeNames, defaults, type TeamSize } from './session'
import { difficulties } from './bots'
import { MatchSignals, finalSeconds, seconds } from './matchSignals'
import { teamMenu } from './teamMenu'
import { EFFECTS } from './celebration'
import { splitRects } from './positions'
import { atRammingSpeed, skidLevel } from './physics'
import {
  prepareAudio,
  listener,
  endMusic,
  previewGas,
  engine,
  soundOn,
  boostLevel,
  setBoostLevel,
  boostLevels,
  boostSounds,
  boostSound,
  setBoostSound,
  toggle,
  cue,
  signal,
  unlock,
  audioLocked,
  restoreAudio,
  suspendAudio,
  explosion,
} from './audio'

const ui = document.querySelector<HTMLElement>('#ui')!
const loading = document.getElementById('loading')!
const toast = document.getElementById('toast')!
const testing = navigator.webdriver && new URLSearchParams(location.search).has('playtest')
const venues = new Venues()
const touch = new TouchPad()
const coarsePointer = matchMedia('(any-pointer: coarse)')
const touchCapable = () => navigator.maxTouchPoints > 0 || coarsePointer.matches
function preferredDevice() {
  const pad = gamepads()[0]
  return pad ? 'pad' + pad.index : touchCapable() ? 'touch' : 'keys'
}
let audioPreview = 0
let contact: ReturnType<typeof listener> | undefined
const graphicsKey = 'rakettiliiga.graphics.v1'
const fpsKey = 'rakettiliiga.fps.v1'
const fpsBadge = document.getElementById('fps')!
const fpsValue = fpsBadge.querySelector('b')!
const frameRate = new FrameRate()
let high = true
try {
  high = localStorage.getItem(graphicsKey) !== 'performance'
  fpsBadge.hidden = localStorage.getItem(fpsKey) !== 'on'
} catch {}
const icons = {
  camera:
    '<path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.5" r="4.25"/>',
  graphics: '<path d="M3 4h18v13H3zM8 21h8m-4-4v4M3 14l5-6 4 5 3-3 6 6"/><circle cx="16" cy="7.5" r="1"/>',
  watch: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  magnet: '<path d="M4 4h5v9a3 3 0 0 0 6 0V4h5v9a8 8 0 0 1-16 0ZM4 8h5m6 0h5"/>',
  arenas: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
  solo: '<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3M10 3h4M9 12v1m6-1v1m-6 3h6M2 12v3m20-3v3"/>',
  garage: '<path d="M3 19V9l9-5 9 5v10M6 17v-6h12v6M6 14h12M6 17h12"/>',
  play: '<path d="M6 4l13 8-13 8z" fill="currentColor"/>',
  arrow: '<path d="M4 12h15m-7-7 7 7-7 7"/>',
  match:
    '<path d="M5 3l15 15M3 4l1 4 12 11 3-3L7 4zM14 20l6-6m-2 4 3 3M5 16l-2 4 4-1 4-4M14 8l4-4 3-1-1 4-4 4M3 14l7 7"/>',
  players:
    '<circle cx="9" cy="8" r="3.3"/><path d="M2 20v-1a7 5 0 0 1 14 0v1m0-15a3.3 3.3 0 0 1 0 6.5m2 3a5 5 0 0 1 4 5"/>',
  gamepad:
    '<path d="M6 6h12c2 0 3 2 4 8s-2 7-6 2H8c-4 5-7 4-6-2s2-8 4-8Z"/><path d="M6 11h4m-2-2v4m7-1v.15m3-2.2v.1"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3zm13 1 5 5m0-5-5 5"/>',
  fullscreen: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  restore: '<path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>',
  install: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  pause: '<path d="M8 6v12m8-12v12" stroke-width="4"/>',
  back: '<path d="M20 12H5m7-7-7 7 7 7"/>',
}
type Icon = keyof typeof icons
const svg = (name: Icon) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>'
const action = (id: string, label: string, icon?: Icon) =>
  '<button data-do="' +
  id +
  '" class="action">' +
  (icon ? svg(icon) : '') +
  label +
  (icon === 'back' ? '' : svg('arrow')) +
  '</button>'
const tool = (id: string, title: string, name: Icon, show = false) =>
  '<button class="tool ' +
  (show ? 'text' : '') +
  '" title="' +
  title +
  '" aria-label="' +
  title +
  '" data-do="' +
  id +
  '">' +
  svg(name) +
  (show ? title : '') +
  '</button>'
function choices(id: string, title: string, options: readonly string[], active: number) {
  return `<div class="sound-title" id="${id}-label">${title}</div>
    <div class="sound-levels" role="group" aria-labelledby="${id}-label">
      ${options.map((name, i) => `<button data-do="${id}${i}" aria-pressed="${i === active}">${name}</button>`).join('')}
    </div>`
}
function guide() {
  const mouse = keyboardLayout() === 0
  return [
    ['Action', 'PS / Xbox', layouts[keyboardLayout()]],
    ['Drive · reverse', 'R2 · L2 / RT · LT', 'W · S'],
    ['Steer · pitch in air', 'Left stick', 'A D · W S'],
    ['Jump · jump again', 'Cross / A', mouse ? 'Right click' : 'Space'],
    ['Boost', 'Circle / B', mouse ? 'Left click' : 'Shift'],
    ['Powerslide (hold)', 'Square / X', mouse ? 'Shift · X' : 'X'],
    ['Air roll (hold)', 'L2 / LT', mouse ? 'Shift + A/D · Q/E' : 'Q + A/D'],
    ['Orbit camera', 'Right stick', mouse ? 'Middle drag · Arrows' : 'Arrows'],
    ['Ball camera · spectator view', 'Triangle / Y', mouse ? 'Space' : 'E'],
    ['Magnet vs bots', 'D-pad right', 'M · Numpad 6'],
    ['Lob · reset car', 'D-pad up · down', 'T · R'],
    ['Reset ball', 'D-pad left', 'F'],
    ['Join · pause', 'Cross / A · Menu', 'Enter · Esc'],
    ['Skip replay', 'Cross · Square / A · X', mouse ? 'Right click · X' : 'Space · X'],
    ['Leave (hold)', 'Create / View', 'Backspace'],
  ]
}
const settings = { ...defaults }
const sizes = ['1v1', '2v2', '3v3', '4v4']
function matchMenu() {
  const size = settings.size
  const side = sizes[size - 1]
  const formation = [
    [85, 48],
    [76, 69],
    [46, 27],
    [38, 61],
  ]
  const teams = [0, 1]
    .map((team) => {
      const dots = formation.slice(0, size).map(
        ([x, y], i) =>
          `<g transform="translate(${x} ${i === 0 && size > 1 ? 30 : y})">
        <circle r="10" opacity=".14" fill="currentColor"/><circle r="5" fill="currentColor"/>
        <path d="M-1.5 -2 2 0 -1.5 2Z" fill="#062732" stroke="none"/></g>`,
      )
      return `<g style="color:${PAINT[team]}" transform="rotate(${team * 180} 135 48)">${dots.join('')}</g>`
    })
    .join('')
  const option = (mode: string, icon: Icon, label: string, detail: string, count: string) =>
    `<button data-do="${mode}" class="action match-option">${svg(icon)}<span>${label}<small>${detail}</small></span><b>${count}</b>${svg('arrow')}</button>`
  return `<div class="match-grid"><div class="match-actions">
    ${option(size === 1 ? 'solo' : 'teams', 'play', size === 1 ? 'Solo vs bot' : 'Play vs bots', size === 1 ? 'Take on one AI opponent.' : 'Join Mint. Bots fill open seats.', side)}
    ${option('spectate', 'watch', 'Spectate', 'Watch a bot match or jump in.', 2 * size + ' bots')}
    <div class="local-label">Local play</div>
    ${option('coop', 'players', 'Co-op vs bots', size > 2 ? 'Join with a friend. Bots fill gaps.' : 'Wait for a friend before kickoff.', sizes[Math.max(2, size) - 1])}
    ${option('match', 'match', 'Local versus', 'Play with friends, no bots.', '2–4P')}
    ${option('lineup', 'gamepad', 'Choose teams', 'Pick either side. Bots fill open spots.', side)}
    ${action('home', 'Back', 'back')}
    </div><div class="match-settings">
    <svg class="lineup" viewBox="0 0 270 96" aria-label="${side} lineup" role="img">
      <g stroke="currentColor" stroke-width="1" opacity=".32">
        <rect x="11" y="6" width="248" height="84" rx="18"/>
        <path d="M135 6v84M11 26h23v44H11m248-44h-23v44h23"/><circle cx="135" cy="48" r="20"/>
      </g>
      <path d="M8 36v24" stroke="var(--mint)" stroke-width="4"/><path d="M262 36v24" stroke="#ff896f" stroke-width="4"/>
      <circle cx="135" cy="48" r="4" fill="white"/>${teams}
    </svg>
    ${choices('size', 'Team size', sizes, size - 1)}
    ${choices('difficulty', 'Bot difficulty', difficulties, difficulties.indexOf(settings.difficulty))}
    <button class="magnet-switch" data-do="magnet" aria-pressed="${settings.magnet}">${svg('magnet')}Ball magnet <strong>${settings.magnet ? 'On' : 'Off'}</strong></button>
    <div class="magnet-note">Vs bots · Toggle with D-pad → or M</div>
    </div></div>`
}
let world: World, game: Session | undefined
// Preview a fixed kickoff so adjusting the camera never advances a paused match.
const previewSession = new Session('practice')
const previewDriver = previewSession.join('preview')!
let garage: Garage | undefined
// Remember the split garage assignments for this visit. Controller indices
// can change between browser sessions, so only the car choices persist.
const garageSlots = new Map<string, number>()
let signals = new MatchSignals()
let highlight: Highlight | undefined
let lineupFrom: 'matches' | 'pause' = 'matches'
type Screen =
  | 'arenas'
  | 'matches'
  | 'lineup'
  | 'garage'
  | 'home'
  | 'pause'
  | 'controls'
  | 'audio'
  | 'graphics'
  | 'camera'
  | 'credits'
  | 'install'
  | 'game'
  | 'result'
let screen: Screen = 'home',
  returnTo: Screen = 'home'
let focus = 0,
  owner = '',
  buttons: HTMLElement[] = []
let devices: Device[] = []
let accumulator = 0,
  quality = 1,
  avg = 16
let lastTime = 0,
  toastLeft = 0,
  hint = 0
function notice(msg: string) {
  toast.textContent = msg
  toastLeft = 1.8
}
function select(idx: number) {
  if (!buttons.length) return
  focus = (idx + buttons.length) % buttons.length
  buttons.forEach((b, i) => b.classList.toggle('selected', i === focus))
  buttons[focus].scrollIntoView?.({ block: 'nearest' })
}
function resumePlay() {
  endMusic()
  highlight = undefined
  if (game) {
    for (const p of game.drivers) p.controls = neutral()
    game.remaining = 0
    setScreen(game.ended ? 'result' : 'game')
  }
}
function hud() {
  touch.clear()
  if (!game) return
  const touchDriver = game.humans.find((p) => p.device === 'touch')
  if (highlight) {
    const { side, speed, scorer } = highlight.clip
    const team = side < 0 ? 0 : 1
    const match = game.mode !== 'practice' && !game.waiting
    const who = scorer ? game.label(scorer.seat, scorer.bot) : ''
    const own = match && scorer && scorer.team !== team
    ui.innerHTML = `<section class="reel" style="--label:${PAINT[match ? team : (scorer?.id ?? 0)]}">
      <div class="goal-title"><strong>${match ? TEAM[team] + ' scores' : 'Goal!'}</strong>${match ? '<span>' + game.scores.join(' – ') + '</span>' : ''}</div>
      <div class="replay-title"><i></i>Instant replay</div>
      <div class="reel-stats">${who ? '<strong>' + who + (own ? ' · Own goal' : '') + '</strong>' : ''}${Math.round(speed * 3.6)} km/h</div>
      <button data-do="skip">${touchDriver ? '' : '<b>A</b> / <b>X</b> '}Skip</button>
      <div class="reel-line"></div>
    </section>`
    return
  }
  const n = game.humans.length,
    rects = splitRects(n, innerWidth, innerHeight)
  ui.innerHTML =
    '<section class="game ' +
    (n > 1 ? 'split' : '') +
    '">' +
    (n ? game.humans : [undefined])
      .map((p, i) => {
        const r = rects[i],
          match = game!.mode !== 'practice'
        const tags = game!.drivers
          .filter((d) => d !== p)
          .map(
            (d) =>
              '<div class="tag" hidden style="--label:' +
              PAINT[match ? d.team : d.car.id] +
              '">' +
              game!.label(d.seat, d.bot) +
              '</div>',
          )
          .join('')
        if (!p)
          return `<div class="cell audience">${tags}
          <div class="live-badge"><i></i>Live <span>${sizes[game!.size - 1]} · ${game!.settings.difficulty}</span></div>
          <div class="view-controls">
            <button data-do="view">${svg('watch')}<span>Broadcast</span><small>△ / Y</small></button>
            <button data-do="join">${svg('gamepad')}${game!.settings.chooseTeams ? 'Join match' : 'Join Mint'} <small>✕ / A</small></button>
          </div></div>`
        const name = game!.label(p.seat, false)
        return (
          '<div class="cell' +
          (match && r.left > 0 && !r.top ? ' top-right' : '') +
          '" style="left:' +
          r.left +
          'px;top:' +
          r.top +
          'px;width:' +
          r.w +
          'px;height:' +
          r.h +
          'px;--paint:' +
          PAINT[match ? p.team : p.car.id] +
          '"><div class="name">' +
          name +
          ' <span></span><i hidden>2nd jump</i></div><div class="magnet-on" hidden>' +
          svg('magnet') +
          'Magnet</div><div class="speed"><b></b><span>KM/H</span><div class="boost"><label><svg viewBox="0 0 24 24"><path fill="currentColor" d="M14 2 4 14h7l-2 8 11-13h-7z"/></svg>BOOST</label><i></i><div class="gauge"></div></div></div><div class="arrow"></div><div class="impact-label"></div>' +
          tags +
          '</div>'
        )
      })
      .join('') +
    '<div class="timebar"></div><div class="banner"></div><div class="status"></div><button class="unlock" data-do="unlock" hidden>Enable sound</button><button class="pause" aria-label="Pause" data-do="pause">' +
    svg('pause') +
    '</button></section>'
  if (touchDriver) {
    const field = ui.querySelector<HTMLElement>('.game')!
    field.classList.add('touch-game')
    field.classList.toggle('practice', game.mode === 'practice')
    touch.mount(field, game.mode === 'practice', game.againstBots)
  }
}
function fullscreenTool() {
  if (!showFullscreen()) return ''
  return inFullscreen()
    ? tool('fullscreen', 'Exit fullscreen', 'restore')
    : tool('fullscreen', 'Fullscreen', 'fullscreen')
}

function fullscreenFailed() {
  if (screen !== 'home' && screen !== 'pause') return
  if (inFullscreen()) return notice('Use your browser’s exit fullscreen control')
  returnTo = screen
  setScreen('install')
}

function refreshDisplay() {
  if (!buttons.length || (screen !== 'home' && screen !== 'pause' && screen !== 'install')) return
  const selected = buttons[focus]?.dataset.do
  if (screen === 'install' && !canInstall()) {
    setScreen(returnTo)
    return
  }
  setScreen(screen)
  const index = buttons.findIndex((b) => b.dataset.do === selected)
  if (index >= 0) select(index)
}

function setScreen(s: Screen) {
  if (screen !== s) frameRate.reset()
  screen = s
  fpsBadge.dataset.screen = s
  clearMouse()
  if (s !== 'game') {
    touch.clear()
    audioPreview = 0
    engine()
    endMusic()
  }
  if (s === 'camera') {
    toast.textContent = ''
    ui.innerHTML = cameraMenu()
    syncCamera(ui)
    buttons = Array.from(ui.querySelectorAll<HTMLElement>('button,input'))
    select(0)
    return
  }
  if (s === 'arenas') {
    ui.innerHTML = venues.markup()
    buttons = []
    return
  }
  if (s === 'garage' && garage) {
    ui.innerHTML = garage.markup(venues.name)
    garage.layout()
    buttons = []
    return
  }
  if (s === 'game') {
    hud()
    buttons = []
    return
  }
  if (s === 'lineup' && game) {
    ui.innerHTML = teamMenu(game, lineupFrom === 'pause')
    buttons = []
    return
  }
  if (s === 'home') {
    applyUpdate()
    highlight = undefined
    game = undefined
    contact = undefined
    owner = ''
    quality = 1
    hint = 0
    toast.textContent = ''
    ui.innerHTML = `<section class="home">
      <div class="location"><span class="flag"></span>${venues.name.toUpperCase()}<span class="country">&nbsp; / &nbsp; ${venues.active === 6 ? 'SPACE' : 'FINLAND'}</span></div>
      <div class="home-menu">
        <h1 aria-label="Rakettiliiga">RAKETTI<span>LIIGA<svg viewBox="0 0 96 40"><path d="M0 39 16 1h16L16 39zm23 0L39 1h16L39 39zm23 0L62 1h15L61 39Z"/><circle cx="85" cy="11" r="10"/></svg></span></h1>
        <div class="home-actions">${action('practice', 'Free play', 'play')}${action('matches', 'Play match', 'match')}${action('garage', 'Garage', 'garage')}${action('arenas', 'Arenas', 'arenas')}</div>
        <small>${svg('players')}1–4 players &nbsp;·&nbsp; Local split screen</small>
      </div>
      <nav class="tools">${tool('controls', 'Controls', 'gamepad', true)}${tool('graphics', 'Graphics', 'graphics', true)}${tool('camera', 'Camera settings', 'camera')}${tool('audio', 'Sound settings', soundOn() ? 'sound' : 'muted')}${fullscreenTool()}</nav>
      <div class="under"><button class="link" data-do="credits">Credits</button>
        ${canInstall() ? `<button class="link install-link" data-do="install">${svg('install')}Install app</button>` : ''}
        <span class="version" aria-label="Game version ${version}">v${version}</span>
      </div>
      <div class="badge"><div><strong>${VEHICLES[modelIds[0]].name}</strong><small>${VEHICLES[modelIds[0]].subtitle}</small></div></div>
    </section>`
  } else {
    let title = '',
      content = '',
      kicker = 'Rakettiliiga'
    if (s === 'matches') {
      kicker = venues.name + ' · 3 minutes · Sudden death on ties'
      title = 'Play match'
      content = matchMenu()
    }
    if (s === 'install') {
      kicker = 'Rakettiliiga'
      title = canInstall() ? 'Play as an app' : 'Fullscreen'
      content =
        `<div class="install-copy">${installGuide()}</div>` +
        (hasPrompt() ? action('promptInstall', 'Install app', 'install') : '') +
        action('back', 'Back', 'back')
    }
    if (s === 'graphics') {
      title = 'Graphics'
      kicker = 'Settings'
      content =
        '<div class="sound-options">' +
        choices('detail', 'Rendering quality', ['Performance', 'High detail'], Number(high)) +
        '<div class="detail-note"><b>' +
        (high ? 'High detail' : 'Performance') +
        '</b><p>' +
        (high
          ? 'Clear coat, textured surfaces, real-time shadows and arena reflections. Uses more GPU power.'
          : 'Lighter lighting and effects for smoother play on laptops, mobile and split screen.') +
        '</p></div>' +
        choices('fps', 'FPS counter', ['Off', 'On'], Number(!fpsBadge.hidden)) +
        '</div>' +
        '<p>Both modes adjust resolution as you play. Settings save on this device.</p>' +
        action('back', 'Back', 'back')
    }
    if (s === 'audio') {
      title = 'Sound'
      kicker = 'Settings'
      content =
        `<button data-do="master" class="action master-sound" aria-pressed="${soundOn()}">
          ${svg(soundOn() ? 'sound' : 'muted')}Game audio <strong>${soundOn() ? 'On' : 'Off'}</strong>
        </button>
        <div class="sound-options">
          ${choices('volume', 'Turbo boost volume', boostLevels, boostLevel())}
          ${choices('timbre', 'Boost sound', boostSounds, boostSound())}
          <button data-do="testSound" class="listen" ${soundOn() && boostLevel() ? '' : 'disabled'}>${svg('play')} Preview boost</button>
        </div>` + action('back', 'Back', 'back')
    }
    if (s === 'controls') {
      title = 'Controls'
      content =
        choices('layout', 'Desktop controls', layouts, keyboardLayout()) +
        (touchCapable()
          ? '<p><b>Touch controls</b> · Drag the left stick to steer. Push up to drive or pull down to reverse. Hold Slide while steering to drift. In the air, use the stick to pitch and turn, or hold Roll to spin. Drag the field to look around. Tap Cam to track the ball.</p><p>Hold the stick forward and tap Jump twice to flip forward. For extra height, keep the stick centred and use Drive to accelerate. Hold Boost to fly. In Free play, Lob sets up a shot, Ball centres the ball and Reset returns your car.</p>'
          : '') +
        '<div class="guide">' +
        guide()
          .map((row, i) => row.map((t) => (i ? '<span>' + t + '</span>' : '<b>' + t + '</b>')).join(''))
          .join('') +
        '</div><p>Tap Jump for a short hop or hold for a higher launch. Jump again within two seconds. Falling off a wall or the ceiling gives no extra jump. Left and right turn the nose around the vertical axis. Hold L2 / LT to roll. Push forward or pull back to pitch. Tap Jump again with the stick centred for extra height or hold a direction to flip that way. Hold forward or W through both jumps for a front flip. Push against the flip or click the left stick to brake the rotation. Pull back and boost to fly. Carry speed up walls and keep boosting across the ceiling. Release boost to drop.</p><p>Hold Square / X to swing the tail out. In the air, steer to turn or hold L2 / LT and steer to roll. A direct hit at gold speed (119 km/h) demolishes the slower rival for 2.5 seconds. Equal speeds destroy both cars. Teammates are safe. Join during play with a spare controller. Gold bolts in the four corners fill the tank and return after 8 seconds. Blue bolts halfway along each side wall add 12% boost and return after 4 seconds. Free play has unlimited boost and no opponents.</p><p>In bot matches, press D-pad right, M or the Magnet button to pull the ball from up to 54 m away. Press again to switch off. When spectating, use Triangle / Y or the ball camera key to cycle views and Cross / A or Enter to take the wheel.</p>' +
        action('back', 'Back', 'back')
    }
    if (s === 'credits') {
      title = 'Credits'
      content =
        '<p>Rakettiliiga · A noncommercial car-soccer game.</p><p><a target="_blank" rel="noopener" href="https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847">2026 Tesla Model Y Performance</a> by BloxBloger, <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>. Adapted via <a target="_blank" rel="noopener" href="https://github.com/vesanieminen/showroom/blob/main/ASSETS.md">Showroom</a>. Simplified meshes, separate wheel pivots, custom paint, lights and boost effects.</p><p>Model 3 by Ameer Studio, Model S by 3D Hawk, Model X by jokergamer, Roadster by metarex.4d and Semi by Oleksii Rozumnyi. Adapted from CC BY 4.0 models via CyberUI. Cybertruck by CyberUI contributors under the MIT licence. The Cybercab and 2026 Roadster Rocket were modelled for this game.</p><p>Built with Three.js. Barlow typefaces by Jeremy Tribby. Independent project, unaffiliated with Tesla. <a target="_blank" rel="noopener" href="' +
        noticesUrl +
        '">Asset licences</a></p>' +
        action('back', 'Back', 'back')
    }
    if (s === 'pause' && game) {
      const p = game.humans.find((p) => p.device === owner) || game.humans[0]
      title = 'Paused'
      kicker =
        (p ? 'P' + (p.seat + 1) : 'Spectating') +
        ' · ' +
        (game.againstBots ? sizes[game.size - 1] + ' · ' + game.settings.difficulty : modeNames[game.mode])
      content =
        action('resume', 'Resume', 'play') +
        (p
          ? action('garage', 'Garage', 'garage')
          : action('join', game.settings.chooseTeams ? 'Join match' : 'Join Mint', 'gamepad')) +
        (game.settings.chooseTeams && !highlight ? action('lineup', 'Choose teams', 'players') : '') +
        action('arenas', 'Arenas', 'arenas') +
        action('controls', 'Controls', 'gamepad') +
        action('audio', 'Sound settings', soundOn() ? 'sound' : 'muted') +
        action('graphics', 'Graphics', 'graphics') +
        action('camera', 'Camera settings', 'camera') +
        action('restart', 'Restart session') +
        (p
          ? action(
              'leave',
              game.mode === 'teams' && game.humans.length === 1 ? 'Spectate' : 'Leave as P' + (p.seat + 1),
            )
          : '') +
        action('home', 'End session') +
        `<div class="pause-tools">${fullscreenTool()}</div>`
    }
    if (s === 'result' && game) {
      kicker = 'Full time · ' + game.scores.join(' – ')
      const won = game.scores[0] > game.scores[1]
      title =
        game.mode === 'solo'
          ? won
            ? 'You win'
            : 'Bot wins'
          : game.mode === 'coop'
            ? won
              ? 'Team victory'
              : 'Bots win'
            : TEAM[won ? 0 : 1] + ' wins'
      content = action('restart', 'Rematch', 'match') + action('home', 'Main menu', 'back')
    }
    ui.innerHTML =
      '<section class="shade"><div class="panel ' +
      (s === 'matches'
        ? 'match-panel'
        : s === 'controls'
          ? 'help'
          : s === 'audio' || s === 'graphics'
            ? 'sound-panel'
            : s === 'install'
              ? 'install-panel'
              : '') +
      '">' +
      (s === 'install' && canInstall() ? '<img src="./icons/volley-192.png" alt="">' : '') +
      '<div class="kicker">' +
      kicker +
      '</div><h2>' +
      title +
      '</h2>' +
      content +
      '</div></section>'
  }
  buttons = Array.from(ui.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
  select(
    s === 'audio'
      ? boostLevel() + 1
      : s === 'graphics'
        ? Number(high)
        : s === 'controls'
          ? keyboardLayout()
          : 0,
  )
  if (s === 'controls' || s === 'credits') ui.querySelector('.panel')!.scrollTop = 0
}
function start(session: Session, device?: string) {
  highlight = undefined
  signals = new MatchSignals()
  game = session
  contact = listener(game)
  if (device) game.join(device, garageSlots.get(device))
  accumulator = 0
  hint = 6
  toast.textContent = ''
  setScreen('game')
}
function leave(id: string) {
  if (!game) return
  const p = game.drivers.find((p) => p.device === id)
  if (!p) return
  const seat = p.seat
  game.leave(id)
  notice('P' + (seat + 1) + ' left')
  if (screen === 'lineup') {
    if (owner === id) owner = game.humans[0]?.device ?? ''
    setScreen('lineup')
  } else if (!game.humans.length && !game.spectating) {
    garage = undefined
    setScreen('home')
  } else if (screen === 'game') hud()
  else if (garage && game.humans.length) {
    if (owner === id) owner = game.humans[0].device
    garage.remove(id)
    if (garage.finished) garage = undefined
    setScreen(garage ? 'garage' : 'pause')
  } else if (owner === id) {
    owner = game.humans[0]?.device ?? ''
    garage = undefined
    setScreen('game')
  }
}
function garageAction(which: string, seat: number) {
  if (!garage) return
  if (garage.done.has(seat) && which !== 'edit') return
  unlock()
  cue('press')
  if (which === 'apply' || which === 'cancel') {
    garage.finish(seat, which === 'apply')
    if (!garage.split || garage.finished) {
      garage = undefined
      setScreen(returnTo)
      return
    }
  } else {
    garage.change(which, seat)
    if (garage.previewAge[seat] === 0) explosion(garage.effects[seat], 0.6)
  }
  if (garage.split) garage.refresh(seat)
  else setScreen('garage')
}
function joinTeam(device: string, side?: number) {
  if (!game) return
  const player = game.join(device, garageSlots.get(device), side)
  if (!player) {
    notice(
      side !== undefined && game.drivers.every((p) => p.team !== side || !p.bot)
        ? TEAM[side] + ' is full'
        : 'All local spots are taken',
    )
    return
  }
  garageSlots.set(device, player.seat)
  owner ||= device
  cue('join')
  if (screen === 'lineup') {
    toast.textContent = ''
    setScreen('lineup')
  } else {
    setScreen('game')
    notice('P' + (player.seat + 1) + ' joined ' + TEAM[player.team])
  }
}
function chooseSide(device: string, side: number) {
  if (!game || game.humans.some((p) => p.device === device && p.team === side)) return
  if (game.switchTeam(device, side)) {
    toast.textContent = ''
    cue('move')
    setScreen('lineup')
  } else notice(TEAM[side] + ' is full')
}
function command(which: string, id = '') {
  unlock()
  if (!document.hidden && screen !== 'audio') cue('press')
  if (screen === 'camera' && which !== 'back') return changeCamera(ui, which)
  if (which === 'arenas') {
    returnTo = screen
    toast.textContent = ''
    venues.preview = venues.active
    setScreen('arenas')
    return
  }
  if (screen === 'arenas' && which.startsWith('venue')) {
    if (which === 'venueApply' || which === 'venueBack') {
      if (which === 'venueApply') venues.apply()
      setScreen(returnTo)
    } else {
      if (which === 'venuePrev' || which === 'venueNext') venues.move(which === 'venueNext' ? 1 : -1)
      else venues.preview = Number(which.slice(5))
      setScreen('arenas')
    }
    return
  }
  if (which === 'garage') {
    returnTo = screen
    toast.textContent = ''
    if (game) garage = new Garage(game.humans.map((p) => ({ seat: p.seat, device: p.device })))
    else {
      garage = Garage.lobby(id || preferredDevice(), gamepads().map((p) => 'pad' + p.index))
      garageSlots.clear()
      for (const p of garage.players) garageSlots.set(p.device, p.seat)
    }
    setScreen('garage')
    return
  }
  if (which === 'skip' && highlight) return resumePlay()
  if (which === 'lineup') {
    toast.textContent = ''
    lineupFrom = screen === 'matches' ? 'matches' : 'pause'
    if (lineupFrom === 'matches') {
      game = new Session('teams', { ...settings, chooseTeams: true })
      owner = id || preferredDevice()
      const host = game.join(owner, garageSlots.get(owner))!
      garageSlots.set(owner, host.seat)
    }
    return setScreen('lineup')
  }
  if (screen === 'lineup' && game) {
    if (which === 'teamBack') {
      toast.textContent = ''
      if (lineupFrom === 'matches') {
        game = undefined
        owner = ''
      }
      setScreen(lineupFrom)
      select(buttons.findIndex((b) => b.dataset.do === 'lineup'))
    } else if (which === 'kickoff') {
      if (lineupFrom === 'matches') start(game)
      else setScreen('game')
    } else if (which === 'joinKeys') joinTeam('keys')
    else if (which.startsWith('move')) {
      const p = game.humans.find((p) => p.seat === Number(which.slice(4)))
      if (p) chooseSide(p.device, 1 - p.team)
    }
    return
  }
  if (which === 'matches') setScreen('matches')
  if (screen === 'matches' && /^(size|difficulty|magnet)/.test(which)) {
    const index = Number(which.slice(-1))
    if (which.startsWith('size')) settings.size = (index + 1) as TeamSize
    else if (which.startsWith('difficulty')) settings.difficulty = difficulties[index]
    else settings.magnet = !settings.magnet
    setScreen('matches')
    select(buttons.findIndex((b) => b.dataset.do === which))
    return
  }
  if (which === 'spectate') return start(new Session('teams', settings))
  if (which === 'view' && game?.spectating) game.cycleView()
  if (which === 'join' && game?.spectating) {
    const device = id || preferredDevice()
    if (game.settings.chooseTeams) return joinTeam(device)
    game.join(device, garageSlots.get(device))
    setScreen('game')
    return
  }
  if (which === 'practice' || which === 'match' || which === 'solo' || which === 'coop' || which === 'teams')
    return start(new Session(which, settings), id || preferredDevice())
  if (which === 'pause' && game) {
    owner = id || game.humans[0]?.device || ''
    for (const p of game.drivers) p.controls = neutral()
    setScreen('pause')
  }
  if (screen === 'graphics' && (which === 'detail0' || which === 'detail1')) {
    high = which === 'detail1'
    quality = 1
    avg = 16
    try {
      localStorage.setItem(graphicsKey, high ? 'high' : 'performance')
    } catch {}
    setScreen('graphics')
    return
  }
  if (screen === 'graphics' && (which === 'fps0' || which === 'fps1')) {
    fpsBadge.hidden = which === 'fps0'
    frameRate.reset()
    fpsValue.textContent = '–'
    try {
      localStorage.setItem(fpsKey, fpsBadge.hidden ? 'off' : 'on')
    } catch {}
    setScreen('graphics')
    select(buttons.findIndex((b) => b.dataset.do === which))
    return
  }
  if (screen === 'controls' && (which === 'layout0' || which === 'layout1')) {
    selectLayout(Number(which.slice(-1)))
    setScreen('controls')
    return
  }
  if (
    which === 'camera' ||
    which === 'graphics' ||
    which === 'controls' ||
    which === 'credits' ||
    which === 'audio' ||
    which === 'install'
  ) {
    returnTo = screen
    setScreen(which)
  }
  if (which === 'fullscreen') {
    void toggleFullscreen().then((ok) => {
      if (!ok) fullscreenFailed()
    })
  }
  if (which === 'promptInstall') {
    void requestInstall().then((accepted) => {
      if (screen !== 'install') return
      setScreen(accepted ? returnTo : 'install')
    })
  }
  if (screen === 'audio' && which === 'master') {
    toggle()
    setScreen('audio')
    select(0)
  }
  if (screen === 'audio' && /^(volume|timbre|testSound)/.test(which)) {
    if (which !== 'testSound') {
      const index = Number(which.slice(6))
      if (which.startsWith('timbre')) setBoostSound(index)
      else setBoostLevel(index)
      setScreen('audio')
      select(buttons.findIndex((button) => button.dataset.do === which))
    }
    if (boostLevel() && soundOn()) audioPreview = 0.95
  }
  if (which === 'resume') setScreen('game')
  if (which === 'leave') {
    leave(owner)
    if (game) setScreen('game')
  }
  if (which === 'back') setScreen(returnTo)
  if (which === 'home') setScreen('home')
  if (which === 'restart' && game) start(game.rematch())
}
ui.addEventListener('input', (e) => {
  if (screen === 'camera' && e.target instanceof HTMLInputElement) setSlider(ui, e.target)
})
ui.addEventListener('focusin', (e) => {
  if (screen === 'camera' && e.target instanceof HTMLElement && buttons.includes(e.target))
    select(buttons.indexOf(e.target))
})
ui.addEventListener('pointerdown', (e) => {
  const view = (e.target as HTMLElement).closest<HTMLElement>('.view-car')
  if (view && e.button === 0) view.setPointerCapture(e.pointerId)
})
ui.addEventListener('pointermove', (e) => {
  if (garage && e.buttons === 1) {
    const view = (e.target as HTMLElement).closest<HTMLElement>('[data-view]')
    if (view || !garage.split)
      garage.angles[view ? Number(view.dataset.view) : garage.seat] += e.movementX * 0.013
  }
  if (e.pointerType === 'touch') return
  // Replacing a menu fires pointerover even for a parked mouse. Only real
  // pointer motion should take selection away from the controller.
  if (!e.movementX && !e.movementY) return
  const target = (e.target as HTMLElement).closest<HTMLElement>('button,input')
  if (target && buttons.includes(target) && buttons[focus] !== target) select(buttons.indexOf(target))
})
ui.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
  if (target && garage) {
    const bay = target.closest<HTMLElement>('[data-bay]')
    return garageAction(target.dataset.do!, bay ? Number(bay.dataset.bay) : garage.seat)
  }
  if (target?.dataset.do === 'preset' && (e.target as HTMLElement).matches('i:first-child'))
    return changeCamera(ui, 'preset', -1)
  if (target) command(target.dataset.do!)
})
watchDisplay(refreshDisplay, fullscreenFailed)
bindMouse(
  () => screen === 'game' && !!game && (game.spectating || game.humans.some((p) => p.device === 'keys')),
)
window.addEventListener('keydown', unlock)
window.addEventListener('touchend', unlock, { passive: true })
window.addEventListener('pointerdown', unlock)
window.addEventListener('resize', () => {
  if (screen === 'game') hud()
})
function pauseIfPlaying() {
  if (screen === 'game') command('pause')
}
window.addEventListener('blur', pauseIfPlaying)
window.addEventListener('focus', restoreAudio)
window.addEventListener('pageshow', restoreAudio)
window.addEventListener('pagehide', suspendAudio)
document.addEventListener('visibilitychange', () => {
  frameRate.reset()
  if (document.hidden) {
    pauseIfPlaying()
    suspendAudio()
  } else restoreAudio()
})
function readDevices(dt: number) {
  devices = poll(dt)
  if (screen === 'camera') previewDriver.orbitX = previewDriver.orbitY = 0
  const pad = devices.find((d) => d.id.startsWith('pad'))
  if (game && touchCapable()) {
    // Keep the car and score when the browser exposes a controller or the
    // last controller disconnects. Extra pads still join with Cross / A.
    const to = pad?.id ?? 'touch'
    const humans = game.humans
    const from = humans.find((p) => (pad ? p.device === 'touch' : p.device.startsWith('pad')))
    if (from && !humans.some((p) => p.device === to)) {
      if (owner === from.device) owner = to
      const editor = garage?.players.find((p) => p.device === from.device)
      if (editor) editor.device = to
      from.device = to
      from.controls = neutral()
      from.orbitX = from.orbitY = 0
      if (screen === 'game') hud()
      if (screen === 'lineup') setScreen('lineup')
      if (garage?.split) garage.refresh(from.seat)
    }
    if (!pad) {
      const driver = humans.find((p) => p.device === 'touch')
      if (driver) devices.unshift(touch.read(driver.car.grounded))
    }
  }
  if (game) {
    for (const p of [...game.humans]) {
      if (!devices.some((d) => d.id === p.device) || devices.find((d) => d.id === p.device)?.exit)
        leave(p.device)
    }
  } else if (garage?.players.length) {
    const gone = garage.players.filter((p) => !devices.some((d) => d.id === p.device && !d.exit))
    if (gone.length) {
      for (const p of gone) garage.remove(p.device)
      if (!garage.players.length || garage.finished) garage = undefined
      setScreen(garage ? 'garage' : 'home')
      return
    }
  }
  if (screen === 'lineup' && game) {
    let startPressed = false
    let joining = false
    for (const d of devices) {
      if (d.exit) continue
      const p = game.humans.find((p) => p.device === d.id)
      if (d.back || (d.id === 'keys' && d.menu)) {
        if (d.id === owner || !game.humans.length || (d.id === 'keys' && !p)) return command('teamBack')
        if (p) leave(d.id)
      } else if (!p && (d.launch || d.side)) {
        joinTeam(d.id, d.joinSide)
        joining = true
      } else if (p && d.side) chooseSide(d.id, Number(d.side > 0))
      else if (p && (d.launch || d.menu)) startPressed = true
    }
    if (startPressed && !joining) command('kickoff')
    return
  }
  for (const d of devices) {
    if (screen === 'camera') {
      if (d.back || d.menu) return command('back')
      if (d.nav) select(focus + d.nav)
      const current = buttons[focus]
      if (current instanceof HTMLInputElement) {
        if (d.side) {
          if (d.side > 0) current.stepUp()
          else current.stepDown()
          setSlider(ui, current)
        }
      } else if (d.side && current.closest('.cam-scroll')) changeCamera(ui, current.dataset.do!, d.side)
      else if (d.launch || d.input.jump) return command(current.dataset.do!)
      if (d.id !== 'keys' && (d.x || d.y)) {
        previewDriver.orbitX = d.x
        previewDriver.orbitY = d.y
      }
      continue
    }
    if (screen === 'arenas') {
      if (d.launch || d.input.jump) return command('venueApply')
      if (d.back || d.menu) return command('venueBack')
      const move = d.side || d.nav || d.model
      if (move) {
        venues.move(move)
        cue('move')
        setScreen('arenas')
      }
      continue
    }
    if (screen === 'garage' && garage) {
      const seat = garage.seatFor(d.id)
      if (seat === undefined) continue
      const confirm = d.launch || (d.input.jump && d.id === 'keys')
      if (garage.done.has(seat)) {
        if (confirm || d.back) garageAction('edit', seat)
        continue
      }
      if (confirm || d.back || d.menu) {
        garageAction(confirm ? 'apply' : 'cancel', seat)
        if (!garage) return
        continue
      }
      if (d.nav && !garage.players.length) garageAction('seat' + ((seat + d.nav + 4) % 4), seat)
      if (d.model) garageAction(d.model === 1 ? 'modelNext' : 'modelPrev', seat)
      if (d.effect) garageAction(d.effect === 1 ? 'effectNext' : 'effectPrev', seat)
      if (d.extra) garageAction('preview', seat)
      if (VEHICLES[garage.models[seat]].file === 'newroadster' && (d.id === 'keys' ? d.lob : d.tracker))
        garageAction('jets', seat)
      if (d.side)
        garageAction('paint' + ((garage.draft[seat] + FINISHES.length + d.side) % FINISHES.length), seat)
      if (d.id !== 'keys') garage.angles[seat] += d.x * dt * 3
      continue
    }
    if (screen !== 'game' || !game) {
      if (screen === 'matches' && d.side && (focus <= 2 || buttons[focus]?.dataset.do === 'lineup')) {
        const previous = focus
        const min = buttons[focus].dataset.do === 'coop' ? 2 : 1
        const count = sizes.length - min + 1
        const current = Math.max(min, settings.size) - min
        command('size' + (min - 1 + ((current + d.side + count) % count)))
        select(previous)
        return
      }
      if (
        (screen === 'audio' || screen === 'graphics' || screen === 'controls' || screen === 'matches') &&
        d.side &&
        buttons[focus]?.closest('.sound-levels')
      ) {
        const adjacent = buttons[focus + d.side]
        if (adjacent?.parentElement === buttons[focus].parentElement) command(adjacent.dataset.do!)
        return
      }
      if (d.nav && (screen === 'controls' || screen === 'credits'))
        ui.querySelector('.panel')!.scrollBy(0, d.nav * 135)
      else if (d.nav) {
        // Treat each segmented setting as a single D-pad row.
        let next = focus + d.nav
        if (screen === 'audio' || screen === 'graphics' || screen === 'controls' || screen === 'matches') {
          const row = buttons[focus]?.closest('.sound-levels')
          if (row) while (buttons[next]?.parentElement === row) next += d.nav
          const current = buttons[next]
            ?.closest('.sound-levels')
            ?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
          if (current) next = buttons.indexOf(current)
        }
        select(next)
        cue('move')
      }
      if (d.launch || (d.input.jump && d.id === 'keys')) {
        const button = buttons[focus]
        if (button) command(button.dataset.do!, d.id)
        return
      }
      if (d.back || d.menu) {
        if (screen === 'matches') command('home')
        else if (
          screen === 'controls' ||
          screen === 'credits' ||
          screen === 'graphics' ||
          screen === 'audio' ||
          screen === 'install'
        )
          command('back')
        else if (screen === 'pause') command('resume')
        else if (d.menu && screen === 'home') command('practice', d.id)
        return
      }
      continue
    }
    if (highlight) {
      if (d.launch || d.extra || d.input.jump) {
        resumePlay()
        return
      }
      if (d.menu) {
        command('pause', d.id)
        return
      }
      continue
    }
    if (game.spectating) {
      if (d.menu) return command('pause')
      if (d.launch && game.settings.chooseTeams) {
        joinTeam(d.id, d.joinSide)
        continue
      }
      // Keep reading other pads when several spectators join on the same frame.
      if (d.launch) command('join', d.id)
      else if (d.tracker || d.model || d.side) game.cycleView(d.model || d.side || 1)
      continue
    }
    const p = game.drivers.find((p) => p.device === d.id)
    if (!p) {
      if (d.launch || (d.menu && d.id !== 'keys')) {
        if (game.settings.chooseTeams) {
          joinTeam(d.id, d.joinSide)
          continue
        }
        const joined = game.join(d.id, garageSlots.get(d.id))
        if (joined) {
          hud()
          notice('P' + (joined.seat + 1) + ' joined')
          cue('join')
        } else notice(game.againstBots ? 'All teammate seats are taken' : 'Four players already connected')
      } else if (d.menu && d.id === 'keys') command('pause')
      continue
    }
    if (d.menu) {
      command('pause', d.id)
      return
    }
    if (d.tracker) p.tracking = !p.tracking
    if (d.magnet && game.againstBots) {
      game.toggleMagnet(p)
      cue(p.magnet ? 'magnetOn' : 'magnetOff')
      notice(game.label(p.seat, false) + ' · Magnet ' + (p.magnet ? 'on' : 'off'))
    }
    if (d.car || d.ball || d.lob) game.practiceAction(p, d.car ? 'car' : d.ball ? 'ball' : 'lob')
    d.input.jump ||= p.controls.jump
    p.controls = d.input
    p.orbitX = d.x
    p.orbitY = d.y
  }
}
function set(el: Element, s: string) {
  if (el.textContent !== s) el.textContent = s
}
function updateHUD(g: Session, views: ReturnType<World['draw']>) {
  ui.querySelector<HTMLElement>('.unlock')!.hidden = !audioLocked()
  const time = seconds(g.clock)
  const banner = ui.querySelector<HTMLElement>('.banner')!
  const lights = String(seconds(g.countdown))
  if (banner.dataset.lights !== lights) banner.dataset.lights = lights
  set(
    banner,
    g.remaining
      ? g.message
      : g.countdown > 0
        ? lights
        : g.overtime
          ? 'Overtime'
          : '',
  )
  const board = ui.querySelector('.timebar')!
  if (g.mode !== 'practice') {
    const left = finalSeconds(g)
    const label =
      '<b>' +
      g.scores[0] +
      '</b>' +
      Math.floor(time / 60) +
      ':' +
      String(time % 60).padStart(2, '0') +
      '<b>' +
      g.scores[1] +
      '</b>' +
      (left ? '<span class="final-seconds" aria-hidden="true">' + left + '</span>' : '')
    if (board.innerHTML !== label) board.innerHTML = label
  }
  const stat = ui.querySelector('.status')!
  const humans = g.humans
  const keyboard = humans[0]?.device === 'keys'
  const join =
    'Cross / A to join' + (!humans.some((p) => p.device === 'keys') ? ' · Enter for keyboard' : '')
  let tips = ''
  if (g.waiting)
    tips =
      (g.againstBots ? sizes[g.size - 1] + ' · Waiting for teammate' : 'Waiting for a rival') + ' · ' + join
  else if (g.settings.chooseTeams) {
    if (!g.spectating && hint > 0) tips = sizes[g.size - 1] + ' · Attack the other team’s goal'
    else if (!g.spectating && humans.length < Math.min(4, 2 * g.size))
      tips = 'Hold ← Mint / → Coral + Cross / A to join'
  } else if (g.mode === 'teams') {
    if (!g.spectating && hint > 0)
      tips = sizes[g.size - 1] + ' · Attack the coral goal · ' + (keyboard ? 'M' : 'D-pad →') + ' magnet'
    else if (!g.spectating && humans.length < g.size) tips = join
  } else if (g.againstBots) {
    if (g.mode === 'solo')
      tips = hint > 0 ? '1v1 · Attack the coral goal' : 'Add teammate for 2v2 · ' + join
    else if (hint > 0) tips = '2v2 · Attack the coral goal'
  } else if (humans.length < 4) {
    tips =
      hint > 0 && g.mode === 'practice'
        ? keyboard
          ? keyboardLayout() === 0
            ? 'WASD drive · Right click jump · Left click boost · Space ball cam'
            : 'WASD drive · Space jump · Shift boost · T lob · Esc help'
          : 'RT drive · Cross / A jump · Circle / B boost · ↑ lob'
        : join
  }
  const finger = humans.find((p) => p.device === 'touch')
  if (finger) {
    touch.update(!finger.car.grounded, finger.tracking, finger.car.airJump, finger.magnet)
    if (g.waiting) tips = 'Waiting for player 2 · Connect a keyboard or two controllers'
    else if (hint > 0 && g.mode === 'practice') tips = 'Drag to look around'
    else if (hint > 0 && g.againstBots) tips = 'Attack the ' + TEAM[1 - finger.team].toLowerCase() + ' goal'
    else tips = ''
  }
  set(stat, tips)
  ui.querySelectorAll<HTMLElement>('.cell').forEach((el, i) => {
    el.querySelectorAll<HTMLElement>('.tag').forEach((tag, j) => {
      const loc = views[i].tags[j]
      tag.hidden = !loc
      if (loc) {
        tag.style.left = loc.x + '%'
        tag.style.top = loc.y + '%'
      }
    })
    const p = humans[i]
    if (!p) {
      set(
        el.querySelector('[data-do="view"] span')!,
        g.follow < 0 ? 'Broadcast' : 'Follow · ' + g.label(g.follow, true),
      )
      return
    }
    el.querySelector<HTMLElement>('.magnet-on')!.hidden = !p.magnet || p.car.respawn > 0
    set(
      el.querySelector('.name span')!,
      (g.mode === 'practice' ? 'FREE PLAY' : TEAM[p.team].toUpperCase()) +
        (p.tracking ? ' · BALL CAM' : ''),
    )
    el.querySelector<HTMLElement>('.name i')!.hidden = !p.car.airJump || p.car.respawn > 0
    const speed = el.querySelector<HTMLElement>('.speed')!
    set(speed.querySelector('b')!, String(Math.round(p.car.vel.length() * 3.6)))
    set(speed.querySelector('i')!, g.mode === 'practice' ? '∞' : String(Math.round(p.charge * 100)))
    speed.style.setProperty('--charge', String(p.charge))
    speed.classList.toggle('low', p.charge <= 0.2)
    const impact = el.querySelector<HTMLElement>('.impact-label')!
    const victim = g.drivers.find((d) => d.car.demolishedBy === p.car.id && d.car.respawn > 1)
    const back = p.car.respawn
    el.classList.toggle('out', back > 0)
    speed.classList.toggle('fast', atRammingSpeed(p.car))
    set(
      impact,
      back
        ? 'Demolished · Back in ' + (Math.ceil(back * 10 - 1e-8) / 10).toFixed(1) + ' s'
        : victim
          ? 'Demolished ' + g.label(victim.seat, victim.bot)
          : '',
    )
    const angle = views[i].arrow,
      arrow = el.querySelector<HTMLElement>('.arrow')!
    set(arrow, angle == null ? '' : '➤')
    if (angle != null) {
      arrow.style.left = 50 + 42 * Math.cos(angle) + '%'
      arrow.style.top = 50 + 37 * Math.sin(angle) + '%'
      arrow.style.transform = 'translate(-50%,-50%) rotate(' + angle + 'rad)'
    }
  })
}
function update(dt: number) {
  if (toastLeft > 0) {
    toastLeft -= dt
    if (toastLeft <= 0) toast.textContent = ''
  }
  readDevices(dt)
  if (audioPreview > 0) {
    audioPreview = Math.max(0, audioPreview - dt)
    previewGas(0, audioPreview ? 1 : 0, 0)
  }
  if (garage) {
    const jets = garage.advance(dt)
    previewGas(jets?.lift ?? 0, jets?.rear ?? 0, jets?.yaw ?? 0)
  }
  if (game && screen === 'game') {
    if (highlight) {
      const wasLive = highlight.live
      const oldAge = highlight.age
      highlight.time += dt
      if (!highlight.live && (wasLive || oldAge < 0) && highlight.age >= 0)
        explosion(highlight.effect, 0.65)
      if (highlight.done) resumePlay()
      return
    }
    const prevGoals = game.goals,
      prevPickups = game.pickups
    hint -= dt
    accumulator += dt
    while (accumulator + 1e-10 >= 1 / HZ) {
      game.tick(1 / HZ, contact)
      accumulator -= 1 / HZ
      if (game.goals !== prevGoals && game.goalClip) {
        const { scorer } = game.goalClip
        highlight = new Highlight(
          game.goalClip,
          scorer?.bot ? scorer.id % EFFECTS.length : effectIds[scorer?.seat ?? 0],
        )
        engine()
        explosion(highlight.effect, 1, true)
        accumulator = 0
        hud()
        return
      }
    }
    const sound = signals.update(game)
    if (sound) signal(sound)
    if (prevPickups !== game.pickups) cue('refill')
    if (game.ended) setScreen('result')
    else engine(game)
  }
}
function paint(dt: number) {
  const browse = screen === 'arenas'
  world.setArena(browse ? venues.preview : venues.active, high)
  const views = world.draw(
    screen === 'camera' ? previewSession : garage || browse ? undefined : game,
    dt,
    quality,
    garage,
    garage || browse || screen === 'camera' ? undefined : highlight,
    browse,
    screen === 'camera',
  )
  if (game && screen === 'game') {
    if (highlight) {
      const reel = ui.querySelector<HTMLElement>('.reel')!
      reel.classList.toggle('live', highlight.live)
      reel.style.setProperty('--progress', String(highlight.progress))
    } else updateHUD(game, views)
  }
}
function frame(time: number) {
  const ms = lastTime ? time - lastTime : 16.67
  lastTime = time
  avg = avg * 0.955 + ms * 0.045
  const dt = Math.min(0.1, ms * 0.001)
  if (game && !testing) {
    if (avg > 27 && quality > 0.56) {
      quality = Math.max(0.56, quality - 0.12)
      avg = 18
    }
    if (avg < 17.5 && quality < 1) {
      quality = Math.min(1, quality + 0.08)
      avg = 21
    }
  }
  update(dt)
  paint(dt)
  if (!fpsBadge.hidden && !document.hidden) {
    const fps = frameRate.sample(time)
    if (fps !== undefined) set(fpsValue, String(fps))
  }
  requestAnimationFrame(frame)
}
async function boot() {
  world = new World(document.querySelector('canvas')!)
  await Promise.all([world.load(), document.fonts.ready, prepareAudio()])
  setScreen('home')
  paint(0.016)
  loading.remove()
  void registerGame(() => screen === 'home')
  if (testing) {
    Object.assign(window, {
      playtest: {
        frames: (n = 1, draw = true) => {
          for (let i = 0; i < n; i++) update(1 / 60)
          if (draw) paint(Math.min(n / 60, 0.1))
        },
        draw: () => paint(0.016),
        state: () => ({
          screen,
          arena: venues.name,
          previewArena: venues.preview,
          high,
          graphics: world.stats(),
          cameraSettings,
          cameraPreview: screen === 'camera' ? world.cameraState(previewDriver.car) : undefined,
          layout: keyboardLayout(),
          garage: garage?.draft,
          garageAngles: garage?.angles,
          models: garage?.models ?? modelIds,
          effects: garage?.effects ?? effectIds,
          vehicles: VEHICLES.map((v) => v.name),
          pads: game?.fuel.times,
          pickups: game?.pickups,
          demolitions: game?.demolitions,
          replay: highlight && {
            live: highlight.live,
            age: highlight.age,
            effect: highlight.effect,
            scorer: highlight.clip.scorer?.id,
            ball: highlight.frame.ball.pos.toArray(),
          },
          mode: game?.mode,
          spectating: game?.spectating,
          follow: game?.follow,
          difficulty: game?.settings.difficulty,
          size: game?.size,
          scores: game?.scores,
          waiting: game?.waiting,
          countdown: game?.countdown,
          goals: game?.goals,
          hits: game?.hits,
          clock: game?.clock,
          ball: game?.ball.pos.toArray(),
          players:
            game?.drivers.map((p) => ({
              id: p.car.id,
              seat: p.seat,
              device: p.device,
              controls: p.controls,
              bot: p.bot,
              magnet: p.magnet,
              team: p.team,
              velocity: p.car.vel.toArray(),
              pos: p.car.pos.toArray(),
              rot: p.car.q.toArray(),
              attached: p.car.grounded,
              airJump: p.car.airJump,
              flip: p.car.flipTime,
              camera: world.cameraState(p.car),
              speed: p.car.vel.length(),
              tracking: p.tracking,
              charge: p.charge,
              respawn: p.car.respawn,
              skid: skidLevel(p.car, p.controls),
              jets: p.jets,
            })) || [],
        }),
      },
    })
  } else requestAnimationFrame(frame)
}
boot().catch((err) => {
  console.error(err)
  loading.querySelector('p')!.textContent =
    'Could not open Rakettiliiga. Check WebGL 2 and reload. ' + String(err)
})
