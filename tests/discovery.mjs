import test from 'node:test'
import assert from 'node:assert/strict'
import { ZONES } from '../src/rpg/config.js'
import { canDiscover, discoverZone, discoveryPercent, isAccessible, resetDiscovery } from '../src/rpg/discovery.js'

const start = () => ({ island: 0, discovered: ['haven'] })

test('waystones unlock exactly one successor across every zone and ferry crossing', () => {
  const state = start()
  assert.equal(ZONES[0].id, 'haven')
  assert.equal(new Set(ZONES.map(z => z.id)).size, 17)
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => ZONES.filter(z => z.island === i).length), [1, 4, 3, 3, 3, 3])
  for (const [i, zone] of ZONES.entries()) {
    assert.deepEqual(zone.requires, i ? [ZONES[i - 1].id] : [])
    if (i) assert.equal(discoverZone(state, zone.id), true)
    assert.equal(discoverZone(state, zone.id), false)
    for (const [j, other] of ZONES.entries()) {
      assert.equal(isAccessible(state, other.island, other.id), j <= i, other.id)
      assert.equal(canDiscover(state, other.id), j === i + 1, other.id)
      if (j > i + 1) assert.equal(discoverZone(state, other.id), false)
    }
    const zones = ZONES.filter(z => z.island === zone.island)
    const percent = Math.round((zones.indexOf(zone) + 1) * 100 / zones.length)
    assert.equal(discoveryPercent(state, zone.island), percent)
  }
  assert.deepEqual(state.discovered, ZONES.map(z => z.id))
})

test('Explorer bypass permits visits without granting permanent skips or accepting invalid map pins', () => {
  const state = { ...start(), unlockAllOverride: true }
  const last = ZONES.at(-1)
  assert.equal(isAccessible(state, last.island, last.id), true)
  assert.equal(isAccessible(state, 0, last.id), false)
  assert.equal(isAccessible(state, 5, 'unknown'), false)
  assert.equal(discoverZone(state, 'unknown'), false)
  assert.equal(discoverZone(state, last.id), false)
  assert.equal(discoveryPercent(state, last.island), 0)
  state.unlockAllOverride = false
  assert.equal(isAccessible(state, last.island, last.id), false)
  assert.deepEqual(state.discovered, ['haven'])
})

test('stale zone entries cannot bypass a gate and resetting keeps unrelated progress', () => {
  const state = { ...start(), gold: 120, island: 5 }
  state.discovered.push(ZONES.at(-2).id)
  assert.equal(isAccessible(state, 5, ZONES.at(-2).id), false)
  assert.equal(canDiscover(state, ZONES.at(-1).id), false)
  state.unlockAllOverride = true
  resetDiscovery(state)
  assert.deepEqual(state, { ...start(), gold: 120, unlockAllOverride: false })
  assert.equal(discoveryPercent(state, 0), 100)
  assert.equal(discoveryPercent(state, 99), 0)
})
