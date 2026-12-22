import assert from 'node:assert/strict'
import { browserRun } from './browser.mjs'

await browserRun(
  async ({ frames, pad, page, capture }) => {
    const tick = (n = 1) => frames(n, false)
    const shot = async (name) => {
      await page.evaluate(() => window.playtest.draw())
      await capture(name)
    }
    async function press(b, player = 0) {
      await pad(player, [b])
      const result = await tick()
      await pad(player, [])
      await tick()
      return result
    }
    await capture('home')
    await press(13)
    await press(13)
    assert.equal((await press(0)).screen, 'garage')
    for (const name of [
      'Pearl White Multi-Coat',
      'Ultra Red',
      'Deep Blue',
      'Quicksilver',
      'Stealth Grey',
      'Solid Black',
      'Solar Gold',
    ]) {
      assert.equal(await page.locator('.swatches button[aria-pressed=true]').getAttribute('title'), name)
      if (name === 'Ultra Red') await shot('garage')
      await press(15)
    }
    await press(13)
    assert.equal((await press(15)).garage[1], 2)
    await press(0)
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rakettiliiga.colors.v1'))),
      [0, 2, 2, 6],
    )
    await page.locator('[data-do="garage"]').click()
    assert.equal((await tick()).garage[1], 2)
    await page.locator('[data-do="seat1"]').click()
    await page.locator('[data-do="paint1"]').click()
    await press(0)
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rakettiliiga.colors.v1'))),
      [0, 1, 2, 6],
    )
    console.log('PASS Garage • all finishes, per-seat selection, persistence')
    assert.equal((await press(0)).mode, 'practice')
    await shot('practice')
    await pad(0, [1])
    const drive = await frames(42)
    assert(drive.players[0].speed > 25)
    await capture('boost')
    const scored = await tick(94)
    assert.equal(scored.goals, 1)
    await pad(0, [])
    await tick()
    // Set up the practice lob and fly to meet it, using only gamepad inputs.
    await pad(0, [0, 12])
    const launch = await tick()
    assert(!launch.players[0].attached)
    await pad(0, [], [0, 1, 0, 0])
    await tick(16)
    await pad(0, [])
    await tick(4)
    await pad(0, [1])
    const fly = await frames(39)
    assert(fly.players[0].pos[1] > 5)
    await capture('lob')
    await pad(0, [])
    const volley = await tick(150)
    assert.equal(volley.goals, 2)
    console.log('PASS Free play • ground goal and aerial goal')
    await press(13)
    await pad(0, [1])
    let driveTime = 0
    let wall
    do {
      wall = await tick(3)
      driveTime += 3
    } while (wall.players[0].pos[1] < 10 && driveTime < 220)
    await frames(4)

    assert(wall.players[0].attached && wall.players[0].pos[1] > 3)
    await capture('wall')
    await frames(16)
    const ceiling = await frames(37)
    assert(ceiling.players[0].attached && ceiling.players[0].pos[1] > 27)
    await capture('ceiling')
    await pad(0, [0])
    const detach = await tick(8)
    assert(!detach.players[0].attached && detach.players[0].pos[1] < 26)
    console.log('PASS Climb • goal wall, ceiling ride, jump off')
    await pad(0, [])
    await tick()
    await press(13)
    await press(14)
    const fixed = await tick()
    await pad(0, [], [0, 0, 1, 0])
    const orbit = await frames(19)
    assert.deepEqual(orbit.players[0].rot, fixed.players[0].rot)
    await capture('orbit')
    await pad(0, [])
    await frames(30)
    assert.equal((await press(3)).players[0].tracking, true)
    const initial = await tick()
    for (let i = 1; i <= 3; i++) {
      const joined = await press(0, i)
      assert.equal(joined.players.length, i + 1)
      assert.deepEqual(joined.ball, initial.ball)
      assert(joined.players[0].pos.every((v, k) => Math.abs(v - initial.players[0].pos[k]) < 1e-8))
    }
    await pad(0, [1])
    await pad(1, [7], [0.3, 0, 0, 0])
    await pad(2, [0])
    await pad(3, [6])
    const four = await frames(28)
    assert.equal(four.players.length, 4)
    assert(
      four.players[0].speed > four.players[1].speed &&
        four.players[2].pos[1] > 2 &&
        four.players[3].pos[2] > 24,
    )
    assert.equal(await page.locator('.cell').count(), 4)
    assert.equal(await page.locator('.cell .tag').count(), 12)
    await capture('four')
    await pad(3, [8])
    const three = await frames(50)
    assert.deepEqual(
      three.players.map((p) => p.id),
      [0, 1, 2],
    )
    await capture('three')
    await pad(1, null)
    const two = await frames()
    assert.deepEqual(
      two.players.map((p) => p.id),
      [0, 2],
    )
    await capture('two')
    const rejoin = await press(0, 1)
    assert.deepEqual(
      rejoin.players.map((p) => p.id),
      [0, 2, 1],
    )
    await pad(1, null)
    await pad(2, null)
    await pad(3, null)
    await pad(0, [])
    assert.equal((await tick()).players.length, 1)
    console.log('PASS Splits • orbit, independent inputs, hold leave, disconnect, rejoin')
    assert.equal((await press(9)).screen, 'pause')
    await press(13)
    assert.equal((await press(0)).screen, 'garage')
    await press(15)
    assert.equal((await press(1)).screen, 'pause')
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rakettiliiga.colors.v1'))),
      [0, 1, 2, 6],
    )
    await page.locator('[data-do="home"]').click()
    await press(13)
    const waiting = await press(0)
    assert.equal(waiting.mode, 'match')
    await press(0, 1)
    await pad(0, [1])
    const live = await frames(230)
    assert(live.clock < 180 && live.players[0].charge < 1)
    await capture('match')
    const frozen = await press(9)
    assert.equal(frozen.screen, 'pause')
    assert.equal((await tick(80)).clock, frozen.clock)
    await press(9)
    await pad(0, null)
    await pad(1, null)
    assert.equal((await tick()).screen, 'home')
    console.log('PASS Match • two controllers, kickoff, limited boost, pause, last player leaves')
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('portrait')
    await page.locator('[data-do="garage"]').click()
    await shot('portrait-garage')
    await page.setViewportSize({ width: 844, height: 390 })
    await shot('compact-garage')
    await press(1)
    await shot('compact')
    await page.keyboard.press('Enter')
    const keys = await tick()
    assert.equal(keys.mode, 'practice')
    await page.keyboard.down('w')
    assert((await tick(40)).players[0].speed > 6)
    console.log('PASS Browser • production subpath, keyboard fallback, no load or WebGL errors')
  },
  false,
  1152,
  648,
)

// Exercise the browser's real animation loop without the stepped test driver.
await browserRun(
  async ({ page, pad, capture }) => {
    assert.equal(await page.evaluate(() => typeof window.playtest), 'undefined')
    await pad(0, [0])
    await page.waitForSelector('.cell')
    await pad(0, [1])
    await page.waitForFunction(() => Number(document.querySelector('.speed b')?.textContent) > 25)
    await capture('realtime')
    await pad(0, [9])
    await page.waitForSelector('[data-do="resume"]')
    console.log('PASS Real-time loop • controller starts, accelerates and pauses')
  },
  true,
  768,
  432,
)
