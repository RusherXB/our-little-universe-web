import {isAccessible} from '../rpg/discovery.js'

import {continent,crossing} from './continent.js'
export const HALF = 2560
export const ISLAND_SCALE = 1.7
export const origins = [[0,0],[-800,-420],[520,-405],[765,470],[-385,-1050],[1210,-910]]
export const ISLAND_HALF = [155, 278, 226, 226, 226, 226]
export const ISLAND_Z_HALF = [155, 170, 170, 170, 170, 170]
export const ISLAND_ENVELOPE_X = [130, 278, 226, 226, 226, 226]
export const ISLAND_ENVELOPE_Z = [130, 170, 170, 170, 170, 170]

// Coastal sailing lanes for marker buoys, sightlines, and tests.
export const SEA_CHANNELS = Object.freeze([
  [[-475,420],[80,387]],[[80,387],[397,825]],[[540,1510],[1480,1420]],
  [[1600,860],[1780,-487]],[[2320,-664],[2360,-1310]],[[-2160,-645],[-2130,-139]]
])
export const SEA_STACKS = Object.freeze([
  [-340,540],[78,407],[1680,420],[482,1120],[-2110,-410],[2260,-920],[-923,187],[1460,-240]
].map(([x,z],i)=>({x,z,id:'sanctuary-'+i,r:12,h:16})))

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
    (sites[k] ??= []).push(...list.map(p=>p.endX===undefined?c.point(p):{...c.point(p),endX:p.endX+c.originX,endZ:p.endZ+c.originZ}))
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
  const terrain=continent(parts)
  const {height,docks}=terrain
  for(const p of terrain.frontier)if(p.name==='campfire_hearth')(sites.CAMPFIRE_SITES??=[]).push(p)
  bridges.push(crossing,...docks)
  const decks=[crossing,...docks]
  function surface(x, z, h) {
    for(const b of decks){
      const dx=b.dx??1,dz=b.dz??0,u=(x-b.ax)*dx+(z-b.az)*dz
      if(u>=0&&u<=24&&Math.abs((x-b.ax)*dz-(z-b.az)*dx)<2.17)return b.y
    }
    const c = closest(x, z)
    const y=height(x,z)
    if(!c.id||!c.walk||c.distance(x,z)>0)return y
    const u=x-c.originX,v=z-c.originZ,deck=c.walk(u,v,h)
    return deck>c.height(u,v)+.0001?Math.max(y,deck):y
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
  // Disjoint frontiers meet at the two watersheds. Split each at its actual passes.
  const regions=[[-316,294,-752,430],[-2320,-316,-752,430],[294,2320,-752,143],
    [294,2320,143,1800],[-2320,630,-2320,-752],[630,2320,-2320,-752]]
  for(const b of cells){
    const id=b.zone.island,c=parts[id]
    const [left,right,north,south]=regions[id]
    if(b.left<c.originX-c.half)b.left=left
    if(b.right>c.originX+c.half)b.right=right
    b.z=(north+south)/2
    b.depth=(south-north)/2
  }
  function cell(x, z) {
    return cells.find(b => x >= b.left && x < b.right && z >= b.z-b.depth && z < b.z+b.depth)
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
    ...terrain,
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
