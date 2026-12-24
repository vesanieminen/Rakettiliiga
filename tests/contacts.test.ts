import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnBall, spawnCar, step, type Contact, type Listener } from '../src/physics.ts'
import { Session, HZ, neutral } from '../src/session.ts'
import { bar, post, line } from '../src/goal.ts'

const dt = 1 / HZ

test('jump audio follows launches and landing, ignoring held or unavailable jumps', () => {
  const car = spawnCar(0),
    ball = spawnBall()
  const heard: Contact[] = []
  const record: Listener = (kind) => heard.push(kind)
  for (let i = 0; i < 320; i++)
    step([car], ball, [{ ...neutral(), jump: i < 6 || i === 13 || i === 21 }], dt, record)
  assert.deepEqual(heard, ['lift', 'flip', 'landing'])
  assert(car.grounded)
})

test('impact audio distinguishes the frame, back wall, grass and rolling', () => {
  const heard: Contact[] = []
  const record: Listener = (kind) => heard.push(kind)
  for (const [x, y] of [
    [post, 5],
    [0, bar],
    [40, 9],
  ]) {
    const ball = spawnBall()
    ball.pos.set(x, y, line - 1.85)
    ball.vel.z = 25
    step([], ball, [], dt, record)
  }
  const ball = spawnBall()
  ball.vel.y = -13
  step([], ball, [], dt, record)
  const rolling = spawnBall()
  rolling.vel.x = 10
  for (let i = 0; i < 200; i++) step([], rolling, [], dt, record)
  assert.deepEqual(heard, ['frame', 'frame', 'rebound', 'rebound'])
})

test('shot strength tracks closing speed and listening leaves the simulation unchanged', () => {
  const hits: number[] = []
  function run(speed: number, listen?: Listener) {
    const ball = spawnBall(),
      car = spawnCar(0)
    car.pos.z = 4.05
    car.vel.z = -speed
    for (let i = 0; i < 30; i++) step([car], ball, [neutral()], dt, listen)
    return { ball, car }
  }
  for (const speed of [8, 29]) {
    const withSound = run(speed, (kind, _, closing) => {
      if (kind === 'strike') hits.push(closing)
    })
    assert.deepEqual(withSound, run(speed))
  }
  assert.equal(hits.length, 2)
  assert(hits[0] > 2 && hits[0] < 14 && hits[1] > 20)
})

test('a head-on contact plays one impact, even for a double demolition', () => {
  for (const speed of [14, 36]) {
    const g = new Session('match')
    const a = g.join('a')!,
      b = g.join('b')!
    g.countdown = 0
    a.car.pos.set(0, 0.83, 2.4)
    b.car.pos.set(0, 0.83, -2.4)
    g.ball.pos.x = 18
    a.car.vel.z = -speed
    b.car.vel.z = speed
    a.controls.boost = b.controls.boost = speed === 36
    const events: Contact[] = []
    for (let i = 0; i < 6; i++) g.tick(dt, (kind) => events.push(kind))
    assert.deepEqual(events, [speed === 36 ? 'blast' : 'cars'])
    assert.equal(g.demolitions, speed === 36 ? 2 : 0)
  }
})
