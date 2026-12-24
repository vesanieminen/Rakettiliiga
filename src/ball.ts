import * as T from 'three'
import { ballRadius as radius } from './goal'

const V = T.Vector3
const tau = 2 * Math.PI
const tile = 512

const origin = new V()

// Truncate an icosahedron at its edge thirds. Both sides of every seam
// come from the same two endpoints, even at the poles of the ball.
function panels() {
  const ico = new T.IcosahedronGeometry(1, 0)
  const pos = ico.getAttribute('position')
  const corners: T.Vector3[] = []
  const panels: T.Vector3[][] = []
  const caps = new Map<T.Vector3, Set<T.Vector3>>()
  for (let i = 0; i < pos.count; i++) {
    const p = new V().fromBufferAttribute(pos, i)
    const v = corners.find((q) => q.equals(p)) ?? p
    corners.push(v)
    if (!caps.has(v)) caps.set(v, new Set())
  }
  ico.dispose()
  const third = (a: T.Vector3, b: T.Vector3) => a.clone().multiplyScalar(2).add(b).normalize()
  for (let i = 0; i < corners.length; i += 3) {
    const hex: T.Vector3[] = []
    for (let j = 0; j < 3; j++) {
      const a = corners[i + j],
        b = corners[i + ((j + 1) % 3)]
      caps.get(a)!.add(b)
      hex.push(third(a, b), third(b, a))
    }
    panels.push(hex)
  }
  for (const [axis, neighbours] of caps) {
    const u = [...neighbours][0].clone().projectOnPlane(axis).normalize()
    const v = axis.clone().cross(u)
    const angle = (a: T.Vector3) => Math.atan2(a.dot(v), a.dot(u))
    panels.push([...neighbours].sort((a, b) => angle(a) - angle(b)).map((b) => third(axis, b)))
  }
  return panels
}

