import { actorField, bendGLSL } from './quality.js'
import * as THREE from 'three'
import { createFoliageMaterials, loadQuaterniusFoliage } from './foliage.js'

const { sin, cos, sqrt, floor, hypot, min, max, abs, PI } = Math
const TAU = 2 * PI
const clamp = (v) => min(1, max(0, v))
const mix = (a, b, t) => a + t * (b - a)
function ease(t) {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
// Quintic C2 smootherstep for crease-free terrain transitions.
function sstep(t) {
  t = clamp(t)
  return t * t * t * (t * (t * 6 - 15) + 10)
}
function smaxC2(a, b, k) {
  const h = max(k - abs(a - b), 0) / k
  return max(a, b) + h * h * h * k * (1 / 6)
}
function sminC2(a, b, k) {
  return -smaxC2(-a, -b, k)
}
function hash(x, z) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}
function noise(x, z) {
  const a = floor(x),
    b = floor(z),
    u = sstep(x - a),
    v = sstep(z - b)
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v) * 2 - 1
}

export const WATER_LEVEL = 0
export const WORLD_HALF = 360
export const MAP_HALF = 352
export const SEA_HALF = 384
export const SEA_SPAN = SEA_HALF * 2
export const SWIM_BOUND = MAP_HALF
export const FALLS = [
  { x: -55, z: -41, endX: -55, endZ: -18, top: 16, bottom: 0, width: 10 },
  { x: 192, z: -68, endX: 175, endZ: -52, top: 27, bottom: 11.2, width: 7 }
]
export const FIELDS = [
  { x: -205, z: -140, rx: 22, rz: 13, kind: 'lavender' },
  { x: -179, z: -171, rx: 21, rz: 12, kind: 'wheat' },
  { x: -158, z: -130, rx: 13, rz: 9, kind: 'poppy' },
  { x: -226, z: -172, rx: 15, rz: 10, kind: 'lavender' }
]
export const THERMALS = [
  { x: -179, z: 183, base: 0.5, top: 36, r: 7 },
  { x: -158, z: 239, base: 0.5, top: 39, r: 8 },
  { x: -56, z: 242, base: 0.5, top: 42, r: 8 },
  { x: 42, z: 186, base: 0.5, top: 33, r: 7 },
  { x: -66, z: -211, base: 10, top: 65, r: 9 },
  { x: -7, z: -254, base: 30, top: 72, r: 8 }
]
export const VILLAGE = [
  { name: 'orchard_barn', x: 38, z: -130, yaw: 0.46, y: 9 },
  { name: 'orchard_barn', x: -194, z: -157, yaw: 0.3, y: 18 },
  { name: 'coastal_bakery', x: 134, z: 63, yaw: -0.6, y: 2.05 },
  { name: 'boat_house', x: -211, z: 206, yaw: 1.6, y: 3.1 },
  { name: 'boat_house', x: 150, z: 105, yaw: -1.32, y: 2.45 },
  { name: 'coastal_bakery', x: 215, z: -92, yaw: -0.6, y: 25 }
]
export const VALLEY_MILLS = [[-184,-142,18],[-219,-161,21],[-159,-184,20]]

export const REGIONS = [
  { name: 'Cloudcrest', x: -45, z: -258, y: 43, kind: 'new' },
  { name: 'Windmill Valley', x: -185, z: -145, y: 18, kind: 'new' },
  { name: 'Whispering Sakura Falls', x: 207, z: -87, y: 25, kind: 'new' },
  { name: 'Heartstone Lake', x: -57, z: 0, y: 4, kind: 'new', water: true },
  { name: 'Coral Haven', x: -204, z: 204, y: 4, kind: 'new', water: true },
  { name: 'Lighthouse Atoll', x: -108, z: 259, y: 8, kind: 'new' },
  { name: 'Driftwood Key', x: 0, z: 219, y: 4, kind: 'new' },
  { name: 'Sunward Hill', x: 10, z: 62, y: 12.2, kind: 'core' },
  { name: 'East Haven', x: 68, z: 16, y: 8.5, kind: 'core' },
  { name: 'Windmill Ridge', x: -41, z: -53, y: 15.5, kind: 'core' },
  { name: 'Whispering Birch Grove', x: -92, z: -86, y: 13.5, kind: 'new' },
  { name: 'Starlight Lagoon', x: 106, z: 74, y: 2.0, kind: 'new', water: true },
  { name: 'Lantern Islet', x: 106, z: 98, y: 2.8, kind: 'new' },
  { name: 'Misty Crag Overlook', x: -124, z: 34, y: 22.8, kind: 'new' },
  { name: 'Blossom Terrace', x: 154, z: -40, y: 12.2, kind: 'new' },
  { name: 'Sunlit Orchard', x: 42, z: -118, y: 8.5, kind: 'new' },
  { name: 'Emerald Tidepool', x: -112, z: 124, y: 4.5, kind: 'new', water: true },
  { name: 'Pinecrest Camp', x: -68, z: -148, y: 23.2, kind: 'new' }
]

export const BRIDGE_SPECS = [
  { id: 'west-lagoon', ax: 71, az: 98, bx: 96, bz: 98, width: 3.5, archRise: 1.85, endYA: 1.85, endYB: 2.05 },
  { id: 'east-lagoon', ax: 116, az: 98, bx: 144, bz: 92, width: 3.5, archRise: 1.9, endYA: 2.05, endYB: 1.85 },
  { id: 'south-lagoon', ax: 106, az: 108, bx: 106, bz: 134, width: 3.5, archRise: 1.85, endYA: 2.05, endYB: 1.85 },
  { id: 'sanctuary', ax: -99, az: 7, bx: -70, bz: 3, width: 3.6, archRise: 1.9, endYA: 3.5, endYB: 2.25, timber: true },
  { id: 'drum', ax: 159, az: -46, bx: 181, bz: -42, width: 2.9, archRise: 1.45, endYA: 11.9, endYB: 11.9, timber: true },
  { id: 'sakura', ax: 193, az: -86, bx: 201, bz: -64, width: 3.4, archRise: 1.8, endYA: 26, endYB: 25, timber: true },
  { id: 'skybridge', ax: -48, az: -191, bx: -42, bz: -232, width: 4.6, archRise: 3.6, endYA: 28, endYB: 36 },
  { id: 'coral', ax: -151, az: 152, bx: -188, bz: 183, width: 3.8, archRise: 1.2, endYA: 2.3, endYB: 2, timber: true },
  { id: 'atoll', ax: -177, az: 215, bx: -131, bz: 249, width: 3.8, archRise: 1.6, endYA: 2, endYB: 2.5, timber: true },
  { id: 'driftwood', ax: -83, az: 247, bx: -35, bz: 221, width: 3.8, archRise: 1.5, endYA: 2.4, endYB: 2, timber: true },
  { id: 'breakwater', ax: 27, az: 199, bx: 72, bz: 154, width: 4, archRise: 1.65, endYA: 2, endYB: 2.1, timber: true }
]

export const PIER_SPECS = [
  { id: 'north-pier', x: 88, z: 71, dx: 0.34, dz: 0.94, length: 12, width: 2.9, deckY: 1.58 },
  { id: 'east-pier', x: 124, z: 71, dx: -0.45, dz: 0.893, length: 11.5, width: 2.8, deckY: 1.58 }
]

export const GLIDE_DECK_SPEC = {
  x: -117,
  z: 34,
  yaw: Math.atan2(143, 53),
  length: 12,
  width: 3.2,
  level: 21.12
}

export const TIDEPOOL_DECK_SPEC = {
  x: -134,
  z: 102,
  yaw: Math.atan2(12, 29),
  length: 10.5,
  width: 3.0,
  level: 8.85
}

export const OBSERVATORY_DECK_SPEC = {
  x: -60,
  z: -158,
  yaw: Math.atan2(86, 139),
  length: 9.5,
  width: 3.4,
  level: 22.85
}

export const COTTAGE_SITES = [
  { x: -11.5, z: 59, name: 'Sunward Cottage' },
  { x: 58, z: -14, name: 'East Haven' },
  { x: 61, z: -21, name: 'Harbor Cottages' },
  { x: 106, z: 56, name: 'Lagoon Cottage' },
  { x: 54, z: -124, name: 'Orchard Farmstead' }
]

export const WINDMILL_SITES = [
  { x: -43, z: -51.5, name: 'West Windmill' },
  { x: -136, z: 24, name: 'Highland Windmill' }
]

export const GROVE_ARCHES = [
  { x: -72, z: -70, angle: 0.72 },
  { x: -114, z: -94, angle: -0.45 }
]

export const HIGH_WINDMILL_SITE = { x: -136, z: 24 }
export const LAGOON_COTTAGE_SITE = { x: 106, z: 56, angle: -0.14 }
export const ORCHARD_COTTAGE_SITE = { x: 54, z: -124, angle: 2.35 }
export const LANTERN_ISLET_SITE = { x: 106, z: 98, y: 2.05 }
export const BLOSSOM_SHRINE_SITE = { x: 154, z: -40, y: 11.8, angle: -0.62 }
export const BLOSSOM_POND = { x: 170, z: -48, rx: 10.5, rz: 8.2, waterY: 11.2 }
export const ORCHARD_POND = { x: 24, z: -114, rx: 9.2, rz: 7.4, waterY: 7.4 }
export const SEA_ARCH_SITE = { x: -124, z: 131, angle: 0.12 }
export const CAMPFIRE_SITES = [
  { name: 'Driftwood Hearth', x: 0, z: 219, y: 3.15 },
  { name: 'Pinecrest Hearth', x: -68, z: -148, y: 22.8 },
  { name: 'Tidepool Hearth', x: -102, z: 120, y: 3.15 }
]
export const MOORING_POSTS = [
  { x: 96.4, z: 75.8, angle: 0.25 },
  { x: 115.6, z: 76.2, angle: -0.35 },
  { x: 99.25, z: 108.1, angle: 0.85 },
  { x: 113.3, z: 108.1, angle: -0.85 }
]
export const MARKET_STALL_SITES = [
  { x: 94.5, z: 65.2, angle: 0, tint: 0 },
  { x: 106, z: 65.2, angle: 0, tint: 1 },
  { x: 117.5, z: 65.2, angle: 0, tint: 0 }
]
export const BISTRO_SITES = [
  { x: 98.0, z: 69.85, onBoardwalk: true },
  { x: 113.5, z: 69.85, onBoardwalk: true },
  { x: 100.8, z: 63.4, onBoardwalk: false },
  { x: 111.2, z: 63.4, onBoardwalk: false }
]
export const HAY_BALE_SITES = [
  { x: 58.6, z: -117.8, yaw: 0.42 },
  { x: 60.1, z: -117.1, yaw: -0.28 },
  { x: 59.3, z: -119.2, yaw: 0.95 }
]
export const TENT_SITES = [
  { x: -72.8, z: -144.2, yaw: 1.15 },
  { x: -63.4, z: -144.2, yaw: -1.15 }
]
export const BENCH_SITES = []
for (const c of CAMPFIRE_SITES) {
  for (let b = 0; b < 3; b++) {
    const ba = (b * PI * 2) / 3 + 0.4
    BENCH_SITES.push({ x: c.x + cos(ba) * 2.55, z: c.z + sin(ba) * 2.55, yaw: ba + PI * 0.5 })
  }
}

export const TELEPORT_SPOTS = [
  { category: 'North', name: 'Cloudcrest Star Dial', x: -45, z: -247, yaw: 0 },
  { category: 'North', name: 'Skybridge Ridge', x: -49, z: -188, yaw: 0.15 },
  { category: 'North', name: 'Sunlit Windmill Valley', x: -188, z: -150, yaw: -1.35 },
  { category: 'North', name: 'Whispering Sakura Falls', x: 185, z: -48, yaw: 0.22 },
  { category: 'Central', name: 'Heartstone Sanctuary', x: -57, z: 9, yaw: 0 },
  { category: 'Central', name: 'Waterfall Garden', x: -51, z: -10, yaw: -0.2 },
  { category: 'Coast', name: 'Harbor Bakery', x: 130, z: 67, yaw: 0.8 },
  { category: 'Atoll', name: 'Coral Haven', x: -201, z: 204, yaw: -1.75 },
  { category: 'Atoll', name: 'Sea-Stack Lighthouse', x: -112, z: 268, yaw: 0.4 },
  { category: 'Atoll', name: 'Driftwood Key', x: -5, z: 216, yaw: 2.1 },
  { category: 'Central', name: 'Sunward Hill', x: 8, z: 49, yaw: 0.04 },
  { category: 'Central', name: 'Lighthouse Summit', x: 25, z: -13, yaw: -0.2 },
  { category: 'Central', name: 'East Haven', x: 64, z: 12, yaw: -0.7 },
  { category: 'Central', name: 'Windmill Ridge', x: -36, z: -50, yaw: 0.8 },
  { category: 'Central', name: 'Shell Beach', x: -45, z: 56, yaw: -1.1 },
  { category: 'Central', name: 'Dawn Peak', x: 31, z: -48, yaw: 2.3 },
  { category: 'Coast', name: 'Boardwalk & Market', x: 94.5, z: 68.6, yaw: 0.02 },
  { category: 'Coast', name: 'Lantern Islet Pavilion', x: 106, z: 91.2, yaw: 3.14 },
  { category: 'Coast', name: 'North Wooden Pier', x: 88.0, z: 72.2, yaw: 2.38 },
  { category: 'North', name: 'Whispering Birch Grove', x: -92, z: -86, yaw: 0.8 },
  { category: 'North', name: 'Blossom Terrace Shrine', x: 146, z: -35, yaw: 1.08 },
  { category: 'North', name: 'Sunlit Orchard Farm', x: 48, z: -113, yaw: 0.42 },
  { category: 'Coast', name: 'Emerald Tidepool Cove', x: -98.2, z: 121.0, yaw: -2.05 },
  { category: 'Coast', name: 'Misty Crag Overlook', x: -122, z: 34, yaw: -1.9 },
  { category: 'North', name: 'Pinecrest Observatory', x: -68.0, z: -140.2, yaw: 0.0 }
]

