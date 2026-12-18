import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SLOTS, SKILLS} from '../src/rpg/config.js'

const file=readFileSync('public/models/hero_male.glb')
const end=20+file.readUInt32LE(12)
const model=JSON.parse(file.toString('utf8',20,end))
const byName=new Map(model.nodes.map(n=>[n.name,n]))
const data=id=>{
  const a=model.accessors[id], v=model.bufferViews[a.bufferView]
  assert.equal(a.componentType,5126)
  const size={SCALAR:1,VEC3:3,VEC4:4}[a.type]
  return new Float32Array(file.buffer,file.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),size*a.count)
}

test('Storm Mender has a complete rig, packed dye texture, axe and eight weighted equipment meshes',()=>{
  assert.equal(file.readUInt32LE(8),file.length)
  assert.equal(model.images[0].mimeType,'image/png')
  const joints=model.skins[0].joints.map(i=>model.nodes[i].name)
  for(const bone of ['Root','Hips','Spine','Chest','Neck','Head','BackpackSocket','WeaponSocket_R','OffhandSocket_L',
    'Hair_F','Scarf_1',...['Clavicle','UpperArm','LowerArm','Hand','Thigh','Calf','Foot','Toe','Blink'].flatMap(b=>[b+'_L',b+'_R'])]){
    assert.ok(joints.includes(bone),bone)
  }
  for(const name of ['Body','Axe',...SLOTS.map(s=>'Gear_'+s)]){
    const node=byName.get(name)
    assert.equal(node.skin,0,name)
    for(const {attributes:a} of model.meshes[node.mesh].primitives){
      assert.ok(a.TEXCOORD_0!=null&&a.NORMAL!=null&&a.JOINTS_0!=null&&a.JOINTS_1==null)
      const w=data(a.WEIGHTS_0)
      for(let i=0;i<w.length;i+=4)assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<.0001)
    }
  }
})

test('All world and cast actions use finite keyed motion and normalized bone rotations',()=>{
  const expected=['Idle_Calm','Idle_CombatReady','Walk','Run','Sprint','Jump_Start','Jump_Air','Land_Soft',
    'Glide','Swim_Idle','Swim_Move','Chop_Tree','Interact','Dodge_Dash','Hit_React','Victory_LevelUp',
    ...SKILLS.map(s=>'Cast_'+s.id)]
  assert.deepEqual(model.animations.map(a=>a.name).sort(),expected.sort())
  for(const clip of model.animations){
    const moving=new Set()
    for(const {target,sampler} of clip.channels){
      const {output,input,interpolation}=clip.samplers[sampler]
      const keys=data(input),values=data(output)
      assert.ok(values.every(Number.isFinite))
      if(keys.length<=2)continue
      assert.equal(interpolation,'LINEAR')
      assert.ok(keys.every((time,i)=>!i||time>keys[i-1]))
      moving.add(model.nodes[target.node].name)
      if(target.path==='rotation')for(let i=0;i<values.length;i+=4){
        assert.ok(Math.abs(Math.hypot(values[i],values[i+1],values[i+2],values[i+3])-1)<.0001)
      }
    }
    assert.ok(moving.has('Hips')&&moving.has('Chest'),clip.name)
    if(clip.name==='Idle_Calm')assert.ok(moving.has('Blink_L')&&moving.has('Blink_R'))
  }
})
