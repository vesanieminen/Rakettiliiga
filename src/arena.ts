import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { backdrop, buildLandscape, decorateCourt } from './scenery'

export const ARENAS = [
  { name: 'Satama', subtitle: 'Helsinki waterfront' },
  { name: 'Revontuli', subtitle: 'Lapland • Northern lights' },
  { name: 'Louhos', subtitle: 'Granite quarry • Midday' },
  { name: 'Talvipuutarha', subtitle: 'Glass garden • Rain' },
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
  for (const [x, y, size] of [
    [214, 11, 0.62],
    [827, 16, 0.91],
    [1908, 9, 0.73],
    [2264, 6, 0.45],
    [3219, 16, 1.08],
    [3744, 9, 0.68],
  ]) {
    ctx.save()
    ctx.translate(x, horizon + y)
    ctx.scale(size, size)
    ctx.fillStyle = '#283544'
    ctx.fillRect(-0.65, -27, 1.3, 25)
    ctx.beginPath()
    ctx.moveTo(-14, -4)
    ctx.lineTo(13, -4)
    ctx.lineTo(9, 0)
    ctx.lineTo(-8, 0)
    ctx.fill()
    ctx.fillStyle = '#ffebcc'
    ctx.beginPath()
    ctx.moveTo(-1, -26)
    ctx.lineTo(-1, -6)
    ctx.lineTo(-11, -6)
    ctx.fill()
    ctx.fillStyle = '#d5ccce'
    ctx.beginPath()
    ctx.moveTo(1, -23)
    ctx.lineTo(1, -6)
    ctx.lineTo(11, -6)
    ctx.fill()
    ctx.fillStyle = '#25364b75'
    ctx.fillRect(-11, 1, 24, 1.6)
    ctx.restore()
  }
  const t = texture(ctx)
  t.wrapS = THREE.RepeatWrapping
  t.repeat.x = -1
  return t
}

function addSky(scene: THREE.Scene, sky: THREE.Texture) {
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
  sphere.rotation.y = Math.PI / 2
  sphere.position.y = -4
  sphere.renderOrder = -20
  scene.add(sphere)
}

function courtPaint(index: number) {
  const scale = 24
  const p = surface(80 * scale, 144 * scale)
  p.translate(40 * scale, 72 * scale)
  p.scale(scale, scale)
  if (index) {
    decorateCourt(p, index, ARENAS[index].name, [coral, mint])
    return texture(p)
  }
  const base = p.createLinearGradient(-40, 0, 40, 0)
  base.addColorStop(0, '#1b3842')
  base.addColorStop(0.15, '#245260')
  base.addColorStop(0.42, '#275763')
  base.addColorStop(0.85, '#1d4b58')
  base.addColorStop(1, '#112e3c')
  p.fillStyle = base
  p.fillRect(-40, -72, 80, 144)
  p.fillStyle = '#7fcdcf0e'
  for (let z = -68; z < 72; z += 8) p.fillRect(-40, z, 80, 4)
  // Soft shadows from the repeating ribs fall diagonally across the sidelines.
  p.save()
  p.transform(1, 0.52, 0, 1, 0, 0)
  const shadow = p.createLinearGradient(-40, 0, 36, 0)
  shadow.addColorStop(0, '#08133178')
  shadow.addColorStop(0.67, '#09142b00')
  shadow.addColorStop(0.9, '#06142800')
  shadow.addColorStop(1, '#04132b51')
  p.fillStyle = shadow
  for (let z = -66; z <= 88; z += 11) p.fillRect(-40, z, 80, 2.1)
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
    p.fillRect(-40, -72, 80, 72)
    p.fillStyle = '#051f343d'
    p.fillRect(-12, -72, 24, 17)
    const shine = p.createLinearGradient(0, -64, 0, -41)
    shine.addColorStop(0, color + 'b5')
    shine.addColorStop(0.31, color + '47')
    shine.addColorStop(1, color + '00')
    p.fillStyle = shine
    p.fillRect(-12, -64, 24, 23)
    // Paired goal lines and an arc make the scoring end readable from the air.
    path(color, 0.32, [
      [-12, -64],
      [-12, -53],
      [12, -53],
      [12, -64],
    ])
    path('#f5f1d8', 0.15, [
      [-12, -64],
      [12, -64],
    ])
    p.strokeStyle = color
    p.lineWidth = 0.24
    p.beginPath()
    p.moveTo(-22, -64)
    p.lineTo(-22, -53)
    p.bezierCurveTo(-22, -34, 22, -34, 22, -53)
    p.lineTo(22, -64)
    p.stroke()
    p.fillStyle = color
    p.beginPath()
    p.arc(0, -47, 0.36, 0, tau)
    p.fill()
    for (const a of [-1, 1]) {
      path('#dae5d9', 0.18, [
        [a * 31, 0],
        [a * 31, -48],
        [a * 23, -56],
        [a * 12, -56],
      ])
      path(color, 0.42, [
        [a * 32, -1],
        [a * 32, -48.5],
        [a * 23.5, -57],
        [a * 12, -57],
      ])
      for (let j = 0; j < 4; j++) {
        const d = 10 + j * 0.78
        path(color, 0.27, [
          [a * 25, -d],
          [a * 26, -d - (s === 1 ? 0 : 0.48)],
          [a * 27, -d],
        ])
      }
      for (let j = 0; j < 13; j++) {
        const d = 2.3 + 3.45 * j
        path('#f8ebd99b', 0.12, [
          [a * 30.4, -d],
          [a * 31, -d],
        ])
      }
      p.save()
      p.translate(a * 33.9, -22)
      p.rotate((-a * Math.PI) / 2)
      p.textAlign = 'center'
      p.fillStyle = '#dbf0e2d9'
      p.font = 'italic 900 2.45px sans-serif'
      p.fillText('S A T A M A', 0, 0.72)
      p.restore()
    }
    p.restore()
  }
  const ivory = '#faf4db'
  path(ivory, 0.23, [
    [-36, 0],
    [-10, 0],
  ])
  path(ivory, 0.23, [
    [10, 0],
    [36, 0],
  ])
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

