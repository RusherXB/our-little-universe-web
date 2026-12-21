import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {NearestFilter,ClampToEdgeWrapping} from 'three'
import {adventureChart} from '../src/world/charts.js'
import {havenHeight} from '../src/world/haven.js'
import {layout,place,HALF} from '../src/world/layout.js'
import {salvage} from '../src/world/continent.js'
import {survey} from '../src/world/survey.js'
import {lightAtlas} from '../src/optics.js'
import {ZONES} from '../src/rpg/config.js'
import {migrateEntranceCoords} from '../src/rpg/progression.js'
import {river} from '../src/world/relief.js'
import {navigable,steer} from '../src/world/sailing.js'

const haven={id:0,height:havenHeight,zones:[ZONES[0]],edges:[],sites:{}}
export const sea=layout([haven,...[1,2,3,4,5].map(adventureChart)].map(place))
for(const c of sea.parts)c.walk=c.surface??c.height

test('Mainland road network stays walkable including the gorge and southern pier',()=>{
  assert.equal(HALF,2560)
  assert.equal(sea.portals.length,16)
  for(const line of sea.roads){
    let previous
    for(const {x,z} of line){
      const y=sea.surface(x,z,999)
      assert.ok(y>.1,`dry crossing at ${x},${z}`)
      if(previous!==undefined)assert.ok(Math.abs(y-previous)<1.18,`grade at ${x},${z}`)
      previous=y
    }
  }
})
test('One continuous mainland and four sailing destinations and all road edits stay bounded',()=>{
  const result=survey(sea)
  assert.equal(result.detached.length,4)
  assert.ok(result.detached.every(p=>p[2]>40000))
  assert.ok(result.area.every(n=>n>200000))
  assert.ok(result.dry/3219266>1.8 && result.dry/3219266<2.5)
  assert.ok(result.bounds[2]-result.bounds[0]>2600)
  assert.ok(result.slope<=26&&result.peak<=55)
  assert.ok(result.low>46&&result.low<58)
  assert.ok(result.cutFill>0&&result.cutFill<=1.2)
})
test('Coastal salvage floats in navigable water and the speed cap is 24 m/s',()=>{
  for(const [x,z] of salvage)assert.ok(sea.height(x,z)<-2)
  const b={x:0,z:315,speed:0,heading:Math.PI}
  for(let i=0;i<100;i++)steer(b,.05,1,0,true,()=>true,true)
  assert.ok(b.speed>23.99&&b.speed<=24)
})
test('The river stays deep enough for a boat from the lake to open water',()=>{
  const state={unlockAllOverride:true}
  const rails=[-2,2].map(dz=>({x:256,z:-300+dz,r:0,rail:{ax:244,az:-300+dz,ux:1,uz:0,span:24,radius:.14,overWater:true}}))
  for(let z=-460;z<=480;z++)assert.ok(navigable(sea,state,rails,river(z),z),'river '+z)
})
test('Recenter is hysteretic and preserves packed lamp bytes across a window shift',()=>{
  const tex=lightAtlas([{x:43,y:2,z:0,kind:'lantern'}])
  assert.equal(tex.image.data.length,768*768*4)
  assert.equal(tex.magFilter,NearestFilter)
  assert.equal(tex.minFilter,NearestFilter)
  assert.equal(tex.generateMipmaps,false)
  assert.equal(tex.wrapS,ClampToEdgeWrapping)
  assert.equal(tex.wrapT,ClampToEdgeWrapping)
  const read=()=>{
    const {x,y}=tex.userData.origin
    const k=4*((43-x)*2-2*y*768)
    return tex.image.data.slice(k-12,k+12)
  }
  const first=read()
  assert.ok(first[15]>0)
  assert.equal(tex.recenter(51,3),false)
  assert.equal(tex.recenter(75,3),true)
  assert.equal(tex.recenter(47,3),false)
  assert.deepEqual(read(),first)
  assert.equal(tex.recenter(1500,-1000),true)
  assert.ok(!tex.image.data.some(Boolean))
  tex.dispose()
})
test('New entrances retain coordinates and stale ocean entrances find a dry spawn',()=>{
  for(const p of sea.portals){
    const entrance={...p,y:sea.height(p.x,p.z),yaw:.91}
    assert.deepEqual(migrateEntranceCoords(entrance,sea),entrance)
    const moved=migrateEntranceCoords({...entrance,x:1580,z:490},sea)
    assert.ok(sea.height(moved.x,moved.z)>.3)
  }
})
test('The two frontier models contain authored meshes and materials',()=>{
  for(const name of ['cedar_crossing','salvage_float']){
    const bytes=readFileSync(new URL('../public/models/frontier/'+name+'.glb',import.meta.url))
    assert.equal(bytes.toString('ascii',0,4),'glTF')
    assert.equal(bytes.readUInt32LE(8),bytes.length)
    const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
    assert.ok(gltf.meshes[0].primitives.length>=3)
    assert.ok(gltf.materials.length>=3)
  }
})
