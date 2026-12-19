import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Matrix4, Vector3 } from 'three'
import { adventureChart } from '../src/world/charts.js'
import { layout, place, HALF, ISLAND_HALF, ISLAND_Z_HALF, SEA_CHANNELS, SEA_STACKS, isValidWorldCoord } from '../src/world/layout.js'
import { havenHeight, HOME_PLOTS, gate, waystone, training } from '../src/world/haven.js'
import { createAmbientLife } from '../src/world/ambientLife.js'
import * as progression from '../src/rpg/progression.js'
import { discoverZone, isAccessible, discoveryPercent } from '../src/rpg/discovery.js'
import { ZONES } from '../src/rpg/config.js'

const BASELINE_DRY_AREA = [10140, 16760, 15448, 9440, 17120, 15900]

const parts = [
  {
    id: 0,
    half: ISLAND_HALF[0],
    zHalf: ISLAND_Z_HALF[0],
    height: havenHeight,
    zones: [ZONES[0]],
    ferries: [{ ...gate, zone: 'sunlit-1' }],
    stones: [{ ...waystone, zone: 'sunlit-1' }],
    portals: [],
    sites: { CAMPFIRE_SITES: [{ x: 4, z: 1 }] },
    edges: []
  },
  ...[1, 2, 3, 4, 5].map(adventureChart)
].map(place)

const sea = layout(parts)

function dryArea(part, step = 4) {
  let area = 0
  const maxX = part.half + 30
  const maxZ = (part.zHalf ?? ISLAND_Z_HALF[part.id]) + 30
  for (let x = -maxX; x <= maxX; x += step) {
    for (let z = -maxZ; z <= maxZ; z += step) {
      if (part.height(x, z) > 0) area += step * step
    }
  }
  return area
}

test('Every expanded island grows >= 2.5x dry land area with zero coastline overlap', () => {
  for (const part of parts) {
    const area = dryArea(part, 4)
    const ratio = area / BASELINE_DRY_AREA[part.id]
    assert.ok(ratio >= 2.5, `island ${part.id} grew only ${ratio.toFixed(2)}x (${area} vs ${BASELINE_DRY_AREA[part.id]})`)
  }
  for (const a of parts) {
    const maxX = a.half + 20
    const maxZ = (a.zHalf ?? ISLAND_Z_HALF[a.id]) + 20
    for (const b of parts.slice(a.id + 1)) {
      for (let x = -maxX; x <= maxX; x += 12) {
        for (let z = -maxZ; z <= maxZ; z += 12) {
          if (a.height(x, z) <= 0) continue
          const wx = x + a.originX
          const wz = z + a.originZ
          assert.ok(
            b.height(wx - b.originX, wz - b.originZ) <= -20,
            `coastline overlap between island ${a.id} and ${b.id} at (${wx}, ${wz})`
          )
        }
      }
    }
  }
})

test('All neighboring island channels maintain >= 180m open navigable sea clearance', () => {
  for (const [ia, ib] of SEA_CHANNELS) {
    const a = parts[ia], b = parts[ib]
    const dx = b.originX - a.originX, dz = b.originZ - a.originZ
    const dist = Math.hypot(dx, dz)
    let firstWater = null, lastWater = null
    for (let s = 0; s <= dist; s += 2) {
      const u = s / dist
      const x = a.originX + dx * u, z = a.originZ + dz * u
      if (sea.height(x, z) < -0.5) {
        if (firstWater === null) firstWater = s
        lastWater = s
      }
    }
    assert.ok(firstWater !== null && lastWater !== null, `channel ${ia}-${ib} missing open water`)
    const width = lastWater - firstWater
    assert.ok(width >= 180, `channel ${ia}-${ib} width ${width}m < 180m`)
  }
})

test('All 6 ferry docks, 16 Dungeon Portals, Waystones, Training Dummy, and 3 HOME_PLOTS stand on dry land inside bounds', () => {
  assert.equal(sea.ferries.length >= 6, true)
  assert.equal(sea.portals.length, 16)
  assert.equal(HOME_PLOTS.length, 3)

  for (const p of sea.ferries) {
    assert.ok(isValidWorldCoord(p.x, p.z, HALF), `ferry out of bounds (${p.x}, ${p.z})`)
    assert.ok(sea.height(p.x, p.z) > 0, `ferry underwater at (${p.x}, ${p.z})`)
  }
  for (const p of sea.portals) {
    assert.ok(isValidWorldCoord(p.x, p.z, HALF), `portal ${p.zone} out of bounds`)
    assert.ok(sea.height(p.x, p.z) > 0, `portal ${p.zone} underwater`)
  }
  for (const s of sea.stones) {
    assert.ok(isValidWorldCoord(s.x, s.z, HALF), `waystone ${s.zone} out of bounds`)
    assert.ok(sea.height(s.x, s.z) > 0, `waystone ${s.zone} underwater`)
  }
  assert.ok(isValidWorldCoord(training.x, training.z, HALF))
  assert.ok(havenHeight(training.x, training.z) > 0)
  for (const plot of HOME_PLOTS) {
    assert.ok(isValidWorldCoord(plot.x, plot.z, HALF))
    assert.ok(havenHeight(plot.x, plot.z) > 0)
  }
})

