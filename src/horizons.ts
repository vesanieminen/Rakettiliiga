import { randomStream } from './scenery'

// Equirectangular backgrounds. Only distant scenery goes here so that
// foreground architecture has parallax as players move around the field.
const { sin, cos, PI } = Math
const tau = 2 * PI
const palettes = [
  ['#05499a', '#1283d5', '#74ccff', '#fff8e2'],
  ['#070626', '#18144a', '#761f89', '#ff8392'],
  ['#020512', '#070d24', '#131941', '#74415f'],
  ['#dcfff6', '#13c9d6', '#066995', '#06224d'],
  ['#006eaa', '#21b9de', '#9be6f8', '#fff5c3'],
  ['#504986', '#877ab2', '#ff9965', '#ffdf77'],
  ['#101528', '#28334b', '#733440', '#ff7031'],
  ['#153c90', '#3f94d9', '#a3e1ff', '#fff6ed'],
]
export function panorama(id: number) {
  const canvas = document.createElement('canvas'),
    w = (canvas.width = 4096),
    h = (canvas.height = 2048)
  const c = canvas.getContext('2d')!,
    r = randomStream(17899 + id)
  const gradient = c.createLinearGradient(0, 0, 0, 1024)
  palettes[id].forEach((col, i) => gradient.addColorStop([0, 0.53, 0.85, 1][i], col))
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  function glow(x: number, y: number, radius: number, col: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  function oval(x: number, y: number, a: number, b: number, color: string | CanvasGradient) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, a, b, 0, 0, tau)
    c.fill()
  }
  function sun(x: number, y: number, rad: number) {
    glow(x, y, rad * 14, '#ffc58680')
    glow(x, y, rad * 6, '#ffe999ee')
    glow(x, y, rad * 2, '#fff5b0')
    oval(x, y, rad, rad, '#fffae5')
  }
  if (id === 1 || id === 2) {
    // Sparse star clusters, with a much denser belt along the orbital plane.
    for (let i = 0; i < 13000; i++) {
      const x = r() * w,
        y = i < 7000 ? 1024 * r() : 715 + 165 * sin(((x * tau) / w) * 2) + (r() + r() - 1) * 224
      const size = 0.5 + r() ** 8 * 2
      c.fillStyle = r() < 0.5 ? '#b3cfff99' : '#fff3e4bb'
      c.fillRect(x, y, size, size)
      if (r() < 0.022) glow(x, y, 5 + r() * 13, '#c4aaff7a')
    }
  } else if (id !== 3) {
    // Piles of sunlit cloud with soft undersides and fine wind streaks.
    for (let i = 0; i < 105; i++) {
      const x = r() * w,
        y = 320 + 630 * r(),
        s = (1.15 - y / 1400) * (0.2 + 1.5 * r())
      const color = id === 6 ? '#442d42' : id === 5 ? '#ffbf95' : '#fffffe'
      for (let j = 0; j < 52; j++) {
        const u = r() * 2 - 1,
          d = (1 - u * u) * s
        oval(
          x + u * s * 220,
          y - r() ** 2 * d * 64,
          (16 + r() * 92) * s,
          (3 + r() * 25) * d,
          color + (j % 4 ? '0c' : '19'),
        )
      }
      for (let j = 0; j < 10; j++)
        oval(x + (r() - 0.5) * 95, y + s * r() * 18, r() * 270 * s, s * r() * 5, color + '26')
    }
  }
  if (id === 1 || id === 6) {
    const city = id === 1
    if (city) {
      glow(2160, 777, 250, '#fe6eff87')
      oval(2160, 777, 63, 63, '#ffcbf7')
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let x = -20; x < w;) {
        const a = 20 + r() * 48,
          b = 40 + r() ** 2 * (city ? 265 : 155) - layer * 9,
          y = 1036 - b
        c.fillStyle = city
          ? ['#843280', '#451f63', '#161537'][layer]
          : ['#994144', '#682d34', '#321f2a'][layer]
        c.fillRect(x, y, a, b)
        c.fillRect(x + a * 0.1, y - 7, a * 0.5, 9)
        const neon = city ? (r() < 0.55 ? '#3ef6ff' : '#ff44aa') : '#ff8628'
        if (r() < 0.43) {
          const big = r() < 0.4
          c.fillRect(x + a * 0.65, y - 55, big ? 4 : 1.6, 58)
          c.fillStyle = neon
          c.fillRect(x + a * 0.65, y - 56, 3, 3)
          glow(x + a * 0.65, y - 56, 11, neon + 'cc')
          if (city && layer) {
            c.fillStyle = neon
            c.fillRect(x + 1, y + 1, 2, b * 0.76)
            c.fillRect(x, y, a, 2)
          }
        }
        const grid = r() < 0.36 ? 3 : 6
        for (let i = x + 3; i < x + a - 4; i += grid)
          for (let j = y + 5; j < 1024; j += 6) {
            if (r() < 0.52) continue
            c.fillStyle = r() > 0.56 ? neon + '97' : '#ffdb998c'
            c.fillRect(i, j, grid - 2, r() > 0.65 ? 3 : 1.3)
          }
        x += a + 4
      }
      for (let j = 0; j < 8; j++) glow(j * 540, 1024, 325, city ? '#6e75ff52' : '#ff541270')
    }
  } else if (id === 2) {
    // The planet is lit from the left. The nearer half of each ring crosses
    // its disc while the far half disappears behind the terminator.
    function planet(x: number, y: number, size: number, rings: boolean) {
      glow(x, y, size * 1.6, '#ffac8261')
      c.save()
      c.translate(x, y)
      c.rotate(-0.29)
      c.scale(size, size)
      function arcs(start: number) {
        for (let k = 0; k < 200; k++) {
          const a = 1.19 + k * 0.005
          if ((a > 1.72 && a < 1.78) || (a > 1.45 && a < 1.47)) continue
          c.strokeStyle = k > 170 ? '#e7d0bc56' : r() < 0.5 ? '#ffddbdca' : '#c9987cca'
          c.lineWidth = 0.004
          c.beginPath()
          c.ellipse(0, 0, a, a * 0.26, 0, start, start + PI)
          c.stroke()
        }
      }
      if (rings) arcs(PI)
      const light = c.createRadialGradient(-0.7, -0.6, 0.01, -0.53, -0.42, 1.42)
      ;['#fff4d9', '#facf97', '#bd745d', '#412c4c', '#131638'].forEach((v, i) =>
        light.addColorStop([0, 0.37, 0.58, 0.77, 1][i], v),
      )
      oval(0, 0, 1, 1, light)
      c.save()
      c.clip()
      for (let k = 0; k < 270; k++) {
        const t = r() * 2 - 1
        c.strokeStyle = r() < 0.48 ? '#3e2e411a' : '#ffe6c723'
        c.lineWidth = r() ** 4 * 0.053 + 0.003
        c.beginPath()
        c.moveTo(-1, t)
        c.quadraticCurveTo(0, t + 0.38, 1, t)
        c.stroke()
      }
      c.restore()
      c.beginPath()
      c.arc(0, 0, 1, 0, tau)
      c.strokeStyle = '#ffdcacb3'
      c.lineWidth = 0.009
      c.stroke()
      if (rings) arcs(0)
      c.restore()
    }
    planet(2240, 774, 162, true)
    planet(1622, 793, 37, false)
    planet(495, 805, 75, false)
    glow(1320, 948, 330, '#5d90efaa')
    sun(1300, 931, 12)
    // Blue limb of a nearby moon.
    glow(655, 1051, 455, '#49b6ff')
    oval(654, 1460, 965, 581, '#c2efff')
    oval(654, 1466, 965, 581, '#4474bb')
    oval(654, 1479, 964, 581, '#153569')
    oval(654, 1491, 964, 581, '#121b42')
  } else if (id === 3) {
    for (let i = 0; i < 125; i++) {
      const x = r() * w,
        width = r() ** 2 * 125
      c.fillStyle = '#9ffdfb09'
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x + width, 0)
      c.lineTo(x + width + 370, 1024)
      c.lineTo(x + 330, 1024)
      c.fill()
    }
    for (let i = 0; i < 5500; i++) {
      c.fillStyle = '#b9ffff4d'
      c.fillRect(r() * w, r() * 1024, 1 + r() * 2, 1 + r() * 2)
    }
    for (let j = 0; j < 22; j++) {
      const x = r() * w,
        y = 550 + r() * 410
      for (let i = 0; i < 50; i++) {
        const dx = r() * 260,
          dy = (r() - 0.5) * dx * 0.35,
          scale = 0.12 + r() * 0.7
        c.save()
        c.translate(x + dx, y + dy + sin(dx * 0.012) * 21)
        c.scale(scale, scale)
        oval(0, 0, 12, 4, '#033353aa')
        c.beginPath()
        c.moveTo(6, 0)
        c.lineTo(18, -6)
        c.lineTo(18, 6)
        c.fill()
        c.restore()
      }
    }
    for (let i = 0; i < 26; i++) {
      const x = i === 0 ? 2278 : r() * w,
        y = i === 0 ? 783 : 510 + r() * 385,
        a = i === 0 ? 55 : 9 + r() * 31
      glow(x, y, a * 3, '#ec93ff73')
      c.save()
      c.translate(x, y)
      c.rotate((r() - 0.5) * 0.8)
      c.fillStyle = '#e2b9ff9e'
      c.beginPath()
      c.arc(0, 0, a, PI, 2 * PI)
      c.fill()
      oval(0, 0, a, a * 0.21, '#7c7fea')
      oval(0, 0, a * 0.6, a * 0.18, '#ffdbf6')
      for (let j = -6; j <= 6; j++) {
        const d = (j * a) / 8,
          len = a * (1 + 1.4 * r())
        c.lineWidth = a * (0.02 + 0.035 * r())
        c.strokeStyle = '#ffb6fa9c'
        c.beginPath()
        c.moveTo(d, 0)
        c.bezierCurveTo(d + a * 0.7, len * 0.45, d - a * 0.56, len * 0.56, d, len)
        c.stroke()
      }
      c.restore()
    }
  } else {
    sun([1455, 0, 0, 0, 1721, 2330, 0, 2643][id], id === 5 ? 872 : 695, id === 5 ? 40 : 23)
    const alpine = id === 7
    // Jagged layers of rock come down to the sea on the south coast.
    for (let layer = 0; layer < 3; layer++) {
      const colors = alpine
        ? ['#aac2e1', '#7294c1', '#3d6593']
        : id === 5
          ? ['#dd7864', '#ae5264', '#622d50']
          : ['#91c7d7', '#5098b1', '#296282']
      for (let i = -1; i < 30; i++) {
        const x = i * 150 + r() * 150,
          y =
            1030 -
            (0.38 + 0.62 * r()) *
              (alpine ? 380 - layer * 70 : id === 5 ? 194 - layer * 31 : 75 - layer * 18)
        const span = (1042 - y) * (1.09 + r() * 0.69)
        for (const dir of [-1, 1]) {
          const ridge = []
          for (let j = 0; j <= 60; j++) {
            const p = j / 60,
              d = sin(p * 16) * 0.032 + sin(p * 47) * 0.014 + (r() - 0.5) * 0.046
            ridge.push([x + span * p * dir, y + (1042 - y) * (p + d)])
          }
          c.fillStyle = colors[layer]
          c.beginPath()
          c.moveTo(x, 1070)
          for (const [a, b] of ridge) c.lineTo(a, b)
          c.lineTo(x + dir * span, 1070)
          c.fill()
          if (dir === 1) {
            c.fillStyle = alpine ? '#2a47795e' : '#501e5814'
            c.fill()
          }
          if (!alpine) continue
          c.fillStyle = dir === 1 ? '#cad9ef' : '#fffafa'
          c.beginPath()
          for (const [a, b] of ridge.slice(0, 34)) c.lineTo(a, b)
          for (let j = 32; j >= 0; j--) {
            const [a, b] = ridge[j]
            c.lineTo(a - span * dir * 0.13 * r(), b + span * (0.02 + 0.26 * r() ** 3))
          }
          c.fill()
        }
      }
    }
  }
  c.save()
  c.translate(0, h)
  c.scale(1, -1)
  c.drawImage(canvas, 0, 0, w, 1024, 0, 0, w, 1024)
  c.restore()
  return c
}
