/**
 * StudioHost implementation fulfilling src/engine/contract.js.
 * Keeps Studio dormant until invoked (or until a saved manifest draft is loaded),
 * manages a 60-step undo/redo command stack, scene object selection/transforms,
 * grounded prefab placement, translucent ghost previews, camera bookmarks,
 * manifest import/export/draft persistence, and live perf telemetry.
 */

import * as T from 'three'
import {
  COMMAND_STACK_CAP,
  DEFAULT_ATMOSPHERE,
  DEFAULT_WATER,
  DEFAULT_CAMERA,
  clampAtmosphere,
  clampWater,
  clampTransform,
  clampParam,
  createEmptyManifest
} from './contract.js'
import { createEventBus } from './events.js'
import { assetCache } from './assets.js'
import { listPrefabs, getPrefab, createProceduralPrefab } from './registry.js'
import {
  serializeManifest,
  parseManifest,
  loadDraft as loadDraftFromStorage,
  saveDraft as saveDraftToStorage,
  clearDraft as clearDraftInStorage
} from './storage.js'
import { collectPerfSnapshot } from './runtime.js'
import { listPresets, getPreset } from '../data/manifests/presets.js'
import {
  captureObjectTrs,
  recordBaselineTrs,
  applyObjectTrs,
  revertManifestTransforms,
  applyManifestTransforms
} from '../data/manifests/overrides.js'
import { loadPropTemplate } from '../propsLoader.js'

const EXCLUDED_OBJECT_RE =
  /^(Continental shelf|Herb banks and shoals|Quaternius Stylized Nature|Mineral steam|Harvest leaf spray|Cascading spring|Sea spray|Impact foam|Lichen and wet granite|Coral ledges|Waterfall ledges|Mossy river stones|StraitWater|Spring-fed pond|Abyssal floor|West Inlet|groundcover\b|Shoal\b|studio:)/i

const _box = new T.Box3()
const _center = new T.Vector3()
const _dir = new T.Vector3()
const _target = new T.Vector3()

