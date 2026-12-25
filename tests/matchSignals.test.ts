import test from 'node:test'
import assert from 'node:assert/strict'
import { MatchSignals, finalSeconds } from '../src/matchSignals.ts'
import { Session, HZ } from '../src/session.ts'

test('kickoff, final ten and overtime follow the clock, including pauses', () => {
  const g = new Session('match')
  const cues = new MatchSignals()
  g.join('a')
  assert.equal(cues.update(g), undefined)
  g.join('b')
  const heard = []
  for (let i = 0; i <= 3 * HZ; i++) {
    const sound = cues.update(g)
    if (sound) heard.push([i, sound])
    assert.equal(cues.update(g), undefined)
    if (i < 3 * HZ) g.tick(1 / HZ)
  }
  assert.deepEqual(heard, [
    [0, 'ready'],
    [HZ, 'ready'],
    [2 * HZ, 'ready'],
    [3 * HZ, 'go'],
  ])
  g.clock = 10.5
  const ticks = []
  while (!g.overtime) {
    const sound = cues.update(g)
    if (sound) ticks.push([finalSeconds(g), sound])
    g.tick(1 / HZ)
  }
  assert.deepEqual(
    ticks,
    Array.from({ length: 10 }, (_, i) => [10 - i, i < 7 ? 'tick' : 'urgent']),
  )
  assert.equal(cues.update(g), 'ready')
  assert.equal(finalSeconds(g), 0)
  g.countdown = 0
  assert.equal(cues.update(g), 'go')
  assert.equal(cues.update(g), undefined)
})

test('no repeat after a late goal and no clock sounds in practice or at full time', () => {
  const cues = new MatchSignals()
  const g = new Session('teams')
  g.countdown = 0
  g.clock = 2.2
  assert.equal(cues.update(g), 'urgent')
  g.restart()
  assert.equal(finalSeconds(g), 0)
  assert.equal(cues.update(g), 'ready')
  g.countdown = 0
  assert.equal(cues.update(g), 'go')
  assert.equal(cues.update(g), undefined)
  g.clock = 1.99
  assert.equal(cues.update(g), 'urgent')
  g.ended = true
  assert.equal(cues.update(g), undefined)
  const practice = new Session('practice')
  practice.clock = 1
  assert.equal(cues.update(practice), undefined)
  assert.equal(finalSeconds(practice), 0)
})
