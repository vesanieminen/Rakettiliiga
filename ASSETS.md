# Rakettiliiga asset credits

## Model Y Performance

[2026 Tesla Model Y Performance](https://sketchfab.com/3d-models/2026-tesla-model-y-performance-8a0bc252f9da4015a02a7bd99efd4847) by [BloxBloger](https://sketchfab.com/BloxBloger) is licensed under [Creative Commons Attribution–NonCommercial 4.0 International](https://creativecommons.org/licenses/by-nc/4.0/). The same licence applies to the car adaptation in `public/models/juniper.glb`. Keep attribution, source, licence and modification notices with copies. Commercial use requires separate permission or a replacement asset. No endorsement or trademark rights are implied.

- [Tesla Infotainment Simulator](https://github.com/jamesalmeida/tesla-infotainment/tree/f090a05eec1aaaed684cc6c140c8e139f4fe0f48/public/car-models) compressed the model and separated the doors, bonnet, boot and axles.
- [Showroom](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/ASSETS.md#cars) supplied the [source GLB](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/public/models/model-y.glb). Its viewer refines panel normals and keeps doors closed.
- Rakettiliiga scaled the closed body to 4.79 m, separated wheel pivots, simplified geometry for close and distant views, combined materials, and replaced textures and finishes. Runtime effects include steering, tyre rotation, brake lights and twin boost trails. The derived GLB preserves the original credit metadata.
- The [Showroom Model Y preset](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/vehicles/tesla/model-y/index.js#L8-L15) supplies the Pearl White Multi-Coat, Ultra Red, Deep Blue, Quicksilver, Stealth Grey and Solid Black swatches. Rakettiliiga adjusts the pearl finish for the court lighting and adds Solar Gold for local matches.
- The [Satama concept](docs/satama-concept.png) uses [Showroom's rear view](https://github.com/vesanieminen/showroom/blob/ce9c1e592cd92ff33707f83f1667e4ba9a0064ec/docs/model-y-rear.jpg) of BloxBloger's car as a reference. AI-generated changes include the pose, court, ball, lighting and trails. The image is also [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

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
