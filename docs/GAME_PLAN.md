# Tesla League | Game plan

**v0.17.0 · Desktop and mobile browsers · One to four local players · Noncommercial**

Choose one of twelve arenas and customise your car in the Garage. Lob the ball, jump level, pitch the nose up and boost into a volley. Watch the finish in slow motion.

[Play now](https://vesanieminen.github.io/Rakettiliiga/) · [Offline HTML](https://vesanieminen.github.io/Rakettiliiga/Tesla-League.html) · [Controls](#2-controls-and-garage) · [Arenas and physics](#3-arenas-and-the-simulation) · [Playtest](#4-playtest-v0170) · [Roadmap](#5-next-steps) · [Scale comparison](#7-how-the-prototype-compares-with-rocket-league)

![An airborne white Model Y lining up a volley over a dark teal court at sunset](satama-concept.png)

*Satama concept art. The playable court uses original procedural scenery. The image uses the [Showroom rear view](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/docs/model-y-rear.jpg) of [BloxBloger’s 2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) as a reference. AI-generated changes include the pose, court, ball, lighting and trails. [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).*

## 1. Play together

**Free play** starts immediately with one to four local players, one shared ball and unlimited boost. There is no clock or opposing bot. After a goal, all cars return to their starting lanes and the ball returns to midfield. Reset your own car independently, reset the shared ball, or launch a repeatable lob for a teammate.

**Play match** lets you drive or watch. Select the team size and bot difficulty before kickoff. Press left or right on Play vs bots, Spectate, Co-op vs bots or Choose teams to change the size. Co-op starts at 2v2.

| Mode | Players | Kickoff and changes during play |
| --- | --- | --- |
| Play vs bots | 2v2, 3v3, 4v4 | The first driver joins Mint. Bots fill each vacant position and take over as people leave. |
| Spectate | 2–8 bots | Watch in broadcast view or follow any car. **Join Mint** takes over a bot without changing the ball, clock, score, car position or charge. |
| Solo vs bot | 1v1 | Start immediately. When a friend joins, a second bot enters too. The game becomes 2v2 without resetting the ball, clock or score. |
| Co-op vs bots | 2v2, 3v3, 4v4 | The match starts when a second driver joins. In 3v3 and 4v4, bots fill every remaining slot. Friends can take over bot teammates or hand their cars back mid-match. In 2v2, play continues 1v1 if one teammate leaves. |
| Local versus | 2–4 people | Wait for a rival. New players join the smaller team. If one side empties, the clock stops until a rival joins and the next kickoff ends. |
| Choose teams | 1v1 to 4v4 | Up to four people can choose either side. Bots fill vacant positions on both teams and take over as people leave. |

In **Choose teams**, join with Cross / A or Enter. The game places new players on the side with fewer humans, starting with Mint. Use left for Mint and right for Coral or tap a driver to move them. When all cars have human drivers, switching sides swaps the drivers in opposite lanes. Select **Start match** when ready.

**Pause → Choose teams** changes the lineup during a match. Each player keeps their garage choices and camera mode. Each car on the field keeps its position, velocity and boost. The score and clock stay put. Rematches keep the same lineup. To choose a side when joining mid-match, hold left or right while pressing Cross / A or Enter.

Mint attacks the coral goal and Coral attacks the mint goal. Stripes, underglow and boost trails identify the team while the car retains its Garage paint.

**Bot difficulty.** In 2v2, the supporting car follows the ball across midfield and rotates behind the attacker. Two bot teammates alternate the lead on tied kickoffs after goals. [Bots](../src/bots.ts) rotate between attacking, covering, moving wide and keeping goal. Easy bots aim less precisely and drive without boost. Normal bots predict bounces and jump for low volleys. Hard bots plan further ahead, aim for the far post and boost back to defend. The same setting applies to both teams.

**Ball magnet.** This assist starts off. The match setting determines how each human starts against bots. Use D-pad right, M, Numpad 6 or the touch Magnet button to toggle it individually. A spiral shows the pull on a ball within 54 m. Attraction falls off over the outer 22 m. All magnets together can accelerate the ball by up to 32 m/s². Using the magnet does not count as a touch. The assist pauses during countdowns and respawns.

**Kickoff.** Everyone faces the ball during the three-second countdown. Three red lights and beeps lead into a higher start tone. The last ten seconds of regulation have a separate countdown with double beeps for the last three. In 1v1 both cars start in the middle, 36 m from the ball. In 2v2 the teams mirror each other at 36 m back and 10.5 m left or right of centre. This puts all four cars 37.5 m from the ball. In 2v1 the lone driver starts 37.5 m back in the middle. In 3v3 a third car covers the centre 52 m back. In 4v4 a pair starts 52 m back at offsets of ±25 m. Every slot has a mirrored opponent in even matches.

**Demolitions.** Boost into a rival nose-first to knock them out of play for 2.5 seconds. You need at least 33 m/s (about 119 km/h) of forward speed and more than 10 m/s of closing speed along the impact direction. Glancing blows and bumps between teammates leave both cars in play. The faster car survives the hit. At equal speeds both cars explode. The blast leaves a team-coloured shockwave, flying debris and smoke. In Free play, you can hit any other driver. A countdown shows when your car will return with full boost.

**Scoring.** The whole ball must cross the line inside the frame. A tie after three minutes goes to sudden death. Select **Rematch** to play again.

**Goal replays.** An original [brass and drum fanfare](../src/stadiumAudio.ts) starts with the goal. After 1.2 seconds, a shared camera replays up to three seconds at 0.8× speed and shows the last touch and ball speed. The [recorder](../src/replay.ts) captures the ball, cars, jets, skids, demolitions and pad timers at 120 Hz. The match clock and fuel use pause during playback.

Press Cross / A on another controller or Enter on an unused keyboard to join. Hold Create / View or Backspace for 0.8 seconds or choose **Leave** from pause. Disconnecting frees a seat unless the touch controller takes over. When the last person leaves a fixed-size bot match, the broadcast resumes with all cars under bot control. Other modes return to the main menu.

Only human players get a camera, ball indicator, speed and boost display. Two players share stacked views, switching to side by side on very wide screens. With three players, one wide view sits above two smaller views. Four players use a two-by-two grid.

## 2. Controls and Garage

### Touch controls

On a touch device, tap a mode to play. The [virtual controller](../src/touch.ts) appears during play in portrait and landscape when the browser sees no standard gamepad. It handles multiple fingers independently. The first connected gamepad takes over the touch driver’s seat. If the last controller disconnects, touch takes over the same car. Pausing, rotating or switching input releases held buttons.

The left stick steers. Push up or down for analogue drive or reverse. The separate Drive and Brake buttons override the vertical pedal input. Steer while holding Slide for a powerslide. In the air the stick turns and pitches the car, and Brake becomes Roll. Tap Jump twice with the stick centred and Drive held for extra lift. Hold the stick fully forward through both taps for a forward flip. Hold Boost to fly. Drag the field to look around or tap Cam for ball tracking.

In Free play, Lob sets up an aerial shot, Ball returns the ball to the centre, and Reset returns your car. Tap Skip during a goal replay.

### Sound

All four goal celebrations, including previews, play about 8 dB lower than in v0.11.0. Driving, boost and demolition levels are unchanged.

The [drive profiles](../src/driveAudio.ts) give each model a different motor pitch and balance of motor, tyre and wind sounds. The motor pitch follows wheel speed through a single reduction gear. Acceleration brings out the traction motor, braking shifts the sound towards higher harmonics and steady cruising lets the tyres and wind come forward. Tyre noise drops out in flight. Each boost uses a separate opening, loop and release. Loops start at a different point for each local player.

The physics simulation reports launch, landing and impact events. Closing speed changes the pitch and volume of a hit. Posts and crossbars ring, softer ball touches thud and fast shots have a sharper attack. One shared mix places contacts relative to the nearest local car or spectator view. The crowd sits behind the action during matches and drops out in Free play.

Open the speaker on the main menu or choose **Sound settings** from pause. Move up or down between rows and left or right to try each option. The boost choices apply immediately to all drivers and the Garage. The browser remembers your preferences when storage is available.

- **Volume** sets the gain on ignition, the sustained jet and the release. Off, Low, Medium and High use 0%, 23%, 42% and 70% of the full signal respectively. Low is the default. Boost volume leaves the motor, road noise and goal music unchanged.
- **Sound** selects Air, Electric or Pulse. Air emphasises escaping gas. Electric adds a rising compressor sound. Pulse adds a low flutter to the exhaust. Each voice has a valve opening, a sustained jet and a short pressure release. Select **Preview boost** to listen again.

### Gamepad, mouse and keyboard

Use a controller with a standard browser mapping. The keyboard can occupy one of the four player slots.

**Mouse + keys** is the default desktop layout. Hold left click to boost while you jump with right click. For the previous layout, open **Controls → Keyboard only**. Space jumps, Shift boosts, X slides, E tracks the ball and Q with A or D rolls. Both layouts use one player slot and the game remembers your choice.

| Action | PlayStation | Xbox | Mouse + keys |
| --- | --- | --- | --- |
| Accelerate / brake, then reverse | R2 / L2 | RT / LT | W / S |
| Steer, or yaw in the air | Left stick horizontal | Left stick horizontal | A / D |
| Pitch nose down / up in flight | Left stick forward / back | Left stick forward / back | W / S |
| Jump, then jump again or flip | Cross | A | Right click |
| Turbo boost | Circle | B | Left click |
| Powerslide while steering | Hold Square | Hold X | Shift or X |
| Switch yaw to air roll | Hold L2 | Hold LT | Shift + A/D or Q/E |
| Orbit your car | Right stick | Right stick | Middle drag or arrow keys |
| Toggle ball camera or cycle spectator view | Triangle | Y | Space |
| Toggle magnet against bots | D-pad right | D-pad right | M or Numpad 6 |
| Free play lob / reset car / reset ball | D-pad up / down / left | D-pad up / down / left | T / R / F |
| Join / pause | Cross / Options | A / Menu | Enter / Esc |
| Leave | Hold Create | Hold View | Hold Backspace |
| Skip goal replay | Cross or Square | A or X | Right click, Enter or X |

**Jump timing.** The first press launches straight away from the driving surface. Hold Jump to rise higher or release it early to cut thrust. Release and press Jump again within two seconds, before landing. The second press reads the current stick position, including any direction held through takeoff.

- **Extra lift** pushes the car in the direction its roof points. Keep the stick centred or release the movement keys. You can hold R2 / RT or the touch Drive button throughout.
- **Flip** by pointing the stick at least halfway in any direction, including diagonals. Hold forward through both jumps for a forward flip. On the keyboard, hold W and right-click twice.

The **2nd jump** indicator clears when the two seconds expire, you use the press or the wheels land. Falling off the wall or ceiling gives no extra jump. Push the stick against a flip or click L3 / LS to brake the spin progressively. On keyboard, use the opposite movement key. Holding Jump never triggers another jump. The stick has a 15% dead zone on each axis.

**Air steering.** Pitch responds as soon as the car leaves the surface, even if you were already holding a direction. Push forward or hold W to gently lower the nose. Pull back or hold S to raise it. Move the stick left or right to turn around the arena’s vertical axis, even when the car is tilted. Hold L2 / LT / Shift to roll around the car’s nose instead. You can still pitch and boost while rolling.

**Camera.** The horizon stays level through flips, wall rides and inverted driving. Move the right stick horizontally to orbit the car through 360° and vertically to change elevation. Release it to ease back to chase or ball tracking. The camera adjusts near the glass and goalposts to keep the car in view.

Open the camera icon on the main menu or **Camera settings** while paused for a live preview. Standard, Wide, Close and Elevated set the field of view, distance, height, angle, stiffness, swivel speed and transition speed. Higher stiffness keeps the camera closer during acceleration and follows turns faster. Swivel controls manual orbit. Transition controls ball tracking and how quickly the camera returns. Shake and vertical swivel inversion are independent switches. Settings apply to all local drivers and save immediately in this browser when storage is available.

### Garage

Open **Pause → Garage** in local multiplayer. Each driver gets a separate car preview and menu. Use your own controls to change your car, paint and goal effect. **Apply** saves only your choices. **Cancel** restores your last saved choices. You can **Edit again** while others are choosing. The Garage closes when everyone finishes.

Open **Garage** from the main menu with multiple controllers connected to customise cars together before kickoff. With one controller, use ↑ / ↓ to prepare all four slots in turn. Rotate the car with the right stick or drag with the mouse. Choose **Apply** to save each player’s choices in this browser when local storage is available. Team labels identify each side independently of paint.

| Action | PlayStation | Xbox | Keyboard |
| --- | --- | --- | --- |
| Select P1–P4 (single menu before play) | D-pad up / down | D-pad up / down | ↑ / ↓ |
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

Choose **Graphics** on the main menu or while paused. **High detail** is the default, with clear-coat highlights, physically based court materials, arena lighting, shadows and reflections on polished surfaces. Choose **Performance** to use the lighter lighting and effects. The ball has 32 curved panels in both modes. High detail adds relief, variable roughness and glowing insets.

Enable **Graphics → FPS counter → On** to see how many frames the game renders per second. One counter covers all split-screen views. It updates twice a second and starts off. The browser remembers the setting separately from rendering quality.

The browser remembers your choice, including an earlier selection of Performance. Both settings adjust resolution as you play. High detail also turns off the extra reflection pass in split screen or under heavy load. You can switch back mid-match without losing your score or resetting the cars.

Open **Arenas** from the main menu or pause screen. Preview the courts with the D-pad, L1 / R1, LB / RB or the arrow keys. Press Cross / A / Enter to select a court or Circle / B / Esc to cancel. The browser remembers the selection when local storage is available. Switching courts from pause preserves the ball, cars, score and match clock.

| Arena | Setting | Court markings |
| --- | --- | --- |
| Satama | Sailboats and islands beyond the timber arches of Helsinki harbour at sunset | Deep teal court with bright lines |
| Revontuli | Snowy pines and lit cabins beside a frozen lake in Lapland | A snowflake at midfield and aurora reflections on ice |
| Louhos | Terraced granite, cranes and floodlights in the midday sun | Concrete slabs, yellow chevrons and hazard stripes |
| Talvipuutarha | Rain on the glass vault above a tropical garden | Botanical patterns and brass details |
| Katsomo | A cup final with packed stands and a wave-shaped canopy | Alternating bands of grass |
| Kajo | Midnight above the city and its elevated trains | Reflective violet court with a neon grid |
| Kiertorata | A station in orbit with solar arrays facing Saturn | Steel landing deck with range markings |
| Syvänne | An undersea research tunnel surrounded by fish and jellyfish | Turquoise tiles with rippling light |
| Hietikko | A coastal regatta with beach huts and a striped lighthouse | Wind-swept sand |
| Ruska | A timber bridge in an autumn forest | Planks scattered with fallen leaves |
| Valimo | A steelworks at night with glowing furnaces and showers of sparks | Dark metal and amber hazard stripes |
| Huippu | Gondolas above a mountain observatory | Skate marks on pale alpine ice |

All twelve courts use the same physics, including tyre grip on ice. Mint and coral lights mark the goals. The ball’s stitched panels and luminous badges show its spin, and a ring on the floor marks the spot below it.

| Element | v0.17.0 | Gameplay |
| --- | --- | --- |
| Court | 192 × 144 m, 36 m ceiling | The floor, four walls and ceiling flow into one continuous driving surface through 7.5 m bends. |
| Goals | 32 m wide, 11 m high, 12 m deep | Cars and the ball can enter either goal. The curved net connects the floor, sides, back and inside roof. |
| Ball | 5.4 m diameter | About 1.13 Model Y lengths. Off-centre hits change its direction and spin. |
| Juniper | 4.79 m long | Separate wheel pivots, brake lights, twin boost trails and a simpler mesh at distance. |

The [Showroom preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L68) provides the Model Y length used in the comparison below. The arena dimensions are original playtest choices. At steady speed the 96 m run from midfield to goal takes about 3.43 seconds on throttle or 1.78 seconds at maximum boost.

### Boost pads

All twelve courts share the same dimensions and six [perimeter pads](../src/fuel.ts). Four gold bolts in the corners (x = ±62 m, z = ±86 m) fill the tank. They have a 2.4 m radius and return after eight seconds. Two small blue bolts halfway along the side walls (x = ±62 m, z = 0) add 12 percentage points each, up to a full tank. They have a 1.5 m radius and return after four seconds. The layout scales to longer courts by spacing one to four small pads evenly along each side wall.

A full tank gives three seconds of continuous boost. Drive over an active pad on the floor to collect it. A full car leaves the pad available. If two eligible cars arrive together, the closer one gets it. The lightning bolt disappears and the ring fills during the cooldown. Kickoff restores all pads and tanks. Free play always has unlimited boost.

### Driving and flight

The [physics module](../src/physics.ts) runs at 120 fixed steps per second. It combines gravity, speed-dependent downforce and the curvature along the car’s path to estimate how hard the tyres press against the surface. On a wall, a slowing car can slide downhill before losing grip.

Momentum carries the car through an upper bend. On the flat ceiling, staying attached takes more than 34 m/s. At the normal throttle limit of 28 m/s, the car falls as soon as the bend ends. Boost sustains 54 m/s. Coasting from that speed releases the car in about 0.91 s. The same rules apply to the [goal roofs](../src/goal.ts).

- **Drive.** On level ground, speed tops out at 28 m/s on forward throttle, 25 m/s in reverse and 54 m/s with boost. Speed streaks appear along the edge of each driver’s view above 12 m/s. Boost also applies forward throttle. Gravity slows a climb and speeds up a descent.
- **Turn.** Full steering gives 1.312 rad/s (75.2°/s) at every driving speed, including boost. This is the earlier 3.28 rad/s base divided by 2.5. Reverse changes the direction of rotation and a parked car stays still. Powerslide has its own constant rate of 3.5 rad/s.
- **Powerslide.** Hold Square / X while steering to swing the tail out. Starting at 28 m/s with full throttle and steering, the car slides at about 34° after a quarter second and 49° after half a second. [Smoke](../src/skid.ts) and [tyre squeal](../src/driveAudio.ts) build with sideways speed. Release the button and centre the stick to regain grip in about a quarter second.
- **Jump.** The first press adds 11.4 m/s away from the surface. A neutral second press adds 10.8 m/s towards the roof of the car. Holding the button supplies 30 m/s² along the launch axis for up to 0.26 s on the first press and 0.18 s on the second. Releasing stops that extra force.
- **Flip.** With at least 50% directional input, the second press adds 7 m/s in the selected direction and applies torque about the corresponding pitch and roll axes for 0.15 s. Angular braking brings the car through roughly one turn in 0.6 s. Near the launch surface, a short upward impulse gives the nose clearance. Countersteering cuts the torque and increases braking. A ball hit changes the car’s velocity without interrupting the flip. The arena or another car can still stop the rotation.
- **Fly.** Boost adds 48 m/s² along the nose against 18 m/s² of downward gravity. Pitch rates reach 5.3 rad/s up and 2.1 rad/s down. Roll reaches 9 rad/s. Holding forward throttle and pitch through launch eases the initial nose dip. Centre and push again for full authority. Release it to coast. Poor landings roll back onto the tyres.
- **Contact.** An oriented rounded box follows the chassis for ball hits. A pair of lengthwise capsules handles two-car contact. The ball loses speed to drag, caps at 60 m/s and keeps 67% of incoming speed perpendicular to a fixed surface on hard rebounds. Very soft contacts settle. The goal check counts each complete crossing once.

A level tap rises 3.56 m. Holding for the full burn raises the peak to 9.11 m. Two short neutral taps 0.27 s apart reach 10.72 m without boost. On the ground at 28 m/s, releasing the throttle stops the car in 1.28 s over 17.70 m. Full braking takes 0.44 s and 6.01 m.

## 4. Playtest v0.17.0

### Quick browser loop

Use Node 24 and run `npm ci` once from the repository root. Start the game with `npm run dev` and open the local address it prints. Begin in **Free play** with a physical controller. Switch to a match for the kickoff, team and fuel drills.

| Try | What to watch for |
| --- | --- |
| On the [published site](https://vesanieminen.github.io/Rakettiliiga/), enter and exit fullscreen from the menu and while paused | Check that the selected session survives. On browsers without fullscreen support, follow the [installation steps](../README.md#fullscreen-and-home-screen-play). |
| Open the installed app online, close it and relaunch offline | Check the icon, camera and touch controls in both orientations. Play a match, switch apps and return. Listen for motor and boost audio when you resume. |
| On a phone, steer with one thumb and use Boost and Jump with the other | Check both orientations. Try a double jump, a flip, an air roll and a powerslide. Pause while holding Drive and check that it releases. |
| Connect a controller during a touch match and then disconnect it | Check that the touch controls disappear and return, without losing the car, score or boost. |
| Change boost volume and sound while paused | Compare each preview and reopen the game to check persistence. With boost set to Off, the motor, wind and scoring cues should remain audible. |
| Press D-pad up and jump together with the stick centred, pull back briefly, then hold Circle / B | The car starts at 11 m/s with a lob 20 m ahead. The ball rises and then descends through about 5.8 m after 1.1 s if untouched. Repeat to practise an aerial. |
| Hold the gamepad or touch stick fully forward or keep W down through both jumps | The first press launches the car straight off the surface. The nose immediately begins to dip gently. The second press starts a forward flip without releasing forward. Repeat with back or S and check for the opposite pitch and flip. |
| Jump twice while holding only R2 / RT or Drive. Repeat with W held for the first jump and released before the second | The second press adds lift in both cases. Check that the **2nd jump** indicator clears and a third press has no effect until landing. |
| Vary the length of one jump, then try the second press just before and after two seconds | Height increases with hold time. The indicator disappears at the deadline. |
| Start a front flip and pull back briefly or click the left stick | Watch the spin slow over several ticks and recover with air steering. |
| Choose Wide, move a slider and reload | Look for Custom, the same saved numbers and a level horizon. |
| Jump while steering, then change direction before the second press | Try a quarter stick for extra lift and three quarters for a flip. The flip follows the direction at the second press. |
| Try a directional second press in all eight directions | Check front and rear clearance, diagonal rotation and recovery after hitting a bank. |
| Repeat a tight turn with and without Square / X | Compare slight tyre slip with a sustained powerslide. Look for smoke and listen for tyre scrub only during a slide. Release and check how quickly grip returns. |
| Brake to a stop and keep holding the trigger | Check that reverse reaches 90 km/h in under a second from rest. Steer both ways in reverse. |
| Raise the nose and steer, then hold L2 / LT / Shift and steer again | The first input turns the car around the vertical axis. The second rolls it around its nose. Try boosting and pitching during the roll. |
| Drive into each goal without the ball | Compare falling off the inside roof on throttle with boosting around the net and out above the bar. Check the camera at both posts. Only the ball can score. |
| Boost up a wall and across the ceiling | Coast to drop and verify that Jump has no effect. Repeat with a deliberate ceiling jump and verify that a second press works. Repeat on throttle alone and watch the car fall as the upper bend ends. |
| Orbit while driving, rolling and crossing the ceiling | Check that the horizon stays level and the right stick moves only your camera. Release it near a wall with ball tracking on. |
| Join, leave and rejoin during a rally | Check the layout at each player count, separate views, shared ball and unaffected controls for remaining players. |
| Start Solo vs bot, then join and leave mid-rally | Check that 1v1 becomes 2v2 and returns to 1v1. Watch for a continuous ball path and clock, with a split screen only for the two humans. |
| Spectate 4v4, switch views, join with four controllers, then leave | All eight cars remain in play. The view switches between one broadcast, individual cars and local split screen. The match continues through each change. |
| Start 3v3 on Easy, Normal and Hard | Watch the different approaches to boost, shots and recovery. Try switching the magnet on and off as the ball moves within range. |
| Start Co-op vs bots at 2v2, 3v3 and 4v4 | Join with a second controller. Check both team sizes, bot teammates, mid-match joins and departures, and rematch at the selected size. |
| Choose teams at 3v3 and 4v4 | Join on opposite sides, check mirrored kickoffs and active bots, switch sides in Pause, then check car choices, clock, fuel, score, drop-ins and rematch. |
| Start Local versus | Check the mirrored kickoff positions, then try a countdown, a controller disconnect, overtime and rematch. |
| Boost nose-first into a stationary rival, then repeat against a teammate | Look for a burst of debris and listen for the impact. Only the rival should disappear and return after 2.5 seconds with full boost. Try a mutual head-on hit in Free play. |
| Empty a tank and drive through a lightning bolt | Check that only one car gets charge, the small blue bolts return in four seconds, gold in eight, and the next kickoff restores every pad. |
| Change cars, paint and effects on two to four controllers at once | Preview each effect. Apply one player’s changes and cancel another’s. Reopen the Garage and check each saved car. Join the match in a different order and check the same cars appear. |
| Drive the Semi past a second player | Watch the front wheels steer and the paired rear tyres roll. Check for wobble or a jump in rotation as the Semi moves away. |
| Select the Roadster Rocket and press Triangle / Y / T | Watch the lift, fans, rear jets and wing. In Free play, try yaw and roll separately to see different jets fire. |
| Hold left click, right-click twice with W down, release boost, then tap Space | Verify that both jumps work while boosting. The second triggers a front flip and Space toggles tracking. |
| Switch graphics modes while paused on Kajo, then add a second driver | Compare the reflected skyline, shadows and ball relief. Confirm the rally resumes in place and the second view disables the extra reflection pass. |
| Preview all twelve arenas, cancel, then switch from pause | Verify that cancelling restores the previous court and applying a change preserves the rally. Check ball visibility and the six pad positions in each setting. |
| Score twice | Listen for one fanfare per goal. Watch the first replay through and skip the second. Verify that the music fades on skip, the last touch is correct and each goal adds one point. |

### Automated checks

Run `npm run check` to execute simulation tests, check TypeScript, build with Vite and run the Playwright browser checks. The browser runner uses Chromium. Set `CHROMIUM_BIN` to point to a local installation or run `npx playwright install chromium` if needed. Inspect the PNG captures under `test-results/` for clipping, camera framing and split-screen readability. For a quicker iteration, run `npm test` for physics and session checks, or `npm run playtest` against an existing build.

The browser checks use virtual gamepads and [multi-touch input](../tests/mobile.mjs) and exercise the build under the `/Rakettiliiga/` path. The [install and offline tests](../tests/pwa.mjs) check Chromium installability, cache isolation, all nine cars, audio recovery and scoring with networking disabled. Confirm input latency, audio activation and frame rate on physical hardware. Aim for 60 fps at 1080p and record the hardware, player count and resolution when diagnosing slowdowns.

## 5. Next steps

Compare four-player frame rates and ball visibility in the same aerial drill across all twelve arenas. Check whether drivers can reach the corner pads and turn back towards goal before the opposing team shoots.

Compare positioning and scoring rates across all three bot difficulties. Online matches remain a possible extension and would need networking services beyond the static site.

## 6. Build and credits

The [project](https://github.com/vesanieminen/Rakettiliiga) uses TypeScript, Three.js, the Gamepad API and WebGL 2. A single renderer draws each view into a separate rectangle and adjusts resolution as frame times change. Web Audio decodes [38 sounds](../src/samples.ts) once and mixes them as you play. The game caches the compressed audio with the rest of the build for offline play.

`npm run build` creates the site in `dist/` and a standalone `dist/Tesla-League.html`. The site includes a manifest and a service worker scoped to the game. The [worker](../src/sw.js) verifies and saves a complete build before activating. Each open game compares its release with the active worker and [reloads at the main menu](../src/updates.ts). The visible version comes from the running game bundle. The [update test](../tests/update.mjs) simulates a failed release, a foreground update, an update during play and an offline relaunch. The single HTML file embeds its assets and runs independently. GitHub Actions publishes both. Share the [game link](https://vesanieminen.github.io/Rakettiliiga/) for a preview of the [main menu](../public/social/main-menu.png). For offline play, right-click [Tesla-League.html](https://vesanieminen.github.io/Rakettiliiga/Tesla-League.html), choose **Save link as** and open the saved file in a WebGL 2 browser.

[BloxBloger’s 2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) is licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The game uses an adapted copy of the [Showroom GLB](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/public/models/model-y.glb). Preserve the author, source, licence and modifications in the [asset notices](../ASSETS.md) and in-game credits. Commercial use requires permission or a replacement asset.

## 7. How the prototype compares with Rocket League

**The end-to-end run takes about 20% longer in Tesla League.** A straight run between goal lines spans 40.1 Model Y lengths here and about 85 Octane collision-box lengths in standard Rocket League. At a sustained maximum speed the run takes 5.33 s here and 4.45 s there. Both times assume a flying start and enough boost to maintain speed.

### How to read the scale

[RLBot’s community measurements](https://wiki.rlbot.org/v5/botmaking/useful-game-values/) use 100 game units per metre. The comparison uses standard Soccar without mutators. These figures come from community documentation and simulation research. Individual arenas and vehicle bodies can differ.

- **Car reference.** [RocketSim](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/Sim/Car/CarConfig/CarConfig.cpp#L7-L21) models the Octane collision box as 1.20507 m long and 0.866994 m wide. The widely quoted [1.1801 m length](https://github.com/OfficialHalfwayDead/ProcessedPatchResults/blob/0ce0d414c62ea5e489027d8e103ef4dc314063fd/Cars/Octane.json#L4-L8) describes the asset box. [Independent findings](https://github.com/RuairiOF/rl-physics/blob/771594d956761cbe27a338e2b6922e52c5f81a8c/docs/findings.md#L118-L130) distinguish those two measurements.
- **Model Y reference.** The [Showroom preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L68) uses 4.79 m. [Tesla’s Performance specifications](https://www.tesla.com/ownersmanual/modely/en_gb/GUID-1E76B638-7B12-4D9A-8767-94B7F1E92A0E.html#D1E21182__GUID-97EFF5AA-F902-4BEC-80AB-CF343C2B443D) give 4.796 m long, 1.920 m wide without mirrors and 1.611 m tall. The prototype uses the 4.79 m model for this comparison. Its rounded collision box for ball contact is 4.78 m long and 1.92 m wide.
- **Two useful comparisons.** The Model Y is 3.975 times as long and 2.215 times as wide as the Octane box. The length comparison holds constant the number of car lengths a player must travel. The width comparison helps judge how much room a car has to block a shot. Neither is a prescription for the arena.

### Arena and ball

All dimensions are in metres. The two middle columns show hypothetical sizes using a single multiplier throughout each column. Each starts from the same standard field. The last column shows the dimensions shared by all twelve playable arenas.

| Measurement | Rocket League | By car length | By car width | Tesla League |
| --- | ---: | ---: | ---: | ---: |
| Pitch length, excluding goals | 102.40 | 407.0 | 226.8 | 192 |
| Pitch width | 81.92 | 325.6 | 181.4 | 144 |
| Ceiling | 20.48 | 81.4 | 45.4 | 36 |
| Goal width | 17.86 | 71.0 | 39.6 | 32 |
| Goal height | 6.43 | 25.6 | 14.2 | 11 |
| Goal depth | 8.80 | 35.0 | 19.5 | 12 |
| Ball diameter | 1.825 | 7.25 | 4.04 | 5.40 |

[RLBot’s field measurements](https://wiki.rlbot.org/v5/botmaking/useful-game-values/#basic-dimensions) give half-width and half-length to the walls, and the distance from goal centre to each post. The table doubles these distances. [RocketSim](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/RLConst.h#L12-L16) agrees on the 20.48 m ceiling. [RLGym](https://github.com/RLGym/rlgym/blob/2fc8d435663454b7fe45d2556777efd65cba8c2d/rlgym/rocket_league/common_values.py#L1-L18) lists 20.44 m. The [ball radius is 0.9125 m](https://github.com/RLGym/rlgym/blob/2fc8d435663454b7fe45d2556777efd65cba8c2d/rlgym/rocket_league/common_values.py#L65-L66), while its centre rests 0.9315 m above the floor.

The Tesla League ball spans **2.81 car widths** versus **2.10** for the reference. Our goal spans **5.93 ball diameters** across and **2.04** high versus **9.79** across and **3.52** high. Expect less margin near the posts and crossbar. A single defender also occupies more of the opening.

### Driving and flight

The table gives reported values, a mathematical comparison at the same **car-length scale and elapsed time**, and the running prototype. For the middle column, linear distance, speed and acceleration each multiply by 3.975. Time, angles and dimensionless ratios stay the same. This exercise illustrates the effect of the scale choice. The last column gives current playtest values.

| Quantity | Rocket League | By car length, same time | Tesla League |
| --- | ---: | ---: | ---: |
| Speed on throttle alone | 14.10 m/s | 56.0 m/s | 28 m/s |
| Maximum car speed | 23 m/s | 91.4 m/s | 54 m/s |
| Deceleration with throttle released | 5.25 m/s² | 20.9 m/s² | 22 m/s² |
| Deceleration under full braking | 35 m/s² | 139.1 m/s² | 64 m/s² |
| Gravity, downward | 6.50 m/s² | 25.8 m/s² | 18 m/s² |
| Added ground boost | 9.92 m/s² | 39.4 m/s² | 48 m/s² |
| Forward acceleration in boosted flight | 10.58 m/s² | 42.1 m/s² | 48 m/s² |
| Initial upward jump speed | 2.92 m/s | 11.6 m/s | 11.4 m/s |
| Jump rise, tap / full hold, estimated | 0.77 / 2.25 m | 3.08 / 8.94 m | 3.56 / 9.11 m |
| Time aloft, tap / full hold, estimated | 0.98 / 1.72 s | 0.98 / 1.72 s | 1.26 / 2.07 s |
| Continuous boost from full charge | About 3 s | About 3 s | 3 s in a match, unlimited in Free play |
| Physics updates | 120 Hz | 120 Hz | 120 Hz |
| Maximum ball speed | 60 m/s | 238.5 m/s | 60 m/s |
| Ball rebound speed normal to a fixed surface | About 60% | About 60% | 67% for impacts of 1 m/s or more |

The [RLBot jump model](https://wiki.rlbot.org/v5/botmaking/jumping-physics/) adds lift for 0.025 to 0.20 s depending on the button hold. The estimates above integrate one upright, unboosted jump at 120 Hz with the wiki’s rounded values and brief downward force. Rise is measured from the starting height. The calculation excludes the second jump. Both games allow a second press in the air. In Tesla League, a deliberate first jump opens a two-second window. Landing ends the window early.

Using [documented boost and gravity](https://wiki.rlbot.org/v5/botmaking/useful-game-values/#physics), forward acceleration divided by gravity is 1.63 in boosted flight versus 2.67 in Tesla League. The [10.58 m/s² figure](https://github.com/ZealanL/RocketSim/blob/c2baacb8f4b441dd8505e63c2aeb5a1679b60b02/src/RLConst.h#L52-L60) already includes [forward air throttle](https://github.com/RuairiOF/rl-physics/blob/771594d956761cbe27a338e2b6922e52c5f81a8c/docs/findings.md#L62-L70) in this comparison. With the jump impulse spent, the pitch needed to balance gravity is about 38° versus 22° in Tesla League. At 45° the Model Y gains vertical speed more quickly, but the higher gravity also cuts the correction window after releasing boost. The calculation ignores the speed cap.

[Ground measurements](https://www.smish.dev/rocket_league/ground_control/) supply the reference braking and coasting values. In Tesla League, forward acceleration at full throttle starts at 40 m/s² and falls towards 20 m/s² as the car approaches 28 m/s. Both games use boost pickups. [Ball measurements](https://www.smish.dev/rocket_league/ball_simulation_1/) describe the fraction of incoming normal speed retained on a bounce, which differs from the fraction of height recovered.

### What to test first

1. **Time to defend.** Time the run back from the opposing goal on the 192 m pitch. Compare straight throttle with a boost route via midfield. One full tank lasts three seconds, enough for 162 m at top speed.
2. **Shot placement.** Repeat the lob and record clean goals, post hits and crossbar hits. If shots feel cramped, widen only the opening before increasing ball size.
3. **Air correction.** Compare an early double tap, a second jump after a quarter second and a late flip into the ball. Check whether players can aim before landing and keep the ball in view with the horizon level.
