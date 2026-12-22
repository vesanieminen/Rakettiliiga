import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { idleJets, liftPorts, portPower, rearPorts, type JetState } from './thrust'

const pi = Math.PI
const metallic = (color: number, metalness = 0.7, roughness = 0.3) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
const graphite = metallic(0x282e37, 0.5)
const titanium = metallic(0xb9bec6, 0.75, 0.22)
const carbon = metallic(0x0b0e13, 0.28, 0.47)
const vanes = metallic(0x57616a, 0.48)
const lining = metallic(0xd29964, 0.67, 0.22)
const box = (x: number, y: number, z: number, w: number, h: number, d: number) =>
  new T.BoxGeometry(w, h, d).translate(x, y, z)
function join(geometry: T.BufferGeometry[]) {
  const prepared = geometry.map((g) => (g.index ? g.toNonIndexed() : g))
  return mergeGeometries(prepared)
}
const ports = [
  ...rearPorts.map((x) => [x, -0.295, 2.411, 0, 0, 1]),
  ...liftPorts.map(([x, z]) => [x, -0.777, z, 0, -1, 0]),
  ...[-1, 1].map((side) => [0.997 * side, -0.594, -2.0, side, 0, 0]),
]

// The rear diffuser has four cold-gas outlets above four separate ducted fans.
function hardware() {
  const housing: T.BufferGeometry[] = [
    box(0, -0.339, 2.33, 1.34, 0.026, 0.097),
    box(0, -0.654, 2.34, 1.37, 0.032, 0.14),
    box(0, -0.229, 2.329, 1.2, 0.025, 0.076),
  ]
  const trim: T.BufferGeometry[] = [],
    copper: T.BufferGeometry[] = [],
    shadow: T.BufferGeometry[] = []
  for (const [x, y, z, dx, dy, dz] of ports) {
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(dx, dy, dz))
    const place = (g: T.BufferGeometry) => g.applyQuaternion(q).translate(x, y, z)
    const r = dz ? 0.046 : 0.04
    housing.push(
      place(
        new T.CylinderGeometry(r + 0.007, r + 0.022, 0.104, 20, 1, true)
          .rotateX(pi / 2)
          .translate(0, 0, -0.052),
      ),
    )
    trim.push(place(new T.TorusGeometry(r + 0.002, 0.005, 6, 24)))
    copper.push(
      place(
        new T.CylinderGeometry(r, r - 0.009, 0.035, 24, 1, true).rotateX(pi / 2).translate(0, 0, -0.0175),
      ),
    )
    shadow.push(place(new T.CircleGeometry(r, 20).translate(0, 0, -0.028)))
    trim.push(place(new T.TorusGeometry(r + 0.012, 0.004, 6, 22).translate(0, 0, -0.051)))
  }
  for (const x of [-0.64, -0.32, 0, 0.32, 0.64]) housing.push(box(x, -0.492, 2.344, 0.016, 0.308, 0.112))
  for (const x of [-0.48, -0.16, 0.16, 0.48]) {
    housing.push(
      new T.CylinderGeometry(0.137, 0.124, 0.082, 28, 1, true).rotateX(pi / 2).translate(x, -0.492, 2.344),
    )
    housing.push(new T.CylinderGeometry(0.034, 0.053, 0.074, 20).rotateX(pi / 2).translate(x, -0.492, 2.36))
    shadow.push(new T.CircleGeometry(0.134, 24).translate(x, -0.492, 2.309))
    trim.push(new T.TorusGeometry(0.137, 0.003, 5, 28).translate(x, -0.492, 2.386))
  }
  return [
    [join(housing), graphite],
    [join(trim), titanium],
    [join(copper), lining],
    [join(shadow), carbon],
  ] as const
}
const fixed = hardware()
const blades = join(
  Array.from({ length: 9 }, (_, i) =>
    new T.BoxGeometry(0.034, 0.105, 0.004)
      .rotateY(0.55)
      .rotateZ(0.27)
      .translate(0, 0.081, 0)
      .rotateZ((i * 2 * pi) / 9),
  ),
)
const wingShape = new T.BoxGeometry(1.86, 0.028, 0.324, 10, 1, 1)
const wp = wingShape.attributes.position
for (let i = 0; i < wp.count; i++) {
  const edge = Math.pow(Math.abs(wp.getX(i)) / 0.93, 4)
  wp.setY(i, wp.getY(i) - edge * 0.035)
  wp.setZ(i, wp.getZ(i) - edge * 0.065)
}
wingShape.computeVertexNormals()
const endPlates = join([-0.926, 0.926].map((x) => box(x, -0.038, -0.055, 0.019, 0.095, 0.34)))
const hinge = join([-0.456, 0.456].map((x) => box(x, 0.5, 0, 0.025, 1, 0.039)))
const stem = join([-0.456, 0.456].map((x) => box(x, 0.3, 0, 0.036, 0.6, 0.066)))

