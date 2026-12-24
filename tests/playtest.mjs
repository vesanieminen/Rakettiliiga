import assert from 'node:assert/strict'
import { browserRun } from './browser.mjs'
import { testSound } from './sound.mjs'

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
    await testSound(page)
    const imageURL = await page.locator('meta[property="og:image"]').getAttribute('content')
    assert(imageURL.startsWith('https://vesanieminen.github.io/Rakettiliiga/social/'))
    assert.equal(await page.locator('meta[name="twitter:image"]').getAttribute('content'), imageURL)
    assert.deepEqual(
      await page.evaluate(async (url) => {
        const img = new Image()
        img.src = new URL(url).pathname
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }, imageURL),
      [1200, 630],
    )
    console.log('PASS Sharing • menu preview URL and dimensions')
    const soundChoice = () => page.locator('.sound-levels button[aria-pressed=true]').allTextContents()
    const click = (name) => page.locator('[data-do="' + name + '"]').click()
    await click('audio')
    assert.deepEqual(await soundChoice(), ['Low', 'Electric'])
    await capture('sound-settings')
    await press(15)
    await press(13)
    await press(15)
    assert.deepEqual(await soundChoice(), ['Medium', 'Pulse'])
    await press(1)
    await click('audio')
    assert.deepEqual(await soundChoice(), ['Medium', 'Pulse'])
    await click('volume0')
    assert(await page.locator('[data-do="testSound"]').isDisabled())
    assert.equal(await page.locator('[data-do="master"]').getAttribute('aria-pressed'), 'true')
    await click('volume1')
    await click('timbre1')
    await click('master')
    assert(await page.locator('[data-do="testSound"]').isDisabled())
    await click('master')
    await click('testSound')
    await tick(64)
    await click('back')
    console.log('PASS Settings • controller selection, boost preview, independent mute and saved choices')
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
    const names = (await tick()).vehicles
    assert.deepEqual(names, [
      'Tesla Model Y Performance',
      'Tesla Model 3',
      'Tesla Model S',
      'Tesla Model X',
      'Tesla Cybertruck',
      'Tesla Roadster',
      'Tesla Cybercab',
      'Tesla Semi',
      'Tesla Roadster Rocket',
    ])
    for (const [i, name] of names.entries()) {
      assert.equal(await page.locator('.vehicle-name').textContent(), name)
      if (i) await shot('car-' + i)
      if (name === 'Tesla Roadster Rocket') {
        await press(3)
        await frames(60)
        await capture('lift-jets')
        await frames(52)
        await capture('jet-preview')
      }
      await press(5)
    }
    await press(4)
    assert.equal((await press(5)).models[0], 0)
    for (const [i, name] of ['Fireworks', 'Aurora', 'Supernova', 'Confetti'].entries()) {
      assert.equal(await page.locator('.fx-name').textContent(), name)
      await press(2)
      await tick(28)
      await shot('fx-' + i)
      await press(7)
    }
    assert.equal((await press(7)).effects[0], 1)
    await press(13)
    assert.equal((await press(5)).models[1], 2)
    assert.equal((await press(15)).garage[1], 2)
    await press(0)
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rakettiliiga.colors.v1'))),
      [0, 2, 2, 6],
    )
    await page.locator('[data-do="garage"]').click()
    const saved = await tick()
    assert.equal(saved.garage[1], 2)
    assert.deepEqual(saved.models, [0, 2, 2, 3])
    assert.deepEqual(saved.effects, [1, 1, 2, 3])
    await press(5)
    await press(7)
    await press(1)
    assert.deepEqual((await tick()).models, saved.models)
    assert.deepEqual((await tick()).effects, saved.effects)
    await page.locator('[data-do="garage"]').click()
    await page.locator('[data-do="seat1"]').click()
    await page.locator('[data-do="paint1"]').click()
    await press(4)
    await press(0)
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rakettiliiga.colors.v1'))),
      [0, 1, 2, 6],
    )
    console.log('PASS Garage • all finishes, per-seat selection, persistence')
    assert.equal((await press(0)).mode, 'practice')
    await shot('practice')
    assert.equal(await page.locator('#touch-pad').count(), 0)
    await pad(0, [1])
    const drive = await frames(42)
    assert(drive.players[0].speed > 25)
    assert.equal(await page.locator('.boost i').textContent(), '∞')
    await capture('boost')
    const scored = await tick(126)
    assert.equal(scored.goals, 1)
    assert.equal(scored.replay.scorer, 0)
    assert.equal(scored.replay.effect, 1)
    assert(scored.replay.live)
    await pad(0, [])
    await frames(18)
    await capture('explosion')
    const replay = await frames(120)
    assert(!replay.replay.live)
    assert.notDeepEqual(replay.replay.ball, scored.replay.ball)
    assert.deepEqual(replay.players, scored.players)
    await capture('replay')
    assert(!(await press(0)).replay)
    assert((await tick()).players[0].attached)
    // Set up the practice lob and fly to meet it, using only gamepad inputs.
    await pad(0, [0, 12])
    const launch = await tick()
    assert(!launch.players[0].attached)
    await pad(0, [], [0, 1, 0, 0])
    await tick(3)
    await pad(0, [])
    await tick(12)
    await pad(0, [1])
    const fly = await frames(39)
    assert(fly.players[0].pos[1] > 5)
    await capture('lob')
    await pad(0, [])
    const volley = await tick(175)
    assert.equal(volley.goals, 2)
    assert(volley.replay)
    assert(!(await press(2)).replay)
    console.log('PASS Goals • selected player effect, recorded shot, skip with A and X')
    console.log('PASS Free play • ground goal and aerial goal')
    function level({ players }) {
      const cam = players[0].camera
      assert(cam && Math.abs(cam.right[1]) < 1e-6 && cam.up[1] > 0, JSON.stringify(cam))
      assert(Math.max(...cam.carNDC.slice(0, 2).map(Math.abs)) < 1, JSON.stringify(cam))
    }
    function gentleDip(p) {
      // At 0.2 s, a straight jump with forward held should point just below
      // the horizon. Quaternion x is sin(pitch / 2) with no yaw or roll.
      assert(!p.attached && p.airJump && !p.flip)
      assert(p.rot[0] < -0.001 && p.rot[0] > -0.16, 'Expected a gentle nose-down pitch: ' + p.rot)
    }
    await press(13)
    const forward = [0, -1, 0, 0]
    await pad(0, [7], forward)
    await tick(18)
    await pad(0, [0, 7], forward)
    const takeoff = (await tick(12)).players[0]
    gentleDip(takeoff)
    await pad(0, [7], forward)
    await tick(2)
    await pad(0, [0, 7], forward)
    const padFlip = (await tick()).players[0]
    assert(padFlip.flip > 0 && !padFlip.airJump && padFlip.velocity[2] < takeoff.velocity[2] - 4)

    await press(13)
    await pad(0, [0, 7], [0.6, -0.8, 0, 0])
    const turn = (await tick(12)).players[0]
    assert(turn.airJump && !turn.flip && turn.rot[0] < 0 && turn.rot[1] < -0.1)

    // Holding only the trigger leaves the stick neutral for extra height.
    await press(13)
    await pad(0, [7])
    await tick(12)
    await pad(0, [0, 7])
    const first = (await frames()).players[0]
    assert(!first.attached && first.airJump && !first.flip && Math.abs(first.velocity[0]) < 0.001)
    const held = await frames(14)
    assert(held.players[0].airJump)
    assert(Math.abs(held.players[0].rot[0]) < 0.001)
    assert(await page.locator('.name i').isVisible())
    await pad(0, [7])
    await tick()
    await pad(0, [0, 7])
    const extra = (await frames()).players[0]
    assert(!extra.airJump && !extra.flip && extra.velocity[1] > 12)
    assert(!(await page.locator('.name i').isVisible()))
    await pad(0, [])
    await tick(3)
    await pad(0, [0], [1, 0, 0, 0])
    assert.equal((await tick()).players[0].flip, 0)
    await pad(0, [])
    const high = await frames(42)
    assert(high.players[0].pos[1] > 7)
    level(high)
    await capture('double-jump')
    await press(13)
    await press(0)
    await tick(10)
    await pad(0, [0], [1, 0, 0, 0])
    const flip = await frames()
    assert(flip.players[0].flip > 0)
    await pad(0, [])
    const midway = await frames(20)
    level(midway)
    await capture('dodge')
    console.log('PASS Double jump • held forward flip, trigger-only lift, side flip and no third jump')
    await press(13)
    await pad(0, [1], [1, 0, 0, 0])
    await tick(5)
    await pad(0, [1])
    const wall = await frames(167)
    assert(wall.players[0].attached && wall.players[0].pos[1] > 10)
    level(wall)
    await capture('wall')
    for (let i = 0; i < 6; i++) level(await frames(5))
    const ceiling = await frames(4)
    assert(ceiling.players[0].attached && ceiling.players[0].pos[1] > 35)
    level(ceiling)
    await capture('ceiling')
    await pad(0, [])
    const release = await frames(56)
    assert(!release.players[0].attached && !release.players[0].airJump)
    const fall = await frames(36)
    assert(!fall.players[0].attached && fall.players[0].pos[1] < 33 && fall.players[0].velocity[1] < -10)
    level(fall)
    await capture('gravity')
    const landed = await frames(153)
    assert(landed.players[0].attached && landed.players[0].pos[1] < 1)
    level(landed)
    await press(13)
    await pad(0, [7], [1, 0, 0, 0])
    await tick(5)
    await pad(0, [7])
    const roof = await frames(358)
    assert(roof.players[0].pos[1] > 34)
    const unboosted = await frames(37)
    assert(!unboosted.players[0].attached && unboosted.players[0].pos[1] < 33)
    level(unboosted)
    console.log('PASS Camera • level on wall, at the apex, on the roof and while falling')
    await press(13)
    await pad(0, [7])
    await tick(58)
    await pad(0, [7], [1, 0, 0, 0])
    const regular = (await tick(14)).players[0]
    const slip = ({ velocity: [x, , z], rot: [, y, , w] }) =>
      Math.abs(x * (1 - 2 * y * y) - z * 2 * y * w) / Math.hypot(x, z)
    assert(slip(regular) > 0.005 && slip(regular) < 0.065)
    await pad(0, [7, 2], [1, 0, 0, 0])
    await frames(10)
    await frames(5)
    const skid = (await frames(6)).players[0]
    assert(slip(skid) > 0.43 && skid.skid > 0.65)
    await capture('slide')
    await pad(0, [7])
    assert(slip((await tick(20)).players[0]) < 0.01)
    console.log('PASS Handling • wall ride, gravity, light slip, held powerslide, grip recovery')
    await pad(0, [])
    await press(13)
    await press(0)
    await pad(0, [], [1, 0, 0, 0])
    const yaw = (await tick(15)).players[0]
    assert(Math.abs(yaw.rot[1]) > 0.2 && Math.abs(yaw.rot[2]) < 0.01)
    await pad(0, [6], [1, 0, 0, 0])
    const roll = (await frames(16)).players[0]
    assert(Math.abs(roll.rot[2]) > 0.3)
    await capture('roll')
    await press(14) // Clear the shot from the slide drill before entering either net.
    await pad(0, [])
    await press(13)
    await pad(0, [6])
    const reverse = (await frames(65)).players[0]
    assert(reverse.velocity[2] > 24.9)
    const inside = (await frames(142)).players[0]
    assert(inside.pos[2] > 99 && inside.pos[1] < 1)
    await capture('goal-inside')
    for (let i = 0; i < 10; i++) level(await frames(4))
    const under = (await frames(4)).players[0]
    assert(under.pos[2] > 100 && under.pos[1] > 9 && !under.attached)
    await capture('goal-roof')
    await pad(0, [])
    await press(13)
    await pad(0, [1], [1, 0, 0, 0])
    await tick(2)
    await pad(0, [1])
    const attack = (await frames(159)).players[0]
    assert(attack.pos[2] < -97 && attack.pos[1] < 1)
    await capture('goal-away')
    for (let i = 0; i < 5; i++) level(await frames(2))
    const inverted = await frames(12)
    level(inverted)
    const driver = inverted.players[0]
    assert(driver.pos[2] < -99 && driver.pos[1] > 10 && driver.attached)
    await capture('goal-inverted')
    console.log('PASS Flight and goals • yaw, trigger roll, 90 km/h reverse, both goal interiors, roof')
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
    assert.equal(await page.locator('.cell .name i:visible').count(), 1)
    assert(await page.locator('.cell .name i').nth(2).isVisible())
    await capture('four')
    await pad(2, [])
    await tick()
    await pad(2, [0], [0, -1, 0, 0])
    const aerial = await tick()
    assert.deepEqual(
      aerial.players.map((p) => p.flip > 0),
      [false, false, true, false],
    )
    await pad(2, [])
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
    assert.equal((await press(0)).screen, 'matches')
    await shot('modes')
    assert.equal((await press(0)).mode, 'solo')
    const duel = await frames(216)
    assert.deepEqual(
      duel.players.map((p) => [p.bot, p.team]),
      [
        [false, 0],
        [true, 1],
      ],
    )
    assert(duel.players[1].speed > 5 && duel.players[1].charge < 1)
    assert.equal(await page.locator('.cell').count(), 1)
    assert.equal(await page.locator('.tag').textContent(), 'BOT 1')
    assert(await page.locator('.tag').isVisible())
    await capture('solo')
    const scoredByBot = await tick(157)
    assert.equal(scoredByBot.scores[1], 1)
    assert.equal(scoredByBot.replay.scorer, 2)
    const freeze = await tick(90)
    assert.equal(freeze.clock, scoredByBot.clock)
    assert.deepEqual(freeze.scores, scoredByBot.scores)
    assert.equal(freeze.countdown, 3)
    const completed = await tick(300)
    assert(!completed.replay && completed.countdown < 3)
    const addFriend = await press(0, 1)
    assert.equal(addFriend.mode, 'coop')
    assert.equal(addFriend.players.length, 4)
    assert.deepEqual(addFriend.scores, [0, 1])
    await pad(1, null)
    assert.equal((await tick()).mode, 'solo')
    // Finish three minutes of regulation, confirm a result, and rematch.
    const end = await tick(60 * 1200)
    assert.equal(end.screen, 'result')
    assert.equal(end.clock, 0)
    const rematch = await press(0)
    assert.equal(rematch.mode, 'solo')
    assert.equal(rematch.players.length, 2)
    assert.deepEqual(rematch.scores, [0, 0])
    await pad(0, null)
    assert.equal((await tick()).screen, 'home')
    console.log('PASS Solo • moving bot scores, full match, rematch and a friend dropping in')
    await press(13)
    await press(0)
    await press(13)
    await press(13)
    const coop = await press(0)
    assert.equal(coop.mode, 'coop')
    assert(coop.waiting && coop.clock === 180)
    const lineup = await press(0, 1)
    for (const [i, opponent] of [
      [0, 2],
      [1, 3],
    ]) {
      const [x, y, z] = lineup.players[i].pos
      assert.deepEqual(lineup.players[opponent].pos, [-x, y, -z])
      assert.equal(Math.hypot(x, z), 37.5)
    }
    await shot('kickoff')
    await pad(0, [1])
    await pad(1, [7], [-0.32, 0, 0, 0])
    const teams = await frames(226)
    assert.deepEqual(
      teams.players.map((p) => [p.bot, p.team]),
      [
        [false, 0],
        [false, 0],
        [true, 1],
        [true, 1],
      ],
    )
    assert(teams.players.slice(2).every((p) => p.speed > 0))
    assert.equal(await page.locator('.cell').count(), 2)
    assert.equal(await page.locator('.cell .tag').count(), 6)
    await capture('coop')
    const paused = await press(9)
    assert.deepEqual((await tick(120)).players, paused.players)
    await press(9)
    await pad(1, null)
    const single = await frames()
    assert.equal(single.mode, 'solo')
    assert.equal(await page.locator('.cell').count(), 1)
    assert.equal((await press(0, 1)).mode, 'coop')
    await pad(0, null)
    await pad(1, null)
    assert.equal((await tick()).screen, 'home')
    console.log('PASS Co-op • two teammates, two active bots, pause and drop-in')
    await press(13)
    await press(0)
    await press(13)
    await press(13)
    await press(13)
    const waiting = await press(0)
    assert.equal(waiting.mode, 'match')
    assert.equal(waiting.pads.length, 6)
    await pad(0, [1, 7], [1, 0, 0, 0])
    await tick(11)
    await pad(0, [1, 7])
    const approaching = await frames(145)
    assert(approaching.players[0].charge < 0.5)
    await capture('pad')
    const pickup = await frames(20)
    assert.equal(pickup.pickups, 1)
    assert(pickup.players[0].charge > 0.97 && pickup.pads[1] > 7.9)
    assert.equal(await page.locator('.boost label').textContent(), 'BOOST')
    await pad(0, [])
    console.log('PASS Match • drove through a fuel pad, refilled and started cooldown')
    await press(0, 1)
    await pad(0, [1])
    const live = await frames(230)
    assert(live.clock < 180 && live.players[0].charge < 1)
    await capture('match')
    const crash = await frames(57)
    assert.equal(crash.demolitions, 1)
    assert(crash.players[1].respawn > 2 && !crash.players[0].respawn)
    assert.match(await page.locator('.impact-label').nth(1).textContent(), /Demolished/)
    await capture('demolition')
    console.log('PASS Demolition • boosted direct hit, split-screen blast and respawn timer')
    const frozen = await press(9)
    assert.equal(frozen.screen, 'pause')
    assert.equal((await tick(80)).clock, frozen.clock)
    await press(9)
    await pad(0, null)
    await pad(1, null)
    assert.equal((await tick()).screen, 'home')
    console.log('PASS Match • two controllers, kickoff, limited boost, pause, last player leaves')
    await teamMatches({ click, soundChoice, press, capture, frames, page, shot, pad, tick })
    // Start in Satama and take the same jump in all four environments. A
    // paused arena change should preserve both players and the current rally.
    await press(13)
    await press(13)
    await press(13)
    assert.equal((await press(0)).screen, 'arenas')
    assert.equal((await press(14)).previewArena, 11)
    assert.equal((await press(1)).arena, 'Satama')
    await page.locator('[data-do="garage"]').click()
    await press(4)
    await press(13)
    await page.locator('[data-do="modelNext"]').click()
    await press(0)
    await press(0)
    await press(0, 1)
    const venues = ['Satama', 'Revontuli', 'Louhos', 'Talvipuutarha']
    for (const [i, name] of venues.entries()) {
      await press(9)
      await page.locator('[data-do="arenas"]').click()
      if (i) await press(15)
      assert.equal((await frames()).previewArena, i)
      assert.equal(await page.locator('.venues h2').textContent(), name)
      await capture('arena' + i)
      const before = await tick()
      const chosen = await press(0)
      assert.equal(chosen.screen, 'pause')
      assert.equal(chosen.arena, name)
      assert.deepEqual(chosen.players, before.players)
      assert.equal(await page.evaluate(() => localStorage.getItem('rakettiliiga.arena.v1')), String(i))
      await press(9)
      await press(13)
      await press(13, 1)
      await pad(0, [0, 1])
      await pad(1, [7])
      const flying = await frames(18)
      assert(flying.players[0].jets.lift > 0.3 && flying.players[0].jets.rear > 0.98)
      assert.equal(flying.models[0], 8)
      assert.equal(flying.pads.length, 6)
      assert.equal(await page.locator('.cell').count(), 2)
      await capture('flight' + i)
      await pad(0, [])
      await pad(1, [])
      await tick()
    }
    await press(9)
    await page.locator('[data-do="home"]').click()
    await page.locator('[data-do="arenas"]').click()
    await press(15)
    await press(0)
    await page.locator('[data-do="garage"]').click()
    await press(5)
    await press(13)
    await press(4)
    await press(0)
    await pad(0, null)
    await pad(1, null)
    await tick()
    console.log('PASS Arenas • four previews, pause selection, split-screen play, Rocket jump and boost')
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('portrait')
    await page.locator('[data-do="garage"]').click()
    await shot('portrait-garage')
    await page.setViewportSize({ width: 844, height: 390 })
    await shot('compact-garage')
    await press(1)
    await shot('compact')
    await page.setViewportSize({ width: 1152, height: 648 })
    await page.locator('[data-do="garage"]').click()
    await page.keyboard.press('q')
    assert.equal((await tick()).models[0], 8)
    await tick()
    await page.keyboard.press('q')
    assert.equal((await tick()).models[0], 7)
    await page.keyboard.press('Enter')
    await tick()
    assert.equal(await page.locator('.badge strong').textContent(), 'Tesla Semi')
    await tick() // Release Enter before selecting Free play.
    await page.locator('[data-do="controls"]').click()
    await page.locator('[data-do="layout1"]').click()
    await page.locator('[data-do="back"]').click()
    await page.keyboard.press('Enter')
    const keys = await tick()
    assert.equal(keys.mode, 'practice')
    await shot('semi')
    await page.keyboard.down('w')
    assert((await tick(40)).players[0].speed > 6)
    await page.keyboard.press('Space')
    const lift = (await tick()).players[0]
    assert(lift.airJump && !lift.flip && lift.velocity[1] > 9)
    const keyPitch = (await tick(11)).players[0]
    gentleDip(keyPitch)
    await page.keyboard.press('Space')
    const keyFlip = (await tick()).players[0]
    assert(keyFlip.flip > 0 && !keyFlip.airJump && keyFlip.velocity[2] < keyPitch.velocity[2] - 4)
    // Releasing and pressing W again in the air should work as well.
    await page.keyboard.press('r')
    await tick()
    await page.keyboard.press('Space')
    await tick()
    await page.keyboard.up('w')
    await tick(8)
    await page.keyboard.down('w')
    await page.keyboard.press('Space')
    assert((await tick()).players[0].flip > 0)
    await page.keyboard.up('w')
    console.log('PASS Browser • production subpath, keyboard double jump, no load or WebGL errors')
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
    console.log(
      'PASS Offline HTML • real-time controller starts, accelerates and pauses without external assets',
    )
  },
  true,
  768,
  432,
  true,
)

