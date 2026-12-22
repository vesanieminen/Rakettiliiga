import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { vehicleUrl } from './assets'

let loading: Promise<void> | undefined
let template: THREE.Group
// Showroom swatch values. Solar Gold is the fourth player's extra team colour.
export const FINISHES = [
  { name: 'Pearl White Multi-Coat', hex: '#fcfbf7', metalness: 0.03, roughness: 0.36 },
  { name: 'Ultra Red', hex: '#a50c19', metalness: 0.73, roughness: 0.33 },
  { name: 'Deep Blue', hex: '#123c8a', metalness: 0.77, roughness: 0.33 },
  { name: 'Quicksilver', hex: '#969da6', metalness: 0.84, roughness: 0.34 },
  { name: 'Stealth Grey', hex: '#434951', metalness: 0.83, roughness: 0.36 },
  { name: 'Solid Black', hex: '#121319', metalness: 0.48, roughness: 0.32 },
  { name: 'Solar Gold', hex: '#ffb820', metalness: 0.48, roughness: 0.32 },
] as const

export function loadVehicle(): Promise<void> {
  if (!loading) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    loading = loader
      .loadAsync(vehicleUrl)
      .then(({ scene }) => {
        template = scene
      })
      .catch((error) => {
        loading = undefined
        throw error
      })
  }
  return loading
}

const surface = (metalness: number, roughness: number) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness,
    roughness,
    side: THREE.DoubleSide,
  })