export function panelGeometry(high: boolean) {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const rings = high
    ? [0, 0.16, 0.3, 0.45, 0.6, 0.73, 0.85, 0.91, 0.94, 0.96, 0.976, 0.986, 1]
    : [0, 0.25, 0.5, 0.75, 0.93, 0.97, 1]
  const steps = high ? 8 : 3
  for (const face of panels()) {
    const n = face.length
    const centre = face.reduce((v, p) => v.add(p), origin.clone()).normalize()
    const offset = vertices.length / 3,
      count = n * steps
    for (const [row, r] of rings.entries()) {
      // Recess the edge into the carcass. Normalised chords keep the
      // complete surface inside the collision sphere.
      const rise = T.MathUtils.smoothstep(r, 0.93, 1)
      for (let j = 0; j < count; j++) {
        const s = Math.floor(j / steps),
          t = (j % steps) / steps
        const a = (tau * s) / n,
          b = (tau * (s + 1)) / n
        const edge = face[s]
          .clone()
          .lerp(face[(s + 1) % n], t)
          .normalize()
        const point = centre
          .clone()
          .lerp(edge, r)
          .normalize()
          .multiplyScalar(radius - 0.023 * rise)
        vertices.push(point.x, point.y, point.z)
        const x = T.MathUtils.lerp(Math.sin(a), Math.sin(b), t)
        const y = T.MathUtils.lerp(Math.cos(a), Math.cos(b), t)
        uv.push(0.5 + 0.467 * r * x, (n === 5 ? 0.25 : 0.75) - 0.2335 * r * y)
        if (!row) continue
        const c = offset + row * count + j,
          d = offset + row * count + ((j + 1) % count)
        indices.push(c - count, c, d)
        if (row > 1) indices.push(c - count, d, d - count)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const normals = geo.getAttribute('normal')
  const points = geo.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    const p = new V().fromBufferAttribute(points, i)
    if (p.length() > radius - 0.0001) {
      p.normalize()
      normals.setXYZ(i, p.x, p.y, p.z)
    }
  }
  return geo
}

function atlas(high: boolean) {
  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = tile
    c.height = 2 * tile
    return c.getContext('2d')!
  }
  const paint = canvas()
  const maps = high ? [paint, canvas(), canvas(), canvas()] : [paint]
  const [, height, surface, light] = maps
  const ink = (v: number) => 'rgb(' + [v, v, v].join(',') + ')'
  for (const n of [6, 5]) {
    const cap = n === 5
    for (const c of maps) {
      c.setTransform(1, 0, 0, 1, 256, cap ? 768 : 256)
      c.fillStyle = c === paint ? '#131a27' : 'black'
      c.fillRect(-256, -256, 512, 512)
    }
    const layer = (
      r: number,
      color: string,
      h: number,
      rough: number,
      metal: number,
      round = false,
      glow = false,
    ) => {
      for (const [i, c] of maps.entries()) {
        c.fillStyle = [color, ink(h), 'rgb(255,' + rough + ',' + metal + ')', glow ? color : '#000'][i]
        c.beginPath()
        if (round) c.arc(0, 0, r, 0, tau)
        else for (let j = 0; j < n; j++) c.lineTo(r * Math.sin((j * tau) / n), -r * Math.cos((j * tau) / n))
        c.closePath()
        c.fill()
      }
    }
    layer(237, '#212738', 46, 176, 77)
    layer(233, '#626676', 74, 119, 160)
    layer(229, '#171c31', 92, 154, 92)
    layer(226, cap ? '#495379' : '#aea993', 118, 128, 64)
    layer(223, cap ? '#222847' : '#f1ecda', 142, 136, 18)
    layer(210, cap ? '#394263' : '#fffff3', 150, 144, 12)
    layer(208, cap ? '#212a45' : '#f6f2e6', 148, 152, 12)
    // Moulded leather dimples and fine diagonal carbon weave.
    for (let i = -22; i < 22; i++)
      for (let j = -22; j < 22; j++) {
        const x = i * 10 + 5 * (j & 1),
          y = j * 10
        if (Math.hypot(x, y) > (cap ? 164 : 176)) continue
        paint.fillStyle = cap ? '#ffffff10' : '#64574430'
        paint.fillRect(x, y, 4, 2)
        paint.fillStyle = cap ? '#02092155' : '#ffffffb0'
        paint.fillRect(x + 1, y + 2, 4, 1.8)
        if (high) {
          height.fillStyle = ink(133)
          height.fillRect(x, y, 4, 3)
        }
      }
    if (cap) {
      layer(149, '#11192e', 91, 80, 87, true)
      layer(141, '#bbcbda', 147, 79, 210, true)
      layer(134, '#455776', 152, 88, 215, true)
      layer(123, '#121d32', 98, 64, 134, true)
      layer(111, '#91ffdc', 122, 81, 75, true, true)
      layer(99, '#0e2035', 107, 48, 150, true)
      layer(90, '#243656', 138, 68, 130, true)
      layer(86, '#0b192e', 140, 73, 127, true)
      for (let i = 0; i < 5; i++) {
        paint.rotate(tau / 5)
        paint.fillStyle = '#7489a1'
        paint.fillRect(-6, -181, 12, 15)
        paint.fillStyle = '#141e31'
        paint.fillRect(-3, -178, 6, 9)
        for (let j = -3; j <= 3; j++) paint.fillRect(j * 12, -134 + Math.abs(j) * 1.8, 4, 7)
      }
      for (const c of high ? [paint, light] : [paint]) {
        c.save()
        c.transform(1, 0, -0.4, 1, 0, 0)
        c.fillStyle = '#c2ff59'
        for (let i = -1; i <= 1; i++) c.fillRect(i * 30 - 9, -33, 18, 66)
        c.restore()
      }
    } else {
      for (let i = 0; i < 6; i++) {
        paint.rotate(tau / 6)
        paint.fillStyle = i % 2 ? '#31445f' : '#a2b3b0'
        paint.beginPath()
        paint.moveTo(0, -222)
        paint.lineTo(-38, -199)
        paint.lineTo(0, -206)
        paint.lineTo(38, -199)
        paint.fill()
        paint.rotate(Math.PI / 6)
        paint.fillStyle = '#898777'
        for (let j = -6; j <= 6; j++) paint.fillRect(j * 13 - 3, -191, 7, 2)
        paint.rotate(-Math.PI / 6)
      }
      paint.fillStyle = '#45556a'
      paint.font = 'bold 14px sans-serif'
      paint.textAlign = 'center'
      paint.fillText('R A K E T T I   /   01', 0, 141)
    }
  }
  const tex = (c: CanvasRenderingContext2D, srgb = false) => {
    const map = new T.CanvasTexture(c.canvas)
    if (srgb) map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const map = tex(paint, true)
  if (!high) return new T.MeshStandardMaterial({ map, roughness: 0.48, metalness: 0.1 })
  const orm = tex(surface)
  return new T.MeshPhysicalMaterial({
    map,
    metalness: 1,
    roughness: 1,
    roughnessMap: orm,
    metalnessMap: orm,
    clearcoat: 0.32,
    clearcoatRoughness: 0.29,
    bumpMap: tex(height),
    bumpScale: 0.0018,
    emissiveMap: tex(light, true),
    emissive: 0xffffff,
    emissiveIntensity: 1.55,
  })
}

export function matchBall(high = false) {
  const ball = new T.Mesh(panelGeometry(high), atlas(high))
  ball.castShadow = high
  return ball
}
