import { ZONES } from './config.js'

// Resolve the ordered graph once. A missing earlier waystone closes every
// downstream gate, even if a stale save contains a later zone by itself.
const gates = new Map()
for (const { id, island, requires } of ZONES) {
  const path = new Set()
  for (const previous of requires) {
    if (!gates.has(previous)) throw new Error(`Missing prerequisite ${previous} for ${id}`)
    for (const ancestor of gates.get(previous).path) path.add(ancestor)
    path.add(previous)
  }
  gates.set(id, { island, path })
}

function earned(state, gate) {
  for (const id of gate.path) if (!state.discovered.includes(id)) return false
  return true
}

export function canDiscover(state, id) {
  const gate = gates.get(id)
  return !!gate && !state.discovered.includes(id) && earned(state, gate)
}

// The Explorer override changes traversal only. It cannot write progress.
export function isAccessible(state, island, id) {
  const gate = gates.get(id)
  if (!gate || gate.island !== island) return false
  return state.unlockAllOverride === true || (state.discovered.includes(id) && earned(state, gate))
}

export function discoverZone(state, id) {
  if (!canDiscover(state, id)) return false
  state.discovered.push(id)
  return true
}

export function discoveryPercent(state, island) {
  let total = 0, discovered = 0
  for (const zone of ZONES) {
    if (zone.island !== island) continue
    total++
    if (state.discovered.includes(zone.id) && earned(state, gates.get(zone.id))) discovered++
  }
  return total ? Math.round(100 * discovered / total) : 0
}

export function resetDiscovery(state) {
  state.island = ZONES[0].island
  state.discovered = [ZONES[0].id]
  state.unlockAllOverride = false
}
