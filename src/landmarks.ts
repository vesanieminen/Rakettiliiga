import { crowd } from './crowd'
import * as T from 'three'
import { Scenery, randomStream } from './scenery'
type Point = [number, number, number]
function place(
  name: string,
  subtitle: string,
  sun: string,
  power: number,
  fill: string,
  ambient: string,
  ground: string,
  direction: Point,
) {
  return { name, subtitle, sun, power, fill, ambient, ground, direction }
}
export const expansion = [
  place(
    'Katsomo',
    'Helsinki • Cup final',
    '#fff2c3',
    2,
    '#b4d2ff',
    '#d7ecff',
    '#719870',
    [-75, 100, -18],
  ),
  place(
    'Kajo',
    'City rooftops • Midnight',
    '#ff9be4',
    1.64,
    '#3fefff',
    '#aabfff',
    '#6e5194',
    [60, 54, -38],
  ),
  place(
    'Kiertorata',
    'Saturn station • Orbit',
    '#ffddaa',
    2.4,
    '#67acfc',
    '#9dbdfa',
    '#586089',
    [-76, 54, 10],
  ),
  place(
    'Syvänne',
    'Baltic research station • Deep sea',
    '#83fafd',
    2,
    '#6eb6fe',
    '#97ddff',
    '#406a94',
    [26, 89, -40],
  ),
  place(
    'Hietikko',
    'Sand dunes • Summer regatta',
    '#fff3d3',
    2.22,
    '#bbdefe',
    '#fffdea',
    '#bda78a',
    [-42, 92, -68],
  ),
  place(
    'Ruska',
    'Forest retreat • Autumn',
    '#ffd08b',
    2.1,
    '#c7ddff',
    '#ffe8cb',
    '#966a54',
    [78, 60, -43],
  ),
  place(
    'Valimo',
    'Steelworks • Night shift',
    '#ff9d49',
    2,
    '#6caffe',
    '#ffcfba',
    '#af482e',
    [-65, 64, -51],
  ),
  place(
    'Huippu',
    'Summit • Alpine morning',
    '#f8f6ea',
    2.04,
    '#c8dfff',
    '#deeaff',
    '#8bb7e2',
    [63, 85, 40],
  ),
]

