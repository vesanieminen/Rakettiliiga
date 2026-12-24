import { modelIds, deviceName } from './garage'
import { PAINT, TEAM, type Driver, type Session } from './session'
import { VEHICLES } from './vehicle'

// Each row corresponds to a real kickoff lane, including the cars AI will drive.
export function teamMenu(game: Session, resume: boolean) {
  const size = game.size
  const humans = game.humans
  const full = humans.length === game.drivers.length
  const canJoin = humans.length < Math.min(4, 2 * size)
  const move = full ? 'Swap' : 'Move'
  const keyboard = humans.some((p) => p.device === 'keys')
  const joinKeys = keyboard ? '' : '<button data-do="joinKeys"><b>Enter</b> Join with keyboard</button>'
  const help = canJoin ? '<span><b>✕ / A</b> Join</span>' + joinKeys : '<span>All local spots taken</span>'
  const startKey = humans.some((p) => p.device.startsWith('pad')) ? '✕ / A' : keyboard ? 'Enter' : ''
  function row(p: Driver) {
    if (p.bot)
      return `<div class="ai-slot"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3M10 3h4M9 12v2m6-2v2M2 12v3m20-3v3"/></svg>Bot</div>`
    const name = 'P' + (p.seat + 1)
    return `<button data-do="move${p.seat}" aria-label="${move} ${name} to ${TEAM[1 - p.team]}">
      <b>${name}</b><span>${deviceName(p.device)}<small>${VEHICLES[modelIds[p.seat]].name.replace('Tesla ', '')}</small></span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>`
  }
  const sides = TEAM.map((name, team) => {
    const cars = game.drivers.filter((p) => p.team === team)
    const bots = cars.filter((p) => p.bot).length
    return `<section class="team-side" style="--side:${PAINT[team]}" aria-label="${name}">
      <header><h3>${name}</h3><span>${bots} bot${bots === 1 ? '' : 's'}</span></header>
      ${cars.map(row).join('')}</section>`
  })
  return `<section class="shade"><div class="panel team-panel">
    <div class="kicker">Local play · ${size}v${size} · ${game.settings.difficulty} bots</div>
    <h2>Choose teams</h2>
    <div class="team-sides">${sides.join('')}</div>
    <div class="team-help">
      <span><b>← →</b> ${full ? 'Swap sides' : 'Choose side'}</span>
      ${help}
    </div>
    <footer><button class="action" data-do="teamBack">${resume ? 'Pause menu' : 'Back'}</button>
    <button class="action selected" data-do="kickoff">${resume ? 'Resume' : 'Start match'} ${startKey ? '<small>' + startKey + '</small>' : ''}</button></footer>
    </div></section>`
}