// Smoothly grade height toward an oriented rectangular pad (weight = 1.0 across inner core).
export function gradePad(y, x, z, cx, cz, ux, uz, halfW, halfL, targetY, falloff, weight = 1) {
  const vx = uz,
    vz = -ux
  const dx = x - cx,
    dz = z - cz
  const along = abs(dx * ux + dz * uz) - halfL
  const across = abs(dx * vx + dz * vz) - halfW
  if (along >= falloff || across >= falloff) return y
  const d = hypot(max(0, along), max(0, across))
  if (d >= falloff) return y
  return mix(y, targetY, weight * sstep(1 - d / falloff))
}

// Check if (x, z) falls inside any lagoon bridge, pier, boardwalk, pond, or plaza footprint.
export function inStructureFootprint(x, z, extraWidth = 1.5, extraLength = 2.8) {
  for (const b of BRIDGE_SPECS) {
    const ux = b.bx - b.ax,
      uz = b.bz - b.az
    const span = hypot(ux, uz) || 1
    const nx = ux / span,
      nz = uz / span
    const dx = x - b.ax,
      dz = z - b.az
    const along = dx * nx + dz * nz
    const across = Math.abs(dx * nz - dz * nx)
    if (along >= -extraLength && along <= span + extraLength && across <= b.width * 0.5 + extraWidth) return true
  }
  for (const p of PIER_SPECS) {
    const dx = x - p.x,
      dz = z - p.z
    const along = dx * p.dx + dz * p.dz
    const across = Math.abs(dx * p.dz - dz * p.dx)
    if (along >= -2.2 && along <= p.length + 1.4 && across <= p.width * 0.5 + extraWidth) return true
  }
  if (excludesPlanting(x,z)) return true
  if (FIELDS.some(f => ((x-f.x)/f.rx)**2+((z-f.z)/f.rz)**2 < 1.12)) return true
  if (FALLS.some(f => channelDistance(f,x,z) < f.width * 0.76 + extraWidth)) return true
  if (STAIRS.some(b => channelDistance(b,x,z) < b.width * 0.5 + extraWidth)) return true
  if (TENT_SITES.some(t => (x-t.x)**2+(z-t.z)**2 < 15)) return true
  for (const d of DECKS) {
    const dx = x-d.x, dz = z-d.z
    const u = dx * sin(d.yaw) - dz * cos(d.yaw)
    if (u >= -2 && u <= d.length + 1 && abs(dx*cos(d.yaw)+dz*sin(d.yaw)) <= d.width*0.5+1) return true
  }
  // Northern Lagoon Boardwalk & Lantern Islet central terrace
  if (x >= 81 && x <= 130 && z >= 62 && z <= 73.5) return true
  if (hypot(x - LANTERN_ISLET_SITE.x, z - LANTERN_ISLET_SITE.z) < 11.2) return true
  if (hypot(x - ORCHARD_COTTAGE_SITE.x, z - ORCHARD_COTTAGE_SITE.z) < 11.5) return true
  if (hypot(x - BLOSSOM_SHRINE_SITE.x, z - BLOSSOM_SHRINE_SITE.z) < 8.5) return true
  if (hypot(x - BLOSSOM_POND.x, z - BLOSSOM_POND.z) < 12.2) return true
  if (hypot(x - ORCHARD_POND.x, z - ORCHARD_POND.z) < 10.5) return true
  if (hypot(x - ORCHARD_COTTAGE_SITE.x, z - ORCHARD_COTTAGE_SITE.z) < 7.5) return true
  for (const c of CAMPFIRE_SITES) {
    if (hypot(x - c.x, z - c.z) < 5.2) return true
  }
  if (hypot(x + 60, z + 158) < 8.5) return true
  return false
}

const hillAt = (x, z, a, b, w, h) => Math.exp(-((x - a) ** 2 / (w * w) + (z - b) ** 2 / (h * h)))

// Original island core preserved smoothly so Sunward Hill, Lighthouse, East Haven,
// Windmill Ridge, and all 7 Sun Shard routes remain intact.
function coreSurface(x, z) {
  const crag = 7 * noise(x * 0.08, z * 0.08) + 2.7 * noise(x * 0.18, z * 0.18) + noise(x * 0.48, z * 0.48)
  const sea = 93 - hypot(x * 0.98, z) + 15 * noise(x * 0.032 + 3, z * 0.032) + crag
  const bay = (hypot((x + 62) / 66, (z - 5) / 35) - 1) * 42 + crag * 0.6
  const d = min(sea, bay)
  if (d < -32) return -7
  const headland = hillAt(x, z, 24, -21, 22, 24)
  const lookout = hillAt(x, z, 7, 54, 24, 14)
  const coast = clamp(
    0.4 +
      0.8 * noise(x * 0.023 - 1, z * 0.023 + 8) +
      headland * 1.7 -
      hillAt(x, z, -45, 56, 24, 15) -
      hillAt(x, z, 74, 18, 17, 32)
  )
  const base =
    5 +
    12 * headland +
    8 * lookout +
    16 * hillAt(x, z, 29, -56, 34, 19) +
    8 * hillAt(x, z, 59, 45, 18, 27) +
    11 * hillAt(x, z, -41, -56, 18, 23) +
    6 * hillAt(x, z, -17, 62, 18, 18) +
    3 * noise(x * 0.055, z * 0.055) +
    1.1 * noise(x * 0.11, z * 0.11) +
    crag * 0.09
  const sand = d * 0.19 + max(0, d - 7) * 0.43
  const rock = base * sstep((d + 2) / 12) + min(d, 0) * 0.67
  let y = mix(min(base, sand), rock, coast) + 0.11 * noise(x * 0.64, z * 0.64)
  y *= 1 - 0.58 * hillAt(x, z, -20, -48, 14, 23)
  y = mix(y, 18, sstep((14 - hypot(x - 26, z + 19)) / 7))
  y = mix(y, 11.7 + 0.065 * (z - 49), sstep((10 - hypot(x - 8, z - 49)) / 8))
  return mix(max(y,-7),-7,sstep((-d-10)/22))
}