const { sin, cos, PI } = Math
const tau = 2 * PI
const palettes = [
  ['#237246', '#509b4d', '#edffc7'],
  ['#170f32', '#342051', '#fb88fc'],
  ['#2d374e', '#53657e', '#9ad9ff'],
  ['#054563', '#139598', '#a3fff1'],
  ['#af7346', '#e8bf7b', '#fff7db'],
  ['#793636', '#b36a42', '#ffe594'],
  ['#252633', '#54343a', '#ffad36'],
  ['#7197c4', '#d4eaf6', '#286ca2'],
]
export function paintVenue(c: CanvasRenderingContext2D, id: number) {
  const r = randomStream(47156),
    [base, light, trim] = palettes[id]
  const g = c.createLinearGradient(-72, 0, 72, 0)
  g.addColorStop(0, base)
  g.addColorStop(0.5, light)
  g.addColorStop(1, base)
  c.fillStyle = g
  c.fillRect(-72, -108, 144, 216)
  function line(color: string, width: number, x: number, z: number, X: number, Z: number) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(X, Z)
    c.stroke()
  }
  function arc(color: string, width: number, x: number, z: number, rad: number, start = 0, end = tau) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(x, z, rad, start, end)
    c.stroke()
  }
  // Painted materials use metres, just like the mesh. The fine finish is
  // supplied by the renderer so that the paint remains legible at speed.
  switch (id) {
    case 0:
      for (let z = -96; z < 96; z += 24) {
        c.fillStyle = '#032c2e36'
        c.fillRect(-72, z, 144, 12)
      }
      for (let i = 0; i < 58000; i++) {
        const x = r() * 144 - 72,
          y = r() * 210 - 105
        c.fillStyle = i % 2 ? '#ffffa828' : '#12280236'
        c.fillRect(x, y, 0.06, 0.12 + r() * 0.33)
      }
      break
    case 1:
    case 2:
    case 6: {
      const city = id === 1,
        step = city ? 5 : id === 2 ? 12 : 8
      for (let i = -108; i <= 108; i += step) {
        for (const dir of [-1, 1])
          line(city ? '#81d6ff3d' : '#08111c7d', 0.1, i - 108 * dir, -108, i + 108 * dir, 108)
        if (city) continue
        for (let j = -72; j < 72; j += step) {
          c.strokeStyle = '#00071a55'
          c.lineWidth = 0.11
          c.strokeRect(j, i, step, step)
          c.fillStyle = r() < 0.5 ? '#efffff0c' : '#08192b14'
          c.fillRect(j, i, step, step)
          for (const side of [0.32, step - 0.32]) {
            c.fillStyle = '#24283577'
            c.fillRect(j + side, i + 0.23, 0.22, 0.22)
          }
        }
      }
      if (id === 2)
        for (let k = 0; k < 64; k++) {
          c.rotate(tau / 64)
          line(trim + 'c5', k % 4 ? 0.2 : 0.8, 0, 23, 0, k % 4 ? 24 : 25)
          if (k % 4 === 0) arc(trim + '65', 0.42, 0, 0, 40, 0, 0.33)
        }
      break
    }
    case 3:
      for (let i = 0; i < 2900; i++) {
        const x = r() * 144 - 72,
          z = r() * 210 - 105
        arc('#74ffef2e', r() * 0.24, x, z, 1 + r() * 6, 0, r() * PI)
      }
      break
    case 4:
      for (let i = 0; i < 1700; i++) {
        const x = r() * 144 - 72,
          z = r() * 210 - 105
        line(i % 3 ? '#7131101c' : '#fff6af30', r() * 0.25, x, z, x + 3 * r() + 1, z - r() * 0.74)
      }
      break
    case 5:
      for (let i = 0; i < 72; i++) {
        const x = i * 2 - 72
        for (let z = -129 + r() * 19; z < 108; z += 21) {
          c.fillStyle = r() < 0.5 ? '#ef9f6326' : '#45192330'
          c.fillRect(x, z, 2, 21)
          c.strokeStyle = '#4e19296b'
          c.lineWidth = 0.09
          c.strokeRect(x, z, 2, 21)
          for (let j = 0; j < 20; j++) {
            const pos = x + r() * 2
            line('#4916231f', 0.09, pos, z + r() * 13, pos, z + 14 + r() * 7)
          }
        }
      }
      for (let i = 0; i < 1400; i++) {
        const x = (r() < 0.5 ? 1 : -1) * 65 * r() ** 0.33,
          y = r() * 190 - 95
        c.fillStyle = i % 3 ? '#ff8b21ae' : '#ffce658c'
        c.beginPath()
        c.ellipse(x, y, r() * 0.51, 0.17, r() * PI, 0, tau)
        c.fill()
      }
      break
    case 7:
      for (let i = 0; i < 2700; i++) {
        const x = r() * 150 - 75,
          y = r() * 220 - 110
        arc(i % 2 ? '#ffffff51' : '#427b9d21', 0.06 + r() * 0.1, x, y, 1 + r() * 12, r() * 3, 3 + r() * 3)
      }
  }
  line(trim + 'db', 0.25, -70, 0, 70, 0)
  arc(trim, 0.27, 0, 0, 20)
  arc(trim + '85', 0.14, 0, 0, 19)
  c.fillStyle = base + 'e6'
  c.beginPath()
  c.arc(0, 0, 5.2, 0, tau)
  c.fill()
  arc('#ffffffeb', 0.21, 0, 0, 5.2)
  // Radial motifs mark kick-off. Each is readable from either team's end.
  c.save()
  const count = [5, 4, 3, 7, 16, 8, 6, 6][id]
  for (let j = 0; j < count; j++) {
    c.rotate(tau / count)
    if (id === 7) {
      line('#ffffff', 0.23, 0, 0, 0, 4)
      for (const side of [-1, 1]) line('#ffffff', 0.23, 0, 3, side, 2)
    } else if (id === 2 || id === 3) arc(trim, 0.27, 0, 1.3, 1.92, -0.42, PI + 0.42)
    else {
      const a = id === 4 ? 2 : id === 5 ? 0.4 : 1.55
      line(trim, 0.43, 0, a, 1, 3.8)
      line(trim, 0.39, 1, 3.8, 1.6, a)
    }
  }
  c.restore()
  for (const sign of [-1, 1]) {
    const stage = sign < 0 ? '#ff7350' : '#5cfbd0'
    c.save()
    c.scale(1, sign)
    c.fillStyle = stage + '2e'
    c.fillRect(-72, 88, 144, 20)
    arc(stage, 0.36, 0, 96, 39, PI, tau)
    arc('#ffffff88', 0.17, 0, 96, 38.5, PI, tau)
    c.strokeStyle = id === 0 ? '#f4ffdf' : stage
    c.lineWidth = 0.28
    c.strokeRect(-29, 72, 58, 24)
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      c.fillStyle = stage + '48'
      c.fillRect(61, 0, 11, 96)
      line(trim, 0.23, 61, 0, 61, 78)
      line(stage, 0.49, 62, 0, 62, 78)
      line(trim, 0.24, 61, 78, 50, 89)
      line(trim, 0.24, 50, 89, 16, 89)
      for (let k = 0; k < 11; k++) {
        const y = k * 6 + 5
        line(trim + 'c4', id === 6 ? 1.99 : 0.52, 63, y, 66, y + 2)
        if (id === 1 || id === 6) line(stage, 0.13, 52, y, 54, y + 2)
      }
      c.restore()
    }
    c.restore()
  }
}

