import * as T from 'three'
import { PADS } from './fuel'

// Each instance has one horizontal decal and one camera-facing bolt. Orienting
// the second quad in view space keeps it readable in every split-screen view.
const vertexShader = `
  attribute vec2 centre;
  attribute float radius;
  attribute float charge;
  uniform float seconds;
  varying vec2 p;
  varying float bolt;
  varying float level;
  varying float pulse;
  varying float smallPad;
  void main() {
    float scale = radius / 2.4;
    smallPad = 1. - step(2.,radius);
    bolt = position.z;
    level = charge;
    pulse = sin(3.2 * seconds + centre.x * .27 + centre.y * .08);
    vec4 view;
    if (bolt > .5) {
      p = position.xy * 1.65;
      view = viewMatrix * vec4(centre.x, scale * (1.46 + .12 * pulse), centre.y, 1.);
      view.xy += p * scale;
    } else {
      p = position.xy * 3.2;
      view = viewMatrix * vec4(centre.x + p.x * scale, .044, centre.y - p.y * scale, 1.);
    }
    gl_Position = projectionMatrix * view;
  }
`

const fragmentShader = `
  varying vec2 p;
  varying float bolt;
  varying float level;
  varying float pulse;
  varying float smallPad;
  // Signed distance to the inside of a clockwise edge. Combine two convex
  // pieces to draw the lightning symbol without an icon file or texture.
  float edge(vec2 a, vec2 b) {
    vec2 d = b - a;
    return dot(p - a, normalize(vec2(-d.y, d.x)));
  }
  float symbol() {
    vec2 a = vec2(-.12, .87), b = vec2(.45, .87), c = vec2(-.035, -.11), d = vec2(-.55, -.11);
    vec2 e = vec2(-.13, .14), f = vec2(.49, .14), g = vec2(-.35, -.91);
    float top = max(max(edge(a,b), edge(b,c)), max(edge(c,d), edge(d,a)));
    float bottom = max(edge(e,f), max(edge(f,g), edge(g,e)));
    return min(top, bottom);
  }
  float band(float r, float centre, float width, float aa) {
    return 1. - smoothstep(width - aa, width + aa, abs(r - centre));
  }
  void main() {
    vec3 amber = mix(vec3(1., .32, .014), vec3(.05, .6, .86), smallPad);
    vec3 gold = mix(vec3(1., .61, .046), vec3(.32, .9, 1.), smallPad);
    vec3 whiteHot = mix(vec3(1., .96, .53), vec3(.87, 1., 1.), smallPad);
    // Interpolation can round a fully charged varying slightly below one.
    float activePad = step(.9999, level);
    if (bolt > .5) {
      if (activePad < .5) discard;
      float d = symbol();
      float aa = max(.01, .65 * fwidth(d));
      float core = 1. - smoothstep(-.052 - aa, -.052 + aa, d);
      float rim = 1. - smoothstep(.015 - aa, .015 + aa, d);
      vec2 glow = p * vec2(1.2, .85);
      float halo = exp(-7. * max(d, 0.)) * .48 + exp(-1.7 * dot(glow, glow)) * (.42 + .08 * pulse);
      vec3 colour = mix(amber, mix(gold, whiteHot, .72 + .26 * p.y), core);
      gl_FragColor = vec4(colour, max(rim, halo));
    } else {
      float r = length(p);
      float aa = clamp(.58 * fwidth(r), .008, .22);
      float angle = fract(atan(p.x, p.y) / 6.2831853 + 1.);
      float segment = 1. - smoothstep(.423, .46, abs(fract(8. * angle) - .5));
      float filled = max(activePad, step(angle, level));
      float arc = segment * band(r, 2.03, .157, aa);
      float trim = band(r, 2.31, .035, aa) + band(r, 1.6, .042, aa);
      float disc = 1. - smoothstep(2.35 - aa, 2.35 + aa, r);
      float light = exp(-3.9 * abs(r - 2.03)) + .59 * exp(-1.5 * r * r);
      vec3 colour = vec3(.015, .034, .042) + activePad * amber * light * (.54 + .08 * pulse);
      colour += arc * mix(vec3(.09,.125,.14), mix(amber, gold, activePad), filled);
      colour += trim * mix(vec3(.085,.12,.13), whiteHot, .8 * activePad);
      colour += activePad * band(r, .49 + .04 * pulse, .07, aa) * gold;
      float alpha = max(disc * (.75 + .25 * max(arc, trim)), activePad * light * .85);
      gl_FragColor = vec4(colour, alpha);
    }
    #include <colorspace_fragment>
  }
`

export class Pads {
  private readonly levels = new T.InstancedBufferAttribute(new Float32Array(PADS.length), 1)
  private readonly seconds = { value: 0 }
  private readonly mesh: T.Mesh

  constructor(scene: T.Scene) {
    const geometry = new T.InstancedBufferGeometry()
    geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1],
        3,
      ),
    )
    geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
    const centres = new Float32Array(PADS.flatMap(({ x, z }) => [x, z]))
    geometry.setAttribute('centre', new T.InstancedBufferAttribute(centres, 2))
    geometry.setAttribute(
      'radius',
      new T.InstancedBufferAttribute(
        Float32Array.from(PADS, (pad) => pad.radius),
        1,
      ),
    )
    geometry.setAttribute('charge', this.levels.setUsage(T.DynamicDrawUsage))
    geometry.instanceCount = PADS.length
    const material = new T.ShaderMaterial({
      uniforms: { seconds: this.seconds },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    })
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.visible = false
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
  }

  update(times: number[] | undefined, elapsed: number) {
    this.mesh.visible = !!times
    if (!times) return
    this.seconds.value = elapsed
    for (let i = 0; i < PADS.length; i++) this.levels.setX(i, 1 - times[i] / PADS[i].cooldown)
    this.levels.needsUpdate = true
  }
}
