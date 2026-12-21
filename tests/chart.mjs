import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { Vector3 } from 'three'
import { createGame } from '../src/game.js'
import { MAP_HALF, REGIONS, TELEPORT_SPOTS } from '../src/island.js'
import {groundHit} from '../src/ui/map3d.js'
import {Ray,PerspectiveCamera} from 'three'

test('Perspective picks round trip across pan, tilt and zoom',()=>{
  const chart={half:2560,height:(x,z)=>4+Math.cos(x*.05)+Math.sin(z*.1)}
  for(const [x,z] of [[0,0],[2033,-326],[-770,-1050]])for(const d of [20,480,5200]){
    const camera=new PerspectiveCamera(56,1.6,.4,10000)
    const aim=new Vector3(x,chart.height(x,z),z)
    camera.position.set(x+d*.35,d,z+d*.51)
    camera.lookAt(aim);camera.updateMatrixWorld()
    const ray=new Ray(camera.position,aim.clone().project(camera).unproject(camera).sub(camera.position).normalize())
    assert.ok(groundHit(ray,chart).distanceTo(aim)<.003)
  }
})
test('WebGL is the only map renderer',()=>{
  for(const f of ['src/ui/map3d.js','src/main.js'])assert.doesNotMatch(readFileSync(f,'utf8'),/getContext\(['"]2d|drawMinimap|mapPoint/)
  assert.equal(existsSync('src/map.js'),false)
})

test('all Blender props contain indexed geometry, UVs, normals and the current embedded atlas', () => {
  const atlas = readFileSync('blender/assets/stylized_atlas.jpg')
  const models = readdirSync('public/models/props').filter((f) => f.endsWith('.glb'))
  assert.ok(models.length >= 24)
  for (const file of models) {
    const data = readFileSync('public/models/props/' + file)
    assert.ok(existsSync('blender/assets/' + file.replace('.glb', '.blend')))
    assert.equal(data.subarray(0, 4).toString(), 'glTF')
    assert.equal(data.readUInt32LE(4), 2)
    assert.equal(data.readUInt32LE(8), data.length)
    const n = data.readUInt32LE(12)
    const gltf = JSON.parse(data.subarray(20, 20 + n))
    assert.ok(gltf.meshes.length > 0)
    const img = gltf.bufferViews[gltf.images[0].bufferView]
    const offset = 28 + n + (img.byteOffset || 0)
    assert.ok(data.subarray(offset, offset + img.byteLength).equals(atlas), file)
    for (const mesh of gltf.meshes)
      for (const p of mesh.primitives) {
        const count = gltf.accessors[p.indices].count
        assert.ok(count > 0 && count % 3 === 0)
        for (const a of ['POSITION', 'NORMAL', 'TEXCOORD_0']) assert.ok(gltf.accessors[p.attributes[a]].count > 0)
      }
  }
})