function tower(
  m: Scenery,
  x: number,
  z: number,
  y: number,
  h: number,
  bottom: number,
  top: number,
  col: number,
  n = 16,
) {
  const a = (i: number, rad: number, height: number): Point => [
    x + rad * sin((tau * i) / n),
    height,
    z + rad * cos((tau * i) / n),
  ]
  for (let i = 0; i < n; i++) {
    m.face(
      col,
      a(i, bottom, y),
      a(i + 1, bottom, y),
      a(i + 1, top, y + h),
      a(i, top, y + h),
      0.78 + 0.34 * cos((tau * i) / n + 1),
    )
    if (top) m.face(col, [x, y + h, z], a(i, top, y + h), a(i + 1, top, y + h))
  }
}

// Distribute spectators and lights in raked tiers on a superellipse.
function stadium(m: Scenery, high: boolean) {
  const seats: number[] = [],
    shirts: number[] = []
  const r = m.random,
    div = 88
  const point = (k: number, rise: number, depth: number): Point => {
    const a = (k * tau) / div,
      s = sin(a),
      c = cos(a),
      len = (s ** 6 + c ** 6) ** (-1 / 6)
    return [s * (83 + depth) * len, rise, (112 + depth) * c * len]
  }
  for (let k = 0; k < div; k++) {
    const color = k % 4 === 0 ? 0xf9ebe0 : k < div / 4 || k > div * 0.75 ? 0x30dcc7 : 0xff6935
    for (const y of [0, 12, 24]) {
      m.face(
        0x243b59,
        point(k, y - 2, y),
        point(k + 1, y - 2, y),
        point(k + 1, y + 10, y + 13),
        point(k, y + 10, y + 13),
      )
      m.beam(point(k, y, y), point(k + 1, y, y), 0.7, 0x26314f, 3.7)
      m.beam(point(k, y + 1.6, y - 0.5), point(k + 1, y + 1.6, y - 0.5), 0.44, color)
      if (k % 6 === 0) continue
      const rows = high ? 6 : 4
      for (let row = 0; row < rows; row++) {
        const rise = (row * 9) / rows
        const columns = Math.round((high ? 6 : 4) + (y + rise) / 12)
        for (let col = 0; col < columns; col++) {
          const t = k + ((col + 0.35 + r() * 0.3) * 0.93) / columns
          seats.push(...point(t, y + 1.1 + rise, y + rise * 1.1), r() * 100)
          const kit = [color, 0xffeee0, 0x34446f, 0x517bd5, 0xffcf61, color][Math.floor(r() * 6)]
          shirts.push(...new T.Color(kit).multiplyScalar(0.6 + r() * 0.7).toArray())
        }
      }
    }
    const roof = (k: number) => 42 + 4 * cos((k * tau) / 11)
    const p = (i: number) => point(i, roof(i), -6)
    m.face(k % 2 ? 0xe2e6ee : 0xe9eff5, p(k), p(k + 1), point(k + 1, 35, 38), point(k, 35, 38))
    m.beam(point(k, 35, 38), p(k), 0.5, 0x38547b)
    m.beam(p(k), p(k + 1), 0.84, 0x2b4463)
    m.beam(point(k, roof(k) - 1, -6), point(k + 1, roof(k + 1) - 1, -6), 0.61, 0xffffff)
    if (k % 11 === 5) {
      m.beam(point(k, 32, 14), point(k, 65, 0), 1.2, 0x325481)
      m.beam(point(k - 1.42, 61, 0), point(k + 1.42, 61, 0), 1.5, 0x162849, 9)
      for (let i = -6; i <= 6; i++)
        for (let j = -1; j < 2; j++) {
          const p = point(k + i * 0.195, 61 + j * 2.7, -1.7)
          m.box(...p, 1.56, 2, 1.41, 0xffffff)
          if (j === 0 && i % 2 === 0) m.light(...p)
        }
    }
  }
  return { seats, shirts }
}

