import {isAccessible} from '../rpg/discovery.js'

// Expanded unified archipelago (~1.7x island linear radius => ~2.7-3.0x land area)
// Full playable ocean spans 1,920 m x 1,920 m with >= 220 m shoreline channels.
export const HALF = 960
export const ISLAND_SCALE = 1.7
export const origins = [
  [0, 0],         // 0: Haven Isle (Safe Sanctuary)
  [-590, 120],    // 1: Sunlit Archipelago (Lv 1-20)
  [-470, -490],   // 2: Emberleaf Wilds (Lv 20-40)
  [55, 495],      // 3: Azure Reef Atoll (Lv 40-60)
  [215, -520],    // 4: Frostveil Highlands (Lv 60-80)
  [615, 0]        // 5: Tempest Crown (Lv 80-100)
]
export const ISLAND_HALF = [155, 278, 226, 226, 226, 226]
export const ISLAND_Z_HALF = [155, 170, 170, 170, 170, 170]
export const ISLAND_ENVELOPE_X = [130, 278, 226, 226, 226, 226]
export const ISLAND_ENVELOPE_Z = [130, 170, 170, 170, 170, 170]

// Primary inter-island sailing lanes for marker buoys, sightlines, and tests.
export const SEA_CHANNELS = Object.freeze([
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
  [1, 2], [1, 3], [2, 4], [3, 5], [4, 5]
])

// Scenic collision-safe sea stacks placed deliberately off main straight sailing lanes.
export const SEA_STACKS = Object.freeze([
  { id: 'stack-nw', x: -295, z: -135, r: 9.5, h: 14.5 },
  { id: 'stack-sw', x: -245, z: 265, r: 11.0, h: 11.0 },
  { id: 'stack-ne', x: 310, z: -205, r: 10.5, h: 18.0 },
  { id: 'stack-se', x: 285, z: 225, r: 8.8, h: 12.5 },
  { id: 'stack-far-n', x: -135, z: -385, r: 12.0, h: 16.0 },
  { id: 'stack-far-s', x: -265, z: 465, r: 10.0, h: 9.5 },
  { id: 'stack-east-n', x: 525, z: -275, r: 11.5, h: 19.5 },
  { id: 'stack-east-s', x: 435, z: 335, r: 9.0, h: 13.5 }
])

export function place(c) {
  const [x, z] = origins[c.id]
  const envX = ISLAND_ENVELOPE_X[c.id] ?? c.half
  const envZ = ISLAND_ENVELOPE_Z[c.id] ?? (c.id ? 170 : 130)
  c.half = c.half ?? ISLAND_HALF[c.id]
  c.zHalf = c.zHalf ?? ISLAND_Z_HALF[c.id]
  c.originX = x
  c.originZ = z
  c.point = p => ({ ...p, x: p.x + x, z: p.z + z, island: c.id })
  c.distance = (u, v) => Math.max(0, Math.abs(u - x) - envX, Math.abs(v - z) - envZ)
  return c
}

export function isValidWorldCoord(x, z, half = HALF) {
  return Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < half && Math.abs(z) < half
}

export function layout(parts) {
  const all = k => parts.flatMap(c => (c[k] || []).map(c.point))
  const sites = {}
  for (const c of parts) for (const [k, list] of Object.entries(c.sites))
    (sites[k] ??= []).push(...list.map(c.point))
  const bridges = parts.flatMap(c => (c.bridges || []).map(b => ({
    ...b,
    ax: b.ax + c.originX,
    bx: b.bx + c.originX,
    az: b.az + c.originZ,
    bz: b.bz + c.originZ
  })))
  function closest(x, z) {
    let best = parts[0], d = Infinity
    for (const c of parts) {
      const r = c.distance(x, z)
      if (r < d) { best = c; d = r }
    }
    return best
  }
  function height(x, z) {
    const c = closest(x, z), d = c.distance(x, z)
    if (d >= 36) return -24
    const f = Math.max(0, (d - 14) / 22)
    return -24 + (24 + c.height(x - c.originX, z - c.originZ)) * (1 - f * f * (3 - 2 * f))
  }
  function surface(x, z, h) {
    const c = closest(x, z)
    return c.distance(x, z) > 14 ? height(x, z) : c.walk(x - c.originX, z - c.originZ, h)
  }
  // Contiguous zone cells enclose the whole expanded coast, including approaches by sea.
  const cells = parts.flatMap(c => c.zones.map((zone, i) => ({
    zone,
    id: zone.id,
    left: c.originX + (c.edges[i - 1] ?? -c.half - 12),
    right: c.originX + (c.edges[i] ?? c.half + 12),
    z: c.originZ,
    depth: (ISLAND_Z_HALF[c.id] ?? 170) + 10
  })))
  function cell(x, z) {
    return cells.find(b => x >= b.left && x < b.right && Math.abs(z - b.z) <= b.depth)
  }
  function blocked(state, x, z) {
    const b = cell(x, z)
    return b && !isAccessible(state, b.zone.island, b.id) ? b.zone : null
  }
  return {
    id: 'ocean',
    half: HALF,
    parts,
    closest,
    cell,
    blocked,
    height,
    surface,
    sites,
    bridges,
    cells,
    seaStacks: SEA_STACKS,
    seaChannels: SEA_CHANNELS,
    centers: all('centers'),
    stones: all('stones'),
    pins: all('pins'),
    portals: all('portals'),
    ferries: all('ferries'),
    thermals: all('thermals'),
    clouds: cells.filter(b => b.zone.island),
    edges: []
  }
}
