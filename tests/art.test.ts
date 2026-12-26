import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, ShaderMaterial, BufferGeometry, Scene, Triangle, Vector3 } from 'three'
import { panelGeometry } from '../src/ball.ts'
import { expansion, landmarks } from '../src/landmarks.ts'
import { halfWidth, height, line, back, post, bar } from '../src/goal.ts'
import { spawnBall } from '../src/physics.ts'

test('both ball meshes curve inwards at the seams and stay inside the physics sphere', () => {
  const radius = spawnBall().pos.y
  for (const high of [false, true]) {
    const ball = panelGeometry(high)
    const p = ball.getAttribute('position')
    const idx = ball.getIndex()!
    const triangle = new Triangle()
    const normal = new Vector3()
    let deepest = radius
    for (let i = 0; i < idx.count; i += 3) {
      triangle.setFromAttributeAndIndices(p, idx.getX(i), idx.getX(i + 1), idx.getX(i + 2))
      assert.ok(triangle.getNormal(normal).dot(triangle.a) > 0, 'outward winding')
    }
    for (let i = 0; i < p.count; i++) {
      const r = normal.fromBufferAttribute(p, i).length()
      assert.ok(r <= radius + 1e-6 && r >= radius - 0.024)
      deepest = Math.min(deepest, r)
    }
    assert.ok(deepest < radius - 0.015)
    ball.dispose()
  }
})

test('landmark triangles clear the walls, goal tunnels and ceiling in both modes', () => {
  const pitch = new Box3(new Vector3(-halfWidth, 0, -line), new Vector3(halfWidth, height, line))
  const goals = new Box3(new Vector3(-post, 0, -back), new Vector3(post, bar, back))
  const triangle = new Triangle()
  for (const high of [false, true])
    for (const [id, arena] of expansion.entries()) {
      const scene = new Scene()
      landmarks(scene, id, high)
      const solid = scene.children.find((o) => o instanceof Mesh && !o.material.transparent) as Mesh
      const p = solid.geometry.getAttribute('position')
      const indices = solid.geometry.getIndex()!
      for (let i = 0; i < indices.count; i += 3) {
        triangle.setFromAttributeAndIndices(p, indices.getX(i), indices.getX(i + 1), indices.getX(i + 2))
        if (triangle.intersectsBox(pitch) || triangle.intersectsBox(goals))
          assert.fail(arena.name + ' scenery intersects court near ' + triangle.a.toArray().join(', '))
      }
    }
})

test('Katsomo spectators wave, celebrate and settle in both detail modes', () => {
  for (const high of [false, true]) {
    const scene = new Scene()
    const animate = landmarks(scene, 0, high)!
    const fans = scene.getObjectByName('Katsomo crowd') as Mesh<BufferGeometry, ShaderMaterial>
    const { clock, cheer } = fans.material.uniforms
    animate(1, false, 1)
    assert.equal(clock.value, 1)
    assert.equal(cheer.value, 0)
    animate(1.3, true, 0.3)
    assert(cheer.value > 0.9)
    animate(3, false, 1.7)
    assert(cheer.value < 0.05)
  }
})

test('moving landmarks stay batched with fixed scenery in both graphics modes', () => {
  for (const high of [false, true]) {
    for (let id = 1; id < expansion.length; id++) {
      const scene = new Scene()
      landmarks(scene, id, high)
      const meshes = scene.children.filter((o) => o instanceof Mesh && !o.material.transparent) as Mesh[]
      assert.equal(meshes.length, 1, expansion[id].name)
      const geo = meshes[0].geometry
      const tags = geo.getAttribute('motion')
      assert.equal(tags.count, geo.getAttribute('position').count)
      const kinds = new Set<number>()
      for (let i = 0; i < tags.count; i++) kinds.add(tags.getX(i))
      assert(kinds.has(0) && kinds.has(1), expansion[id].name)
      if (id === 3) assert.equal(kinds.size, 4) // tunnel, kelp, fish and bubbles
    }
  }
})