const trim = surface(0.26, 0.39)
const glass = surface(0.47, 0.12)
const wheels = surface(0.5, 0.47)
const headlights = new THREE.MeshStandardMaterial({
  color: 0xe7fbff,
  emissive: 0xc3eeff,
  emissiveIntensity: 2,
  side: THREE.DoubleSide,
})
const paint = FINISHES.map(
  ({ name, hex, metalness, roughness }, i) =>
    new THREE.MeshPhysicalMaterial({
      name,
      // Keep the pearl highlights below clipping under Satama's sunset lights.
      color: i === 0 ? 0xdce1e6 : hex,
      metalness: i === 0 ? 0.34 : metalness,
      roughness: i === 0 ? 0.32 : roughness,
      clearcoat: 0.85,
      clearcoatRoughness: 0.21,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
)

// Both ribbons use the same material. The two crossed sheets keep the plume
// visible as the camera orbits, with a bright core and a diffuse outer wash.
const ribbon = new THREE.PlaneGeometry(1, 1, 1, 20)
const jetVertex = `
  uniform float power;
  uniform float seconds;
  uniform vec3 bend;
  varying vec2 coord;
  void main() {
    float t = uv.y;
    float wave = sin(t * 19. - seconds * 31.);
    float spread = (1. - t * .88) * (1. + wave * .07);
    vec3 local = vec3(position.x * .91 * spread, 0., t * power * (4.6 + .16 * wave));
    vec4 world = modelMatrix * vec4(local, 1.);
    world.xyz += bend * t * t * power;
    coord = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const jetFragment = `
  varying vec2 coord;
  uniform float seconds;
  uniform float power;
  void main() {
    float x = abs(coord.x * 2. - 1.);
    float t = coord.y;
    float edge = pow(1. - x, 3.);
    float pulse = .9 + .1 * sin(38. * t - seconds * 48.);
    float core = 1. - smoothstep(.01, .22 - .17 * t, x);
    vec3 light = mix(vec3(.01, .93, .69), vec3(.87, 1., .98), core * (1. - t));
    float glow = (edge * .51 + core * .44) * pulse * power * (1. - t * t);
    gl_FragColor = vec4(light, glow);
    #include <colorspace_fragment>
  }
`

function makeBoost(root: THREE.Group) {
  const jets = new THREE.Group()
  const bend = new THREE.Vector3()
  const backward = new THREE.Vector3()
  const offset = new THREE.Vector3()
  const uniforms = { power: { value: 0 }, seconds: { value: 0 }, bend: { value: offset } }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: jetVertex,
    fragmentShader: jetFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  })
  for (const x of [-0.558, 0.558]) {
    for (const angle of [0, Math.PI / 2]) {
      const strip = new THREE.Mesh(ribbon, material)
      strip.position.set(x, -0.482, 2.31)
      strip.rotation.z = angle
      strip.frustumCulled = false
      jets.add(strip)
    }
  }
  jets.visible = false
  root.add(jets)
  return (dt: number, enabled: boolean) => {
    const power = uniforms.power
    power.value = THREE.MathUtils.damp(power.value, enabled ? 1 : 0, enabled ? 22 : 14, dt)
    jets.visible = power.value > 0.025
    if (!jets.visible) {
      bend.set(0, 0, 0)
      return
    }
    // Lag the end of the ribbons behind the car's new axis during a turn.
    backward.set(0, 0, 3.8).applyQuaternion(root.quaternion)
    if (bend.lengthSq() === 0) bend.copy(backward)
    bend.lerp(backward, 1 - Math.exp(-dt * 10))
    offset.copy(bend).sub(backward)
    uniforms.seconds.value += dt
  }
}

const plateGeometry = new THREE.PlaneGeometry(0.448, 0.095)
let plateMaterial: THREE.MeshBasicMaterial | undefined
function nameplate() {
  if (!plateMaterial) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 108
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#0c1821'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#697484'
    ctx.lineWidth = 6
    ctx.strokeRect(4, 4, 504, 100)
    ctx.font = 'bold 75px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ecf8ff'
    ctx.fillText('S A T A M A', 256, 81)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    plateMaterial = new THREE.MeshBasicMaterial({ map })
  }
  const plate = new THREE.Mesh(plateGeometry, plateMaterial)
  plate.position.set(0.001, -0.3, 2.346)
  return plate
}

export function createVehicle(index: number) {
  if (!template) throw new Error('Call loadVehicle() before creating a vehicle')
  const root = new THREE.Group()
  const model = template.clone()
  const bar = new THREE.MeshStandardMaterial({
    color: 0x43131d,
    metalness: 0.34,
    roughness: 0.26,
    emissive: 0xff0a04,
    emissiveIntensity: 0.075,
    side: THREE.DoubleSide,
  })
  const tail = bar.clone()
  tail.emissiveIntensity = 2.2
  const materials: Record<string, THREE.Material> = {
    trim,
    glass,
    wheel: wheels,
    drl: headlights,
    tail,
    lightbar: bar,
  }
  // Both detail levels reference the same paint. Swap their material pointers
  // without mutating the shared finish on another player's car.
  const panels: THREE.Mesh[] = []
  model.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return
    if (part.material.name === 'body') panels.push(part)
    else part.material = materials[part.material.name]
  })
  function setFinish(index: number) {
    const material = paint[index] ?? paint[0]
    for (const panel of panels) panel.material = material
  }
  setFinish(index === 3 ? 6 : index)
  const hubs = ['FrontL', 'FrontR', 'RearL', 'RearR'].map((name) => model.getObjectByName(name)!)
  model.getObjectByName('near')!.add(nameplate())
  const lod = new THREE.LOD()
  lod.addLevel(model.getObjectByName('near')!, 0)
  lod.addLevel(model.getObjectByName('far')!, 22)
  root.add(lod)
  const updateBoost = makeBoost(root)
  let spin = 0
  let yaw = 0
  return {
    root,
    setFinish,
    update(dt: number, speed: number, steer: number, boost: boolean, brake: boolean) {
      spin = (spin - (speed * dt) / 0.3685) % (2 * Math.PI)
      yaw = THREE.MathUtils.damp(yaw, (-steer * 0.45) / (1 + Math.abs(speed) * 0.028), 19, dt)
      hubs.forEach((hub, i) => hub.rotation.set(spin, i < 2 ? yaw : 0, 0, 'YXZ'))
      bar.emissiveIntensity = brake ? 0.94 : 0.075
      tail.emissiveIntensity = brake ? 4.5 : 2.2
      updateBoost(dt, boost)
    },
  }
}