// One camera-facing strip per nozzle. Width expands with travel, while a
// travelling noise field breaks the far end of each stream into fine mist.
function coldGas() {
  const base = new T.PlaneGeometry(1, 1, 1, 24)
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(base.index)
  geometry.setAttribute('position', base.attributes.position)
  geometry.setAttribute('uv', base.attributes.uv)
  geometry.setAttribute(
    'mount',
    new T.InstancedBufferAttribute(new Float32Array(ports.flatMap((v) => v.slice(0, 3))), 3),
  )
  geometry.setAttribute(
    'axis',
    new T.InstancedBufferAttribute(new Float32Array(ports.flatMap((v) => v.slice(3))), 3),
  )
  const power = new T.InstancedBufferAttribute(new Float32Array(ports.length), 1).setUsage(
    T.DynamicDrawUsage,
  )
  geometry.setAttribute('power', power)
  geometry.instanceCount = ports.length
  const seconds = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { seconds },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
    attribute vec3 mount, axis;
    attribute float power;
    varying vec4 stream;
    uniform float seconds;
    void main(){
      float t=uv.y;
      float seed=mount.x*15.+mount.z*7.;
      vec3 start=(modelViewMatrix*vec4(mount,1.)).xyz;
      vec3 direction=mat3(modelViewMatrix)*axis;
      vec3 across=cross(direction,normalize(start));
      across=length(across)>.001?normalize(across):vec3(1.,0.,0.);
      float range=axis.z>.5?4.7:axis.y<-.5?2.75:1.75;
      float lengthJet=power*range;
      float width=.054+lengthJet*(.067*t+.06*t*t);
      float eddy=.17*sin(17.*t+seed-seconds*24.)+.09*cos(t*26.-seconds*32.);
      vec3 centre=start+direction*t*lengthJet;
      vec3 view=centre+across*width*(position.x*2.+t*t*eddy);
      gl_Position=projectionMatrix*vec4(view,1.);
      stream=vec4(uv.x*2.-1.,t,seed,power);
    }`,
    fragmentShader: `
    varying vec4 stream;
    uniform float seconds;
    float hash(vec2 p){
      vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float x=stream.x,t=stream.y;
      vec2 uv=vec2(3.*x+stream.z,11.*t-23.*seconds);
      float fog=noise(uv)*.64+noise(uv*2.7)*.36;
      float edge=1.-smoothstep(.15,.98,abs(x)+(fog-.5)*t*.42);
      float core=exp(-x*x*10.)*exp(-t*7.);
      float strength=stream.w*edge*(core+.72*(1.-t)*(.35+fog));
      vec3 colour=mix(vec3(.48,.66,.82),vec3(.97,.99,1.),min(1.,core+fog*.65));
      gl_FragColor=vec4(colour,min(.98,strength));
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return {
    mesh,
    update(j: JetState) {
      seconds.value = j.time
      let max = 0
      for (let i = 0; i < ports.length; i++) {
        const amount = portPower(j, i)
        power.setX(i, amount)
        max = Math.max(max, amount)
      }
      power.needsUpdate = true
      mesh.visible = max > 0.025
    },
  }
}

// The cold jet spreads out as it meets the floor. Compute the intersection
// per port so a high jump, a roll or an inverted car cannot emit a floor cloud.
function groundMist() {
  const base = new T.PlaneGeometry(1, 1)
  const g = new T.InstancedBufferGeometry()
  g.setIndex(base.index)
  g.setAttribute('position', base.attributes.position)
  g.setAttribute('uv', base.attributes.uv)
  const layers = 24
  g.instanceCount = liftPorts.length * layers
  g.setAttribute(
    'source',
    new T.InstancedBufferAttribute(new Float32Array(liftPorts.flat()), 2, false, layers),
  )
  const power = new T.InstancedBufferAttribute(new Float32Array(liftPorts.length), 1, false, layers)
  g.setAttribute('pressure', power)
  g.setAttribute(
    'seed',
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: g.instanceCount }, (_, i) => i),
      1,
    ),
  )
  const seconds = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { seconds },
    vertexShader: `
    attribute vec2 source;
    attribute float seed,pressure;
    uniform float seconds;
    varying vec2 coord;
    varying float density;
    void main() {
      vec3 nozzle=(modelMatrix*vec4(source.x,-.777,source.y,1.)).xyz;
      vec3 axis=mat3(modelMatrix)*vec3(0.,-1.,0.);
      float travel=max(nozzle.y,0.)/max(-axis.y,.001);
      float age=fract(seconds*2.7+seed*.4527);
      float theta=seed*2.39996+age*.25;
      float radius=(.025+age*.92)*pressure;
      vec3 centre=nozzle+axis*travel;
      centre.xz+=radius*vec2(cos(theta),sin(theta));
      centre.y=.045+age*.19;
      vec4 view=viewMatrix*vec4(centre,1.);
      view.xy+=position.xy*vec2(1.,.58)*(.27+age*.74);
      gl_Position=projectionMatrix*view;
      coord=uv*2.-1.;
      density=pressure*(1.-age)*.48*(1.-smoothstep(.75,1.,travel/max(.01,2.75*pressure)))*smoothstep(.25,.65,-axis.y);
    }`,
    fragmentShader: `
     varying vec2 coord;
     varying float density;
     void main(){
       float d=max(0.,1.-dot(coord,coord));
       gl_FragColor=vec4(.77,.85,.98,d*d*density);
       #include <colorspace_fragment>
     }`,
  })
  const mesh = new T.Mesh(g, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return {
    mesh,
    update(j: JetState) {
      seconds.value = j.time
      let max = 0
      for (let i = 0; i < liftPorts.length; i++) {
        const p = portPower(j, i + 4)
        power.setX(i, p)
        max = Math.max(max, p)
      }
      power.needsUpdate = true
      mesh.visible = max > 0.06
    },
  }
}

