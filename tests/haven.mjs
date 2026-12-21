import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3, Matrix4 } from 'three'
import { createContacts } from '../src/quality.js'
import { createState, serializeSave, loadSave } from '../src/rpg/progression.js'
import { harvest } from '../src/rpg/travel.js'
import { createHaven, havenHeight, HOME_PLOTS, training, gate, BROOK_SPAN, brookZ } from '../src/world/haven.js'
import { clear } from '../src/world/gardens.js'

function haven(state) {
  const scene=new Scene(), obstacles=[]
  scene.userData.contacts=createContacts()
  const world=createHaven(scene,{uniforms:{seconds:{value:1}}},obstacles,state)
  return {scene,obstacles,world}
}

test('Haven plots stay level and clear, with a continuous brook, pond and deep ocean floor',()=>{
  assert.equal(HOME_PLOTS.length,3)
  for(const p of HOME_PLOTS) {
    for(let x=p.x-p.w/2;x<=p.x+p.w/2;x+=.5)
      for(let z=p.z-p.d/2;z<=p.z+p.d/2;z+=.5)
        assert.ok(Math.abs(havenHeight(x,z)-p.y)<1e-6)
  }
  const {world,obstacles,scene}=haven(createState())
  for (const obj of [...world.trees,...obstacles])assert.ok(clear(HOME_PLOTS,obj.x,obj.z,.1))
  const filled=[0,0,0],m=new Matrix4()
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||!/^groundcover (daisies|fescue)$/.test(mesh.name))return
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      for(const [i,p] of HOME_PLOTS.entries()){
        const dx=Math.abs(p.x-m.elements[12]),dz=m.elements[14]-p.z
        if(dx<7&&dz>1&&dz<7)filled[i]++
        assert.ok(dx>2.9||Math.abs(dz+3)>2.9)
      }
    }
  })
  assert.ok(filled.every(n=>n>30))
  assert.ok(havenHeight(training.x,training.z)>1)
  assert.ok(havenHeight(gate.x,gate.z)>1)
  assert.ok(havenHeight(-11,-4)<-1)
  for(let x=BROOK_SPAN.x0;x<=BROOK_SPAN.x1-4;x+=.5) assert.ok(havenHeight(x,brookZ(x))<0,`brook dry at ${x}`)
  for(let t=0;t<6.29;t+=.05)assert.equal(havenHeight(190*Math.cos(t),190*Math.sin(t)),-24)
})

test('one harvest yields one log, collapses the canopy and restores its stump and collider from save',()=>{
  const state=createState()
  const {world,scene}=haven(state)
  assert.deepEqual(new Set(world.trees.map(tree=>tree.species)),new Set(['birch','broadleaf','sakura','pine']))
  const tree=world.trees[0]
  assert.ok(harvest(state,tree))
  assert.equal(harvest(state,tree),false)
  assert.ok(world.chop(tree))
  assert.equal(world.chop(tree),false)
  assert.equal(state.materials.wood_log,1)
  const focus=new Vector3(tree.x,tree.y,tree.z)
  world.update(1,.95,1,focus)
  assert.ok(tree.fallMatrix)
  assert.ok(scene.getObjectByName('woodlog').visible)
  assert.ok(scene.getObjectByName('Harvest leaf spray').count>0)
  world.update(3,2,1,focus)
  assert.equal(tree.fallMatrix,null)
  assert.ok(scene.getObjectByName('stump'))
  assert.equal(scene.getObjectByName('woodlog'),undefined)
  const save=loadSave(serializeSave(state)), restored=haven(save)
  const stump=restored.world.trees.find(x=>x.id===tree.id)
  assert.ok(stump.felled && restored.scene.getObjectByName('stump'))
  assert.deepEqual(stump.collider,tree.collider)
  assert.equal(harvest(save,stump),false)
  assert.equal(save.materials.wood_log,1)
})
