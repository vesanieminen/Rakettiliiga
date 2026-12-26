import { AnimationBatch } from './motion'
import * as T from 'three'
import { halfWidth, height as ceiling, line as goalLine, post, back } from './goal'

const { sin, cos, PI, exp } = Math
const TAU = 2 * PI
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export const randomStream = (s: number) => () =>
  (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296

export function backdrop(index: number) {
  const c = canvas(4096, 2048)
  const sky = c.createLinearGradient(0, 0, 0, 1050)
  const colors =
    index === 1
      ? ['#02051b', '#12164b', '#164772', '#786eb4']
      : index === 2
        ? ['#0365af', '#249fd7', '#8ad8fa', '#f1f0db']
        : ['#103c4c', '#217387', '#6caca3', '#c1dcba']
  colors.forEach((v, i) => sky.addColorStop([0, 0.53, 0.88, 1][i], v))
  c.fillStyle = sky
  c.fillRect(0, 0, 4096, 2048)
  const random = randomStream(758)
  const w = 4096,
    h = 1024
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  if (index === 1) {
    const arc = c.createLinearGradient(0, 550, 0, 1024)
    arc.addColorStop(0, '#1c285500')
    arc.addColorStop(1, '#753978aa')
    c.fillStyle = arc
    c.fillRect(0, 550, w, 474)
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 11000; i++) {
      const x = random() * w,
        y = 100 + random() * 920,
        r = random() ** 5 * 1.6 + 0.45
      c.fillStyle = random() < 0.6 ? '#88caff9f' : '#e5e8ffca'
      c.fillRect(x, y, r, r)
      if (r > 1.91) glow(x, y, 7, '#6bbdff8d')
    }
    // Draw auroral curtains at different depths. Red and violet emissions
    // sit above the intense green lower edge. The wave wraps at the seam.
    for (let layer = 0; layer < 3; layer++) {
      let variation = 0.7
      for (let x = 0; x < w; x++) {
        const a = (x * TAU) / w + layer * 2.35
        const wave = sin(a * 6 + sin(a * 4)) + sin(13 * a + 0.72 * sin(16 * a)) * 0.62
        const base = 915 - 106 * layer + wave * (44 + 14 * layer) + 14 * sin(23 * a + sin(28 * a))
        const len = 225 + 110 * layer + wave * 41
        const grad = c.createLinearGradient(0, base + 35, 0, base - len)
        grad.addColorStop(0, '#1064ad00')
        grad.addColorStop(0.102, layer === 1 ? '#3638e785' : '#00e7ac86')
        grad.addColorStop(0.158, layer === 1 ? '#884dffda' : '#21ffaec6')
        grad.addColorStop(0.34, layer === 1 ? '#b24be781' : '#09e59680')
        grad.addColorStop(0.71, '#a217af31')
        grad.addColorStop(1, '#3b247500')
        variation = 0.73 * variation + 0.27 * random()
        c.globalAlpha =
          (0.28 + 0.5 * variation + 0.27 * random()) * (0.73 + 0.25 * cos(a * 8)) * (1 - 0.15 * layer)
        c.fillStyle = grad
        c.fillRect(x, base - len, 1, len + 36)
      }
    }
    c.globalAlpha = 1
    glow(2204, 872, 124, '#77afff92')
    glow(2204, 872, 52, '#b1daffb8')
    c.globalCompositeOperation = 'source-over'
    c.beginPath()
    c.arc(2204, 872, 20, 0, TAU)
    c.fillStyle = '#edfbff'
    c.fill()
  } else {
    // Layer low cumulus over broad banks of haze.
    for (let k = 0; k < 95; k++) {
      const x = random() * w,
        y = 550 + random() * 389
      for (let j = 0; j < 21; j++) {
        const u = x + random() * 260 - 130,
          r = random() * 56 + 20
        const cloudY = y + random() * 36
        const color = index === 2 ? '#ffffee52' : '#c4e6d630'
        glow(u, cloudY, r, color)
        if (u < r) glow(u + w, cloudY, r, color)
        if (u > w - r) glow(u - w, cloudY, r, color)
      }
    }
    glow(1780, 746, 460, index === 2 ? '#fff5bfcd' : '#ffffba66')
    glow(1780, 746, 80, '#fffcd7')
    if (index === 3) {
      // Rain on the exterior of the conservatory, behind the ironwork.
      c.lineWidth = 0.85
      c.strokeStyle = '#cbe9ff54'
      c.beginPath()
      for (let i = 0; i < 28500; i++) {
        const x = random() * w,
          y = random() * h,
          s = 1 + random() ** 3 * 16
        c.moveTo(x, y)
        c.lineTo(x + s * 0.11, y + s)
      }
      c.stroke()
    }
  }
  const ridge =
    index === 1
      ? ['#6379a8', '#39527a', '#182b54', '#0c1a39']
      : index === 2
        ? ['#90b2c5', '#6a8a99', '#53787d', '#455d66']
        : ['#749f92', '#4c8d79', '#226265', '#174855']
  for (let k = 0; k < 4; k++) {
    const heights: number[] = []
    for (let x = 0; x < w; x++) {
      const a = (x * TAU) / w + 3 * k
      const peak = 1 - Math.abs(sin(6 * a + 0.53 * sin(13 * a)))
      const y =
        h -
        (3 - k) * 14 -
        10 -
        (4 - k) * (peak * 13 + 7 * sin(17 * a) + 3 * sin(38 * a) + 1.4 * sin(96 * a)) -
        random() * 3
      heights.push(y)
      c.fillStyle = ridge[k]
      c.fillRect(x, y, 1, 160)
      if (!k && index === 1) {
        c.fillStyle = '#9fbfe6'
        const cap = Math.max(0, 955 - y + 4 * sin(70 * a)) * (0.2 + 0.22 * Math.max(0, sin(39 * a)))
        c.fillRect(x, y, 1, cap)
      }
    }
    if (k < 1) continue
    for (let x = 0; x < w; x += 2) {
      const size = (2 + random() ** 2 * 9) * k,
        y = heights[x]
      c.fillStyle = ridge[k]
      if (index === 3) {
        c.beginPath()
        c.arc(x, y, size * 0.8, 0, TAU)
        c.fill()
      } else {
        c.beginPath()
        c.moveTo(x - size * 0.2, y + 5)
        c.lineTo(x, y - size)
        c.lineTo(x + size * 0.2, y + 5)
        c.fill()
      }
    }
  }
  c.save()
  c.translate(0, 2048)
  c.scale(1, -1)
  c.globalAlpha = 0.72
  c.drawImage(c.canvas, 0, 0, w, h, 0, 0, w, h)
  c.restore()
  return c
}

