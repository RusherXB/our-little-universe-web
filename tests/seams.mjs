import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, LinearFilter, Raycaster, Scene, Vector3 } from 'three'
import { createWater, bathymetry, transmission, extinction } from '../src/water.js'
import { createContacts } from '../src/quality.js'
import { createIsland, height, SEA_FLOOR, BLOSSOM_POND, ORCHARD_POND } from '../src/island.js'

test('optical transmission decreases continuously across 0–24 m at normal and grazing incidence', () => {
  assert.ok(extinction[0] > extinction[1] && extinction[1] > extinction[2] && extinction[2] > 0)
  for (const cosine of [1, 0.65, 0.15]) {
    for (const channel of [0, 1, 2]) {
      let last = transmission(0, cosine, channel)
      assert.ok(last > 0 && last < 1)
      for (let i = 1; i <= 24000; i++) {
        const next = transmission(i / 1000, cosine, channel)
        assert.ok(next > 0 && next < last && last - next < 0.002)
        last = next
      }
    }
  }
})

test('filtered bathymetry keeps the lake and orchard shelf free of abrupt submerged steps', () => {
  const bed = bathymetry(height)
  assert.equal(bed.magFilter, LinearFilter)
  assert.equal(bed.minFilter, LinearFilter)
  for (const [left, right, top, bottom] of [[-96, 0, -40, 38], [5, 100, -230, -135]]) {
    let deepest = 0
    for (let z = top; z < bottom; z++) {
      for (let x = left; x < right; x++) {
        const y = height(x, z)
        deepest = Math.min(deepest, y)
        for (const other of [height(x + 1, z), height(x, z + 1)]) {
          if (Math.max(y, other) < -2.8)
            assert.ok(Math.abs(y - other) < 0.55, `shelf step at ${x}, ${z}`)
        }
      }
    }
    assert.ok(deepest < -6.5)
  }
  bed.dispose()
})

test('one sea plane covers Heartstone and each spring has one distinct raised water surface', () => {
  const scene = new Scene()
  const sea = createWater(scene, {}, height, createContacts())
  scene.updateMatrixWorld()
  const ray = new Raycaster()
  const surfacesAt = (x, z) => {
    ray.set(new Vector3(x, 100, z), new Vector3(0, -1, 0))
    return [...new Set(ray.intersectObjects(scene.children).map(hit => hit.object))]
  }
  for (const [x, z] of [[-26, 4], [-47, -17], [-61, 18], [97, 80]]) {
    assert.deepEqual(surfacesAt(x, z), [sea])
  }
  for (const p of [BLOSSOM_POND, ORCHARD_POND]) {
    const hits = surfacesAt(p.x, p.z)
    assert.equal(hits.length, 2)
    assert.equal(hits[0].position.y, p.waterY)
    assert.equal(hits[1], sea)
  }
  assert.equal(sea.position.y, 0)
})

test('the solid abyssal floor closes deep cells and extends to the ocean bounds', () => {
  const scene = new Scene()
  createIsland(scene)
  const sea = createWater(scene, {}, height, createContacts())
  const floor = scene.getObjectByName('Abyssal floor')
  assert.ok(SEA_FLOOR < -20 && floor.position.y < SEA_FLOOR)
  assert.ok(floor.material.depthWrite && !floor.material.transparent)
  const waterBounds = new Box3().setFromObject(sea)
  const floorBounds = new Box3().setFromObject(floor)
  for (const axis of ['x', 'z']) {
    assert.ok(floorBounds.min[axis] <= waterBounds.min[axis] && floorBounds.max[axis] >= waterBounds.max[axis])
  }
  const terrain = scene.getObjectByName('West Inlet').geometry
  const y = terrain.attributes.position
  const indices = terrain.index.array
  let deep = 0
  for (let i = 0; i < indices.length; i += 3) {
    if (Math.max(y.getY(indices[i]), y.getY(indices[i + 1]), y.getY(indices[i + 2])) < -6.5) deep++
  }
  assert.ok(deep > 0, 'deep terrain triangles must survive mesh generation')
})
