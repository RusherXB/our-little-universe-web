import test from 'node:test'
import assert from 'node:assert/strict'
import { makeGear, SLOTS, ZONES } from '../src/rpg/config.js'
import {
  createState,
  stats,
  expForLevel,
  addExp,
  addItem,
  removeItem,
  equipItem,
  unequipSlot,
  addMaterial,
  addGold,
  serializeSave,
  loadSave,
  saveGame,
  readGame,
  resetSave
} from '../src/rpg/progression.js'

test('all 99 level transitions follow the escalating curve and stop at level 100', () => {
  const player = createState()
  let previous = 0
  for (let level = 1; level <= 100; level++) {
    const cost = expForLevel(level)
    assert.equal(cost, Math.round(100 * level ** 1.55 + 40 * (level - 1)))
    assert.ok(cost > previous)
    previous = cost
    if (level === 100) break
    assert.deepEqual(addExp(player, cost - 1), [])
    assert.equal(player.level, level)
    assert.deepEqual(addExp(player, 1), [{ type: 'levelUp', from: level, to: level + 1 }])
    assert.equal(player.exp, 0)
    assert.equal(player.hp, stats(player).maxHp)
    assert.equal(player.mp, stats(player).maxMp)
  }
  assert.deepEqual(addExp(player, previous), [])
  assert.equal(player.level, 100)
  assert.equal(player.exp, 0)
})

test('multi-level awards carry the remainder and gently restore both vitals', () => {
  const player = createState()
  player.hp = player.mp = 1
  assert.deepEqual(addExp(player, expForLevel(1) + expForLevel(2) + 9), [
    { type: 'levelUp', from: 1, to: 2 },
    { type: 'levelUp', from: 2, to: 3 }
  ])
  assert.equal(player.exp, 9)
  assert.ok(player.hp > 1 && player.hp < stats(player).maxHp)
  assert.ok(player.mp > 1 && player.mp < stats(player).maxMp)
  assert.equal(addExp(player, 1e9).length, 97)
  assert.equal(player.exp, 0)
})

test('all eight gear slots contribute exactly their bonuses and unequipping clamps vitals', () => {
  const player = createState()
  const fullyEquipped = stats(player)
  assert.equal(SLOTS.length, 8)
  for (const slot of SLOTS) {
    const item = player.items.find((i) => i.uid === player.equipment[slot])
    assert.equal(removeItem(player, item.uid), false)
    assert.ok(unequipSlot(player, slot))
    const reduced = stats(player)
    for (const key in fullyEquipped) {
      assert.ok(Math.abs(fullyEquipped[key] - reduced[key] - (item.bonuses[key] ?? 0)) < 1e-10)
    }
    assert.ok(player.hp <= reduced.maxHp && player.mp <= reduced.maxMp)
    assert.ok(equipItem(player, item.uid))
    assert.deepEqual(stats(player), fullyEquipped)
  }
})

test('replacing an item preserves the previous one and enforces level and UID constraints', () => {
  const player = createState()
  const original = player.equipment.weapon
  const drop = makeGear('weapon', 2, 'rare')
  assert.ok(addItem(player, drop))
  assert.equal(addItem(player, drop), false)
  assert.equal(equipItem(player, drop.uid), false)
  assert.equal(player.equipment.weapon, original)
  addExp(player, expForLevel(1))
  const attack = stats(player).electricAtk
  assert.ok(equipItem(player, drop.uid))
  assert.ok(stats(player).electricAtk > attack)
  assert.ok(removeItem(player, original))
  assert.equal(equipItem(player, original), false)
  assert.equal(removeItem(player, original), false)
})

test('materials, gold and EXP reject invalid increments without changing balances', () => {
  const player = createState()
  assert.ok(addGold(player, 32))
  assert.ok(addMaterial(player, 'wood_log', 3))
  assert.equal(addMaterial(player, 'constructor'), false)
  for (const amount of [-1, Infinity, NaN, '15', 1.5]) {
    assert.equal(addGold(player, amount), false)
    assert.equal(addMaterial(player, 'wood_log', amount), false)
    assert.deepEqual(addExp(player, amount), [])
  }
  assert.equal(player.gold, 32)
  assert.equal(player.materials.wood_log, 3)
  assert.equal(player.exp, 0)
})

test('save round-trip preserves gear, appearance, progress, discovery and felled trees independently', () => {
  const player = createState('Kira')
  player.appearance.hair = '#bb4433'
  addExp(player, 717)
  addGold(player, 125)
  addMaterial(player, 'wood_log')
  unequipSlot(player, 'upper')
  player.felled.push('pine-2')
  player.discovered.push(ZONES[1].id)
  player.island = 1
  const loaded = loadSave(serializeSave(player))
  assert.deepEqual(loaded, player)
  assert.notEqual(loaded.items[0].bonuses, player.items[0].bonuses)
})

test('loading normalizes locked destinations and never restores the explorer override', () => {
  const player = createState()
  player.unlockAllOverride = true
  player.island = 5
  player.discovered.push(ZONES[1].id, ZONES[3].id, ZONES.at(-1).id)
  assert.ok(!serializeSave(player).includes('unlockAllOverride'))
  const loaded = loadSave(JSON.stringify(player))
  assert.deepEqual(loaded.discovered, ['haven', ZONES[1].id])
  assert.equal(loaded.island, 0)
  assert.equal(loaded.unlockAllOverride, undefined)
})

test('legacy saves gain starter gear while damaged and incompatible saves are rejected', () => {
  const player = loadSave(JSON.stringify({ version: 0, name: 'Kira', gold: 20 }))
  assert.equal(player.version, 1)
  assert.equal(player.gold, 20)
  assert.equal(player.items.length, SLOTS.length)
  assert.equal(loadSave('{'), null)
  for (const patch of [
    { version: 2 },
    { level: -1 },
    { exp: 100 },
    { gold: 0.1 },
    { materials: {} },
    { appearance: {} },
    { items: [...player.items, player.items[0]] },
    { equipment: { ...player.equipment, weapon: player.equipment.helm } }
  ]) {
    assert.equal(loadSave(JSON.stringify({ ...player, ...patch })), null)
  }
})

test('reset deletes only the character save and storage denial remains recoverable', () => {
  const player = createState()
  const data = new Map([['sound', '0.6']])
  const storage = { setItem: data.set.bind(data), getItem: data.get.bind(data), removeItem: data.delete.bind(data) }
  assert.ok(saveGame(player, storage))
  assert.deepEqual(readGame(storage), player)
  assert.ok(resetSave(storage))
  assert.equal(readGame(storage), null)
  assert.equal(data.get('sound'), '0.6')
  const blocked = new Proxy(
    {},
    {
      get() {
        throw new Error('denied')
      }
    }
  )
  assert.equal(saveGame(player, blocked), false)
  assert.equal(readGame(blocked), null)
  assert.equal(resetSave(blocked), false)
})
