import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Mesh, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VEHICLES } from '../src/vehicle.ts'

test('rotating wheel geometry stays within the tread on every car', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  for (const { file } of VEHICLES) {
    const bytes = await readFile(new URL('../public/models/' + file + '.glb', import.meta.url))
    const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, '')
    scene.updateMatrixWorld(true)
    for (const axle of ['Front', 'Rear'])
      for (const side of ['L', 'R']) {
        const name = axle + side
        const hub = scene.getObjectByName(name)
        assert.ok(hub, file + ' missing ' + name)
        const local = hub.matrixWorld.clone().invert()
        const point = new Vector3()
        const radius = hub.position.y + 0.83
        const sectors = new Set<number>()
        hub.traverse((part) => {
          if (!(part instanceof Mesh)) return
          const vertices = part.geometry.getAttribute('position')
          for (let i = 0; i < vertices.count; i++) {
            point.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld).applyMatrix4(local)
            // Distance to the spin axis is invariant through a full revolution.
            // Allow for tread, mesh quantisation and the ground clearance.
            const reach = Math.hypot(point.y, point.z)
            assert.ok(reach <= radius + 0.004, file + ' ' + name + ' spins outside its tyre')
            if (reach > radius - 0.018)
              sectors.add((Math.round((Math.atan2(point.y, point.z) * 8) / Math.PI) + 16) % 16)
          }
        })
        assert.equal(sectors.size, 16, file + ' incomplete tyre on ' + name)
        if (axle === 'Front' && ['juniper', 'roadster', 'modelx'].includes(file)) {
          const brake = scene.getObjectByName('Caliper' + side)
          assert.ok(
            brake && brake.parent === hub.parent && brake.position.distanceTo(hub.position) < 0.001,
            file + ' caliper must steer separately at the front hub',
          )
        }
      }
  }
})
