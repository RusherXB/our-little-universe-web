import { MATERIALS, RARITIES, SLOTS, starterGear, ZONES } from './config.js'
import { HALF as WORLD_HALF, isValidWorldCoord } from '../world/layout.js'

export const SAVE_KEY = 'ourLittleUniverse.save.v1'
export const MAX_LEVEL = 100
const appearance = { skin: '#c8865c', hair: '#4b2c30', coat: '#277e80', scarf: '#e79c3e' }
const count = (n) => Number.isSafeInteger(n) && n >= 0
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const validName = (name) => typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 16

export function createState(name = 'Sarah') {
  const items = starterGear()
  const state = {
    version: 1,
    name: validName(name) ? name.trim() : 'Sarah',
    appearance: { ...appearance },
    level: 1,
    exp: 0,
    gold: 0,
    materials: Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 0])),
    items,
    equipment: Object.fromEntries(items.map((item) => [item.slot, item.uid])),
    island: 0, entrance:null,
    discovered: ['haven'],
    salvaged: [],
    felled: []
  }
  const { maxHp, maxMp } = stats(state)
  state.hp = maxHp
  state.mp = maxMp
  return state
}

export function expForLevel(level) {
  return Math.round(100 * Math.pow(level, 1.55) + 40 * (level - 1))
}

// Fractions for critical chance and damage multiplier, metres/second for walking.
export function stats(state) {
  const l = state.level - 1
  const total = {
    maxHp: 115 + 14 * l,
    maxMp: 90 + 3 * l,
    electricAtk: 14 + 3 * l,
    healPower: 12 + 2 * l,
    defense: 4 + 2 * l,
    critRate: 0.05 + 0.0005 * l,
    critMult: 1.5,
    moveSpeed: 5.2
  }
  for (const item of state.items) {
    if (state.equipment[item.slot] !== item.uid) continue
    for (const key in item.bonuses) {
      if (Object.hasOwn(total, key)) total[key] += item.bonuses[key]
    }
  }
  total.critRate = Math.min(total.critRate, 1)
  return total
}

function clampVitals(state, restore = 0) {
  const { maxHp, maxMp } = stats(state)
  state.hp = Math.min(maxHp, state.hp + Math.ceil(restore * maxHp))
  state.mp = Math.min(maxMp, state.mp + Math.ceil(restore * maxMp))
}

export function addExp(state, amount) {
  const events = []
  if (!count(amount) || state.level >= MAX_LEVEL) return events
  state.exp += amount
  while (state.level < MAX_LEVEL && state.exp >= expForLevel(state.level)) {
    const from = state.level
    state.exp -= expForLevel(from)
    state.level++
    clampVitals(state, 0.3)
    events.push({ type: 'levelUp', from, to: state.level })
  }
  if (state.level === MAX_LEVEL) state.exp = 0
  return events
}

function validItem(item) {
  return (
    record(item) &&
    typeof item.uid === 'string' &&
    item.uid.length > 0 &&
    SLOTS.includes(item.slot) &&
    typeof item.name === 'string' &&
    count(item.level) &&
    item.level >= 1 &&
    item.level <= MAX_LEVEL &&
    typeof item.rarity === 'string' &&
    Object.hasOwn(RARITIES, item.rarity) &&
    record(item.bonuses) &&
    Object.values(item.bonuses).every((n) => Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER)
  )
}

export function addItem(state, item) {
  if (!validItem(item) || state.items.some((i) => i.uid === item.uid)) return false
  state.items.push({ ...item, bonuses: { ...item.bonuses } })
  return true
}

export function removeItem(state, uid) {
  const index = state.items.findIndex((item) => item.uid === uid)
  if (index === -1 || state.equipment[state.items[index].slot] === uid) return false
  state.items.splice(index, 1)
  return true
}

export function equipItem(state, uid) {
  const item = state.items.find((i) => i.uid === uid)
  if (!item || item.level > state.level) return false
  state.equipment[item.slot] = uid
  clampVitals(state)
  return true
}

export function unequipSlot(state, slot) {
  if (!SLOTS.includes(slot) || !state.equipment[slot]) return false
  state.equipment[slot] = null
  clampVitals(state)
  return true
}

export function addMaterial(state, id, amount = 1) {
  if (!Object.hasOwn(MATERIALS, id) || !count(amount) || !count(state.materials[id] + amount)) return false
  state.materials[id] += amount
  return true
}

export function addGold(state, amount) {
  if (!count(amount) || !count(state.gold + amount)) return false
  state.gold += amount
  return true
}

