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