// Sculpted C2-continuous signed-distance expansion (~1.6x further footprint, ~3.6x core):
// 1. Whispering Birch & Autumn Grove (NW Highland)
// 2. Expanded Starlight Lagoon & Central Lantern Pavilion Islet (SE Bay)
// 3. Misty Crag Overlook & High Windmill Plateau (W Summit)
// 4. Blossom Terrace & Pond Shrine (E / NE Highland)
// 5. Sunlit Orchard & Lakeside Farmstead (N Midland Valley)
// 6. Emerald Tidepool Cliffs & Sea Arch Cove (SW Coast)
// 7. Pinecrest Camp & Observatory Summit (High NW/N Ridge)
function regionSurface(x, z) {
  const warp = 10 * noise(x * 0.024 + 7.1, z * 0.024 - 4.3) + 2.2 * noise(x * 0.05, z * 0.05)
  const roll = 2.5 * noise(x * 0.045 - 2, z * 0.045 + 5) + 0.85 * noise(x * 0.11, z * 0.11) + 0.1 * noise(x * 0.52, z * 0.52)

  // Distance fields (> 0 = land) for expanded peninsulas & valley links.
  const nwGrove = (1 - hypot((x + 96) / 76, (z + 88) / 60)) * 62 + warp * 0.85
  const nwNeck = (1 - hypot((x + 56) / 36, (z + 64) / 28)) * 30 + warp * 0.4
  const westArm = (1 - hypot((x + 138) / 32, (z + 20) / 68)) * 32 + warp * 0.55

  const wCrag = (1 - hypot((x + 128) / 58, (z - 36) / 58)) * 54 + warp * 0.72
  const wNeck = (1 - hypot((x + 76) / 38, (z - 58) / 26)) * 26 + warp * 0.35

  const swTidepool = (1 - hypot((x + 114) / 62, (z - 122) / 52)) * 54 + warp * 0.65
  const swNeck = (1 - hypot((x + 82) / 42, (z - 90) / 36)) * 32 + warp * 0.4
  const swWestLink = (1 - hypot((x + 140) / 30, (z - 84) / 42)) * 28 + warp * 0.35

  const nOrchard = (1 - hypot((x - 42) / 68, (z + 122) / 52)) * 56 + warp * 0.7
  const nOrchardNeck = (1 - hypot((x - 16) / 38, (z + 82) / 30)) * 28 + warp * 0.35
  const nMidLink = (1 - hypot((x + 22) / 62, (z + 108) / 48)) * 48 + warp * 0.35

  const nwPinecrest = (1 - hypot((x + 68) / 66, (z + 148) / 46)) * 54 + warp * 0.68
  const nRidgeLink = (1 - hypot((x + 12) / 44, (z + 142) / 28)) * 32 + warp * 0.35

  const eBlossom = (1 - hypot((x - 156) / 64, (z + 40) / 56)) * 56 + warp * 0.75
  const eBlossomLink = (1 - hypot((x - 98) / 44, (z + 16) / 38)) * 32 + warp * 0.42
  const eNorthLink = (1 - hypot((x - 108) / 52, (z + 82) / 34)) * 30 + warp * 0.38

  const seBody = (1 - hypot((x - 106) / 86, (z - 88) / 70)) * 68 + warp * 0.8
  const seLink = (1 - hypot((x - 62) / 42, (z - 58) / 34)) * 32 + warp * 0.4
  const seIsletSouth = (1 - hypot((x - 106) / 48, (z - 146) / 28)) * 30 + warp * 0.35
  const seCape = (1 - hypot((x - 162) / 34, (z - 92) / 46)) * 32 + warp * 0.38

  const dNw = smaxC2(smaxC2(nwGrove, nwNeck, 14), westArm, 16)
  const dW = smaxC2(wCrag, wNeck, 14)
  const dSw = smaxC2(smaxC2(swTidepool, swNeck, 14), swWestLink, 14)
  const dN = smaxC2(smaxC2(smaxC2(nOrchard, nOrchardNeck, 14), nMidLink, 14), smaxC2(nwPinecrest, nRidgeLink, 16), 16)
  const dE = smaxC2(smaxC2(eBlossom, eBlossomLink, 14), eNorthLink, 14)
  const dSe = smaxC2(smaxC2(smaxC2(seBody, seLink, 14), seIsletSouth, 12), seCape, 12)
  const outerD = smaxC2(smaxC2(smaxC2(dNw, dW, 18), smaxC2(dSw, dN, 18), 18), smaxC2(dE, dSe, 18), 18)

  if (outerD < -34) return -7

  // Ensure solid dry ground under all lagoon bridge endpoints, pier landings & central Lantern Islet.
  const structureSupports = max(
    (1 - hypot((x - 68) / 13, (z - 98) / 13)) * 12,
    (1 - hypot((x - 146) / 14, (z - 92) / 14)) * 12,
    (1 - hypot((x - 106) / 14, (z - 137) / 14)) * 12,
    (1 - hypot((x - 106) / 16, (z - 98) / 16)) * 14,
    (1 - hypot((x - 88) / 10, (z - 67) / 10)) * 10,
    (1 - hypot((x - 124) / 10, (z - 69) / 10)) * 10
  )
  let d = smaxC2(outerD, structureSupports, 3.5)

  // Carve expanded Starlight Lagoon turquoise ring + South Harbor channel while leaving Central Lantern Islet (106,98) dry!
  const lx = (x - 108) * 0.96 + (z - 98) * 0.28
  const lz = -(x - 108) * 0.28 + (z - 98) * 0.96
  const lagoonPool = (hypot(lx / 31.5, lz / 25.5) - 1) * 20 + noise(x * 0.08, z * 0.08) * 0.9
  const isletKeep = (1 - hypot((x - LANTERN_ISLET_SITE.x) / 12.2, (z - LANTERN_ISLET_SITE.z) / 11.4)) * 18
  // Also keep South channel opening SE/SW past the South peninsula so lagoon tides connect to the ocean.
  const southOutlet = (hypot((x - 132 - (z-122)*0.26) / 17, (z - 148) / 50) - 1) * 20 + warp * 0.36
  const swOutlet = (hypot((x - 86) / 12, (z - 115) / 17) - 1) * 12 + warp * 0.4
  const lagoonRing = smaxC2(min(lagoonPool, southOutlet, swOutlet), isletKeep, 3.2)

  // Carve SW Emerald Tidepool turquoise cove passing right underneath the Natural Sea Arch!
  const tideCove = (hypot((x + 122) / 14, (z - 134) / 16) - 1) * 16 + noise(x * 0.1, z * 0.1) * 0.8
  const tideChannel = (hypot((x + 126) / 8.5, (z - 156) / 24) - 1) * 14
  const waterCut = min(lagoonRing, sminC2(tideCove, tideChannel, 3.5))
  d = sminC2(d, waterCut, 3.2)

  // Keep central Lantern Islet with a smooth coastal apron around the Tea Pavilion
  const isletCore = (1 - hypot((x - LANTERN_ISLET_SITE.x) / 11.8, (z - LANTERN_ISLET_SITE.z) / 11.2)) * 15
  d = smaxC2(d, isletCore, 3.0)

  // Region target base heights.
  const hNw = 8.8 + 5.2 * hillAt(x, z, -96, -92, 46, 38) + 3.2 * hillAt(x, z, -124, -68, 28, 28) + roll
  const hW = 9.5 + 11.8 * hillAt(x, z, -124, 34, 36, 36) + 3.4 * hillAt(x, z, -134, -22, 22, 34) + roll * 0.85
  const hSw = 4.6 + 6.8 * hillAt(x, z, -134, 108, 24, 24) + 3.2 * hillAt(x, z, -100, 122, 22, 18) + roll * 0.55
  const hOrchard = 7.8 + 3.4 * hillAt(x, z, 52, -134, 38, 28) + roll * 0.55
  const hPinecrest = 14.5 + 9.2 * hillAt(x, z, -68, -148, 42, 32) + roll * 0.75
  const hBlossom = 10.6 + 3.8 * hillAt(x, z, 154, -40, 38, 32) + roll * 0.65
  const hSe =
    3.2 +
    4.6 * hillAt(x, z, 106, 46, 34, 20) +
    3.2 * hillAt(x, z, 156, 84, 24, 28) +
    2.8 * hillAt(x, z, 106, 146, 28, 18) +
    2.4 * hillAt(x, z, 62, 98, 14, 14) +
    roll * 0.42

  const wNw = hillAt(x, z, -100, -80, 68, 56) + hillAt(x, z, -134, -24, 34, 48) * 0.75
  const wWest = hillAt(x, z, -124, 34, 48, 54)
  const wSw = hillAt(x, z, -116, 122, 52, 48)
  const wOrch = hillAt(x, z, 42, -122, 58, 48)
  const wPine = hillAt(x, z, -68, -148, 58, 44)
  const wBlos = hillAt(x, z, 154, -40, 62, 54)
  const wSe = hillAt(x, z, 106, 90, 82, 68) + 0.08
  const targetBase =
    (hNw * wNw + hW * wWest + hSw * wSw + hOrchard * wOrch + hPinecrest * wPine + hBlossom * wBlos + hSe * wSe) /
    (wNw + wWest + wSw + wOrch + wPine + wBlos + wSe)

  // Sandy crescent beaches around Starlight Lagoon & Emerald Tidepool Cove.
  const sandyZone = clamp(sstep((2.5 - waterCut) / 10) + sstep((x - 52) / 30) * sstep((z - 42) / 30) * 0.8)
  const sandSlope = d * 0.22 + max(0, d - 9) * 0.28
  const bluff = targetBase * sstep((d + 3.5) / 22) + min(d, 0) * 0.52
  let y = mix(bluff, min(targetBase, sandSlope), sandyZone)

  // Regional scenic plateaus & carved inland pond basins
  y = mix(y, 12.6, 0.78 * sstep((18 - hypot(x + 92, z + 86)) / 10)) // Whispering Birch clearing
  y = mix(y, 21.5, 0.92 * sstep((17 - hypot(x + 124, z - 34)) / 10)) // Misty Crag Overlook
  y = mix(y, 21.2, 0.92 * sstep((11 - hypot(x + 136, z - 24)) / 6)) // High Windmill pad
  y = mix(y, BLOSSOM_SHRINE_SITE.y, 0.95 * sstep((16 - hypot(x - BLOSSOM_SHRINE_SITE.x, z - BLOSSOM_SHRINE_SITE.z)) / 8))
  y = mix(y, 8.2, 0.94 * sstep((18 - hypot(x - 52, z + 124)) / 9)) // Orchard Farmstead yard
  y = mix(y, 22.8, 0.98 * sstep((21 - hypot(x + 65, z + 152)) / 8)) // Pinecrest Observatory & Camp plaza
  y = mix(y, 8.85, 0.92 * sstep((13 - hypot(x + 134, z - 102)) / 8.5)) // Tidepool Gliding Deck pad
  y = mix(y, 3.15, 0.95 * sstep((11 - hypot(x + 102, z - 120)) / 5.5)) // Tidepool Lookout/Campfire shelf

  // Lagoon Cottage gentle terraced back slope (zero excavated cliff pit!) + Seaside boardwalk + Lantern Islet apron
  y = gradePad(y, x, z, LAGOON_COTTAGE_SITE.x, LAGOON_COTTAGE_SITE.z, 1, 0, 5.0, 4.2, 1.85, 16.5, 0.92)
  y = gradePad(y, x, z, LAGOON_COTTAGE_SITE.x, LAGOON_COTTAGE_SITE.z, 1, 0, 3.8, 3.2, 1.85, 3.2, 1)
  y = gradePad(y, x, z, 106, 68.5, 1, 0, 3.8, 22.5, 1.45, 7.2, 1) // Lagoon seaside boardwalk shelf
  y = gradePad(y, x, z, LANTERN_ISLET_SITE.x, LANTERN_ISLET_SITE.z, 1, 0, 7.5, 7.5, LANTERN_ISLET_SITE.y, 4.8, 1)

  // Carve smooth submerged bay bed under bridges & piers BEFORE grading flat endpoint pads.
  const lagoonFloor = sstep((2.2 - waterCut) / 5.5) * sstep((outerD + 4) / 10)
  y = mix(y, max(-2.45, -0.3 + d * 0.28), lagoonFloor)

  // 100% FLAT (weight = 1.0) oriented C2 approach pads for EVERY bridge end and EVERY wooden pier shoreline landing!
  for (const b of lagoonBridges) {
    const ux = b.bx - b.ax, uz = b.bz - b.az
    const span = hypot(ux, uz)
    const nx = ux / span, nz = uz / span
    const padHalfW = b.width * 0.5 + 1.5
    // Keep center of channel cleanly submerged so sand never peeks through below bridge entry threshold
    const cAx = b.ax - nx * 1.65,
      cAz = b.az - nz * 1.65
    const cBx = b.bx + nx * 1.65,
      cBz = b.bz + nz * 1.65
    y = gradePad(y, x, z, cAx, cAz, nx, nz, padHalfW, 2.4, b.endYA, 4.2, 1)
    y = gradePad(y, x, z, cBx, cBz, nx, nz, padHalfW, 2.4, b.endYB, 4.2, 1)
    // Ensure middle channel stays submerged cleanly below -1.6m under arch span
    const along = (x - b.ax) * nx + (z - b.az) * nz
    const across = abs((x - b.ax) * nz - (z - b.az) * nx)
    if (along > 2.2 && along < span - 2.2 && across < 9) {
      const m = sstep(min(along - 1.7, span - 1.7 - along) / 4.5) * sstep((9 - across) / 3.5)
      y = mix(y, min(y, -2.0), m)
    }
  }
  for (const p of PIER_SPECS) {
    const pl = hypot(p.dx, p.dz) || 1
    const nx = p.dx / pl,
      nz = p.dz / pl
    // Shoreline landing pad at (p.x, p.z) flush with p.deckY - 0.14 (zero diagonal sand cuts!)
    y = gradePad(y, x, z, p.x - nx * 1.2, p.z - nz * 1.2, nx, nz, p.width * 0.5 + 1.15, 1.85, p.deckY - 0.14, 3.6, 1)
    // Dip gently below waterline under waterward pilings (along >= 2.1)
    const along = (x - p.x) * nx + (z - p.z) * nz
    const across = abs((x - p.x) * nz - (z - p.z) * nx)
    if (along > 2.1 && along < p.length + 2.5 && across < p.width + 1.8) {
      const dip = sstep((along - 2.1) / 2.0) * sstep((p.width + 1.8 - across) / 1.8)
      y = mix(y, min(y, -1.15), dip)
    }
  }

  return mix(max(y,-7),-7,sstep((-outerD-14)/20))
}

export const DECKS = [GLIDE_DECK_SPEC, TIDEPOOL_DECK_SPEC, OBSERVATORY_DECK_SPEC]
export const STAIRS = [
  { x: 185, z: -48, endX: 201, endZ: -58, base: 12.6, top: 25, width: 2.6 },
  { x: 99, z: 59, endX: 99, endZ: 43, base: 1.85, top: 6.2, width: 2.2, shoulder: 4.8 },
  { x: -56, z: -171, endX: -48.55, endZ: -187.5, base: 22.8, top: 28, width: 3 }
]
const LANDINGS = [[-45,-258,12,43],[-57,0,7,3.4],[-108,259,7,8],[0,219,5,3.15],
  [-68,-148,9,22.8],[-102,120,4.2,3.15],[80,74,2.1,2],[131,74.5,2.1,1.75],
  [154,-40,3.6,11.8],[44,-118,2,8.2],[60,-118,3,8.2],[106,56,4,1.85]]
// Surface grading and planting exclusions read the same pad records.
export const SITE_PADS = [
  ...LANDINGS.map(([x,z,r,y])=>({x,z,y,r,margin:r+1,fade:10})),
  ...VILLAGE.map(p=>({...p,ux:sin(p.yaw),uz:cos(p.yaw),w:3.75,l:4.3,fade:9,square:5.5})),
  ...VALLEY_MILLS.map(([x,z,y])=>({x,z,y,ux:1,uz:0,w:4,l:4,margin:sqrt(26),fade:10})),
  {x:-205,z:201,y:3.18,r:1.86,margin:2.55,fade:2.4}
]
export function excludesPlanting(x,z) {
  for (const p of SITE_PADS) {
    const u=x-p.x,v=z-p.z
    if(p.square ? abs(u)<p.square && abs(v)<p.square : u*u+v*v < p.margin*p.margin) return true
  }
  return false
}
export function gradeSites(y,x,z) {
  for (const p of SITE_PADS) {
    const outer=(p.r || p.w+p.l)+p.fade
    if(abs(x-p.x)>=outer||abs(z-p.z)>=outer)continue
    if(p.r) y=mix(y,p.y,sstep((outer-hypot(x-p.x,z-p.z))/p.fade))
    else y=gradePad(y,x,z,p.x,p.z,p.ux,p.uz,p.w,p.l,p.y,p.fade)
  }
  return y
}
const ponds = [BLOSSOM_POND, ORCHARD_POND]
export function waterLevelAt(x,z) {
  for (const p of ponds) {
    if (((x-p.x)/p.rx)**2 + ((z-p.z)/p.rz)**2 <= 1) return p.waterY
  }
  return WATER_LEVEL
}

function progress(b,x,z) {
  const dx = b.endX-b.x, dz = b.endZ-b.z
  return clamp(((x-b.x)*dx+(z-b.z)*dz)/(dx*dx+dz*dz))
}
function channelDistance(b,x,z,t=progress(b,x,z)) {
  return hypot(x-mix(b.x,b.endX,t), z-mix(b.z,b.endZ,t))
}

