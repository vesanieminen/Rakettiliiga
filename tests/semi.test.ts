import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Mesh, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

test('Semi wheel assemblies stay within their tyres through a full revolution at both distances', async () => {
  const file = await readFile(new URL('../public/models/semi.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(file).buffer, '')
  scene.updateMatrixWorld(true)

  for (const axle of ['Front', 'Middle', 'Rear']) {
    for (const side of ['L', 'R']) {
      const name = axle + side
      const near = scene.getObjectByName('near')?.getObjectByName(name)
      const far = scene.getObjectByName('far')?.getObjectByName(name + 'Far')
      assert.ok(near && far, `missing ${name} hub`)
      assert.ok(near.position.distanceTo(far.position) < 0.001)
      for (const hub of [near, far]) {
        const radius = hub.userData.wheelRadius
        assert.ok(Math.abs(radius - (hub.position.y + 0.83)) < 0.001, hub.name)
        const local = hub.matrixWorld.clone().invert()
        const point = new Vector3()
        let halfWidth = 0
        const tread = new Set<number>()
        hub.traverse((part) => {
          if (!(part instanceof Mesh)) return
          const vertices = part.geometry.getAttribute('position')
          for (let i = 0; i < vertices.count; i++) {
            point.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld).applyMatrix4(local)
            // A chassis triangle parented to the hub sweeps out a larger circle.
            const reach = Math.hypot(point.y, point.z)
            assert.ok(reach <= radius + 0.001, `${hub.name} spins outside its tyre`)
            if (Math.abs(reach - radius) < 0.001) {
              const sector = Math.round((Math.atan2(point.y, point.z) * 8) / Math.PI)
              tread.add((sector + 16) % 16)
              halfWidth = Math.max(halfWidth, Math.abs(point.x))
            }
          }
        })
        assert.equal(tread.size, 16, `${hub.name} is missing part of its tread`)
        assert.ok(halfWidth > 0.05 && halfWidth < 0.16)
        assert.equal(halfWidth > 0.12, axle !== 'Front', `${hub.name} should match the axle width`)
      }
    }
  }
})
