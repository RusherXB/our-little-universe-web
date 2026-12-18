/**
 * Non-destructive manifest override merger and scene transform applicator/reverter.
 */

import * as T from 'three'
import {
  MANIFEST_SCHEMA,
  MANIFEST_VERSION,
  clampAtmosphere,
  clampWater,
  clampTransform,
  clampParam,
  createEmptyManifest
} from '../../engine/contract.js'

const _worldPos = new T.Vector3()
const _localPos = new T.Vector3()

export function captureObjectTrs(obj) {
  if (!obj) return clampTransform({})
  obj.updateMatrixWorld?.(true)
  if (obj.parent && obj.getWorldPosition) {
    obj.getWorldPosition(_worldPos)
  } else {
    _worldPos.copy(obj.position)
  }
  return clampTransform({
    x: _worldPos.x,
    y: _worldPos.y,
    z: _worldPos.z,
    rx: obj.rotation.x,
    ry: obj.rotation.y,
    rz: obj.rotation.z,
    sx: obj.scale.x,
    sy: obj.scale.y,
    sz: obj.scale.z
  })
}

export function recordBaselineTrs(obj) {
  if (!obj) return null
  if (!obj.userData) obj.userData = {}
  if (!obj.userData.__studioBaseTrs) {
    obj.userData.__studioBaseTrs = captureObjectTrs(obj)
  }
  return obj.userData.__studioBaseTrs
}

export function applyObjectTrs(obj, trs) {
  if (!obj || !trs) return false
  recordBaselineTrs(obj)
  const clamped = clampTransform(trs, captureObjectTrs(obj))
  _localPos.set(clamped.x, clamped.y, clamped.z)
  if (obj.parent && obj.parent.worldToLocal) {
    obj.parent.updateMatrixWorld?.(true)
    obj.parent.worldToLocal(_localPos)
  }
  obj.position.copy(_localPos)
  obj.rotation.set(clamped.rx, clamped.ry, clamped.rz)
  obj.scale.set(clamped.sx, clamped.sy, clamped.sz)
  obj.updateMatrixWorld?.(true)
  return true
}

export function revertObjectTrs(obj) {
  const base = obj?.userData?.__studioBaseTrs
  if (!base) return false
  applyObjectTrs(obj, base)
  delete obj.userData.__studioBaseTrs
  return true
}

export function revertManifestTransforms(root) {
  if (!root) return 0
  let count = 0
  root.traverse((obj) => {
    if (revertObjectTrs(obj)) count += 1
  })
  return count
}

export function applyManifestTransforms(root, transforms = {}, resolveId) {
  if (!root || !transforms || typeof resolveId !== 'function') return 0
  let count = 0
  root.traverse((obj) => {
    const id = resolveId(obj)
    if (!id || !Object.hasOwn(transforms, id)) return
    if (applyObjectTrs(obj, transforms[id])) count += 1
  })
  return count
}

export function mergeManifestOverrides(baseManifest, patchManifest = {}) {
  const base = baseManifest || createEmptyManifest()
  const patch = patchManifest || {}

  const mergedTransforms = { ...(base.transforms || {}) }
  if (patch.transforms && typeof patch.transforms === 'object') {
    for (const [id, trs] of Object.entries(patch.transforms)) {
      if (trs === null) {
        delete mergedTransforms[id]
      } else {
        mergedTransforms[id] = clampTransform(trs, mergedTransforms[id])
      }
    }
  }

  const placementMap = new Map()
  for (const item of base.placements || []) {
    placementMap.set(item.uid, {
      uid: item.uid,
      prefabId: item.prefabId,
      islandId: Number.isFinite(Number(item.islandId)) ? Number(item.islandId) : 0,
      trs: clampTransform(item.trs)
    })
  }
  if (Array.isArray(patch.placements)) {
    for (const item of patch.placements) {
      if (!item?.uid || !item?.prefabId) continue
      placementMap.set(item.uid, {
        uid: item.uid,
        prefabId: item.prefabId,
        islandId: Number.isFinite(Number(item.islandId)) ? Number(item.islandId) : 0,
        trs: clampTransform(item.trs)
      })
    }
  }

  const bookmarkMap = new Map()
  for (const bm of base.bookmarks || []) {
    bookmarkMap.set(bm.name, {
      name: bm.name,
      pos: bm.pos.slice(0, 3),
      target: bm.target.slice(0, 3),
      fov: clampParam('fov', bm.fov, 56),
      islandId: Number.isFinite(Number(bm.islandId)) ? Number(bm.islandId) : 0
    })
  }
  if (Array.isArray(patch.bookmarks)) {
    for (const bm of patch.bookmarks) {
      if (!bm?.name || !Array.isArray(bm.pos) || !Array.isArray(bm.target)) continue
      bookmarkMap.set(bm.name, {
        name: String(bm.name).trim(),
        pos: [Number(bm.pos[0]) || 0, Number(bm.pos[1]) || 0, Number(bm.pos[2]) || 0],
        target: [Number(bm.target[0]) || 0, Number(bm.target[1]) || 0, Number(bm.target[2]) || 0],
        fov: clampParam('fov', bm.fov, 56),
        islandId: Number.isFinite(Number(bm.islandId)) ? Number(bm.islandId) : 0
      })
    }
  }

  return {
    schema: MANIFEST_SCHEMA,
    version: MANIFEST_VERSION,
    updatedAt: typeof patch.updatedAt === 'string' && patch.updatedAt ? patch.updatedAt : new Date().toISOString(),
    atmosphere: clampAtmosphere(patch.atmosphere || {}, base.atmosphere),
    water: clampWater(patch.water || {}, base.water),
    transforms: mergedTransforms,
    placements: [...placementMap.values()],
    bookmarks: [...bookmarkMap.values()]
  }
}
