import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'

const { min, max, sqrt } = Math
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v))
const mix = (a, b, t) => a + (b - a) * t
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

export const TREE_ASSETS = {
  broadleaf: './models/trees/Trees.glb',
  birch: './models/trees/BirchTrees.glb',
  maple: './models/trees/MapleTrees.glb',
  pine: './models/trees/PineTrees.glb',
  bushes: './models/trees/Bushes.glb'
}

// Create shared shader uniforms & materials for bark, leaf cards, flowers, and leaf-cutout shadows.
export function createFoliageMaterials(timeUniform, skyUniforms) {
  const defaultSolar = { value: new THREE.Vector3(0.2, 0.35, 0.9).normalize() }
  const defaultLunar = { value: new THREE.Vector3(-0.2, 0.2, -0.9).normalize() }
  const defaultDay = { value: 1 }
  const defaultDusk = { value: 1 }

  const uniforms = {
    windTime: timeUniform,
    uSolar: skyUniforms?.solar || defaultSolar,
    uLunar: skyUniforms?.lunar || defaultLunar,
    uDay: skyUniforms?.day || defaultDay,
    uDusk: skyUniforms?.dusk || defaultDusk
  }

  function injectBarkSway(mat, cacheTag) {
    mat.customProgramCacheKey = () => cacheTag
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = uniforms.windTime
      shader.vertexShader =
        `
        uniform float windTime;
        attribute float aSway;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec2 barkAnchor = vec2(0.0);
          #ifdef USE_INSTANCING
            barkAnchor = instanceMatrix[3].xz;
          #endif
          float bPhase = dot(barkAnchor, vec2(0.73, 0.51)) - windTime * 1.45;
          float bGust = sin(bPhase) + 0.45 * sin(bPhase * 1.7 + transformed.x * 0.8 + transformed.z * 0.6);
          transformed.x += 0.014 * bGust * aSway;
          transformed.z += 0.008 * bGust * aSway;
        `
        )
    }
    return mat
  }

  function makeBarkMaterial(srcMat, key) {
    const map = srcMat?.map || null
    if (map) map.anisotropy = 4
    const mat = new THREE.MeshLambertMaterial({
      map,
      vertexColors: true,
      side: THREE.FrontSide
    })
    return injectBarkSway(mat, 'quaternius-bark-' + key)
  }

  function makeDepthMaterial(map, macroSway, rippleSway, key) {
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map,
      alphaTest: 0.45,
      side: THREE.DoubleSide
    })
    depthMat.customProgramCacheKey = () => 'quaternius-leaf-depth-' + key
    depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = uniforms.windTime
      shader.vertexShader =
        `
        uniform float windTime;
        attribute float aSway;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec2 fAnchor = vec2(0.0);
          #ifdef USE_INSTANCING
            fAnchor = instanceMatrix[3].xz;
          #endif
          float fPhase = dot(fAnchor, vec2(0.73, 0.51)) - windTime * 1.45;
          float fGust = sin(fPhase) + 0.45 * sin(fPhase * 1.7 + transformed.x * 0.8 + transformed.z * 0.6);
          float fRipple = sin(windTime * 2.9 + dot(transformed.xyz * 8.0 + vec3(fAnchor.x, 0.0, fAnchor.y), vec3(1.5, 1.2, 1.4)));
          transformed.x += (${macroSway.toFixed(4)} * fGust + ${rippleSway.toFixed(4)} * fRipple) * aSway;
          transformed.z += (${(macroSway * 0.56).toFixed(4)} * fGust - ${(rippleSway * 0.72).toFixed(4)} * fRipple) * aSway;
          transformed.y += ${(rippleSway * 0.45).toFixed(4)} * cos(windTime * 2.4 + transformed.x * 6.0 + fAnchor.x) * aSway;
        `
        )
    }
    return depthMat
  }

  function makeLeafMaterial(srcMat, key, macroSway = 0.014, rippleSway = 0.022, rimPower = 1.0) {
    const map = srcMat?.map || null
    if (map) map.anisotropy = 4
    const mat = new THREE.MeshLambertMaterial({
      map,
      alphaTest: 0.45,
      transparent: false,
      side: THREE.DoubleSide,
      vertexColors: true
    })
    mat.userData.depthMaterial = makeDepthMaterial(map, macroSway, rippleSway, key)
    mat.customProgramCacheKey = () => 'quaternius-leaves-' + key
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = uniforms.windTime
      shader.uniforms.uSolar = uniforms.uSolar
      shader.uniforms.uLunar = uniforms.uLunar
      shader.uniforms.uDay = uniforms.uDay
      shader.uniforms.uDusk = uniforms.uDusk

      shader.vertexShader =
        `
        uniform float windTime;
        attribute float aSway;
        attribute float aCanopyGrad;
        varying vec3 vFoliageWorldPos;
        varying float vCanopyGrad;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vCanopyGrad = aCanopyGrad;
          vec2 fAnchor = vec2(0.0);
          #ifdef USE_INSTANCING
            fAnchor = instanceMatrix[3].xz;
          #endif
          float fPhase = dot(fAnchor, vec2(0.73, 0.51)) - windTime * 1.45;
          float fGust = sin(fPhase) + 0.45 * sin(fPhase * 1.7 + transformed.x * 0.8 + transformed.z * 0.6);
          float fRipple = sin(windTime * 2.9 + dot(transformed.xyz * 8.0 + vec3(fAnchor.x, 0.0, fAnchor.y), vec3(1.5, 1.2, 1.4)));
          transformed.x += (${macroSway.toFixed(4)} * fGust + ${rippleSway.toFixed(4)} * fRipple) * aSway;
          transformed.z += (${(macroSway * 0.56).toFixed(4)} * fGust - ${(rippleSway * 0.72).toFixed(4)} * fRipple) * aSway;
          transformed.y += ${(rippleSway * 0.45).toFixed(4)} * cos(windTime * 2.4 + transformed.x * 6.0 + fAnchor.x) * aSway;

          vec4 fWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            fWorld = instanceMatrix * fWorld;
          #endif
          vFoliageWorldPos = (modelMatrix * fWorld).xyz;
        `
        )

      shader.fragmentShader =
        `
        uniform vec3 uSolar;
        uniform vec3 uLunar;
        uniform float uDay;
        uniform float uDusk;
        varying vec3 vFoliageWorldPos;
        varying float vCanopyGrad;
      ` +
        shader.fragmentShader
          .replace(
            '#include <normal_fragment_begin>',
            `
            #include <normal_fragment_begin>
            // Keep bent spherical canopy normals consistent on both sides of leaf cards.
            normal *= faceDirection;
          `
          )
          .replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            vec3 innerShade = vec3(0.66, 0.82, 0.82);
            vec3 outerSunlit = mix(vec3(1.04, 1.04, 0.94), vec3(1.12, 1.02, 0.84), uDusk * uDay);
            diffuseColor.rgb *= mix(innerShade, outerSunlit, smoothstep(0.05, 0.95, vCanopyGrad));
          `
          )
          .replace(
            '#include <opaque_fragment>',
            `
            vec3 viewDirF = normalize(cameraPosition - vFoliageWorldPos);
            vec3 keyDirF = normalize(uSolar.y > -0.025 ? uSolar : uLunar);
            float backlit = pow(max(0.0, dot(-viewDirF, keyDirF)), 2.2);
            float wrapLit = max(0.0, dot(normal, keyDirF) * 0.55 + 0.45);
            vec3 sssTint = mix(vec3(0.24, 0.42, 0.80), mix(vec3(0.68, 0.92, 0.44), vec3(1.0, 0.72, 0.30), uDusk), uDay);
            outgoingLight += diffuseColor.rgb * sssTint * (0.55 * backlit + 0.25 * wrapLit) * (0.16 + 0.28 * uDusk * uDay) * ${rimPower.toFixed(3)} * (0.3 + 0.7 * vCanopyGrad) * (0.45 + 0.55 * uDay);
            #include <opaque_fragment>
          `
          )
    }
    return mat
  }

  return { makeBarkMaterial, makeLeafMaterial }
}

// Normalize a multi-primitive tree node (bark + leaves) into unit height (1.0),
// centering its trunk base at (0, 0) and computing bent radial canopy normals + sway/AO weights.
export function normalizeTreeVariant(node, materialsFactory, speciesKey, makeMat) {
  node.updateMatrix()
  const rotScale = new THREE.Matrix4().compose(new THREE.Vector3(), node.quaternion, node.scale)
  const meshes = []
  node.traverse((child) => {
    if (child.isMesh) meshes.push(child)
  })
  if (!meshes.length) return null

  const rawBox = new THREE.Box3()
  const barkLowBox = new THREE.Box3()
  const tmpPos = new THREE.Vector3()
  const prepared = []

  for (const m of meshes) {
    const geo = m.geometry.clone()
    geo.applyMatrix4(rotScale)
    geo.computeBoundingBox()
    rawBox.union(geo.boundingBox)
    const matName = m.material?.name || ''
    const isBark = /bark/i.test(matName)
    if (isBark && geo.attributes.position) {
      const pos = geo.attributes.position
      const maxBarkY = geo.boundingBox.min.y + (geo.boundingBox.max.y - geo.boundingBox.min.y) * 0.22
      for (let i = 0; i < pos.count; i++) {
        tmpPos.fromBufferAttribute(pos, i)
        if (tmpPos.y <= maxBarkY) barkLowBox.expandByPoint(tmpPos)
      }
    }
    prepared.push({ geo, srcMat: m.material, isBark, isFlowers: /flower/i.test(matName) })
  }

  const size = rawBox.getSize(new THREE.Vector3())
  const invScale = 1 / max(0.01, size.y)
  const centerBase = (barkLowBox.isEmpty() ? rawBox : barkLowBox).getCenter(new THREE.Vector3())
  const shiftX = -centerBase.x
  const shiftZ = -centerBase.z
  const minY = rawBox.min.y

  const result = { bark: [], leaves: [] }

  for (const part of prepared) {
    const { geo, srcMat, isBark, isFlowers } = part
    const pos = geo.attributes.position
    const norm = geo.attributes.normal
    if (!pos) continue

    for (let i = 0; i < pos.count; i++) {
      const x = (pos.getX(i) + shiftX) * invScale
      const y = (pos.getY(i) - minY) * invScale - 0.028 // sink trunk 2.8% into slopes so roots never float
      const z = (pos.getZ(i) + shiftZ) * invScale
      pos.setXYZ(i, x, y, z)
    }
    pos.needsUpdate = true
    geo.computeBoundingBox()

    const count = pos.count
    const colors = new Float32Array(count * 3)
    const sways = new Float32Array(count)
    const grads = new Float32Array(count)

    if (isBark) {
      for (let i = 0; i < count; i++) {
        const y = pos.getY(i)
        const ao = mix(0.68, 1.0, smoothstep(0.0, 0.26, y))
        colors[i * 3] = ao
        colors[i * 3 + 1] = ao
        colors[i * 3 + 2] = ao
        sways[i] = smoothstep(0.16, 0.95, y) * 0.42
        grads[i] = 0
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geo.setAttribute('aSway', new THREE.BufferAttribute(sways, 1))
      geo.setAttribute('aCanopyGrad', new THREE.BufferAttribute(grads, 1))
      geo.computeBoundingSphere()
      result.bark.push({
        geo,
        mat: makeMat(srcMat, speciesKey, 'bark', materialsFactory)
      })
    } else {
      const crownCenter = geo.boundingBox.getCenter(new THREE.Vector3())
      const crownSize = geo.boundingBox.getSize(new THREE.Vector3())
      const crownR = max(0.08, 0.5 * sqrt(crownSize.x * crownSize.x + crownSize.y * crownSize.y + crownSize.z * crownSize.z))
      const nVec = new THREE.Vector3()
      const rad = new THREE.Vector3()

      for (let i = 0; i < count; i++) {
        tmpPos.fromBufferAttribute(pos, i)
        rad.subVectors(tmpPos, crownCenter)
        const dist = rad.length()
        if (dist > 1e-4) rad.divideScalar(dist)
        else rad.set(0, 1, 0)

        if (norm) {
          nVec.fromBufferAttribute(norm, i)
          nVec.lerp(rad, 0.84).normalize()
          norm.setXYZ(i, nVec.x, nVec.y, nVec.z)
        }

        const outer = clamp(dist / crownR)
        const up = smoothstep(geo.boundingBox.min.y, geo.boundingBox.max.y, tmpPos.y)
        const grad = clamp(0.56 * outer + 0.44 * up)
        grads[i] = grad
        sways[i] = smoothstep(0.18, 0.95, tmpPos.y) * (0.35 + 0.65 * outer)

        const ao = mix(0.68, 1.05, grad)
        colors[i * 3] = ao
        colors[i * 3 + 1] = ao
        colors[i * 3 + 2] = ao
      }
      if (norm) norm.needsUpdate = true
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geo.setAttribute('aSway', new THREE.BufferAttribute(sways, 1))
      geo.setAttribute('aCanopyGrad', new THREE.BufferAttribute(grads, 1))
      geo.computeBoundingSphere()
      result.leaves.push({
        geo,
        isFlowers,
        mat: makeMat(srcMat, speciesKey, isFlowers ? 'flowers' : 'leaves', materialsFactory)
      })
    }
  }

  return result
}

// Normalize groundcover bushes (Bush, Bush_Flowers, Plant_1) to ~1.0 unit radius,
// grounded slightly below y=0 so bushes sit snugly into dunes and sloped hills.
export function normalizeBushVariant(node, materialsFactory, makeMat) {
  node.updateMatrix()
  const rotScale = new THREE.Matrix4().compose(new THREE.Vector3(), node.quaternion, node.scale)
  const meshes = []
  node.traverse((child) => {
    if (child.isMesh) meshes.push(child)
  })
  if (!meshes.length) return null

  const rawBox = new THREE.Box3()
  const prepared = []
  for (const m of meshes) {
    const geo = m.geometry.clone()
    geo.applyMatrix4(rotScale)
    geo.computeBoundingBox()
    rawBox.union(geo.boundingBox)
    const matName = m.material?.name || ''
    prepared.push({ geo, srcMat: m.material, isFlowers: /flower/i.test(matName) })
  }

  const size = rawBox.getSize(new THREE.Vector3())
  const radius = max(0.01, max(size.x, size.z) * 0.5)
  const invScale = 0.92 / radius
  const center = rawBox.getCenter(new THREE.Vector3())
  const minY = rawBox.min.y
  const parts = []
  const tmpPos = new THREE.Vector3()
  const rad = new THREE.Vector3()
  const nVec = new THREE.Vector3()

  for (const { geo, srcMat, isFlowers } of prepared) {
    const pos = geo.attributes.position
    const norm = geo.attributes.normal
    if (!pos) continue
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        (pos.getX(i) - center.x) * invScale,
        (pos.getY(i) - minY) * invScale - 0.08,
        (pos.getZ(i) - center.z) * invScale
      )
    }
    pos.needsUpdate = true
    geo.computeBoundingBox()

    const count = pos.count
    const colors = new Float32Array(count * 3)
    const sways = new Float32Array(count)
    const grads = new Float32Array(count)
    const bushCenter = new THREE.Vector3(0, 0.22, 0)
    const bushR = max(0.25, geo.boundingBox.getSize(new THREE.Vector3()).length() * 0.45)

    for (let i = 0; i < count; i++) {
      tmpPos.fromBufferAttribute(pos, i)
      rad.subVectors(tmpPos, bushCenter)
      const dist = rad.length()
      if (dist > 1e-4) rad.divideScalar(dist)
      else rad.set(0, 1, 0)

      if (norm) {
        nVec.fromBufferAttribute(norm, i)
        nVec.lerp(rad, 0.78).normalize()
        norm.setXYZ(i, nVec.x, nVec.y, nVec.z)
      }

      const grad = clamp(0.55 * (dist / bushR) + 0.45 * smoothstep(-0.05, 0.65, tmpPos.y))
      grads[i] = grad
      sways[i] = smoothstep(0.05, 0.6, tmpPos.y) * 0.42
      const ao = mix(0.76, 1.05, grad)
      colors[i * 3] = ao
      colors[i * 3 + 1] = ao
      colors[i * 3 + 2] = ao
    }
    if (norm) norm.needsUpdate = true
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSway', new THREE.BufferAttribute(sways, 1))
    geo.setAttribute('aCanopyGrad', new THREE.BufferAttribute(grads, 1))
    geo.computeBoundingSphere()

    parts.push({
      geo,
      isFlowers,
      mat: makeMat(srcMat, 'bush', isFlowers ? 'flowers' : 'leaves', materialsFactory)
    })
  }
  return parts
}

// Load Draco-optimized Quaternius Stylized Nature GLBs and populate InstancedMesh forests & bushes.
export async function loadQuaterniusFoliage(
  scene,
  treePlacements,
  shrubPlacements,
  materialsFactory,
  onReady
) {
  if (typeof document === 'undefined') return

  const group = new THREE.Group()
  group.name = 'Quaternius Stylized Nature'
  scene.add(group)

  const draco = new DRACOLoader()
  draco.setDecoderPath('./draco/')
  const loader = new GLTFLoader()
  loader.setDRACOLoader(draco)

  const matCache = new Map()
  const resolveMat = (srcMat, speciesKey, kind, factory) => {
    const texUuid = srcMat?.map?.uuid || srcMat?.name || kind
    const key = `${speciesKey}:${kind}:${texUuid}`
    if (matCache.has(key)) return matCache.get(key)
    let mat
    if (kind === 'bark') mat = factory.makeBarkMaterial(srcMat, speciesKey)
    else if (kind === 'flowers') mat = factory.makeLeafMaterial(srcMat, 'flowers', 0.01, 0.016, 0.7)
    else mat = factory.makeLeafMaterial(srcMat, speciesKey, speciesKey === 'bush' ? 0.01 : 0.014, 0.022, 1.0)
    matCache.set(key, mat)
    return mat
  }

  try {
    const [broadleafGltf, birchGltf, mapleGltf, pineGltf, bushesGltf] = await Promise.all([
      loader.loadAsync(TREE_ASSETS.broadleaf),
      loader.loadAsync(TREE_ASSETS.birch),
      loader.loadAsync(TREE_ASSETS.maple),
      loader.loadAsync(TREE_ASSETS.pine),
      loader.loadAsync(TREE_ASSETS.bushes)
    ])

    const extractVariants = (gltf, speciesKey, normalizer) => {
      const root = gltf.scene.children.length === 1 && !gltf.scene.children[0].isMesh
        ? gltf.scene.children[0]
        : gltf.scene
      const out = []
      for (const child of root.children) {
        const v = normalizer(child, materialsFactory, speciesKey, resolveMat)
        if (v) out.push(v)
      }
      return out
    }

    const treeSpecies = {
      broadleaf: extractVariants(broadleafGltf, 'broadleaf', normalizeTreeVariant).filter((_, i) => i === 1 || i === 3),
      birch: extractVariants(birchGltf, 'birch', normalizeTreeVariant).filter((_, i) => i === 1 || i === 3),
      maple: extractVariants(mapleGltf, 'maple', normalizeTreeVariant).filter((_, i) => i === 0 || i === 4),
      pine: extractVariants(pineGltf, 'pine', normalizeTreeVariant).filter((_, i) => i === 0 || i === 3)
    }

    const bushRoot =
      bushesGltf.scene.children.length === 1 && !bushesGltf.scene.children[0].isMesh
        ? bushesGltf.scene.children[0]
        : bushesGltf.scene
    const bushVariants = []
    for (const child of bushRoot.children) {
      const parts = normalizeBushVariant(child, materialsFactory, resolveMat)
      if (parts && parts.length) bushVariants.push(parts)
    }

    const buckets = new Map()
    for (const item of treePlacements) {
      const variants = treeSpecies[item.species] || treeSpecies.broadleaf
      if (!variants.length) continue
      const vIdx = item.variant % variants.length
      const key = `${item.species}:${vIdx}`
      if (!buckets.has(key)) buckets.set(key, { proto: variants[vIdx], list: [] })
      buckets.get(key).list.push(item)
    }

    const dummy = new THREE.Object3D()
    const treeUpdaters = []
    const bushUpdaters = []

    for (const [key, { proto, list }] of buckets) {
      const prepared = list.map((p) => {
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(p.tiltX, p.yaw, p.tiltZ)
        dummy.scale.set(p.h * p.scaleXZ, p.h, p.h * p.scaleXZ)
        dummy.updateMatrix()
        return {
          x: p.x,
          y: p.y,
          z: p.z,
          h: p.h,
          matrix: dummy.matrix.clone(),
          color: p.color
        }
      })

      const makeTier = (castShadow) => {
        const scData = castShadow ? new Float32Array(prepared.length * 4) : null
        const scAttr = castShadow ? new THREE.InstancedBufferAttribute(scData, 4) : null
        const bMeshes = proto.bark.map((b) => {
          const geo = b.geo.clone()
          if (scAttr) geo.setAttribute('scenery', scAttr)
          const mesh = new THREE.InstancedMesh(geo, b.mat, prepared.length)
          mesh.name = 'Corkscrew pines ' + key + (castShadow ? '-near' : '-far')
          mesh.castShadow = castShadow
          mesh.receiveShadow = true
          mesh.frustumCulled = false
          group.add(mesh)
          return mesh
        })
        const lMeshes = proto.leaves.map((l) => {
          const geo = l.geo.clone()
          if (scAttr) geo.setAttribute('scenery', scAttr)
          const mesh = new THREE.InstancedMesh(geo, l.mat, prepared.length)
          mesh.name = 'Pine crowns ' + key + (castShadow ? '-near' : '-far')
          mesh.castShadow = castShadow
          mesh.receiveShadow = true
          mesh.frustumCulled = false
          if (castShadow && l.mat.userData.depthMaterial) mesh.customDepthMaterial = l.mat.userData.depthMaterial
          group.add(mesh)
          return mesh
        })
        return { scAttr, scData, bMeshes, lMeshes }
      }

      const near = makeTier(true)
      const far = makeTier(false)

      const refreshTier = (tier, subset) => {
        const count = subset.length
        for (let i = 0; i < count; i++) {
          const p = subset[i]
          if (tier.scData) {
            tier.scData[i * 4] = p.x
            tier.scData[i * 4 + 1] = p.y
            tier.scData[i * 4 + 2] = p.z
            tier.scData[i * 4 + 3] = p.h
          }
          for (const bm of tier.bMeshes) bm.setMatrixAt(i, p.matrix)
          for (const lm of tier.lMeshes) {
            lm.setMatrixAt(i, p.matrix)
            lm.setColorAt(i, p.color)
          }
        }
        if (tier.scAttr) tier.scAttr.needsUpdate = true
        for (const bm of tier.bMeshes) {
          bm.count = count
          bm.visible = count > 0
          bm.instanceMatrix.needsUpdate = true
        }
        for (const lm of tier.lMeshes) {
          lm.count = count
          lm.visible = count > 0
          lm.instanceMatrix.needsUpdate = true
          if (lm.instanceColor) lm.instanceColor.needsUpdate = true
        }
      }

      treeUpdaters.push((px, pz) => {
        const nearList = []
        const farList = []
        for (const p of prepared) {
          const d2 = (p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz)
          if (d2 <= 105 * 105) nearList.push(p)
          else farList.push(p)
        }
        refreshTier(near, nearList)
        refreshTier(far, farList)
      })
    }

    // Keep groundcover bushes rendered island-wide (up to 420m) so distant hillsides & lagoon shores stay lush.
    if (bushVariants.length) {
      const bushBuckets = bushVariants.map(() => [])
      for (const item of shrubPlacements) {
        bushBuckets[item.variant % bushVariants.length].push(item)
      }
      bushVariants.forEach((parts, idx) => {
        const list = bushBuckets[idx]
        if (!list.length) return
        const prepared = list.map((p) => {
          dummy.position.set(p.x, p.y, p.z)
          dummy.rotation.set(p.tiltX, p.yaw, p.tiltZ)
          dummy.scale.set(p.r, p.r * p.heightRatio, p.r)
          dummy.updateMatrix()
          return { x: p.x, z: p.z, matrix: dummy.matrix.clone(), color: p.color }
        })
        const meshes = parts.map((part) => {
          const mesh = new THREE.InstancedMesh(part.geo, part.mat, prepared.length)
          mesh.name = 'groundcover juniper'
          mesh.castShadow = false
          mesh.receiveShadow = true
          mesh.frustumCulled = false
          group.add(mesh)
          return { mesh, isFlowers: part.isFlowers }
        })
        bushUpdaters.push((px, pz) => {
          for (const { mesh, isFlowers } of meshes) {
            let count = 0
            for (const p of prepared) {
              if ((p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz) <= 420 * 420) {
                mesh.setMatrixAt(count, p.matrix)
                if (!isFlowers) mesh.setColorAt(count, p.color)
                count++
              }
            }
            mesh.count = count
            mesh.visible = count > 0
            mesh.instanceMatrix.needsUpdate = true
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
          }
        })
      })
    }

    let lastCullX = Infinity,
      lastCullZ = Infinity
    const updateCulling = (pos, force = false) => {
      const px = pos?.x ?? 8,
        pz = pos?.z ?? 49
      if (!force && (lastCullX - px) ** 2 + (lastCullZ - pz) ** 2 < 25) return
      lastCullX = px
      lastCullZ = pz
      for (const fn of treeUpdaters) fn(px, pz)
      for (const fn of bushUpdaters) fn(px, pz)
    }
    updateCulling({ x: 8, z: 49 }, true)

    onReady?.(group, updateCulling)
  } finally {
    draco.dispose()
  }
}
