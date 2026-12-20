import {livingCatalog} from '../world/livingCatalog.js'
/**
 * Unified Prefab & Entity Registry.
 * Every `modelName` maps directly to a verified `.glb` relative to `public/models/props/`.
 * Procedural cozy trees & boulders carry no `modelName` and are built via Three.js primitives.
 */

import * as T from 'three'

const RAW_PREFABS = [
  ...livingCatalog.map(({id,category,feet,worker})=>({
    id,category,icon:category==='lights'?'✧':'✿',radius:Math.max(...feet),defaultScale:1,
    label:id.split('_').map(w=>w[0].toUpperCase()+w.slice(1)).join(' '),
    modelName:'../pass3/'+worker+'/'+id
  })),
  // Lights & Beacons
  { id: 'stone_lantern', label: 'Stone Lantern', category: 'lights', icon: '🏮', radius: 0.45, defaultScale: 1, modelName: 'stone_lantern' },
  { id: 'water_lantern', label: 'Water Lantern', category: 'lights', icon: '🪷', radius: 0.4, defaultScale: 1, modelName: 'water_lantern' },
  { id: 'campfire_hearth', label: 'Campfire Hearth', category: 'lights', icon: '🔥', radius: 0.9, defaultScale: 1, modelName: 'campfire_hearth' },
  { id: 'waystone', label: 'Waystone Shrine', category: 'lights', icon: '◆', radius: 0.6, defaultScale: 1, modelName: 'waystone' },
  { id: 'prism_cluster', label: 'Prism Cluster', category: 'lights', icon: '💎', radius: 0.8, defaultScale: 1, modelName: 'prism_cluster' },

  // Trees & Timber
  { id: 'stump', label: 'Tree Stump', category: 'trees', icon: '🪵', radius: 0.55, defaultScale: 1, modelName: 'stump' },
  { id: 'woodlog', label: 'Cut Timber Log', category: 'trees', icon: '🪵', radius: 0.45, defaultScale: 1, modelName: 'woodlog' },
  { id: 'cozy_pine', label: 'Alpine Pine (Procedural)', category: 'trees', icon: '🌲', radius: 1.1, defaultScale: 1 },
  { id: 'cozy_sakura', label: 'Sakura Blossom (Procedural)', category: 'trees', icon: '🌸', radius: 1.2, defaultScale: 1 },
  { id: 'cozy_birch', label: 'Silver Birch (Procedural)', category: 'trees', icon: '🌳', radius: 1.0, defaultScale: 1 },

  // Flora
  { id: 'lily_pad', label: 'Water Lily Pad', category: 'flora', icon: '🌿', radius: 0.5, defaultScale: 1, modelName: 'lily_pad' },
  { id: 'coral', label: 'Reef Coral Fan', category: 'flora', icon: '🪸', radius: 0.6, defaultScale: 1, modelName: 'coral' },

  // Rocks & Megaliths
  { id: 'sea_arch', label: 'Coastal Sea Arch', category: 'rocks', icon: '🪨', radius: 2.4, defaultScale: 1, modelName: 'sea_arch' },
  { id: 'ruin', label: 'Mossy Stone Ruin', category: 'rocks', icon: '🏛️', radius: 1.8, defaultScale: 1, modelName: 'ruin' },
  { id: 'storm_arch', label: 'Tempest Archway', category: 'rocks', icon: '⚡', radius: 2.5, defaultScale: 1, modelName: 'storm_arch' },
  { id: 'obelisk', label: 'Runic Obelisk', category: 'rocks', icon: '🗿', radius: 0.85, defaultScale: 1, modelName: 'obelisk' },
  { id: 'mossy_boulder', label: 'Mossy Boulder (Procedural)', category: 'rocks', icon: '🪨', radius: 1.1, defaultScale: 1 },

  // Structures
  { id: 'tea_pavilion', label: 'Tea Pavilion', category: 'structures', icon: '🏯', radius: 4.5, defaultScale: 0.85, modelName: 'tea_pavilion' },
  { id: 'torii_gate', label: 'Torii Gate', category: 'structures', icon: '⛩️', radius: 2.2, defaultScale: 1.2, modelName: 'torii_gate' },
  { id: 'wishing_well', label: 'Wishing Well', category: 'structures', icon: '⛲', radius: 1.1, defaultScale: 1, modelName: 'wishing_well' },
  { id: 'boat_house', label: 'Harbor Boat House', category: 'structures', icon: '🏠', radius: 3.4, defaultScale: 1, modelName: 'boat_house' },
  { id: 'orchard_barn', label: 'Orchard Barn', category: 'structures', icon: '🏚️', radius: 3.4, defaultScale: 1, modelName: 'orchard_barn' },
  { id: 'coastal_bakery', label: 'Coastal Bakery', category: 'structures', icon: '🥐', radius: 3.4, defaultScale: 1, modelName: 'coastal_bakery' },
  { id: 'market_stall', label: 'Market Stall (Warm)', category: 'structures', icon: '⛺', radius: 1.8, defaultScale: 1, modelName: 'market_stall' },
  { id: 'market_stall_teal', label: 'Market Stall (Teal)', category: 'structures', icon: '⛺', radius: 1.8, defaultScale: 1, modelName: 'market_stall_teal' },
  { id: 'explorer_tent', label: 'Explorer Tent', category: 'structures', icon: '🏕️', radius: 1.7, defaultScale: 1, modelName: 'explorer_tent' },
  { id: 'ferry', label: 'Ferry Pier Gate', category: 'structures', icon: '⚓', radius: 2.6, defaultScale: 1, modelName: 'ferry' },
  { id: 'vault_bay', label: 'Sanctuary Vault Bay', category: 'structures', icon: '🧱', radius: 2.2, defaultScale: 1, modelName: 'vault_bay' },

  // Props & Creatures
  { id: 'beach_lounger', label: 'Beach Lounger', category: 'props', icon: '🏖️', radius: 0.9, defaultScale: 1, modelName: 'beach_lounger' },
  { id: 'bistro_set', label: 'Bistro Table Set', category: 'props', icon: '☕', radius: 0.9, defaultScale: 1, modelName: 'bistro_set' },
  { id: 'harbor_barrel', label: 'Harbor Barrel', category: 'props', icon: '🛢️', radius: 0.4, defaultScale: 1, modelName: 'harbor_barrel' },
  { id: 'hay_bale', label: 'Harvest Hay Bale', category: 'props', icon: '🌾', radius: 0.65, defaultScale: 1, modelName: 'hay_bale' },
  { id: 'mooring_post', label: 'Mooring Post', category: 'props', icon: '🪵', radius: 0.35, defaultScale: 1, modelName: 'mooring_post' },
  { id: 'observatory_telescope', label: 'Observatory Telescope', category: 'props', icon: '🔭', radius: 0.6, defaultScale: 1, modelName: 'observatory_telescope' },
  { id: 'split_log_bench', label: 'Split Log Bench', category: 'props', icon: '🪑', radius: 0.7, defaultScale: 1, modelName: 'split_log_bench' },
  { id: 'training_dummy', label: 'Training Dummy', category: 'props', icon: '🎯', radius: 0.55, defaultScale: 1, modelName: 'training_dummy' },
  { id: 'treasure_chest', label: 'Treasure Chest', category: 'props', icon: '🧰', radius: 0.6, defaultScale: 1, modelName: 'treasure_chest' },
  { id: 'wooden_rowboat', label: 'Wooden Rowboat', category: 'props', icon: '⛵', radius: 1.4, defaultScale: 1, modelName: 'wooden_rowboat' },
  { id: 'bunny', label: 'Meadow Bunny', category: 'props', icon: '🐇', radius: 0.35, defaultScale: 1, modelName: 'bunny' },
  { id: 'fox', label: 'Autumn Fox', category: 'props', icon: '🦊', radius: 0.5, defaultScale: 1, modelName: 'fox' },
  { id: 'snow_fox', label: 'Frostveil Snow Fox', category: 'props', icon: '🦊', radius: 0.5, defaultScale: 1, modelName: 'snow_fox' },
  { id: 'deer', label: 'Woodland Deer', category: 'props', icon: '🦌', radius: 0.7, defaultScale: 1, modelName: 'deer' },
  { id: 'owl', label: 'Perching Owl', category: 'props', icon: '🦉', radius: 0.35, defaultScale: 1, modelName: 'owl' },
  { id: 'coastal_crab', label: 'Coastal Crab', category: 'props', icon: '🦀', radius: 0.35, defaultScale: 1, modelName: 'coastal_crab' },
  { id: 'fish_school', label: 'Fish School', category: 'props', icon: '🐟', radius: 0.7, defaultScale: 1, modelName: 'fish_school' }
]

