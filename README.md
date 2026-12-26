# Tesla League · v0.17.0

[Play in your browser](https://vesanieminen.github.io/Rakettiliiga/) · [Offline HTML](https://vesanieminen.github.io/Rakettiliiga/Tesla-League.html) · [Controls](#controls) · [Game plan](docs/GAME_PLAN.md) · [Physics comparison](docs/GAME_PLAN.md#7-how-the-prototype-compares-with-rocket-league) · [Credits and licences](ASSETS.md)

Play car soccer with up to four local drivers, or watch up to eight bots compete. Pick one of nine Teslas and take on friends or bots in twelve arenas. Drive up the wall, jump off the glass ceiling and boost into a volley.

[![Tesla League main menu at Satama](public/social/main-menu.png)](https://vesanieminen.github.io/Rakettiliiga/)

Share the **Play in your browser** link for a preview of the main menu. To play offline, right-click **Offline HTML**, choose **Save link as**, then open `Tesla-League.html` in a desktop browser with WebGL 2. The file includes the game and its assets.

## Fullscreen and Home Screen play

Tap the fullscreen icon in the main menu or pause screen. If the browser blocks fullscreen, the game shows how to install the app. You can also choose **Install app** beside **Credits**.

- **iPhone and iPad** — Open the [game](https://vesanieminen.github.io/Rakettiliiga/) in Safari. Tap **Share → Add to Home Screen**, turn on **Open as Web App** if offered and tap **Add**.
- **Android** — Open the game in Chrome. Choose **Install app** or **⋮ → Add to Home screen → Install**.
- **Desktop** — Use the browser’s install button in Chrome or Edge, or **File → Add to Dock** in Safari on Mac.

Launch from the new icon to play without browser tabs. The device may still show system bars. Open the installed app online the first time and let the game finish loading so it can save the arenas, cars and sounds for offline play. Clearing site data or running low on storage can remove that copy.

The main menu shows the running version beside **Credits**. The app checks for updates on launch, on returning to the foreground, on reconnecting and every 15 minutes while visible. A verified update loads automatically at the main menu. You can finish a match or a Free play session first. If you still see the original menu without a version, open online, let it load, then close and reopen the saved app once. Game updates do not require a reinstall. On iPhone and iPad, the Home Screen can keep the artwork saved at installation even when the game itself has updated.

## First drive

On a phone or tablet, open the [game](https://vesanieminen.github.io/Rakettiliiga/) in a WebGL 2 browser and tap **Free play** or **Play match → Solo vs bot**. The touch controller appears automatically when no supported gamepad is connected. Both orientations work. Landscape gives you a wider view.

![On-screen controls in a solo match](docs/mobile.png)

Press a button to wake your controller. Use the D-pad to navigate and Cross / A to select. The keyboard can occupy one seat. Click inside the game if the browser blocks audio.

Choose **Free play** for untimed practice with unlimited boost, alone or with friends. Choose **Play match** for a three-minute game with sudden death on a tie. Three red lights and beeps precede each kickoff. Go on the longer high tone. The final ten seconds count down below the scoreboard, with double beeps for the last three.

| Match | Who plays |
| --- | --- |
| **Play vs bots** | Pick 2v2, 3v3 or 4v4. Up to four local drivers share the Mint team. Bots fill every vacant slot, even mid-match. |
| **Spectate** | Watch 1v1 through 4v4 with two to eight bots. Cycle between broadcast and individual cars with Triangle / Y or Space. Choose **Join Mint** to take over a car. |
| **Solo vs bot** | Start 1v1. A friend can join mid-rally to make it 2v2. When either player leaves, play continues 1v1. |
| **Co-op vs bots** | Pick 2v2, 3v3 or 4v4. Warm up until a friend joins. Bots fill open teammate spots and all opposing slots. |
| **Local versus** | Two to four people on one screen. New players join the smaller team. |
| **Choose teams** | Pick Mint or Coral in 1v1 through 4v4. Up to four people can play on either side. Bots take the remaining spots. |

**To play against a friend with bots**, open **Play match**, pick **3v3** or **4v4** and select **Choose teams**. Join with Cross / A on the second controller or Enter on the keyboard. The second player starts on the opposite side. Move left for Mint or right for Coral, or tap your player card to switch. Choose **Start match**. In 4v4 with one person per side, each person has three bot teammates.

During the match, open **Pause → Choose teams** to switch sides. To join a specific side mid-match, hold left or right while pressing Cross / A or Enter. Rematches keep your teams.

Press Cross / A on a spare controller or Enter on an unused keyboard to join. Hold Create / View or Backspace for 0.8 seconds to leave. Mint attacks the coral goal and Coral attacks the mint goal. Each side has matching stripes, underglow and boost trails. Your Garage paint stays visible. In team matches, the last driver can select **Pause → Spectate** to keep watching.

In 2v2, the second bot follows the play in a passing lane. When both opponents have an equal run to the ball, they alternate who takes kickoff after each goal.

**Bot difficulty** sets how soon bots react and how far ahead they plan. Easy bots drive more slowly and save their boost. Normal bots predict rebounds and jump for shots. Hard bots also boost to recover on defence and aim across the goalkeeper.

**Ball magnet** starts off. Enable it in **Play match** or toggle it during a bot match with D-pad right, M, Numpad 6 or the touch Magnet button. Each human can switch their own pull on or off. The effect reaches 54 m and weakens near the edge.

**Kickoffs** put both drivers 36 m from the ball in 1v1. In 2v2, each pair starts 36 m back, with one car 10.5 m left of centre and one 10.5 m right. In 3v3 a third car starts 52 m back in the centre. In 4v4 the two rear cars start 52 m back and 25 m either side of centre. Every car faces the ball.

**Boost lasts three seconds** from a full tank. Top speed is 54 m/s (194 km/h) with boost and 28 m/s (101 km/h) without it. Light streaks move past the edges of the view as speed builds. Each corner has a gold bolt that fills the tank and returns after eight seconds. Halfway along each side wall, a small blue bolt adds **12%** of a tank and returns after four seconds. Every kickoff restores all cars and pads.

**Demolitions** take a rival out of play for 2.5 seconds. Build up at least 33 m/s (about 119 km/h) going forward and hit them nose-first while closing fast. The faster car survives. At equal speeds both cars explode. Teammates are safe. In Free play, you can demolish any other driver.

## Camera and rendering

Open the camera icon on the main menu or **Camera settings** while paused. Use the D-pad or arrow keys to select and adjust a row, or drag a slider. The preview uses your first car at kickoff. Try the right stick to check the swivel. The browser saves changes immediately and uses the same settings for all local chase cameras.

**Wide** matches a 110° field of view, distance 270, height 90 and angle −5°. Choose **Standard** for the original framing, **Close** to bring the car forward or **Elevated** for a higher view. Adjusting any slider makes a custom setup. **Reset defaults** restores Standard with shake and inverted swivel off.

## Arenas

Choose **Graphics** on the main menu or while paused. **High detail** is the default, with clear-coat highlights, physically based court materials, arena lighting, shadows and reflections on polished surfaces. Choose **Performance** to use the lighter lighting and effects. The ball has 32 curved panels in both modes. High detail adds relief, variable roughness and glowing insets.

Enable **Graphics → FPS counter → On** to see how many frames the game renders per second. One counter covers all split-screen views. It updates twice a second and starts off. The browser remembers the setting separately from rendering quality.

The browser remembers your choice, including an earlier selection of Performance. Both settings adjust resolution as you play. High detail also turns off the extra reflection pass in split screen or under heavy load. You can switch back mid-match without losing your score or resetting the cars.

Open **Arenas** from the main menu or pause screen. Use the D-pad, shoulder buttons (L1 / R1 or LB / RB) or arrow keys to preview a court. Press Cross / A / Enter to select it or Circle / B / Esc to cancel. You can change the scenery mid-match without restarting the rally.

| Arena | Setting |
| --- | --- |
| **Satama** | Sailboats and gulls crossing Helsinki harbour at sunset |
| **Revontuli** | A frozen lake in Lapland under rippling northern lights |
| **Louhos** | A granite quarry with working cranes and a concrete court under the midday sun |
| **Talvipuutarha** | Swaying palms and rain falling outside a glass conservatory |
| **Katsomo** | A cup final with packed stands and a wave-shaped canopy |
| **Kajo** | Midnight above the city and its passing trains |
| **Kiertorata** | A station in orbit with turning solar arrays near Saturn |
| **Syvänne** | An undersea research tunnel with schooling fish, pulsing jellyfish and swaying kelp |
| **Hietikko** | A coastal regatta with bobbing sailboats and a rotating beacon |
| **Ruska** | Falling leaves around a timber bridge in an autumn forest |
| **Valimo** | A steelworks at night with glowing furnaces and showers of sparks |
| **Huippu** | Red gondolas travelling above a mountain observatory |

The ball is 5.4 m across. Every pitch measures 192 × 144 m with a 36 m ceiling. Each goal is 32 m wide, 11 m high and 12 m deep. Boost into an empty goal to climb the back net, follow the inside roof and emerge above the crossbar. Only the ball scores. A goal throws the cars into the air in slow motion. In Katsomo, fans wave from the stands and jump to celebrate. Free play resets every car and the ball after each goal.

![The twelve arenas in High detail](docs/arenas.jpg)

## Garage

Open **Pause → Garage** in local multiplayer. Each driver gets a separate car preview and menu. Use your own controls to change your car, paint and goal effect. **Apply** saves only your choices. **Cancel** restores your last saved choices. You can **Edit again** while others are choosing. The Garage closes when everyone finishes.

Open **Garage** from the main menu with multiple controllers connected to customise cars together before kickoff. With one controller, use ↑ / ↓ to prepare all four slots in turn. Pick a car, one of seven finishes and a goal effect for each player. The [fleet](ASSETS.md) includes the Model Y Performance, Model 3, Model S, Model X, Cybertruck, Roadster, Cybercab, Semi and **Roadster Rocket**. Rotate the car with the right stick or drag with the mouse.

Select the **2026 Roadster Rocket** and press **Triangle / Y / T** to test its thrusters. Watch the rear wing deploy as the car lifts off. The Semi now has rebuilt wheels with single front tyres and paired rear tyres. All nine cars share the same handling.

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Player (single menu before play) | D-pad ↑ ↓ | D-pad ↑ ↓ | ↑ ↓ |
| Paint | D-pad ← → | D-pad ← → | ← → |
| Car | L1 / R1 | LB / RB | Q / E |
| Goal effect | L2 / R2 | LT / RT | A / D |
| Preview effect | Square | X | X |
| Test Roadster Rocket thrusters | Triangle | Y | T |
| Apply / cancel | Cross / Circle | A / B | Enter / Esc |

Try **Fireworks**, **Aurora**, **Supernova** or **Confetti**. A short brass and drum fanfare celebrates each goal. Watch up to three seconds of the play at 0.8× speed or skip the replay.

![Selecting a Tesla, finish and goal explosion in the Garage](docs/garage.png)

## Sound

Each of the nine cars has its own mix. The Semi has a low motor note and heavy rolling noise. The Roadsters have a higher whine and less wind at speed.

Listen for the motor winding up under acceleration, the softer hum at cruising speed and the higher note of regenerative braking. Tyres scrub as the car slides. In the air the tyres go quiet and the wind builds with speed.

A soft touch, hard shot, bounce and strike against a goalpost each have a different sound. You can hear which side the hit came from and how close it was. Matches have a stadium crowd, while Free play keeps the arena quiet. Each Garage goal effect has its own sound. Skipping a replay fades the celebration.

Open the speaker on the home screen or **Pause → Sound settings**. Choose **Off**, **Low** (default), **Medium** or **High** for turbo boost. Each boost starts with a short pressure burst and vents as you let go. Try **Air** for a brighter rush, **Electric** for a turbine that builds with speed (default) or **Pulse** for a deeper, fluttering exhaust. Use **Preview boost** to hear the current choice. The browser remembers both settings. The **Game audio** switch mutes everything.

Tap once to start audio if you launched with a controller. Returning from another app pauses play. Tap **Resume** to continue or **Enable sound** if the phone asks for a fresh gesture. Check media volume and try **Preview boost** with a nonzero boost level to test output.

## Controls

**Touch** occupies one seat. The first gamepad the browser recognises takes over that car. Touch returns when the last controller disconnects. Your score, boost and position stay the same.

| Gesture | Action |
| --- | --- |
| Move the left stick sideways | Steer on the ground or turn in flight |
| Push the stick up or down | Drive or reverse on the ground. Pitch the nose down or up in flight. |
| Hold Drive or Brake | Use a pedal independently of the stick. Keep braking to reverse. |
| Tap Jump twice | Hold Drive with the stick centred for extra lift. Hold the stick forward through both taps for a forward flip. |
| Hold Boost, Slide or Roll | Accelerate in the direction the car faces, powerslide, or roll in the air. Brake becomes Roll during flight. |
| Drag the field or tap Cam | Orbit while dragging or toggle ball tracking |
| Tap Magnet in a bot match | Toggle attraction to your car |
| Tap Lob, Ball or Reset in Free play | Set up an aerial shot, centre the ball or reset your car |

**Gamepad, mouse and keyboard**

**Mouse + keys** is the default desktop layout. Hold left click to boost while you jump with right click. For the previous layout, open **Controls → Keyboard only**. Space jumps, Shift boosts, X slides, E tracks the ball and Q with A or D rolls. Both layouts use one player slot and the game remembers your choice.

| Action | PlayStation | Xbox | Mouse + keys |
| --- | --- | --- | --- |
| Throttle and brake / reverse | R2 and L2 | RT and LT | W and S |
| Steer or yaw in flight | Left stick ← → | Left stick ← → | A / D |
| Pitch nose down / up | Left stick ↑ ↓ | Left stick ↑ ↓ | W / S |
| Jump, then jump again or flip | Cross | A | Right click |
| Boost | Circle | B | Left click |
| Powerslide while steering | Hold Square | Hold X | Shift or X |
| Roll instead of yaw in flight | Hold L2 | Hold LT | Shift + A/D or Q/E |
| Orbit the car | Right stick | Right stick | Middle drag or arrow keys |
| Track the ball or cycle spectator view | Triangle | Y | Space |
| Toggle magnet against bots | D-pad right | D-pad right | M or Numpad 6 |
| Lob, reset car, reset ball | D-pad ↑ ↓ ← | D-pad ↑ ↓ ← | T, R, F |
| Join, pause, hold to leave | Cross, Options, Create | A, Menu, View | Enter, Esc, Backspace |
| Skip goal replay | Cross or Square | A or X | Right click, Enter or X |

**Cornering.** Full steering turns a moving car about 75° per second at every speed, including full boost. The tyres slip slightly in tight turns. Hold Square / X while steering at speed to swing the tail out. Watch for tyre smoke and listen for the squeal. Release to regain grip. Hold the brake after stopping to reverse at up to 90 km/h.

**First jump.** Tap Jump for a short hop or hold it for up to 0.26 seconds for a higher launch. Release to cut the extra thrust. The first jump always pushes away from the surface. As soon as you’re airborne, pushing forward gently lowers the nose and pulling back raises it. This works even if you were holding the stick or W / S at takeoff.

**Second jump.** Release and press Jump again within two seconds of takeoff, while **2nd jump** is visible. The stick position at that moment decides the move.

- **Extra lift** — Centre the stick or release the movement keys. You can keep holding R2 / RT or the touch Drive button.
- **Flip** — Hold the stick at least halfway in the direction you want to flip. Hold forward through both jumps for a forward flip, or hold W and right-click twice. Push against the flip or click the left stick (L3 / LS) to slow the spin. On keyboard, press the opposite movement key.

**Flight.** In Free play, press D-pad up and Jump together. Pull back briefly, release the stick and hold Circle / B to fly towards the lob. Steer to turn or hold L2 / LT / Shift and steer to roll. The camera keeps the horizon level, even upside down.

**Wall rides.** Ordinary throttle carries you up a wall and around the bend. Gravity pulls you off the flat ceiling. Hold boost to stay up. Jump while the tyres still grip to start a double jump. Simply falling off a wall or the ceiling gives you no extra jump.

![Four local players in Free play](docs/four.png)

## Development

Use Node.js 24 and npm. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Play requires no account or game server.

## Playtesting and deployment

```sh
npx playwright install chromium
npm run check
```

On Linux you can also set `CHROMIUM_BIN` to an installed Chromium executable. The test runner detects `/usr/bin/chromium` automatically.

1. `npm test` exercises the 120 Hz physics and session code.
2. `npm run build` type-checks and generates the static site in `dist/` and the standalone file `dist/Tesla-League.html`.
3. `npm run playtest` serves the build under `/Rakettiliiga/`. Playwright checks gameplay, split screens, virtual gamepads, mouse and keyboard input, both rendering modes, touch gestures and controller handoff in Chromium. It also checks fullscreen, installation eligibility, offline driving with audio after an interruption and automatic updates before and during a match.
4. Review the screenshots and audio in `test-results/` and repeat the [controller drills](docs/GAME_PLAN.md#4-playtest-v0170) on hardware to check input response, sound and four-player performance.

The production build generates a versioned service worker from the game files in `dist/`. Use `npm run preview` on localhost or serve the build over HTTPS to test installation. To regenerate the app icons from [the master artwork](docs/icon.png), run `sh scripts/icons.sh` with ImageMagick installed.

[GitHub Actions](.github/workflows/pages.yml) runs the checks on pull requests and pushes to main. It saves playtest captures as an artifact and publishes successful main builds to GitHub Pages.

This prototype is for noncommercial use. The Model Y Performance by BloxBloger uses [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). See [ASSETS.md](ASSETS.md) for individual vehicle sources, licences and modifications.