export function decorateCourt(c: CanvasRenderingContext2D, index: number, name: string, teams: string[]) {
  const ice = index === 1,
    stone = index === 2
  const trim = ice ? '#b4e9ff' : stone ? '#ffc44c' : '#f3d288'
  const random = randomStream(8525)
  function line(color: string, width: number, ...points: number[][]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.stroke()
  }
  function ring(radius: number, width: number, color: string) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(0, 0, radius, 0, TAU)
    c.stroke()
  }
  function petal(x: number, y: number, r: number, color: string) {
    c.strokeStyle = color
    c.lineWidth = 0.11
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x - r * 0.43, y - r * 0.27, x, y - r * 0.78, x, y - r)
    c.bezierCurveTo(x + r * 0.36, y - r * 0.6, x + r * 0.23, y - r * 0.28, x, y)
    c.stroke()
  }
  c.lineJoin = 'round'
  const base = c.createLinearGradient(-halfWidth, 0, halfWidth, 0)
  base.addColorStop(0, ice ? '#0c1639' : stone ? '#38353b' : '#0e382f')
  base.addColorStop(0.48, ice ? '#263f6a' : stone ? '#635f61' : '#306550')
  base.addColorStop(1, ice ? '#0d254e' : stone ? '#34333a' : '#103d37')
  c.fillStyle = base
  c.fillRect(-halfWidth, -back, 2 * halfWidth, 2 * back)
  if (ice) {
    // Scratched translucent ice and fractured edges.
    for (let i = 0; i < 3200; i++) {
      const x = (random() * 2 - 1) * halfWidth,
        y = (random() * 2 - 1) * back
      line('#c4f4ff11', 0.042, [x, y], [x + (random() - 0.5) * 8, y + random() * 11])
    }
    for (let i = 0; i < 174; i++) {
      const sign = i % 2 === 0 ? 1 : -1
      let x = sign * (halfWidth - 2),
        y = (random() * 2 - 1) * back
      for (let j = 0; j < 7; j++) {
        const nx = x - sign * random() * 4,
          ny = y + (random() - 0.5) * 6
        line('#73cbff52', 0.096, [x, y], [nx, ny])
        line('#bbddff2f', 0.053, [x, y], [nx + random() * 6 - 3, ny + 3])
        x = nx
        y = ny
      }
    }
  } else if (stone) {
    for (let x = -halfWidth; x < halfWidth; x += 8)
      for (let y = -back; y < back; y += 8) {
        c.fillStyle = random() > 0.5 ? '#b0a59914' : '#150d1112'
        c.fillRect(x, y, 8, 8)
        line('#19243274', 0.068, [x + 8, y], [x, y], [x, y + 8])
        line('#e0d6c531', 0.055, [x + 8, y + 0.08], [x + 0.08, y + 0.08], [x + 0.08, y + 8])
        for (const u of [0.3, 7.7])
          for (const v of [0.3, 7.7]) {
            c.fillStyle = '#19283266'
            c.fillRect(x + u, y + v, 0.14, 0.14)
          }
      }
    for (let i = 0; i < 1200; i++) {
      const x = (random() * 2 - 1) * halfWidth,
        y = (random() * 2 - 1) * back
      line('#241c1c22', 0.065, [x, y], [x, y + random() * 4])
    }
    // A diagonal lattice casts its shadow across the concrete.
    c.save()
    c.transform(1, 0.51, 0, 1, 0, 0)
    for (const z of [-65, -3, 59]) {
      for (const offset of [0, 2])
        line('#100e2259', 0.45, [-halfWidth, z + offset], [halfWidth, z + offset])
      for (let j = -halfWidth; j < halfWidth; j += 6)
        line('#0f142347', 0.23, [j, z], [j + 3, z + 2], [j + 6, z])
    }
    c.restore()
  } else {
    // Pool of sunlit lawn under the central skylight and mullion shadows.
    for (let z = -back; z <= back; z += 8) {
      c.fillStyle = '#60b5721f'
      c.fillRect(-halfWidth, z, 2 * halfWidth, 4)
      c.fillStyle = '#051a2f38'
      c.fillRect(-halfWidth, z, 2 * halfWidth, 0.72)
    }
    for (let x = -halfWidth; x < halfWidth; x += 8) line('#08261654', 0.24, [x, -back], [x, back])
    for (let i = 0; i < 500; i++) {
      const x = (halfWidth - 2) * Math.sign(random() - 0.5),
        y = (random() * 2 - 1) * back
      line('#061f2c20', random() * 0.5, [x, y], [x * 0.63, y + random() * 7])
    }
  }
  for (const s of [-1, 1]) {
    c.save()
    if (s === 1) c.rotate(PI)
    const color = teams[s === -1 ? 0 : 1]
    const g = c.createLinearGradient(0, -goalLine, 0, 41 - goalLine)
    g.addColorStop(0, color + '80')
    g.addColorStop(0.27, color + '3c')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(-halfWidth, -back, 2 * halfWidth, back - goalLine + 41)
    line('#fff5d5', 0.16, [-post, -goalLine], [post, -goalLine])
    if (stone) {
      for (const [k, col, w] of [
        [0, color, 0.45],
        [0.8, '#ede6dc', 0.13],
      ] as const)
        line(
          col,
          w,
          [-31 - k, -goalLine],
          [-31 - k, 22 - goalLine],
          [-post, 37 - goalLine + k],
          [post, 37 - goalLine + k],
          [31 + k, 22 - goalLine],
          [31 + k, -goalLine],
        )
    } else {
      c.strokeStyle = color
      c.lineWidth = 0.36
      c.beginPath()
      c.arc(0, 7 - goalLine, 30, 0, PI)
      c.stroke()
      line(color, 0.17, [-30, -goalLine], [-30, 7 - goalLine], [30, 7 - goalLine], [30, -goalLine])
    }
    for (const dir of [-1, 1]) {
      c.save()
      c.scale(dir, 1)
      line('#fcfff3', 0.21, [63, 0], [63, -73], [48, -88], [post, -88])
      line(color, 0.61, [64, -0.5], [64, -73.6], [48.6, -89], [post, -89])
      if (stone) {
        for (let z = -70; z < 0; z += 2) line(trim, 0.78, [64.7, z], [67.8, z - 1.6])
        for (let j = 0; j < 4; j++) line(trim, 0.42, [6, -23 - 3 * j], [10, -26 - 3 * j], [14, -23 - 3 * j])
      } else if (ice) {
        for (let z = -69; z < 0; z += 3) line(color, 0.24, [59, z], [60.5, z - 1], [62, z])
      } else {
        line(trim, 0.13, [60, 0], [60, -69])
        for (let z = -69; z < 0; z += 4) petal(60, z + 2, 3.8, trim + '87')
        c.strokeStyle = trim
        c.lineWidth = 0.12
        c.beginPath()
        c.arc(63, -73, 6, PI * 0.5, PI)
        c.stroke()
      }
      c.restore()
      c.save()
      c.translate(dir * 66, -36)
      c.rotate((dir * PI) / 2)
      c.fillStyle = '#08182dba'
      c.fillRect(-14, -1.6, 28, 3.2)
      c.font = 'italic 900 2.65px sans-serif'
      c.textAlign = 'center'
      c.fillStyle = '#f9ffff'
      c.fillText(name.toUpperCase(), 0, 0.72)
      c.restore()
      line('#fff5dc', 0.21, [14 * dir, 0], [68 * dir, 0])
    }
    c.restore()
  }
  c.scale(1.4, 1.4)
  ring(10, 0.27, '#f9fef0')
  ring(9.3, 0.14, trim)
  ring(2.2, 0.2, trim)
  const n = ice ? 6 : stone ? 18 : 12
  for (let i = 0; i < n; i++) {
    c.rotate(TAU / n)
    if (ice) {
      line(trim + 'aa', 0.19, [0, 2.2], [0, 9.3])
      for (const y of [5, 7.3]) line(trim + 'bf', 0.17, [-1.85, y + 1.6], [0, y], [1.85, y + 1.6])
      line(trim, 0.16, [-1, 11.3], [0, 10.45], [1, 11.3], [0, 12.25], [-1, 11.3])
    } else if (stone) {
      line(trim, 0.9, [0.4, 8.94], [1, 6.9])
      line('#ffdd879f', 0.28, [1, 6.9], [1, 4.4])
    } else {
      petal(0, -2.3, 6.8, trim)
      line(trim + '90', 0.09, [0, -2.3], [0, -9.1])
      petal(0, -10.4, 2.4, trim)
    }
  }
}

