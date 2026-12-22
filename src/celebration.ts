import * as T from 'three'

export const EFFECTS = [
  { name: 'Fireworks', color: '#ffb13e' },
  { name: 'Aurora', color: '#45ffd0' },
  { name: 'Supernova', color: '#dc70ff' },
  { name: 'Confetti', color: '#ff5c87' },
]

const tau = Math.PI * 2
const { sin, cos, exp } = Math
const fade = (t: number, start: number, end: number) => 1 - T.MathUtils.smoothstep(t, start, end)

// Replaying the same instant uses the same launch angles, speeds and colours.
// Nothing depends on the number of frames drawn, or the number of cameras.
function seeds() {
  let seed = 127
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: 420 }, () => ({
    angle: next() * tau,
    a: next(),
    b: next(),
    c: next(),
    d: next(),
    e: next(),
  }))
}
const particles = seeds()
const shells = [
  { x: 0, y: 0, z: 2, delay: 0, color: 0xffae33 },
  { x: -8, y: 5, z: 8, delay: 0.27, color: 0xff5934 },
  { x: 8, y: 6, z: 9, delay: 0.39, color: 0x24dafa },
  { x: 1, y: 10, z: 6, delay: 0.57, color: 0xffbf51 },
]
const rainbow = [0xff427e, 0xffc239, 0x32f9bd, 0x48cfff, 0xa284ff, 0xff7632]

// One instanced quad batch for everything luminous. Endpoints are in 3D. The
// shader expands each streak across its projected path for each split screen.
// Coincident endpoints generate soft circular sprites instead of streaks.
export class LightBatch {
  private geo = new T.InstancedBufferGeometry()
  // The densest burst uses nine quads per spark plus the expanding shockwave.
  private data = new T.InstancedInterleavedBuffer(new Float32Array(4096 * 12), 12).setUsage(
    T.DynamicDrawUsage,
  )
  private count = 0

