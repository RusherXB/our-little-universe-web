import assert from 'node:assert/strict'
import {test} from 'node:test'
import {DUNGEONS} from '../src/rpg/config.js'
import {createState,stats,loadSave,serializeSave} from '../src/rpg/progression.js'
import {discoverZone} from '../src/rpg/discovery.js'
import {rollLoot} from '../src/rpg/loot.js'
import {enterExpedition,openReward,collectLoot,recover,resolveDamage,contain} from '../src/rpg/expedition.js'

test('dungeon entry respects discovered zones and snapshots exact return coordinates and yaw',()=>{
  const s=createState()
  for(const d of DUNGEONS){
    const p={x:11.35,z:5.55}
    s.island=d.island
    assert.equal(enterExpedition(s,d.id,p,.5),null)
    discoverZone(s,d.id)
    const run=enterExpedition(s,d.id,p,.5)
    p.z=0
    assert.deepEqual(run.origin,{island:d.island,x:11.35,z:5.55,yaw:.5})
    assert.equal(openReward(run),false)
    run.cleared=true
    assert.ok(openReward(run))
    assert.equal(openReward(run),false)
  }
})
test('an arena contains diagonal movement even while flying',()=>{
  const p={x:150,y:18,z:-150}
  contain(p)
  assert.ok(Math.abs(Math.hypot(p.x,p.z)-16)<1e-8)
  assert.equal(p.y,18)
})
test('shield blocks first, defeat keeps equipment, materials, progress and gold at Haven',()=>{
  const s=createState()
  s.island=1
  discoverZone(s,'sunlit-1')
  collectLoot(s,rollLoot(1,'boss',()=>.46))
  const actor={shield:21,stats:stats(s)}
  const hp=s.hp
  assert.equal(resolveDamage(s,actor,11),0)
  assert.equal(s.hp,hp)
  resolveDamage(s,actor,10000)
  assert.equal(s.hp,0)
  const before=structuredClone(s)
  recover(s)
  const {maxHp:full,maxMp:mana}=stats(s)
  assert.deepEqual(loadSave(serializeSave(s)),{...before,island:0,hp:full,mp:mana})
})
test('all sixteen rooms can sustain a full level 1–100 journey and save the rewards',()=>{
  const s=createState()
  for(const d of DUNGEONS){
    discoverZone(s,d.id)
    s.island=d.island
    assert.ok(s.level>=d.level)
    for(let clear=0;clear<2;clear++){
      for(const tier of [...Array(8).fill('normal'),'elite','boss','elite'])
        collectLoot(s,rollLoot(d.level,tier,()=>.45))
    }
    assert.ok(loadSave(serializeSave(s)))
  }
  assert.equal(s.level,100)
  assert.ok(s.items.length>=40)
})
