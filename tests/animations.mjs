import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SLOTS, SKILLS } from '../src/rpg/config.js'

const base = 'public/models/pass3/'
const hero = 'hero_new/hero_zael_chibi.glb'
const animals = readdirSync(base+'wildlife').filter(n=>n.endsWith('.glb'))
const load = async file => {
  const b=readFileSync(base+file)
  assert.equal(b.readUInt32LE(8),b.length)
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const loops = new Set(['Idle','Move','Idle_Calm','Idle_CombatReady','Run','Walk','Sprint','Glide','Jump_Air','Fall','Swim_Move','Swim_Idle','Boat','Sit'])
for (const file of [hero,...animals.map(n=>'wildlife/'+n)]) {
  test('Play and sample skinned GLB • '+file, async()=>{
    const {scene,animations}=await load(file)
    const mixer=new T.AnimationMixer(scene)
    const bones=new Set()
    scene.traverse(o=>{
      if(!o.isMesh)return
      assert.ok(o.isSkinnedMesh)
      const a=o.geometry.attributes
      assert.equal(a.skinWeight.count,a.position.count)
      assert.equal(a.skinWeight.itemSize,4)
      assert.ok(!a.skinWeight1 && !a.weights_1)
      for(let i=0;i<a.position.count;i++){
        let sum=0
        for(let j=0;j<4;j++){
          const w=a.skinWeight.getComponent(i,j)
          assert.ok(w>=0 && w<=1)
          if(w>0){
            const bone=o.skeleton.bones[a.skinIndex.getComponent(i,j)]
            assert.ok(bone)
            bones.add(bone.name)
          }
          sum+=w
        }
        assert.ok(Math.abs(sum-1)<.0001)
      }
    })
    for(const required of file===hero?
      ['Idle_Calm','Idle_CombatReady','Walk','Run','Sprint','Jump_Start','Jump_Air','Land_Soft','Glide','Swim_Idle',
        'Swim_Move','Chop_Tree','Interact','Dodge_Dash','Hit_React','Victory_LevelUp','Sit','Boat','Fall','Open_Palm','Closed_Fist',
        ...SKILLS.map(s=>'Cast_'+s.id)]:['Idle','Move'])assert.ok(animations.some(a=>a.name===required),required)
    for(const clip of animations){
      assert.ok(clip.duration>0 && clip.validate() && clip.tracks.length>1)
      let moving=0
      for(const tr of clip.tracks){
        const v=tr.values,k=tr.getValueSize()
        assert.ok(v.every(Number.isFinite)&&tr.times.every((t,i,a)=>Number.isFinite(t)&&(!i||t>a[i-1])))
        if(v.some((x,i)=>Math.abs(x-v[i%k])>.001))moving++
        if(tr.name.endsWith('.scale'))assert.ok(v.every(x=>x>0))
        if(loops.has(clip.name))for(let j=0;j<k;j++)assert.ok(Math.abs(v[j]-v[v.length-k+j])<.001,clip.name+' '+tr.name)
        if(tr.name.endsWith('.quaternion')){
          for(let i=0;i<v.length;i+=4){
            assert.ok(Math.abs(Math.hypot(...v.subarray(i,i+4))-1)<.001)
            if(i)assert.ok(v[i]*v[i-4]+v[i+1]*v[i-3]+v[i+2]*v[i-2]+v[i+3]*v[i-1]>=0)
          }
        }
      }
      assert.ok(moving>0,clip.name)
      mixer.stopAllAction()
      mixer.clipAction(clip).play()
      for(let i=0;i<12;i++){
        mixer.setTime(clip.duration*i/12)
        scene.updateMatrixWorld(true)
        scene.traverse(o=>{
          if(o.isBone)assert.ok(o.matrixWorld.elements.every(Number.isFinite)&&o.matrixWorld.determinant()>0)
        })
      }
    }
    if(file!==hero)return
    mixer.stopAllAction()
    const node=n=>scene.getObjectByName(n)
    for(const slot of SLOTS)assert.ok(node('Gear_'+slot))
    const h=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).y
    assert.ok(Math.abs(h-1.838871)<.001)
    for(const side of ['L','R']){
      for(const digit of ['thumb','index','middle','ring','pinky']){
        let joint=node('Hand_'+side)
        for(let j=1;j<=3;j++){
          const n=digit+'_0'+j+'_'+side
          assert.equal(node(n)?.parent?.name,joint.name)
          assert.ok(bones.has(n),n)
          joint=node(n)
        }
      }
      const socket=node(side==='L'?'LanternSocket':'StaffSocket')
      assert.equal(socket.parent.parent.name,'Hand_'+side)
      assert.ok(socket.position.length()<1e-6&&socket.quaternion.w===1)
      assert.ok(socket.parent.position.distanceTo(new T.Vector3(side==='L'?-.018:.018,-.002,.056))<1e-5)
      assert.ok(bones.has(socket.name))
    }
    const idle=animations.find(a=>a.name==='Idle_Calm')
    mixer.clipAction(idle).play()
    for(const t of [0,1,2,3]){
      mixer.setTime(t)
      scene.updateMatrixWorld(true)
      for(const side of ['L','R']){
        const point=n=>node(n+'_'+side).getWorldPosition(new T.Vector3())
        assert.ok(point('UpperArm').y-point('Hand').y>.19,'relaxed arms')
        assert.equal(node('Blink_'+side).scale.y<.1,t===2)
      }
    }
  })
}

import {cadence} from '../src/world/creatures.js'
import {livingSites} from '../src/world/livingSites.js'
import {livingById} from '../src/world/livingCatalog.js'
import {listPrefabs} from '../src/engine/registry.js'

test('Every featured actor has a repeatable independent start phase and bounded playback speed',()=>{
  const actors=livingSites.filter(s=>livingById.get(s.id).worker==='wildlife')
  const clocks=actors.map((s,i)=>cadence(s.x,s.z,i))
  assert.equal(new Set(clocks.map(c=>c.phase)).size,actors.length)
  for(const [i,c] of clocks.entries()){
    assert.ok(c.rate>=.82&&c.rate<=1.18&&c.phase>=0&&c.phase<1)
    assert.deepEqual(c,cadence(actors[i].x,actors[i].z,i))
  }
})
test('Every living model is addressable exactly once in Studio',()=>{
  const entries=listPrefabs()
  assert.equal(livingById.size,104)
  for(const [id,a] of livingById){
    const rows=entries.filter(e=>e.id===id)
    assert.equal(rows.length,1,id)
    assert.equal(rows[0].modelName,'../pass3/'+a.worker+'/'+id)
  }
})