// A warped coast distance for each headland. Shallow sand spits and high
// ridges have different inland profiles, with the same submerged toe.
const headlands = [
  [-188,-151,91,68,17],[-243,-99,48,74,12],[-114,-186,67,39,16],
  [-54,-260,89,58,36],[13,-238,61,41,26],[-57,-181,47,49,26],
  [204,-104,75,86,24],[253,-45,55,69,15],[155,-148,71,44,18],[126,-111,49,63,14],
  [200,54,43,47,7],[212,99,26,38,5],[66,147,31,26,4],
  [-205,205,43,39,5],[-236,180,28,27,4],[-163,147,23,21,4],
  [-108,259,38,47,8],[-76,282,29,20,4],[-221,272,17,13,3],
  [0,219,52,43,5],[22,188,20,27,4],[42,234,33,22,3],
  [177,175,29,10,2],[203,159,15,10,2],[-168,253,13,9,2]
]
const lagoonBridges = BRIDGE_SPECS.slice(0,3)
const spans = BRIDGE_SPECS.slice(3).map(b => {
  const length = hypot(b.bx-b.ax,b.bz-b.az)
  return {...b, length, ux:(b.bx-b.ax)/length, uz:(b.bz-b.az)/length}
})
function surface(x, z) {
  const core = coreSurface(x,z)
  const protect = sstep((1 - hypot((x + 28) / 56, (z - 4) / 38)) * 2.5)
  const original = mix(regionSurface(x,z),-7,protect)
  let y = core <= -6.99 && original <= -6.99 ? -7 : smaxC2(core,original,1.85)
  const warp = 8*noise(x*.027,z*.024) + 3*noise(x*.069+4,z*.061)
  const roll = 2.7*noise(x*.029,z*.036)+0.8*noise(x*.091,z*.085)
  for (const [cx,cz,rx,rz,h] of headlands) {
    if (abs(x-cx)>rx+32 || abs(z-cz)>rz+32) continue
    const d = (1-hypot((x-cx)/rx,(z-cz)/rz))*min(rx,rz) + warp*min(1,rx/50)
    if (d < -18) continue
    const inland = h + roll * min(1,h/10)
    const rise = max(0,d)
    const profile = min(d,0)*0.42 + inland * ease(rise/(13+h*0.91))
    y = smaxC2(y,profile,2.1)
  }
  if (abs(x+57)<40 && abs(z-1)<36) {
    const d = (1-hypot((x+57)/17,(z-1)/14))*14+warp*0.31
    y = mix(y,smaxC2(y, min(3.6,d*.45), 1.2),sstep((d+17)/7))
  }
  if (z < -168) {
    // The north approach climbs through the saddle. The bridge clears a real ravine.
    y = mix(y, 7 + 0.55*roll, sstep((22-abs(z+211+3*sin(x*.12)))/16)*sstep((55-abs(x+46))/25))
    y = mix(y, 36 + (clamp((-232-z)/20))*7, sstep((24-hypot(x+43,z+242))/15))
  }
  if (x>73 && x<135 && z>29 && z<73) {
    const hillside = 1.85 + 4.6*sstep((52-z)/12)
    y = mix(y,hillside,sstep((30-abs(x-106))/15)*sstep((z-29)/12)*sstep((67-z)/6))
    y = gradePad(y,x,z,106,64,1,0,2.42,14,1.45,3)
  }
  if (x>70 && x<142 && z>58 && z<81) y = gradePad(y,x,z,106,66.5,1,0,4.9,22,1.40,4.2)
  for (const pond of ponds) {
    if (abs(x-pond.x)>20 || abs(z-pond.z)>19) continue
    const d = hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz) + 0.035*noise(x*.31,z*.31)
    const bank = pond.waterY - 1.72 + 2.42*sstep((d-0.4)/0.72)
    y = mix(y,bank,sstep((1.82-d)/0.76))
  }
  for (const f of FALLS) {
    if (abs(x-f.x)>37 || abs(z-f.z)>40) continue
    const t = progress(f,x,z), d = channelDistance(f,x,z,t)
    const bed = mix(f.top-0.6,f.bottom-1.5,t)
    y = mix(y,bed,sstep((f.width*0.55+11-d)/11))
  }
  y=gradeSites(y,x,z)
  for (const d of DECKS) {
    const ux = sin(d.yaw), uz = -cos(d.yaw)
    if (abs(x-d.x)>24 || abs(z-d.z)>24) continue
    y = gradePad(y,x,z,d.x,d.z,ux,uz,d.width*.5+1,1,d.level-.15,5)
    y = gradePad(y,x,z,d.x+ux*d.length*.5,d.z+uz*d.length*.5,ux,uz,d.width*.5+.8,d.length*.5,min(y,d.level-.26),4)
  }
  for (const b of spans) {
    const along = (x-b.ax)*b.ux+(z-b.az)*b.uz
    const across = abs((x-b.ax)*b.uz-(z-b.az)*b.ux)
    if (across > 21 || along < -19 || along > b.length+19) continue
    const gap = min(along,b.length-along)
    const grade = mix(b.endYA,b.endYB,clamp((along-1)/(b.length-2)))
    const low = b.id === 'skybridge' ? 8 : b.id === 'drum' ? 9.45 : b.id === 'sakura' ? 16 : -2.2
    const depth = b.id === 'skybridge' ? 18 : b.id === 'sakura' ? 10 : 7
    const target = mix(grade,low,ease((gap-.65)/depth))
    const edge = hypot(max(0,across-b.width*.5-1.5),max(0,-gap-2.5))
    // Keep the drum bridge channel inside the pond. A wide coastal falloff
    // here excavates a dry trench behind the southern bank.
    const reach = b.id === 'drum' ? sstep((4.5-across)/2.85) : 1
    y = mix(y,gap>1 ? min(y,target) : y, reach*sstep((14-edge)/14))
    y = mix(y,target,reach*sstep((12-edge)/12)*sstep((depth+4-gap)/4))
  }
  for (const s of STAIRS) {
    if (abs(x-s.x)>30 || abs(z-s.z)>32) continue
    const t = progress(s,x,z)
    // Leave the hillside cottage pad outside the garden stair shoulder.
    const shoulder=s.shoulder??8
    y = mix(y,mix(s.base,s.top,t)-.16,sstep((s.width*.5+shoulder-channelDistance(s,x,z,t))/(shoulder-2.1)))
  }
  for(const b of spans) {
    if (b.id==='drum') {
      y = gradePad(y,x,z,b.bx+b.ux,b.bz+b.uz,b.ux,b.uz,b.width*.5+1,1.65,b.endYB,2)
      continue
    }
    if (b.id !== 'sakura' && b.id !== 'skybridge') continue
    const sign=b.id==='sakura'?1:-1, u=sign===1?b.length:0
    y = gradePad(y,x,z,b.ax+(u+sign)*b.ux,b.az+(u+sign)*b.uz,b.ux,b.uz,b.width*.5+.9,1.8,sign===1?b.endYB:b.endYA,1.9)
  }
  // Reconcile the plunge pool and the bridge cuts with the free water
  // boundary. Leave the inner basin deep enough for the koi routes.
  for (const p of ponds) {
    if (abs(x-p.x)>18 || abs(z-p.z)>15) continue
    const d=hypot((x-p.x)/p.rx,(z-p.z)/p.rz)
    const rim=p.waterY-1.76+2.28*sstep((d-.64)/.38)
    y=mix(y,max(y,rim),sstep((1.53-d)/.42))
  }
  if (z>60 && z<82 && x>74 && x<140) {
    y=gradePad(y,x,z,106,67.7,1,0,3.75,22.1,1.4,2.8)
    for (const p of PIER_SPECS) {
      const n=hypot(p.dx,p.dz)
      y=gradePad(y,x,z,p.x,p.z,p.dx/n,p.dz/n,p.width/2+.8,1.25,p.deckY-.14,1.4)
    }
  }
  return max(-7,y)
}

const HALF = WORLD_HALF,
  N = 721,
  STEP = (HALF * 2) / (N - 1)
const heights = new Float32Array(N * N)
for (let i = 0; i < N * N; i++) heights[i] = surface((i % N) * STEP - HALF, floor(i / N) * STEP - HALF)

// Bound the steepest eroded banks without disturbing the shard circuit.
// Alternating sweeps carry the correction down the slope in either direction.
for (let sweep=0; sweep<3; sweep++) {
  for (let i=1; i<N*N-1; i++) {
    const k = sweep%2 ? N*N-1-i : i
    if (k<N || k>=N*(N-1)) continue
    const x=k%N-HALF, z=floor(k/N)-HALF
    if (abs(x)<80 && abs(z)<80) continue
    heights[k] = max(heights[k], max(heights[k-1],heights[k+1],heights[k-N],heights[k+N])-1.97)
  }
}

// Extend the shelf beyond the old seven-metre modelling floor. Propagate
// the shallow profile outwards with a bounded slope, then soften the joins
// with a separable Gaussian. Both the ground and the depth atlas read this
// same field. Never relocate a shoreline, wading path or pond.
export const SEA_FLOOR = -24
function gradeShelf() {
  const field = heights.slice()
  for(let k=0;k<field.length;k++){
    const d=-field[k]
    field[k]=clamp((d-1.5)/5.5)**2*(SEA_FLOOR+7)+Math.min(-1.48,field[k])
  }
  for(const step of [1,-1]){
    const row=step*N
    for(let i=N+1;i<field.length-N-1;i++){
      const k=step>0?i:field.length-1-i
      if(k%N===0 || k%N===N-1)continue
      field[k]=max(field[k],field[k-step]-.41,field[k-row]-.41,
        field[k-row-1]-.58,field[k-row+1]-.58)
    }
  }
  const temp=field.slice()
  function blur(src,dst,step){
    for(let j=2;j<N-2;j++)for(let k=j*N+2;k<(j+1)*N-2;k++){
      dst[k]=(src[k-2*step]+4*src[k-step]+6*src[k]+4*src[k+step]+src[k+2*step])/16
    }
  }
  for(let i=0;i<4;i++){
    blur(field,temp,1)
    blur(temp,field,N)
  }
  for(let i=0;i<field.length;i++){
    const d=-heights[i]
    if(d>1.48) heights[i]=mix(heights[i],field[i],sstep((d-1.48)/1.25))
  }
}
gradeShelf()

// Sample exactly the same two triangles that are sent to the GPU.
export function height(x, z) {
  x = (x + HALF) / STEP
  z = (z + HALF) / STEP
  if (x < 0 || z < 0 || x >= N - 1 || z >= N - 1) return SEA_FLOOR
  const i = floor(x) + N * floor(z),
    a = x % 1,
    b = z % 1
  return a + b < 1
    ? heights[i] * (1 - a - b) + heights[i + 1] * a + heights[i + N] * b
    : heights[i + N + 1] * (a + b - 1) + heights[i + 1] * (1 - b) + heights[i + N] * (1 - a)
}

// Bake the distance to each footpath once. This also lets scattered objects
// follow precisely the same route as the color on the terrain.
export const trails = [
  // Trail 0: Shell Beach -> Sunward Hill -> Gull Point -> Lighthouse
  [
    [-47, 56],
    [-38, 60],
    [-26, 60],
    [-13, 54],
    [-5, 53],
    [3, 49],
    [8, 49],
    [10, 43],
    [10, 38],
    [11, 33],
    [16, 26],
    [17, 20],
    [12, 11],
    [12, 3],
    [19, 2],
    [30, 0],
    [35, -7],
    [32, -16],
    [26, -19]
  ],
  // Trail 1: Core cross-island ridge -> Foxglove -> East Haven -> Dawn Peak -> North Pass -> Windmill Ridge
  [
    [17, 20],
    [24, 25],
    [34, 24],
    [42, 28],
    [53, 24],
    [61, 24],
    [68, 16],
    [63, 6],
    [65, -5],
    [56, -20],
    [55, -33],
    [45, -42],
    [31, -50],
    [16, -52],
    [0, -48],
    [-16, -55],
    [-27, -51],
    [-36, -50]
  ],
  // Trail 2: North Pass -> Lighthouse
  [
    [0, -48],
    [7, -38],
    [15, -36],
    [24, -31],
    [26, -19]
  ],
  // Trail 3: Lighthouse -> East Cottage
  [
    [26, -19],
    [37, -23],
    [46, -20],
    [56, -20]
  ],
  // Trail 4: Whispering Birch & Autumn Grove (NW Highland -> Western Ridge Arm)
  [
    [-36, -50],
    [-49, -56],
    [-61, -63],
    [-72, -70],
    [-84, -79],
    [-95, -87],
    [-112, -93],
    [-128, -82],
    [-136, -60],
    [-136, -32],
    [-134, -4],
    [-131, 18]
  ],
  // Trail 5: Starlight Lagoon & Floating Lantern Islet Bridges Loop (SE Coast)
  [
    [61, 24],
    [67, 38],
    [72, 54],
    [78, 67],
    [88, 70],
    [106, 68],
    [124, 71],
    [138, 76],
    [144, 92],
    [116, 98],
    [96, 98],
    [71, 98],
    [63, 84],
    [72, 68],
    [52, 60],
    [38, 44],
    [42, 28]
  ],
  // Trail 6: Misty Crag Overlook Switchback (Shell Beach -> Summit Plateau & Gliding Deck)
  [
    [-47, 56],
    [-62, 58],
    [-78, 62],
    [-98, 66],
    [-118, 62],
    [-134, 52],
    [-136, 36],
    [-131, 18]
  ],
  // Trail 7: Summit spur to panoramic gliding deck
  [
    [-136, 36],
    [-126, 34],
    [-117, 34]
  ],
  // Trail 8: Blossom Terrace & Pond Shrine (East Haven -> Sakura Highland -> Dawn Peak)
  [
    [68, 16],
    [84, 4],
    [106, -12],
    [128, -28],
    [152, -40],
    [156, -58],
    [136, -74],
    [96, -76],
    [64, -60],
    [45, -42]
  ],
  // Trail 9: Sunlit Orchard & Pinecrest Camp Observatory Loop (North Pass -> Farmstead -> Observatory)
  [
    [0, -48],
    [14, -74],
    [30, -98],
    [42, -118],
    [54, -124],
    [42, -142],
    [8, -146],
    [-34, -144],
    [-68, -148],
    [-86, -134],
    [-94, -112],
    [-95, -87]
  ],
  // Trail 10: Emerald Tidepool Cliffs & South Lagoon Boardwalk Spur
  [
    [-47, 56],
    [-66, 76],
    [-84, 98],
    [-102, 120],
    [-122, 110],
    [-134, 102],
    [-144, 84],
    [-142, 62],
    [-134, 52]
  ],
  // Trail 11: Lantern Islet South Bridge -> South Lagoon Beach
  [
    [106, 98],
    [106, 114],
    [106, 134],
    [106, 146]
  ],
  [[-131,18],[-115,10],[-99,7],[-70,3],[-58,3],[-50,6]],
  [[-86,-134],[-108,-149],[-136,-157],[-153,-146],[-176,-148],[-187,-152],[-205,-155],[-217,-151],[-236,-129],[-239,-96],[-219,-78]],
  [[-153,-146],[-149,-173],[-165,-196],[-201,-199],[-218,-187]],
  [[-68,-148],[-69,-162],[-56,-171],[-48,-191],[-42,-232],[-39,-240],[-49,-246],[-45,-258],[-24,-268],[5,-261],[26,-242]],
  [[156,-58],[170,-73],[184,-95],[193,-86],[201,-64],[201,-58],[185,-48],[181,-42],[159,-46],[152,-40]],
  [[193,-86],[211,-86],[233,-102],[246,-123],[225,-142],[190,-137],[158,-150],[129,-132],[97,-123],[73,-129],[54,-124]],
  [[201,-64],[230,-54],[250,-27],[223,-8],[202,1],[186,-14],[156,-22]],
  [[-134,102],[-141,120],[-149,135],[-151,152],[-188,183],[-202,193],[-204,204],[-177,215],[-131,249],[-108,265],[-83,247],[-35,221],[-14,211],[1,215],[27,199],[72,154],[83,140],[106,134]],
  [[144,92],[145,105],[171,114],[192,91],[207,61],[184,50],[156,60],[134,70],[124,71]],
  [[99,67],[99,59],[99,43],[90,40],[72,54]],
]
const clearings = [
  [8, 49, 5],
  [26, -19, 7.4],
  [10, 38, 3],
  [-47, 56, 3],
  [0, -48, 3],
  [31, -50, 3],
  [68, 16, 3],
  [42, 28, 3],
  [12, 3, 3],
  [56, -20, 3],
  [-36, -50, 3],
  [-13, 54, 3],
  [17, 20, 3],
  // Outer regional clearings for shrines, orchard cottages, camps, piers & bridges
  [-92, -86, 6.2],
  [-72, -70, 4.5],
  [-114, -94, 4.5],
  [-124, 34, 6.0],
  [-136, 24, 5.2],
  [-108, 34, 5.5],
  [106, 56, 6.8],
  [106, 68, 14.0],
  [106, 98, 10.5],
  [88, 71, 4.6],
  [124, 73, 4.6],
  [71, 98, 5.0],
  [144, 92, 5.0],
  [106, 134, 5.2],
  [154, -40, 9.5],
  [170, -48, 12.5],
  [46, -120, 12.0],
  [24, -114, 10.5],
  [-68, -148, 9.5],
  [-60, -158, 7.0],
  [-102, 120, 7.2],
  [-134, 108, 5.5]
]

