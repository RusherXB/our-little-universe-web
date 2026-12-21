import test from 'node:test'
import assert from 'node:assert/strict'
import {sea} from './continent.mjs'
import {auditGrounding} from '../src/world/audit.js'
import {crossing} from '../src/world/continent.js'

test('Dry ground and level footprint corners on every parcel, camp, gateway and pier',()=>{
  const boats=sea.docks.map(b=>({x:b.bx+3.4*b.dx,z:b.bz+3.4*b.dz,heading:Math.atan2(b.dx,-b.dz)}))
  const audit=auditGrounding(sea,{boats})
  assert.deepEqual(audit.violations,[])
  assert.equal(audit.counts.plot,3)
  assert.equal(audit.counts.portal,16)
  assert.equal(audit.counts.boat,6)
  assert.equal(audit.counts.bridge,12)
  assert.equal(audit.counts.pier,6)
  assert.ok(audit.counts.stone_lantern>=60)
  assert.ok(audit.maxGap<.08)
})
test('Cedar deck continuity across every half metre of deck and all pier approaches',()=>{
  for(const b of [crossing,...sea.docks]){
    const {ax,az,dx=1,dz=0,y}=b
    for(let i=0;i<=48;i++)
      assert.equal(sea.surface(ax+i*dx*.5,az+i*dz*.5,999),y)
    assert.ok(Math.abs(sea.height(ax-dx,az-dz)-y)<.08)
  }
})
test('Runtime audit detects bad roots, parcel conflicts, submerged arches and blocked boats',()=>{
  const trees=[{x:52,y:44,z:-26},{x:0,y:0,z:480}]
  const boats=[{x:0,z:0,heading:0}]
  const arches=[{elements:[...Array(12),54,-1,503]}]
  const reasons=auditGrounding(sea,{trees,boats,arches}).violations.map(v=>v.reason)
  for(const k of ['submerged','base','parcel','blocked','waterline'])assert.ok(reasons.includes(k))
})

import {indexWorld,nearby} from '../src/world/proximity.js'
test('Local collision sets retain rail ends, chopped trunks and cross-cell camera blockers',()=>{
  const trunk={x:-65,z:2,r:.4},rail={rail:{ax:48,az:3,span:48,radius:.2}}
  const items=[trunk,rail,{x:1280,z:0,r:3}]
  indexWorld(items)
  assert.deepEqual(nearby(items,95,3),[rail])
  trunk.r=.26
  assert.equal(nearby(items,-58,-2)[0].r,.26)
  items.push({x:42,z:41,r:2})
  assert.equal(nearby(items,42,41),items)
})

import {livingSites} from '../src/world/livingSites.js'
import {livingCatalog} from '../src/world/livingCatalog.js'
test('All six regions and every new environmental asset pass oriented footprint, clearance and depth checks',()=>{
  const types=new Set(livingSites.map(s=>s.id))
  assert.equal(new Set(livingSites.map(s=>s.zone)).size,6)
  assert.equal(types.size,103)
  for(const a of livingCatalog)if(a.worker!=='hero_new')assert.ok(types.has(a.id),a.id)
  const {counts,maxGap,treeSlope,violations}=auditGrounding(sea,{living:livingSites})
  assert.deepEqual(violations,[])
  assert.ok(maxGap<.08&&treeSlope<26)
  for(const id of types)assert.ok(counts[id]>=livingSites.filter(s=>s.id===id).length)
})
test('Pass 4 hubs reserve lanes and stay below the slope limit',()=>{
  const additions=livingSites.filter(s=>s.pass4)
  assert.ok(additions.length>=100)
  assert.equal(new Set(additions.map(s=>s.zone)).size,6)
  for(const {x,y,z,space} of additions){
    assert.ok(sea.trail(x,z)-space>=2.8)
    assert.ok(Math.abs(y-sea.height(x,z))<.001)
    assert.ok(Math.hypot(sea.height(x+.5,z)-sea.height(x-.5,z),sea.height(x,z+.5)-sea.height(x,z-.5))<=Math.tan(26*Math.PI/180))
  }
})
test('Moving a living asset into a plot, duplicate location or bridge fails the audit',()=>{
  const s=livingSites[0],b=sea.bridges[0]
  const living=[s,{...s,y:s.y+1},{...s,x:b.ax,z:b.az},{...s,x:6,z:-9}]
  const failures=new Set(auditGrounding(sea,{living}).violations.map(v=>v.reason))
  for(const r of ['parcel','overlap','base','gap','deck'])assert.ok(failures.has(r),r)
})

import {keeperSites} from '../src/world/keepers.js'
import {hubs} from '../src/world/hubs.js'

test('All eight keepers have ground support outside the road lanes',()=>{
  const hosts=keeperSites(sea)
  assert.equal(hosts.length,hubs.length)
  for(const k of hosts){
    assert.equal(k.y,sea.height(k.x,k.z))
    assert.ok(k.y>.3&&sea.trail(k.x,k.z)>3.5)
    assert.ok(livingSites.every(s=>Math.hypot(k.x-s.x,k.z-s.z)>=s.space+.53))
  }
})
