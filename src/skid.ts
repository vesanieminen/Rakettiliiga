import * as T from 'three'
import { surface } from './physics'

const sprite = new T.PlaneGeometry(2, 2)
const capacity = 64
const lifetime = 0.38

// One draw per sliding car. Billboards use world-space contact points so the
// smoke stays over the road and faces each split-screen camera independently.
export function makeSkid(root: T.Group) {
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(sprite.index)
  geometry.setAttribute('position', sprite.attributes.position)
  const attribute = () =>
    new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage)
  const source = attribute()
  const drift = attribute()
  geometry.setAttribute('source', source)
  geometry.setAttribute('drift', drift)
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { clock, lifetime: { value: lifetime } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 source, drift;
      uniform float clock, lifetime;
      varying vec4 mist;
      void main() {
        float age = clock - source.w;
        if (age >= lifetime) {
          gl_Position = vec4(0., 0., 2., 1.);
          return;
        }
        float t = clamp(age / lifetime, 0., 1.);
        float seed = dot(source.xyz, vec3(7.1, 3.4, 5.2));
        float radius = .14 + (.54 + .10 * sin(seed)) * sqrt(t);
        vec4 view = viewMatrix * vec4(source.xyz + age * drift.xyz, 1.);
        view.xy += radius * position.xy;
        float opacity = drift.w * (1. - t) * (1. - t) * smoothstep(.5, 2., -view.z);
        mist = vec4(position.xy, seed + 3. * t, opacity);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec4 mist;
      void main() {
        vec2 p = mist.xy;
        vec2 curl = sin(6. * p.yx + mist.z) + .5 * sin(13. * p.xy - mist.z);
        float fade = 1. - smoothstep(.02, .94, length(p + .09 * curl));
        gl_FragColor = vec4(.66, .72, .76, .27 * fade * mist.w);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  root.add(mesh)

  const previous = [new T.Vector3(), new T.Vector3()]
  const last = new T.Vector3()
  const wheel = new T.Vector3()
  const point = new T.Vector3()
  const velocity = new T.Vector3()
  let write = 0
  let quiet = 0
  let emitting = false

  function reset() {
    mesh.visible = emitting = false
    clock.value = write = quiet = geometry.instanceCount = 0
  }
  reset()

  function update(dt: number, speed: number, axle: T.Vector3, skid?: number) {
    // Omitted during menu previews and camera cuts. Respawns can also move
    // the car farther than it could have driven since the preceding frame.
    if (skid === undefined || dt > 0.2) return reset()
    if (mesh.visible && last.distanceToSquared(root.position) > (40 * dt + 1) ** 2) reset()
    const power = T.MathUtils.clamp(skid, 0, 1)
    if (!mesh.visible && !power) return
    last.copy(root.position)
    clock.value += dt
    if (!power) {
      emitting = false
      quiet += dt
      if (quiet >= lifetime) reset()
      return
    }

    mesh.visible = true
    quiet = 0
    const first = write
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      wheel.set(side * axle.x, -0.83, axle.z + Math.sign(speed) * 0.15)
      wheel.applyQuaternion(root.quaternion).add(root.position)
      const start = previous[i]
      if (!emitting) start.copy(wheel)
      // Fill gaps between frames without making the trail denser at high FPS.
      const gap = start.distanceTo(wheel)
      if (emitting && gap < 0.2) continue
      const count = T.MathUtils.clamp(Math.round(gap / 0.28), 1, 12)
      for (let j = 1; j <= count; j++) {
        const t = j / count
        point.lerpVectors(start, wheel, t)
        const { normal, distance } = surface(point)
        point.addScaledVector(normal, 0.11 - distance)
        velocity.set(side * 0.47, 0, -speed * 0.025).applyQuaternion(root.quaternion)
        velocity.projectOnPlane(normal).addScaledVector(normal, 1.25)
        source.setXYZW(write, point.x, point.y, point.z, clock.value - (1 - t) * dt)
        drift.setXYZW(write, velocity.x, velocity.y, velocity.z, power)
        write = (write + 1) % capacity
        geometry.instanceCount = Math.min(geometry.instanceCount + 1, capacity)
      }
      start.copy(wheel)
    }
    emitting = true
    if (write !== first) source.needsUpdate = drift.needsUpdate = true
  }
  return { update, reset }
}
