import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, HZ } from '../src/session.ts'
import { Highlight } from '../src/replay.ts'

function advance(game: Session, ticks: number) {
  for (let n = 0; n < ticks; n++) game.tick(1 / HZ)
}

test('replay stores the last three seconds up to the exact goal, independently of kickoff', () => {
  const game = new Session('match')
  const mint = game.join('a')!
  game.join('b')
  advance(game, 8 * HZ)
  mint.controls.boost = true
  advance(game, 60)
  const pos = mint.car.pos.clone()
  game.leave('b')
  // An actual kickoff clears warm-up footage. Subsequent joins and departures keep the rally.
  game.join('b')
  advance(game, 8 * HZ)
  mint.controls.boost = true
  advance(game, 60)
  const visitor = game.join('c')!
  advance(game, 45)
  game.leave('c')
  for (let i = 0; i < 2 * HZ && !game.goals; i++) advance(game, 1)
  const clip = game.goalClip!
  assert.equal(clip.frames.length, HZ * 3 + 1)
  assert.equal(clip.side, -1)
  assert(clip.speed > 35)
  assert.equal(clip.scorer?.id, mint.car.id)
  assert(clip.frames.some((f) => f.cars.some((c) => c.id === visitor.car.id)))
  assert.deepEqual(clip.frames.find((f) => f.cars[0].pos.equals(pos))?.cars[0].boost, true)
  const reel = new Highlight(clip, 2)
  assert.equal(reel.final.cars.length, 2)
  assert(reel.final.ball.pos.z <= -65.8)
  assert.equal(game.ball.pos.z, 0)
  assert.equal(reel.live, true)
  assert.equal(reel.frame, reel.final)
  reel.time = 1.2
  assert(!reel.live)
  assert.equal(reel.frame, clip.frames[0])
  assert.equal(reel.frame.cars[0].boost, false)
  reel.time += reel.duration / 2
  assert.equal(reel.frame, clip.frames[180])
  const goal = reel.final.ball.pos.clone()
  advance(game, 8 * HZ)
  assert(reel.final.ball.pos.equals(goal))
  reel.time += reel.duration / 2 + 0.1
  assert(reel.age > 0 && !reel.done)
  assert.equal(reel.frame, reel.final)
  reel.time += 1.25
  assert(reel.done)
})

test('practice resets discard earlier footage and one-tick shots have a safe replay', () => {
  const game = new Session('practice')
  const driver = game.join('a')!
  advance(game, 4 * HZ)
  game.practiceAction(driver, 'ball')
  game.ball.pos.set(0, 3, 65.7)
  game.ball.vel.set(0, 0, 36)
  advance(game, 1)
  const reel = new Highlight(game.goalClip!, 0)
  assert.equal(reel.clip.frames.length, 1)
  assert.equal(reel.clip.scorer, undefined)
  assert.equal(reel.final.ball.pos.z > 65.8, true)
  for (let n = 0; n < 180; n++) {
    reel.time = n / 60
    assert.equal(reel.frame, reel.final)
  }
  assert(reel.done)
  assert.equal(game.goals, 1)
  assert.deepEqual(game.scores, [0, 0])
})
