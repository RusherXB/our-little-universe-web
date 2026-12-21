import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {equipHands} from '../src/engine/heroLoader.js'
import { SKILLS } from '../src/rpg/config.js'

const base = 'public/models/pass3/'
const hero = '../hero/sarah/sarah.glb'
const animals = readdirSync(base+'wildlife').filter(n=>n.endsWith('.glb'))
const load = async file => {
  const b=readFileSync(base+file)
  assert.equal(b.readUInt32LE(8),b.length)
  // Node has no browser image decoder. Check embedded PNGs directly and
  // leave texture decoding and cutout validation to the Chromium suite.
  const loader=new GLTFLoader()
  const end=20+b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,end))
  if(file===hero||file.includes('pass5')||g.animations.length>2){
    assert.equal(g.images.length,file===hero?13:3)
    if(file!==hero)assert.ok(Number.isInteger(g.meshes[0].primitives[0].attributes.TEXCOORD_0))
    for(const im of g.images){
      const pos=end+8+g.bufferViews[im.bufferView].byteOffset
      assert.equal(b.toString('ascii',pos+1,pos+4),'PNG')
      assert.ok(b.readUInt32BE(pos+16)<=2048&&b.readUInt32BE(pos+20)<=2048)
    }
    if(file===hero)assert.equal(g.materials[4].alphaMode,'MASK')
    loader.register(()=>({name:'NodeTexture',loadTexture:()=>Promise.resolve(new T.Texture())}))
  }
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const loops = new Set(['Idle','Move','Idle_Calm','Idle_CombatReady','Run','Walk','Sprint','Glide','Jump_Air','Fall','Swim_Move','Swim_Idle','Boat','Sit','Bench'])
for (const file of [hero,...animals.map(n=>'wildlife/'+n),...['villager','sheep','goat'].map(n=>'../pass5/'+n+'.glb')]) {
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
        'Swim_Move','Chop_Tree','Interact','Dodge_Dash','Hit_React','Victory_LevelUp','Sit','Bench','Boat','Fall','Open_Palm','Closed_Fist',
        ...SKILLS.map(s=>'Cast_'+s.id)]:['Idle','Move'])assert.ok(animations.some(a=>a.name===required),required)
    for(const clip of animations){
      assert.ok(clip.duration>0 && clip.validate() && clip.tracks.length>1)
      let moving=0
      for(const tr of clip.tracks){
        const v=tr.values,k=tr.getValueSize()
        assert.ok(v.every(Number.isFinite)&&tr.times.every((t,i,a)=>Number.isFinite(t)&&(!i||t>a[i-1])))
        if(v.some((x,i)=>Math.abs(x-v[i%k])>.001))moving++
        if(tr.name.endsWith('.scale'))assert.ok(v.every(x=>x>0))
        if(file!==hero||loops.has(clip.name))for(let j=0;j<k;j++)assert.ok(Math.abs(v[j]-v[v.length-k+j])<.001,clip.name+' '+tr.name)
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
      const bounds=new T.Box3(),vertex=new T.Vector3(),last=new Map()
      for(let i=0;i<=16;i++){
        mixer.setTime(clip.duration*i/16)
        scene.updateMatrixWorld(true)
        scene.traverse(o=>{
          if(file!==hero&&o.isSkinnedMesh){
            bounds.makeEmpty()
            o.skeleton.update()
            if(!last.has(o))last.set(o,new Float32Array(o.geometry.attributes.position.count*3))
            const prev=last.get(o)
            for(let j=0;j<o.geometry.attributes.position.count;j++){
              o.getVertexPosition(j,vertex).applyMatrix4(o.matrixWorld)
              bounds.expandByPoint(vertex)
              const k=j*3
              if(i)assert.ok((vertex.x-prev[k])**2+(vertex.y-prev[k+1])**2+(vertex.z-prev[k+2])**2<1.44,clip.name+' vertex jump')
              vertex.toArray(prev,k)
            }
            assert.ok(!bounds.isEmpty()&&bounds.max.length()<4&&bounds.min.length()<4)
            if(/sheep|goat|villager|deer|fox|hare/.test(file)){
              assert.ok(bounds.min.y>-.19&&bounds.min.y<.32,clip.name+' ground '+bounds.min.y)
              if(clip.name==='Walk')assert.ok(Math.abs(bounds.min.y)<.013,clip.name+' stance '+bounds.min.y)
            }
          }
          if(o.isBone)assert.ok(o.matrixWorld.elements.every(Number.isFinite)&&o.matrixWorld.determinant()>0)
        })
      }
    }
    if(file!==hero)return
    mixer.stopAllAction()
    const node=n=>scene.getObjectByName(n)
    for(const n of ['Blink_L','Blink_R','Hair','Skirt'])assert.ok(bones.has(n))
    assert.equal(bones.size,50)
    assert.equal(animations.length,28)
    const h=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).y
    assert.ok(Math.abs(h-1.69)<.001)
    assert.ok(Math.abs(new T.Box3().setFromObject(scene,true).min.y)<.001)
    equipHands(scene)
    assert.equal(node('Gear_weapon').parent.name,'StaffSocket')
    assert.equal(node('Gear_secondary').parent.name,'LanternSocket')
    assert.ok(node('Lantern'))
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
      assert.equal(socket.parent.name,'Hand_'+side)
      assert.ok(socket.position.length()>.08&&socket.position.length()<.115)
      for(const digit of ['middle','index','ring']){
        const tip=node(digit+'_03_'+side)
        assert.ok(tip.getWorldPosition(new T.Vector3()).distanceTo(socket.getWorldPosition(new T.Vector3()))<.12)
      }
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
    assert.ok(c.rate>=.88&&c.rate<=1.12&&c.phase>=0&&c.phase<1)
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