function city(m: Scenery) {
  const r = m.random
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const x = (i - 6.5) * 22,
        z = s * (145 + 42 * r()),
        h = 9 + 57 * r() ** 3
      const color = r() < 0.5 ? 0x2be9ff : 0xff4196
      m.box(x, h / 2 - 9, z, 19, h + 18, 18, 0x181632)
      m.box(x, h + 1, z, 14, 2, 14, 0x342456)
      for (let j = 1; j < h; j += 3) m.box(x, j, z - 9 * s, 17, 0.47, 0.2, r() < 0.5 ? color : 0x56408a)
      m.box(x - 8, h / 2, z - 9.2 * s, 0.5, h, 0.45, color)
      m.box(x, h - 1, z - 9.3 * s, 19, 0.57, 0.45, color)
    }
    // Opposite banks of the elevated transit line, with a train in each.
    const x = s * 88,
      y = s === 1 ? 17 : 28
    for (let z = -132; z <= 132; z += 24) m.box(x, y / 2 - 6, z, 3, y + 12, 3, 0x231832)
    m.box(x, y, 0, 10, 3, 274, 0x2d2148)
    m.box(x - s * 5, y, 0, 0.5, 0.5, 274, 0xef5095)
    m.move('train', s)
    for (let i = -5; i <= 5; i++) {
      const z = i * 11 + 45 * s
      m.box(x, y + 3.4, z, 6, 4, 10.6, 0xcacfeb)
      m.box(x - 3 * s, y + 3.77, z, 0.2, 1.34, 9.7, 0x243565)
      m.box(x - 3 * s, y + 2.42, z, 0.3, 0.28, 10.45, 0x2bf7ff)
    }
    m.move()
  }
}

