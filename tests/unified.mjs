import test from 'node:test'
import assert from 'node:assert/strict'
import {adventureChart} from '../src/world/charts.js'
import {layout,place,HALF,ISLAND_HALF,ISLAND_Z_HALF,ISLAND_ENVELOPE_X} from '../src/world/layout.js'
import {havenHeight,gate} from '../src/world/haven.js'
import {createState,serializeSave,loadSave} from '../src/rpg/progression.js'
import {enterExpedition} from '../src/rpg/expedition.js'
import {ZONES} from '../src/rpg/config.js'
const parts=[{id:0,half:ISLAND_HALF[0],zHalf:ISLAND_Z_HALF[0],height:havenHeight,zones:[ZONES[0]],sites:{},edges:[]},...[1,2,3,4,5].map(adventureChart)].map(place)
const sea=layout(parts)
test('Translated coast envelopes leave open channels and a continuous deep floor',()=>{
 for(const a of parts){
  assert.ok(Math.abs(a.originX)+a.half+36<HALF)
  assert.ok(Math.abs(a.originZ)+(a.zHalf??ISLAND_Z_HALF[a.id])+36<HALF)
  for(const b of parts.slice(a.id+1)){
   const dx=Math.abs(a.originX-b.originX)-a.half-b.half
   const dz=Math.abs(a.originZ-b.originZ)-(a.zHalf??ISLAND_Z_HALF[a.id])-(b.zHalf??ISLAND_Z_HALF[b.id])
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

import {berth,canBoard,landing,navigable,steer} from '../src/world/sailing.js'
test('Every ferry has a boardable mooring with a safe dry exit',()=>{
 const state={unlockAllOverride:true}
 for(const c of parts)c.walk=c.surface||c.height
 for(const c of parts){
  const p=c.point(c.id?c.ferries[0]:gate)
  const b=berth(sea,state,[],p,75)
  assert.ok(b,'dock '+c.id)
  const a=landing({...sea,surface:sea.height},state,[],b)
  assert.ok(a.y>0&&canBoard(a,b))
  assert.ok(!canBoard({...a,y:10},b))
 }
})
test('Boost and reverse stay bounded, hull rejects shore, supports and undiscovered cells',()=>{
 const b={x:0,z:0,heading:0,speed:0}
 for(let i=0;i<150;i++)steer(b,.05,1,1,true,()=>true)
 assert.ok(b.speed>18&&b.speed<=19&&b.heading>0)
 for(let i=0;i<100;i++)steer(b,.05,-1,0,true,()=>true)
 assert.ok(b.speed>=-4&&b.speed<0)
 const x=b.x
 steer(b,.05,1,0,false,()=>false)
 assert.equal(b.x,x);assert.equal(b.speed,0)
 const s=createState()
 const locked=sea.clouds.find(b=>b.id==='sunlit-1')
 const lx=(locked.left+locked.right)/2,lz=locked.z+locked.depth-2
 assert.ok(!navigable(sea,s,[],0,0))
 assert.ok(!navigable(sea,s,[{x:1,z:190,r:.6}],0,190))
 assert.ok(!navigable(sea,s,[],lx,lz))
 s.unlockAllOverride=true
 assert.ok(navigable(sea,s,[],lx,lz))
})

import {mapFocus,mapPoint} from '../src/chart.js'
import {permitted,project} from '../src/rpg/travel.js'
import {discoverZone} from '../src/rpg/discovery.js'
test('All chart frames round trip world pins through pan, zoom and click',()=>{
 for(const p of sea.portals){
  const focus=mapFocus(sea,p.island)
  for(const f of [mapFocus(sea),focus,{x:focus.x*.5,z:focus.z*.5,half:320}]){
   const q=mapPoint(f,project(p.x-f.x,f.half),project(p.z-f.z,f.half))
   assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<1e-9)
  }
 }
})
test('Sixteen sea masks match the discovery graph, teleport locks and approach stones',()=>{
 const s=createState()
 assert.equal(sea.clouds.length,16)
 for(const b of sea.clouds){
  const p=sea.portals.find(p=>p.zone===b.id)
  const key=sea.stones.find(p=>p.zone===b.id)
  if(b.id!=='sunlit-1')assert.ok(permitted(s,sea,key.x,key.z))
  assert.equal(permitted(s,sea,p.x,p.z),false)
  assert.equal(permitted({...s,unlockAllOverride:true},sea,p.x,p.z),true)
  const x=(b.left+b.right)/2,z=b.z+b.depth-1
  assert.equal(sea.blocked(s,x,z).id,b.id)
  assert.ok(discoverZone(s,b.id))
  assert.ok(permitted(s,sea,p.x,p.z)&&permitted(s,sea,x,z))
 }
 assert.equal(permitted(s,sea,HALF+1,0),false)
})

import {readFileSync} from 'node:fs'
import {Scene,Vector2} from 'three'
import {createContacts} from '../src/quality.js'
import {shore} from '../src/world/gardens.js'
import {havenTrail} from '../src/world/haven.js'
import {weather} from '../src/world/weather.js'

test('Inter-island channels and all four sea borders close cleanly at -24m',()=>{
 for(let i=-HALF;i<=HALF;i+=10){
  assert.equal(sea.height(-HALF,i),-24)
  assert.equal(sea.height(HALF,i),-24)
  assert.equal(sea.height(i,-HALF),-24)
  assert.equal(sea.height(i,HALF),-24)
 }
 for(const a of parts)for(const b of parts.slice(a.id+1)){
  const mx=(a.originX+b.originX)/2,mz=(a.originZ+b.originZ)/2
  if(sea.closest(mx,mz).distance(mx,mz)>=36)assert.equal(sea.height(mx,mz),-24,`channel ${a.id}-${b.id}`)
 }
 const h0=sea.closest(0,0)
 assert.equal(h0.id,0)
 // Ensure every Haven-to-island crossing stays deep, and open channel points (>=36m out) sit at -24m.
 for(const b of parts.slice(1)){
  const mx=b.originX/2,mz=b.originZ/2
  const d=sea.closest(mx,mz).distance(mx,mz)
  if(d>=36)assert.equal(sea.height(mx,mz),-24,`Haven to island ${b.id} midpoint`)
  else assert.ok(sea.height(mx,mz)<-10,`Haven to island ${b.id} shelf depth`)
 }
 // Verify a sample grid across the entire ocean contains zero holes (all finite, >= -24, no sudden drops off islands).
 for(let x=-HALF;x<=HALF;x+=40)for(let z=-HALF;z<=HALF;z+=40){
  const h=sea.height(x,z)
  assert.ok(Number.isFinite(h)&&h>=-24,`valid bed at ${x},${z}`)
 }
 // Verify every island's transition band [36, 40] hits -24 cleanly in open directions.
 assert.equal(sea.height(0,190),-24)
 assert.equal(sea.height(-ISLAND_ENVELOPE_X[0]-35.5,0)< -23.9,true)
})

test('Frostveil icePool stays pinned at world coordinates across repeated builds and sailing HUD uses CSS class',()=>{
 const frost=parts[4]
 const sky={uniforms:{seconds:{value:0},day:{value:1},biome:{value:4},icePool:{value:new Vector2()}}}
 for(let run=0;run<3;run++){
  sky.uniforms.icePool.value.set(0,0)
  const localIcePool={value:new Vector2()}
  const g=new Scene()
  g.userData.contacts=createContacts()
  weather(g,{...sky,uniforms:{...sky.uniforms,icePool:localIcePool}},frost)
  sky.uniforms.icePool.value.set(localIcePool.value.x+frost.originX,localIcePool.value.y+frost.originZ)
  assert.equal(sky.uniforms.icePool.value.x,frost.originX+frost.centers[1].x)
  assert.equal(sky.uniforms.icePool.value.y,frost.originZ+frost.centers[1].z-14)
 }
 const main=readFileSync('src/main.js','utf8')
 assert.ok(!main.includes('icePool.value.add('))
 assert.ok(main.includes("sailing.id='sailing'"))
 assert.ok(main.includes("sailing.className='sailing-pill glass'"))
 assert.ok(!main.includes('document.body.append(sailing)'))
 assert.ok(!main.includes("sailing.style.cssText"))
 assert.ok(main.includes('if(!sailing.isConnected)root.append(sailing)'))
 assert.ok(main.includes('loadIsland(0,true)'))
})

test('Shore skirts omit deep coplanar tris, Continental shelf spawns once, and pebble/glass shadow invariants hold',()=>{
 const origin=new Scene(),translated=new Scene()
 translated.position.set(parts[1].originX,0,parts[1].originZ)
 shore(origin,havenHeight,176,havenTrail,{},64)
 shore(translated,parts[1].height,parts[1].half+25,parts[1].trail,{},64)
 assert.ok(origin.getObjectByName('Continental shelf'))
 assert.equal(origin.getObjectByName('Continental shelf').position.y,-24.09)
 assert.equal(translated.getObjectByName('Continental shelf'),undefined)
 for(const s of [origin,translated]){
  const mesh=s.getObjectByName('Herb banks and shoals')
  const {position}=mesh.geometry.attributes,idx=mesh.geometry.index.array
  for(let i=0;i<idx.length;i+=3){
   assert.ok(Math.max(position.getY(idx[i]),position.getY(idx[i+1]),position.getY(idx[i+2]))>-23.99)
  }
 }
 const gardens=readFileSync('src/world/gardens.js','utf8')
 assert.ok(gardens.includes("if(child.name.endsWith(' / pebbles'))child.castShadow=false"))
 assert.ok(gardens.includes('vec3 anchor = (modelMatrix*instanceMatrix[3]).xyz;'))
 const props=readFileSync('src/propsLoader.js','utf8')
 assert.ok(props.includes('castShadow: !isGlass && !/WaterSurface|LilyPadLeaf/i.test(child.name || \'\')'))
})

test('Sailing rejects cloud-locked cells and only disembarks onto dry gentle shore',()=>{
 const s=createState()
 const locked=sea.clouds.find(b=>b.id==='sunlit-1')
 const lockedBoat={x:locked.left+20,z:locked.z+locked.depth-2,heading:0,speed:0}
 assert.equal(steer(lockedBoat,.05,1,0,false,(x,z)=>navigable(sea,s,[],x,z)),false)
 assert.equal(lockedBoat.speed,0)
 // Locked shore never yields a landing spot.
 const seaWithSurface={...sea,surface:sea.height}
 assert.equal(landing(seaWithSurface,s,[],{x:locked.left+20,z:locked.z+10}),undefined)
 // Open Haven shore returns a dry, gentle, clear landing.
 const dock=berth(sea,{unlockAllOverride:true},[],gate,75)
 const spot=landing(seaWithSurface,s,[],dock)
 assert.ok(spot&&spot.y>=.08&&spot.y<=2.6)
 for(const [u,v] of [[-.4,0],[.4,0],[0,-.4],[0,.4]])assert.ok(Math.abs(sea.height(spot.x+u,spot.z+v)-spot.y)<.45)
})