// Explicit allowlist keeps ephemeral combat and explorer overrides out of saves.
const saveFields = [
  'version', 'name', 'appearance', 'level', 'exp', 'hp', 'mp', 'gold',
  'materials', 'items', 'equipment', 'island', 'entrance', 'discovered', 'felled', 'salvaged'
]
function durable(state) {
  return Object.fromEntries(saveFields.map((key) => [key, state[key]]))
}

export function serializeSave(state) {
  return JSON.stringify(durable(state))
}

export function loadSave(json) {
  let data
  try {
    data = JSON.parse(json)
  } catch {
    return null
  }
  if (!record(data) || !validName(data.name)) return null
  // Pre-inventory saves may carry only the character and earned currency.
  if (data.version === 0) data = { ...createState(data.name), ...data, version: 1 }
  if (
    data.version !== 1 ||
    !count(data.level) ||
    data.level < 1 ||
    data.level > MAX_LEVEL ||
    !count(data.exp) ||
    data.exp >= expForLevel(data.level) ||
    !count(data.gold) ||
    ![data.hp, data.mp].every((n) => Number.isFinite(n) && n >= 0)
  )
    return null
  if (
    !record(data.appearance) ||
    !Object.keys(appearance).every(
      (k) => typeof data.appearance[k] === 'string' && /^#[0-9a-f]{6}$/i.test(data.appearance[k])
    )
  )
    return null
  if (!record(data.materials) || !Object.keys(MATERIALS).every((k) => count(data.materials[k]))) return null
  if (!Array.isArray(data.items) || !data.items.every(validItem) || !record(data.equipment)) return null
  const bag = new Map(data.items.map((item) => [item.uid, item]))
  if (bag.size !== data.items.length) return null
  for (const slot of SLOTS) {
    const uid = data.equipment[slot]
    if (uid === null) continue
    const item = bag.get(uid)
    if (item?.slot !== slot || item.level > data.level) return null
  }
  data.salvaged=Array.isArray(data.salvaged)?data.salvaged.filter(id=>typeof id==='string').slice(0,256):[]
  if (!Array.isArray(data.felled) || !data.felled.every((id) => typeof id === 'string' || count(id))) return null
  if (!Array.isArray(data.discovered) || !data.discovered.includes('haven')) return null
  const unlocked = new Set()
  for (const zone of ZONES) {
    if (data.discovered.includes(zone.id) && zone.requires.every((id) => unlocked.has(id))) unlocked.add(zone.id)
  }
  data.discovered = [...unlocked]
  if (!ZONES.some((zone) => zone.island === data.island && unlocked.has(zone.id))) data.island = 0
  const e=data.entrance
  if(!e||e.island!==data.island||![e.x,e.y,e.z,e.yaw].every(Number.isFinite)||!isValidWorldCoord(e.x,e.z,WORLD_HALF))data.entrance=null
  if (data.level === MAX_LEVEL) data.exp = 0
  clampVitals(data)
  return durable(data)
}

export function migrateEntranceCoords(entrance, sea) {
  if (!entrance || ![entrance.x, entrance.y, entrance.z, entrance.yaw].every(Number.isFinite)) return null
  if (!isValidWorldCoord(entrance.x, entrance.z, WORLD_HALF)) return null
  if(sea && (sea.height(entrance.x,entrance.z)<=0 || Math.abs(sea.height(entrance.x,entrance.z)-entrance.y)>.5 || sea.cell?.(entrance.x,entrance.z)?.zone.island!==entrance.island)){
    let best=null,dist=Infinity
    for(const p of sea.centers??[]){
      if(p.island!==entrance.island)continue
      const d=Math.hypot(p.x-entrance.x,p.z-entrance.z),y=sea.height(p.x,p.z)
      if(d<dist&&y>.3){best={...entrance,x:p.x,y,z:p.z};dist=d}
    }
    return best
  }
  return entrance
}

// Resolve localStorage inside the guard. Even reading the property can throw in sandboxed frames.
export function saveGame(state, storage) {
  try {
    ;(storage ?? globalThis.localStorage).setItem(SAVE_KEY, serializeSave(state))
    return true
  } catch {
    return false
  }
}

export function readGame(storage) {
  try {
    return loadSave((storage ?? globalThis.localStorage).getItem(SAVE_KEY))
  } catch {
    return null
  }
}

export function resetSave(storage) {
  try {
    ;(storage ?? globalThis.localStorage).removeItem(SAVE_KEY)
    return true
  } catch {
    return false
  }
}
