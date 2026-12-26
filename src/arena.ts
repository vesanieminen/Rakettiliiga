import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import {
  halfWidth,
  height,
  radius,
  post,
  bar,
  line,
  back,
  lip,
  bank,
  seam,
  insideRadius,
  outsideRadius,
} from './goal'
import { finishMaps, physicalFloor, wetReflection } from './lighting'
import { panorama } from './horizons'
import { expansion, paintVenue, landmarks } from './landmarks'
import { jellyfish } from './jellyfish'
import { backdrop, buildLandscape, decorateCourt, Scenery } from './scenery'

export const ARENAS = [
  { name: 'Satama', subtitle: 'Helsinki waterfront' },
  { name: 'Revontuli', subtitle: 'Lapland • Northern lights' },
  { name: 'Louhos', subtitle: 'Granite quarry • Midday' },
  { name: 'Talvipuutarha', subtitle: 'Glass garden • Rain' },
  ...expansion,
] as const

const V = THREE.Vector3
const tau = 2 * Math.PI
const coral = '#ff7350'
const mint = '#5cfbd0'

function surface(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}

function texture(ctx: CanvasRenderingContext2D) {
  const t = new THREE.CanvasTexture(ctx.canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function randomStream(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// Bake the distant archipelago once, including the reflection below the horizon.
// The cloud noise wraps around the full dome, with finer layers near the horizon.
function sunset() {
  const random = randomStream(291)
  const w = 4096,
    horizon = w / 4,
    sx = 1778
  const ctx = surface(w, w / 2)
  const low = surface(w / 2, horizon / 2)
  const raw = low.createImageData(low.canvas.width, low.canvas.height)
  const lattice = Float32Array.from({ length: 256 * 256 }, random)
  function noise(x: number, y: number, period: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const a = ix & (period - 1),
      b = (ix + 1) & (period - 1)
    const c = (iy & 255) * 256,
      d = ((iy + 1) & 255) * 256
    let u = x - ix,
      v = y - iy
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    return (
      (lattice[c + a] * (1 - u) + lattice[c + b] * u) * (1 - v) +
      (lattice[d + a] * (1 - u) + lattice[d + b] * u) * v
    )
  }
  for (let y = 0; y < horizon / 2; y++) {
    const h = 1 - (y * 2) / horizon
    const vertical = Math.exp(-h * 5.2)
    for (let x = 0; x < w / 2; x++) {
      const t = (x * 2) / w
      const u = Math.min(Math.abs(t - sx / w), 1 - Math.abs(t - sx / w))
      const glow = Math.exp(-u * u * 32 - h * 3)
      const inner = Math.exp(-u * u * 460 - h * h * 108)
      const sky = 0.6 + 0.4 * Math.exp(-h * 3.9)
      const sy = 32 * Math.log(0.06 + h)
      const n =
        noise(8 * t, sy * 0.24, 8) * 0.52 +
        noise(32 * t, sy * 0.52, 32) * 0.24 +
        noise(64 * t, sy, 64) * 0.13 +
        noise(128 * t, sy * 2, 128) * 0.07 +
        noise(256 * t, sy * 4, 256) * 0.04
      const cloud = Math.min(1, Math.max(0, (n - 0.42) * 4)) * (1 - h) * Math.min(1, h * 24)
      const shadow = Math.max(0, n - 0.57) * 4 * (1 - h)
      const j = (x + (y * w) / 2) * 4
      const grit = random() * 2 - 1
      raw.data[j] = 62 * sky + 138 * vertical + 82 * glow + 110 * inner + cloud * 64 - shadow * 78 + grit
      raw.data[j + 1] = 101 * sky + 54 * vertical + 24 * glow + 90 * inner + cloud * 31 - shadow * 64 + grit
      raw.data[j + 2] = 168 * sky + 21 * vertical - 40 * glow + 26 * inner + cloud * 18 - shadow * 33 + grit
      raw.data[j + 3] = 255
    }
  }
  low.putImageData(raw, 0, 0)
  ctx.drawImage(low.canvas, 0, 0, w, horizon)
  const flare = ctx.createRadialGradient(sx, 957, 9, sx, 957, 115)
  flare.addColorStop(0, '#fffdec')
  flare.addColorStop(0.14, 'rgba(255,235,180,.92)')
  flare.addColorStop(0.42, 'rgba(255,166,63,.46)')
  flare.addColorStop(1, 'rgba(255,138,63,0)')
  ctx.fillStyle = flare
  ctx.fillRect(sx - 120, 837, 240, 240)
  ctx.fillStyle = '#ffffed'
  ctx.beginPath()
  ctx.arc(sx, 957, 13, 0, tau)
  ctx.fill()

  function shore(offset: number, freq: number, amplitude: number, base: number, color: string) {
    ctx.fillStyle = color
    for (let i = 0; i < w; i++) {
      const x = i / w
      const height =
        base + amplitude * (noise(x * freq, offset, freq) + 0.21 * noise(x * 64, offset, 64) - 0.45)
      ctx.fillRect(i, horizon - height - random() * 3, 1, 100)
    }
  }
  shore(5, 16, 94, 15, '#977486')
  shore(2, 32, 63, 10, '#695d72')
  // Low-rise harbour blocks, lit windows and occasional spires.
  for (const [left, right] of [
    [145, 430],
    [1130, 1490],
    [1640, 1945],
    [2840, 3190],
    [3580, 4050],
  ]) {
    for (let i = left; i < right;) {
      const width = 6 + Math.floor(random() * 12)
      const height = 7 + Math.floor(random() ** 3 * 37)
      const top = horizon - height
      ctx.fillStyle = ['#414055', '#4c475b', '#565061', '#635666'][Math.floor(random() * 4)]
      ctx.fillRect(i, top, width, height)
      if (random() < 0.12) {
        ctx.fillRect(i + width * 0.3, top - 12, width * 0.4, 13)
        ctx.beginPath()
        ctx.moveTo(i + width * 0.25, top - 11)
        ctx.lineTo(i + width * 0.5, top - 35)
        ctx.lineTo(i + width * 0.75, top - 11)
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(255,205,163,.86)'
      for (let x = i + 2; x < i + width - 1; x += 3)
        for (let y = top + 3; y < horizon; y += 4) if (random() < 0.36) ctx.fillRect(x, y, 1.35, 1.5)
      i += width
    }
  }
  shore(94, 16, 62, 2, '#303a4d')
  for (let i = 0; i < w; i++) {
    const y = horizon - (noise((i / w) * 16, 94, 16) + 0.21 * noise((i / w) * 64, 94, 64) - 0.45) * 62
    const height = 2 + random() ** 2 * 15
    ctx.fillStyle = random() < 0.7 ? '#273647' : '#303a4d'
    ctx.beginPath()
    ctx.moveTo(i - 3, y)
    ctx.lineTo(i, y - height)
    ctx.lineTo(i + 3, y)
    ctx.fill()
    if (random() < 0.033) {
      ctx.fillStyle = '#ffca95'
      ctx.fillRect(i, horizon - 4, 2, 1.8)
    }
  }
  const sea = ctx.createLinearGradient(0, horizon, 0, horizon + 210)
  sea.addColorStop(0, '#7c7986')
  sea.addColorStop(0.32, '#405976')
  sea.addColorStop(1, '#213951')
  ctx.fillStyle = sea
  ctx.fillRect(0, horizon, w, horizon)
  for (let i = 0; i < 32000; i++) {
    const y = random() ** 2 * 240
    const x = random() * w
    ctx.fillStyle =
      Math.abs(x - sx) < (12 + y * 0.3) * (random() + 0.5)
        ? '#ffe3b4'
        : random() < 0.5
          ? '#bbc1c852'
          : '#22375650'
    ctx.fillRect(x, horizon + y, 2 + random() * (5 + y * 0.16), 0.5 + y * 0.004)
  }
  const t = texture(ctx)
  t.wrapS = THREE.RepeatWrapping
  t.repeat.x = -1
  return t
}

// Convert the original painted boat positions to tangent frames just
// inside the harbour panorama. Hulls stay below the distant shoreline.
function harbour(m: Scenery) {
  for (const [pixel, y, size] of [
    [214, 11, 0.62],
    [827, 16, 0.91],
    [1908, 9, 0.73],
    [2264, 6, 0.45],
    [3219, 16, 1.08],
    [3744, 9, 0.68],
  ]) {
    const angle = (pixel * tau) / 4096
    const x = 420 * Math.sin(angle),
      z = 420 * Math.cos(angle)
    const point = (u: number, v: number): [number, number, number] => [
      x + Math.cos(angle) * size * u,
      -4 - y * 0.64 + v * size,
      z - Math.sin(angle) * size * u,
    ]
    m.move('harbour', angle)
    m.face(0x283544, point(-10, 3), point(10, 3), point(6, 0), point(-6, 0))
    m.beam(point(0, 2), point(0, 18), 0.84, 0x283544)
    m.face(0xffebcc, point(-0.6, 17), point(-0.6, 4), point(-8, 4))
    m.face(0xd5ccce, point(0.6, 15), point(0.6, 4), point(8, 4))
  }
}

function addSky(scene: THREE.Scene, sky: THREE.Texture, index: number, clock: THREE.IUniform<number>) {
  const geo = new THREE.SphereGeometry(490, 96, 48)
  // Place the seam behind the mint end of the field.
  const sphere = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      map: sky,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  )
  // The waterfront and aurora share their texture with stationary scenery.
  // Limit motion to water and the auroral band, keeping the skyline still.
  if (index === 0 || index === 1) {
    sphere.material.customProgramCacheKey = () => 'sky-motion-' + index
    sphere.material.onBeforeCompile = (shader) => {
      shader.uniforms.seconds = clock
      const drift =
        index === 0
          ? `
        float sea=1.-smoothstep(.485,.5,vMapUv.y);
        vMapUv.x+=sea*.0015*sin(seconds*1.6+uv.y*600.);
        vMapUv.y+=sea*.001*sin(seconds*2.+uv.x*125.66);`
          : `
        float band=smoothstep(.552,.62,uv.y)*(1.-smoothstep(.77,.94,uv.y));
        float wave=sin(seconds*.54+uv.x*37.699)+.4*sin(seconds*.9+uv.x*81.681);
        vMapUv.y+=band*.014*wave;
        vMapUv.x+=band*.006*sin(seconds*.34+uv.x*25.133);`
      shader.vertexShader =
        'uniform float seconds;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + drift)
    }
  }
  sphere.rotation.y = Math.PI / 2
  sphere.position.y = -4
  sphere.renderOrder = -20
  scene.add(sphere)
}

function courtPaint(index: number) {
  // Keep the longest texture under 4096 px, including both goal floors.
  const scale = 18
  const p = surface(2 * halfWidth * scale, 2 * back * scale)
  p.translate(halfWidth * scale, back * scale)
  p.scale(scale, scale)
  if (index >= 4) {
    paintVenue(p, index - 4)
    return texture(p)
  }
  if (index) {
    decorateCourt(p, index, ARENAS[index].name, [coral, mint])
    return texture(p)
  }
  const base = p.createLinearGradient(-halfWidth, 0, halfWidth, 0)
  base.addColorStop(0, '#1b3842')
  base.addColorStop(0.15, '#245260')
  base.addColorStop(0.42, '#275763')
  base.addColorStop(0.85, '#1d4b58')
  base.addColorStop(1, '#112e3c')
  p.fillStyle = base
  p.fillRect(-halfWidth, -back, 2 * halfWidth, 2 * back)
  p.fillStyle = '#7fcdcf0e'
  for (let z = -back; z < back; z += 8) p.fillRect(-halfWidth, z, 2 * halfWidth, 4)
  // Soft shadows from the repeating ribs fall diagonally across the sidelines.
  p.save()
  p.transform(1, 0.52, 0, 1, 0, 0)
  const shadow = p.createLinearGradient(-halfWidth, 0, halfWidth, 0)
  shadow.addColorStop(0, '#08133178')
  shadow.addColorStop(0.67, '#09142b00')
  shadow.addColorStop(0.9, '#06142800')
  shadow.addColorStop(1, '#04132b51')
  p.fillStyle = shadow
  for (let z = -88; z <= 88; z += 11) p.fillRect(-halfWidth, z, 2 * halfWidth, 2.1)
  p.restore()

  function path(style: string, weight: number, points: number[][]) {
    p.strokeStyle = style
    p.lineWidth = weight
    p.beginPath()
    for (const [x, z] of points) p.lineTo(x, z)
    p.stroke()
  }
  function ring(radius: number, style: string, weight: number) {
    p.strokeStyle = style
    p.lineWidth = weight
    p.beginPath()
    p.arc(0, 0, radius, 0, tau)
    p.stroke()
  }

  p.lineJoin = 'round'
  for (const s of [-1, 1]) {
    const color = s === -1 ? coral : mint
    p.save()
    if (s === 1) p.rotate(Math.PI)
    p.fillStyle = color + '1d'
    p.fillRect(-halfWidth, -back, 2 * halfWidth, back)
    p.fillStyle = '#051f343d'
    p.fillRect(-post, -back, 2 * post, back - line + 15)
    const shine = p.createLinearGradient(0, -line, 0, 32 - line)
    shine.addColorStop(0, color + 'b5')
    shine.addColorStop(0.31, color + '47')
    shine.addColorStop(1, color + '00')
    p.fillStyle = shine
    p.fillRect(-post, -line, 2 * post, 32)
    // Paired goal lines and an arc make the scoring end readable from the air.
    path(color, 0.32, [
      [-post, -line],
      [-post, 15 - line],
      [post, 15 - line],
      [post, -line],
    ])
    path('#f5f1d8', 0.15, [
      [-post, -line],
      [post, -line],
    ])
    p.strokeStyle = color
    p.lineWidth = 0.24
    p.beginPath()
    p.moveTo(-31, -line)
    p.lineTo(-31, 15 - line)
    p.bezierCurveTo(-31, 41 - line, 31, 41 - line, 31, 15 - line)
    p.lineTo(31, -line)
    p.stroke()
    p.fillStyle = color
    p.beginPath()
    p.arc(0, 23 - line, 0.48, 0, tau)
    p.fill()
    for (const a of [-1, 1]) {
      path('#dae5d9', 0.18, [
        [a * 63, 0],
        [a * 63, -73],
        [a * 48, -88],
        [a * post, -88],
      ])
      path(color, 0.42, [
        [a * 64, -1],
        [a * 64, -73.5],
        [a * 48.5, -89],
        [a * post, -89],
      ])
      for (let j = 0; j < 4; j++) {
        const d = 10 + j * 0.78
        path(color, 0.27, [
          [a * 54, -d],
          [a * 55.5, -d - (s === 1 ? 0 : 0.48)],
          [a * 57, -d],
        ])
      }
      for (let j = 0; j < 20; j++) {
        const d = 2.3 + 3.45 * j
        path('#f8ebd99b', 0.12, [
          [a * 62.2, -d],
          [a * 63, -d],
        ])
      }
      p.save()
      p.translate(a * 66, -36)
      p.rotate((-a * Math.PI) / 2)
      p.textAlign = 'center'
      p.fillStyle = '#dbf0e2d9'
      p.font = 'italic 900 2.85px sans-serif'
      p.fillText('S A T A M A', 0, 0.72)
      p.restore()
    }
    p.restore()
  }
  const ivory = '#faf4db'
  path(ivory, 0.23, [
    [-68, 0],
    [-14, 0],
  ])
  path(ivory, 0.23, [
    [14, 0],
    [68, 0],
  ])
  p.scale(1.4, 1.4)
  ring(10, ivory, 0.23)
  ring(9.4, '#ddece68e', 0.085)
  ring(2.4, ivory, 0.12)
  ring(2.75, '#dfebe587', 0.08)
  for (let i = 0; i < 48; i++) {
    p.save()
    p.rotate((i * tau) / 48)
    path(i % 6 === 0 ? ivory : '#c4e6d798', 0.11, [
      [0, -10.45],
      [0, i % 6 === 0 ? -11.3 : -10.73],
    ])
    p.restore()
  }
  return texture(p)
}

function grainMap() {
  const random = randomStream(948)
  const data = Uint8Array.from({ length: 256 * 256 }, () => random() * 256)
  const t = new THREE.DataTexture(data, 256, 256, THREE.RedFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

const worldVertex = `
  varying vec3 p;
  void main() {
    p = (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
  }`

// Sweep the same profiles as goalSurface. The front pieces join the pitch to
// each post. Behind the line, a continuous curved net joins the floor, side
// walls, roof and rear wall, with no plane covering the opening.
export function endSurfaces() {
  const patches: THREE.BufferGeometry[] = []
  const quarter = Math.PI / 2
  for (const end of [-1, 1]) {
    function patch(nx: number, ny: number, point: (u: number, v: number) => [number, number, number]) {
      const strip = new THREE.PlaneGeometry(1, 1, nx, ny)
      const pos = strip.getAttribute('position')
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const [x, y, z] = point(i / nx, j / ny)
          pos.setXYZ(j * (nx + 1) + i, x, y, end * z)
        }
      }
      patches.push(strip)
    }
    const start = line - radius
    patch(1, 1, (u, v) => [(post - lip) * (2 * u - 1), 0, start + radius * v])
    for (const s of [-1, 1]) {
      // The bank beside the opening tapers towards the post. A quarter
      // torus turns that bank through 90 degrees into the side of the goal.
      patch(32, 22, (u, v) => {
        const x = post + 10 * u,
          r = outsideRadius(x)
        const a = (quarter * (22 * v - 1)) / 20
        if (v === 0) return [s * x, 0, start]
        if (v === 1) return [s * x, bar, line]
        return [s * x, r * (1 - Math.cos(a)), line - r * (1 - Math.sin(a))]
      })
      patch(14, 1, (u, v) => [
        s * (post - lip * Math.cos(u * quarter)),
        0,
        start + (radius - lip * Math.sin(u * quarter)) * v,
      ])
      patch(14, 12, (u, v) => {
        const w = lip * (1 - Math.sin(v * quarter))
        return [
          s * (post - w * Math.cos(u * quarter)),
          lip * (1 - Math.cos(v * quarter)),
          line - w * Math.sin(u * quarter),
        ]
      })
      patch(12, 1, (u, v) => [
        s * (post - lip + lip * Math.cos(u * quarter)),
        bar - lip * (1 - Math.sin(u * quarter)) * (1 - v),
        line,
      ])
    }

    // Sample matching rings along the depth of the goal. The final quarter
    // circle rounds the whole profile into the flat centre of the back net.
    type Profile = (u: number, r: number, arc: number) => [number, number]
    function sweep(steps: number, profile: Profile) {
      patch(steps, 36, (u, v) => {
        const a = Math.max(0, 2 * v - 1) * quarter
        const z = v <= 0.5 ? line + (seam - line) * 2 * v : seam + bank * Math.sin(a)
        const r = insideRadius(z)
        return [...profile(u, r, r * Math.cos(a)), z]
      })
    }
    for (const s of [-1, 1]) {
      sweep(1, (u, r, a) => [(2 * u - 1) * (post - r), bar / 2 + s * (bar / 2 - r + a)])
      sweep(1, (u, r, a) => [s * (post - r + a), r + u * (bar - 2 * r)])
      for (const v of [-1, 1])
        sweep(12, (u, r, a) => [
          s * (post - r + a * Math.cos(u * quarter)),
          bar / 2 + v * (bar / 2 - r + a * Math.sin(u * quarter)),
        ])
    }
    patch(1, 1, (u, v) => [(2 * u - 1) * (post - bank), bank + v * (bar - 2 * bank), back])
  }
  return mergeGeometries(patches)
}

// Compile the same dimensions into the wall cut-outs, glass, net and glow.
const dimensions = `
  const float endWall = ${line.toFixed(2)};
  const float sideWall = ${halfWidth.toFixed(2)};
  const float ceiling = ${height.toFixed(2)};
  const float bend = ${radius.toFixed(2)};
  const float post = ${post.toFixed(2)};
  const float bar = ${bar.toFixed(2)};
  const float netBack = ${back.toFixed(2)};
  const float bank = ${bank.toFixed(2)};
  const float lip = ${lip.toFixed(2)};
`

function addCourt(scene: THREE.Scene, index: number, sky: THREE.Texture, high: boolean) {
  const shell = new RoundedBoxGeometry(2 * halfWidth, height, 2 * line, 10, radius)
  shell.translate(0, height / 2, 0)
  const paint = courtPaint(index)
  const ends = endSurfaces()
  let mirror: ReturnType<typeof wetReflection> | undefined
  if (high) {
    const gloss = [0.44, 0.86, 0, 0.54, 0, 0.87, 0.58, 0.64, 0, 0, 0.5, 0][index]
    const turf = index === 4 || index === 8 || index === 9
    const tile = finishMaps(turf, !!gloss)
    const surfaces = [
      physicalFloor(shell, paint, tile, dimensions, false, !!gloss, turf),
      physicalFloor(ends, paint, tile, dimensions, true, !!gloss, turf),
    ]
    scene.add(...surfaces)
    if (gloss) mirror = wetReflection(gloss, tile, surfaces)
  } else {
    const uniforms = {
      grain: { value: grainMap() },
      paint: { value: paint },
      sky: { value: sky },
    }
    const floor = new THREE.ShaderMaterial({
      uniforms,
      defines: { VENUE: index },
      side: THREE.BackSide,
      vertexShader: worldVertex,
      fragmentShader: `
      ${dimensions}
      uniform sampler2D paint,grain,sky;
      varying vec3 p;
      void main(){
        if(p.y>1.65) discard;
        #ifndef INSET
          if(abs(p.z)>endWall-bend && abs(p.x)<post+10.) discard;
        #endif
        vec2 uv=vec2(.5+p.x/(2.*sideWall),.5-p.z/(2.*netBack));
        vec3 color=texture2D(paint,uv).rgb;
        float g=texture2D(grain,p.xz/4.).r-.5;
        float g2=texture2D(grain,p.xz/20.).r-.5;
        color*=1.+g*.35+g2*.13;
        vec3 dir=normalize(p-cameraPosition);
        #if VENUE == 1 || VENUE == 3 || VENUE == 5 || VENUE == 6 || VENUE == 7 || VENUE == 10
          // The underside of the panorama doubles as the glossy playing surface.
          vec2 uvSky=vec2(-atan(dir.x,dir.z)/6.2831853,.5+asin(clamp(-dir.y,0.,1.))/3.141593);
          uvSky.y+=g*.012+g2*.019;
          vec3 reflection=texture2D(sky,uvSky).rgb;
          float fresnel=pow(1.-abs(dir.y),3.);
          color+=reflection*(.08+.22*fresnel)*(1.+g*.55);
        #elif VENUE == 2 || VENUE >= 4
          color+=vec3(.04,.035,.02)*pow(max(0.,dot(dir,normalize(vec3(.4,.1,-.92)))),9.);
        #else
        float glint=pow(max(0.,dot(dir,normalize(vec3(-.4,.09,-.92)))),24.);
        color+=vec3(.11,.055,.024)*glint*(1.+g);
        #endif
        vec3 team=p.z<0.?vec3(1.,.165,.09):vec3(.13,1.,.69);
        color*=1.-smoothstep(.2,1.3,p.y)*.65;
        color+=team*(.75*exp(-abs(p.y-1.42)*33.)+.1*exp(-abs(p.y-1.42)*5.));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    })

    const inset = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      defines: { INSET: 1, VENUE: index },
      vertexShader: worldVertex,
      fragmentShader: floor.fragmentShader,
    })
    scene.add(new THREE.Mesh(shell, floor), new THREE.Mesh(ends, inset))
  }
  const glass = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: worldVertex,
    fragmentShader: `
      ${dimensions}
      varying vec3 p;
      float grid(float u,float weight){
        float w=max(fwidth(u),.0001);
        return (1.-smoothstep(weight,weight+w,abs(fract(u+.5)-.5))) * min(.75,weight/w);
      }
      void main(){
        if(p.y<1.65) discard;
        #ifndef INSET
          if(abs(p.z)>endWall-bend && abs(p.x)<post+10. && p.y<bar) discard;
        #else
          if(abs(p.z)>endWall+.001) {
            // Unwrap the rounded back around its flat central rectangle.
            // Continue each cord along the same radial until the mouth, so
            // the net never doubles up or crosses itself around a corner.
            vec2 core=clamp(p.xy,vec2(bank-post,bank),vec2(post-bank,bar-bank));
            vec2 offset=p.xy-core;
            float radius=length(offset);
            float depth=abs(p.z)-(netBack-bank);
            float arc=bank*atan(radius,max(.0001,depth))+max(0.,-depth);
            vec2 netUV=core+offset*(arc/max(.0001,radius));
            float mesh=max(grid(netUV.x*1.5,.018),grid(netUV.y*1.5,.018));
            vec3 tint=p.z<0.?vec3(1.,.165,.09):vec3(.13,1.,.69);
            vec3 ground=p.z<0.?vec3(.039,.009,.017):vec3(.004,.029,.033);
            float shade=.68+.32*max(0.,depth/bank);
            gl_FragColor=vec4(ground*shade+tint*mesh,.72+.28*mesh);
            #include <colorspace_fragment>
            return;
          }
        #endif
        bool top=p.y>ceiling-bend;
        vec2 uv=abs(p.xz)-vec2(sideWall-bend,endWall-bend);
        float circ= length(max(vec2(0.),uv));
        // Continue the grid over the rounded shoulders of the enclosure.
        float angle=atan(max(.001,uv.x),max(.001,uv.y));
        float a= min(abs(p.x),sideWall-bend)+angle*bend+max(0.,endWall-bend-abs(p.z));
        float h=p.y;
        if(p.y<bend)h=bend-bend*acos(min(1.,circ/bend));
        #ifdef INSET
          // The tapered bank has a shorter arc near the posts.
          h=mix(p.y,h,smoothstep(post+7.,post+10.,abs(p.x)));
        #endif
        if(top)h=ceiling-bend+bend*acos(min(1.,circ/bend));
        vec2 net=p.y>ceiling-.001 ? p.xz : vec2(a,h);
        float threads=max(grid(net.x*.667,.004),grid(net.y*.667,.004));
        float seams=grid(a/6.,.0018);
        vec3 team=p.z<0.?vec3(1.,.165,.09):vec3(.13,1.,.69);
        float edge=max(grid((h-bend)/80.,.0009),grid((h-ceiling+bend)/80.,.0006));
        vec3 col=mix(vec3(.16,.33,.41),vec3(.64,.83,.94),min(1.,threads*2.));
        col=mix(col,team,min(1.,edge*2.));
        float skirt=1.-smoothstep(1.65,bend,p.y);
        float alpha=.026+skirt*.18+threads*.37+seams*skirt*.46+edge*.46;
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`,
  })
  const panel = new THREE.Mesh(shell, glass)
  panel.renderOrder = 1
  const join = glass.clone()
  join.side = THREE.DoubleSide
  join.forceSinglePass = true
  join.defines = { INSET: 1 }
  const net = new THREE.Mesh(ends, join)
  net.renderOrder = 1
  scene.add(panel, net)
  return mirror
}

function goal(scene: THREE.Scene, end: number, high: boolean) {
  const home = end > 0
  const dye = home ? mint : coral
  const white = home ? '#d0fff2' : '#ffddab'
  // The frame follows the rounded top corners of the collision opening.
  // Its inner edge sits outside the playable volume, even at the crossbar.
  function rim(width: number, depth: number, z: number) {
    const pieces: THREE.BufferGeometry[] = []
    const offset = width / 2
    for (const s of [-1, 1]) {
      pieces.push(
        new THREE.BoxGeometry(width, bar - lip, depth).translate(
          s * (post + offset),
          (bar - lip) / 2,
          z * end,
        ),
      )
      const arc = new THREE.BoxGeometry(width, 1, depth, 1, 20, 1)
      const pos = arc.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const a = ((pos.getY(i) + 0.5) * Math.PI) / 2
        const r = lip + offset + pos.getX(i)
        pos.setXYZ(
          i,
          s * (post - lip + r * Math.cos(a)),
          bar - lip + r * Math.sin(a),
          z * end + pos.getZ(i),
        )
      }
      pieces.push(arc)
    }
    pieces.push(new THREE.BoxGeometry(2 * (post - lip), width, depth).translate(0, bar + offset, z * end))
    return mergeGeometries(pieces)
  }
  scene.add(
    new THREE.Mesh(
      rim(0.72, 0.65, line + 0.34),
      high
        ? new THREE.MeshStandardMaterial({
            color: 0x586878,
            metalness: 0.8,
            roughness: 0.27,
            side: THREE.DoubleSide,
          })
        : new THREE.MeshBasicMaterial({ color: '#162335', side: THREE.DoubleSide }),
    ),
    new THREE.Mesh(
      rim(0.42, 0.18, line - 0.06),
      new THREE.MeshBasicMaterial({ color: dye, side: THREE.DoubleSide }),
    ),
    new THREE.Mesh(
      rim(0.14, 0.05, line - 0.17),
      new THREE.MeshBasicMaterial({ color: white, side: THREE.DoubleSide }),
    ),
  )
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * post + 8, bar + 4).translate(0, (bar + 4) / 2, end * (line - 0.47)),
    new THREE.ShaderMaterial({
      vertexShader: worldVertex,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      forceSinglePass: true,
      uniforms: {
        tint: { value: new THREE.Color(home ? '#39d8b3' : '#ff411e') },
      },
      fragmentShader: `
        ${dimensions}
        varying vec3 p;
        uniform vec3 tint;
        void main(){
          vec2 corner=vec2(abs(p.x)-post+lip,p.y-bar+lip);
          float d=abs(length(max(corner,vec2(0.)))+min(0.,max(corner.x,corner.y))-lip-.11);
          float intensity=.8*exp(-d*3.2)+.32*exp(-d*1.25);
          gl_FragColor=vec4(tint,intensity);
          #include <colorspace_fragment>
        }`,
    }),
  )
  glow.renderOrder = 2
  scene.add(glow)
}

function beams(scene: THREE.Scene) {
  const timber: THREE.BufferGeometry[] = [],
    bulbs: THREE.BufferGeometry[] = [],
    plates: THREE.BufferGeometry[] = []
  const path = new THREE.CatmullRomCurve3([
    new V(halfWidth + 4, -5, 0),
    new V(halfWidth + 2, 10, 0),
    new V(halfWidth + 1.5, height - 11, 0),
    new V(halfWidth + 0.8, height - 4, 0),
    new V(halfWidth - 4, height + 1.3, 0),
    new V(halfWidth - 15, height + 3.8, 0),
    new V(halfWidth * 0.4, height + 6, 0),
  ])
  // Rectangular glulam cross-section swept along one arch. Draw both
  // sideline arrays together, with recessed light strips on their inner edge.
  function sweep(
    start: number,
    stop: number,
    width: number,
    offset: number,
    height: number,
    steps: number,
  ) {
    const position: number[] = [],
      indices: number[] = [],
      uv: number[] = []
    for (let i = 0; i <= steps; i++) {
      const t = start + (i / steps) * (stop - start)
      const point = path.getPointAt(t)
      const tangent = path.getTangentAt(t)
      const section = 1.35 + 1.1 * Math.sin(t * Math.PI) - t * t
      for (const [x, z] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ]) {
        const d = offset + height * x * section
        position.push(point.x + d * tangent.y, point.y - d * tangent.x, (z - 0.5) * width)
        uv.push(t * 7, x + z)
      }
      if (i !== 0)
        for (let j = 0; j < 4; j++) {
          const base = (i - 1) * 5 + j
          indices.push(base, base + 5, base + 1, base + 1, base + 5, base + 6)
        }
    }
    const l = steps * 5
    indices.push(l, l + 1, l + 2, l, l + 2, l + 3)
    const geo = new THREE.BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    return geo
  }
  const rib = sweep(0, 1, 1.52, 0, 1, 32)
  const underside = sweep(0.15, 0.98, 0.46, -0.045, 0.04, 24)
  const lights = [0.175, 0.405, 0.635, 0.835].map((u) => sweep(u, u + 0.11, 0.29, -0.09, 0.035, 6))
  for (let i = -8; i <= 8; i++)
    for (const side of [0, Math.PI]) {
      const add = (g: THREE.BufferGeometry) =>
        g
          .clone()
          .rotateY(side)
          .translate(0, 0, i * 11)
      timber.push(add(rib))
      plates.push(add(underside))
      for (const light of lights) bulbs.push(add(light))
    }
  const wood = surface(512, 256)
  const random = randomStream(411)
  wood.fillStyle = '#be7b4f'
  wood.fillRect(0, 0, 512, 256)
  for (let j = 0; j < 8; j++) {
    wood.fillStyle = 'rgba(65,40,44,.3)'
    wood.fillRect(0, 32 * j, 512, 1.5)
  }
  for (let i = 0; i < 1800; i++) {
    wood.fillStyle = random() > 0.42 ? 'rgba(60,40,20,.14)' : 'rgba(254,229,182,.18)'
    wood.fillRect(random() * 560 - 48, random() * 256, random() * 96, 0.7)
  }
  const woodMap = texture(wood)
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping
  scene.add(
    new THREE.Mesh(
      mergeGeometries(timber),
      new THREE.MeshLambertMaterial({
        map: woodMap,
        side: THREE.DoubleSide,
        flatShading: true,
        emissive: '#442620',
      }),
    ),
    new THREE.Mesh(
      mergeGeometries(plates),
      new THREE.MeshBasicMaterial({ color: '#5a3221', side: THREE.DoubleSide }),
    ),
    new THREE.Mesh(
      mergeGeometries(bulbs),
      new THREE.MeshBasicMaterial({ color: '#ffefb9', side: THREE.DoubleSide }),
    ),
  )
}

export function buildArena(scene: THREE.Scene, index = 0, high = false) {
  if (!ARENAS[index]) index = 0
  const addition = expansion[index - 4]
  const sun = new THREE.DirectionalLight(
    ['#ffdfba', '#b9efff', '#fff1d2', '#ffe7a4'][index] ?? addition.sun,
    [1.72, 1.22, 2.1, 1.4][index] ?? addition.power,
  )
  sun.position.set(-38, index === 2 ? 95 : 32, -82)
  const fill = new THREE.DirectionalLight(
    ['#c6e4ff', '#ccabff', '#bddcff', '#a3e6ee'][index] ?? addition.fill,
    0.7,
  )
  fill.position.set(45, 28, 21)
  scene.add(
    sun,
    fill,
    new THREE.HemisphereLight(
      ['#ffe9db', '#acbfff', '#c8e7ff', '#c4f6ed'][index] ?? addition.ambient,
      ['#718caa', '#467fb1', '#a18e78', '#578e78'][index] ?? addition.ground,
      1.12,
    ),
  )
  if (addition) sun.position.set(...addition.direction)
  if (high) {
    sun.position.normalize().multiplyScalar(260)
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, {
      left: -138,
      right: 138,
      top: 138,
      bottom: -138,
      near: 1,
      far: 470,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.09
    sun.shadow.bias = -0.00015
    sun.shadow.intensity = 0.92
    sun.shadow.radius = 1.7
    sun.intensity *= 1.22
  }
  const sky = addition ? texture(panorama(index - 4)) : index ? texture(backdrop(index)) : sunset()
  sky.wrapS = THREE.RepeatWrapping
  sky.repeat.x = -1
  const clock = { value: 0 }
  addSky(scene, sky, index, clock)
  const mirror = addCourt(scene, index, sky, high)
  let crowd
  if (addition) crowd = landmarks(scene, index - 4, high, clock)
  else if (index) buildLandscape(scene, index, clock, high)
  else beams(scene)
  if (index === 7) jellyfish(scene, clock, high)
  if (index === 0 || index === 8) {
    const flock = new Scenery(clock)
    if (index === 0) harbour(flock)
    for (const s of [-1, 1])
      for (let i = 0; i < 16; i++) {
        const x = (i % 8) * 6 - 18,
          y = 19 + Math.abs((i % 8) - 4) * 1.5 + Math.floor(i / 8) * 18,
          z = s * (164 + i * 4)
        flock.move('gull', x, s, s + Math.floor(i / 8) * 3 + i * 0.06)
        for (const wing of [-1, 1])
          flock.face(0x444059, [x, y, z], [x + wing * 2.2, y + 0.46, z], [x + wing * 0.44, y - 0.33, z])
      }
    flock.add(scene)
  }
  goal(scene, -1, high)
  goal(scene, 1, high)
  return { sun, mirror, crowd, clock }
}
