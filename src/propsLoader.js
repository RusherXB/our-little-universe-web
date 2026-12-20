import { surface } from './surfaces.js'
import * as THREE from 'three'
import { decorateSeaArch } from './waterscape.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { assetCache } from './engine/assets.js'

const PROP_BASE = './models/props/'
const cache = new Map()
const sharedGlassMaterials = []

// Each self-contained Blender export embeds the same UV atlas (checked by tests/chart.mjs).
// Retain just one texture on the GPU for the full set of props.
let atlas = null
let loader = null
let draco = null

function getLoader() {
  if (!loader) {
    draco = new DRACOLoader()
    draco.setDecoderPath('./draco/')
    loader = new GLTFLoader()
    loader.setDRACOLoader(draco)
  }
  return loader
}

const DOUBLE_SIDE_NAMES = /Awning|Canvas|LilyPadLeaf|LotusPetals|WaterLanternPetals|WellWaterSurface|PavilionRoofShingles/i

function toCozyMaterial(srcMat, meshName, propName) {
  if (!srcMat) return new THREE.MeshLambertMaterial({ color: 0xffffff })
  if(propName.startsWith('../pass3/'))return srcMat.clone()
  const isGlass = /LanternGlass/i.test(srcMat.name || '') || /LanternGlass/i.test(meshName || '')
  if (isGlass) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe69c })
    sharedGlassMaterials.push(mat)
    assetCache.acquire(`prop:glass:${mat.uuid}`, () => mat, (m) => m.dispose())
    return mat
  }
  if (srcMat.map && !atlas) {
    atlas = srcMat.map
    atlas.anisotropy = 4
    assetCache.acquire('prop:atlas', () => atlas, (t) => t.dispose())
  }
  const map = srcMat.map ? atlas : null
  const col = srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff)
  const options = {
    map,
    color: col,
    side: DOUBLE_SIDE_NAMES.test(meshName || '') ? THREE.DoubleSide : THREE.FrontSide
  }
  return /cedar|salvage|pavilion|bench|lantern|house|bakery|barn|barrel|wood|bistro|stone|vault|ruin|storm_arch|well|stall/.test(propName)
    ? surface(options)
    : new THREE.MeshLambertMaterial(options)
}

export function loadPropTemplate(name) {
  if (typeof document === 'undefined') return Promise.resolve(null)
  if (cache.has(name)) return cache.get(name)
  const p = new Promise((resolve) => {
    getLoader().load(
      ['cedar_crossing','salvage_float'].includes(name) ? './models/frontier/'+name+'.glb' : name === 'dungeon_portal' ? './models/dungeon_portal.glb' : `${PROP_BASE}${name}.glb`,
      (gltf) => {
        const root = gltf.scene
        root.updateMatrixWorld(true)
        const parts = []
        let partIndex = 0
        root.traverse((child) => {
          if (!child.isMesh) return
          for(let n=child;n;n=n.parent)if(n.name==='Axe')return
          const idx = partIndex++
          const geo = assetCache.acquire(`prop:${name}:geo:${idx}`, () => {
            const g = child.geometry.clone()
            // Bake node-local transform inside GLB directly into geometry so GLB center sits at (0,0,0) Y-up
            child.updateMatrixWorld(true)
            g.applyMatrix4(child.matrixWorld)
            if (!g.attributes.normal) g.computeVertexNormals()
            return g
          }, (g) => g.dispose())
          const isGlass = /LanternGlass/i.test(child.material?.name || '') || /LanternGlass/i.test(child.name || '')
          const mat = isGlass
            ? toCozyMaterial(child.material, child.name, name)
            : assetCache.acquire(`prop:${name}:mat:${idx}`, () => {
                const m = toCozyMaterial(child.material, child.name, name)
                if (name === 'sea_arch') decorateSeaArch(m)
                return m
              }, (m) => m.dispose())
          parts.push({
            name: child.name,
            geo,
            mat,
            isGlass,
            castShadow: !isGlass && !/WaterSurface|LilyPadLeaf/i.test(child.name || '')
          })
        })
        resolve(parts)
      },
      undefined,
      (err) => {
        console.error(`Failed loading GLB prop ${name}:`, err)
        resolve(null)
      }
    )
  })
  cache.set(name, p)
  return p
}

export async function spawnPropInstances(scene, name, transforms, { castShadow = true, receiveShadow = true, walkable = false, onRegister } = {}) {
  const parts = await loadPropTemplate(name)
  if (!parts || !parts.length || !transforms.length) return []
  const created = []
  const isSingle = transforms.length === 1
  for (const part of parts) {
    if (isSingle) {
      const m = new THREE.Mesh(part.geo, part.mat)
      m.applyMatrix4(transforms[0])
      m.castShadow = castShadow && part.castShadow
      m.receiveShadow = receiveShadow
      if (walkable) m.userData.walkable = true
      m.name = `${name}:${part.name}`
      scene.add(m)
      onRegister?.(m)
      created.push(m)
    } else {
      const im = new THREE.InstancedMesh(part.geo, part.mat, transforms.length)
      im.castShadow = castShadow && part.castShadow
      im.receiveShadow = receiveShadow
      im.frustumCulled = true
      if (walkable) im.userData.walkable = true
      im.name = `${name}:${part.name}`
      for (let i = 0; i < transforms.length; i++) im.setMatrixAt(i, transforms[i])
      im.instanceMatrix.needsUpdate = true
      scene.add(im)
      onRegister?.(im)
      created.push(im)
    }
  }
  scene.userData.envVersion = (scene.userData.envVersion || 0) + 1
  return created
}

export async function spawnPropGroup(name, onRegister) {
  const parts = await loadPropTemplate(name)
  if (!parts || !parts.length) return null
  const group = new THREE.Group()
  for (const part of parts) {
    const m = new THREE.Mesh(part.geo, part.mat)
    m.castShadow = part.castShadow
    m.receiveShadow = true
    m.name = `${name}:${part.name}`
    group.add(m)
  }
  onRegister?.(group)
  return group
}

const GLASS_DAY_COLOR = new THREE.Color(0xd2bfa0)
const GLASS_NIGHT_COLOR = new THREE.Color(0xffcf7a).multiplyScalar(1.48)
let lastGlassDay = NaN
let lastGlassCount = 0

export function updatePropLanternGlass(daylight) {
  if (sharedGlassMaterials.length === lastGlassCount && Math.abs(daylight - lastGlassDay) < 0.002) return
  lastGlassDay = daylight
  lastGlassCount = sharedGlassMaterials.length
  const t = daylight * 0.85
  for (const m of sharedGlassMaterials) {
    m.color.copy(GLASS_NIGHT_COLOR).lerp(GLASS_DAY_COLOR, t)
  }
}