function orbit(m: Scenery) {
  for (const s of [-1, 1]) {
    // Photovoltaic wings on articulated outriggers.
    for (const z of [-115, -16, 88]) {
      const x = s * 105
      m.box(x, 9, z, 4, 49, 4, 0x747c9d)
      m.box(x, 28, z, 3, 4, 72, 0xbdcae3)
      m.move('panel', s, x, 30)
      for (let i = -4; i <= 4; i++) {
        const p = (u: number, v: number): Point => [x + s * v * 0.49, 30 + v, z + i * 8 + u]
        for (const k of [-1, 1]) {
          m.face(
            i % 2 ? 0x334894 : 0x2b3e80,
            p(-3.8, k * 2),
            p(3.8, k * 2),
            p(3.8, k * 14),
            p(-3.8, k * 14),
          )
          m.beam(p(-3.8, k * 14), p(3.8, k * 14), 0.28, 0xeecc8a)
          m.beam(p(3.8, k * 2), p(3.8, k * 14), 0.32, 0xc9c5a6)
          for (let j = 1; j < 8; j++)
            m.beam(p(-3.8, k * (2 + j * 1.4)), p(3.8, k * (2 + j * 1.4)), 0.082, 0x769ce2)
        }
      }
      m.move()
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * 20,
        z = s * 117
      m.box(x, 1, z, 19.5, 13, 9, 0x465577)
      m.box(x, 7, z, 16, 2, 10, 0xadb9d6)
      m.box(x, 4, z - 4.6 * s, 16, 1, 0.65, 0x66eeff)
    }
    const x = s * 66,
      z = s * 135
    tower(m, x, z, -7, 44, 8, 5, 0xdbe2ef)
    tower(m, x, z, 37, 6, 5, 14, 0x8e99b9)
    tower(m, x, z, 43, 5, 15, 14, 0xdce9ef)
    tower(m, x, z, 48, 1, 14, 14, 0x69edff)
    tower(m, x, z, 49, 4, 14, 5, 0x8899ba)
    tower(m, x, z, 53, 22, 1, 0.3, 0xefe9e5)
    m.light(x, 75, z)
  }
}

function seabed(m: Scenery, high: boolean) {
  const r = m.random
  for (let i = 0; i < (high ? 265 : 165); i++) {
    const a = i * 2.39,
      d = 1 + r() * 0.58,
      k = d / Math.max(Math.abs(sin(a)), Math.abs(cos(a)))
    const x = 88 * sin(a) * k,
      z = 118 * cos(a) * k,
      h = 6 + r() ** 3 * 26
    tower(m, x, z, -7, h, 6 + r() * 7, 2 + r() * 4, [0x072e51, 0x0d4667, 0x136b77][i % 3], 6)
    const tip = h - 7
    if (i % 3 === 0) {
      const color = [0xe75062, 0xff9269, 0xc877be][(i / 3) % 3]
      const branch = (start: Point, angle: number, scale: number) => {
        const end: Point = [
          start[0] + sin(angle) * scale,
          start[1] + cos(angle) * scale,
          start[2] + scale * (r() - 0.5),
        ]
        m.beam(start, end, scale * 0.18, color)
        if (scale > 0.84) for (const s of [-1, 1]) branch(end, angle + s * (0.1 + 0.63 * r()), scale * 0.62)
      }
      branch([x, tip, z], 0, 1.8 + r() * 2.2)
    } else {
      m.move('kelp', x, tip - 3)
      for (let j = 0; j < 7; j++) {
        const a = 3 + r() * 8
        m.face(
          j % 2 ? 0x208781 : 0x249b92,
          [x + j - 4, tip - 3, z + 1],
          [x + j - 1, tip - 3, z - 1],
          [x + j - 3 + 4 * sin(j), tip + a, z - 2],
        )
      }
      m.move()
    }
  }
  // Local fish geometry travels on concentric paths beyond the tunnel.
  for (let school = 0; school < 20; school++) {
    const angle = (school * tau) / 20
    const speed = (school % 2 ? 1 : -1) * (0.034 + r() * 0.042)
    const depth = 156 + r() * 86,
      level = 19 + r() * 81
    for (let i = 0; i < (high ? 40 : 19); i++) {
      const length = 1.1 + r() * 2.2,
        y = level + 12 * (r() - 0.5) + 3 * sin(i * 0.36)
      m.move('fish', angle + i * 0.009 + r() * 0.04, speed, depth + 15 * r())
      const color = school % 3 ? 0x074366 : 0x095574
      const nose: Point = [length, y, depth],
        tail: Point = [-length * 0.69, y, depth]
      m.face(color, nose, [0, y + 0.34 * length, depth], tail, [0, y - 0.3 * length, depth])
      m.face(
        color,
        tail,
        [-length * 1.27, y + 0.42 * length, depth],
        [-length * 1.27, y - 0.42 * length, depth],
      )
    }
  }
  for (let i = 0; i < (high ? 660 : 280); i++) {
    const x = sin(i * 2.39) * 138,
      z = cos(i * 2.39) * 152
    m.move('bubble', r(), 0.035 + r() * 0.04, i)
    m.face(0x9deffd, [x, 0, z], [x + 0.23, 0, z + 0.19], [x, 0.32, z])
  }
  m.move()
  // The transparent research tube has portal frames and a narrow light strip.
  for (const z of [-92, -46, 0, 46, 92]) {
    for (let i = 0; i < 24; i++) {
      // Square shoulders provide clearance even at the upper bank.
      const p = (j: number, offset: number): Point => {
        const a = (j * PI) / 24
        const reach = (sin(a) ** 4 + cos(a) ** 4) ** -0.25
        return [(85 + offset) * cos(a) * reach, -8 + (64 + offset) * sin(a) * reach, z]
      }
      m.beam(p(i, 0), p(i + 1, 0), 3, 0x0a3f5b, 2.1)
      m.beam(p(i, -1.2), p(i + 1, -1.2), 0.6, 0x5cffef, 0.45)
    }
  }
}

