import test from 'node:test'
import { DataUtils } from 'three'
import { groundCover } from '../src/world/gardens.js'
import { rootSampler } from '../src/world/stream.js'
import assert from 'node:assert/strict'
import { Scene, Vector3, PerspectiveCamera, NearestFilter } from 'three'
import { createSky } from '../src/sky.js'
import { presets } from '../src/quality.js'
import { lightAtlas } from '../src/optics.js'
import { createLampPool, EMITTER_PROFILES } from '../src/world/lighting.js'
import { clampAtmosphere } from '../src/engine/contract.js'
import { createCombat } from '../src/rpg/combat.js'

test('local shadows snap to the light axes across quality and day/night changes', () => {
  const scene = new Scene()
  const {sun,update} = createSky(scene,null,null,()=>-24,[])
  const focus = new Vector3(412.131,4.861,-190.444)
  for (const tier of Object.values(presets)) {
    scene.userData.contacts.quality=tier
    for (const phase of [.25,.47,.78]) {
      update(0,phase,focus)
      const {camera,mapSize} = sun.shadow
      assert.equal(mapSize.x,tier.shadow)
      assert.equal(camera.right-camera.left,tier.shadowSpan)
      const key=sun.position.clone().sub(sun.target.position).normalize()
      const x=new Vector3(0,1,0).cross(key).normalize()
      const y=key.clone().cross(x)
      for (const axis of [x,y]) {
        const d=sun.target.position.dot(axis)*tier.shadow/tier.shadowSpan
        assert.ok(Math.abs(d-Math.round(d))<1e-7)
      }
    }
  }
  assert.deepEqual(Object.values(presets).map(t=>t.aoSamples),[8,4,0])
})

test('Studio mood bounds, old drafts and packed night lamp defaults remain compatible', () => {
  assert.equal(clampAtmosphere({exposure:1.2}).contactAO,1)
  const mood=clampAtmosphere({sunShafts:6,contactAO:-.7})
  assert.equal(mood.sunShafts,2)
  assert.equal(mood.contactAO,0)
  const atlas=lightAtlas([{kind:'campfire',x:0,y:1,z:0}])
  assert.equal(atlas.minFilter,NearestFilter)
  assert.equal(atlas.magFilter,NearestFilter)
  atlas.dispose()
  const pool=createLampPool(new Scene())
  assert.equal(pool.size,6)
  assert.equal(EMITTER_PROFILES.hero_lantern.intensity,.72)
  pool.update([{x:12,y:1,z:0}],new Vector3(),0,0,new Vector3())
  assert.ok(pool.lights[0].intensity>.65 && pool.lights[0].intensity<.8)
})

test('overlapping casts reuse geometry and lights without displacing a Studio camera', () => {
  const scene=new Scene(), camera=new PerspectiveCamera()
  const combat=createCombat(scene,{hp:80,mp:500},{cast(){}},{},camera,{update(){},clear(){},spawnFloat(){}})
  const motor={position:new Vector3(),heading:0}
  const foe={position:new Vector3(1,0,0),root:new Scene(),hp:500}
  combat.bind({play(){}},motor,{maxHp:100,maxMp:500,electricAtk:10,healPower:15,critRate:0},[foe])
  const objects=scene.children.slice()
  const start=camera.position.set(3,5,6).clone()
  for(let i=0;i<6;i++)combat.cast(i)
  for(let i=0;i<90;i++){
    combat.update(1/60,motor)
    combat.lens(1/60,i/60,scene,true)
    assert.equal(scene.children.length,objects.length)
    for(const obj of objects)if(obj.isInstancedMesh){
      assert.ok(obj.count<=obj.instanceMatrix.count)
      assert.ok(obj.instanceMatrix.array.every(Number.isFinite))
    }
  }
  assert.ok(camera.position.equals(start))
  assert.ok(objects.some(o=>o.isMesh&&o.visible))
  combat.skills.clear()
  assert.ok(objects.every((o,i)=>scene.children[i]===o && (o.isLight?o.intensity===0:!o.visible)))
})

