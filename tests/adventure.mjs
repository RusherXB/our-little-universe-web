import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {adventureChart} from '../src/world/charts.js'
import {createState} from '../src/rpg/progression.js'
import {discoverZone} from '../src/rpg/discovery.js'
import {permitted,confine} from '../src/rpg/travel.js'
import {stoneBridge} from '../src/landmarks.js'
import {radialTexture} from '../src/beacon.js'
import {createMotor} from '../src/motion.js'

const islands=[1,2,3,4,5].map(adventureChart)
test('all sixteen settlements have accessible ferry routes, guarded borders and dry, level portal foundations',()=>{
  const s=createState()
  for(const c of islands){
    assert.equal(c.centers.length,c.id===1?4:3)
    assert.equal(c.portals.length,c.zones.length)
    assert.equal(c.bridges.length,c.zones.length-1)
    for(const p of c.pads){
      assert.ok(p.y>0)
      for(const a of [-.49,0,.49])for(const b of [-.49,0,.49])
        assert.ok(Math.abs(c.height(p.x+p.w*a,p.z+p.d*b)-p.y)<1e-6)
    }
    for(const [i,p] of c.portals.entries()){
      assert.equal(permitted(s,c,p.x,p.z),false)
      if(i){
        const stone=c.stones.find(v=>v.zone===p.zone)
        assert.ok(permitted(s,c,stone.x,stone.z))
        const flyer={x:p.x,z:p.z,y:130}
        assert.equal(confine(s,c,flyer).id,p.zone)
        assert.ok(flyer.x<c.edges[i-1])
      }
      assert.ok(discoverZone(s,p.zone))
      assert.ok(permitted(s,c,p.x,p.z))
    }
  }
})
test('all eleven bridges support end-to-end walking and block sideways movement at the inner parapet',()=>{
  let count=0
  for(const c of islands)for(const b of c.bridges){
    const obstacles=[]
    stoneBridge(new T.Group(),c.height,obstacles,b,{glass:new T.MeshBasicMaterial()},radialTexture())
    const a=obstacles.find(o=>o.bridgeSpec).bridgeSpec
    const motor=createMotor(c.surface,obstacles,()=>0,()=>0)
    const midx=(a.ax+a.bx)/2,midz=(a.az+a.bz)/2
    const yaw=Math.atan2(a.ux,-a.uz)
    motor.reset(a.ax,a.az,999)
    for(let i=0;i<Math.ceil(a.span*60/5.2)+7;i++){
      motor.advance(1/60,{side:0,forward:1},yaw)
      assert.ok(!motor.swimming)
    }
    assert.ok(Math.hypot(motor.position.x-b.bx,motor.position.z-b.bz)<1.5,b.id)
    for(const side of [-1,1]){
      motor.reset(midx,midz,999)
      for(let i=0;i<90;i++)motor.advance(1/60,{side,forward:0},yaw)
      const v=(motor.position.x-midx)*a.vx+(motor.position.z-midz)*a.vz
      assert.ok(Math.abs(Math.abs(v)-(a.innerHalfW-.27))<.025,b.id)
    }
    count++
  }
  assert.equal(count,11)
})
