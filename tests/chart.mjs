import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { Vector3 } from 'three'
import { createGame } from '../src/game.js'
import { MAP_HALF, REGIONS, TELEPORT_SPOTS } from '../src/island.js'
import { mapToWorld, minimapToWorld, pixel, projectMinimap, placeLabel, regionAt } from '../src/map.js'

test('region markers and map clicks agree at all destinations, at the edges and after aerial panning', () => {
  const noop = () => {}
  const game = createGame(
    { render: noop },
    1.6,
    { update: noop, land: noop, jump: noop, glide: noop },
    { found: noop },
    true
  )
  const rect = { left: 31, top: 53, width: 427, height: 427 }
  for (const r of REGIONS) assert.equal(regionAt(r.x, r.z), r.name)
  game.setAerial(true)
  game.render(1 / 30, 'play', {})
  const camera = game.camera
  camera.updateMatrixWorld()
  for (const { x, z } of [...TELEPORT_SPOTS, { x: -MAP_HALF, z: MAP_HALF }, { x: MAP_HALF, z: -MAP_HALF }]) {
    const click = mapToWorld(31 + (pixel(x) * 427) / 720, 53 + (pixel(z) * 427) / 720, rect)
    const player = { x: x * 0.95, z: z * 0.95 }
    const [u, v] = projectMinimap(x, z, player, 427)
    const mini = minimapToWorld(31 + u, 53 + v, rect, player)
    const projected = new Vector3(x, Math.max(0, game.surface(x, z, 999)), z).project(camera)
    assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1)
    const aerial = game.raycastGroundAndWater(projected.x, projected.y)
    for (const p of [click, mini, aerial]) assert.ok(Math.hypot(p.x - x, p.z - z) < 0.01, JSON.stringify({ p, x, z }))
  }
  Object.assign(game.view.aerial, { panX: 179, panZ: -95, zoom: 242 })
  game.render(1 / 30, 'play', {})
  const target = game.raycastGroundAndWater(0, 0)
  assert.ok(Math.hypot(target.x - 179, target.z + 95) < 0.01)
})

test('crowded badges fit the screen or are culled without overlaps', () => {
  for (const width of [360, 720, 1440]) {
    const used = []
    for (const { name, x, z } of REGIONS)
      placeLabel(used, width / 2 + x / 2, 260 + z / 2, 9 * name.length + 20, 27, width, 560)
    assert.ok(used.length >= 5)
    for (const [i, a] of used.entries()) {
      assert.ok(a.left >= 0 && a.right <= width && a.top >= 0 && a.bottom <= 560)
      for (const b of used.slice(i + 1))
        assert.ok(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
    }
  }
})

test('all Blender props contain indexed geometry, UVs, normals and the current embedded atlas', () => {
  const atlas = readFileSync('blender/assets/stylized_atlas.jpg')
  const models = readdirSync('public/models/props').filter((f) => f.endsWith('.glb'))
  assert.ok(models.length >= 24)
  for (const file of models) {
    const data = readFileSync('public/models/props/' + file)
    assert.ok(existsSync('blender/assets/' + file.replace('.glb', '.blend')))
    assert.equal(data.subarray(0, 4).toString(), 'glTF')
    assert.equal(data.readUInt32LE(4), 2)
    assert.equal(data.readUInt32LE(8), data.length)
    const n = data.readUInt32LE(12)
    const gltf = JSON.parse(data.subarray(20, 20 + n))
    assert.ok(gltf.meshes.length > 0)
    const img = gltf.bufferViews[gltf.images[0].bufferView]
    const offset = 28 + n + (img.byteOffset || 0)
    assert.ok(data.subarray(offset, offset + img.byteLength).equals(atlas), file)
    for (const mesh of gltf.meshes)
      for (const p of mesh.primitives) {
        const count = gltf.accessors[p.indices].count
        assert.ok(count > 0 && count % 3 === 0)
        for (const a of ['POSITION', 'NORMAL', 'TEXCOORD_0']) assert.ok(gltf.accessors[p.attributes[a]].count > 0)
      }
  }
})
