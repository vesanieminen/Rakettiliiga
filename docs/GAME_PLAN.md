# Rakettiliiga | Game plan

**v0.5.0 · Desktop browser · One to four local players · Noncommercial**

Choose one of four Finnish arenas and customise your car in the Garage. Lob the ball, jump level, pitch the nose up and boost into a volley. Watch the finish in slow motion.

[Play now](https://vesanieminen.github.io/Rakettiliiga/) · [Offline HTML](https://vesanieminen.github.io/Rakettiliiga/Rakettiliiga.html) · [Controls](#2-controls-and-garage) · [Arenas and physics](#3-arenas-and-the-simulation) · [Playtest](#4-playtest-v050) · [Roadmap](#5-next-steps) · [Scale comparison](#7-how-the-prototype-compares-with-rocket-league)

![An airborne white Model Y lining up a volley over a dark teal court at sunset](satama-concept.png)

*Satama concept art. The playable court uses original procedural scenery. The image uses the [Showroom rear view](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/docs/model-y-rear.jpg) of [BloxBloger’s 2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) as a reference. AI-generated changes include the pose, court, ball, lighting and trails. [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).*

## 1. Play together

**Free play** starts immediately with one to four local players, one shared ball and unlimited boost. There is no clock or opposing bot. After a goal, the ball returns to midfield. Reset your own car independently, reset the shared ball, or launch a repeatable lob for a teammate.

**Play match** offers three ways to compete on one computer.

| Mode | Players | Kickoff and changes during play |
| --- | --- | --- |
| Solo vs bot | 1v1 | Start immediately. When a friend joins, a second bot enters too. The game becomes 2v2 without resetting the ball, clock or score. |
| Co-op vs bots | 2v2 | Warm up until a teammate joins, then face two bots. If either player leaves, one bot leaves too. The rally continues 1v1. |
| Local versus | 2–4 people | Wait for a rival. New players join the smaller team. If one side empties, the clock stops until a rival joins and the next kickoff ends. |

Mint attacks the coral goal and Coral attacks the mint goal. Humans play Mint in both bot modes. The [bots](../src/bots.ts) predict rebounds and jump for low volleys. In pairs, one attacks while the other covers the route back to goal.

**Kickoff.** Everyone faces the ball during the three-second countdown. In 1v1 both cars start straight down the middle, 24 m from the ball. In 2v2 the teams mirror each other at 24 m back and 7 m left or right of centre. This puts all four cars 25 m from the ball. In 2v1 the lone driver starts 25 m back in the middle.

**Demolitions.** Boost into a rival nose-first to knock them out of play for 2.5 seconds. You need at least 33 m/s (about 119 km/h) of forward speed and more than 10 m/s of closing speed along the impact direction. Glancing blows and bumps between teammates leave both cars in play. A full-speed head-on hit can demolish both rivals. In Free play, you can hit any other driver. A countdown shows when your car will return with full boost.

**Scoring.** The whole ball must cross the line inside the frame. A tie after three minutes goes to sudden death. Select **Rematch** to play again.

**Goal replays.** An original [brass and drum fanfare](../src/stadiumAudio.ts) starts with the goal. After 1.2 seconds, a shared camera replays up to three seconds at 0.8× speed and shows the last touch and ball speed. The [recorder](../src/replay.ts) captures the ball, cars, jets, skids, demolitions and pad timers at 120 Hz. The match clock and fuel use pause during playback.

Press Cross / A on another controller or Enter on an unused keyboard to join. Hold Create / View or Backspace for 0.8 seconds or choose **Leave** from pause. Disconnecting frees a seat. When the last person leaves, the main menu returns.

Only human players get a camera, ball indicator, speed and boost display. Two players share stacked views, switching to side by side on very wide screens. With three players, one wide view sits above two smaller views. Four players use a two-by-two grid.

## 2. Controls and Garage

Use a controller with a standard browser mapping. The keyboard can occupy one of the four player slots.

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Accelerate / brake, then reverse | R2 / L2 | RT / LT | W / S |
| Steer, or yaw in the air | Left stick horizontal | Left stick horizontal | A / D |
| Pitch nose down / up in flight | Left stick forward / back | Left stick forward / back | W / S |
| Jump or directional flip | Cross | A | Space |
| Turbo boost | Circle | B | Shift |
| Powerslide while steering | Hold Square | Hold X | Hold X |
| Switch yaw to air roll | Hold L2 or L1 | Hold LT or LB | Hold Q |
| Orbit your car | Right stick | Right stick | Arrow keys |
| Toggle ball camera | Triangle | Y | E |
| Free play lob / reset car / reset ball | D-pad up / down / left | D-pad up / down / left | T / R / F |
| Join / pause | Cross / Options | A / Menu | Enter / Esc |
| Leave | Hold Create | Hold View | Hold Backspace |
| Skip goal replay | Cross or Square | A or X | Space, Enter or X |

**Jump timing.** Centre the stick, press Jump, then pull back to raise the nose. Pulling back *before* pressing Jump produces a backflip. For a level keyboard launch, release all four movement keys before pressing Space. The stick has a 15% dead zone on each axis. A combined deflection of 50% or more at takeoff selects a flip relative to the car, including diagonals. Holding Jump does not extend the jump or trigger another on landing.

**Air steering.** Move the stick left or right to turn around the arena’s vertical axis, even when the car is tilted. Hold L2 / LT / Q to roll around the car’s nose instead. You can still pitch and boost while rolling. On the keyboard, S raises the nose in flight and brakes or reverses on the ground.

**Camera.** Move the right stick horizontally to orbit the car through 360° and vertically to change elevation. This temporarily overrides chase or ball tracking and leaves steering and flight controls unchanged. Release the stick to ease back. The camera follows the driving surface around the walls and ceiling and stays clear of the glass.

### Garage

Open the Garage from the main menu or pause screen. Rotate the car with the right stick or drag with the mouse. Choose **Apply** to save each player’s choices in this browser when local storage is available. Team labels identify each side independently of paint.

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Select P1–P4 | D-pad up / down | D-pad up / down | ↑ / ↓ |
| Change finish | D-pad left / right | D-pad left / right | ← / → |
| Change car | L1 / R1 | LB / RB | Q / E |
| Change goal effect | L2 / R2 | LT / RT | A / D |
| Preview effect | Square | X | X |
| Test Roadster Rocket thrusters | Triangle | Y | T |
| Apply / cancel | Cross / Circle | A / B | Enter / Esc |

The [fleet](../ASSETS.md) includes the Tesla Model Y Performance, Model 3, Model S, Model X, Cybertruck, Roadster, Cybercab, Semi and Roadster Rocket. All nine use the same handling, collision shape and boost capacity. Each offers the six Showroom finishes plus Solar Gold. The **Semi** has rebuilt wheels with single front tyres and paired rear tyres on both rear axles. Their rotation stays in sync as the camera moves between near and distant views.

The **2026 Roadster Rocket** and **Cybercab** use original meshes built for the game. The Rocket has its own Garage slot alongside the 2020 Roadster concept. Select **Test thrusters** to see it lift off, spin its fans and deploy the rear wing. During play, four rear jets fire on boost. Four jets underneath respond to jumps, pitch and roll. Two front outlets fire individually to show yaw. These [animations](../src/thrust.ts) follow the controls and give the Rocket no extra thrust.

**Fireworks** sends golden sparks and smaller bursts over the goal. **Aurora** unfurls green, blue and violet curtains. **Supernova** wraps a bright core in spinning rings. **Confetti** showers the goal with foil and ribbons.

## 3. Arenas and the simulation

Open **Arenas** from the main menu or pause screen. Preview the courts with the D-pad, L1 / R1, LB / RB or the arrow keys. Press Cross / A / Enter to select a court or Circle / B / Esc to cancel. The browser remembers the selection when local storage is available. Switching courts from pause preserves the ball, cars, score and match clock.

| Arena | Setting | Court markings |
| --- | --- | --- |
| Satama | Sailboats and islands beyond the timber arches of Helsinki harbour at sunset | Deep teal court with bright lines |
| Revontuli | Snowy pines and lit cabins beside a frozen lake in Lapland | A snowflake at midfield and aurora reflections on ice |
| Louhos | Terraced granite, cranes and floodlights in the midday sun | Concrete slabs, yellow chevrons and hazard stripes |
| Talvipuutarha | Rain on the glass vault above a tropical garden | Botanical patterns and brass details |

All four courts use the same physics, including tyre grip on ice. Mint and coral lights mark the goals. A curved seam shows the ball’s spin, and a ring on the floor marks the spot below it.

| Element | v0.5.0 | Gameplay |
| --- | --- | --- |
| Court | 128 × 80 m, 28 m ceiling | The floor, four walls and ceiling flow into one continuous driving surface through 7.5 m bends. |
| Goals | 24 m wide, 8 m high, 8 m deep | Cars and the ball can enter either goal. The curved net connects the floor, sides, back and inside roof. |
| Ball | 3.6 m diameter | About three quarters of a Model Y length. Off-centre hits change its direction and spin. |
| Juniper | 4.79 m long | Separate wheel pivots, brake lights, twin boost trails and a simpler mesh at distance. |

The [Showroom preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L68) provides the Model Y length used in the comparison below. The arena dimensions are original playtest choices. At steady speed a 64 m run from midfield to goal takes about 2.3 seconds on throttle or 1.8 seconds at maximum boost.

### Boost pads

Matches and warm-ups use six [shared pads](../src/fuel.ts). From the centre of the court, the two rows sit at **x = ±30 m**, each with pads at **z = −54, 0 and +54 m**. This places four pads near the corners and two at midfield. Each pickup area fits on the flat floor before the banks.

A full tank gives three seconds of continuous boost. Drive within 2.4 m of an active pad on the floor to refill. A full car leaves the pad available. If two eligible cars arrive together, the closer one gets it. The lightning bolt disappears and the ring fills over eight seconds. Kickoff restores all pads and tanks. Free play always has unlimited boost.

### Driving and flight

The [physics module](../src/physics.ts) runs at 120 fixed steps per second. Each bend turns the car and its momentum together. A vertical wall needs 8 m/s (29 km/h) and a ceiling needs 15 m/s (54 km/h). These thresholds also apply inside the [goals](../src/goal.ts). Drive straight into an empty goal at speed to climb the back net, cross the inside roof upside down and emerge above the crossbar. Jump while the tyres still grip to launch away from the surface. Slow down too much and the car falls.

- **Drive.** On level ground, speed tops out at 28 m/s on forward throttle, 25 m/s in reverse and 36 m/s with boost. Boost also applies forward throttle. Gravity slows a climb and speeds up a descent.
- **Turn.** At 28 m/s and full steering, the tyres slip about 2.6° from the direction the car faces. Steering builds from zero at rest to full response at 2.5 m/s, then eases as speed increases.
- **Powerslide.** Hold Square / X while steering to swing the tail out. Starting at 28 m/s with full throttle and steering, the car slides at about 31° after a quarter second and 46° after half a second. [Smoke](../src/skid.ts) and [tyre squeal](../src/driveAudio.ts) build with sideways speed. Release the button and centre the stick to regain grip in about a quarter second.
- **Launch.** A level jump adds 9.6 m/s away from the surface. A flip uses 12 m/s of lift and adds 7 m/s in the selected direction, limiting forward and lateral speed as needed to preserve clearance at the speed cap. Rotation starts 0.16 s after launch and takes 0.6 s. Contact with the enclosure, ball or another car can interrupt it.
- **Fly.** Boost adds 32 m/s² along the nose against 18 m/s² of downward gravity. Release it to coast. Poor landings roll back onto the tyres.
- **Contact.** An oriented rounded box follows the chassis for ball hits. A pair of lengthwise capsules handles two-car contact. The ball loses speed to drag, caps at 60 m/s and keeps 67% of incoming speed perpendicular to a fixed surface on hard rebounds. Very soft contacts settle. The goal check counts each complete crossing once.

The fixed-step simulation gives a level jump about 2.52 m of rise and 1.06 s aloft. From 28 m/s on level ground, releasing the throttle stops the car in 1.28 s over 17.70 m. Full braking takes 0.44 s and 6.01 m.

## 4. Playtest v0.5.0

### Quick browser loop

Use Node 24 and run `npm ci` once from the repository root. Start the game with `npm run dev` and open the local address it prints. Begin in **Free play** with a physical controller. Switch to a match for the kickoff, team and fuel drills.

| Try | What to watch for |
| --- | --- |
| Press D-pad up and jump together with the stick centred, pull back for a quarter second, then hold Circle / B | The car starts at 11 m/s with a lob 20 m ahead. The ball rises and then descends through about 5.8 m after 1.1 s if untouched. Repeat to practise an aerial. |
| Jump in all eight directions | Check front and rear clearance, diagonal rotation and recovery after hitting a bank. |
| Repeat a tight turn with and without Square / X | Compare slight tyre slip with a sustained powerslide. Look for smoke and listen for tyre scrub only during a slide. Release and check how quickly grip returns. |
| Brake to a stop and keep holding the trigger | Check that reverse reaches 90 km/h in under a second from rest. Steer both ways in reverse. |
| Raise the nose and steer, then hold L2 / LT / Q and steer again | The first input turns the car around the vertical axis. The second rolls it around its nose. Try boosting and pitching during the roll. |
| Drive into each goal without the ball | Keep the throttle down through the back net and inside roof. Check the camera near both posts and above the crossbar. Driving in alone must leave the score unchanged. |
| Boost up a wall and across the ceiling | Check that the car follows each bend at speed. Jump off while moving, then repeat and release the controls on the wall or ceiling. The car should lose grip as it slows and fall towards the floor. |
| Orbit while driving and in flight | Check that the right stick moves only your camera. Release it near a wall with ball tracking on. |
| Join, leave and rejoin during a rally | Check the layout at each player count, separate views, shared ball and unaffected controls for remaining players. |
| Start Solo vs bot, then join and leave mid-rally | Check that 1v1 becomes 2v2 and returns to 1v1. Watch for a continuous ball path and clock, with a split screen only for the two humans. |
| Start Co-op vs bots and Local versus | Check the mirrored kickoff positions, then try a countdown, a controller disconnect, overtime and rematch. |
| Boost nose-first into a stationary rival, then repeat against a teammate | Look for a burst of debris and listen for the impact. Only the rival should disappear and return after 2.5 seconds with full boost. Try a mutual head-on hit in Free play. |
| Empty a tank and drive through a lightning bolt | Check that only one car gets a refill, the pad returns after eight seconds and the next kickoff restores every pad. |
| Change cars, paint and effects for two players | Preview each effect. Check apply, cancel and saved choices after reopening the Garage. |
| Drive the Semi past a second player | Watch the front wheels steer and the paired rear tyres roll. Check for wobble or a jump in rotation as the Semi moves away. |
| Select the Roadster Rocket and press Triangle / Y / T | Watch the lift, fans, rear jets and wing. In Free play, try yaw and roll separately to see different jets fire. |
| Preview all four arenas, cancel, then switch from pause | Verify that cancelling restores the previous court and applying a change preserves the rally. Check ball visibility and the six pad positions in each setting. |
| Score twice | Listen for one fanfare per goal. Watch the first replay through and skip the second. Verify that the music fades on skip, the last touch is correct and each goal adds one point. |

### Automated checks

Run `npm run check` to execute simulation tests, check TypeScript, build with Vite and run the Playwright browser checks. The browser runner uses Chromium. Set `CHROMIUM_BIN` to point to a local installation or run `npx playwright install chromium` if needed. Inspect the PNG captures under `test-results/` for clipping, camera framing and split-screen readability. For a quicker iteration, run `npm test` for physics and session checks, or `npm run playtest` against an existing build.

The browser checks use virtual gamepads and exercise the build under the `/Rakettiliiga/` path. Confirm input latency, audio activation and frame rate on physical hardware. Aim for 60 fps at 1080p and record the hardware, player count and resolution when diagnosing slowdowns.

## 5. Next steps

Compare four-player frame rates and ball visibility in the same aerial drill across all four arenas. Check whether drivers can reach the corner pads and turn back towards goal before the opposing team shoots.

Review bot positioning and passing lanes before adding difficulty settings. Online matches remain a possible extension and would need networking services beyond the static site.

## 6. Build and credits

The [project](https://github.com/vesanieminen/Rakettiliiga) uses TypeScript, Three.js, the Gamepad API and WebGL 2. A single renderer draws each view into a separate rectangle and adjusts resolution as frame times change. Web Audio synthesizes the motor, boost thrusters, tyre scrub, impacts and goal music.

`npm run build` creates the site in `dist/` and a standalone `dist/Rakettiliiga.html`. GitHub Actions publishes both. Share the [game link](https://vesanieminen.github.io/Rakettiliiga/) for a preview of the [main menu](../public/social/main-menu.png). For offline play, right-click [Rakettiliiga.html](https://vesanieminen.github.io/Rakettiliiga/Rakettiliiga.html), choose **Save link as** and open the saved file in a WebGL 2 browser.

[BloxBloger’s 2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) is licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The game uses an adapted copy of the [Showroom GLB](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/public/models/model-y.glb). Preserve the author, source, licence and modifications in the [asset notices](../ASSETS.md) and in-game credits. Commercial use requires permission or a replacement asset.

## 7. How the prototype compares with Rocket League

**The prototype plays on a much smaller field relative to the car.** A straight run between goal lines spans 26.7 Model Y lengths here and about 85 Octane collision-box lengths in standard Rocket League. At full speed the run takes 3.56 s here and 4.45 s there. Both times assume a flying start at maximum speed.

### How to read the scale

[RLBot’s community measurements](https://wiki.rlbot.org/v5/botmaking/useful-game-values/) use 100 game units per metre. The comparison uses standard Soccar without mutators. These figures come from community documentation and simulation research. Individual arenas and vehicle bodies can differ.

- **Car reference.** [RocketSim](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/Sim/Car/CarConfig/CarConfig.cpp#L7-L21) models the Octane collision box as 1.20507 m long and 0.866994 m wide. The widely quoted [1.1801 m length](https://github.com/OfficialHalfwayDead/ProcessedPatchResults/blob/0ce0d414c62ea5e489027d8e103ef4dc314063fd/Cars/Octane.json#L4-L8) describes the asset box. [Independent findings](https://github.com/RuairiOF/rl-physics/blob/771594d956761cbe27a338e2b6922e52c5f81a8c/docs/findings.md#L118-L130) distinguish those two measurements.
- **Model Y reference.** The [Showroom preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L68) uses 4.79 m. [Tesla’s Performance specifications](https://www.tesla.com/ownersmanual/modely/en_gb/GUID-1E76B638-7B12-4D9A-8767-94B7F1E92A0E.html#D1E21182__GUID-97EFF5AA-F902-4BEC-80AB-CF343C2B443D) give 4.796 m long, 1.920 m wide without mirrors and 1.611 m tall. The prototype uses the 4.79 m model for this comparison. Its rounded collision box for ball contact is 4.78 m long and 1.92 m wide.
- **Two useful comparisons.** The Model Y is 3.975 times as long and 2.215 times as wide as the Octane box. The length comparison holds constant the number of car lengths a player must travel. The width comparison helps judge how much room a car has to block a shot. Neither is a prescription for the arena.

### Arena and ball

All dimensions are in metres. The two middle columns show hypothetical sizes using a single multiplier throughout each column. Each starts from the same standard field. The last column shows the dimensions shared by all four playable arenas.

| Measurement | Rocket League | By car length | By car width | Rakettiliiga |
| --- | ---: | ---: | ---: | ---: |
| Pitch length, excluding goals | 102.40 | 407.0 | 226.8 | 128 |
| Pitch width | 81.92 | 325.6 | 181.4 | 80 |
| Ceiling | 20.48 | 81.4 | 45.4 | 28 |
| Goal width | 17.86 | 71.0 | 39.5 | 24 |
| Goal height | 6.43 | 25.5 | 14.2 | 8 |
| Goal depth | 8.80 | 35.0 | 19.5 | 8 |
| Ball diameter | 1.825 | 7.25 | 4.04 | 3.60 |

[RLBot’s field measurements](https://wiki.rlbot.org/v5/botmaking/useful-game-values/#basic-dimensions) give half-width and half-length to the walls, and the distance from goal centre to each post. The table doubles these distances. [RocketSim](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/RLConst.h#L12-L16) agrees on the 20.48 m ceiling. [RLGym](https://github.com/RLGym/rlgym/blob/2fc8d435663454b7fe45d2556777efd65cba8c2d/rlgym/rocket_league/common_values.py#L1-L18) lists 20.44 m. The [ball radius is 0.9125 m](https://github.com/RLGym/rlgym/blob/2fc8d435663454b7fe45d2556777efd65cba8c2d/rlgym/rocket_league/common_values.py#L65-L66), while its centre rests 0.9315 m above the floor.

The Rakettiliiga ball spans **1.88 car widths** versus **2.10** for the reference. The bigger difference is the target. Our goal spans **6.67 ball diameters** across and **2.22** high versus **9.78** across and **3.52** high. Expect less margin near the posts and crossbar. A single defender also occupies more of the opening.

### Driving and flight

The table gives reported values, a mathematical comparison at the same **car-length scale and elapsed time**, and the running prototype. For the middle column, linear distance, speed and acceleration each multiply by 3.975. Time, angles and dimensionless ratios stay the same. This exercise illustrates the effect of the scale choice. The last column gives current playtest values.

| Quantity | Rocket League | By car length, same time | Rakettiliiga |
| --- | ---: | ---: | ---: |
| Speed on throttle alone | 14.10 m/s | 56.0 m/s | 28 m/s |
| Maximum car speed | 23 m/s | 91.4 m/s | 36 m/s |
| Deceleration with throttle released | 5.25 m/s² | 20.9 m/s² | 22 m/s² |
| Deceleration under full braking | 35 m/s² | 139.1 m/s² | 64 m/s² |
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

Using [documented boost and gravity](https://wiki.rlbot.org/v5/botmaking/useful-game-values/#physics), forward acceleration divided by gravity is 1.63 in boosted flight versus 1.78 in Rakettiliiga. The [10.58 m/s² figure](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/RLConst.h#L52-L60) already includes [forward air throttle](https://github.com/RuairiOF/rl-physics/blob/771594d956761cbe27a338e2b6922e52c5f81a8c/docs/findings.md#L62-L70) in this comparison. With the jump impulse spent, the pitch needed to balance gravity is about 38° versus 34° in Rakettiliiga. At 45° the Model Y gains vertical speed more quickly, but the higher gravity also cuts the correction window after releasing boost. The calculation ignores the speed cap.

[Ground measurements](https://www.smish.dev/rocket_league/ground_control/) supply the reference braking and coasting values. In Rakettiliiga, forward acceleration at full throttle starts at 40 m/s² and falls towards 20 m/s² as the car approaches 28 m/s. Both games use boost pickups. [Ball measurements](https://www.smish.dev/rocket_league/ball_simulation_1/) describe the fraction of incoming normal speed retained on a bounce, which differs from the fraction of height recovered.

### What to test first

1. **Time to defend.** Start with 128 m. If the defender has too little time to turn, try a 160 m court with the same speed limits. At a steady 36 m/s this changes end-to-end time from 3.56 to 4.44 s. Both estimates assume the car is already at full speed.
2. **Shot placement.** Repeat the lob and record clean goals, post hits and crossbar hits. If shots feel cramped, widen only the opening before increasing ball size.
3. **Air correction.** Compare a jump without boost and the same jump with a short burst. Check whether players can adjust pitch before landing. Keep Circle / B for boost and the right stick for camera orbit throughout.
