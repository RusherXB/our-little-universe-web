import { DUNGEONS, RARITIES, SLOTS, makeGear } from './config.js'
import { expForLevel } from './progression.js'

const rarities = Object.keys(RARITIES)
const biomeDrops = ['moss_core', 'ember_sap', 'coral_pearl', 'frost_crystal', 'astral_essence']

// Cumulative percentages for common through epic at levels 1 and 100.
// The remainder is mythic. Zero thresholds keep both low tiers off bosses.
const rewards = {
  normal: { low: [65, 90, 98, 99.9], high: [30, 62, 89, 98], gear: 0.22, units: 1 },
  elite: { low: [30, 70, 92, 99.5], high: [5, 29, 67, 94], gear: 0.75, units: 3 },
  boss: { low: [0, 0, 81, 98], high: [0, 0, 35, 82], gear: 1, units: 9 }
}

const bounded = (level) => Math.min(100, Math.max(1, Math.floor(level) || 1))

export function rollRarity(level, tier = 'normal', random = Math.random) {
  const { low, high } = rewards[tier]
  const progress = (bounded(level) - 1) / 99
  const roll = random() * 100
  for (let i = 0; i < low.length; i++) {
    if (roll < low[i] + (high[i] - low[i]) * progress) return rarities[i]
  }
  return rarities.at(-1)
}

// Two clears of eight normal enemies, one elite and one guardian fund the
// full EXP gap to the next dungeon. Keep all enemies in a bracket on budget.
const brackets = DUNGEONS.map(({ level, maxLevel, island }) => {
  let cost = 0
  for (let n = level; n < maxLevel; n++) cost += expForLevel(n)
  return { level, material: biomeDrops[island - 1], perUnit: cost / 40 }
})

export function rollLoot(level, tier = 'normal', random = Math.random) {
  level = bounded(level)
  const { gear, units } = rewards[tier]
  const { material, perUnit } = brackets.findLast((d) => level >= d.level)
  const items = []
  if (gear === 1 || random() < gear) {
    const slot = SLOTS[Math.min(SLOTS.length - 1, Math.floor(random() * SLOTS.length))]
    items.push(makeGear(slot, level, rollRarity(level, tier, random)))
  }
  const materials = { [material]: tier === 'boss' ? 3 : 1 }
  if (tier !== 'normal' || random() < 0.18) materials.storm_shard = tier === 'boss' ? 2 : 1
  const gold = Math.round((4 + level * 1.5) * units * (0.8 + 0.4 * random()))
  return { gold, exp: Math.ceil(perUnit * units), materials, items }
}
