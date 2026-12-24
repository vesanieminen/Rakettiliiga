# Rakettiliiga asset credits

## Model Y Performance

[2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) by [BloxBloger](https://sketchfab.com/BloxBloger) is licensed under [Creative Commons Attribution–NonCommercial 4.0 International](https://creativecommons.org/licenses/by-nc/4.0/). The same licence applies to the car adaptation in `public/models/juniper.glb`. Keep attribution, source, licence and modification notices with copies. Commercial use requires separate permission or a replacement asset. No endorsement or trademark rights are implied.

- [Tesla Infotainment Simulator](https://github.com/jamesalmeida/tesla-infotainment/tree/f090a05eec1aaaed684cc6c140c8e139f4fe0f48/public/car-models) compressed the model and separated the doors, bonnet, boot and axles.
- [Showroom](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/ASSETS.md#cars) supplied the [source GLB](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/public/models/model-y.glb). Its viewer refines panel normals and keeps doors closed.
- Rakettiliiga scaled the closed body to 4.79 m, separated wheel and front brake caliper pivots, simplified geometry for close and distant views, combined materials, and replaced textures and finishes. Runtime effects include steering, tyre rotation, brake lights and twin boost trails. The derived GLB preserves the original credit metadata.
- The [Showroom Model Y preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L8-L15) supplies the Pearl White Multi-Coat, Ultra Red, Deep Blue, Quicksilver, Stealth Grey and Solid Black swatches. Rakettiliiga adjusts the pearl finish for the court lighting and adds Solar Gold for local matches.
- The [Satama concept](docs/satama-concept.png) uses [Showroom's rear view](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/docs/model-y-rear.jpg) of BloxBloger's car as a reference. AI-generated changes include the pose, court, ball, lighting and trails. The image is also [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

## Additional vehicles

The following community meshes come from [CyberUI's pinned vehicle collection](https://github.com/DeaglePC/TeslamateCyberUI/tree/6a067dd22b7c68b23de0c18ba247647cb8123837/frontend/public/vehicle). Its [source and modification notes](https://github.com/DeaglePC/TeslamateCyberUI/blob/6a067dd22b7c68b23de0c18ba247647cb8123837/frontend/public/vehicle/CREDITS.txt) and the original embedded credits identify these five works under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

- `model3.glb` · [Tesla 2018 Model 3](https://sketchfab.com/3d-models/tesla-2018-model-3-5ef9b845aaf44203b6d04e2c677e444f) by [Ameer Studio](https://sketchfab.com/uchiha.321abc).
- `models.glb` · [Tesla Model S Plaid 2021](https://sketchfab.com/3d-models/tesla-model-s-plaid-2021-481866a0b23143b18e8e4e7f642cee53) by [3D Hawk](https://sketchfab.com/lachie.mullard). [ModelYMate](https://github.com/Franky-01/ModelYMate/blob/b87b8ac4a439b523eb4ce1c52643c63ce66d0233/public/assets/vehicles/models-2021/ATTRIBUTION.txt) normalized dimensions, reconstructed surfaces and grouped parts. CyberUI removed plates and separated the wheels and lights.
- `modelx.glb` · [Tesla Model X obj](https://sketchfab.com/3d-models/tesla-model-x-obj-e35b1b898dc54d87af212944bdac51f8) by [jokergamer](https://sketchfab.com/jokergamer), via Objaverse. CyberUI smoothed the body and adjusted the window surrounds and glass.
- `roadster.glb` · [Tesla Roadster 2020](https://sketchfab.com/3d-models/tesla-roadster-2020-1fbf29e297bd4a17ac39a00a378441d8) by [metarex.4d](https://sketchfab.com/metarex.4d). This mesh depicts a concept car.
- `semi.glb` · [Tesla Semi](https://sketchfab.com/3d-models/tesla-semi-39ffc7c746184e0c9ebd5bbcd0b405dd) by [Oleksii Rozumnyi](https://sketchfab.com/Oleksii.Rozumnyi), credited as Aleksei Rozumnyi in the original file, via Objaverse. CyberUI adjusted the fairings and added an illustrative cabin. Rakettiliiga rebuilt the wheels, axle shafts and rear light supports. Both levels of detail use single front tyres and paired rear tyres on each side.

CyberUI aligned, simplified, grouped, recoloured and compressed these vehicles. It also supplied `cybertruck.glb`, a parametric Cybertruck illustration under the MIT licence reproduced below.

Rakettiliiga scaled all eight additional bodies to the same gameplay length, adjusted proportions for the pickup and tractor, simplified surfaces, split wheel groups, reassigned materials, adapted lights and created two levels of detail. These are artistic approximations. Model years follow source labels. Every vehicle uses the same collision body. Vehicle names identify the designs. The project is independent of Tesla and no sponsorship is implied.

The Model 3, Model S, Model X and 2020 Roadster use rebuilt exports from the same credited CyberUI source files. Both detail levels account for surface direction during mesh simplification. The Roadster retains extra panel, window and trim geometry and has refined body and canopy normals. These four cars and the Cybertruck separate complete wheel components from fixed wheel arches and underbody panels. Front brake calipers on the Model X and Roadster have separate steering pivots.

### Original 2026 models

- `newroadster.glb` depicts the [Roadster Rocket](https://www.tesla.com/roadster). The new body, bronze canopy and wheels were modelled for Rakettiliiga. The active wing, fans, outlets and gas plumes are procedural. The nozzle layout follows Tesla’s rear and side photographs and [Electrek’s technical coverage](https://electrek.co/2026/10/15/an-updated-technical-look-at-teslas-kick-flipping-0-60-in-1s-next-gen-roadster/). Mount coordinates, animation timing and individual firing strengths are estimates for the game. The older 2020 concept remains a separate car.
- `cybercab.glb` replaces the original placeholder. The body, glass, wheel covers, lights and trim were modelled using the elevations in Tesla’s [Cybercab rescue sheet](https://digitalassets.tesla.com/tesla-contents/image/upload/cybercab-rescue-sheet.pdf) and [first responder interaction plan](https://digitalassets.tesla.com/tesla-contents/image/upload/cybercab-first-responder-interaction-plan.pdf) as visual references.

Both models are independent works. The game does not embed Tesla’s photographs or technical drawings.

### CyberUI illustration licence

~~~
CyberUI parametric vehicle illustrations

This notice covers the generator in frontend/scripts/vehicles, the generated
Cybertruck illustration and its renders and Watch mesh, and the optional
standalone sedan-mit.glb export. It does not cover the third-party
highland.glb and its derivatives. See CREDITS.txt for those assets.

Commercial use, modification and redistribution of the covered materials
are permitted under the MIT terms below. Third-party trademarks, patents
and designs are outside the scope of this license.

The MIT License

Copyright (c) 2026 CyberUI contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~

## Game audio

OpenAI Sound generated the original effects, crowd ambience and instrumental goal fanfare for Rakettiliiga. The vehicle sounds are designed interpretations of electric drivetrains. No Tesla field recordings were used. The game combines edited, equalised and looped samples from `src/court.mp3` at runtime. The clip timings are in `src/samples.ts`.

## App icon

The white crossover and football illustration in `docs/icon.png` was generated for Rakettiliiga with OpenAI image generation. The app uses separate crops for the browser, Apple Home Screen and maskable Android icons.

## Rendering software

Three.js and the bundled Meshoptimizer decoder use the MIT licence.

~~~
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~

~~~
MIT License

Copyright (c) 2016-2026 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~