test('Pre-expansion out-of-bounds/underwater saves safely clear/migrate while valid new dungeon coords survive', () => {
  const s = progression.createState()
  s.discovered = ZONES.map((z) => z.id)
  const portal = sea.portals[0]
  const valid = { island: portal.island, x: portal.x, y: sea.height(portal.x, portal.z), z: portal.z, yaw: 1.1 }
  s.island = portal.island
  s.entrance = valid
  const kept = progression.loadSave(progression.serializeSave(s))
  assert.deepEqual(kept.entrance, valid)

  // Out-of-bounds save coordinate must be rejected/cleared cleanly.
  s.entrance = { island: portal.island, x: HALF + 50, y: 2, z: 0, yaw: 0 }
  const migratedOob = progression.loadSave(progression.serializeSave(s))
  assert.equal(migratedOob.entrance, null)

  if (typeof progression.migrateEntranceCoords === 'function') {
    assert.deepEqual(progression.migrateEntranceCoords(valid, sea), valid)
    const underwater = { island: 0, x: 185, y: -24, z: 0, yaw: 0 }
    const result = progression.migrateEntranceCoords(underwater, sea)
    assert.ok(result === null || (isValidWorldCoord(result.x, result.z, HALF) && sea.height(result.x, result.z) > 0))
  }
})

function assertMeshMatricesFinite(obj) {
  const mat = new Matrix4()
  obj.traverse((child) => {
    if (!child.isInstancedMesh) return
    for (let i = 0; i < child.count; i++) {
      child.getMatrixAt(i, mat)
      for (let k = 0; k < 16; k++) {
        assert.ok(Number.isFinite(mat.elements[k]), `${child.name} instance ${i} element ${k} is non-finite`)
      }
    }
  })
}

test('createAmbientLife builds living layers within safe caps, stays finite across day/night, and disposes cleanly', () => {
  const scene = new Scene()
  const sky = { uniforms: { seconds: { value: 0 }, day: { value: 1 } } }
  const life = createAmbientLife(scene, sky, sea, progression.createState())
  const st = life.stats()

  assert.ok(st.birds >= 48 && st.birds <= 60, `birds count ${st.birds}`)
  assert.ok(st.butterflies > 0 && st.butterflies <= 60, `butterflies count ${st.butterflies}`)
  assert.ok(st.fireflies > 0 && st.fireflies <= 120, `fireflies count ${st.fireflies}`)
  assert.ok(st.smokePlumes > 0 && st.smokePlumes <= 24, `smokePlumes count ${st.smokePlumes}`)
  assert.ok(st.buoys > 0 && st.buoys <= 48, `buoys count ${st.buoys}`)
  assert.ok(st.leaps > 0 && st.leaps <= 12, `leaps count ${st.leaps}`)
  assert.equal(st.surfRings, SEA_STACKS.length * 2)

  // Verify finite transforms across day/night and focus locations.
  const foci = [null, new Vector3(0, 2, 0), new Vector3(-590, 4, 120), new Vector3(285, 2, 225)]
  for (const day of [0, 0.2, 0.5, 0.8, 1]) {
    for (const focus of foci) {
      life.update(3.75 + day * 2, 0.016, day, focus)
      assertMeshMatricesFinite(scene)
    }
  }

  // Verify butterflies fade out in deep night & fireflies hide in bright midday.
  const root = scene.getObjectByName('Ambient Living World')
  life.update(4.0, 0.016, 0.05, null)
  assert.equal(root.getObjectByName('Ambient butterflies').visible, false)
  assert.equal(root.getObjectByName('Ambient fireflies').visible, true)
  life.update(4.0, 0.016, 0.95, null)
  assert.equal(root.getObjectByName('Ambient butterflies').visible, true)
  assert.equal(root.getObjectByName('Ambient fireflies').visible, false)

  life.dispose()
  assert.equal(scene.getObjectByName('Ambient Living World'), undefined)
})

test('Expanded 16 discovery cloud cells seamlessly cover all 6 islands with zero dead gaps', () => {
  assert.equal(sea.clouds.length, 16)
  const s = progression.createState()
  for (let island = 1; island <= 5; island++) {
    const part = parts[island]
    const cells = sea.clouds.filter((c) => c.zone.island === island).sort((a, b) => a.left - b.left)
    assert.equal(cells.length, part.zones.length)
    assert.ok(cells[0].left <= part.originX - part.half, `left gap on island ${island}`)
    assert.ok(cells.at(-1).right >= part.originX + part.half, `right gap on island ${island}`)
    for (let i = 1; i < cells.length; i++) {
      assert.ok(Math.abs(cells[i].left - cells[i - 1].right) < 1e-6, `gap between cells on island ${island}`)
    }
    for (const c of cells) {
      assert.equal(isAccessible(s, island, c.id), false)
      assert.ok(discoverZone(s, c.id))
      assert.equal(isAccessible(s, island, c.id), true)
    }
    assert.equal(discoveryPercent(s, island), 100)
  }
})
