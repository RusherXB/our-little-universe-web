import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sea} from './continent.mjs'
import {livingSites} from '../src/world/livingSites.js'
import {Object3D,Vector3} from 'three'
import {steerActor,penAt,inPen,free,alignSlope,jobs} from '../src/world/steering.js'
import {havenSpring,sunlitSpring,watersheds} from '../src/world/springs.js'

function glb(file){
  const data=readFileSync('public/models/'+file+'.glb')
  assert.equal(data.length,data.readUInt32LE(8))
  return JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
}
test('Pass 6 • eight villager rigs and two animated farm species',()=>{
  for(const [name,clip] of [['cow','Graze'],['chicken','Peck']]){
    const animal=glb('pass6/'+name)
    for(const k of [clip,'Walk','Idle'])assert.ok(animal.animations.some(c=>c.name===k))
    assert.ok(animal.skins[0].joints.length>=5)
  }
  for(const job of jobs){
    const actor=glb('pass6/'+job)
    assert.ok(actor.skins[0].joints.length>=36)
    for(const clip of ['Walk','Idle','Talk','Wave','Tend'])assert.ok(actor.animations.some(c=>c.name===clip))
  }
})
test('Pass 6 • no heading ping-pong, hay or pen escape for 8 starts × 60 seconds',()=>{
  const hay=[27.5,30.05,32.6].map(z=>({x:112,z,r:1.05}))
  const dt=1/60
  for(let i=0;i<8;i++){
    const x=114+2.6*(i>>2),z=24.5+3.5*(i%4),radius=.72*(.84+.06*(i%4))
    const a={x,z,x0:x,z0:z,yaw:0,pen:penAt(104,31),move:0}
    let last=-1,turns=[],ref=a.yaw,walked=0
    for(let k=0;k<3600;k++){
      const t=k*dt,prev=a.yaw,was=!!a.walking,side=a.side,until=a.avoidUntil
      walked+=dt*steerActor(a,t,dt,Math.floor(t*2.8)*Math.PI+i,hay,radius,t%7<1?0:1.3,2)
      assert.ok(inPen(a.pen,a.x,a.z)&&free(hay,a.x,a.z,radius))
      assert.ok(Math.abs(prev-a.yaw)<=dt*2.56+1e-10)
      if(until>t)assert.equal(side,a.side)
      if(!!a.walking!==was){assert.ok(t-last>=.919);last=t}
      if(Math.abs(a.yaw-ref)>Math.PI/2){
        turns=turns.filter(ts=>ts>t-1)
        turns.push(t);ref=a.yaw
        assert.ok(turns.length<=2)
      }
    }
    assert.ok(walked>1)
  }
})
test('Pass 6 • two and four foot support planes match flat and 15 degree grades at any yaw',()=>{
  const model=new Object3D()
  for(const slope of [0,Math.tan(Math.PI/12)])for(let j=0;j<16;j++){
    const dx=slope*Math.cos(j),dz=slope*Math.sin(j)
    alignSlope(model,j*.9,dx,dz)
    for(const x of [-.2,.2])for(const z of [0,-.4,.4]){
      const v=new Vector3(x,0,z).applyQuaternion(model.quaternion)
      assert.ok(Math.abs(v.y-v.x*dx-v.z*dz)<1e-8)
    }
  }
})
test('Pass 6 • source channels descend to submerged basins at both cascade toes',()=>{
  for(const [id,f] of [havenSpring,sunlitSpring].entries()){
    const samples=Array.from({length:f.endZ-f.z+1},()=>3)
    watersheds((x,z,w,d,apply)=>{
      samples.forEach((h,i)=>samples[i]=apply(h,f.x-x,f.z+i-z,i))
    },[{id,originX:0,originZ:0}],new Set())
    assert.ok(samples[0]<f.top&&samples[0]>f.top-1)
    assert.ok(samples.at(-1)<-1)
    samples.forEach((y,i)=>assert.ok(!i||y<=samples[i-1]+.0001))
  }
})

test('Pass 6 - both outlets reach the waterline and Marigold retains its clear lane',()=>{
  for(const [id,f] of [havenSpring,sunlitSpring].entries()){
    const part=sea.parts.find(p=>p.id===id)
    const x=f.x+part.originX,z=f.endZ+part.originZ
    assert.ok(sea.height(x,z)<-1.2)
    // Follow the actual meanders on the final, slope-limited height field.
    // Require a connected submerged path, not just isolated wet samples.
    const queue=[[0,0]],visited=new Set(['0,0'])
    for(const [u,v] of queue){
      for(const [a,b] of [[u+1,v],[u-1,v],[u,v+1],[u,v-1]]){
        if(a<0||a>24||Math.abs(b)>9||visited.has([a,b].join(',')))continue
        if(sea.height(x+a,z+b)>=-.15)continue
        visited.add([a,b].join(','))
        queue.push([a,b])
      }
    }
    assert.ok(queue.some(([u])=>u===24),'disconnected outlet '+id)
  }
  assert.ok(!livingSites.some(p=>Math.hypot(p.x-104,p.z-31)<24&&['anchor_mossy_prop','timber_fence_set','market_bunting_line'].includes(p.id)))
})

test('Pass 6 - rail clearance includes the post caps and the span',()=>{
  const rail={ax:2,az:2,ux:.6,uz:.8,span:5,radius:.09}
  const obstacles=[{r:0,rail}]
  for(const [x,z] of [[2,2],[3.5,4],[5,6],[5.3,6.4],[1.7,1.6]])assert.equal(free(obstacles,x,z,.52),false)
  assert.ok(free(obstacles,2.6,1.6,.52))
})
