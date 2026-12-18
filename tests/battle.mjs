import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Group} from 'three'
import {createBattle} from '../src/rpg/battle.js'
import {DUNGEONS} from '../src/rpg/config.js'

import {createSkills} from '../src/rpg/skills.js'
import {createState,stats} from '../src/rpg/progression.js'
import {resolveDamage} from '../src/rpg/expedition.js'

function encounter(dungeon=DUNGEONS[0]){
  const drops=[],hits=[],waves=[]
  const group=new Group()
  const ally={position:new Vector3(0,0,9)}
  const fake=()=>({root:new Group(),play(){},update(){}})
  const battle=createBattle(group,dungeon,ally,fake,{
    hurt:n=>hits.push(n),
    drop:(point,tier)=>drops.push(tier),
    clear:()=>waves.push('clear'),
    wave:msg=>waves.push(msg)
  })
  const tick=(seconds)=>{
    for(let i=0;i<Math.round(seconds*60);i++)battle.update(1/60)
  }
  const clear=()=>{
    for(const enemy of battle.enemies){
      enemy.damage(enemy.maxHp)
      enemy.damage(1)
    }
    tick(2.3)
  }
  return {battle,group,drops,hits,waves,ally,tick,clear}
}

test('all sixteen encounters award 8 normal, one elite and one guardian drop, and clear only once',()=>{
  for(const dungeon of DUNGEONS){
    const {battle,drops,waves,clear,tick}=encounter(dungeon)
    const actors=battle.enemies
    assert.equal(actors.length,4)
    clear()
    assert.equal(battle.enemies,actors)
    assert.equal(actors.length,5)
    assert.equal(battle.boss,null)
    clear()
    assert.equal(actors.length,1)
    assert.equal(actors[0],battle.boss)
    assert.ok(battle.boss.name)
    clear()
    tick(1)
    assert.equal(battle.boss,null)
    assert.equal(actors.length,0)
    assert.equal(waves.length,4)
    assert.equal(waves.at(-1),'clear')
    assert.equal(drops.filter(t=>t==='normal').length,8)
    assert.equal(drops.filter(t=>t==='elite').length,1)
    assert.equal(drops.at(-1),'boss')
    assert.equal(drops.length,10)
  }
})

test('guardian slam and volley have distinct windups, lock aim and allow dodging',()=>{
  const {battle,ally,hits,tick,clear}=encounter()
  clear();clear()
  const boss=battle.boss
  ally.position.set(0,0,1)
  tick(.6)
  assert.equal(boss.phase,'tell')
  assert.ok(boss.warning.ring.visible)
  assert.equal(boss.ranged,false)
  tick(.72)
  assert.equal(hits.length,0)
  ally.position.set(0,0,7)
  tick(.38)
  assert.equal(hits.length,0)
  tick(1.8)
  assert.ok(boss.volley)
  assert.equal(boss.warning.ring.position.z,7)
  assert.equal(boss.phase,'tell')
  ally.position.set(10,0,-4)
  tick(2)
  assert.equal(hits.length,0)
  ally.position.copy(boss.position)
  tick(3)
  assert.ok(hits.length>0)
})

test('projectiles have travel time and knockback interrupts a windup without pushing through walls',()=>{
  const {battle,ally,hits,tick}=encounter()
  const wisp=battle.enemies.find(a=>a.type==='wisp')
  for(const a of battle.enemies)if(a!==wisp)a.damage(a.hp)
  ally.position.copy(wisp.position).add(new Vector3(0,0,10))
  tick(1.4)
  assert.equal(wisp.phase,'tell')
  wisp.damage(1,1.65)
  assert.equal(wisp.warning.ring.visible,false)
  tick(.39)
  assert.ok(ally.position.distanceTo(wisp.position)>11)
  tick(1.55)
  assert.equal(hits.length,0)
  tick(1.1)
  assert.equal(hits.length,1)
  wisp.damage(1,20)
  tick(.32)
  assert.ok(wisp.position.length()<15)
})

test('a starter mender can clear the grotto using the real skill and mana budgets',()=>{
  const state=createState()
  const attributes=stats(state)
  const ally={
    stats:attributes,position:new Vector3(0,0,9),shield:0,mp:state.mp,
    get hp(){return state.hp}
  }
  const group=new Group(),allies=[ally]
  const noop=()=>{}
  let done=false
  const battle=createBattle(group,DUNGEONS[0],ally,()=>({root:new Group(),play:noop,update:noop}),{
    wave:noop,drop:noop,hurt:n=>resolveDamage(state,ally,n),clear(){done=true}
  })
  const skills=createSkills(group,{
    hit:(e,damage,crit,push)=>e.damage(damage,push),
    heal:(a,amount)=>{state.hp=Math.min(attributes.maxHp,state.hp+amount)},
    sound:noop,impact:noop,animate:noop
  },()=>1)
  for(let frame=0;frame<60*90&&!done&&state.hp>0;frame++){
    ally.mp=Math.min(attributes.maxMp,ally.mp+(6+attributes.maxMp*.026)/60)
    if(frame%60===0){
      const targets=battle.enemies.filter(e=>e.hp>0)
      const near=targets.some(e=>e.position.distanceTo(ally.position)<6)
      if(targets.length)for(const i of [5,2,3,1,0]){
        if((i===1&&!near)||(i===2&&state.hp>70)||(i===5&&!battle.boss))continue
        if(skills.cast(i,allies,targets))break
      }
    }
    skills.update(1/60,allies,battle.enemies)
    battle.update(1/60)
  }
  assert.ok(state.hp>0)
  assert.ok(done)
})
