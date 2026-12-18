/**
 * Ref-counted GPU Asset & Material Cache.
 * Protects shared geometries, materials, and textures from premature disposal
 * during island rebuilds or dungeon scene transitions.
 */

function defaultDisposer(resource) {
  if (resource && typeof resource.dispose === 'function') {
    resource.dispose()
  }
}

export function createAssetCache() {
  const entries = new Map()
  const managedRefs = new Map()
  let totalAcquires = 0
  let totalDisposes = 0

  function trackResourceRef(resource) {
    if (!resource || (typeof resource !== 'object' && typeof resource !== 'function')) return
    managedRefs.set(resource, (managedRefs.get(resource) || 0) + 1)
  }

  function untrackResourceRef(resource) {
    if (!resource || (typeof resource !== 'object' && typeof resource !== 'function')) return
    const next = (managedRefs.get(resource) || 0) - 1
    if (next <= 0) managedRefs.delete(resource)
    else managedRefs.set(resource, next)
  }

  function disposeEntry(entry) {
    if (!entry || entry.disposed) return false
    entry.disposed = true
    entries.delete(entry.key)
    untrackResourceRef(entry.resource)
    totalDisposes += 1
    try {
      const disposeFn = typeof entry.disposer === 'function' ? entry.disposer : defaultDisposer
      disposeFn(entry.resource)
    } catch (err) {
      console.error(`Failed disposing asset "${entry.key}":`, err)
    }
    return true
  }

  function acquire(key, factory, disposer) {
    if (entries.has(key)) {
      const entry = entries.get(key)
      entry.refCount += 1
      if (typeof disposer === 'function' && !entry.disposer) entry.disposer = disposer
      totalAcquires += 1
      return entry.resource
    }
    const resource = typeof factory === 'function' ? factory() : factory
    const entry = {
      key,
      resource,
      refCount: 1,
      disposer: typeof disposer === 'function' ? disposer : null,
      shared: false,
      disposed: false
    }
    entries.set(key, entry)
    trackResourceRef(resource)
    totalAcquires += 1
    return resource
  }

  function retain(key) {
    const entry = entries.get(key)
    if (!entry) return false
    entry.refCount += 1
    return true
  }

  function release(key) {
    const entry = entries.get(key)
    if (!entry) return false
    if (entry.refCount > 0) entry.refCount -= 1
    if (entry.refCount <= 0 && !entry.shared) {
      return disposeEntry(entry)
    }
    return false
  }

  function trackShared(key, resource, disposer) {
    const existing = entries.get(key)
    if (existing) {
      if (existing.resource !== resource) {
        untrackResourceRef(existing.resource)
        existing.resource = resource
        trackResourceRef(resource)
      }
      existing.shared = true
      if (typeof disposer === 'function') existing.disposer = disposer
      return existing.resource
    }
    const entry = {
      key,
      resource,
      refCount: 0,
      disposer: typeof disposer === 'function' ? disposer : null,
      shared: true,
      disposed: false
    }
    entries.set(key, entry)
    trackResourceRef(resource)
    return resource
  }

  function isManaged(resource) {
    if (!resource || (typeof resource !== 'object' && typeof resource !== 'function')) return false
    return managedRefs.has(resource)
  }

  function has(key) {
    return entries.has(key)
  }

  function disposeUnused() {
    let count = 0
    for (const entry of [...entries.values()]) {
      if (entry.refCount <= 0 && disposeEntry(entry)) {
        count += 1
      }
    }
    return count
  }

  function clear() {
    let count = 0
    for (const entry of [...entries.values()]) {
      if (disposeEntry(entry)) count += 1
    }
    entries.clear()
    managedRefs.clear()
    return count
  }

  function stats() {
    let active = 0
    let idle = 0
    for (const entry of entries.values()) {
      if (entry.refCount > 0) active += 1
      else idle += 1
    }
    return {
      entries: entries.size,
      active,
      idle,
      totalAcquires,
      totalDisposes
    }
  }

  return {
    acquire,
    retain,
    release,
    trackShared,
    isManaged,
    has,
    disposeUnused,
    clear,
    stats
  }
}

export const assetCache = createAssetCache()
export const acquire = assetCache.acquire
export const retain = assetCache.retain
export const release = assetCache.release
export const trackShared = assetCache.trackShared
export const isManaged = assetCache.isManaged
export const has = assetCache.has
export const disposeUnused = assetCache.disposeUnused
export const stats = assetCache.stats
export const clear = assetCache.clear