import {heroFactory} from '../src/rpg/hero.js'
import {createState} from '../src/rpg/progression.js'
import {DEFAULT_ATMOSPHERE,clampAtmosphere} from '../src/engine/contract.js'
import {EMITTER_PROFILES} from '../src/world/lighting.js'

test('Sarah moves through travel states with bounded hair and skirt response and removable light',async()=>{
  const make=heroFactory(await load(hero)),h=make(),state=createState()
  assert.equal(state.name,'Sarah')
  h.apply(state)
  const hair=h.model.getObjectByName('Hair'),cloth=h.model.getObjectByName('Skirt')
  const motion=new Set()
  for(let i=0;i<300;i++){
    const speed=i<120?5:0
    h.update(i/60,1/60,speed,true,0,false,false,false,i>=180&&i<240,i>=240?'picnic_tea_blanket':null)
    assert.ok(Math.abs(hair.rotation.z)<.2&&Math.abs(cloth.rotation.z)<.1)
    motion.add(hair.rotation.z.toFixed(4))
    assert.equal(Boolean(h.lantern()),i<240)
    if(i===100)assert.ok(h.actions.get('Run').isRunning())
    if(i===205)assert.ok(h.actions.get('Boat').isRunning())
    if(i===270)assert.ok(h.actions.get('Sit').isRunning()&&cloth.rotation.x < -1)
  }
  assert.ok(motion.size>60)
  assert.equal(EMITTER_PROFILES.hero_lantern.intensity,.72)
  state.equipment.secondary=null
  h.apply(state);h.reset();assert.equal(h.lantern(),null)
})

test('Camera defaults keep velocity blur off and validate lens controls',()=>{
  assert.equal(DEFAULT_ATMOSPHERE.motionBlur,0)
  const lens=clampAtmosphere({aperture:1.6,focusMode:5,depthOfField:-.1})
  assert.deepEqual([lens.aperture,lens.focusMode,lens.depthOfField],[1,2,0])
})