type P = [number, number, number]

// Bake the ambient shading and join all opaque scenery into a single draw.
// Prism faces carry their own light levels, including illuminated inlays.
export class Scenery {
  private animation = new AnimationBatch()
  move = this.animation.set.bind(this.animation)
  constructor(private clock = { value: 0 }) {}
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private tint = new T.Color()
  private bulbs: number[] = []

  light(x: number, y: number, z: number) {
    this.bulbs.push(x, y, z)
  }

  // Local additive glow, batched and facing each split-screen camera.
  private halos(scene: T.Scene) {
    const quad = new T.PlaneGeometry(10, 10)
    const geo = new T.InstancedBufferGeometry()
    geo.setIndex(quad.index)
    geo.setAttribute('position', quad.attributes.position)
    geo.setAttribute('centre', new T.InstancedBufferAttribute(new Float32Array(this.bulbs), 3))
    geo.instanceCount = this.bulbs.length / 3
    const light = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        vertexShader: `
        attribute vec3 centre;
        varying vec2 offset;
        void main(){
          offset=position.xy;
          vec4 view=modelViewMatrix*vec4(centre,1.);
          view.xyz += vec3(offset,1.);
          gl_Position=projectionMatrix*view;
        }`,
        fragmentShader: `
        varying vec2 offset;
        void main(){
          float t=length(offset);
          gl_FragColor=vec4(1.,.65,.18,exp(-1.04*t)*.87);
        }`,
      }),
    )
    light.frustumCulled = false
    light.renderOrder = 2
    scene.add(light)
  }
  random = randomStream(77891)

  face(color: number, a: P, b: P, c: P, d?: P, brightness = 1) {
    const first = this.positions.length / 3
    const rgb = this.tint.setHex(color).multiplyScalar(brightness)
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      this.animation.vertex(this.positions.length / 3)
      this.positions.push(...p)
      this.colors.push(rgb.r, rgb.g, rgb.b)
    }
    this.indices.push(first, first + 1, first + 2)
    if (d) this.indices.push(first, first + 2, first + 3)
  }

  beam(a: P, b: P, w: number, color: number, h = w) {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = new T.Vector3(0, 1, 0)
    if (Math.abs(dir.y) > 0.999) u.set(0, 0, 1)
    u.cross(dir)
      .normalize()
      .multiplyScalar(w / 2)
    const v = dir
      .cross(u)
      .normalize()
      .multiplyScalar(h / 2)
    const point = (p: P, s: number, t: number): P => [
      p[0] + s * u.x + t * v.x,
      p[1] + s * u.y + t * v.y,
      p[2] + s * u.z + t * v.z,
    ]
    const section = (p: P) => [point(p, -1, -1), point(p, 1, -1), point(p, 1, 1), point(p, -1, 1)]
    const l = section(a),
      r = section(b)
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4
      this.face(color, l[i], l[n], r[n], r[i], [0.58, 0.81, 1.14, 1][i])
    }
    this.face(color, l[0], l[1], l[2], l[3], 0.93)
    this.face(color, r[0], r[1], r[2], r[3])
  }

  box(x: number, y: number, z: number, w: number, h: number, l: number, color: number) {
    this.beam([x, y, z - l / 2], [x, y, z + l / 2], w, color, h)
  }

  add(scene: T.Scene) {
    if (this.bulbs.length) this.halos(scene)
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
    this.animation.apply(geo, material, this.clock)
    const mesh = new T.Mesh(geo, material)
    mesh.frustumCulled = false
    scene.add(mesh)
  }
}

