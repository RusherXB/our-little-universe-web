/**
 * Lightweight zero-dependency pub/sub event bus for OLU Engine & Studio.
 */

export function createEventBus() {
  const listeners = new Map()

  function on(event, fn) {
    if (typeof fn !== 'function') {
      throw new TypeError(`Event listener for "${String(event)}" must be a function`)
    }
    let set = listeners.get(event)
    if (!set) {
      set = new Set()
      listeners.set(event, set)
    }
    set.add(fn)
    return () => off(event, fn)
  }

  function off(event, fn) {
    const set = listeners.get(event)
    if (!set) return false
    if (fn === undefined) {
      listeners.delete(event)
      return true
    }
    const deleted = set.delete(fn)
    if (set.size === 0) listeners.delete(event)
    return deleted
  }

  function once(event, fn) {
    if (typeof fn !== 'function') {
      throw new TypeError(`Event listener for "${String(event)}" must be a function`)
    }
    const wrapper = (...args) => {
      off(event, wrapper)
      return fn(...args)
    }
    return on(event, wrapper)
  }

  function emit(event, ...args) {
    const set = listeners.get(event)
    if (!set || set.size === 0) return false
    for (const fn of [...set]) {
      fn(...args)
    }
    return true
  }

  function clear(event) {
    if (event !== undefined) {
      listeners.delete(event)
      return
    }
    listeners.clear()
  }

  function listenerCount(event) {
    if (event !== undefined) return listeners.get(event)?.size ?? 0
    let total = 0
    for (const set of listeners.values()) total += set.size
    return total
  }

  return { on, off, once, emit, clear, listenerCount }
}