function formatLabel(rawName) {
  const base = String(rawName || 'Object').split(':')[0]
  return base
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function inferCategory(name) {
  const base = String(name || '').split(':')[0]
  const prefab = getPrefab(base)
  if (prefab) return prefab.category
  if (/lighthouse|cottage|windmill|portal|bridge/i.test(base)) return 'structures'
  if (/lantern|hearth|waystone|beacon|shard/i.test(base)) return 'lights'
  if (/tree|stump|log|grove/i.test(base)) return 'trees'
  if (/rock|arch|ruin|obelisk/i.test(base)) return 'rocks'
  return 'props'
}

export function createStudioHost(deps = {}) {
  const events = createEventBus()
  const assets = deps.assets || assetCache
  const getScene = () => deps.scene || null
  const getCamera = () => deps.camera || null
  const getRenderer = () => deps.renderer || null
  const getSky = () => deps.sky || null
  const getFilm = () => deps.film || null
  const getWorldRoot = () => (typeof deps.getWorldRoot === 'function' ? deps.getWorldRoot() : getScene())
  const getIslandId = () => (typeof deps.getIslandId === 'function' ? deps.getIslandId() : 0)
  const getIslandIdAt = (x, z) =>
    typeof deps.getIslandIdAt === 'function' ? deps.getIslandIdAt(x, z) : getIslandId()
  const getPlayerPos = () => (typeof deps.getPlayerPos === 'function' ? deps.getPlayerPos() : [0, 0, 0])
  const getQualityTier = () => (typeof deps.getQualityTier === 'function' ? deps.getQualityTier() : 'cinematic')
  const heightAt = (x, z) => (typeof deps.heightAt === 'function' ? deps.heightAt(x, z) : 0)
  const slopeAt = (x, z) => {
    if (typeof deps.slopeAt === 'function') return deps.slopeAt(x, z)
    const e = 0.5
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e)
    const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e)
    return Math.hypot(dx, dz)
  }
  const isWaterAt = (x, z) =>
    typeof deps.isWaterAt === 'function' ? Boolean(deps.isWaterAt(x, z)) : heightAt(x, z) < 0

  let atmosphere = { ...DEFAULT_ATMOSPHERE }
  let water = { ...DEFAULT_WATER }
  let cameraState = { ...DEFAULT_CAMERA }
  let studioActive = false
  let gizmoDragging = false
  let selectedId = null
  let transforms = {}
  let bookmarks = []
  const placements = new Map()
  const undoStack = []
  const redoStack = []
  let nextPlacementSeq = 1
  const cachedObjects = new Map()

  const placementGroup = new T.Group()
  placementGroup.name = 'studio:placements'

  function ensurePlacementGroup() {
    const scene = getScene()
    if (scene && placementGroup.parent !== scene) {
      scene.add(placementGroup)
    }
  }

  function notifyState(reason) {
    events.emit('stateChange', reason)
  }

  function pushCommand(cmd) {
    redoStack.length = 0
    undoStack.push(cmd)
    while (undoStack.length > COMMAND_STACK_CAP) {
      undoStack.shift()
    }
    notifyState('history')
  }

  function syncEnvironmentUniforms() {
    const sky = getSky()
    if (sky?.uniforms) {
      const u = sky.uniforms
      if (u.sunIntensityMult) u.sunIntensityMult.value = atmosphere.sunIntensity
      if (u.sunWarmth) u.sunWarmth.value = atmosphere.sunWarmth
      if (u.fogDensityMult) u.fogDensityMult.value = atmosphere.fogDensity
      if (u.dapple) u.dapple.value = atmosphere.dapple
      if (u.auroraBoost) u.auroraBoost.value = atmosphere.auroraBoost
      if (u.skyTint && u.skyTintMix) {
        if (atmosphere.skyTint) {
          u.skyTint.value.set(atmosphere.skyTint)
          u.skyTintMix.value = 0.65
        } else {
          u.skyTint.value.setRGB(1, 1, 1)
          u.skyTintMix.value = 0.0
        }
      }
      if (u.extinction) {
        u.extinction.value.set(water.extinctionR, water.extinctionG, water.extinctionB)
      }
      if (u.fresnelScale) u.fresnelScale.value = water.fresnelScale
      if (u.waveHeight) u.waveHeight.value = water.waveHeight
      if (u.foamIntensity) u.foamIntensity.value = water.foamIntensity
    }

    const film = getFilm()
    if (film?.uniforms) {
      for(const key of ['motionBlur','depthOfField','horizonBlur','focusMode','aperture','vibrance'])if(film.uniforms[key])film.uniforms[key].value=atmosphere[key]
      if (film.uniforms.contactAO) film.uniforms.contactAO.value = atmosphere.contactAO
      if (film.uniforms.sunShafts) film.uniforms.sunShafts.value = atmosphere.sunShafts
      if (film.uniforms.exposure) film.uniforms.exposure.value = atmosphere.exposure
      if (film.uniforms.bloomStrength) film.uniforms.bloomStrength.value = atmosphere.bloomStrength
      if (film.uniforms.bloomThreshold) film.uniforms.bloomThreshold.value = atmosphere.bloomThreshold
      if (film.uniforms.causticsGain) film.uniforms.causticsGain.value = water.causticsGain
    }

    deps.setTimeOfDay?.(atmosphere.timeOfDay)
  }

  function setAtmosphereState(next, reason = 'atmosphere') {
    atmosphere = clampAtmosphere(next, DEFAULT_ATMOSPHERE)
    syncEnvironmentUniforms()
    notifyState(reason)
    return { ...atmosphere }
  }

  function setWaterState(next, reason = 'water') {
    water = clampWater(next, DEFAULT_WATER)
    syncEnvironmentUniforms()
    notifyState(reason)
    return { ...water }
  }

  function applyAtmosphere(patch = {}, opts = {}) {
    const before = { ...atmosphere }
    const next = clampAtmosphere(patch, atmosphere)
    if (JSON.stringify(before) === JSON.stringify(next)) {
      return { ...atmosphere }
    }
    if (opts.recordUndo !== false) {
      pushCommand({
        label: opts.label || 'Atmosphere',
        undo: () => setAtmosphereState(before, 'atmosphere'),
        redo: () => setAtmosphereState(next, 'atmosphere')
      })
    }
    return setAtmosphereState(next, 'atmosphere')
  }

  function applyWaterParams(patch = {}, opts = {}) {
    const before = { ...water }
    const next = clampWater(patch, water)
    if (JSON.stringify(before) === JSON.stringify(next)) {
      return { ...water }
    }
    if (opts.recordUndo !== false) {
      pushCommand({
        label: opts.label || 'Water',
        undo: () => setWaterState(before, 'water'),
        redo: () => setWaterState(next, 'water')
      })
    }
    return setWaterState(next, 'water')
  }

  function setTimeOfDay(hours) {
    return applyAtmosphere({ timeOfDay: hours }, { label: 'Time of Day' })
  }

  function setExposure(val) {
    return applyAtmosphere({ exposure: val }, { label: 'Exposure' })
  }

  function setBloom(patch = {}) {
    const clean = {}
    if (patch.bloomStrength !== undefined) clean.bloomStrength = patch.bloomStrength
    if (patch.bloomThreshold !== undefined) clean.bloomThreshold = patch.bloomThreshold
    return applyAtmosphere(clean, { label: 'Bloom' })
  }

  function applyPreset(presetId) {
    const preset = getPreset(presetId)
    if (!preset) return null
    const beforeAtm = { ...atmosphere }
    const beforeWater = { ...water }
    const nextAtm = clampAtmosphere({ ...preset.atmosphere, presetId: preset.id }, DEFAULT_ATMOSPHERE)
    const nextWater = clampWater(preset.water, DEFAULT_WATER)

    pushCommand({
      label: `Preset: ${preset.label}`,
      undo: () => {
        atmosphere = { ...beforeAtm }
        water = { ...beforeWater }
        syncEnvironmentUniforms()
        notifyState('preset')
      },
      redo: () => {
        atmosphere = { ...nextAtm }
        water = { ...nextWater }
        syncEnvironmentUniforms()
        notifyState('preset')
      }
    })

    atmosphere = nextAtm
    water = nextWater
    syncEnvironmentUniforms()
    notifyState('preset')
    return { atmosphere: { ...atmosphere }, water: { ...water }, preset }
  }

  function isExcludedObject(obj) {
    if (!obj || obj === placementGroup) return true
    if (obj.userData?.studioExclude) return true
    const sky = getSky()
    if (sky && (obj === sky.sky || obj === sky.sea)) return true
    if (obj.isLight || obj.isCamera || obj.isPoints || obj.isSprite || obj.isLine || obj.isLineSegments || obj.isInstancedMesh) {
      return true
    }
    if (obj.name && EXCLUDED_OBJECT_RE.test(obj.name)) return true
    return false
  }

  function assignDeterministicId(obj, islandId, seenIds) {
    if (obj.userData?.__studioId) {
      seenIds.add(obj.userData.__studioId)
      return obj.userData.__studioId
    }
    const base = recordBaselineTrs(obj)
    const raw = obj.name || obj.children?.[0]?.name || 'landmark'
    const slug = raw.replace(/[^a-zA-Z0-9:_-]+/g, '_')
    const coord = `${Math.round(base.x * 10)}_${Math.round(base.z * 10)}`
    let candidate = `isle${islandId}:${slug}@${coord}`
    let n = 1
    while (seenIds.has(candidate)) {
      candidate = `isle${islandId}:${slug}@${coord}#${n++}`
    }
    seenIds.add(candidate)
    obj.userData.__studioId = candidate
    return candidate
  }

  function scanSceneObjects(includeAllIslands = false) {
    cachedObjects.clear()
    const list = []
    const seenIds = new Set()
    const activeIsland = getIslandId()

    for (const entry of placements.values()) {
      seenIds.add(entry.uid)
      const trs = captureObjectTrs(entry.object3D)
      entry.trs = trs
      const prefab = getPrefab(entry.prefabId)
      const record = {
        id: entry.uid,
        label: prefab?.label || formatLabel(entry.prefabId),
        kind: 'placement',
        category: prefab?.category || inferCategory(entry.prefabId),
        islandId: entry.islandId,
        placed: true,
        prefabId: entry.prefabId,
        trs,
        object3D: entry.object3D
      }
      cachedObjects.set(entry.uid, record)
      list.push(record)
    }

    const root = getWorldRoot()
    if (!root) return list

    const collectFromContainer = (container, islandId) => {
      for (const child of container.children) {
        if (isExcludedObject(child)) continue
        if (child.isGroup && child.children.length === 0 && !child.name) continue
        if (!child.isGroup && !child.isMesh) continue
        // Skip empty helper groups that carry no visible geometry and aren't named props
        if (child.isGroup && !child.name) {
          let hasMesh = false
          child.traverse((sub) => {
            if (sub.isMesh) hasMesh = true
          })
          if (!hasMesh) continue
        }
        const id = assignDeterministicId(child, islandId, seenIds)
        const trs = captureObjectTrs(child)
        const rawName = child.name || 'landmark'
        const prefabMatch = getPrefab(rawName.split(':')[0])
        const record = {
          id,
          label: prefabMatch ? prefabMatch.label : formatLabel(rawName),
          kind: 'prop',
          category: inferCategory(rawName),
          islandId,
          placed: false,
          prefabId: prefabMatch?.id,
          trs,
          object3D: child
        }
        cachedObjects.set(id, record)
        list.push(record)
      }
    }

    const hasIslandContainers = root.children.some((c) => c.userData && c.userData.islandId !== undefined)
    if (hasIslandContainers) {
      for (const child of root.children) {
        const islandId = child.userData?.islandId
        if (islandId !== undefined) {
          if (includeAllIslands || islandId === activeIsland) {
            collectFromContainer(child, islandId)
          }
        } else if (includeAllIslands || activeIsland === 0) {
          // Top-level props attached directly to land (like Haven training_dummy)
          if (!isExcludedObject(child) && (child.isGroup || child.isMesh)) {
            const id = assignDeterministicId(child, 0, seenIds)
            const trs = captureObjectTrs(child)
            const rawName = child.name || 'prop'
            const prefabMatch = getPrefab(rawName.split(':')[0])
            const record = {
              id,
              label: prefabMatch ? prefabMatch.label : formatLabel(rawName),
              kind: 'prop',
              category: inferCategory(rawName),
              islandId: 0,
              placed: false,
              prefabId: prefabMatch?.id,
              trs,
              object3D: child
            }
            cachedObjects.set(id, record)
            list.push(record)
          }
        }
      }
    } else {
      collectFromContainer(root, activeIsland)
    }

    return list
  }

  function findObjectRecord(id) {
    if (!id) return null
    if (cachedObjects.has(id)) {
      const rec = cachedObjects.get(id)
      if (rec.object3D && (rec.placed ? placements.has(id) : rec.object3D.parent)) {
        return rec
      }
    }
    scanSceneObjects(true)
    return cachedObjects.get(id) || null
  }

  function getSelectableObjects() {
    return scanSceneObjects(false).map(({ object3D, ...summary }) => summary)
  }

  function getSelectedId() {
    return selectedId
  }

  function selectObject(id) {
    if (id === null || id === undefined || id === '') {
      if (selectedId !== null) {
        selectedId = null
        events.emit('selectChange', null)
      }
      return null
    }
    const rec = findObjectRecord(id)
    if (!rec) return null
    selectedId = rec.id
    events.emit('selectChange', selectedId)
    const { object3D, ...summary } = rec
    return { ...summary, trs: captureObjectTrs(object3D) }
  }

  function getObject3D(id) {
    return findObjectRecord(id)?.object3D || null
  }

  function getObjectTransform(id) {
    const obj = getObject3D(id)
    return obj ? captureObjectTrs(obj) : null
  }

  function setObjectTrsDirect(id, trs) {
    const rec = findObjectRecord(id)
    if (!rec) return false
    applyObjectTrs(rec.object3D, trs)
    const snapped = captureObjectTrs(rec.object3D)
    rec.trs = snapped
    if (rec.placed) {
      const p = placements.get(id)
      if (p) p.trs = snapped
    } else {
      transforms[id] = snapped
    }
    return true
  }

  function applyTransform(id, trs, opts = {}) {
    const rec = findObjectRecord(id)
    if (!rec) return false
    const before = opts.beforeTrs ? clampTransform(opts.beforeTrs) : captureObjectTrs(rec.object3D)
    const next = clampTransform(trs, before)
    setObjectTrsDirect(id, next)
    if (opts.recordUndo) {
      pushCommand({
        label: `Transform ${rec.label}`,
        undo: () => {
          setObjectTrsDirect(id, before)
          notifyState('transform')
        },
        redo: () => {
          setObjectTrsDirect(id, next)
          notifyState('transform')
        }
      })
    }
    notifyState('transform')
    return true
  }

  function commitTransformSession(id, beforeTrs, afterTrs) {
    const rec = findObjectRecord(id)
    if (!rec) return
    const before = clampTransform(beforeTrs)
    const after = clampTransform(afterTrs, captureObjectTrs(rec.object3D))
    if (JSON.stringify(before) === JSON.stringify(after)) return
    setObjectTrsDirect(id, after)
    pushCommand({
      label: `Transform ${rec.label}`,
      undo: () => {
        setObjectTrsDirect(id, before)
        notifyState('transform')
      },
      redo: () => {
        setObjectTrsDirect(id, after)
        notifyState('transform')
      }
    })
    notifyState('transform')
  }

  function focusObject(id) {
    const obj = getObject3D(id)
    if (!obj) return false
    const cam = getCamera()
    obj.updateMatrixWorld(true)
    _box.setFromObject(obj)
    if (_box.isEmpty()) {
      obj.getWorldPosition(_center)
    } else {
      _box.getCenter(_center)
    }
    const size = _box.isEmpty() ? 2 : Math.max(1.5, _box.getBoundingSphere(new T.Sphere()).radius * 2.2)
    if (cam) {
      const dist = Math.max(4, size * 1.45)
      cam.position.set(_center.x + dist * 0.65, _center.y + dist * 0.45, _center.z + dist * 0.65)
      cam.lookAt(_center)
      cam.updateMatrixWorld()
    }
    studioActive = true
    deps.onFocusObject?.([_center.x, _center.y, _center.z], obj)
    notifyState('camera')
    return true
  }

  function populateMountMesh(mount, prefab) {
    const q = getQualityTier()
    const allowShadows = q !== 'performance'
    if (prefab.modelName) {
      loadPropTemplate(prefab.modelName).then((parts) => {
        if (!parts || !parts.length || mount.userData.__studioDisposed) return
        for (const part of parts) {
          const m = new T.Mesh(part.geo, part.mat)
          m.castShadow = allowShadows && part.castShadow
          m.receiveShadow = allowShadows
          m.name = `${prefab.modelName}:${part.name}`
          mount.add(m)
        }
      })
    } else {
      const proc = createProceduralPrefab(prefab.id)
      if (proc) {
        proc.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = allowShadows
            c.receiveShadow = allowShadows
          }
        })
        mount.add(proc)
      }
    }
  }

  function disposeMount(mount) {
    mount.userData.__studioDisposed = true
    mount.removeFromParent()
    mount.traverse((m) => {
      if (m.geometry && !assets.isManaged(m.geometry)) m.geometry.dispose()
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => {
          if (mat && !assets.isManaged(mat)) mat.dispose()
        })
      } else if (m.material && !assets.isManaged(m.material)) {
        m.material.dispose()
      }
    })
  }

  function createPlacementInternal(prefab, trs, uid, islandId) {
    ensurePlacementGroup()
    const mount = new T.Group()
    mount.name = prefab.id
    mount.userData.studioUid = uid
    mount.userData.__studioId = uid
    mount.userData.studioPlaced = true
    mount.userData.prefabId = prefab.id
    mount.userData.islandId = islandId
    mount.position.set(trs.x, trs.y, trs.z)
    mount.rotation.set(trs.rx, trs.ry, trs.rz)
    mount.scale.set(trs.sx, trs.sy, trs.sz)
    placementGroup.add(mount)
    populateMountMesh(mount, prefab)

    const record = {
      uid,
      id: uid,
      prefabId: prefab.id,
      label: prefab.label,
      kind: 'placement',
      category: prefab.category,
      islandId,
      placed: true,
      trs: { ...trs },
      object3D: mount
    }
    placements.set(uid, record)
    cachedObjects.set(uid, record)
    return record
  }

  function deletePlacementInternal(uid) {
    const existing = placements.get(uid)
    if (!existing) return false
    placements.delete(uid)
    cachedObjects.delete(uid)
    disposeMount(existing.object3D)
    if (selectedId === uid) {
      selectedId = null
      events.emit('selectChange', null)
    }
    return true
  }

  function placePrefab(prefabId, trs = {}, opts = {}) {
    const prefab = getPrefab(prefabId)
    if (!prefab) return null
    const rawX = Number.isFinite(Number(trs?.x)) ? Number(trs.x) : 0
    const rawZ = Number.isFinite(Number(trs?.z)) ? Number(trs.z) : 0
    const rawY =
      trs?.y !== undefined && trs?.y !== null && Number.isFinite(Number(trs.y))
        ? Number(trs.y)
        : heightAt(rawX, rawZ)
    const fallback = {
      x: rawX,
      y: rawY,
      z: rawZ,
      rx: 0,
      ry: 0,
      rz: 0,
      sx: prefab.defaultScale,
      sy: prefab.defaultScale,
      sz: prefab.defaultScale
    }
    const clamped = clampTransform({ ...trs, x: rawX, y: rawY, z: rawZ }, fallback)
    const uid = opts.uid || `placed:${prefab.id}:${nextPlacementSeq++}`
    const matchSeq = /placed:[^:]+:(\d+)$/.exec(uid)
    if (matchSeq) nextPlacementSeq = Math.max(nextPlacementSeq, Number(matchSeq[1]) + 1)
    const islandId = Number.isFinite(Number(opts.islandId))
      ? Number(opts.islandId)
      : getIslandIdAt(clamped.x, clamped.z)

    const record = createPlacementInternal(prefab, clamped, uid, islandId)
    if (opts.recordUndo !== false) {
      pushCommand({
        label: `Place ${prefab.label}`,
        undo: () => {
          deletePlacementInternal(uid)
          notifyState('place')
        },
        redo: () => {
          createPlacementInternal(prefab, clamped, uid, islandId)
          notifyState('place')
        }
      })
    }
    notifyState('place')
    const { object3D, ...summary } = record
    return { ...summary, object3D }
  }

  function removePlacement(uid, opts = {}) {
    const existing = placements.get(uid)
    if (!existing) return false
    const prefab = getPrefab(existing.prefabId)
    const snapshot = {
      uid: existing.uid,
      prefabId: existing.prefabId,
      islandId: existing.islandId,
      trs: captureObjectTrs(existing.object3D)
    }
    deletePlacementInternal(uid)
    if (opts.recordUndo !== false && prefab) {
      pushCommand({
        label: `Remove ${prefab.label}`,
        undo: () => {
          createPlacementInternal(prefab, snapshot.trs, snapshot.uid, snapshot.islandId)
          notifyState('place')
        },
        redo: () => {
          deletePlacementInternal(snapshot.uid)
          notifyState('place')
        }
      })
    }
    notifyState('place')
    return true
  }

  function duplicateSelection() {
    if (!selectedId) return null
    const rec = findObjectRecord(selectedId)
    if (!rec) return null
    const prefabId = rec.prefabId || (getPrefab(rec.label.toLowerCase().replace(/\s+/g, '_'))?.id ?? null)
    if (!prefabId || !getPrefab(prefabId)) return null
    const trs = captureObjectTrs(rec.object3D)
    const nextX = trs.x + 1.5
    const nextZ = trs.z + 1.5
    const created = placePrefab(prefabId, {
      ...trs,
      x: nextX,
      z: nextZ,
      y: heightAt(nextX, nextZ)
    })
    if (created) selectObject(created.uid)
    return created
  }

  async function createGhostObject(prefabId) {
    const prefab = getPrefab(prefabId)
    if (!prefab) return null
    const ghost = new T.Group()
    ghost.name = `studio:ghost:${prefab.id}`
    ghost.userData.studioExclude = true
    const ghostMat = new T.MeshBasicMaterial({
      color: 0x7ef7e8,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    })
    const noopRaycast = () => {}
    ghost.raycast = noopRaycast

    if (prefab.modelName) {
      const parts = await loadPropTemplate(prefab.modelName)
      if (parts && parts.length) {
        for (const part of parts) {
          const m = new T.Mesh(part.geo, ghostMat)
          m.castShadow = false
          m.receiveShadow = false
          m.raycast = noopRaycast
          ghost.add(m)
        }
      } else {
        const placeholder = new T.Mesh(new T.BoxGeometry(prefab.radius, prefab.radius, prefab.radius), ghostMat)
        placeholder.castShadow = false
        placeholder.receiveShadow = false
        placeholder.raycast = noopRaycast
        ghost.add(placeholder)
      }
    } else {
      const proc = createProceduralPrefab(prefab.id, ghostMat)
      if (proc) {
        proc.traverse((c) => {
          c.castShadow = false
          c.receiveShadow = false
          c.raycast = noopRaycast
        })
        ghost.add(proc)
      }
    }
    return ghost
  }

  function getStudioCamera() {
    return { ...cameraState }
  }

  function setStudioCamera(patch = {}) {
    if (patch.fov !== undefined) {
      cameraState.fov = clampParam('fov', patch.fov, cameraState.fov)
      const cam = getCamera()
      if (cam) {
        cam.fov = cameraState.fov
        cam.updateProjectionMatrix?.()
      }
    }
    if (patch.hudHidden !== undefined) {
      cameraState.hudHidden = Boolean(patch.hudHidden)
      deps.setHudHidden?.(cameraState.hudHidden)
    }
    if (patch.cameraMode !== undefined && typeof patch.cameraMode === 'string') {
      cameraState.cameraMode = patch.cameraMode
      if (patch.cameraMode === 'game') studioActive = false
      else if (patch.cameraMode === 'free') studioActive = true
    }
    if (patch.active !== undefined) {
      studioActive = Boolean(patch.active)
    }
    deps.onCameraChange?.({ ...cameraState, studioActive })
    notifyState('camera')
    return { ...cameraState }
  }

  function saveCameraBookmark(name) {
    const cam = getCamera()
    const label = String(name || `View ${bookmarks.length + 1}`).trim()
    if (!label) return null
    let pos = [0, 6, 12]
    let target = [0, 2, 0]
    let fov = cameraState.fov
    if (cam) {
      pos = [cam.position.x, cam.position.y, cam.position.z]
      cam.getWorldDirection(_dir)
      _target.copy(cam.position).addScaledVector(_dir, 12)
      target = [_target.x, _target.y, _target.z]
      fov = clampParam('fov', cam.fov, cameraState.fov)
    }
    const entry = {
      name: label,
      pos,
      target,
      fov,
      islandId: getIslandId()
    }
    const idx = bookmarks.findIndex((b) => b.name === label)
    if (idx >= 0) bookmarks[idx] = entry
    else bookmarks.push(entry)
    notifyState('bookmarks')
    return { ...entry, pos: [...entry.pos], target: [...entry.target] }
  }

  function jumpCameraBookmark(name) {
    const bm = bookmarks.find((b) => b.name === name)
    if (!bm) return false
    const cam = getCamera()
    cameraState.fov = clampParam('fov', bm.fov, cameraState.fov)
    if (cam) {
      cam.position.set(bm.pos[0], bm.pos[1], bm.pos[2])
      cam.fov = cameraState.fov
      cam.lookAt(bm.target[0], bm.target[1], bm.target[2])
      cam.updateProjectionMatrix?.()
      cam.updateMatrixWorld?.()
    }
    studioActive = true
    deps.onJumpBookmark?.(bm)
    notifyState('camera')
    return true
  }

  function deleteCameraBookmark(name) {
    const idx = bookmarks.findIndex((b) => b.name === name)
    if (idx < 0) return false
    bookmarks.splice(idx, 1)
    notifyState('bookmarks')
    return true
  }

  function getCameraBookmarks() {
    return bookmarks.map((b) => ({ ...b, pos: [...b.pos], target: [...b.target] }))
  }

  function getCommandState() {
    return {
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      undoLabel: undoStack.at(-1)?.label ?? null,
      redoLabel: redoStack.at(-1)?.label ?? null
    }
  }

  function undo() {
    const cmd = undoStack.pop()
    if (!cmd) return false
    cmd.undo()
    redoStack.push(cmd)
    notifyState('undo')
    return true
  }

  function redo() {
    const cmd = redoStack.pop()
    if (!cmd) return false
    cmd.redo()
    undoStack.push(cmd)
    notifyState('redo')
    return true
  }

  function buildManifest() {
    const manifest = createEmptyManifest()
    manifest.atmosphere = { ...atmosphere }
    manifest.water = { ...water }
    manifest.transforms = {}
    for (const [id, trs] of Object.entries(transforms)) {
      manifest.transforms[id] = clampTransform(trs)
    }
    manifest.placements = [...placements.values()].map((p) => ({
      uid: p.uid,
      prefabId: p.prefabId,
      islandId: p.islandId,
      trs: captureObjectTrs(p.object3D)
    }))
    manifest.bookmarks = getCameraBookmarks()
    return manifest
  }

  function applyManifestData(manifest, { clearHistory = true } = {}) {
    // Revert prior transforms and placements first
    const root = getWorldRoot()
    if (root) revertManifestTransforms(root)
    for (const uid of [...placements.keys()]) {
      deletePlacementInternal(uid)
    }
    transforms = {}

    atmosphere = clampAtmosphere(manifest.atmosphere, DEFAULT_ATMOSPHERE)
    water = clampWater(manifest.water, DEFAULT_WATER)
    syncEnvironmentUniforms()

    transforms = { ...(manifest.transforms || {}) }
    applyWorldTransforms()

    for (const p of manifest.placements || []) {
      placePrefab(p.prefabId, p.trs, { uid: p.uid, islandId: p.islandId, recordUndo: false })
    }

    bookmarks = (manifest.bookmarks || []).map((b) => ({
      name: b.name,
      pos: b.pos.slice(0, 3),
      target: b.target.slice(0, 3),
      fov: clampParam('fov', b.fov, 56),
      islandId: Number.isFinite(Number(b.islandId)) ? Number(b.islandId) : 0
    }))

    if (clearHistory) {
      undoStack.length = 0
      redoStack.length = 0
    }
    notifyState('manifest')
  }

  function applyWorldTransforms() {
    const root = getWorldRoot()
    if (!root || !Object.keys(transforms).length) return 0
    // Ensure deterministic IDs exist across all islands before applying
    scanSceneObjects(true)
    return applyManifestTransforms(root, transforms, (obj) => obj.userData?.__studioId || null)
  }

  function exportManifest() {
    return serializeManifest(buildManifest())
  }

  function importManifest(json) {
    const parsed = parseManifest(json)
    if (!parsed.ok) return { ok: false, error: parsed.error }
    applyManifestData(parsed.manifest, { clearHistory: true })
    return { ok: true }
  }

  function saveDraft() {
    return saveDraftToStorage(buildManifest(), deps.storage)
  }

  function loadSavedDraft() {
    const res = loadDraftFromStorage(deps.storage)
    if (!res.ok || !res.manifest) return res
    applyManifestData(res.manifest, { clearHistory: true })
    return res
  }

  function resetDraft() {
    clearDraftInStorage(deps.storage)
    const empty = createEmptyManifest()
    applyManifestData(empty, { clearHistory: true })
    if (selectedId && !findObjectRecord(selectedId)) {
      selectedId = null
      events.emit('selectChange', null)
    }
    notifyState('reset')
  }

  function getPerfSnapshot() {
    const runtimeMetrics = deps.runtime?.metrics?.() || {}
    const stats = getFilm()?.lastRenderStats
    return collectPerfSnapshot(getRenderer(), {
      fps: runtimeMetrics.fps ?? 0,
      frameMs: runtimeMetrics.frameMs ?? 0,
      history: runtimeMetrics.history ?? [],
      calls: stats && stats.calls > 0 ? stats.calls : undefined,
      tris: stats && stats.triangles > 0 ? stats.triangles : undefined,
      cacheEntries: assets.stats().entries,
      islandId: getIslandId(),
      pos: getPlayerPos()
    })
  }

  async function captureScreenshot() {
    const renderer = getRenderer()
    const canvas = renderer?.domElement
    if (!canvas || typeof canvas.toDataURL !== 'function') return null
    if (typeof deps.drawFrame === 'function') {
      deps.drawFrame()
    } else if (getScene() && getCamera()) {
      renderer.render(getScene(), getCamera())
    }
    return canvas.toDataURL('image/png')
  }

  function setGizmoDragging(active) {
    gizmoDragging = Boolean(active)
  }

  function isGizmoDragging() {
    return gizmoDragging
  }

  function onSelectChange(cb) {
    return events.on('selectChange', cb)
  }

  function onStateChange(cb) {
    return events.on('stateChange', cb)
  }

  return {
    getAtmosphere: () => ({ ...atmosphere }),
    applyAtmosphere,
    getWaterParams: () => ({ ...water }),
    applyWaterParams,
    setTimeOfDay,
    setExposure,
    setBloom,
    getPresets: listPresets,
    applyPreset,
    getSelectableObjects,
    getSelectedId,
    selectObject,
    getObject3D,
    getObjectTransform,
    applyTransform,
    focusObject,
    commitTransformSession,
    getPrefabCatalog: listPrefabs,
    placePrefab,
    removePlacement,
    duplicateSelection,
    getPerfSnapshot,
    getStudioCamera,
    setStudioCamera,
    saveCameraBookmark,
    jumpCameraBookmark,
    deleteCameraBookmark,
    getCameraBookmarks,
    getCommandState,
    undo,
    redo,
    exportManifest,
    importManifest,
    saveDraft,
    loadSavedDraft,
    resetDraft,
    heightAt,
    slopeAt,
    isWaterAt,
    getScene,
    getCamera,
    getRenderer,
    setGizmoDragging,
    isGizmoDragging,
    onSelectChange,
    onStateChange,
    captureScreenshot,
    createGhostObject,
    // Internal lifecycle hooks used by main.js
    applyWorldTransforms,
    ensurePlacementGroup,
    isStudioCameraActive: () => studioActive && cameraState.cameraMode !== 'game',
    setStudioActive: (flag) => setStudioCamera({ active: Boolean(flag) })
  }
}
