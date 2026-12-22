# Rakettiliiga · v0.2

[Play in your browser](https://vesanieminen.github.io/Rakettiliiga/) · [Offline HTML](https://vesanieminen.github.io/Rakettiliiga/Rakettiliiga.html) · [Game plan and physics comparison](docs/GAME_PLAN.md) · [Credits and licences](ASSETS.md)

A local car-soccer game for one to four players. Take on bots or friends in **Satama**, an enclosed waterfront court in Finland. Drive a 2026 Tesla Model Y Performance up the wall, jump off the glass ceiling and boost into a volley.

[![Rakettiliiga main menu at Satama](public/social/main-menu.png)](https://vesanieminen.github.io/Rakettiliiga/)

Share the **Play in your browser** link for a preview of the main menu. To play offline, right-click **Offline HTML**, choose **Save link as**, then open `Rakettiliiga.html` in a desktop browser with WebGL 2. The file includes the game and its assets.

## First drive

Press a button to wake your controller. Use the D-pad to navigate and Cross / A to select. The keyboard can occupy one seat. Click inside the game if the browser blocks audio. The browser synthesizes the electric motor and boost thrusters separately.

Choose **Free play** for untimed practice with unlimited boost, alone or with friends. Choose **Play match** for a three-minute game with sudden death on a tie.

| Match | Who plays |
| --- | --- |
| **Solo vs bot** | Start 1v1. A friend can join mid-rally to make it 2v2. When either player leaves, play continues 1v1. |
| **Co-op vs bots** | Warm up until your teammate joins, then take on two bots together. |
| **Local versus** | Two to four people on one screen. New players join the smaller team. |

Press Cross / A on a spare controller or Enter on an unused keyboard to join. Hold Create / View or Backspace for 0.8 seconds to leave. In bot matches, your team attacks the coral goal. Release boost on any driving surface to recharge.

Open **Garage** from the main menu or pause screen. Use up/down for player, left/right for paint and the right stick to rotate the car. Cross / A saves the colours and Circle / B cancels.

## Controls

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Throttle and brake / reverse | R2 and L2 | RT and LT | W and S |
| Steer, yaw and pitch | Left stick | Left stick | A, D and W, S |
| Jump or flip | Cross | A | Space |
| Boost | Circle | B | Shift |
| Tight turn or air roll | Hold L1 | Hold LB | Hold Q |
| Orbit the car | Right stick | Right stick | Arrow keys |
| Track the ball | Triangle | Y | E |
| Lob, reset car, reset ball | D-pad ↑ ↓ ← | D-pad ↑ ↓ ← | T, R, F |
| Join, pause, hold to leave | Cross, Options, Create | A, Menu, View | Enter, Esc, Backspace |

In **Free play**, press **D-pad up and Jump together** with the left stick centred. Pull back briefly, release the stick and hold boost. Push the stick at least halfway before jumping for a directional flip.

Hold L1 / LB / Q for a tighter turn without sliding. Build speed before climbing a wall and keep it up across the ceiling. Slow down too much and the tyres lose grip. Gravity pulls you back towards the floor.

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
2. `npm run build` type-checks and generates the static site in `dist/` and the standalone file `dist/Rakettiliiga.html`.
3. `npm run playtest` serves the build under `/Rakettiliiga/`. Playwright checks gameplay, split screens, virtual controllers and keyboard input in Chromium.
4. Review the screenshots and `drive.wav` in `test-results/` and repeat the [controller drills](docs/GAME_PLAN.md#4-playtest-v02) on hardware to check input response, sound and four-player performance.

[GitHub Actions](.github/workflows/pages.yml) runs the checks on pull requests and pushes to main. It saves playtest captures as an artifact and publishes successful main builds to GitHub Pages.

The adapted car model by BloxBloger uses [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). This prototype is for noncommercial use. See [ASSETS.md](ASSETS.md) for source and modification credits.
