import test from 'node:test'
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
