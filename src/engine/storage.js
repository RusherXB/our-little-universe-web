/**
 * Versioned JSON persistence for OLU Studio manifests (`olu.studio.draft.v1`).
 * Safe in both browser localStorage and headless Node tests with mock storage.
 */

import {
  MANIFEST_SCHEMA,
  MANIFEST_VERSION,
  clampAtmosphere,
  clampWater,
  clampTransform,
  clampParam,
  createEmptyManifest
} from './contract.js'

export const DRAFT_STORAGE_KEY = MANIFEST_SCHEMA

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
}

function defaultStorage(storage) {
  if (storage !== undefined) return storage
  return typeof localStorage !== 'undefined' ? localStorage : null
}

function sanitizeVec3(v, fallback) {
  if (!Array.isArray(v) || v.length < 3) return null
  const out = [Number(v[0]), Number(v[1]), Number(v[2])]
  if (!out.every(Number.isFinite)) return null
  return out
}

export function validateManifest(input) {
  if (!isPlainObject(input)) {
    return { ok: false, error: 'Manifest must be a JSON object' }
  }
  if (input.schema !== MANIFEST_SCHEMA) {
    return { ok: false, error: `Unsupported manifest schema "${String(input.schema)}"` }
  }
  if (input.version !== MANIFEST_VERSION) {
    return { ok: false, error: `Unsupported manifest version "${String(input.version)}"` }
  }
  if (input.atmosphere !== undefined && !isPlainObject(input.atmosphere)) {
    return { ok: false, error: 'Invalid manifest atmosphere section' }
  }
  if (input.water !== undefined && !isPlainObject(input.water)) {
    return { ok: false, error: 'Invalid manifest water section' }
  }
  if (input.transforms !== undefined && !isPlainObject(input.transforms)) {
    return { ok: false, error: 'Invalid manifest transforms section' }
  }
  if (input.placements !== undefined && !Array.isArray(input.placements)) {
    return { ok: false, error: 'Invalid manifest placements list' }
  }
  if (input.bookmarks !== undefined && !Array.isArray(input.bookmarks)) {
    return { ok: false, error: 'Invalid manifest bookmarks list' }
  }

  const base = createEmptyManifest()
  const out = {
    schema: MANIFEST_SCHEMA,
    version: MANIFEST_VERSION,
    updatedAt: typeof input.updatedAt === 'string' && input.updatedAt ? input.updatedAt : base.updatedAt,
    atmosphere: clampAtmosphere(input.atmosphere || {}, base.atmosphere),
    water: clampWater(input.water || {}, base.water),
    transforms: {},
    placements: [],
    bookmarks: []
  }

  if (input.transforms) {
    for (const [id, trs] of Object.entries(input.transforms)) {
      if (!id || !isPlainObject(trs)) {
        return { ok: false, error: `Invalid transform entry for "${id}"` }
      }
      out.transforms[id] = clampTransform(trs)
    }
  }

  if (input.placements) {
    for (let i = 0; i < input.placements.length; i++) {
      const p = input.placements[i]
      if (!isPlainObject(p) || typeof p.uid !== 'string' || !p.uid || typeof p.prefabId !== 'string' || !p.prefabId) {
        return { ok: false, error: `Invalid placement at index ${i}` }
      }
      if (p.trs !== undefined && !isPlainObject(p.trs)) {
        return { ok: false, error: `Invalid placement trs at index ${i}` }
      }
      const islandId = Number.isFinite(Number(p.islandId)) ? Number(p.islandId) : 0
      out.placements.push({
        uid: p.uid,
        prefabId: p.prefabId,
        islandId,
        trs: clampTransform(p.trs || {})
      })
    }
  }

  if (input.bookmarks) {
    for (let i = 0; i < input.bookmarks.length; i++) {
      const b = input.bookmarks[i]
      if (!isPlainObject(b) || typeof b.name !== 'string' || !b.name.trim()) {
        return { ok: false, error: `Invalid bookmark at index ${i}` }
      }
      const pos = sanitizeVec3(b.pos)
      const target = sanitizeVec3(b.target)
      if (!pos || !target) {
        return { ok: false, error: `Invalid bookmark coordinates for "${b.name}"` }
      }
      out.bookmarks.push({
        name: b.name.trim(),
        pos,
        target,
        fov: clampParam('fov', b.fov, 56),
        islandId: Number.isFinite(Number(b.islandId)) ? Number(b.islandId) : 0
      })
    }
  }

  return { ok: true, manifest: out }
}

export function serializeManifest(manifest) {
  const res = validateManifest(manifest)
  if (!res.ok) {
    throw new TypeError(res.error)
  }
  return JSON.stringify(res.manifest, null, 2)
}

export function parseManifest(input) {
  let parsed = input
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input)
    } catch (err) {
      return { ok: false, error: `Corrupt JSON manifest: ${err.message}` }
    }
  }
  return validateManifest(parsed)
}

export function loadDraft(storage) {
  const store = defaultStorage(storage)
  if (!store || typeof store.getItem !== 'function') {
    return { ok: false, error: 'Storage unavailable', manifest: null }
  }
  let raw
  try {
    raw = store.getItem(DRAFT_STORAGE_KEY)
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to read draft storage', manifest: null }
  }
  if (raw === null || raw === undefined || raw === '') {
    return { ok: true, manifest: null }
  }
  const parsed = parseManifest(raw)
  if (!parsed.ok) {
    return { ok: false, error: parsed.error, manifest: null }
  }
  return { ok: true, manifest: parsed.manifest }
}

export function saveDraft(manifest, storage) {
  const validated = validateManifest(manifest)
  if (!validated.ok) {
    return { ok: false, error: validated.error }
  }
  const store = defaultStorage(storage)
  if (!store || typeof store.setItem !== 'function') {
    return { ok: false, error: 'Storage unavailable' }
  }
  const saved = {
    ...validated.manifest,
    updatedAt: new Date().toISOString()
  }
  try {
    store.setItem(DRAFT_STORAGE_KEY, JSON.stringify(saved))
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to persist draft' }
  }
  return { ok: true, updatedAt: saved.updatedAt, manifest: saved }
}

export function clearDraft(storage) {
  const store = defaultStorage(storage)
  if (!store || typeof store.removeItem !== 'function') {
    return { ok: false, error: 'Storage unavailable' }
  }
  try {
    store.removeItem(DRAFT_STORAGE_KEY)
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to clear draft' }
  }
  return { ok: true }
}