function coast(m: Scenery) {
  const r = m.random,
    colors = [0xf5533e, 0xffb629, 0x40b8b2, 0xffffff, 0x1e80c1]
  m.face(0x169fbf, [-375, -2, -375], [375, -2, -375], [375, -2, 375], [-375, -2, 375])
  for (let i = 0; i < 420; i++) {
    const x = r() * 520 - 260,
      z = r() * 520 - 260
    m.move('glint', x)
    m.face(0x8fe6ec, [x, -1.7, z], [x + r() * 15, -1.7, z], [x + 5, -1.7, z + 0.26])
  }
  m.move()
  for (const s of [-1, 1]) {
    const x = 57 * s,
      z = -s * 138
    // Painted light tower and lantern balcony.
    for (let j = 0; j < 5; j++)
      tower(m, x, z, j * 8 - 2, 8, 7 - j * 0.6, 6.4 - j * 0.6, j % 2 ? 0xe74937 : 0xfff4db)
    tower(m, x, z, 38, 1.9, 5.9, 6.2, 0x2a3952)
    m.move('beacon', x, z)
    tower(m, x, z, 39.9, 5, 3.8, 3.8, 0xfff7ad)
    m.move()
    tower(m, x, z, 44.9, 4, 5.2, 0.4, 0xd94736)
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4
      m.box(x + 3.8 * sin(a), 42, z + 3.8 * cos(a), 0.3, 6, 0.3, 0x2b4056)
    }
    m.light(x, 42, z + s * 4)
    m.box(137 * s, -1, 0, 126, 3, 242, 0xeabf8d)
    for (let i = 0; i < 15; i++) {
      const z = i * 15 - 106,
        x = s * (94 + r() * 9),
        y = 8 + 2 * r()
      m.box(x, 4, z, 10, 8, 12, colors[i % 5])
      m.box(x - s * 5, 3.7, z, 0.3, 6, 3.8, 0xffffff)
      m.face(0xffefd2, [x - s * 5, 8, z - 6], [x - s * 5, 8, z + 6], [x - s * 5, y + 2, z])
      for (const sign of [-1, 1])
        m.beam(
          [x - 6, 9 + (y - 8) / 2, z + sign * 3],
          [x + 6, 9 + (y - 8) / 2, z + sign * 3],
          6.9,
          0x32405c,
          0.8,
        )
      const u = 82 * s
      m.box(u, 3, z, 0.26, 6, 0.26, 0x734339)
      for (let j = 0; j < 12; j++) {
        const p = (l: number): Point => [u + 4 * sin((l * PI) / 6), 4.4, z + 4 * cos((l * PI) / 6)]
        m.face(j % 2 ? 0xffffff : colors[(i + 2) % 5], p(j), p(j + 1), [u, 6.4, z])
      }
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 20 + r() * 12,
        z = s * (145 + r() * 71),
        h = 10 + 24 * r()
      m.move('boat', x, 0, s)
      m.box(x, 0.12, z, 14, 2.6, 4, i % 2 ? 0xffffff : 0x234979)
      m.box(x, h / 2, z, 0.2, h, 0.2, 0x294962)
      m.face(i % 3 ? 0xfffcf2 : 0xff6848, [x + 0.4, 3, z], [x + h * 0.4, 3, z], [x + 0.4, h, z])
      m.face(i % 3 ? 0xffbd3d : 0xffffff, [x - 0.6, 4, z], [x - h * 0.28, 4, z], [x - 0.6, h * 0.82, z])
    }
    m.move()
  }
}

