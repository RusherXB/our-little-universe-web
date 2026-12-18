import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as T from 'three'
import { createEventBus } from '../src/engine/events.js'
import { createAssetCache } from '../src/engine/assets.js'
import { createOverlayBridge, MAX_FLOATS } from '../src/engine/overlay.js'
import { listPrefabs } from '../src/engine/registry.js'
import {
  DRAFT_STORAGE_KEY,
  validateManifest,
  serializeManifest,
  parseManifest,
  saveDraft,
  loadDraft,
  clearDraft
} from '../src/engine/storage.js'
import { COMMAND_STACK_CAP, MANIFEST_SCHEMA, createEmptyManifest } from '../src/engine/contract.js'
import { createStudioHost } from '../src/engine/studioHost.js'
import { listPresets } from '../src/data/manifests/presets.js'
import { collectLanternSources } from '../src/world/weather.js'

// 1. Event bus pub/sub, once, off, clear
{
  const bus = createEventBus()
  const log = []
  const offA = bus.on('ping', (v) => log.push(`a:${v}`))
  bus.once('ping', (v) => log.push(`once:${v}`))
  bus.emit('ping', 1)
  bus.emit('ping', 2)
  assert.deepEqual(log, ['a:1', 'once:1', 'a:2'])
  offA()
  bus.emit('ping', 3)
  assert.deepEqual(log, ['a:1', 'once:1', 'a:2'])
  bus.on('ping', (v) => log.push(`b:${v}`))
  bus.clear()
  bus.emit('ping', 4)
  assert.deepEqual(log, ['a:1', 'once:1', 'a:2'])
}

// 2. Asset cache ref-counting & shared protection
{
  const cache = createAssetCache()
  let disposed = 0
  const mat = { dispose: () => { disposed += 1 } }
  const m1 = cache.acquire('prop:test:mat', () => mat)
  const m2 = cache.acquire('prop:test:mat', () => ({ dispose: () => { throw new Error('must not recreate') } }))
  assert.equal(m1, m2)
  assert.equal(cache.isManaged(mat), true)
  assert.equal(cache.release('prop:test:mat'), false)
  assert.equal(disposed, 0)
  assert.equal(cache.isManaged(mat), true)
  assert.equal(cache.release('prop:test:mat'), true)
  assert.equal(disposed, 1)
  assert.equal(cache.isManaged(mat), false)

  let sharedDisposed = 0
  const atlas = { dispose: () => { sharedDisposed += 1 } }
  cache.trackShared('prop:atlas', atlas)
  assert.equal(cache.isManaged(atlas), true)
  assert.equal(cache.release('prop:atlas'), false)
  assert.equal(sharedDisposed, 0)
  assert.equal(cache.disposeUnused(), 1)
  assert.equal(sharedDisposed, 1)
  assert.equal(cache.isManaged(atlas), false)
}

// 3. Storage schema validation, corrupt JSON rejection, export/import round-trip
{
  const mem = new Map()
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  }

  assert.equal(parseManifest('{not-valid-json').ok, false)
  assert.equal(validateManifest({ schema: 'wrong.v0', version: 1 }).ok, false)
  assert.equal(validateManifest({ schema: MANIFEST_SCHEMA, version: 99 }).ok, false)

  const manifest = createEmptyManifest()
  manifest.atmosphere.exposure = 1.35
  manifest.water.extinctionR = 0.55
  manifest.placements.push({
    uid: 'placed:stone_lantern:1',
    prefabId: 'stone_lantern',
    islandId: 0,
    trs: { x: 2, y: 1, z: -3, rx: 0, ry: 0.5, rz: 0, sx: 1, sy: 1, sz: 1 }
  })
  const saved = saveDraft(manifest, mockStorage)
  assert.equal(saved.ok, true)
  assert.equal(mem.has(DRAFT_STORAGE_KEY), true)

  const loaded = loadDraft(mockStorage)
  assert.equal(loaded.ok, true)
  assert.equal(loaded.manifest.atmosphere.exposure, 1.35)
  assert.equal(loaded.manifest.placements.length, 1)

  const roundTrip = parseManifest(serializeManifest(loaded.manifest))
  assert.equal(roundTrip.ok, true)
  assert.equal(roundTrip.manifest.placements[0].prefabId, 'stone_lantern')

  clearDraft(mockStorage)
  assert.equal(mem.has(DRAFT_STORAGE_KEY), false)
}