// A snowy forest and chalets on the far bank, with ice prisms along the rink.
function lake(m: Scenery) {
  const rand = m.random
  m.face(0x758cb0, [-240, -2, -240], [240, -2, -240], [240, -2, 240], [-240, -2, 240])
  for (let i = 0; i < 280; i++) {
    const a = rand() * TAU,
      edge = Math.max(Math.abs(sin(a)), Math.abs(cos(a))),
      depth = 26 + rand() * 47,
      x = ((halfWidth + depth) * sin(a)) / edge,
      z = ((back + depth) * cos(a)) / edge
    const h = 8 + rand() ** 2 * 19
    m.face(
      0x596c95,
      [x - h * 0.23, -1.92, z],
      [x + h * 0.24, -1.92, z],
      [x + h * 0.09, -1.92, z + h * 0.72],
      [x - h * 0.27, -1.92, z + h * 0.53],
    )
    for (let j = 0; j < 4; j++) {
      const radius = (0.25 - 0.038 * j) * h,
        y = -2 + h * j * 0.2
      for (let k = 0; k < 6; k++) {
        const s = (k * TAU) / 6,
          t = ((k + 1) * TAU) / 6
        const base = (u: number): P => [x + radius * sin(u), y + rand() * 0.48, z + radius * cos(u)]
        const p = base(s),
          q = base(t)
        const top: P = [x, y + h * 0.435, z]
        m.face(0x0d1a32, p, q, top)
        m.face(k < 3 ? 0x435f86 : 0x7d9bb5, [p[0], p[1] + 0.42, p[2]], [q[0], q[1] + 0.48, q[2]], top)
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let i = -8; i <= 8; i++) {
      const x = (halfWidth + 12) * s,
        z = i * 12
      const h = i % 3 === 0 ? 15 : 7
      for (let j = 0; j < 3; j++) {
        const px = x + (j - 1) * 3,
          height = h * (j === 1 ? 1 : 0.6)
        const tip: P = [px + s * (3 + j), height, z + 1.5]
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6,
            b = a + TAU / 6
          const p: P = [px + 3 * sin(a), -2, z + 3 * cos(a)],
            q: P = [px + 3 * sin(b), -2, z + 3 * cos(b)]
          m.face([0x59d4e5, 0x4694cf, 0x2a5ca4, 0x1d3d74, 0x0d2255, 0x5184bb][k], p, q, tip)
          if (k % 2 === 0) m.beam(p, tip, 0.086, 0x9dffff)
        }
      }
    }
    // Scandinavian A-frame cabins with amber windows recessed behind glass.
    for (const x of [-55, -41, -26, 26, 39, 51]) {
      const z = (back + 14) * s
      m.box(x, 1, z, 8, 6, 6, 0x212945)
      m.light(x, 2, z - 3.3 * s)
      m.box(x + 2, 6.1, z + 0.2, 1.05, 4.6, 1.1, 0x263454)
      m.box(x + 2, 8.5, z + 0.2, 1.32, 0.42, 1.33, 0xa0bfe1)
      m.box(x, 2.52, z - 3.19 * s, 7.2, 0.15, 0.13, 0x524139)
      m.box(x, 4.4, z - 3.13 * s, 2.65, 0.9, 0.16, 0xffd692)
      m.box(x, 4.4, z - 3.24 * s, 0.13, 1.35, 0.13, 0x47405c)
      m.face(0x303d5c, [x - 4, 4, z - 3 * s], [x, 8, z - 3 * s], [x + 4, 4, z - 3 * s])
      for (const sign of [-1, 1]) {
        m.beam([x + sign * 5, 3, z], [x, 8.5, z], 8, 0x90adce, 0.6)
        m.box(x + sign * 1.6, 1.9, z - 3.1 * s, 2.65, 3, 0.1, 0xffbc69)
        m.box(x + sign * 1.6, 1.9, z - 3.24 * s, 0.12, 3, 0.12, 0x684b43)
        m.beam([x + sign * 4.9, 3.2, z - 4.1 * s], [x, 8.4, z - 4.1 * s], 0.13, 0xffecad)
      }
    }
    for (let i = -9; i <= 9; i++) {
      const x = (halfWidth + 2) * s,
        z = i * 10
      const top = 5 + 3 * (1 + cos(i * 0.9))
      m.beam([x, -1, z], [x + s * 3, top, z], 0.68, 0x243b6b, 0.8)
      m.beam([x - s * 0.5, -1, z], [x + s * 2.5, top, z], 0.21, 0x7ccaff)
      m.box(x, 1, z, 0.7, 0.8, 10, 0x152947)
      m.box(x, 1.42, z, 0.4, 0.084, 10, 0x80e4ff)
    }
  }
}

