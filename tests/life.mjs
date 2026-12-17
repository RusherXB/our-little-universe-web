import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Object3D, Scene, Vector3 } from 'three'
import { fishRoutes, sampleFish } from '../src/aquatic.js'
import { grazingRoutes } from '../src/animals.js'
import { crabRuns, createWildlife } from '../src/wildlife.js'
import { createEffects } from '../src/effects.js'
import { BLOSSOM_POND, FIELDS, THERMALS, height, waterLevelAt } from '../src/island.js'

test('shoals stay inside their basins and jumps return to the same submerged path', () => {
  const routes = fishRoutes(height)
  const pose = new Object3D()
  const leaps = new Set()
  assert.ok(routes.length >= 70)
  for (const f of routes) {
    for (let i = 0; i < 480; i++) {
      const airborne = sampleFish(f, i / 16, false, pose)
      const { x, y, z } = pose.position
      assert.equal(waterLevelAt(x, z), f.level)
      assert.ok(y > height(x, z) + 0.18, 'fish must clear the bed at ' + [x, z])
      if (airborne) {
        assert.ok(f.period && y < f.level + 1.1)
        leaps.add(f.x < 0 ? 'lake' : 'lagoon')
      }
      if (f.period) sampleFish(f, i / 16, true, pose)
      assert.ok(pose.position.y <= f.level - 0.2)
    }
  }
  assert.equal(leaps.size, 2)
})

test('crabs stay on sand and grazing routes leave room for trees and roads', () => {
  const crabs = crabRuns(height)
  assert.ok(crabs.some((c) => c.x < -100 && c.z > 115 && c.z < 150))
  for (const c of crabs) {
    for (let i = -20; i <= 20; i++) {
      const y = height(c.x + (c.dx * i) / 20, c.z + (c.dz * i) / 20)
      assert.ok(y > 0 && y < 1.3, 'crab reached a beach edge at ' + [c.x, c.z])
    }
  }
  const trunk = { x: -94, z: -86, r: 1 }
  const routes = grazingRoutes(height, [trunk])
  for (const [x, z] of [
    [-95, -86],
    [-184, -146],
    [41, -119]
  ]) {
    assert.ok(routes.some((r) => Math.hypot(x - r.x, z - r.z) < 20))
  }
  assert.ok(routes.every((r) => Math.hypot(r.x - trunk.x, r.z - trunk.z) > 3))
})

test('day and night batches cull locally and all active duck families float on open water', () => {
  const scene = new Scene()
  const animate = createWildlife(scene, height)
  const ducks = scene.getObjectByName('Paddling mallards')
  const pose = new Matrix4(),
    point = new Vector3()
  for (const [x, z] of [
    [-57, 9],
    [106, 78],
    [170, -48],
    [24, -114]
  ]) {
    for (let t = 0; t < 45; t += 1.5) {
      animate(t, 1, { x, z, y: height(x, z) })
      assert.ok(ducks.count >= 2)
      for (let i = 0; i < ducks.count; i++) {
        ducks.getMatrixAt(i, pose)
        point.setFromMatrixPosition(pose)
        assert.ok(Math.abs(point.y - waterLevelAt(point.x, point.z)) < 0.025)
        assert.ok(height(point.x, point.z) < point.y - 0.15)
      }
    }
  }
  const field = FIELDS.find((f) => f.kind === 'lavender')
  const viewer = { x: field.x, z: field.z, y: height(field.x, field.z) }
  animate(46, 1, viewer)
  const insects = scene.getObjectByName('groundcover butterflies and bees')
  assert.ok(insects.visible && insects.geometry.drawRange.count > 0)
  assert.ok(insects.geometry.drawRange.count <= insects.geometry.attributes.position.count)
  assert.equal(ducks.visible, false)
  animate(47, 0, viewer)
  assert.equal(insects.visible, false)
  assert.equal(scene.getObjectByName('Circling gulls').visible, false)
  assert.equal(scene.getObjectByName('groundcover pollen and fireflies').visible, true)
})

test('raised pond ripples reset on teleport and updraft ribbons respect gliding and reduced motion', () => {
  const scene = new Scene()
  const hero = { tips: [new Object3D(), new Object3D()], pack: new Group() }
  const effects = createEffects(scene, null, hero, false)
  const pond = BLOSSOM_POND
  const motor = { position: new Vector3(pond.x, pond.waterY - 1.25, pond.z), swimming: true, speed: 2, heading: 0 }
  effects.update(1, 1, motor, true, false)
  const rings = scene.getObjectByName('groundcover ripples')
  assert.equal(rings.visible, true)
  assert.ok(Math.abs(rings.geometry.attributes.surface.getX(0) - pond.waterY) < 1e-5)
  effects.reset()
  assert.equal(rings.visible, false)
  assert.equal(scene.getObjectByName('groundcover dust').visible, false)
  const updraft = THERMALS[0]
  motor.position.set(updraft.x, updraft.base + 1, updraft.z)
  motor.swimming = false
  const ribbons = scene.getObjectByName('groundcover updraft ribbons')
  effects.update(2, 1, motor, false, false)
  assert.equal(ribbons.visible, false)
  motor.gliding = true
  effects.update(3, 1, motor, false, false)
  assert.equal(ribbons.visible, true)
  const reduced = new Scene()
  createEffects(reduced, null, hero, true).update(3, 1, motor, false, false)
  assert.equal(reduced.getObjectByName('groundcover updraft ribbons'), undefined)
})