// The ball can roll straight through the opening. Taper the lower bank next
// to the posts while preserving the original transparent shell for wall rides.
function endSurfaces() {
  const floors: THREE.BufferGeometry[] = []
  for (const end of [-1, 1]) {
    const inset = new THREE.PlaneGeometry(24, 15.52)
    inset.rotateX(-Math.PI / 2).translate(0, -0.002, 64.24 * end)
    floors.push(inset)
    const n = 28,
      steps = 20
    for (const side of [-1, 1]) {
      const strip = new THREE.PlaneGeometry(1, 1, n, steps + 2)
      const pos = strip.getAttribute('position')
      for (let j = 0; j <= n; j++) {
        const x = 12 + (10.06 * j) / n
        const r = 7.5 * THREE.MathUtils.smoothstep(x, 12, 22)
        for (let k = 0; k <= steps + 2; k++) {
          const a = (Math.PI * 0.5 * (k - 1)) / steps
          const y = k === 0 ? 0 : k > steps + 1 ? 7.5 : r * (1 - Math.cos(a))
          const z = k === 0 ? 56.48 : k > steps + 1 ? 64 : 64 - r * (1 - Math.sin(a))
          pos.setXYZ(k * (n + 1) + j, side * x, y - 0.002, z * end)
        }
      }
      floors.push(strip)
    }
  }
  return mergeGeometries(floors)
}