function forest(m: Scenery, high: boolean) {
  const r = m.random
  for (let i = 0; i < (high ? 395 : 245); i++) {
    const a = r() * tau,
      k = (1 + r() * 0.76) / Math.max(Math.abs(sin(a)), Math.abs(cos(a)))
    const x = 95 * k * sin(a),
      z = 147 * k * cos(a),
      h = 6 + r() ** 2 * 43
    const color = [0xb32e20, 0xffae26, 0xe36519, 0x733125, 0x383836, 0xe83e1d, 0xc88222][i % 7]
    m.box(x, h * 0.36 - 3, z, 1.1, h * 0.74 + 6, 1.1, 0x462133)
    m.move('tree', x, h * 0.18, z)
    for (let j = 0; j < 3; j++)
      tower(m, x, z, h * (0.18 + 0.23 * j), h * 0.39, h * (0.24 - 0.049 * j), 0.18, color, 6)
    m.move()
  }
  for (let i = 0; i < (high ? 900 : 400); i++) {
    const x = sin(i * 2.39) * 124,
      z = cos(i * 2.39) * 177
    m.move('leaf', r(), 0.055 + r() * 0.05, i)
    m.face(i % 2 ? 0xff9928 : 0xe94315, [x, 41, z], [x + 0.65, 41.25, z + 0.4], [x, 41.6, z + 0.21])
  }
  m.move()
  for (const s of [-1, 1]) {
    const z = s * 122
    // Covered timber bridge between the two wooded banks.
    const path = (x: number, offset: number): Point => [x, 14 * Math.cos(x * 0.023) + offset, z]
    for (let x = -90; x < 90; x += 6) {
      m.beam(path(x, 0), path(x + 6, 0), 8, 0x6b2830, 2.75)
      m.beam(path(x, 2), path(x + 6, 2), 8.3, 0xffc369, 0.24)
      m.beam(path(x, 6), path(x + 6, 6), 10, 0x4b2230, 1.3)
      m.beam(path(x, 1), path(x, 6), 0.61, 0xae3020)
      if (x % 18 === 0) {
        m.beam([x, -7, z], path(x, 0), 2, 0x65262a)
        const p = path(x, 4)
        m.box(x, p[1], z - 3 * s, 1.6, 2.3, 1.6, 0xff9f29)
        m.light(x, p[1], z - 4 * s)
      }
    }
  }
}

