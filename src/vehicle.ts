import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { makeRocket } from './rocket'
import { makeSkid } from './skid'
import type { JetState } from './thrust'
import { vehicleUrl } from './assets'

let loading: Promise<void> | undefined
let templates: THREE.Group[]
export const VEHICLES = [
  { name: 'Tesla Model Y Performance', subtitle: 'Juniper / 2026', file: 'juniper' },
  { name: 'Tesla Model 3', subtitle: 'Sedan / 2018', file: 'model3' },
  { name: 'Tesla Model S', subtitle: 'Plaid / 2021', file: 'models' },
  { name: 'Tesla Model X', subtitle: 'Falcon Wing / SUV', file: 'modelx' },
  { name: 'Tesla Cybertruck', subtitle: 'Electric pickup', file: 'cybertruck' },
  { name: 'Tesla Roadster', subtitle: 'Concept / 2020', file: 'roadster' },
  { name: 'Tesla Cybercab', subtitle: 'Two-seat robotaxi', file: 'cybercab' },
  { name: 'Tesla Semi', subtitle: 'Electric tractor', file: 'semi' },
  { name: 'Tesla Roadster Rocket', subtitle: 'New Roadster / 2026', file: 'newroadster' },
] as const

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
    loading = Promise.all(VEHICLES.map(({ file }) => loader.loadAsync(vehicleUrl(file))))
      .then((models) => {
        templates = models.map(({ scene }) => scene)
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

// The body meshes use signed, normalised local coordinates. Lay the two
// longitudinal bands on the paint only, leaving glass, lamps and trim intact.
const teamColours = [0x17ffba, 0xff492b]
const stripes = teamColours.map((colour) =>
  paint.map((base) => {
    const mat = base.clone()
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.teamColour = { value: new THREE.Color(colour) }
      shader.vertexShader =
        'varying float lateral;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n lateral = position.x;',
        )
      shader.fragmentShader =
        'varying float lateral; uniform vec3 teamColour;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float d = abs(abs(lateral) - 0.085);
        float aa = max(fwidth(lateral), 0.002);
        float stripe = 1.0 - smoothstep(0.055-aa, 0.055+aa, d);
        float rim = 1.0 - smoothstep(0.065-aa, 0.065+aa, d);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01), rim);
        diffuseColor.rgb = mix(diffuseColor.rgb, teamColour * 0.32, stripe);
        totalEmissiveRadiance += teamColour * stripe * 0.64;`,
        )
    }
    return mat
  }),
)

// A narrow illuminated sill and soft pool of light follow the chassis on
// the floor, up the banks and along the roof. Nothing floats below a jump.
const glowPlane = new THREE.PlaneGeometry(5.5, 7.8).rotateX(-Math.PI / 2)
const glowMaterials = teamColours.map(
  (colour) =>
    new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(colour) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 p;
    void main() {
      p = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
      fragmentShader: `varying vec2 p;
    uniform vec3 tint;
    void main(){
      vec2 q = abs(p) - vec2(.63,1.77);
      float d = length(max(q,0.)) + min(max(q.x,q.y),0.) - .39;
      float edge = 1. - smoothstep(.015,.083,abs(d));
      float wash = exp(-2.2 * abs(d)) * (1.-smoothstep(.65,1.6,d));
      gl_FragColor = vec4(tint, .62 * wash + .45 * edge);
      #include <colorspace_fragment>
    }`,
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
  uniform vec3 tint;
  uniform float power;
  void main() {
    float x = abs(coord.x * 2. - 1.);
    float t = coord.y;
    float edge = pow(1. - x, 3.);
    float pulse = .9 + .1 * sin(38. * t - seconds * 48.);
    float core = 1. - smoothstep(.01, .22 - .17 * t, x);
    vec3 light = mix(tint, vec3(.96, 1., .98), core * (1. - t));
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
  const uniforms = {
    tint: { value: new THREE.Color() },
    power: { value: 0 },
    seconds: { value: 0 },
    bend: { value: offset },
  }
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
  return (dt: number, enabled: boolean, team?: number) => {
    uniforms.tint.value.setHex(teamColours[team ?? 0])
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
  if (!templates) throw new Error('Call loadVehicle() before creating a vehicle')
  const root = new THREE.Group()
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
    canopy: surface(0.78, 0.12),
    glass,
    wheel: wheels,
    drl: headlights,
    tail,
    lightbar: bar,
  }
  // Share geometry across players. Only the selected car joins the scene,
  // and a return visit reuses the local wheel pivots and paint assignments.
  function prepare(modelIndex: number) {
    const model = templates[modelIndex].clone()
    const panels: THREE.Mesh[] = []
    const hubs: THREE.Object3D[] = []
    const calipers: THREE.Object3D[] = []
    model.traverse((part) => {
      if (/^(Front|Middle|Rear)[LR](?:Far)?$/.test(part.name)) hubs.push(part)
      if (/^Caliper[LR]$/.test(part.name)) calipers.push(part)
      if (!(part instanceof THREE.Mesh)) return
      part.castShadow = true
      part.receiveShadow = true
      if (part.material.name === 'body') panels.push(part)
      else part.material = materials[part.material.name]
    })
    const near = model.getObjectByName('near')!
    if (modelIndex === 0) near.add(nameplate())
    const lod = new THREE.LOD()
    lod.addLevel(near, 0)
    lod.addLevel(model.getObjectByName('far')!, 22)
    const rocket = VEHICLES[modelIndex].file === 'newroadster' ? makeRocket() : undefined
    if (rocket) lod.add(rocket.root)
    // Both detail levels of the Semi share the same rolling radius and phase.
    const wheelRadius: number = hubs[0]?.userData.wheelRadius ?? 0.3685
    const rear = near.getObjectByName('RearR')!.position
    return { lod, panels, hubs, calipers, rocket, wheelRadius, rear }
  }

  const cache: ReturnType<typeof prepare>[] = []
  const glow = new THREE.Mesh(glowPlane, glowMaterials[0])
  glow.position.y = -0.78
  glow.visible = false
  root.add(glow)
  const smoke = makeSkid(root)
  let active: ReturnType<typeof prepare>
  let selected = -1
  let finish = index % paint.length
  let team: number | undefined
  function setFinish(index: number, side?: number, attached = false) {
    finish = index
    team = side
    glow.visible = side !== undefined && attached
    if (glow.visible) glow.material = glowMaterials[side!]
    const palette = side === undefined ? paint : stripes[side]
    for (const panel of active.panels) panel.material = palette[index] ?? palette[0]
  }
  function setModel(index: number) {
    if (!templates[index]) index = 0
    if (selected === index) return
    smoke.reset()
    if (active) root.remove(active.lod)
    selected = index
    active = cache[index] ??= prepare(index)
    root.add(active.lod)
    setFinish(finish)
  }
  setModel(0)
  const updateBoost = makeBoost(root)
  let spin = 0
  let yaw = 0
  return {
    root,
    setFinish,
    setModel,
    update(
      dt: number,
      speed: number,
      steer: number,
      boost: boolean,
      brake: boolean,
      jets?: JetState,
      skid?: number,
    ) {
      spin = (spin - (speed * dt) / active.wheelRadius) % (2 * Math.PI)
      yaw = THREE.MathUtils.damp(yaw, (-steer * 0.45) / (1 + Math.abs(speed) * 0.028), 19, dt)
      for (const hub of active.hubs)
        hub.rotation.set(spin, hub.name.startsWith('Front') ? yaw : 0, 0, 'YXZ')
      // The brake calipers turn with the steering knuckles but never spin with the rims.
      for (const caliper of active.calipers) caliper.rotation.y = yaw
      bar.emissiveIntensity = brake ? 0.94 : 0.075
      tail.emissiveIntensity = brake ? 4.5 : 2.2
      if (active.rocket) active.rocket.update(jets)
      updateBoost(active.rocket ? 1 : dt, boost && !active.rocket, team)
      smoke.update(dt, speed, active.rear, skid)
    },
  }
}

// Shared materials include the team-striped variants, so a change of
// quality also applies to parked cars and to players joining later.
export function setVehicleDetail(high: boolean) {
  for (const palette of [paint, ...stripes])
    for (const [i, mat] of palette.entries()) {
      mat.clearcoat = high ? 1 : 0.85
      mat.clearcoatRoughness = high ? 0.085 : 0.21
      mat.roughness = high ? (i === 0 ? 0.25 : 0.22) : i === 0 ? 0.32 : FINISHES[i].roughness
    }
  glass.metalness = high ? 0.72 : 0.47
  glass.roughness = high ? 0.065 : 0.12
}
