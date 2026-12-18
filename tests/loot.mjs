import test from 'node:test'
import assert from 'node:assert/strict'
import { DUNGEONS, MATERIALS, RARITIES, SLOTS } from '../src/rpg/config.js'
import { expForLevel } from '../src/rpg/progression.js'
import { rollLoot, rollRarity } from '../src/rpg/loot.js'

test('guardians always drop rare or better gear across all eight slots', () => {
  const ids = new Set()
  for (let level = 1; level <= 100; level++) {
    for (let i = 0; i < 8; i++) {
      const { items } = rollLoot(level, 'boss', () => i / 8)
      assert.equal(items.length, 1)
      const [item] = items
      assert.equal(item.level, level)
      assert.equal(item.slot, SLOTS[i])
      assert.ok(['rare', 'epic', 'mythic'].includes(item.rarity))
      assert.ok(item.uid && Object.keys(item.bonuses).length > 0)
      ids.add(item.uid)
    }
  }
  assert.equal(ids.size, 800)
})

test('rarity weights improve with both level and enemy tier', () => {
  const ranks = Object.keys(RARITIES)
  let previousTotal = 0
  for (const tier of ['normal', 'elite', 'boss']) {
    let earlyTotal = 0
    let lateTotal = 0
    for (let i = 0; i < 1000; i++) {
      const random = () => (i + 0.5) / 1000
      const early = ranks.indexOf(rollRarity(1, tier, random))
      const late = ranks.indexOf(rollRarity(100, tier, random))
      assert.ok(early >= 0 && late >= early)
      earlyTotal += early
      lateTotal += late
    }
    assert.ok(lateTotal > earlyTotal && earlyTotal > previousTotal)
    previousTotal = earlyTotal
  }
})

test('gold and biome materials drop even without gear, and two clears fund each level gap', () => {
  const drops = new Set()
  for (const { level, maxLevel } of DUNGEONS) {
    let gap = 0
    for (let n = level; n < maxLevel; n++) gap += expForLevel(n)
    const [normal, elite, boss] = ['normal', 'elite', 'boss'].map(tier => rollLoot(level, tier, () => 0.99))
    assert.deepEqual(normal.items, [])
    assert.deepEqual(elite.items, [])
    assert.ok(normal.gold > 0 && normal.gold < elite.gold && elite.gold < boss.gold)
    const [material] = Object.keys(normal.materials)
    assert.equal(normal.materials[material], 1)
    assert.equal(boss.materials[material], 3)
    assert.ok(boss.materials.storm_shard > 0)
    drops.add(material)
    const exp = 2 * (8 * normal.exp + elite.exp + boss.exp)
    assert.ok(exp >= gap && exp < gap + 20)
  }
  assert.deepEqual([...drops], Object.keys(MATERIALS).slice(2))
})
