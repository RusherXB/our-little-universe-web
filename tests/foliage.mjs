import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as THREE from 'three'
import {
  TREE_ASSETS,
  createFoliageMaterials,
  normalizeBushVariant,
  normalizeTreeVariant
} from '../src/foliage.js'

test('Quaternius Draco GLBs and Draco decoder files exist in public/', () => {
  for (const rel of Object.values(TREE_ASSETS)) {
    const clean = rel.replace(/^\.\//, 'public/')
    assert.ok(existsSync(clean), `Missing asset: ${clean}`)
  }
  assert.ok(existsSync('public/draco/draco_decoder.wasm'))
  assert.ok(existsSync('public/draco/draco_wasm_wrapper.js'))
})

test('createFoliageMaterials configures alphaTest 0.45 DoubleSide leaf cards and customDepthMaterial shadows', () => {
  const factory = createFoliageMaterials({ value: 0 })
  const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  const leafMat = factory.makeLeafMaterial({ map: dummyTex, name: 'NormalTree_Leaves' }, 'broadleaf')
  assert.equal(leafMat.alphaTest, 0.45)
  assert.equal(leafMat.transparent, false)
  assert.equal(leafMat.side, THREE.DoubleSide)
  assert.ok(leafMat.userData.depthMaterial instanceof THREE.MeshDepthMaterial)
  assert.equal(leafMat.userData.depthMaterial.alphaTest, 0.45)
  assert.equal(leafMat.userData.depthMaterial.side, THREE.DoubleSide)

  const barkMat = factory.makeBarkMaterial({ map: dummyTex, name: 'NormalTree_Bark' }, 'broadleaf')
  assert.equal(barkMat.side, THREE.FrontSide)
})

test('normalizeTreeVariant strips pack translation, centers trunk, grounds roots, and bends canopy normals', () => {
  const group = new THREE.Group()
  // Simulate Quaternius GLTF node transform (large pack X offset, scale 100, -90 deg X rotation)
  group.position.set(200, 0, 0)
  group.scale.set(100, 100, 100)
  group.rotation.set(-Math.PI / 2, 0, 0)

  const barkGeo = new THREE.CylinderGeometry(0.004, 0.006, 0.04, 8)
  barkGeo.translate(0, 0.02, 0)
  barkGeo.rotateX(Math.PI / 2) // in Z-up space before node rotation
  const barkMesh = new THREE.Mesh(barkGeo, new THREE.MeshStandardMaterial({ name: 'NormalTree_Bark' }))

  const leafGeo = new THREE.PlaneGeometry(0.02, 0.02)
  leafGeo.rotateX(Math.PI / 2)
  leafGeo.translate(0, 0.005, 0.05) // top of canopy in Z-up
  const leafMesh = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ name: 'NormalTree_Leaves' }))

  group.add(barkMesh, leafMesh)
  const factory = createFoliageMaterials({ value: 0 })
  const variant = normalizeTreeVariant(group, factory, 'broadleaf', (src, sp, kind, f) =>
    kind === 'bark' ? f.makeBarkMaterial(src, sp) : f.makeLeafMaterial(src, sp)
  )

  assert.equal(variant.bark.length, 1)
  assert.equal(variant.leaves.length, 1)

  const bBox = variant.bark[0].geo.boundingBox
  const lBox = variant.leaves[0].geo.boundingBox
  const totalMinY = Math.min(bBox.min.y, lBox.min.y)
  const totalMaxY = Math.max(bBox.max.y, lBox.max.y)

  // Normalized to 1.0 total height and grounded -0.028 below y=0
  assert.ok(Math.abs(totalMinY - -0.028) < 1e-3, `unexpected minY ${totalMinY}`)
  assert.ok(Math.abs(totalMaxY - totalMinY - 1.0) < 1e-3, `unexpected height ${totalMaxY - totalMinY}`)

  // Trunk centered at X=0, Z=0 (pack offset 200 stripped)
  const barkCenter = bBox.getCenter(new THREE.Vector3())
  assert.ok(Math.abs(barkCenter.x) < 0.05 && Math.abs(barkCenter.z) < 0.05)

  // Custom shader attributes present
  assert.ok(variant.leaves[0].geo.hasAttribute('aSway'))
  assert.ok(variant.leaves[0].geo.hasAttribute('aCanopyGrad'))
  assert.ok(variant.bark[0].geo.hasAttribute('aSway'))
})

test('normalizeBushVariant grounds bush below y=0 with sway/gradient attributes', () => {
  const node = new THREE.Mesh(
    new THREE.PlaneGeometry(0.01, 0.01),
    new THREE.MeshStandardMaterial({ name: 'Bush_Leaves' })
  )
  node.position.set(129, 0, 0)
  node.scale.set(100, 100, 100)
  const factory = createFoliageMaterials({ value: 0 })
  const parts = normalizeBushVariant(node, factory, (src, sp, kind, f) => f.makeLeafMaterial(src, sp))
  assert.equal(parts.length, 1)
  assert.ok(Math.abs(parts[0].geo.boundingBox.min.y - -0.08) < 1e-3)
  assert.ok(parts[0].geo.hasAttribute('aSway'))
  assert.ok(parts[0].geo.hasAttribute('aCanopyGrad'))
})