function addCourt(scene: THREE.Scene, index: number, sky: THREE.Texture) {
  const shell = new RoundedBoxGeometry(80, 28, 128, 10, 7.5)
  shell.translate(0, 14, 0)
  const uniforms = {
    grain: { value: grainMap() },
    paint: { value: courtPaint(index) },
    sky: { value: sky },
  }
  const floor = new THREE.ShaderMaterial({
    uniforms,
    defines: { VENUE: index },
    side: THREE.BackSide,
    vertexShader: worldVertex,
    fragmentShader: `
      uniform sampler2D paint,grain,sky;
      varying vec3 p;
      void main(){
        if(p.y>1.65) discard;
        #ifndef INSET
          if(abs(p.z)>56.5 && abs(p.x)<22.) discard;
        #endif
        vec2 uv=vec2(.5+p.x/80.,.5-p.z/144.);
        vec3 color=texture2D(paint,uv).rgb;
        float g=texture2D(grain,p.xz/4.).r-.5;
        float g2=texture2D(grain,p.xz/20.).r-.5;
        color*=1.+g*.35+g2*.13;
        vec3 dir=normalize(p-cameraPosition);
        #if VENUE == 1 || VENUE == 3
          // The underside of the panorama doubles as the glossy playing surface.
          vec2 uvSky=vec2(-atan(dir.x,dir.z)/6.2831853,.5+asin(clamp(-dir.y,0.,1.))/3.141593);
          uvSky.y+=g*.012+g2*.019;
          vec3 reflection=texture2D(sky,uvSky).rgb;
          float fresnel=pow(1.-abs(dir.y),3.);
          color+=reflection*(.08+.22*fresnel)*(1.+g*.55);
        #elif VENUE == 2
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
  scene.add(new THREE.Mesh(shell, floor))
  const inset = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    defines: { INSET: 1, VENUE: index },
    vertexShader: worldVertex,
    fragmentShader: floor.fragmentShader,
  })
  scene.add(new THREE.Mesh(endSurfaces(), inset))
  const glass = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 p;
      float grid(float u,float weight){
        float w=max(fwidth(u),.0001);
        return (1.-smoothstep(weight,weight+w,abs(fract(u+.5)-.5))) * min(.75,weight/w);
      }
      void main(){
        if(p.y<1.65) discard;
        bool top=p.y>20.5;
        vec2 uv=vec2(abs(p.x)-32.5,abs(p.z)-56.5);
        float circ= length(max(vec2(0.),uv));
        // Continue the grid over the rounded shoulders of the enclosure.
        float angle=atan(max(.001,uv.x),max(.001,uv.y));
        float a= min(abs(p.x),32.5)+angle*7.5+max(0.,56.5-abs(p.z));
        float h=p.y;
        if(p.y<7.5)h=7.5-7.5*acos(min(1.,circ/7.5));
        if(top)h=20.5+7.5*acos(min(1.,circ/7.5));
        vec2 net=p.y>27.999 ? p.xz : vec2(a,h);
        float threads=max(grid(net.x*.667,.004),grid(net.y*.667,.004));
        float seams=grid(a/6.,.0018);
        vec3 team=p.z<0.?vec3(1.,.165,.09):vec3(.13,1.,.69);
        float edge=max(grid((h-7.5)/80.,.0009),grid((h-20.5)/80.,.0006));
        vec3 col=mix(vec3(.16,.33,.41),vec3(.64,.83,.94),min(1.,threads*2.));
        col=mix(col,team,min(1.,edge*2.));
        float skirt=1.-smoothstep(1.65,7.5,p.y);
        float alpha=.026+skirt*.18+threads*.37+seams*skirt*.46+edge*.46;
        // A faint pane shows that cars can drive over the mouth of the net.
        if(abs(p.z)>56.5 && p.y<8.)alpha*=mix(.12,1.,smoothstep(11.,16.,abs(p.x)));
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`,
  })
  const panel = new THREE.Mesh(shell, glass)
  panel.renderOrder = 1
  scene.add(panel)
}