// Granite benches are cut into staggered courses of irregular blocks.
// Each exposed face has a broken brow, shaded fractures and a pale cap.
function quarry(m: Scenery) {
  const rand = m.random
  m.face(0x918479, [-270, -3, -270], [270, -3, -270], [270, -3, 270], [-270, -3, 270])
  for (let row = 0; row < 5; row++) {
    const count = 110
    const stone = [0x675959, 0x957469, 0x736566, 0x967f6f, 0xaf9582][row]
    for (let i = 0; i < count; i++) {
      const angle = ((i + row * 0.36) * TAU) / count
      const radius = row * 13 + 3 * sin(angle * 9)
      const h = 9 * row + 6 + rand() * 4 + row * (2.5 * sin(5 * angle) + 1.4 * cos(11 * angle))
      const face = (offset: number, y: number, depth: number): P => {
        const a = angle + (offset * TAU) / count
        return [(halfWidth + 44 + radius + depth) * sin(a), y, (back + 48 + radius + depth) * cos(a)]
      }
      const a = face(0, h, 1),
        b = face(1.02, h - 1, 2),
        c = face(1.07, h - 2, 0),
        d = face(0.06, h - 1, 0)
      const v = rand() * 0.5 + 0.52
      m.face(0xbca18c, a, b, c, d, v * 1.25)
      // Split planes and tilted bedding at the base of each rock cut.
      const pivot = face(0.58, h - 3 - rand() * 3, -0.74)
      const l = face(-0.06, -4, -1),
        r = face(0.98, -4, 1)
      m.face(stone, d, c, pivot, undefined, v * 1.03)
      m.face(stone, d, pivot, l, undefined, v * 0.79)
      m.face(stone, c, pivot, r, undefined, v * 0.98)
      m.face(stone, l, r, pivot, undefined, v * 0.86)
      m.face(stone, d, a, face(-0.22, -4, 4), l, v * 0.61)
      for (let j = 0; j < 3; j++) {
        const y = h - 3 - j * 2.7
        const u = 0.18 * rand()
        m.face(
          0x675753,
          face(u, y, -1),
          face(u + 0.5, y + 0.2, -1),
          face(u + 0.03, y - 0.15, -1),
          undefined,
          v * 0.96,
        )
      }
      m.face(stone, b, c, face(1, -4, 0), face(1.2, -4, 6), v * 0.55)
      for (let j = 0; j < 4; j++) {
        const u = 0.13 + 0.72 * rand(),
          l = rand() * 6
        m.face(
          0x635659,
          face(u, h - 1.6, -0.22),
          face(u + 0.024, h - 1.6, -0.22),
          face(u - 0.07, h - 3 - l, -0.16),
        )
      }
    }
  }
  // Two gantries, lattice towers and suspended lifting tackle.
  const steel = 0x343b45,
    paint = 0xf6a329
  for (const s of [-1, 1]) {
    const x = -37 * s,
      z = (back + 9) * s
    for (const u of [-2, 2]) for (const v of [-2, 2]) m.box(x + u, 14, z + v, 0.38, 34, 0.38, paint)
    for (let j = 0; j < 8; j++) {
      const y = j * 4
      for (const u of [-2, 2]) {
        m.beam([x - 2, y, z + u], [x + 2, y, z + u], 0.29, paint)
        m.beam([x + u, y, z - 2], [x + u, y, z + 2], 0.29, paint)
        m.beam([x - u, y, z + u], [x + u, y + 4, z + u], 0.26, paint)
        m.beam([x + u, y, z - u], [x + u, y + 4, z + u], 0.28, paint)
      }
    }
    m.box(x, 31.7, z, 6, 2, 6, steel)
    m.box(x + s * 2, 28, z - 2.8 * s, 3, 3, 3, paint)
    m.box(x + s * 2, 28.2, z - 3 * s, 3.06, 1.8, 3, 0x344653)
    m.box(x - s * 16, 31, z, 6, 3, 4, 0x514b46)
    for (const j of [0, 2.7]) m.box(x + s * 12, 32 + j, z, 62, 0.53, 2, paint)
    for (let j = -19; j < 43; j += 3)
      m.beam([x + s * j, 32, z - s], [x + s * (j + 3), 34.7, z - s], 0.31, paint)
    m.box(x, 38, z, 1, 9, 1, paint)
    for (const i of [-16, 21, 39]) m.beam([x, 42, z], [x + i * s, 34.8, z], 0.16, steel)
    const load = x + 13 * s
    m.move('crane', s)
    for (const i of [-0.5, 0.5]) m.box(load + i, 26, z, 0.11, 13, 0.1, steel)
    m.box(load, 19.5, z, 1.55, 1.5, 1.6, paint)
    m.box(load, 18.3, z, 0.33, 1.5, 0.3, steel)
    m.move()

    for (let i = -6; i <= 6; i++) {
      const z = i * 14,
        x = (halfWidth + 4) * s
      m.box(x, 1.3, z, 3, 3.6, 14, steel)
      m.box(x, 3.16, z, 3.2, 0.23, 14, paint)
      if (i % 2 !== 0) continue
      m.beam([x, -1, z], [x + 5 * s, 20, z], 1, steel)
      m.box(x + 5 * s, 20, z, 1, 3.8, 6, steel)
      for (const j of [-1, 0, 1])
        for (const k of [-0.78, 0.78]) m.box(x + 4.4 * s, 20 + k, z + j * 1.65, 0.3, 1.2, 1.27, 0xfff1bf)
      for (let u = -6; u < 7; u += 2)
        m.beam([x - 1.65 * s, 0.5, z + u], [x - 1.65 * s, 3, z + u + 1], 0.58, paint)
    }
  }
}

