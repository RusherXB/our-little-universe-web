import {addExp,addGold,addItem,addMaterial,stats} from './progression.js'
import {isAccessible} from './discovery.js'
import {DUNGEONS} from './config.js'

export const ARENA_RADIUS=16
export function enterExpedition(state,zone,position,yaw){
  const dungeon=DUNGEONS.find(d=>d.id===zone)
  if(!dungeon||!isAccessible(state,state.island,zone))return null
  return {dungeon,origin:{island:state.island,x:position.x,z:position.z,...(Number.isFinite(position.y)?{y:position.y}:{}),yaw},cleared:false,opened:false}
}
export function resolveDamage(state,actor,raw){
  const damage=Math.max(1,Math.round(raw*100/(100+actor.stats.defense)))
  const absorbed=Math.min(actor.shield,damage)
  actor.shield-=absorbed
  state.hp=Math.max(0,state.hp-damage+absorbed)
  return damage-absorbed
}
export function recover(state){
  const s=stats(state)
  state.hp=s.maxHp
  state.mp=s.maxMp
  state.island=0
}
export function collectLoot(state,loot){
  addGold(state,loot.gold)
  for(const [id,n] of Object.entries(loot.materials))addMaterial(state,id,n)
  for(const item of loot.items)addItem(state,item)
  return addExp(state,loot.exp)
}
export function openReward(run){
  if(!run.cleared||run.opened)return false
  run.opened=true
  return true
}
export function contain(p){
  const r=Math.hypot(p.x,p.z)
  if(r>ARENA_RADIUS){
    const f=ARENA_RADIUS/r
    p.x*=f
    p.z*=f
  }
}
