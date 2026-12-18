import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('the five spirits retain packed art, active joints and all six combat actions',()=>{
  const names=['sprite','imp','wisp','golem','guardian']
  for(const type of names){
    assert.ok(fs.statSync('blender/assets/'+type+'.blend').size>10000)
    const buffer=fs.readFileSync('public/models/'+type+'.glb')
    assert.equal(buffer.toString('ascii',0,4),'glTF')
    assert.equal(buffer.readUInt32LE(8),buffer.length)
    const end=20+buffer.readUInt32LE(12)
    const g=JSON.parse(buffer.toString('utf8',20,end))
    assert.ok(g.images.length&&g.images.every(img=>img.bufferView!==undefined))
    assert.deepEqual(g.materials.map(m=>m.name).sort(),['Heartstone','Parchment','Petals'])
    assert.deepEqual(g.animations.map(c=>c.name).sort(),['Attack','Chase','Defeat','Hurt','Idle','Telegraph'])
    assert.ok(g.skins[0].joints.length>=5)
    for(const mesh of g.meshes)for(const {attributes} of mesh.primitives){
      for(const name of ['TEXCOORD_0','NORMAL','JOINTS_0','WEIGHTS_0'])
        assert.equal(g.accessors[attributes[name]].count,g.accessors[attributes.POSITION].count)
    }
    for(const clip of g.animations){
      let motion=false
      for(const {input,output} of clip.samplers){
        const track=g.accessors[output]
        const view=g.bufferViews[track.bufferView]
        assert.equal(g.accessors[input].count,track.count)
        assert.ok(g.accessors[input].max[0]>.25)
        const n=track.type==='VEC4'?4:3
        const data=new Float32Array(buffer.buffer,buffer.byteOffset+end+8+(view.byteOffset||0)+(track.byteOffset||0),n*track.count)
        for(let i=0;i<data.length;i++){
          assert.ok(Number.isFinite(data[i]))
          if(Math.abs(data[i]-data[i%n])>.001)motion=true
        }
      }
      assert.ok(motion,type+' '+clip.name+' should have animated keys')
    }
  }
})