test('Clear exploration defaults survive legacy Studio drafts and reject excessive horizon blur',()=>{
  const settings=clampAtmosphere({depthOfField:.9})
  assert.equal(settings.motionBlur,0)
  assert.equal(settings.horizonBlur,0)
  assert.equal(clampAtmosphere({horizonBlur:2}).horizonBlur,1)
  assert.equal(clampAtmosphere({horizonBlur:-2}).horizonBlur,0)
})

test('Outdoor fog protects the foreground at every phase and sky fill stays legible at noon',()=>{
  const scene=new Scene()
  const {update,uniforms}=createSky(scene,null,null,()=>-24,[])
  for(const phase of [.05,.25,.462,.75]){
    update(0,phase,new Vector3())
    assert.equal(scene.fog.isFog,true)
    assert.equal(scene.fog.near,220)
    assert.equal(scene.fog.far,1300)
    if(phase===.25){
      assert.equal(scene.fog.color.getHex(),0xbfe8ff)
      const hemi=scene.children.find(o=>o.isHemisphereLight)
      assert.ok(hemi.intensity/1.71>=1.35 && hemi.intensity/1.71<=1.55)
    }
  }
  uniforms.fogDensityMult.value=0
  update(0,.25,new Vector3())
  assert.ok(Number.isFinite(scene.fog.far)&&scene.fog.far>6800)
})

test('Fescue roots follow the two rendered triangles across negative grid coordinates',()=>{
  const data=Uint16Array.from([1,2,0,3,8,0,0,0,0],v=>DataUtils.toHalfFloat(v))
  const height=rootSampler(data,3)
  assert.equal(height(-.75,-.75),1.75)
  assert.equal(height(-.5,-.5),2.5)
  assert.equal(height(-.25,-.25),5.25)
})

test('Compaction never drops a visible plant at the parcel boundary between camera updates',()=>{
  const scene=new Scene()
  scene.position.set(12,0,-10)
  scene.userData.contacts={quality:{density:1},rootHeight:(x,z)=>x+z}
  const sites=[]
  for(let x=-200;x<=200;x+=4)for(const z of [-32.1,0,31.9])sites.push([x,0,z,1])
  const update=groundCover(scene,{},sites,false,{})
  const [mesh]=scene.children
  assert.equal(mesh.frustumCulled,false)
  for(let x=-119;x<120;x+=2){
    update({x,z:0})
    const live=new Set()
    for(let j=0;j<mesh.count;j++){
      const [u,h,v]=mesh.instanceMatrix.array.subarray(16*j+12,16*j+15)
      assert.ok(Math.abs(h-(u+v+2))<.001)
      live.add(u+','+Math.round(v))
    }
    assert.equal(mesh.material.userData.center.x,x)
    for(const [u,,v] of sites)if(Math.hypot(u-x,v)<104)assert.ok(live.has(u+','+Math.round(v)))
  }
})

test('Skydome, fog and water share the current linear light across twilight and Studio changes',()=>{
  const scene=new Scene()
  const {update,uniforms,sea,sun}=createSky(scene,null,null,()=>-24,[])
  const water=sea.material.uniforms
  assert.equal(water.airColor.value,scene.fog.color)
  assert.equal(water.environmentLight,uniforms.environmentLight)
  const origin=new Vector3()
  update(0,.25,origin)
  const noon=water.environmentLight.value.clone()
  update(1,.75,origin)
  const night=water.environmentLight.value
  assert.ok(night.b>night.r && night.g<noon.g)
  for(const phase of [.496,.504,.51,.99,0,.01]){
    update(2,phase,origin)
    assert.ok(Number.isFinite(water.keyStrength.value))
    assert.equal(water.keyStrength.value===0,sun.intensity===0)
  }
  uniforms.sunIntensityMult.value=0
  update(3,.25,origin)
  assert.equal(water.keyStrength.value,0)
  assert.ok(water.environmentLight.value.r<noon.r)
})