async function teamMatches({ click, soundChoice, press, capture, frames, page, shot, pad, tick }) {
  await click('matches')
  assert.deepEqual(await soundChoice(), ['1v1', 'Normal'])
  assert.equal(await page.locator('[data-do="magnet"]').getAttribute('aria-pressed'), 'false')
  await press(15)
  await press(15)
  await press(15)
  await click('difficulty2')
  assert.deepEqual(await soundChoice(), ['4v4', 'Hard'])
  await capture('team-setup')
  await click('spectate')
  const watch = await frames()
  assert.equal(watch.mode, 'teams')
  assert.equal(watch.spectating, true)
  assert.equal(watch.follow, -1)
  assert.equal(watch.difficulty, 'Hard')
  assert.equal(watch.players.length, 8)
  assert.ok(watch.players.every((p) => p.bot && !p.magnet))
  assert.equal(await page.locator('.audience .tag:visible').count(), 8)
  await capture('spectator')
  const bots = await frames(246)
  assert.ok(bots.clock < 180 && bots.players.some((p) => p.speed > 25))
  assert.equal((await press(3)).follow, 0)
  await shot('follow')
  assert.equal((await press(4)).follow, -1)
  const joinedTeam = await press(0)
  assert.equal(joinedTeam.spectating, false)
  assert.equal(joinedTeam.players[0].device, 'pad0')
  assert.ok(joinedTeam.clock < bots.clock && joinedTeam.countdown === 0)
  assert.equal((await press(15)).players[0].magnet, true)
  for (let i = 1; i <= 3; i++) await press(0, i)
  const four = await frames()
  assert.equal(four.players.filter((p) => !p.bot).length, 4)
  assert.equal(four.players.filter((p) => p.magnet).length, 1)
  assert.equal(await page.locator('.cell').count(), 4)
  assert.equal(await page.locator('.cell .tag').count(), 28)
  const score = await page.locator('.timebar').boundingBox()
  const name = await page.locator('.cell .name').nth(1).boundingBox()
  assert.ok(name.x >= score.x + score.width, 'score obscures second driver')
  await capture('four-on-four')
  for (let i = 0; i < 4; i++) await pad(i, null)
  const returned = await frames()
  assert.equal(returned.spectating, true)
  assert.ok(returned.players.every((p) => p.bot && !p.magnet))
  assert.ok(returned.clock < four.clock && returned.countdown === 0)
  await click('pause')
  await click('restart')
  const restarted = await tick()
  assert.ok(restarted.spectating && restarted.size === 4 && restarted.difficulty === 'Hard')
  for (let i = 0; i < 4; i++) await pad(i, [0])
  const together = await tick()
  assert.deepEqual(
    together.players.filter((p) => !p.bot).map((p) => p.device),
    ['pad0', 'pad1', 'pad2', 'pad3'],
  )
  for (let i = 0; i < 4; i++) await pad(i, null)
  assert.ok((await tick()).spectating)
  await click('pause')
  await click('home')
  await click('matches')
  await click('size2')
  await click('magnet')
  await click('teams')
  const trio = await frames(195)
  assert.equal(trio.players.length, 6)
  assert.ok(trio.players[0].magnet && trio.players.slice(1).every((p) => !p.magnet))
  await capture('magnet')
  await page.keyboard.press('Numpad6')
  assert.equal((await tick()).players[0].magnet, false)
  await click('pause')
  await click('leave')
  assert.equal((await tick()).spectating, true)
  await click('pause')
  await click('home')
  console.log('PASS Teams • eight bots, broadcast and chase, four drop-ins, 3v3 and per-driver magnet')
}
