import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, Vector3 } from 'three'
import { bathymetry, transmission } from '../src/water.js'
import { actorField, qualityFor, presets } from '../src/quality.js'
import { createEffects } from '../src/effects.js'
import {
  footing,
  height,
  BRIDGE_SPECS,
  BLOSSOM_POND,
  ORCHARD_POND,
  SITE_PADS,
  GARDEN_STEPS,
  excludesPlanting,
  WORLD_HALF,
  RockBatch
} from '../src/island.js'
import { causticMap } from '../src/optics.js'

test('signed bathymetry matches the terrain at raised ponds and sea level', () => {
  const {
    image: { data, width }
  } = bathymetry(height)
  assert.equal(width, 2 * WORLD_HALF + 1)
  for (const [x, z] of [
    [170, -48],
    [24, -114],
    [95, 80],
    [-171, 241],
    [-55, -17],
    [-45, -258]
  ]) {
    assert.ok(Math.abs(data[(z + WORLD_HALF) * width + x + WORLD_HALF] - height(x, z)) < 1e-5)
  }
  assert.ok(transmission(0) > 0.97 && transmission(0) <= 1)
  assert.ok(transmission(2.4) > 0.7 && transmission(2.4) < transmission(0.3))
  assert.ok(transmission(3, 0.14) < transmission(3, 0.8))
  assert.equal(transmission(0, 0), 0)
  const map = causticMap(64)
  assert.ok(map.image.data.some((v) => v < 8) && map.image.data.some((v) => v > 235))
})

test('nearest actors win with fixed uniform storage and no stale footprints', () => {
  const field = actorField(3)
  const data = field.uniform.value
  field.begin({ x: 15, z: -1 })
  for (const x of [9, 18, 16, 37, 13]) field.add(x, 11, -1, 0.5)
  assert.deepEqual([...data], [16, 11, -1, 0.5, 13, 11, -1, 0.5, 18, 11, -1, 0.5])
  field.begin({ x: 30, z: 6 })
  assert.equal(field.uniform.value, data)
  assert.ok(data.every((v) => v === 0))
})

test('position triggers emit two independent pond heights and recycle droplets away from the traveler', () => {
  const scene = new Scene()
  const fx = createEffects(scene, null, { pack: new Group() }, true)
  const motor = { position: new Vector3(0, 20, 0), speed: 0 }
  fx.update(1, 1, motor, false, false)
  for (const p of [BLOSSOM_POND, ORCHARD_POND]) {
    fx.spawnBurst('water', p)
    fx.spawnRipple(p.x, p.z, 0.82)
  }
  fx.spawnBurst('petals', new Vector3(154, 11.8, -40))
  fx.update(1.05, 1, motor, false, false)
  const { surface, ripple } = scene.getObjectByName('groundcover ripples').geometry.attributes
  assert.equal(ripple.getX(0), 170)
  assert.ok(Math.abs(surface.getX(1) - ORCHARD_POND.waterY) < 0.001)
  assert.ok(Math.abs(surface.getX(0) - BLOSSOM_POND.waterY) < 0.001)
  const dust = scene.getObjectByName('groundcover dust')
  assert.equal(dust.visible, true)
  assert.ok(dust.instanceMatrix.array.every(Number.isFinite))
  fx.update(4, 1, motor, false, false)
  assert.equal(dust.visible, false)
})

test('tiers scale mirrors, shadow resolution, caustics, shafts and particles together', () => {
  const { cinematic, balanced, performance } = presets
  for (const key of ['reflection', 'shadow', 'caustics', 'density', 'shafts']) {
    assert.ok(cinematic[key] > balanced[key] && balanced[key] > performance[key], key)
  }
  assert.equal(cinematic.shadow, 4096)
  assert.equal(cinematic.reflection, 0.5)
  assert.equal(performance.reflection, 0)
  assert.equal(qualityFor('unknown'), cinematic)
})

test('shared building pads exclude planting and keep stone instances individually addressable', () => {
  for (const p of SITE_PADS) {
    assert.ok(excludesPlanting(p.x, p.z))
    assert.ok(Math.abs(height(p.x, p.z) - p.y) < 0.1, JSON.stringify(p))
  }
  const scene = new Scene(),
    rocks = new RockBatch()
  for (const r of [0.14, 0.19, 0.55, 2.7]) rocks.stone(7 * r, 0, 2, r, r)
  rocks.mesh(scene, 'coast')
  const layers = scene.getObjectByName('coast').children
  assert.equal(layers.length, 3)
  assert.ok(layers.every((m) => m.isInstancedMesh && m.count === m.userData.stones.length))
})

test('foley follows raised water, path stones, deck boards and every bridge material', () => {
  for (const b of BRIDGE_SPECS)
    assert.equal(
      footing({ x: (b.ax + b.bx) / 2, z: (b.az + b.bz) / 2, y: b.endYA + b.archRise }),
      b.timber ? 'wood' : 'stone',
      b.id
    )
  assert.equal(footing({ x: 90, y: 1.58, z: 68 }), 'wood')
  assert.equal(footing({ x: 170, y: 11, z: -48 }), 'water')
  for (const p of GARDEN_STEPS) assert.equal(footing({ ...p, y: height(p.x, p.z) + 0.03 }), 'stone')
})
