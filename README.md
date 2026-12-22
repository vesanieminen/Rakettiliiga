# Rakettiliiga

[Play in your browser](https://vesanieminen.github.io/Rakettiliiga/) · [Game plan and physics comparison](docs/GAME_PLAN.md) · [Credits and licences](ASSETS.md)

A local car-soccer game for one to four players. Drive a 2026 Tesla Model Y Performance around **Satama**, an enclosed waterfront court in Finland. Follow the banked walls onto the glass ceiling, jump off and boost into a volley.

![The Model Y in the Garage at Satama](docs/garage.png)

## First drive

Connect a standard browser-compatible controller and open the game in a desktop browser with WebGL 2. Press a button to wake the controller. Use the D-pad and Cross / A to navigate. Some browsers require a click inside the game to enable sound.

- **Garage** lets you set the finish of each of the four seats. Press up or down for player, left or right for paint. Rotate the car with the right stick. Cross / A saves all choices in this browser. Circle / B discards changes. You can also reach the Garage from pause.
- **Free play** has unlimited boost, no timer and no opponents. Try it solo or share the ball with friends. D-pad up sets up a lob. Down resets your car and left resets the ball.
- **Local match** starts once both teams have a driver. Mint attacks the coral goal, Coral attacks the mint goal. A match lasts three minutes plus sudden death on a tie. Release boost while driving on any surface to recharge.
- **Join** by pressing Cross / A on another controller. Hold Create / View for 0.8 seconds to leave, or choose Leave from pause. An unplugged controller frees its seat.

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Throttle and brake / reverse | R2 and L2 | RT and LT | W and S |
| Steer, yaw and pitch | Left stick | Left stick | A, D and W, S |
| Jump or flip | Cross | A | Space |
| Boost | Circle | B | Shift |
| Slide or air roll | L1 | LB | Q |
| Orbit the car | Right stick | Right stick | Arrow keys |
| Track the ball | Triangle | Y | E |
| Lob, reset car, reset ball | D-pad ↑ ↓ ← | D-pad ↑ ↓ ← | T, R, F |
| Join, pause, hold to leave | Cross, Options, Create | A, Menu, View | Enter, Esc, Backspace |

For a first aerial, press **D-pad up and jump together** with the left stick centred. Pull back briefly, release the stick and hold boost. Moving the stick before jumping selects a directional flip. A car on the ceiling stays attached until you jump.

![Four local players in Free play](docs/four.png)

## Development

Use Node.js 24 and npm. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The keyboard can occupy one seat. The game has no server or account requirement.

## Playtesting and deployment

```sh
npx playwright install chromium
npm run check
```

On Linux you can also set `CHROMIUM_BIN` to an installed Chromium executable. The test runner detects `/usr/bin/chromium` automatically.

1. `npm test` exercises the 120 Hz physics and session code, including curved surfaces, flip clearance, simultaneous hits, scoring, match timing and split-screen layouts.
2. `npm run build` type-checks and generates the static game in `dist/`.
3. `npm run playtest` serves the production build under `/Rakettiliiga/`. Playwright drives virtual gamepads through the browser input path. It checks the Garage, two kinds of goal, wall and ceiling driving, independent controls, joins and departures, match play and the keyboard. A separate run tests the real-time animation loop.
4. Review the PNGs in `test-results/` and repeat the [controller drills](docs/GAME_PLAN.md#4-playtest-the-first-build) on hardware. Browser automation cannot measure physical controller response or predict a particular GPU’s four-player frame rate.

[GitHub Actions](.github/workflows/pages.yml) runs the checks on pull requests and pushes to main. It saves playtest captures as an artifact and publishes successful main builds to GitHub Pages.

The adapted car model by BloxBloger uses [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). This prototype is for noncommercial use. See [ASSETS.md](ASSETS.md) for source and modification credits.
