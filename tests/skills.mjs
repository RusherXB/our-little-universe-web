import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {SKILLS} from '../src/rpg/config.js'
import {createSkills} from '../src/rpg/skills.js'

function battle(){
  const actor=x=>({position:new Vector3(x,0,0),hp:100,mp:100,stats:{critRate:0,electricAtk:20,healPower:20}})
  const allies=[0,3,12].map(actor),enemies=[1,4,6,9,25].map(actor)
  const hits=[],heals=[],clips=[],impacts=[],scene=new Scene()
  const skills=createSkills(scene,{
    animate:name=>clips.push(name),
    sound(){},
    hit:(e,d,crit,push)=>hits.push({id:enemies.indexOf(e),d,crit,push}),
    heal:(u,h)=>heals.push({id:allies.indexOf(u),h}),
    impact:ms=>impacts.push(ms)
  })
  const cast=i=>skills.cast(i,allies,enemies)
  const update=t=>skills.update(t,allies,enemies)
  return {allies,enemies,hits,heals,clips,impacts,cast,update,skills,scene}
}

for(const [i,s] of SKILLS.entries()){
  test(s.name+' checks mana, cooldown, animation and particle lifetime',()=>{
    const {allies,cast,update,skills,scene,clips}=battle()
    const a=allies[0]
    a.mp=s.mp-1
    assert.equal(cast(i),false)
    a.mp=s.mp
    assert.equal(cast(i),true)
    assert.equal(a.mp,0)
    assert.deepEqual(clips,['Cast_'+s.id])
    assert.equal(skills.cooldowns[i],s.cooldown)
    a.mp=100
    assert.equal(cast(i),false)
    update(.53)
    assert.ok(scene.children.some(o=>o.isMesh&&o.visible))
    update(s.cooldown-.53)
    assert.equal(cast(i),true)
    skills.clear()
    assert.ok(scene.children.every(o=>!o.isMesh||!o.visible))
  })
}
test('Volt Arc chains three times, crits scale, Surge knocks back in range',()=>{
  const {cast,update,hits,impacts,allies}=battle()
  allies[0].stats.critRate=1
  allies[0].stats.critMult=2
  cast(0);update(.45)
  assert.deepEqual(hits.map(e=>e.id),[0,1,2])
  assert.ok(hits.every(e=>e.crit&&e.d===50))
  allies[0].stats.critRate=0
  cast(1);update(.45)
  assert.equal(hits.length,6)
  assert.ok(hits.slice(3).every(e=>e.d===38&&e.push>0))
  assert.deepEqual(impacts,[45])
})
test('Mending Pulse heals two allies immediately after the cast and four more times',()=>{
  const {cast,update,heals}=battle()
  cast(2);update(.21)
  assert.deepEqual(heals,[{id:0,h:44},{id:1,h:44}])
  update(4)
  assert.equal(heals.length,10)
  assert.ok(heals.slice(2).every(e=>e.h===5))
})
test('Tempest Pillar strikes six times within the selected area across long frames',()=>{
  const {cast,update,hits}=battle()
  cast(3);update(4.5)
  assert.equal(hits.length,18)
  assert.ok(hits.every(e=>e.id<3&&e.d===15))
})
test('Storm Aegis grants temporary shields, regen and proximity retaliation',()=>{
  const {cast,update,hits,allies,heals}=battle()
  cast(4)
  assert.deepEqual(allies.map(u=>u.shield),[40,40,undefined])
  update(1)
  assert.deepEqual(hits.map(e=>e.id),[0,1])
  assert.equal(heals.length,2)
  update(6)
  assert.equal(allies[0].shield,0)
})
test('Celestial Storm resolves damage and healing together at the slam',()=>{
  const {cast,update,hits,heals,impacts}=battle()
  cast(5);update(.86)
  assert.equal(hits.length,0)
  update(.1);update(.1)
  assert.deepEqual(impacts,[60])
  assert.deepEqual(hits.map(e=>e.d),[96,96,96,96])
  assert.deepEqual(heals.map(e=>e.h),[70,70])
})