// Small terraces give each sun shard a gentle landing, with a blended
// shoulder so the surrounding slopes stay continuous and climbable.
for (const [x, z] of clearings.slice(2, 9)) {
  const h = height(x, z),
    col = floor((x + HALF) / STEP),
    row = floor((z + HALF) / STEP)
  for (let i = col - 6; i <= col + 6; i++)
    for (let j = row - 6; j <= row + 6; j++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue
      const d = hypot(i * STEP - HALF - x, j * STEP - HALF - z)
      heights[i + j * N] = mix(heights[i + j * N], h, 0.9 * ease((4.7 - d) / 3.35))
    }
}
const trailMap = new Float32Array(N * N).fill(8)
function bakeTrails() {
  for (const waypoints of trails) {
    const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    for (const { x, z } of curve.getPoints(waypoints.length * 45)) {
      const u = (x + HALF) / STEP,
        v = (z + HALF) / STEP
      for (let j = max(0, floor(v) - 7); j <= min(N - 1, v + 7); j++)
        for (let i = max(0, floor(u) - 7); i <= min(N - 1, u + 7); i++) {
          const d = (u - i) ** 2 + (v - j) ** 2
          const k = i + j * N
          if (d * STEP * STEP < trailMap[k] ** 2) trailMap[k] = sqrt(d) * STEP
        }
    }
  }
}
export function pathDistance(x, z) {
  const u = (x + HALF) / STEP,
    v = (z + HALF) / STEP
  if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return 8
  const i = floor(u) + floor(v) * N
  return (
    mix(mix(trailMap[i], trailMap[i + 1], u % 1), mix(trailMap[i + N], trailMap[i + N + 1], u % 1), v % 1) +
    0.24 * noise(x * 0.74, z * 0.74) +
    0.22 * noise(x * 0.18, z * 0.18)
  )
}
const path = pathDistance
export const cleared = (x, z, r = 0) =>
  path(x, z) < r + 1.35 ||
  inStructureFootprint(x, z, r + 1.3, r + 2.8) ||
  clearings.some(([a, b, d]) => (a - x) ** 2 + (b - z) ** 2 < (d + r) ** 2)

export function normalAt(x, z) {
  const eps = 0.65
  const dx = height(x - eps, z) - height(x + eps, z)
  const dy = 2 * eps
  const dz = height(x, z - eps) - height(x, z + eps)
  const len = hypot(dx, dy, dz) || 1
  return { x: dx / len, y: dy / len, z: dz / len }
}

// Deterministic placement & grounding solver shared by trees, rocks, shrubs, and props.
export function canPlaceProp(x, z, obstacles, opts = {}) {
  const {
    minY = WATER_LEVEL + 1.5,
    maxY = 60,
    minNormalY = 0.88,
    trailPad = 1.2,
    minDist = 2.8,
    avoidClearings = true
  } = opts
  const y = height(x, z)
  if (!Number.isFinite(y) || y < minY || y > maxY) return false
  if (normalAt(x, z).y < minNormalY) return false
  if (avoidClearings) {
    if (cleared(x, z, trailPad)) return false
  } else if (path(x, z) < trailPad + 1.35) return false
  const minDistSq = minDist * minDist
  if (obstacles.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < max(minDistSq, (o.r + 0.5) ** 2))) return false
  return true
}