function garden(m: Scenery) {
  const rand = m.random
  const iron = 0x1d4145,
    brass = 0xc99f52,
    bulb = 0xffeca5
  m.face(0x0e4038, [-180, -2, -180], [180, -2, -180], [180, -2, 180], [-180, -2, 180])
  // A barrel-vaulted winter garden with longitudinal glazing bars.
  const span = halfWidth + 10,
    endWall = back + 12
  const arch = (x: number, z: number, layer = 0): P => [
    x,
    ceiling - 6 + 34 * Math.sqrt(Math.max(0, 1 - (x / span) ** 2)) + layer,
    z,
  ]
  for (let i = -8; i <= 8; i++) {
    const z = i * 15
    for (let j = 0; j < 24; j++) {
      const x = span * cos((j * PI) / 24),
        u = span * cos(((j + 1) * PI) / 24)
      m.beam(arch(x, z), arch(u, z), 0.7, iron, 0.6)
      m.beam(arch(x, z, -2), arch(u, z, -2), 0.36, brass, 0.3)
      m.beam(arch(x, z), arch(u, z, -2), 0.22, iron)
      if (i < 8) {
        for (const v of [5, 10]) m.beam(arch(x, z + v), arch(u, z + v), 0.12, iron)
        m.beam(arch(x, z), arch(x, z + 15), 0.19, iron)
      }
    }
    for (const s of [-1, 1]) {
      const x = span * s
      m.box(x, 15, z, 1.3, 32, 1.3, iron)
      for (const h of [2, 3, 14, 18, 19.5, 25, 30]) m.box(x, h, z, 2, 0.48, 2, brass)
      m.beam([x, 20, z], [x * 0.85, 46, z], 0.41, brass)
      m.beam([x, 19, z], [x - s * 2.7, 19, z], 0.36, iron)
      m.box(x - s * 2.7, 16, z, 0.1, 6, 0.1, iron)
      m.box(x - s * 2.7, 13, z, 1, 1.8, 1, bulb)
      m.light(x - s * 2.91, 13, z)
      for (const y of [12, 14]) m.box(x - s * 2.7, y, z, 1.38, 0.22, 1.38, brass)
      // Loops of creeping vines descend from the arches.
      for (let j = 0; j < 15; j++) {
        const side = s * (span - 4 - rand() * 18)
        const start = arch(side, z, -1.7)
        const len = 2 + rand() * 12
        if (start[1] - len < ceiling + 2) continue
        for (let l = 0; l < len; l += 0.65) {
          const p = start[0] + sin(l) * 0.28,
            y = start[1] - l
          m.face(
            l % 2 > 0.9 ? 0x4f8e46 : 0x226140,
            [p, y, z - 0.3],
            [p + 1, y + 0.3, z + 0.8],
            [p + 0.13, y - 1.6, z],
          )
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    const z = s * endWall
    for (let x = -80; x <= 80; x += 4) {
      m.beam([x, -2, z], arch(x, z), x % 12 === 0 ? 0.49 : 0.18, iron)
    }
    for (let y = 4; y <= 24; y += 5) m.box(0, y, z, span * 2, 0.25, 0.25, iron)
    // The fan window sits high over the goal to frame the crossbar.
    const curve = (a: number, r: number): P => [r * cos(a), 26 + sin(a) * r, z - s * 0.42]
    for (let j = 0; j < 32; j++) {
      const a = (j * PI) / 32,
        b = a + PI / 32
      for (const r of [9, 24, 25]) m.beam(curve(a, r), curve(b, r), 0.27, brass)
      if (j % 2 === 0) m.beam(curve(a, 0), curve(a, 25), 0.24, brass)
    }
    for (let j = -7; j <= 7; j++) {
      const x = j * 10
      m.box(x, 14, z - s, 0.08, 24, 0.08, 0x293d32)
      m.box(x, 14.5 + cos(j * 3), z - s, 0.95, 1.55, 0.95, bulb)
      m.light(x, 14.5 + cos(j * 3), z - s * 1.3)
    }
    for (let i = 0; i < 53; i++) {
      const x = i < 27 ? s * (span + 6 + rand() * 22) : (rand() * 2 - 1) * span
      const z = i < 27 ? (rand() * 2 - 1) * endWall : s * (endWall + 4 + rand() * 20)
      const height = 5 + rand() ** 1.4 * 21
      const top: P = [x + (rand() - 0.5) * 8, height, z + rand() * 4]
      m.beam([x, -2, z], top, 0.75, 0x55452f)
      m.move('frond', ...top)
      // Curved fronds consist of two differently lit blade halves.
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4 + i * 3.47,
          length = 4 + rand() * 6
        const rise = rand() * 5 - 3
        const at = (d: number, offset: number): P => [
          top[0] + length * d * cos(a) + offset * sin(a),
          top[1] + rise * d + 2.85 * sin(d * PI) - 0.44 * Math.abs(offset),
          top[2] + length * d * sin(a) - offset * cos(a),
        ]
        const tint = [0x1d713e, 0x3d8845, 0x247052, 0x4c9f55, 0x77ae46][Math.floor(rand() * 5)]
        for (let j = 0; j < 4; j++) {
          const l = j * 0.25,
            r = l + 0.25
          for (const sign of [-1, 1])
            m.face(
              tint,
              at(l, 0),
              at(r, 0),
              at(r, sign * sin(PI * r)),
              at(l, sign * sin(PI * l)),
              sign === 1 ? 0.7 : 1,
            )
        }
      }
    }
    m.move()
    for (let i = 0; i < 1700; i++) {
      const flank = i < 990
      const x = flank ? s * (halfWidth + 5 + rand() * 14) : (rand() * 2 - 1) * span
      const z = flank ? (rand() * 2 - 1) * endWall : s * (back + 6 + rand() * 8)
      const a = rand() * TAU,
        h = rand() * 9 + 2
      const leaf = [0x1e654b, 0x145240, 0x133b32, 0x2d7649, 0x569246][i % 5]
      const tip: P = [x + sin(a) * 2.1, h, z - cos(a) * 2]
      const crease: P = [x + sin(a) * 1.5, h * 0.62, z - cos(a)]
      for (const sign of [-1, 1]) {
        m.face(
          leaf,
          [x, -2, z],
          [x + cos(a) * 1.9 * sign, h * 0.65, z + sin(a) * 1.9 * sign],
          tip,
          crease,
          sign === 1 ? 0.79 : 1.04,
        )
      }
      if (i % 9 === 0) {
        // Bromeliad flowers tucked among the foliage.
        const [u, v, w] = tip
        for (let j = 0; j < 6; j++) {
          const r = j * 2.4
          m.face(
            j % 2 === 0 ? 0xf27a58 : 0xf9a441,
            tip,
            [u + cos(r) * 1.24, v + 1.5 - j * 0.17, w + sin(r) * 1.24],
            [u + 0.36 * cos(r + 1), v + 0.7, w + sin(r + 1) * 0.36],
          )
        }
      }
    }
  }
}

export function buildLandscape(scene: T.Scene, index: number, clock = { value: 0 }, high = false) {
  const m = new Scenery(clock)
  if (index === 1) lake(m)
  if (index === 2) quarry(m)
  if (index === 3) {
    garden(m)
    const r = m.random
    for (let i = 0; i < (high ? 3600 : 1400); i++) {
      const a = i * 2.39,
        x = sin(a) * 137,
        z = cos(a) * 166,
        y = 91
      m.move('rain', r(), 0.25 + r() * 0.08)
      m.face(0xc3e6ee, [x, y, z], [x + 0.09, y, z + 0.09], [x + 0.2, y - 2, z])
    }
  }
  m.add(scene)
}