export const PREFABS = Object.freeze(RAW_PREFABS.map((entry) => Object.freeze({ ...entry })))
const BY_ID = new Map(PREFABS.map((p) => [p.id, p]))

export function listPrefabs(category = 'all') {
  if (!category || category === 'all') return PREFABS.map((p) => ({ ...p }))
  return PREFABS.filter((p) => p.category === category).map((p) => ({ ...p }))
}

export function getPrefab(id) {
  const entry = BY_ID.get(id)
  return entry ? { ...entry } : null
}

export function createProceduralPrefab(id, materialOverride = null) {
  const group = new T.Group()
  const makeMat = (color) =>
    materialOverride ? materialOverride : new T.MeshLambertMaterial({ color })

  if (id === 'cozy_pine') {
    const trunk = new T.Mesh(new T.CylinderGeometry(0.16, 0.28, 1.5, 8), makeMat(0x6e4736))
    trunk.position.y = 0.75
    group.add(trunk)
    for (let i = 0; i < 3; i++) {
      const cone = new T.Mesh(new T.ConeGeometry(1.3 - i * 0.28, 1.6 - i * 0.2, 8), makeMat(0x4b8761))
      cone.position.y = 1.65 + i * 0.95
      group.add(cone)
    }
    return group
  }

  if (id === 'cozy_sakura' || id === 'cozy_birch') {
    const isSakura = id === 'cozy_sakura'
    const trunk = new T.Mesh(
      new T.CylinderGeometry(0.16, 0.26, 2.1, 8),
      makeMat(isSakura ? 0x62423d : 0xdde1e6)
    )
    trunk.position.y = 1.05
    group.add(trunk)
    const canopyColor = isSakura ? 0xffb8cf : 0xa5d87d
    for (const [cx, cy, cz, r] of [[0, 2.55, 0, 1.25], [-0.65, 2.25, 0.35, 0.85], [0.65, 2.35, -0.35, 0.88]]) {
      const crown = new T.Mesh(new T.IcosahedronGeometry(r, 1), makeMat(canopyColor))
      crown.position.set(cx, cy, cz)
      group.add(crown)
    }
    return group
  }

  if (id === 'mossy_boulder') {
    const main = new T.Mesh(new T.DodecahedronGeometry(0.95, 1), makeMat(0x7c8a91))
    main.scale.set(1.15, 0.76, 1)
    main.position.y = 0.48
    const cap = new T.Mesh(new T.DodecahedronGeometry(0.58, 1), makeMat(0x6c9c6b))
    cap.scale.set(1.2, 0.42, 1.1)
    cap.position.set(0.05, 0.92, -0.05)
    group.add(main, cap)
    return group
  }

  return null
}
