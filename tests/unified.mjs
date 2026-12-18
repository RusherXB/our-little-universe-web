import test from 'node:test'
import assert from 'node:assert/strict'
import {adventureChart} from '../src/world/charts.js'
import {layout,place,HALF} from '../src/world/layout.js'
import {havenHeight} from '../src/world/haven.js'
import {createState,serializeSave,loadSave} from '../src/rpg/progression.js'
import {enterExpedition} from '../src/rpg/expedition.js'
import {ZONES} from '../src/rpg/config.js'
const parts=[{id:0,half:90,height:havenHeight,zones:[ZONES[0]],sites:{},edges:[]},...[1,2,3,4,5].map(adventureChart)].map(place)
const sea=layout(parts)
test('Translated coast envelopes leave open channels and a continuous deep floor',()=>{
 for(const a of parts){
  assert.ok(Math.abs(a.originX)+a.half+36<HALF)
  for(const b of parts.slice(a.id+1)){
   const dx=Math.abs(a.originX-b.originX)-a.half-b.half
   const dz=Math.abs(a.originZ-b.originZ)-200
   assert.ok(Math.max(dx,dz)>35)
  }
  for(const p of a.portals||[]){
   const {x,z}=a.point(p)
   assert.equal(sea.cell(x,z).id,p.zone)
   assert.ok(Math.abs(sea.height(x,z)-a.height(p.x,p.z))<1e-6)
  }
 }
 for(let z=-HALF;z<=HALF;z+=5)assert.equal(sea.height(-HALF,z),-24)
})
test('World entrance XYZ and yaw survive save, old saves default to island spawn',()=>{
 const state=createState()
 state.discovered=ZONES.map(z=>z.id)
 for(const p of sea.portals){
  state.island=p.island
  const y=sea.height(p.x,p.z)
  state.entrance=enterExpedition(state,p.zone,{...p,y},.8).origin
  assert.deepEqual(loadSave(serializeSave(state)).entrance,{island:p.island,x:p.x,y,z:p.z,yaw:.8})
 }
 delete state.entrance
 assert.equal(loadSave(serializeSave(state)).entrance,null)
})