function steel(m: Scenery) {
  const r = m.random
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 24,
        z = s * (124 + 16 * r()),
        h = 21 + r() * 33
      tower(m, x, z, -2, 20, 11, 11, 0x412835)
      tower(m, x, z, 18, 4, 11, 4, 0x5c3241)
      tower(m, x, z, 22, h, 4, 3, 0x482832)
      for (const dy of [5, 10, 15, h + 17, h + 21]) {
        const radius = dy > 15 ? 3.7 : 11.2
        tower(m, x, z, dy, 1, radius, radius, dy > 15 ? 0xf66b29 : 0x754350)
      }
      m.box(x, 8.5, z - s * 10.8, 7, 17, 1, 0xfe500e)
      m.box(x, 8.5, z - s * 11.4, 4, 17, 0.4, 0xffcf3c)
      m.light(x, 14, z - 12 * s)
      m.light(x, h + 22, z - 3 * s)
      for (let j = 0; j < 72; j++) {
        const a = r() * 5 - 2.5
        m.move('ember', r(), 0, 0.47 + r() * 0.65)
        m.face(
          j % 3 ? 0xff9128 : 0xff4021,
          [x + a, 22 + h, z],
          [x + a + 0.38, 22 + h, z],
          [x + a, 22.6 + h + r() * 1.1, z],
        )
      }
      m.move()
    }
    const x = 89 * s
    for (const z of [-72, 0, 72]) {
      for (const dz of [-5, 5]) m.box(x, 9, z + dz, 2, 43, 2, 0x342332)
      for (let j = -1; j < 5; j++) {
        m.beam([x, 6 * j, z - 5], [x, 6 * j + 6, z + 5], 0.75, 0x95513e)
        m.beam([x, 6 * j, z + 5], [x, 6 * j + 6, z - 5], 0.75, 0x95513e)
      }
    }
    for (const y of [6, 21, 30]) {
      m.box(x, y, 0, 6, 3, 245, 0x4a2d32)
      m.box(x - 3 * s, y, 0, 0.4, 0.7, 245, 0xff6b23)
    }
  }
}

function summit(m: Scenery) {
  for (const s of [-1, 1]) {
    const z = 127 * s
    for (const x of [-77, 77]) {
      m.box(x, 19, z, 2, 65, 2, 0x40516a)
      m.box(x, 48, z, 4, 2, 17, 0x394961)
      for (const side of [-1, 1]) m.beam([x, 25, z], [x + side * 7, -7, z], 1, 0x435476)
    }
    for (const k of [-1, 1]) {
      const line = (x: number): Point => [x, 25 + 23 * (x / 77) ** 2, z + k * 7]
      for (let x = -80; x < 80; x += 5) m.beam(line(x), line(x + 5), 0.21, 0x263344)
      for (const offset of [-1, 1]) {
        const phase = (k === 1 ? 0 : PI) + s * 0.32
        const x = 35 * offset + 34 * sin(phase)
        const [, y, z] = line(x)
        m.move('gondola', x, y, phase)
        m.box(x, y - 2, z, 0.47, 5, 0.47, 0x2d455b)
        m.box(x, y - 7, z, 9, 7, 6, 0xd4353c)
        m.box(x, y - 6.5, z, 9.3, 3.5, 6.35, 0x192f4a)
        m.box(x, y - 3.5, z, 9.4, 0.74, 6.5, 0xf9fcff)
        for (const dx of [-3.6, 0, 3.6]) m.box(x + dx, y - 6, z, 0.26, 4, 6.5, 0xe63839)
      }
      m.move()
    }
    for (const z of [-62, 56]) {
      const x = 118 * s
      tower(m, x, z, -4, 25, 22, 18, 0xc2d5ee)
      tower(m, x, z, 21, 4, 20, 20, 0x2b4d73)
      for (let j = 0; j < 7; j++)
        tower(
          m,
          x,
          z,
          25 + 18 * sin((j * PI) / 14),
          18 * (sin(((j + 1) * PI) / 14) - sin((j * PI) / 14)),
          18 * cos((j * PI) / 14),
          18 * cos(((j + 1) * PI) / 14),
          0xffffff,
          20,
        )
      m.box(x - 16 * s, 31, z, 4, 15, 4, 0x325072)
    }
  }
}

export function landmarks(scene: T.Scene, id: number, high: boolean, clock = { value: 0 }) {
  const m = new Scenery(clock)
  if (id === 0) {
    const { seats, shirts } = stadium(m, high)
    m.add(scene)
    return crowd(scene, seats, shirts)
  }
  const draw = [city, orbit, seabed, coast, forest, steel, summit][id - 1]
  draw(m, high)
  m.add(scene)
}