  constructor(group: T.Group) {
    const plane = new T.PlaneGeometry(2, 2)
    this.geo.setIndex(plane.index)
    this.geo.setAttribute('position', plane.attributes.position)
    this.geo.setAttribute('startPoint', new T.InterleavedBufferAttribute(this.data, 3, 0))
    this.geo.setAttribute('endPoint', new T.InterleavedBufferAttribute(this.data, 3, 3))
    this.geo.setAttribute('widths', new T.InterleavedBufferAttribute(this.data, 2, 6))
    this.geo.setAttribute('tint', new T.InterleavedBufferAttribute(this.data, 4, 8))
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        attribute vec3 startPoint, endPoint;
        attribute vec2 widths;
        attribute vec4 tint;
        varying vec4 colour;
        varying vec2 coord;
        void main() {
          vec3 a = (modelViewMatrix * vec4(startPoint,1.)).xyz;
          vec3 b = (modelViewMatrix * vec4(endPoint,1.)).xyz;
          float unit = length(modelViewMatrix[0].xyz);
          vec3 p;
          if (all(equal(startPoint, endPoint))) {
            p = a;
            p.xy += position.xy * widths.x * unit;
            coord = position.xy;
          } else {
            float s = position.y * .5 + .5;
            vec2 dir = a.xy*b.z - b.xy*a.z;
            vec2 side = vec2(-dir.y,dir.x) / max(length(dir),.00001);
            p = mix(a,b,s);
            p.xy += side * position.x * mix(widths.x,widths.y,s) * unit;
            coord = vec2(position.x,0.);
          }
          colour = tint;
          // A camera driving through the burst should never fill with light.
          colour.a *= smoothstep(.7,5.,-p.z/unit);
          gl_Position = projectionMatrix * vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec4 colour;
        varying vec2 coord;
        void main() {
          float d = dot(coord,coord);
          float glow = max(0.,1.-d);
          float core = max(0.,1.-16.*d);
          // The renderer blends these authored sRGB tints directly on the canvas.
          gl_FragColor = vec4(colour.rgb,colour.a * (.23*glow*glow*glow+.77*core*core));
        }`,
    })
    const mesh = new T.Mesh(this.geo, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    group.add(mesh)
  }

  line(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
    r0: number,
    r1: number,
    color: number,
    alpha: number,
  ) {
    if (alpha <= 0.001) return
    const a = this.data.array
    let j = this.count++ * 12
    a[j++] = x
    a[j++] = y
    a[j++] = z
    a[j++] = u
    a[j++] = v
    a[j++] = w
    a[j++] = r0
    a[j++] = r1
    a[j++] = (color >> 16) / 255
    a[j++] = ((color >> 8) & 255) / 255
    a[j++] = (color & 255) / 255
    a[j] = alpha
  }

  glow(x: number, y: number, z: number, r: number, color: number, alpha: number) {
    this.line(x, y, z, x, y, z, r, r, color, alpha)
  }

  upload() {
    this.geo.instanceCount = this.count
    if (!this.count) return
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.count * 12)
    this.data.needsUpdate = true
    this.count = 0
  }
}

export class Celebration {
  readonly root = new T.Group()
  private light = new LightBatch(this.root)
  private paper = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    particles.length,
  )
  private piece = new T.Object3D()
  private color = new T.Color()

  constructor(scene: T.Scene) {
    this.paper.frustumCulled = false
    this.paper.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(this.paper)
    scene.add(this.root)
    this.hide()
  }

  hide() {
    this.root.visible = false
  }

  update(effect: number, position: T.Vector3, age: number) {
    if (age < 0 || age >= 1.7 || !EFFECTS[effect]) return this.hide()
    this.root.visible = true
    this.root.position.copy(position)
    this.root.rotation.y = position.z > 0 ? Math.PI : 0
    this.paper.visible = effect === 3
    const tint = parseInt(EFFECTS[effect].color.slice(1), 16)
    const impact = fade(age, 0, 0.34)
    const z = 2 + 5 * age
    this.light.glow(0, 0, z, 9, tint, impact * 1.75)
    this.light.glow(0, 0, z, 3.8, 0xfffce9, impact * 1.4)
    if (age > 0 && age < 0.75) {
      const radius = 15 * (1 - exp(-3.2 * age))
      this.ring(radius, -0.65, z, 1.48, 0, 0.74, tint, fade(age, 0.07, 0.75) * 0.76)
    }
    if (effect === 0) this.fireworks(age)
    if (effect === 1) this.aurora(age)
    if (effect === 2) this.supernova(age)
    if (effect === 3) this.confetti(age)
    this.light.upload()
  }

  // Incline the plane about X, then roll it about Z.
  private ring(
    radius: number,
    y: number,
    z: number,
    incline: number,
    roll: number,
    width: number,
    color: number,
    alpha: number,
  ) {
    const c = cos(roll),
      s = sin(roll)
    let x = radius * c,
      h = radius * s + y,
      d = z
    for (let i = 1; i <= 112; i++) {
      const a = (i * tau) / 112,
        u = radius * cos(a),
        v = radius * sin(a)
      const nx = c * u - s * v * cos(incline),
        ny = y + s * u + c * v * cos(incline),
        nz = z + v * sin(incline)
      this.light.line(x, h, d, nx, ny, nz, width, width, color, alpha)
      x = nx
      h = ny
      d = nz
    }
  }

  private fireworks(t: number) {
    const light = this.light
    // A fan of golden comets, followed by three smaller chrysanthemum shells.
    for (const shell of shells) {
      const u = t - shell.delay
      if (u > 0) light.glow(shell.x, shell.y, shell.z, 6, shell.color, fade(u, 0.12, 0.63))
    }
    for (let i = 0; i < particles.length; i++) {
      const { angle, a, b, c, d, e } = particles[i]
      const shell = i < 210 ? 0 : 1 + (i % 3)
      const { x: x0, y: y0, z: z0, delay, color: base } = shells[shell]
      const color = !shell && c < 0.42 ? 0xff5d0c : base
      const u = t - delay - 0.11 * d
      if (u <= 0) continue
      const alpha = Math.min(1, u * 9) * fade(u, 0.44 + 0.34 * b, 1.08 + 0.29 * e) * fade(t, 1.27, 1.7)
      const speed = (shell ? 7 : 16) * (0.5 + 0.6 * a)
      const vx = cos(angle) * speed * (!shell && i % 4 === 0 ? 0.36 : 1)
      const vy = shell
        ? sin(angle) * speed
        : i % 4 === 0
          ? e * 11 + 1
          : (sin(angle) * 0.55 + 0.45) * speed + 0.4
      const vz = (shell ? 4 : 9) * (b + 0.65)
      let x = x0,
        y = y0,
        z = z0
      for (let j = 0; j <= 7; j++) {
        const f = j / 7,
          age = Math.max(0, u - (1 - f) * (0.37 + 0.34 * e))
        const dist = 1 - exp(-3 * age)
        const nx = x0 + vx * dist,
          ny = y0 + vy * dist - 5 * age * age,
          nz = z0 + vz * dist
        const w = (0.185 + 0.24 * d) * (shell ? 0.67 : 1)
        if (j && age > 0) light.line(x, y, z, nx, ny, nz, w * (f - 1 / 7), w * f, color, alpha * f * 0.8)
        x = nx
        y = ny
        z = nz
      }
      const sparkle = alpha * (0.8 + 0.28 * sin(23 * t + angle))
      light.glow(x, y, z, 0.72 + 0.55 * c, color, sparkle * 0.85)
      light.glow(x, y, z, 0.31 + 0.33 * e, 0xffe6ce, sparkle * 1.1)
    }
  }

  private aurora(t: number) {
    const light = this.light
    const stretch = 1 - exp(-4.4 * t),
      alpha = fade(t, 1.05, 1.7) * Math.min(1, t * 5)
    // Each folded curtain is made of hundreds of parallel rays. Their density
    // increases naturally where the curtain turns edge-on to the camera.
    for (let j = 0; j < 3; j++) {
      let x = 0,
        y = 0,
        z = 0
      for (let i = 0; i <= 320; i++) {
        const s = i / 160 - 1,
          a = 5 * s + 2.35 * j + t * 3.1
        const f = alpha * (1 - s * s),
          ray = 0.65 + 0.35 * sin(68 * s + sin(a) * 6 + t * 3)
        const nx = stretch * (16 * s + 2.55 * sin(a))
        const ny = stretch * (1.75 + j * 1.34 + 1.6 * sin(a * 1.35) + 1.2 * sin(8 * s - 3 * t) + 1.4 * s)
        const nz = 3 + stretch * (3.8 + j * 2.7 + 2.8 * cos(a) + 2 * s * s)
        const h = stretch * (7 + 3.1 * cos(a) + ray)
        const color = j === 1 ? 0x9232fe : j === 2 ? 0x04ff88 : 0x028afa
        if (i) light.line(x, y, z, nx, ny, nz, 0.58, 0.58, color, f * 0.86)
        light.line(nx, ny, nz, nx + 1.6 * s, ny + h, nz + 0.4, 0.49, 0, color, ray * f * 0.135)
        light.glow(nx, ny, nz, 1.25, color, f * 0.063)
        x = nx
        y = ny
        z = nz
      }
    }
    for (const { a, b, c, angle, d } of particles) {
      const h = stretch * (b * 13 + 2 * t)
      const x = (a - 0.5) * 34 * stretch + cos(angle + 4 * t) * t,
        z = 3 + 12 * c * stretch
      const strength = alpha * (0.6 + 0.4 * sin(angle + t * 11))
      light.glow(x, h, z, 0.3 + d * 0.68, 0x83ffde, strength)
      if (d > 0.9) {
        light.line(x, h - 1, z, x, h, z, 0, 0.27, 0x35d7fb, strength)
        if (d > 0.96)
          for (const sign of [-1, 1]) {
            light.line(x, h, z, x + sign * 0.8, h, z, 0.23, 0, 0x68ffdc, strength)
            light.line(x, h, z, x, h + sign, z, 0.23, 0, 0xa0fffe, strength)
          }
      }
    }
  }

  private supernova(t: number) {
    const light = this.light
    const alpha = fade(t, 0.93, 1.7),
      grow = 1 - exp(-5 * t),
      z = 3 + 7 * grow,
      y = 4 * grow
    const radius = 7 * grow + 2 * t
    if (grow < 0.02) return
    for (let j = 0; j < 3; j++) {
      const roll = t * 1.6 + (j * tau) / 3
      this.ring(radius, y, z, 1.27, roll, 0.8, j === 1 ? 0x3288ff : 0xcf49ff, alpha * 0.96)
    }
    this.ring(17 * grow, y, z, 0.18, 0.1, 0.76, 0xc558ff, fade(t, 0.18, 0.84) * 0.7)
    light.glow(0, y, z, 14, 0x8c21ff, 1.9 * alpha)
    light.glow(0, y, z, 8, 0xff3adc, 1.7 * alpha)
    light.glow(0, y, z, 4, 0xfffaff, alpha * 1.5)
    for (const side of [-1, 1]) light.line(0, y, z, side * 17 * grow, y, z, 1, 0, 0xff77ef, alpha)
    for (const { angle, a, b, c, d } of particles) {
      const dist = (3 + a * 15) * grow
      const phi = angle + t * (1 - a)
      const x = cos(phi) * dist,
        h = sin(phi) * dist * 0.8,
        dz = (b - 0.5) * 14 * grow
      const color = c > 0.5 ? 0x764dff : 0xff36cb,
        pulse = alpha * (0.65 + 0.35 * cos(t * 15 + angle))
      light.glow(x, h + y, z + dz, 0.35 + d, color, pulse)
      if (d > 0.65) {
        const tail = 0.48 + a * 0.4
        light.line(x * tail, y + h * tail, z + dz * tail, x, h + y, z + dz, 0, 0.29, color, pulse)
        light.glow(x, h + y, z + dz, 0.56, 0xffceff, pulse)
      }
    }
  }

  private confetti(t: number) {
    const light = this.light,
      piece = this.piece
    const alpha = fade(t, 1.15, 1.7),
      grow = 1 - exp(-3.2 * t)
    // Coils of foil unfurl from the net. Each piece twists about its own axis.
    for (let i = 0; i < particles.length; i++) {
      const { angle, a, b, c, d, e } = particles[i]
      const phase = angle + 2.5 * t
      const x = (a - 0.5) * 32 * grow + sin(phase) * t
      const h = (b * 14 + 2) * grow - 3.6 * t * t + cos(phase) * t
      const z = 2 + (c * 13 + 2) * grow
      const color = rainbow[i % rainbow.length]
      const size = Math.min(1, t * 9) * (0.32 + 0.51 * d) * fade(t, 0.94 + 0.46 * e, 1.7)
      piece.position.set(x, h, z)
      piece.rotation.set(angle + t * (5 + d * 8), b * 6 + t * 3, a * 6 + t * (2 + e * 5))
      piece.scale.set(size * 0.43, size, 1)
      piece.updateMatrix()
      this.paper.setMatrixAt(i, piece.matrix)
      this.paper.setColorAt(i, this.color.setHex(color).multiplyScalar(0.82 + 0.6 * sin(phase) ** 2))
      if (d > 0.68) light.glow(x, h, z, 1.5, color, alpha * 0.73 * grow)
    }
    this.paper.instanceMatrix.needsUpdate = true
    this.paper.instanceColor!.needsUpdate = true
    for (let j = 0; j < 12; j++) {
      let x = 0,
        y = 0,
        z = 2
      for (let i = 1; i <= 64; i++) {
        const s = i / 64,
          theta = 2.3 * j + 5 * t + s * 14
        const nx = ((j / 11 - 0.5) * 32 + cos(theta) * 1.5) * grow * s
        const ny = grow * (8 + 5 * sin(j) + 1.8 * sin(theta)) * s + sin(s * Math.PI) * 4 * grow - 2 * t * t
        const nz = 2 + (6 + cos(j) * 4) * grow * s
        light.line(x, y, z, nx, ny, nz, 0.51, 0.51, rainbow[j % 6], alpha * s)
        x = nx
        y = ny
        z = nz
      }
    }
  }
}