const meadow = new THREE.Color(0x689445)
const ochre = new THREE.Color(0xc8b44d)
const lush = new THREE.Color(0x25695c)
const autumn = new THREE.Color(0xc78946)
const rock = new THREE.Color(0x706870)
const sand = new THREE.Color(0xfbd391)
const shore = new THREE.Color(0xae8470)
const dirt = new THREE.Color(0xdca874)
function meadowTint(x, z) {
  return (
    noise(x * 0.087, z * 0.087) * 0.69 + noise(x * 0.275, z * 0.275) * 0.34 + noise(x * 0.94, z * 0.94) * 0.16
  )
}
function grassColor(col, shade, x = 0, z = 0) {
  col.copy(meadow).lerp(shade > 0 ? ochre : lush, clamp(Math.abs(shade)))
  const grove = sstep((1 - hypot((x + 92) / 68, (z + 86) / 56)) * 1.6)
  if (grove > 0) col.lerp(autumn, grove * clamp(0.18 + 0.24 * shade))
  return col
}
// Coarse, view-independent ambient occlusion for exposed roots, boulders
// and hollows. Applied to terrain and vegetation so the colors stay in sync.
const occlusion = new Float32Array(N * N)
function bakeOcclusion(obstacles, treeCount) {
  occlusion.fill(1)
  for (let i = N * 5; i < N * (N - 5); i++) {
    const hollow =
      (heights[i - 5] + heights[i + 5] + heights[i + N * 5] + heights[i - N * 5]) * 0.25 - heights[i]
    occlusion[i] = 1 - 0.38 * clamp(hollow * 0.67)
  }
  for (let i = 0; i < obstacles.length; i++) {
    const { x, z, r } = obstacles[i],
      tree = i < treeCount
    const w = (tree ? r * 12 + 1 : r * 2.1 + 0.35) / STEP
    const u = (x + HALF) / STEP,
      v = (z + HALF) / STEP
    for (let a = max(0, floor(u - w)); a <= min(N - 1, u + w); a++)
      for (let b = max(0, floor(v - w)); b <= min(N - 1, v + w); b++) {
        const dist = hypot(a - u, b - v) / w
        const shadow = tree ? 0.44 * ease(1 - dist) + 0.45 * ease(1 - dist * 3) : 0.82 * ease(1 - dist * 0.96)
        occlusion[a + b * N] = max(0.16, occlusion[a + b * N] * (1 - shadow))
      }
  }
}
function occlude(x, z) {
  const i = min(N - 1, max(0, Math.round((x + HALF) / STEP)))
  const j = min(N - 1, max(0, Math.round((z + HALF) / STEP)))
  return occlusion[i + N * j]
}
function groundMesh(scene) {
  const geometry = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N - 1, N - 1)
  geometry.rotateX(-PI / 2)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) positions.setY(i, heights[i])
  geometry.computeVertexNormals()
  const indices = []
  for (let i = 0; i < geometry.index.count; i += 3) {
    const a = geometry.index.array[i],
      b = geometry.index.array[i + 1],
      c = geometry.index.array[i + 2]
    if (max(heights[a], heights[b], heights[c]) > SEA_FLOOR) indices.push(a, b, c)
  }
  geometry.setIndex(indices)
  const colors = new Float32Array(N * N * 3),
    col = new THREE.Color()
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) * STEP - HALF,
      z = floor(i / N) * STEP - HALF,
      y = heights[i]
    const up = geometry.attributes.normal.getY(i)
    const patch = meadowTint(x, z),
      grain = noise(x * 0.81, z * 0.81)
    grassColor(col, patch + 0.04, x, z).multiplyScalar(0.88)
    col.lerp(sand, ease((2.35 - y) * 0.92 + 0.29 * patch))
    col.lerp(shore, ease((0.68 - y) * 1.8 + grain * 0.19))
    col.lerp(rock, ease((0.9 - up) * 4 + 0.35 * grain + 0.22 * patch))
    // Keep the navigation corridor clear, but stop the trail paint at the abutments.
    if (y > 0 && path(x,z) < 1.58) {
      const underBridge = spans.some(b => {
        const u = (x-b.ax)*b.ux+(z-b.az)*b.uz
        const v = (x-b.ax)*b.uz-(z-b.az)*b.ux
        return u > 1 && u < b.length-1 && abs(v) < b.width*.5+1.7
      })
      if (!underBridge) col.lerp(dirt, ease((1.58 - path(x,z)) * .95) * (.88 + .11 * grain))
    }
    const shade = occlusion[i]
    col.r *= shade
    col.g *= 0.11 + 0.89 * shade
    col.b *= 0.35 + 0.65 * shade
    col.multiplyScalar(1 + 0.15 * grain + 0.13 * patch).toArray(colors, 3 * i)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  // Fine wind-streaked ground detail, generated in linear light.
  const tile = new Uint8Array(256 * 256 * 4)
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      const k = (i + j * 256) * 4
      const v =
        217 + 36 * noise(i * 0.07, j * 0.17) + 25 * noise(i * 0.32, j * 0.44) + 36 * (hash(i, j) - 0.5)
      tile[k] = tile[k + 1] = tile[k + 2] = min(v, 255)
      tile[k + 3] = 255
    }
  const map = new THREE.DataTexture(tile, 256, 256)
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(48, 48)
  map.needsUpdate = true
  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, map }))
  ground.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 shorePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nshorePoint=position;')
    shader.fragmentShader='varying vec3 shorePoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=shorePoint.xz;
      float level=0.;
      if(length((p-vec2(170.,-48.))/vec2(10.5,8.2))<1.)level=11.2;
      if(length((p-vec2(24.,-114.))/vec2(9.2,7.4))<1.)level=7.4;
      float depth=level-shorePoint.y;
      if(depth>-.04) {
        float ripples=sin(p.y*17.+2.6*sin(p.x*1.23)+.75*sin(p.x*3.8+p.y*2.));
        float sand=.42+.12*sin(p.x*.56+p.y*.62);
        vec3 silt=mix(vec3(.41,.48,.318),vec3(.93,.727,.46),sand)*(.87+.108*ripples);
        diffuseColor.rgb=mix(diffuseColor.rgb,silt,smoothstep(-.04,.54,depth)*.79);
      }
    `)
  }
  ground.receiveShadow = true
  ground.name = 'West Inlet'
  scene.add(ground)
  // A continuous opaque backing closes even oblique rays through distant
  // flat cells omitted from the tessellated mesh. No coplanar triangles.
  const floorMesh=new THREE.Mesh(new THREE.PlaneGeometry(5600,5600),
    new THREE.MeshLambertMaterial({color:0x395566}))
  floorMesh.name='Abyssal floor'
  floorMesh.rotation.x=-PI/2
  floorMesh.position.y=SEA_FLOOR-.12
  scene.add(floorMesh)
}

let seed = 13497
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const between = (a, b) => mix(a, b, random())

let mineralPattern
function stoneNoise() {
  if (mineralPattern) return mineralPattern
  const n = 128
  const data = new Uint8Array(n * n * 4)
  for (let x=0; x<n; x++) for (let z=0; z<n; z++) {
    const i = (x + n*z) * 4
    data[i] = 127 + 94 * noise(.0625*x,.0625*z) + 30 * noise(.25*x,.25*z)
    data[i+1] = 127 + 126 * noise(.29*x,.29*z)
    data[i+2] = 255 * hash(x,z)
    data[i+3] = 255
  }
  const tex = new THREE.DataTexture(data,n,n)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return mineralPattern = tex
}

// All stone, including imported arches, uses the same world-space
// sediment, moisture and lichen field. Lighting remains Lambert + shadows.
export function weatherStone(mat, water = 0) {
  mat.customProgramCacheKey = () => 'weathered-stone'
  mat.onBeforeCompile = shader => {
    shader.uniforms.strataNoise = { value: stoneNoise() }
    shader.uniforms.tideLine = { value: water }
    shader.vertexShader = 'varying vec3 stoneP;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 stone = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          stone = instanceMatrix * stone;
        #endif
        stoneP = (modelMatrix * stone).xyz;
      `)
    shader.fragmentShader = `
      varying vec3 stoneP;
      uniform sampler2D strataNoise;
      uniform float tideLine;
    ` + shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      vec3 stoneN = inverseTransformDirection(normal,viewMatrix);
      vec2 mineralUV = stoneP.xz + vec2(.52,-.65)*stoneP.y;
      vec3 veins = texture2D(strataNoise, mineralUV*.113).rgb;
      vec3 flecks = texture2D(strataNoise, mineralUV.yx*.36 + .54).rgb;
      float heightDry = stoneP.y-tideLine + (veins.r-.5)*.26;
      float marl = stoneP.y*8. + dot(stoneP.xz, vec2(.48,-.37)) + veins.r*1.6;
      float layer = smoothstep(.68,.95,sin(marl))*(1.-abs(stoneN.y));
      vec3 rock = diffuseColor.rgb*(.89+.18*veins.r+.11*flecks.g-.17*layer);
      float moss = smoothstep(.77,1.07, stoneN.y+(veins.r-.5)*.86+(flecks.g-.5)*.28);
      vec3 lichen = mix(vec3(.078,.163,.085),vec3(.36,.40,.127),flecks.r);
      rock = mix(rock,lichen,.79*moss*smoothstep(.18,.94,heightDry));
      float wet = 1.-smoothstep(.04,.58,heightDry + .09*flecks.g);
      rock *= mix(vec3(1.), vec3(.63,.54,.48), wet);
      float barnacle = (1.-smoothstep(.035,.26,abs(heightDry-.095))) * smoothstep(.68,.91,flecks.b);
      diffuseColor.rgb = mix(rock,vec3(.65,.54,.39),.71*barnacle);
    `)
  }
  return mat
}

const broadStrata = [
  [-.75,.86,.43], [.04,1.02,.71], [.35,.99,.90], [.43,.93,.76],
  [.48,.96,.91], [.73,.91,.98], [.88,.81,1.04], [.97,.63,1.08], [1,.37,1.04]
]
const riverStone = [[-.62,.69,.58], [.11,1,.78], [.57,.86,.97], [.9,.57,1.05], [1,.23,1.07]]
const pebble = [[-.66,.68,.72],[.16,1,.87],[.63,.88,1.01],[.91,.47,1.05]]
export class RockBatch {
  positions = []
  colors = []
  triangles = []
  vertex(x, y, z, c, shade = 1) {
    this.positions.push(x, y, z)
    this.colors.push(c.r * shade, c.g * shade, c.b * shade)
    return this.positions.length / 3 - 1
  }
  types = new Map()
  stone(x,y,z,r,h,aspect = .86, shelf = false) {
    const profile = r < .29 ? pebble : r < 1.04 && !shelf ? riverStone : broadStrata
    if(!this.types.has(profile))this.types.set(profile,[])
    this.types.get(profile).push({x,y,z,r,h,aspect})
  }
  prototypeFor(profile) {
    const x=0,y=0,z=0,r=1,h=1,aspect=1
    const n = profile === pebble ? 9 : profile === riverStone ? 12 : 15
    const random=.6, phase=TAU*.34
    const color=new THREE.Color(0xffffff)
    const slope = (.04 + .1*random) * min(h,r)
    let row = this.positions.length / 3
    for (let k = 0; k < profile.length; k++) {
      const [level, size, shade] = profile[k]
      for (let j=0; j<n; j++) {
        const a = j*TAU/n + phase
        const edge = 1 + .085*cos(4*a+phase) + .073*sin(3*a) + .046*sin(7*a+k*.53)
        const px = x + r*(cos(a)*edge*size+.13*level)
        const pz = z + r*aspect*(sin(a)*edge*size+.09*level)
        const lift = slope * size * (.76*sin(a+phase)+.42*sin(2*a))
        let py = y + h*level + lift
        if(!k) py-=.72
        this.vertex(px,py,pz,color,shade*(.97+.06*cos(3*a+k)))
        if (!k) continue
        const p = row+j, q = row+(j+1)%n
        this.triangles.push(p-n,p,q-n, q-n,p,q)
      }
      row += n
    }
    const center = this.vertex(x+r*.13,y+h,z+r*.09*aspect,color,1.05)
    for (let j=0;j<n;j++) this.triangles.push(center,row-n+(j+1)%n,row-n+j)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors,3))
    geo.setIndex(this.triangles)
    geo.computeVertexNormals()
    return geo
  }
  mesh(scene,name,shadows=true,water=0){
    const obj=new THREE.Object3D(),tint=new THREE.Color(),pale=new THREE.Color(0xbba791)
    const group=new THREE.Group()
    group.name=name
    for (const [profile,stones] of this.types) {
      const geo=new RockBatch().prototypeFor(profile)
      const mat=weatherStone(name==='Waterfall ledges'
        ? new THREE.MeshPhongMaterial({vertexColors:true,shininess:58,specular:0x415d63,color:0xb5c4cf})
        : new THREE.MeshLambertMaterial({vertexColors:true}),water)
      const mesh=new THREE.InstancedMesh(geo,mat,stones.length)
      mesh.name=name+' / '+(profile===pebble?'pebbles':profile===riverStone?'river stones':'strata')
      mesh.userData.stones=stones
      mesh.castShadow=shadows
      mesh.receiveShadow=true
      for (const [i,{x,y,z,r,h,aspect}] of stones.entries()){
        obj.position.set(x,y,z)
        obj.scale.set(r,h,r*aspect)
        obj.rotation.y=TAU*hash(floor(x*51),floor(z*61))
        obj.updateMatrix()
        mesh.setMatrixAt(i,obj.matrix)
        mesh.setColorAt(i,tint.setHex(0x665e69).lerp(pale,.13+.71*hash(floor(x*35),floor(z*37))))
      }
      group.add(mesh)
    }
    scene.add(group)
    return group
  }
}

function forest(scene, obstacles) {
  const placements = []
  const palettes = {
    broadleaf: [0xc8e4ae, 0xb6dba1, 0xd8ebb9, 0xc0de9b],
    birch: [0xfff0b2, 0xf2e49a, 0xffe296],
    maple: [0xffd2bd, 0xffbda4, 0xffdfba],
    pine: [0x76b868, 0x67a85f, 0x89c473],
    sakura: [0xffcfe0, 0xffbdd4, 0xffe0cb, 0xf9b8c8]
  }
  const pickTint = (species, idx) => {
    const arr = palettes[species] || palettes.broadleaf
    return new THREE.Color(arr[idx % arr.length])
  }
  function tree(species, x, z, h, hero = false, variantOverride, yawOverride, tintSpecies = species) {
    const y = height(x, z)
    const rFactor = species === 'pine' ? 0.036 : 0.043
    obstacles.push({ x, z, r: h * rFactor, top: y + h })
    const variant = variantOverride !== undefined ? variantOverride : floor(random() * 5)
    const colorIdx = floor(random() * 12)
    placements.push({
      species,
      hero,
      x,
      y,
      z,
      h,
      variant,
      yaw: yawOverride !== undefined ? yawOverride : random() * TAU,
      tiltX: hero ? 0 : between(-0.04, 0.04),
      tiltZ: hero ? 0 : between(-0.04, 0.04),
      scaleXZ: hero ? 0.96 : between(0.9, 1.12),
      sakura: tintSpecies === 'sakura',
      color: pickTint(tintSpecies, colorIdx)
    })
  }
  // Key landmark trees framing Sunward Hill, footpaths, and the lighthouse headland.
  tree('broadleaf', 13.2, 47.4, 7.6, true, 1, 2.35)
  tree('birch', -7, 48, 6.2, false, 1)
  tree('pine', 17, 31, 4.8, false, 0)
  tree('broadleaf', 21, 28, 3.8, false, 2)
  tree('birch', 9, -17, 4.9, false, 0)
  tree('pine', 6, -18, 4.2, false, 1)
  tree('maple', 36.25, -12, 5.8, false, 0)
  // Regional hero & accent trees framing arches, Blossom Terrace, Pinecrest, Orchard, and Lagoon
  for (const [sp, ax, az, ah, tint] of [
    ['birch', -78, -66, 7.8],
    ['maple', -85, -90, 7.4],
    ['birch', -102, -83, 8.2],
    ['birch', -118, -101, 7.9],
    ['maple', -104, -97, 7.5],
    ['broadleaf', 96, 52, 7.1],
    ['pine', -119, 43, 8.2],
    ['pine', -143, 35, 8.6],
    ['broadleaf', 142, -32, 7.6, 'sakura'],
    ['maple', 160, -28, 7.2, 'sakura'],
    ['broadleaf', 164, -56, 7.9, 'sakura'],
    ['maple', 146, -54, 7.3, 'sakura'],
    ['broadleaf', 38, -108, 6.8],
    ['maple', 62, -114, 7.1],
    ['pine', -78, -142, 8.8],
    ['pine', -56, -140, 8.6],
    ['broadleaf', -96, 114, 6.6]
  ]) {
    if (canPlaceProp(ax, az, obstacles, { minY: 2.3, minNormalY: 0.88, trailPad: 1.4, minDist: 2.6, avoidClearings: false }))
      tree(sp, ax, az, ah, false, undefined, undefined, tint || sp)
  }
  // Core forest distribution.
  for (let i = 0; i < 670; i++) {
    const x = between(-93, 93),
      z = between(-90, 90)
    if (noise(x * 0.093, z * 0.093) < 0.09) continue
    if (z < 54 && z > -42 && x < 25 && x > -35) continue
    if (z < 55 && z > 22 && x > -18 && x < 30) continue
    if (x > -30 && x < 0 && z < -35) continue
    if (!canPlaceProp(x, z, obstacles, { minY: 2.8, minNormalY: 0.88, trailPad: 1.25, minDist: 3.17, checkSlopeFn: true })) continue
    const roll = random()
    if (roll < 0.42) tree('broadleaf', x, z, between(4.2, 8.2))
    else if (roll < 0.64) tree('birch', x, z, between(4.4, 8.4))
    else if (roll < 0.80) tree('maple', x, z, between(4.5, 7.8))
    else tree('pine', x, z, between(4.5, 9.2))
  }
  // Outer expanded regions: Birch Grove, Blossom Terrace (Sakura), Sunlit Orchard,
  // Pinecrest Summit, Emerald Tidepool, Misty Crag, and Starlight Lagoon.
  for (let i = 0; i < 8200; i++) {
    const x = between(-238, 238),
      z = between(-220, 220)
    if (x > -82 && x < 82 && z > -78 && z < 78) continue
    // Keep panoramic launch corridors clear in front of gliding decks.
    if (hypot(x + 106, z - 36) < 13 || hypot(x + 132, z - 98) < 11 || hypot(x + 56, z + 165) < 11) continue
    const inBirchGrove = x < -45 && z < 10 && z > -118
    const inPinecrest = x < -15 && z <= -118
    const inOrchard = x >= -15 && x < 105 && z <= -82
    const inBlossom = x >= 105 && z < 34
    const inTidepool = x < -65 && z >= 82
    const inMistyCrag = x < -65 && z >= 10 && z < 82
    const density = inBirchGrove || inPinecrest || inBlossom ? -0.22 : inOrchard ? -0.02 : -0.08
    if (noise(x * 0.085, z * 0.085) < density) continue
    if (!canPlaceProp(x, z, obstacles, { minY: 2.3, minNormalY: 0.88, trailPad: 1.45, minDist: 3.1 })) continue
    const roll = random()
    if (inBlossom) {
      if (roll < 0.72) tree(roll < 0.45 ? 'broadleaf' : 'maple', x, z, between(4.5, 8.2), false, undefined, undefined, 'sakura')
      else if (roll < 0.9) tree('birch', x, z, between(4.6, 7.8))
      else tree('pine', x, z, between(4.8, 8.4))
    } else if (inPinecrest) {
      if (roll < 0.76) tree('pine', x, z, between(5.2, 9.8))
      else tree('birch', x, z, between(4.8, 8.0))
    } else if (inOrchard) {
      if (roll < 0.56) tree('broadleaf', x, z, between(4.2, 6.8))
      else if (roll < 0.88) tree('maple', x, z, between(4.4, 7.2))
      else tree('birch', x, z, between(4.6, 7.4))
    } else if (inBirchGrove) {
      if (roll < 0.44) tree('birch', x, z, between(5.0, 8.9))
      else if (roll < 0.76) tree('maple', x, z, between(4.8, 8.4))
      else if (roll < 0.91) tree('broadleaf', x, z, between(4.6, 8.0))
      else tree('pine', x, z, between(5.0, 8.8))
    } else if (inMistyCrag || inTidepool) {
      if (roll < 0.50) tree('pine', x, z, between(4.8, 9.2))
      else if (roll < 0.82) tree('broadleaf', x, z, between(4.4, 7.8))
      else tree('birch', x, z, between(4.6, 7.9))
    } else {
      // Starlight Lagoon coastal belt
      if (roll < 0.54) tree('broadleaf', x, z, between(4.3, 8.0))
      else if (roll < 0.84) tree('pine', x, z, between(4.6, 8.6))
      else tree('birch', x, z, between(4.5, 7.6))
    }
  }
  // Independent seeds keep the shard circuit and original distributions
  // stable while adding the northern forests and two dense sakura groves.
  const saved = seed
  seed = 906041
  for (const [cx, cz, count, radius] of [[154, -40, 22, 24], [204, -84, 26, 25]]) {
    let planted = 0
    for (let k = 0; k < 580 && planted < count; k++) {
      const a = k * 2.39996, r = between(9, radius)
      const x = cx + r * cos(a), z = cz + r * sin(a)
      if (!canPlaceProp(x, z, obstacles, { minY: 3, trailPad: .75, minDist: 3.3 })) continue
      tree('broadleaf', x, z, between(5.3, 8.1), false, undefined, undefined, 'sakura')
      planted++
    }
  }
  for (let i = 0; i < 11000; i++) {
    const x = between(-312, 312), z = between(-322, 275)
    if (abs(x) < 233 && z > -206 || z > 171 || noise(x * .086, z * .086) < -.18) continue
    if (!canPlaceProp(x, z, obstacles, { minY: 2.7, maxY: 57, minDist: 3.85 })) continue
    const species = z < -212 ? 'pine' : x > 158 ? 'broadleaf' : random() < .52 ? 'birch' : 'maple'
    tree(species, x, z, between(5, species === 'pine' ? 10.2 : 8.2), false, undefined, undefined,
      x > 158 && z < -29 ? 'sakura' : species)
  }
  seed = saved
  return placements
}
function absSlope(x, z) {
  return hypot(height(x + 0.5, z) - height(x - 0.5, z), height(x, z + 0.5) - height(x, z - 0.5))
}

// Use the same shoreline, painted trail and meadow boundaries for footsteps.
export const GARDEN_STEPS = Array.from({length:21},(_,i)=>({
  x:146+i*.66,z:-34-i*.48+.34*sin(.72*i)
}))
export function footing({ x, y, z }) {
  if (y < waterLevelAt(x,z)) return 'water'
  if (abs(x-106)<=23.2 && abs(z-68.7)<=2.39) return 'wood'
  for (const b of BRIDGE_SPECS) {
    const u=b.bx-b.ax,v=b.bz-b.az, a=x-b.ax,c=z-b.az
    const t=(a*u+c*v)/(u*u+v*v)
    if(t>=0 && t<=1 && (a-u*t)**2+(c-v*t)**2<=(b.width*.5)**2)
      return b.timber?'wood':'stone'
  }
  for(const d of DECKS) {
    const u=(x-d.x)*sin(d.yaw)-(z-d.z)*cos(d.yaw)
    if(u>=0 && u<=d.length && abs((x-d.x)*cos(d.yaw)+(z-d.z)*sin(d.yaw))<=d.width*.5)return 'wood'
  }
  for(const p of PIER_SPECS) {
    const u=(x-p.x)*p.dx+(z-p.z)*p.dz
    if(u>=0 && u<=p.length && abs((x-p.x)*p.dz-(z-p.z)*p.dx)<=p.width*.5)return 'wood'
  }
  for(const stair of STAIRS) if(channelDistance(stair,x,z)<stair.width*.5)return 'wood'
  if((x+57)**2+z*z<24)return 'stone'
  for(const p of GARDEN_STEPS)if((x-p.x)**2+(z-p.z)**2<.24)return 'stone'
  if (y - height(x, z) > 0.17) return 'stone'
  if (y < 1.3) return 'sand'
  if (path(x, z) < 1.4) return 'trail'
  return absSlope(x, z) > 0.72 ? 'stone' : 'grass'
}

function cliffs(scene, obstacles) {
  const crags = new RockBatch(), gravel = new RockBatch()
  function spire(x, y, z, r, h, shelf = false) {
    crags.stone(x, y, z, r, h, between(.72,1.02), shelf)
    if (h + y > height(x, z) + 0.36)
      obstacles.push({ x, z, r: r * 0.9, top: y + h, occlusionHeight: y + h * 1.13, ledge: true })
  }
  // Broken rock columns below the lighthouse, with talus sloping into the sea.
  for (let i = 0; i < 17; i++) {
    const a = PI * 0.44 + i * 0.093
    const x = 9 + cos(a) * 10,
      z = -17 + sin(a) * 9.5
    const y = height(x, z)
    spire(x, y - 2.7, z, between(1.7, 3.2), between(2.9, 6.1))
    spire(x - 1, y - 3, z + 2, between(0.58, 1.76), between(2.2, 5.7))
  }
  for (const [x, z, y, r] of [
    [-23, 10, 4.9, 3.1],
    [-19, 8, 2, 1.6],
    [-21, 13, 2.3, 2.2],
    [-47, -12, 6.4, 4],
    [-44, -10, 1.8, 2.1],
    [-13, 24, 1.4, 1.2],
    [-15, 23, 0.9, 0.7],
    [85, 51, 7, 3],
    [81, 48, 4, 4],
    [89, 49, 3, 2],
    [18, -101, 6, 4],
    [14, -102, 8, 3.6],
    // Coastal sea stacks & crag shoulders in outer regions (verified clear of paths & channels).
    [-106, 56, 7.2, 3.2],
    [-146, 42, 6.8, 3.5],
    [-152, 22, 7.5, 3.8],
    [144, 62, 5.4, 3.1],
    [148, 86, 4.8, 2.8],
    [-130, -108, 6.4, 3.4]
  ]) {
    spire(x, -4, z, r, y + 4, true)
  }
  // Leave shoulder room at the switchback above Gull Point, the saddle
  // below Dawn Peak and the takeoff from North Pass. Shift talus sideways
  // after sampling so these clearings don't re-seed the rest of the island.
  const gaps = [
    [17, 6.5, 1.4, 3],
    [15.8, 5.0, 1.8, 3],
    [43.5, -26.5, 1.25, -2],
    [-3.25, -43.5, 0.85, -1]
  ]
  for (let i = 0; i < 2100; i++) {
    const x = between(-98, 98),
      z = between(-98, 98),
      y = height(x, z)
    if (y < -1.4 || cleared(x, z, 0.75) || hypot(x - 24, z + 15) < 5.7) continue
    const steep = absSlope(x, z) > 0.56
    if (!steep && y > 1.3 && random() < 0.91) continue
    const r = steep ? between(0.6, 1.7) : between(0.21, 1.06)
    const h = r * between(0.5, steep ? 1.43 : 0.95)
    if (y + h > 0) {
      const gap = gaps.find(([u, v, radius]) => hypot(x - u, z - v) < radius)
      const place = gap ? x + gap[3] : x
      spire(place, height(place, z) - 0.19 * r, z, r, h)
    }
  }
  // Outer cliff talus and coastal boulders (strictly cleared of trails & bridges/piers).
  for (let i = 0; i < 4900; i++) {
    const x = between(-310,310), z = between(-322,310)
    if (x > -90 && x < 90 && z > -90 && z < 90) continue
    const y = height(x, z)
    if (y < -1.2 || cleared(x, z, 1.35)) continue
    const up = normalAt(x, z).y
    const steep = up < 0.87 && up >= 0.72
    if (up < 0.72) continue
    if (!steep && y > 1.2 && random() < 0.92) continue
    const r = steep ? between(0.75, 2.05) : between(0.28, 1.15)
    if (obstacles.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + r * 0.7) ** 2)) continue
    const h = r * between(0.55, steep ? 1.48 : 0.92)
    if (y + h > 0.1) {
      spire(x, y - 0.45 * r, z, r, h)
    }
  }
  for (let i = 0; i < 4400; i++) {
    const x = between(-308, 308), z = between(-319, 310), y = height(x,z)
    if (y < -.22 || random() > .42 || inStructureFootprint(x,z,1.4,2.4)) continue
    for (let j=0; j<2; j++) {
      const u=x+random(), v=z+random(), r=between(.07,.21)
      gravel.stone(u,height(u,v)-.03,v,r,r*.54,.73)
    }
  }
  for (const [x,z,r] of [[54.8,-9.6,1.08], [54.1,-8.75,.57], [59.5,10.3,1.04], [58.6,10.9,.66]]) {
    spire(x,height(x,z)-.16,z,r,r*.87,true)
  }
  // Weathered tidepool shelves follow the cove, leaving the sea arch open.
  for (let i=0; i<24; i++) {
    const a=i*.255, x=-122+cos(a)*14.3, z=134+sin(a)*16
    if (z>144 || abs(z-131)<4 || cleared(x,z,.35)) continue
    spire(x,min(height(x,z),.16)-.54,z,between(1.1,2.35),between(.72,1.57),true)
  }
  // Dipping strata under the beacon bring the headland down to the inlet.
  // Keep this local composition independent of the meadow distribution.
  const state = seed
  for (const [x, z, w, h] of [
    [15, -10, 1.7, 1.1],
    [17, -8, 1.64, 1.3],
    [18, -9, 1.8, 1.4],
    [19, -10, 2.3, 1.65],
    [19.8, -7, 1.55, 1.4],
    [21, -7.4, 1.64, 0.9],
    [23, -7.6, 1.75, 0.67],
    [20, -5, 1.5, 1.2],
    [15, -6, 2.1, 1.12],
    [17, -5, 1.2, 0.84],
    [14, -8, 1.65, 1.3],
    [10, -5.5, 1.48, 1.31],
    [9, -4, 1.25, 0.81],
    [7, -3, 1.4, 1.02],
    [4, -5, 2.1, 1.8]
  ]) {
    spire(x, height(x, z) - 2.8, z, w, h + 2.8, true)
  }
  seed = state
  crags.mesh(scene, 'Columnar basalt')
  gravel.mesh(scene, 'groundcover stones', false)
}

// Broad thickets of salt-tolerant herbs sit at the edge of dunes and
// along rocky shoulders. They are soft enough to run straight through.
function shrubs(obstacles) {
  const placements = []
  const emerald = new THREE.Color(0xcbe4cc),
    warmLime = new THREE.Color(0xffefbe),
    autumnGold = new THREE.Color(0xf9c68c)
  const state = seed
  function thicket(x, z, r, accent) {
    const y = height(x, z)
    if (y < 1 || normalAt(x, z).y < .68) return
    if (accent === undefined && cleared(x, z, r * .55 + .5)) return
    if (path(x, z) < 1.25 || obstacles.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + r * .54) ** 2)) return
    const grove = sstep((1 - hypot((x + 92) / 68, (z + 86) / 56)) * 1.4)
    const color = emerald
      .clone()
      .lerp(warmLime, random())
      .lerp(autumnGold, grove * between(0.15, 0.65))
      .multiplyScalar(mix(0.84, 1.08, occlude(x, z)) * between(0.9, 1.08))
    const variant = accent ?? floor(random() * 4)
    placements.push({
      x,
      y,
      z,
      r: r * 1.05,
      variant,
      yaw: random() * TAU,
      tiltX: between(-0.07, 0.07),
      tiltZ: between(-0.07, 0.07),
      heightRatio: between(0.76, 1.08),
      color
    })
    const a = min(N - 3, max(2, Math.round((x + HALF) / STEP))),
      b = min(N - 3, max(2, Math.round((z + HALF) / STEP)))
    for (let u = a - 2; u <= a + 2; u++)
      for (let v = b - 2; v <= b + 2; v++) {
        const d = hypot(u * STEP - x - HALF, v * STEP - z - HALF)
        occlusion[u + v * N] *= 1 - 0.52 * ease(1 - d / (r * 1.68))
      }
  }
  for (let i = 0; i < 8600; i++) {
    const x = between(-309, 309),
      z = between(-322, 310)
    if (meadowTint(x, z) > 0.06 || (x < 18 && x > -2 && z > 33 && z < 56)) continue
    thicket(x, z, between(0.43, 1.15))
  }
  for (const [x, z, r] of [
    [11.1, 46.6, 0.66],
    [14, 40, 1.36],
    [15, 35, 0.8],
    [7, 34, 1.12],
    [25, -9, 1.45],
    [23, -10, 1.08],
    [26, -6, 1.15],
    [28, -7, 1.33],
    [20, -12, 1.42],
    [13, -13, 1.22],
    [8, -11, 0.95],
    [24, -8, 1.24],
    [-17, -31, 1.2],
    [-12, -30, 1.32]
  ])
    thicket(x, z, r)
  for (let k=0;k<30;k++) {
    const a=k*2.4
    thicket(-57+10.6*cos(a),.6+9.4*sin(a),.72+.16*sin(k),k%4)
    thicket(-45+13.8*cos(a),-258+13.8*sin(a),.8+.2*sin(k),k%4)
  }
  // Color groups framing the East Haven cottage and teleport approach.
  for (const [x, z, r, type] of [
    [56.53,-10,1.13,0], [59.8,-9.7,.85,1], [54.5,-12,.93,2], [57.97,-10.4,.68,3],
    [60.2,11,.88,2], [61.6,10.5,.77,0], [60.5,5,1.01,1], [58,9.6,.79,3],
    [50,-123,.95,0], [50.8,-122,.79,1], [52,-121,.86,3], [53.34,-120.9,.93,2],
    [55.7,-121,.85,1], [56.9,-121.3,.87,0], [57.6,-122.5,.94,3], [41,-125.8,1,2],
    [207.6,-91,.83,2], [208.8,-93.5,.91,1], [216.9,-86.2,.98,0], [217.9,-87.4,1.11,1],
    [152,-43,.92,0], [151,-42.2,.8,2], [154,-44.6,1.15,1], [157,-38,.89,0],
    [157.8,-37.4,.74,1], [154,-37,.94,3], [160,-40.4,.72,2], [158,-49,.86,1],
    [112.8,52,.96,0], [113.6,52.8,.75,2], [114.6,53.1,1.14,1], [115.9,54.3,.88,2],
    [102,52,.86,3], [103.1,51,.77,0], [110,51,1.13,2], [111.5,52,.8,1]
  ]) thicket(x, z, r, type)
  for (const pond of [BLOSSOM_POND, ORCHARD_POND]) {
    for (let k = 0; k < 18; k++) {
      const a = k * 2.4
      const x = pond.x + cos(a) * (pond.rx + 1.2), z = pond.z + sin(a) * (pond.rz + 1.2)
      if (height(x,z) > pond.waterY && !inStructureFootprint(x,z,.1,.1)) thicket(x,z,between(.58,1.03),k%4)
    }
  }
  for (const f of FALLS) {
    const dx = f.endX - f.x, dz = f.endZ - f.z
    for (let k = 0; k < 20; k++) {
      const t = k / 20, w = (k%2 ? 1 : -1) * (f.width*.5 + between(2.6,5)) / hypot(dx,dz)
      thicket(f.x + t*dx + w*dz, f.z + t*dz - w*dx, between(.66,1.11), k%4)
    }
  }
  seed = state
  return placements
}

function wildflowers(scene, time, player) {
  const blooms = ['#ff5523', '#fff9cb', '#9772f8', '#ffbd27'].map((c) => new THREE.Color(c))
  const stem = new THREE.Color(0x6b913a),
    base = new THREE.Color(0x275c43)
  const where = blooms.map(() => [])
  function patch(x, z, type, n, r) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU,
        d = random() * r,
        u = x + cos(a) * d,
        v = z + sin(a) * d
      const y = height(u, v)
      if (y < 1.7 || path(u, v) < 0.95 || absSlope(u, v) > 0.8 || inStructureFootprint(u, v, 1.35, 2.5)) continue
      where[type].push([u, y, v])
    }
  }
  for (let i = 0; i < 7300; i++) {
    const x = between(-305, 305),
      z = between(-316, 305)
    if (height(x, z) < 1.5 || meadowTint(x, z) < -0.27) continue
    patch(x, z, floor(random() * 4), floor(between(5, 14)), between(0.7, 2.8))
  }
  for (const [x, z, type] of [
    [5.7, 51.2, 0],
    [6.5, 50, 1],
    [8.8, 51.3, 2],
    [10, 49.5, 0],
    [10.7, 48.5, 1],
    [6.9, 46.7, 3],
    [4.7, 47, 1],
    [11, 46.8, 2],
    [4, 50.4, 2],
    [11, 51.1, 3],
    [9, 40.2, 0],
    [11.7, 40, 1],
    [15, 34, 2],
    [-89, -83, 3],
    [-95, -89, 0],
    [103, 62, 1],
    [150, -34, 2],
    [158, -46, 0],
    [40, -112, 3],
    [-72, -142, 1],
    [-122, 31, 2]
  ])
    patch(x, z, type, 18, 1.2)
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = time
    shader.vertexShader =
      'uniform float windTime;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec2 anchor = instanceMatrix[3].xz;
      float w = dot(anchor,vec2(.81,.46)) - windTime*1.8;
      float gust = sin(w)*.15 + sin(w*.58 + anchor.y*.52 + sin(w))*.16;
      vec4 mvPosition = instanceMatrix*vec4(transformed,1.);
      mvPosition.xz += vec2(.17+gust,.04+gust*.48) * position.y * position.y;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
    `
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `
    )
  }
  const temp = new THREE.Object3D(),
    beds = []
  for (let t = 0; t < 4; t++) {
    const data = new RockBatch(),
      c = blooms[t]
    const y = [0.5, 0.46, 0.67, 0.48][t]
    const r = [0.085, 0.066, 0.052, 0.065][t]
    const petals = t === 2 ? 8 : 6
    const v = (x, y, z, c, b) => data.vertex(x, y, z, c, b)
    data.triangles.push(
      v(-0.01, -0.05, 0, base),
      v(0.01, -0.05, 0, base),
      v(0.014, y, 0, stem),
      v(-0.012, y, 0, stem),
      0,
      2
    )
    for (let j = 0; j < 2; j++) {
      const dx = j === 0 ? 0.084 : -0.09
      data.triangles.push(v(0, 0.16, 0.01, stem), v(dx, 0.33, 0.014, stem), v(dx * 0.83, 0.22, -0.02, base))
    }
    const center = v(0, y, 0, t === 2 ? c : new THREE.Color(t === 0 ? 0x74252c : 0xffb30d), 1.23)
    for (let j = 0; j < petals; j++) {
      const a = (j * TAU) / petals,
        u = cos(a) * r,
        w = sin(a) * r
      const h = t === 2 ? y - 0.028 * j : y
      const v0 = t === 2 ? v(0, h - 0.045, 0, c) : center
      const v1 = v(u - w * 0.51, h + r * 0.54, w + u * 0.51, c, 1.76)
      const v2 = v(u + w * 0.51, h + r * 0.54, w - u * 0.51, c, 1.76)
      const v3 = v(u * 1.21, h + r * 0.76, w * 1.21, c, 2.06)
      data.triangles.push(v0, v1, v2, v2, v1, v3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3))
    geo.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        data.colors.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    )
    geo.setIndex(data.triangles)
    const mesh = new THREE.InstancedMesh(geo, material, where[t].length)
    mesh.name = 'flowers'
    mesh.receiveShadow = true
    for (let i = 0; i < where[t].length; i++) {
      temp.position.set(...where[t][i])
      temp.scale.setScalar(between(0.74, 1.34))
      temp.rotation.set(between(-0.21, 0.21), random() * TAU, between(-0.21, 0.21))
      temp.updateMatrix()
      where[t][i] = temp.matrix.clone()
    }
    beds.push(mesh)
    scene.add(mesh)
  }
  // Distant flowers stay sharp across overlooks without popping in close.
  let oldX = Infinity,
    oldZ = Infinity
  return () => {
    const { x, z } = player.value
    if ((oldX - x) ** 2 + (oldZ - z) ** 2 < 25) return
    oldX = x
    oldZ = z
    for (let t = 0; t < beds.length; t++) {
      const mesh = beds[t]
      mesh.count = 0
      for (const m of where[t]) {
        if ((m.elements[12] - x) ** 2 + (m.elements[14] - z) ** 2 < 105 * 105) mesh.setMatrixAt(mesh.count++, m)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
}

// Each tuft has six independently turned leaves. A set of instanced tiles
// keeps both the vertex traffic and number of draw calls down in large fields.
function makeMeadow(scene, time, player) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCoastTime = time
    shader.uniforms.walkers = scene.userData.contacts?.dry.uniform ?? actorField(4).uniform
    shader.vertexShader =
      `
      uniform float uCoastTime;
      ${bendGLSL}
      attribute vec4 tuft;
      attribute vec3 tint;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      float rot = tuft.x * 24.725 + tuft.z * 57.347;
      mat2 r = mat2(cos(rot), sin(rot), -sin(rot), cos(rot));
      vec3 transformed = position;
      transformed.xz = r * position.xz;
      transformed.y *= tuft.w;
      float w = dot(tuft.xz,vec2(.81,.46)) - uCoastTime*1.8;
      float gust = sin(w) * .18 + sin(w*.58 + tuft.z*.52 + sin(w)) * .17;
      float bend = max(0.,transformed.y);
      transformed.xz += vec2(.24+gust,.07+gust*.44) * bend;
      vec3 push=bendAt(tuft.xyz);
      transformed.xz+=push.xz*bend*2.6;
      transformed.y*=1.+push.y;
      transformed += tuft.xyz;
      vColor.rgb *= tint * (1.35 + gust * .41);
    `
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `
    )
  }
  const coords = [],
    colors = [],
    normals = []
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6,
      u = cos(a),
      v = sin(a),
      length = between(0.78, 1.25)
    const x = u * random() * 0.18,
      z = v * random() * 0.18
    const width = between(0.03, 0.063)
    coords.push(
      x + width * v,
      -0.09,
      z - width * u,
      x - width * v,
      -0.09,
      z + width * u,
      x + u * 0.135,
      length,
      z + v * 0.135
    )
    colors.push(0.39, 0.52, 0.38, 0.39, 0.52, 0.38, 1.7, 1.48, 1.17)
    for (let j = 0; j < 3; j++) normals.push(0.32 * u, 0.948, 0.32 * v)
  }
  const pos = new THREE.Float32BufferAttribute(coords, 3)
  const color = new THREE.Float32BufferAttribute(colors, 3)
  const normal = new THREE.Float32BufferAttribute(normals, 3)
  const tileSize = 16
  const tiles = [],
    col = new THREE.Color()
  // Structure tests include every bridge and orchard. Reuse their results
  // within each one-metre cell during dense meadow seeding.
  const reserved = new Uint8Array(N * N)
  for (let tz = -20; tz < 20; tz++)
    for (let tx = -20; tx < 20; tx++) {
      const tuft = [],
        tint = []
      const bounds = new THREE.Box3(),
        point = new THREE.Vector3()
      for (let i = 0; i < tileSize * tileSize * 5; i++) {
        const x = (tx + random()) * tileSize,
          z = (tz + random()) * tileSize,
          y = height(x, z)
        if (y < between(1.15, 2.05)) continue
        if (absSlope(x, z) > 0.82) continue
        const cell = Math.round(x + HALF) + Math.round(z + HALF) * N
        if (!reserved[cell]) reserved[cell] = inStructureFootprint(Math.round(x), Math.round(z), 1.6, 2.8) ? 2 : 1
        if (reserved[cell] === 2) continue
        const coverage = ease((path(x, z) - 0.64) / 0.94)
        if (coverage < random() * 0.74) continue
        const b = meadowTint(x, z)
        const size = (between(0.19, 0.48) + b * 0.15) * (0.3 + 0.7 * coverage)
        tuft.push(x, y, z, size)
        grassColor(col, b + between(-0.18, 0.41), x, z).multiplyScalar(between(0.7, 1.23) * occlude(x, z))
        tint.push(col.r, col.g, col.b)
        bounds.expandByPoint(point.set(x, y, z))
      }
      if (!tuft.length) continue
      const geo = new THREE.InstancedBufferGeometry()
      geo.setAttribute('position', pos)
      geo.setAttribute('color', color)
      geo.setAttribute('normal', normal)
      geo.setAttribute('tuft', new THREE.InstancedBufferAttribute(new Float32Array(tuft), 4))
      geo.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3))
      geo.boundingSphere = bounds.expandByScalar(1).getBoundingSphere(new THREE.Sphere())
      const mesh = new THREE.Mesh(geo, material)
      mesh.receiveShadow = true
      mesh.name = 'grass'
      geo.instanceCount = tuft.length / 4
      tiles.push({ mesh, x: (tx + 0.5) * tileSize, z: (tz + 0.5) * tileSize, count: geo.instanceCount })
      scene.add(mesh)
    }
  return () => {
    for (const tile of tiles) {
      const d = hypot(player.value.x - tile.x, player.value.z - tile.z)
      tile.mesh.visible = d < 130
      tile.mesh.geometry.instanceCount = Math.round(tile.count * (1 - ease((d - 52) / 78)))
    }
  }
}

