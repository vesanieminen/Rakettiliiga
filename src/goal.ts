import { Vector3 } from 'three'

// Dimensions are measured to the inside of the frame. The opening's corner
// radius is one ball radius, so a ball just inside both posts can roll in.
// Deeper in the net the bends widen to let cars loop from floor to roof.
export const halfWidth = 72,
  height = 36,
  radius = 7.5,
  post = 16,
  bar = 11,
  line = 96,
  back = 108
export const ballRadius = 2.7
export const lip = ballRadius,
  bank = 3.25
export const seam = back - bank

const fraction = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (t: number) => t * t * (3 - 2 * t)
const derivative = (t: number) => 6 * t * (1 - t)
const run = seam - line - lip
export function insideRadius(z: number) {
  return lip + (bank - lip) * smooth(fraction((z - line - lip) / run))
}
export function outsideRadius(x: number) {
  return lip + (radius - lip) * smooth(fraction((x - post) / 10))
}

// Signed clearance with inward unit normal, used by wheels, aerial contacts,
// ball and camera. A positive value means the point is in playable space.
export function goalSurface(p: Vector3) {
  const x = Math.abs(p.x),
    y = p.y,
    z = Math.abs(p.z)
  const sx = Math.sign(p.x),
    sz = Math.sign(p.z)
  const normal = new Vector3()
  const front = line - z
  const side = post - x,
    roof = bar - y
  if (front < 0 && front < Math.min(side, roof)) {
    // Open-ended rounded box. The derivative of the changing corner radius
    // tilts the normal along the taper, so a diagonal drive follows the net.
    const r = insideRadius(z)
    const a = Math.max(0, r - side)
    const b = Math.max(0, r - Math.min(y, roof))
    const c = Math.max(0, z - (back - r))
    const length = Math.hypot(a, b, c)
    if (length < 1e-10) {
      const distance = Math.min(side, y, roof, back - z)
      if (distance === side) normal.x = -sx
      else if (distance === back - z) normal.z = -sz
      else normal.y = y <= bar / 2 ? 1 : -1
      return { normal, distance }
    }
    const slope = ((bank - lip) * derivative(fraction((z - line - lip) / run))) / run
    normal.set(-sx * a, y < bar / 2 ? b : -b, sz * ((length - a - b - c) * slope - c))
    const scale = length / normal.length()
    return { normal: normal.normalize(), distance: (r - length) * scale }
  }

  // The nearest solid part of the end wall may be a post, the crossbar,
  // or their rounded join. From the pitch, distance to that edge also
  // includes our longitudinal distance from the goal line.
  const a = Math.max(0, lip - side),
    b = Math.max(0, lip - roof)
  const length = Math.hypot(a, b)
  const opening = length > 0 ? lip - length : Math.min(side, roof)
  let wall = front
  if (opening > 0) {
    if (length > 0) normal.set((-sx * a) / length, -b / length, 0)
    else if (side < roof) normal.x = -sx
    else normal.y = -1
    wall = Math.hypot(opening, front)
    normal.multiplyScalar(opening / wall)
    normal.z = (-sz * front) / wall
  } else normal.z = -sz

  // Round the base of each post into the floor, then progressively match
  // the main 7.5 m bank. The same circular sweeps generate the court mesh.
  const r = outsideRadius(x)
  if (y >= r || wall >= r) {
    if (y < wall) return { normal: normal.set(0, 1, 0), distance: y }
    return { normal, distance: wall }
  }
  const floor = r - y,
    edge = r - wall
  const d = Math.hypot(floor, edge)
  normal.multiplyScalar(edge)
  normal.y += floor
  normal.x += (sx * (d - floor - edge) * (radius - lip) * derivative(fraction((x - post) / 10))) / 10
  const scale = d / normal.length()
  return { normal: normal.normalize(), distance: (r - d) * scale }
}

// A point in a goal and one on the pitch can both be clear of the net
// while the sight line between them crosses a post or the crossbar. Project
// the whole camera arm away from those edges, keeping the car in sight.
export function clipCamera(
  camera: Vector3,
  focus: Vector3,
  margin: number,
  query: (p: Vector3) => { normal: Vector3; distance: number },
) {
  function project(p: Vector3, clearance: number, t: number) {
    const { normal, distance } = query(p)
    if (distance < clearance) camera.addScaledVector(normal, (clearance - distance) / t)
  }
  if (
    Math.max(Math.abs(camera.z), Math.abs(focus.z)) < line - margin ||
    Math.min(Math.abs(camera.x), Math.abs(focus.x)) > post + 10 ||
    Math.min(camera.y, focus.y) > height / 2
  ) {
    project(camera, margin, 1)
    return
  }
  const point = new Vector3()
  const n = Math.ceil(camera.distanceTo(focus) / 0.42)
  for (let i = 1; i < n; i++) {
    const t = i / n
    point.lerpVectors(focus, camera, t)
    if (Math.abs(point.z) > line - 1.5) project(point, 0.38, t)
  }
  // The banks have a changing radius so a single projection can leave a
  // few millimetres of error, most noticeably near the back corners.
  project(camera, margin, 1)
  project(camera, margin, 1)
}
