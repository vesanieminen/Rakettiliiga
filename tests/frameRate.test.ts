import assert from 'node:assert/strict'
import test from 'node:test'
import { FrameRate } from '../src/frameRate.ts'

test('FPS counts frame intervals per elapsed second, independent of simulation and viewport count', () => {
  const rate = new FrameRate()
  assert.equal(rate.sample(0), undefined)
  for (let i = 1; i < 30; i++) assert.equal(rate.sample((i * 500) / 30), undefined)
  assert.equal(rate.sample(500), 60)
  for (let i = 1; i < 60; i++) assert.equal(rate.sample(500 + (i * 500) / 60), undefined)
  assert.equal(rate.sample(1000), 120)
  // Long renders must be counted even though game time is capped at 100 ms.
  assert.equal(rate.sample(1200), undefined)
  assert.equal(rate.sample(1550), 4)
})

test('resetting the FPS sample drops the time spent in a background tab', () => {
  const rate = new FrameRate()
  rate.sample(70)
  rate.sample(200)
  rate.reset()
  assert.equal(rate.sample(18000), undefined)
  assert.equal(rate.sample(18500), 2)
})