// 4. All 6 atmosphere presets are finite with positive Beer-Lambert extinction
{
  const presets = listPresets()
  assert.equal(presets.length, 6)
  for (const p of presets) {
    assert.ok(p.gradient && p.gradient.includes('gradient'), `preset ${p.id} missing CSS gradient`)
    for (const [k, v] of Object.entries(p.atmosphere)) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${p.id}.atmosphere.${k} not finite`)
    }
    for (const [k, v] of Object.entries(p.water)) {
      assert.ok(Number.isFinite(v), `${p.id}.water.${k} not finite`)
    }
    assert.ok(p.water.extinctionR > 0 && p.water.extinctionG > 0 && p.water.extinctionB > 0)
  }
}

// 5. Prefab registry modelName entries match real GLBs on disk
{
  const propDir = path.resolve(process.cwd(), 'public/models/props')
  const prefabs = listPrefabs()
  assert.ok(prefabs.length >= 20)
  for (const p of prefabs) {
    if (!p.modelName) continue
    const glb = path.join(propDir, `${p.modelName}.glb`)
    assert.ok(fs.existsSync(glb), `Missing GLB for prefab ${p.id}: ${glb}`)
  }
}

// 6. Frostveil collectLanternSources matches stone_lantern:<part>, skips LanternGlass, handles InstancedMesh & dedupes
{
  const root = new T.Group()
  root.position.set(10, 0, 20)

  const exact = new T.Object3D()
  exact.name = 'stone_lantern'
  exact.position.set(0, 1, 0)
  root.add(exact)

  const partA = new T.Object3D()
  partA.name = 'stone_lantern:Base'
  partA.position.set(5, 2, 0)
  root.add(partA)

  const partB = new T.Object3D()
  partB.name = 'stone_lantern:Roof'
  partB.position.set(5.1, 2.8, 0.05) // same lantern XZ, must dedupe
  root.add(partB)

  const glassOnly = new T.Object3D()
  glassOnly.name = 'stone_lantern:LanternGlass'
  glassOnly.position.set(20, 2, 20)
  root.add(glassOnly)

  const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 2)
  im.name = 'stone_lantern:Body'
  const m = new T.Matrix4()
  m.makeTranslation(12, 3, -4)
  im.setMatrixAt(0, m)
  m.makeTranslation(-8, 4, 6)
  im.setMatrixAt(1, m)
  im.instanceMatrix.needsUpdate = true
  root.add(im)

  const sources = collectLanternSources(root)
  assert.equal(sources.length, 4, `expected 4 deduplicated lantern plumes, got ${sources.length}`)
  const hasInstanced0 = sources.some((s) => Math.abs(s.x - 22) < 0.01 && Math.abs(s.z - 16) < 0.01)
  const hasInstanced1 = sources.some((s) => Math.abs(s.x - 2) < 0.01 && Math.abs(s.z - 26) < 0.01)
  assert.ok(hasInstanced0 && hasInstanced1, 'InstancedMesh lantern matrices must transform through matrixWorld')
}

// 7. StudioHost command history undo/redo & cap = 60
{
  const scene = new T.Scene()
  const host = createStudioHost({
    scene,
    heightAt: () => 2.5,
    sky: { uniforms: {} },
    film: { uniforms: {} },
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  })
  assert.equal(host.getCommandState().canUndo, false)
  host.applyPreset('honey-sunset')
  assert.equal(host.getAtmosphere().presetId, 'honey-sunset')
  assert.equal(host.undo(), true)
  assert.equal(host.getAtmosphere().presetId, null)
  assert.equal(host.redo(), true)
  assert.equal(host.getAtmosphere().presetId, 'honey-sunset')

  // Placement + transform session + undo/redo
  const placed = host.placePrefab('cozy_pine', { x: 4, z: 6 })
  assert.ok(placed && Math.abs(placed.trs.y - 2.5) < 0.001)
  const before = host.getObjectTransform(placed.uid)
  const after = { ...before, x: 9, z: -2 }
  host.applyTransform(placed.uid, after, { recordUndo: false })
  host.commitTransformSession(placed.uid, before, after)
  assert.equal(host.getObjectTransform(placed.uid).x, 9)
  host.undo()
  assert.equal(host.getObjectTransform(placed.uid).x, 4)
  host.redo()
  assert.equal(host.getObjectTransform(placed.uid).x, 9)

  // Export/import round-trip
  const exported = host.exportManifest()
  assert.equal(host.importManifest(exported).ok, true)

  // Stack cap 60
  for (let i = 0; i < COMMAND_STACK_CAP + 25; i++) {
    host.setExposure(0.6 + (i % 100) * 0.01)
  }
  let undoCount = 0
  while (host.undo()) undoCount += 1
  assert.equal(undoCount, COMMAND_STACK_CAP)
}

// 8. Overlay bridge headless Node safety & MAX_FLOATS cap
{
  const bridge = createOverlayBridge()
  for (let i = 0; i < MAX_FLOATS + 15; i++) {
    bridge.spawnFloat({ position: { x: 0, y: 1, z: 0 }, value: String(i) })
  }
  assert.equal(bridge.activeCount(), MAX_FLOATS)
  bridge.clear()
  assert.equal(bridge.activeCount(), 0)
  assert.equal(bridge.poolCount(), MAX_FLOATS)
}

console.log('engine OK')