const parked = idleJets()
export function makeRocket() {
  const root = new T.Group()
  for (const [g, m] of fixed) root.add(new T.Mesh(g, m))
  const rotors = new T.InstancedMesh(blades, vanes, 4)
  rotors.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix = new T.Matrix4()
  const spoiler = new T.Mesh(wingShape, graphite)
  spoiler.add(new T.Mesh(endPlates, graphite))
  const pistons = new T.Mesh(hinge, titanium)
  pistons.position.set(0, 0.121, 2.235)
  pistons.add(new T.Mesh(stem, graphite))
  const gas = coldGas(),
    mist = groundMist()
  root.add(spoiler, pistons, rotors, gas.mesh, mist.mesh)
  return {
    root,
    update(j: JetState = parked) {
      gas.update(j)
      mist.update(j)
      const extension = T.MathUtils.smoothstep(j.wing, 0.015, 0.97)
      spoiler.visible = pistons.visible = extension > 0.012
      const angle = -0.31 * extension,
        height = 0.385 * extension
      pistons.scale.y = height
      pistons.rotation.x = 0.28 * extension
      spoiler.rotation.x = angle
      spoiler.position.set(
        0,
        0.143 + height * Math.cos(pistons.rotation.x),
        2.235 + height * Math.sin(pistons.rotation.x),
      )
      for (let i = 0; i < 4; i++) {
        matrix.makeRotationZ(j.fan * (i % 2 === 0 ? 1 : -1)).setPosition((i - 1.5) * 0.32, -0.492, 2.339)
        rotors.setMatrixAt(i, matrix)
      }
      rotors.instanceMatrix.needsUpdate = true
    },
  }
}

// A short stationary inspection cycle for the Garage. During play the same
// hardware takes its state exclusively from the live or recorded simulation.
export function demonstration(t: number) {
  const window = (start: number, end: number, fade: number) =>
    T.MathUtils.smoothstep(t, start, start + fade) * (1 - T.MathUtils.smoothstep(t, end - fade, end))
  const jets = idleJets()
  jets.time = t
  jets.wing = window(0, 3.2, 0.42)
  jets.fan = t * 46
  jets.lift = window(0.28, 2.14, 0.28)
  jets.yaw = -0.75 * window(0.9, 1.52, 0.15)
  jets.rear = window(1.46, 2.9, 0.26)
  return { jets, height: 0.68 * window(0.32, 2.4, 0.56) }
}