export function createIsland(scene, skyUniforms, onFoliageReady) {
  seed = 13497
  bakeTrails()
  const time = { value: 0 },
    player = { value: new THREE.Vector3(8, 11.7, 49) }
  const foliageMaterials = createFoliageMaterials(time, skyUniforms)
  const obstacles = []
  const treePlacements = forest(scene, obstacles)
  const treeCount = obstacles.length
  cliffs(scene, obstacles)
  bakeOcclusion(obstacles, treeCount)
  const shrubPlacements = shrubs(obstacles)
  groundMesh(scene)
  const updateGrass = makeMeadow(scene, time, player)
  const updateFlowers = wildflowers(scene, time, player)
  updateGrass()
  updateFlowers()

  let ready = typeof document === 'undefined'
  let updateFoliage = null
  let readyPromise = Promise.resolve()
  if (!ready) {
    readyPromise = loadQuaterniusFoliage(scene, treePlacements, shrubPlacements, foliageMaterials, (group, updater) => {
      ready = true
      updateFoliage = updater
      updateFoliage?.(player.value, true)
      scene.userData.envVersion = (scene.userData.envVersion || 0) + 1
      onFoliageReady?.(group)
    }).catch((err) => {
      ready = true
      console.error('Failed to load foliage models:', err)
    })
  }

  return {
    obstacles,
    treePlacements,
    shrubPlacements,
    get isReady() {
      return ready
    },
    readyPromise,
    update(t, daylight, position) {
      time.value = t
      if (position) player.value.copy(position)
      updateGrass()
      updateFlowers()
      updateFoliage?.(player.value)
    }
  }
}