function goal(scene: THREE.Scene, end: number) {
  const home = end > 0
  const dye = home ? mint : coral
  const white = home ? '#d0fff2' : '#ffddab'
  const frame: THREE.BufferGeometry[] = []
  const light: THREE.BufferGeometry[] = []
  const inner: THREE.BufferGeometry[] = []
  const pieces: THREE.BufferGeometry[] = []
  function bar(w: number, h: number, l: number, x: number, y: number, z: number) {
    return new THREE.BoxGeometry(w, h, l).translate(x, y, z * end)
  }
  for (const s of [-1, 1]) {
    frame.push(bar(0.72, 8.75, 0.65, 12.36 * s, 4.375, 64.22))
    frame.push(bar(0.24, 8, 0.24, 12.1 * s, 4, 72))
    frame.push(bar(0.23, 0.23, 8, 12.1 * s, 8.1, 68))
    light.push(bar(0.42, 8.36, 0.33, 12.17 * s, 4.18, 63.84))
    inner.push(bar(0.14, 8.22, 0.13, 12.11 * s, 4.11, 63.63))
    pieces.push(new THREE.PlaneGeometry(8, 8).rotateY(Math.PI / 2).translate(12 * s, 4, 68 * end))
  }
  frame.push(bar(24.1, 0.72, 0.65, 0, 8.36, 64.22))
  frame.push(bar(24, 0.23, 0.23, 0, 8.1, 72))
  light.push(bar(24, 0.42, 0.33, 0, 8.17, 63.84))
  inner.push(bar(24.1, 0.14, 0.13, 0, 8.11, 63.63))
  pieces.push(new THREE.PlaneGeometry(24, 8).translate(0, 4, 72 * end))
  pieces.push(new THREE.PlaneGeometry(24, 8).rotateX(-Math.PI / 2).translate(0, 8, 68 * end))
  scene.add(
    new THREE.Mesh(mergeGeometries(frame), new THREE.MeshBasicMaterial({ color: '#162335' })),
    new THREE.Mesh(mergeGeometries(light), new THREE.MeshBasicMaterial({ color: dye })),
    new THREE.Mesh(mergeGeometries(inner), new THREE.MeshBasicMaterial({ color: white })),
  )
  const net = surface(256, 256)
  net.fillStyle = home ? 'rgba(13,47,51,.74)' : 'rgba(55,23,36,.77)'
  net.fillRect(0, 0, 256, 256)
  net.strokeStyle = dye
  net.lineWidth = 3.1
  for (let i = 0; i <= 256; i += 64) {
    net.beginPath()
    net.moveTo(i, 0)
    net.lineTo(i, 256)
    net.moveTo(0, i)
    net.lineTo(256, i)
    net.stroke()
    for (let j = 0; j <= 256; j += 64) {
      net.fillStyle = white
      net.fillRect(i - 2, j - 2, 4, 4)
    }
  }
  const cords = texture(net)
  cords.wrapS = cords.wrapT = THREE.RepeatWrapping
  for (const g of pieces) {
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * (g === pieces[0] || g === pieces[1] ? 3 : 9), uv.getY(i) * 3)
  }
  const netting = new THREE.Mesh(
    mergeGeometries(pieces),
    new THREE.MeshBasicMaterial({
      map: cords,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }),
  )
  netting.renderOrder = 1
  scene.add(netting)
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 12).translate(0, 6, end * 63.53),
    new THREE.ShaderMaterial({
      vertexShader: worldVertex,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      forceSinglePass: true,
      uniforms: { tint: { value: new THREE.Color(home ? '#39d8b3' : '#ff411e') } },
      fragmentShader: `
        varying vec3 p;
        uniform vec3 tint;
        void main(){
          float d=abs(max(abs(p.x)-12.12,p.y-8.12));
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
    new V(44, -5, 0),
    new V(42, 8, 0),
    new V(41, 18, 0),
    new V(39.8, 24, 0),
    new V(36, 28.8, 0),
    new V(30, 30.5, 0),
    new V(17, 32, 0),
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
  for (let i = -5; i <= 5; i++)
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

export function buildArena(scene: THREE.Scene, index = 0): void {
  if (!ARENAS[index]) index = 0
  const sun = new THREE.DirectionalLight(
    ['#ffdfba', '#b9efff', '#fff1d2', '#ffe7a4'][index],
    [1.72, 1.22, 2.1, 1.4][index],
  )
  sun.position.set(-38, index === 2 ? 95 : 32, -82)
  const fill = new THREE.DirectionalLight(['#c6e4ff', '#ccabff', '#bddcff', '#a3e6ee'][index], 0.7)
  fill.position.set(45, 28, 21)
  scene.add(
    sun,
    fill,
    new THREE.HemisphereLight(
      ['#ffe9db', '#acbfff', '#c8e7ff', '#c4f6ed'][index],
      ['#718caa', '#467fb1', '#a18e78', '#578e78'][index],
      1.12,
    ),
  )
  const sky = index ? texture(backdrop(index)) : sunset()
  sky.wrapS = THREE.RepeatWrapping
  sky.repeat.x = -1
  addSky(scene, sky)
  addCourt(scene, index, sky)
  if (index) buildLandscape(scene, index)
  else beams(scene)
  goal(scene, -1)
  goal(scene, 1)
}
