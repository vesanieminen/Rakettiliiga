# Rakettiliiga | Game plan

**First playable prototype · Desktop browser · One to four local players · Noncommercial**

Take a Tesla Model Y Performance onto Satama, a waterfront court at sunset. Launch a ball, jump level, pitch the nose up and boost into a volley. Carry the run up the wall and across the ceiling, then jump back into play.

[Free play and matches](#1-play-together) · [Controls](#2-controls-and-garage) · [Arena and physics](#3-satama-and-the-simulation) · [Playtest](#4-playtest-the-first-build) · [Roadmap](#5-after-the-first-playtest) · [Scale comparison](#7-how-the-prototype-compares-with-rocket-league)

![An airborne white Model Y lining up a volley over a dark teal court at sunset](satama-concept.png)

*Satama concept art. The playable court uses original procedural scenery. The image uses the [Showroom rear view](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/docs/model-y-rear.jpg) of [BloxBloger’s 2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) as a reference. AI-generated changes include the pose, court, ball, lighting and trails. [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).*

## 1. Play together

**Free play** starts immediately with one to four local players, one shared ball and unlimited boost. There is no clock or opposing bot. A goal returns the ball to midfield while the cars keep moving. Reset your own car independently, reset the shared ball, or launch a repeatable lob for a teammate.

**Local match** supports two to four players. New arrivals join the smaller team, so a third player can make it two against one and a fourth can even the sides. Mint attacks the coral goal and Coral attacks the mint goal. The three-minute clock runs only when both teams have a player and the kickoff countdown has finished. The whole ball must cross inside the frame to score. Goals trigger a reset and a three-second countdown. A tie goes to sudden death. Select **Rematch** to play again.

**Join or leave at any time.** Press Cross / A on another controller or Enter on an unused keyboard to join. Hold Create / View for 0.8 seconds or use **Leave** from the pause menu to leave. A disconnected controller frees its slot. If one side becomes empty, the match waits for a rival. When the last player leaves, the main menu returns.

Each driver gets a camera, ball direction indicator, speed and boost display. Two players share stacked views, switching to side by side on very wide screens. With three players, one wide view sits above two smaller views. Four players use a two-by-two grid. Everyone plays on one computer with a single shared simulation.

## 2. Controls and Garage

Use a controller with a standard browser mapping. The keyboard can occupy one of the four player slots.

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Accelerate / brake, then reverse | R2 / L2 | RT / LT | W / S |
| Steer, or yaw in the air | Left stick horizontal | Left stick horizontal | A / D |
| Pitch nose down / up in flight | Left stick forward / back | Left stick forward / back | W / S |
| Jump or directional flip | Cross | A | Space |
| Turbo boost | Circle | B | Shift |
| Slide / switch yaw to air roll | Hold L1 | Hold LB | Hold Q |
| Orbit your car | Right stick | Right stick | Arrow keys |
| Toggle ball camera | Triangle | Y | E |
| Free play lob / reset car / reset ball | D-pad up / down / left | D-pad up / down / left | T / R / F |
| Join / pause | Cross / Options | A / Menu | Enter / Esc |
| Leave | Hold Create | Hold View | Hold Backspace |

**Jump timing.** Centre the stick, press Jump, then pull back to raise the nose. Pulling back *before* pressing Jump produces a backflip. For a level keyboard launch, release W and S before pressing Space. The stick has a 15% dead zone on each axis. A combined deflection of 50% or more at takeoff selects a flip relative to the car, including diagonals. Holding Jump does not extend the jump or trigger another on landing.

**Camera.** Move the right stick horizontally to orbit the car through 360° and vertically to change elevation. This temporarily overrides chase or ball tracking and leaves steering and flight controls unchanged. Release the stick to ease back. The camera follows the driving surface around the walls and ceiling and stays clear of the glass.

**Garage.** From the main menu or pause screen, choose P1–P4 with D-pad up/down and cycle through finishes with left/right. Rotate the preview with the right stick or drag with the mouse. Cross / A applies the choices and Circle / B cancels. Paint is stored for each player in this browser when local storage is available. The [six Showroom finishes](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js) are Pearl White Multi-Coat, Ultra Red, Deep Blue, Quicksilver, Stealth Grey and Solid Black. Solar Gold is an additional player colour. Team indicators identify each side independently of paint.

## 3. Satama and the simulation

Curved timber ribs and recessed lights line the court. The glass enclosure keeps the sunset, sailboats and distant islands in view. A curved seam shows the ball’s spin, and a ring on the floor marks the spot below it.

| Element | First build | Gameplay |
| --- | --- | --- |
| Court | 128 × 80 m, 28 m ceiling | The floor, four walls and ceiling flow into one continuous driving surface through 7.5 m bends. |
| Goals | 24 m wide, 8 m high, 8 m deep | The ball can roll through either opening. Cars follow the glass over it. |
| Ball | 3.6 m diameter | About three quarters of a Model Y length. Off-centre hits change its direction and spin. |
| Juniper | 4.79 m long | Separate wheel pivots, brake lights, twin boost trails and a simpler mesh at distance. |

The [Showroom preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L68) provides the car’s length. The remaining dimensions are original playtest choices. At steady speed a 64 m run from midfield to goal takes about 2.9 seconds on throttle or 1.8 seconds at maximum boost.

### Driving and flight

The [physics module](../src/physics.ts) runs at 120 fixed steps per second. It calculates the distance and inward direction to a rounded box enclosing the arena. As the wheels follow a bend, the simulation turns the car and its momentum together. A car can stop on the ceiling, drive away again or jump off in the direction its roof points. In flight gravity always points towards the floor.

- **Drive.** Normal forward speed tops out at 22 m/s, reverse at 13 m/s and boosted speed at 36 m/s. Holding boost on a surface also applies forward throttle.
- **Launch.** A level jump adds 9.6 m/s away from the surface. A flip uses 12 m/s of lift and adds 7 m/s in the selected direction, limiting forward and lateral speed as needed to preserve clearance at the speed cap. Rotation starts 0.16 s after launch and takes 0.6 s. Contact with the enclosure, ball or another car can interrupt it.
- **Fly.** Boost adds 32 m/s² along the nose against 18 m/s² of downward gravity. Release it to coast. Poor landings roll back onto the tyres. A full match charge lasts three seconds. Stay on a driving surface with boost released for half a second to start recharging. A full refill takes four seconds.
- **Contact.** An oriented rounded box follows the chassis for ball hits. A pair of lengthwise capsules handles two-car contact. The ball loses speed to drag, caps at 60 m/s and keeps 67% of incoming speed perpendicular to a fixed surface on hard rebounds. Very soft contacts settle. The goal check counts each complete crossing once.

The original continuous-motion estimate for a level jump was 2.56 m of rise and 1.07 s aloft. The fixed-step simulation gives approximately 2.52 m and 1.06 s. Those measured values appear in the comparison below.

## 4. Playtest the first build

### Quick browser loop

Use Node 24 and run `npm ci` once from the repository root. Start a live build with `npm run dev` and open the local address it prints. Choose **Free play** and try the same short sequence after each change. WebGL 2 and a physical controller on the player’s computer give the most useful check of handling and responsiveness.

| Try | What to watch for |
| --- | --- |
| Press D-pad up and jump together with the stick centred, pull back for a quarter second, then hold Circle / B | The car starts at 11 m/s with a lob 20 m ahead. The ball rises and then descends through about 5.8 m after 1.1 s if untouched. Repeat to practise an aerial. |
| Jump in all eight directions | Check front and rear clearance, diagonal rotation and recovery after hitting a bank. |
| Drive across a corner, up a wall and onto the ceiling | Speed and orientation should carry smoothly through the bends. Stop, turn and jump back towards the floor. |
| Orbit while driving and in flight | Check that the right stick moves only your camera. Release it near a wall with ball tracking on. |
| Join, leave and rejoin during a rally | Check the layout at each player count, separate views, shared ball and unaffected controls for remaining players. |
| Play a local match | Check own goals, shots off the bar, boost recharge, countdowns, overtime and rematch. Try a controller disconnect. |
| Change each player’s paint | Verify apply, cancel and saved selections when reopening the Garage. |

### Automated checks

Run `npm run check` to execute simulation tests, check TypeScript, build with Vite and run the Playwright browser checks. The browser runner uses Chromium. Set `CHROMIUM_BIN` to point to a local installation or run `npx playwright install chromium` if needed. Inspect the PNG captures under `test-results/` for clipping, camera framing and split-screen readability. For a quicker iteration, run `npm test` for physics and session checks, or `npm run playtest` against an existing build.

The browser checks use virtual gamepads and exercise the build under the `/Rakettiliiga/` path. Confirm input latency, audio activation and frame rate on physical hardware. Aim for 60 fps at 1080p and record the hardware, player count and resolution when diagnosing slowdowns.

## 5. After the first playtest

First review the controller feel, aerial timing, visibility and four-player performance at Satama. Keep the physics consistent while comparing new visual settings. These three additional arena ideas are provisional.

| Proposed arena | Setting | Visual test |
| --- | --- | --- |
| Revontuli | Frozen lake in Lapland beneath the aurora | Keep the ivory ball legible against snow and moving light. |
| Louhos | Terraced granite quarry at midday | Preserve readable shadows and clear lines in strong sunlight. |
| Talvipuutarha | Glass-roofed botanical garden during a rainstorm | Keep reflections and foliage clear of the shooting lane. |

The first version focuses on local play with the Juniper. A bot opponent, additional vehicles and networked matches remain possible extensions. Online play would need networking services beyond the static site.

## 6. Build and credits

The [project](https://github.com/vesanieminen/Rakettiliiga) uses TypeScript, Three.js, the Gamepad API and WebGL 2. A single renderer draws each view into a separate rectangle and adjusts resolution as frame times change. Vite resolves assets relative to the build so GitHub Actions can publish `dist/` under the [GitHub Pages project path](https://vesanieminen.github.io/Rakettiliiga/).

[BloxBloger’s 2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) is licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The game uses an adapted copy of the [Showroom GLB](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/public/models/model-y.glb). Preserve the author, source, licence and modifications in the [asset notices](../ASSETS.md) and in-game credits. Commercial use requires permission or a replacement asset.

## 7. How the prototype compares with Rocket League

**The prototype plays on a much smaller field relative to the car.** A straight run between goal lines spans 26.7 Model Y lengths here and about 85 Octane collision-box lengths in standard Rocket League. At full speed the run takes 3.56 s here and 4.45 s there. Both times assume a flying start at maximum speed.

### How to read the scale

[RLBot’s community measurements](https://wiki.rlbot.org/v5/botmaking/useful-game-values/) use 100 game units per metre. The comparison uses standard Soccar without mutators. These figures come from community documentation and simulation research. Individual arenas and vehicle bodies can differ.

- **Car reference.** [RocketSim](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/Sim/Car/CarConfig/CarConfig.cpp#L7-L21) models the Octane collision box as 1.20507 m long and 0.866994 m wide. The widely quoted [1.1801 m length](https://github.com/OfficialHalfwayDead/ProcessedPatchResults/blob/0ce0d414c62ea5e489027d8e103ef4dc314063fd/Cars/Octane.json#L4-L8) describes the asset box. [Independent findings](https://github.com/RuairiOF/rl-physics/blob/771594d956761cbe27a338e2b6922e52c5f81a8c/docs/findings.md#L118-L130) distinguish those two measurements.
- **Model Y reference.** The [Showroom preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L68) uses 4.79 m. [Tesla’s Performance specifications](https://www.tesla.com/ownersmanual/modely/en_gb/GUID-1E76B638-7B12-4D9A-8767-94B7F1E92A0E.html#D1E21182__GUID-97EFF5AA-F902-4BEC-80AB-CF343C2B443D) give 4.796 m long, 1.920 m wide without mirrors and 1.611 m tall. The prototype uses the 4.79 m model for this comparison. Its rounded collision box for ball contact is 4.78 m long and 1.92 m wide.
- **Two useful comparisons.** The Model Y is 3.975 times as long and 2.215 times as wide as the Octane box. The length comparison holds constant the number of car lengths a player must travel. The width comparison helps judge how much room a car has to block a shot. Neither is a prescription for the arena.

### Arena and ball

All dimensions are in metres. The two middle columns show hypothetical sizes using a single multiplier throughout each column. Each starts from the same standard field. The last column shows the dimensions in the playable arena.

| Measurement | Rocket League | By car length | By car width | Satama |
| --- | ---: | ---: | ---: | ---: |
| Pitch length, excluding goals | 102.40 | 407.0 | 226.8 | 128 |
| Pitch width | 81.92 | 325.6 | 181.4 | 80 |
| Ceiling | 20.48 | 81.4 | 45.4 | 28 |
| Goal width | 17.86 | 71.0 | 39.5 | 24 |
| Goal height | 6.43 | 25.5 | 14.2 | 8 |
| Goal depth | 8.80 | 35.0 | 19.5 | 8 |
| Ball diameter | 1.825 | 7.25 | 4.04 | 3.60 |

[RLBot’s field measurements](https://wiki.rlbot.org/v5/botmaking/useful-game-values/#basic-dimensions) give half-width and half-length to the walls, and the distance from goal centre to each post. The table doubles these distances. [RocketSim](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/RLConst.h#L12-L16) agrees on the 20.48 m ceiling. [RLGym](https://github.com/RLGym/rlgym/blob/2fc8d435663454b7fe45d2556777efd65cba8c2d/rlgym/rocket_league/common_values.py#L1-L18) lists 20.44 m. The [ball radius is 0.9125 m](https://github.com/RLGym/rlgym/blob/2fc8d435663454b7fe45d2556777efd65cba8c2d/rlgym/rocket_league/common_values.py#L65-L66), while its centre rests 0.9315 m above the floor.

The Satama ball spans **1.88 car widths** versus **2.10** for the reference. The bigger difference is the target. Our goal spans **6.67 ball diameters** across and **2.22** high versus **9.78** across and **3.52** high. Expect less margin near the posts and crossbar. A single defender also occupies more of the opening.

### Driving and flight

The table gives reported values, a mathematical comparison at the same **car-length scale and elapsed time**, and the running prototype. For the middle column, linear distance, speed and acceleration each multiply by 3.975. Time, angles and dimensionless ratios stay the same. This exercise illustrates the effect of the scale choice. The last column gives current playtest values.

| Quantity | Rocket League | By car length, same time | Satama |
| --- | ---: | ---: | ---: |
| Speed on throttle alone | 14.10 m/s | 56.0 m/s | 22 m/s |
| Maximum car speed | 23 m/s | 91.4 m/s | 36 m/s |
| Gravity, downward | 6.50 m/s² | 25.8 m/s² | 18 m/s² |
| Added ground boost | 9.92 m/s² | 39.4 m/s² | 32 m/s² |
| Forward acceleration in boosted flight | 10.58 m/s² | 42.1 m/s² | 32 m/s² |
| Initial upward jump speed | 2.92 m/s | 11.6 m/s | 9.6 m/s |
| Jump rise, tap / full hold, estimated | 0.77 / 2.25 m | 3.08 / 8.94 m | 2.52 m either way |
| Time aloft, tap / full hold, estimated | 0.98 / 1.72 s | 0.98 / 1.72 s | 1.06 s either way |
| Continuous boost from full charge | About 3 s | About 3 s | 3 s in a match, unlimited in Free play |
| Physics updates | 120 Hz | 120 Hz | 120 Hz |
| Maximum ball speed | 60 m/s | 238.5 m/s | 60 m/s |
| Ball rebound speed normal to a fixed surface | About 60% | About 60% | 67% for impacts of 1 m/s or more |

The [RLBot jump model](https://wiki.rlbot.org/v5/botmaking/jumping-physics/) adds lift for 0.025 to 0.20 s depending on the button hold. The estimates above integrate one upright, unboosted jump at 120 Hz with the wiki’s rounded values and brief downward force. Rise is measured from the starting height. There is no second jump in the calculation. Rocket League also allows a second press in the air. Our single press chooses a level jump or directional flip at takeoff. Holding the button does not extend it.

Using [documented boost and gravity](https://wiki.rlbot.org/v5/botmaking/useful-game-values/#physics), forward acceleration divided by gravity is 1.63 in boosted flight versus 1.78 in Satama. The [10.58 m/s² figure](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/RLConst.h#L52-L60) already includes [forward air throttle](https://github.com/RuairiOF/rl-physics/blob/771594d956761cbe27a338e2b6922e52c5f81a8c/docs/findings.md#L62-L70) in this comparison. With the jump impulse spent, the pitch needed to balance gravity is about 38° versus 34° in Satama. At 45° the Model Y gains vertical speed more quickly, but the higher gravity also cuts the correction window after releasing boost. The calculation ignores the speed cap.

[Ground measurements](https://www.smish.dev/rocket_league/ground_control/) give 35 m/s² braking and 5.25 m/s² coasting deceleration. Throttle acceleration falls with speed. In Satama, full throttle starts at 24 m/s² and falls towards 10 m/s² as the car approaches its 22 m/s limit. Braking at full input gives 38 m/s² and coasting removes 6 m/s². Turning slows with speed, and sliding reduces sideways grip. Rocket League uses boost pickups, while the local match recharges on any driving surface. [Ball measurements](https://www.smish.dev/rocket_league/ball_simulation_1/) describe the fraction of incoming normal speed retained on a bounce. This is different from the height reached on the next bounce.

### What to test first

1. **Time to defend.** Start with 128 m. If the defender has too little time to turn, try a 160 m court with the same speed limits. At a steady 36 m/s this changes end-to-end time from 3.56 to 4.44 s. Both estimates assume the car is already at full speed.
2. **Shot placement.** Repeat the lob and record clean goals, post hits and crossbar hits. If shots feel cramped, widen only the opening before increasing ball size.
3. **Air correction.** Compare a jump without boost and the same jump with a short burst. Check whether players can adjust pitch before landing. Keep Circle / B for boost and the right stick for camera orbit throughout.
