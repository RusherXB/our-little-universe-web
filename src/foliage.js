import { surface } from './surfaces.js'
import {distance as viewDistance} from './distance.js'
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
    const grain = mat.onBeforeCompile
    mat.customProgramCacheKey = () => cacheTag
    mat.onBeforeCompile = (shader) => {
      grain(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb = diffuseColor.rgb*vec3(1.28,1.12,.93)+vec3(.038,.018,.006);`)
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
    const mat = surface({map, vertexColors:true, side:THREE.FrontSide}, 'bark')
    return injectBarkSway(mat, 'quaternius-bark-' + key)
  }

  // The cutout and its silhouette in the shadow map share one deformation.
  function leafWind(macroSway, rippleSway) {
    return `
      #include <begin_vertex>
      vec2 fAnchor = vec2(0.0);
      #ifdef USE_INSTANCING
        fAnchor = instanceMatrix[3].xz;
      #endif
      float phase = dot(fAnchor, vec2(0.73, 0.51)) - windTime * 1.45;
      float gust = sin(phase) + 0.45 * sin(phase * 1.7 + transformed.x * 0.8 + transformed.z * 0.6);
      float ripple = sin(windTime * 2.9 + dot(transformed,vec3(12.,9.6,11.2)) + dot(fAnchor,vec2(1.5,1.4)));
      transformed.xz += (vec2(1.,.56) * ${macroSway.toFixed(4)} * gust +
                         vec2(1.,-.72) * ${rippleSway.toFixed(4)} * ripple) * aSway;
      transformed.y += ${(rippleSway * 0.45).toFixed(4)} * cos(windTime * 2.4 + transformed.x * 6.0 + fAnchor.x) * aSway;
    `
  }

  const leafCutoff = .45
  function makeDepthMaterial(map, macroSway, rippleSway) {
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map,
      alphaTest: leafCutoff,
      side: THREE.DoubleSide
    })
    depthMat.customProgramCacheKey = () => `leaf-depth/${macroSway}/${rippleSway}`
    depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = uniforms.windTime
      shader.vertexShader = 'uniform float windTime; attribute float aSway;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', leafWind(macroSway, rippleSway))
    }
    return depthMat
  }

  function makeLeafMaterial(srcMat, key, macroSway = 0.014, rippleSway = 0.022, rimPower = 1.0) {
    const map = srcMat?.map || null
    if (map) map.anisotropy = 4
    const mat = new THREE.MeshLambertMaterial({
      map,
      alphaTest: leafCutoff,
      transparent: false,
      side: THREE.DoubleSide,
      vertexColors: true
    })
    mat.userData.depthMaterial = makeDepthMaterial(map, macroSway, rippleSway)
    mat.customProgramCacheKey = () => `leaves/${key}/${macroSway}/${rippleSway}/${rimPower}`
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = uniforms.windTime
      shader.uniforms.sunPower = skyUniforms?.sunIntensityMult || defaultDay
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
          ${leafWind(macroSway, rippleSway)}
          vCanopyGrad = aCanopyGrad;

          vec4 fWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            fWorld = instanceMatrix * fWorld;
          #endif
          vFoliageWorldPos = (modelMatrix * fWorld).xyz;
        `
        )

      shader.fragmentShader =
        `
        uniform float sunPower, windTime;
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
            ${key === 'sakura' ? `
              // Source leaves have almost no blue. Repaint the luminance, preserving the fine veins and cutout.
              float pigment = dot(diffuseColor.rgb, vec3(.24,.64,.12));
              diffuseColor.rgb = vec3(.70 + .71 * pigment);
            ` : ''}
            #include <color_fragment>
            vec3 innerShade = vec3(0.91, 0.98, 0.94);
            vec3 outerSunlit = mix(vec3(1.20, 1.10, 0.96), vec3(1.12, 1.02, 0.84), uDusk * uDay);
            // Warm scattered light reaches even the underside of the crown.
            float green=max(0.,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));
            diffuseColor.rgb+=green*mix(vec3(.11,-.06,.18),vec3(.21,-.08,.074),vCanopyGrad);
            diffuseColor.rgb+=uDay*sqrt(max(vec3(0.),diffuseColor.rgb))*vec3(.084,.046,.022);
            diffuseColor.rgb *= mix(innerShade, outerSunlit, smoothstep(0.05, 0.95, vCanopyGrad));
          `
          )
          .replace(
            '#include <opaque_fragment>',
            `
            vec3 viewDirF = normalize(cameraPosition - vFoliageWorldPos);
            vec3 keyDirF = normalize(uSolar.y > -0.025 ? uSolar : uLunar);
            float backlit = pow(max(0.0, dot(-viewDirF, keyDirF)), 2.2);
            vec3 worldNormalF = inverseTransformDirection(normal, viewMatrix);
            float wrapLit = max(0.0, dot(worldNormalF, keyDirF) * 0.55 + 0.45);
            float rim = 1. - abs(dot(viewDirF, worldNormalF));
            backlit += rim * rim * wrapLit * 0.64;
            vec3 sssTint = mix(vec3(0.24, 0.42, 0.80), mix(vec3(0.68, 0.92, 0.44), vec3(1.0, 0.72, 0.30), uDusk), uDay);
            float shimmer = .90+.10*sin(dot(vFoliageWorldPos,vec3(3.,2.,4.))-windTime*2.3);
            float through = pow(max(0.,dot(-viewDirF,keyDirF)),4.)*shimmer;
            outgoingLight += sqrt(max(diffuseColor.rgb,0.))*mix(vec3(.58,.85,.32),vec3(1.,.53,.14),uDusk)
              *through*uDay*sunPower*(.092+.30*vCanopyGrad);
            outgoingLight += sunPower * diffuseColor.rgb * sssTint * (0.75 * backlit + 0.28 * wrapLit) * (0.16 + 0.28 * uDusk * uDay) * ${rimPower.toFixed(3)} * (0.3 + 0.7 * vCanopyGrad) * (0.45 + 0.55 * uDay);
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
      // Warp shared branch and leaf coordinates together so flowers stay attached.
      const broad=speciesKey!=='pine'&&speciesKey!=='palm'
      const t=Math.max(0,y),fan=broad?smoothstep(.23,.67,t):0
      const flare=1+.64*(1-smoothstep(0,.13,t))+.16*fan
      const bend=t*(broad?.087:.032)*Math.sin(5.3*t+.32)
      const lobes=.026*fan*Math.sin(24*x+8*t)*Math.cos(17*z-3*t)
      pos.setXYZ(i,x*flare+bend,y+(lobes-.06*fan*t)*(1-smoothstep(.66,.972,t)),z*flare+.53*bend)
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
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
          // Push the normals towards the outer canopy, with a gentler
          // vertical slope on pines and a little sky fill under boughs.
          rad.y = rad.y * (speciesKey === 'pine' ? 0.42 : 0.83) + 0.17
          nVec.lerp(rad.normalize(), 0.83).normalize()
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
      const ao = mix(0.82, 1.09, grad)
      const pigment = geo.attributes.color
      colors[i * 3] = ao * (pigment?.getX(i) ?? 1)
      colors[i * 3 + 1] = ao * (pigment?.getY(i) ?? 1)
      colors[i * 3 + 2] = ao * (pigment?.getZ(i) ?? 1)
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

// A hand-shaped compound sprig, including a spine and veins. Keep leaf
// color in vertex data so one alpha texture serves all four shrubs.
function sprigTexture() {
  const w = 96, h = 192
  const pixels = new Uint8Array(w * h * 4)
  for (let j = 0; j < h; j++) {
    const y = j / h
    for (let i = 0; i < w; i++) {
      const x = (i / w - 0.5) * 2 - 0.035 * sin(y * 7)
      const side = x < 0 ? -1 : 1
      let shade = Math.abs(x) < .022 * (1 - y) && y < .92 ? .58 : 0
      // Leaflets alternate along the stem. Their margins curve up
      // towards the tapering tip of the sprig.
      for (let k = 0; k < 5; k++) {
        const q = Math.abs(x) / (.48 + .43 * sin(.45 + k * .86))
        const v = y - (.067 + k * .158 + side * .021) - .18 * q + .019 * sin(q * 3.14)
        if (q < 1 && Math.abs(v) < (.086 + .01 * (k % 2)) * sin(q * Math.PI) ** .72)
          shade = .69 + q * .22 + (v > 0 ? .06 : -.07) + (Math.abs(v) < .006 ? .17 : 0)
      }
      if (y > .78 && Math.abs(x) < .21 * sin((y - .78) * 14.28)) shade = .95
      const p = (j * w + i) * 4
      pixels[p] = pixels[p + 1] = pixels[p + 2] = Math.min(255, 255 * (shade || .81))
      pixels[p + 3] = shade ? 255 : 0
    }
  }
  const tex = new THREE.DataTexture(pixels, w, h)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

const { sin, cos, PI } = Math
const TAU = PI * 2
export function createShrubVariants(factory) {
  const leaves = new THREE.MeshBasicMaterial({ name: 'Sprigs', map: sprigTexture() })
  const flowers = new THREE.MeshBasicMaterial({ name: 'Flowers' })
  const leafMat = factory.makeLeafMaterial(leaves, 'sprigs', .045, .026, 1.5)
  const flowerMat = factory.makeLeafMaterial(flowers, 'petals', .045, .022, .92)
  const variants = []
  for (let v = 0; v < 4; v++) {
    const group = new THREE.Group()
    const high = [1.18, .93, 1.02, .83][v]
    const palette = [0xc6a4f2, 0xffebbf, 0xff7967, 0xffc640]
    const tip = new THREE.Color(palette[v])
    const root = new THREE.Color(0x244937)
    const sage = new THREE.Color([0x92ac64, 0x819e61, 0xa3ae60, 0x8caf72][v])
    const stem = new THREE.Color(0x567643)
    const heart = new THREE.Color(0xf5a533)
    const white = new THREE.Color(0xfff6d8)
    const tips = []
    const positions = [], colors = [], uvs = [], indices = []
    function vertex(x, y, z, color, u = 0, t = 0) {
      positions.push(x, y, z)
      colors.push(color.r, color.g, color.b)
      uvs.push(u, t)
      return positions.length / 3 - 1
    }
    function part(material) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
      geo.setIndex(indices)
      geo.computeVertexNormals()
      group.add(new THREE.Mesh(geo, material))
      positions.length = colors.length = uvs.length = indices.length = 0
    }
    const count = 54 + 4 * v
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + v
      const extent = sqrt((i + .5) / count)
      const radius = extent * (.91 + .1 * sin(a * 3.3))
      const h = high * (1.06 - .65 * extent ** 2) * (.92 + .14 * sin(i * 4.1))
      const spin = a + .54 * cos(i * 1.7)
      const width = .215 + .07 * sin(i * 8.3)
      for (let k = 0; k <= 4; k++) {
        const t = k / 4
        const r = radius * (.14 + .86 * t * t)
        const y = h * (t + .28 * sin(t * PI) * extent)
        const col = root.clone().lerp(sage, t * (.8 + .18 * cos(i)))
        for (const sign of [-1, 1]) {
          const s = width * sign
          const idx = vertex(cos(a) * r + sin(spin) * s, y + s * t * sin(i * 3),
            sin(a) * r - cos(spin) * s, col, (sign + 1) / 2, t)
          if (k && sign === 1) indices.push(idx - 3, idx - 2, idx, idx - 3, idx, idx - 1)
        }
      }
      if (i % 4 === 1) tips.push([a, radius, h])
    }
    part(leaves)
    // Tilt the cups out from the bush. Each petal has its own folded
    // rim and tapers down to the amber center of the flower.
    for (const [a, r, h] of tips) {
      const s = .068 + .023 * sin(a * 2.4)
      const cx = cos(a) * r * .86, cy = h + .008, cz = sin(a) * r * .86
      const tilt = min(1.15, r + .21)
      const at = (x, y, z, c) => {
        const u = cos(tilt) * x + sin(tilt) * y
        return vertex(cx + (u * cos(a) - z * sin(a)) * s,
          cy + (cos(tilt) * y - sin(tilt) * x) * s, cz + (u * sin(a) + z * cos(a)) * s, c)
      }
      const base = at(0, 0, 0, stem)
      const center = at(0, .36, 0, heart)
      const petals = 5 + v
      for (let j = 0; j < petals; j++) {
        const angle = j * TAU / petals + a
        const px = cos(angle), pz = sin(angle)
        const p = (u, y, w, c) => at(px * u - pz * w, y, pz * u + px * w, c)
        const gold = p(.25, .22, 0, heart)
        const inner = p(.33, .13, 0, tip)
        const tint = tip.clone().lerp(white, .18 + .13 * sin(j))
        const left = p(.69, .42, -.39, tip)
        const right = p(.69, .43, .39, tip)
        const t1 = p(.99, .57, -.22, tint)
        const t2 = p(1.02, .54, .22, tint)
        indices.push(base, left, inner, base, inner, right, inner, left, t1, inner, t1, t2, inner, t2, right,
          center, gold, inner, center, inner, left, center, right, inner)
      }
    }
    part(flowers)
    variants.push(normalizeBushVariant(group, factory, (source) => source === leaves ? leafMat : flowerMat))
  }
  return variants
}

// Derive each far crown from occupied cells of its actual GLB canopy.
// Clusters of three crossed, scalloped leaf cards retain a top silhouette
// on the aerial map as well as volume seen from either side of a valley.
function distantLeaves() {
  const n = 64
  const pixels = new Uint8Array(n * n * 4).fill(255)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n - .5, y = j / n - .5, a = Math.atan2(y, x)
    const edge = .422 + .044 * sin(a * 11) + .035 * cos(a * 17) + .04 * sin(8 * i + j)
    pixels[4 * (j * n + i) + 3] = Math.hypot(x,y) < edge ? 255 : 0
  }
  const tex = new THREE.DataTexture(pixels, n, n)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .45, vertexColors: true, side: THREE.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      if (uv.x < 0.) vColor.rgb = color;
    `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `).replace('#include <alphatest_fragment>', `
      if(vMapUv.x<0.)diffuseColor.a=1.;
      #include <alphatest_fragment>
    `)
  }
  return mat
}

function distantTree(proto, species, outer=false) {
  const geo = new THREE.BufferGeometry()
  const { position } = proto.leaves[0].geo.attributes
  const box = proto.leaves[0].geo.boundingBox
  const center = box.getCenter(new THREE.Vector3())
  const step = (species === 'pine' ? .114 : .165) * (outer ? 2.65 : 1)
  const cells = new Map()
  const point = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    const key = Math.floor(point.x / step) * 1024 + Math.floor(point.y / step) * 32 + Math.floor(point.z / step)
    if (!cells.has(key)) cells.set(key, new THREE.Vector4(0, 0, 0, 0))
    const c = cells.get(key)
    c.x += point.x
    c.y += point.y
    c.z += point.z
    c.w++
  }
  const positions = [], normals = [], colors = [], uvs = [], indices = []
  function vertex(p, n, col, shade, u, v) {
    positions.push(p.x, p.y, p.z)
    normals.push(n.x, n.y, n.z)
    colors.push(col.r * shade, col.g * shade, col.b * shade)
    uvs.push(u, v)
  }
  const bark = new THREE.Color(species === 'birch' ? 0x938779 : 0x946040)
  for (let j = 0; j < 5; j++) {
    const a = j * TAU / 5
    const n = new THREE.Vector3(sin(a), 0, cos(a))
    vertex(n.clone().multiplyScalar(.034).setY(-.028), n, bark, .76, -.5, .5)
    vertex(new THREE.Vector3(center.x * .6, center.y + .08, center.z * .6), n, bark, 1, -.5, .5)
    indices.push(j * 2, ((j + 1) % 5) * 2, j * 2 + 1)
  }
  const tint = new THREE.Color({ broadleaf: 0x99ba81, maple: 0xd55d41, pine: 0xa9af50, birch: 0xe9c736, sakura: 0xfff9fd }[species])
  let phase = 0
  for (const cell of cells.values()) {
    const p = new THREE.Vector3(cell.x, cell.y, cell.z).divideScalar(cell.w)
    const n = p.clone().sub(center).normalize()
    n.y = .65 * n.y + .29
    n.normalize()
    const size = step * (outer ? .68 : .66 + min(1, cell.w * .035) * .31)
    phase += 2.4
    for (let j = 0; j < 3; j++) {
      const a = phase + j * PI * .5
      const offset = positions.length / 3
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const h = j === 2 ? .13 * v : v
        const d = j === 2 ? v : .31 * v
        const q = new THREE.Vector3(cos(a)*u + sin(a)*d, h, sin(a)*u - cos(a)*d).multiplyScalar(size).add(p)
        vertex(q, n, tint, (.77 + .15*n.y + .08*h), (u+1)/2, (v+1)/2)
      }
      indices.push(offset, offset + 1, offset + 2, offset + 2, offset + 1, offset + 3)
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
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
    const [broadleafGltf, birchGltf, mapleGltf, pineGltf] = await Promise.all([
      loader.loadAsync(TREE_ASSETS.broadleaf),
      loader.loadAsync(TREE_ASSETS.birch),
      loader.loadAsync(TREE_ASSETS.maple),
      loader.loadAsync(TREE_ASSETS.pine)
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

    treeSpecies.sakura = treeSpecies.broadleaf.map((tree) => ({
      bark: tree.bark,
      leaves: tree.leaves.map(part => ({ ...part, mat: resolveMat(part.mat, 'sakura', 'leaves', materialsFactory) }))
    }))
    const bushVariants = createShrubVariants(materialsFactory)
    const farMaterial = distantLeaves()

    const buckets = new Map()
    for (const item of treePlacements) {
      if(item.species==='palm')continue
      const species = item.sakura ? 'sakura' : item.species
      const variants = treeSpecies[species] || treeSpecies.broadleaf
      if (!variants.length) continue
      const vIdx = item.variant % variants.length
      const key = `${species}:${vIdx}`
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
          source: p,
          matrix: dummy.matrix.clone(),
          color: p.color
        }
      })

      const scenery = new THREE.InstancedBufferAttribute(new Float32Array(prepared.length * 4), 4)
      const near = []
      for (const part of [...proto.bark, ...proto.leaves]) {
        const geo = part.geo.clone()
        geo.setAttribute('scenery', scenery)
        const mesh = new THREE.InstancedMesh(geo, part.mat, prepared.length)
        const leaf = proto.leaves.includes(part)
        mesh.name = (leaf ? 'Canopy ' : 'Bark ') + key
        mesh.castShadow = mesh.receiveShadow = true
        if (leaf) mesh.customDepthMaterial = part.mat.userData.depthMaterial
        group.add(mesh)
        near.push({ mesh, leaf })
      }
      const far = new THREE.InstancedMesh(distantTree(proto, key.split(':')[0]), farMaterial, prepared.length)
      const outer = new THREE.InstancedMesh(distantTree(proto,key.split(':')[0],true), farMaterial, prepared.length)
      outer.name = 'Horizon foliage ' + key
      outer.frustumCulled = false
      far.name = 'Distant grove ' + key
      group.add(far,outer)
      // A single forest may span kilometres. Three can only reject its
      // entire instanced batch, so compact distant crowns in world space.
      // The padded sphere covers wind, camera hysteresis and slope tilt.
      const distant = [], sphere = new THREE.Sphere()
      let view = null
      function compact() {
        let count = 0, horizonCount = 0
        for (const p of distant) {
          if (view) {
            sphere.center.set(p.x, p.y + .5 * p.h, p.z).applyMatrix4(far.matrixWorld)
            const d = sphere.center.distanceTo(view.eye)
            sphere.radius = p.h + 12 + .06 * d
            if (!view.frustum.intersectsSphere(sphere)) continue
            if(d>245*viewDistance.detail){
              outer.setMatrixAt(horizonCount,p.source.fallMatrix ?? p.matrix)
              outer.setColorAt(horizonCount++,p.color)
              continue
            }
          }
          far.setMatrixAt(count, p.source.fallMatrix ?? p.matrix)
          far.setColorAt(count++, p.color)
        }
        outer.count = horizonCount
        outer.visible = horizonCount>0
        if(horizonCount){
          for(const attr of [outer.instanceMatrix,outer.instanceColor]){
            attr.clearUpdateRanges()
            attr.addUpdateRange(0,horizonCount*attr.itemSize)
            attr.needsUpdate=true
          }
        }
        far.count = count
        far.visible = count > 0
        if (count) {
          for (const attr of [far.instanceMatrix, far.instanceColor]) {
            attr.clearUpdateRanges()
            attr.addUpdateRange(0, count * attr.itemSize)
            attr.needsUpdate = true
          }
        }
      }
      far.frustumCulled = false
      far.userData.updateView = cameraView => {
        view = cameraView
        far.updateWorldMatrix(true, false)
        compact()
      }
      treeUpdaters.push((px, pz) => {
        let close = 0
        distant.length = 0
        for (const p of prepared) {
          // Stable placement identity survives near/far buffer compaction.
          const source = p.source
          if (source.felled && !source.fallMatrix) continue
          const transform = source.fallMatrix ?? p.matrix
          const d2 = (p.x - px) ** 2 + (p.z - pz) ** 2
          // Small hysteresis band keeps the LOD from toggling on the boundary.
          p.close = d2 < ((p.close ? 51 : 44)*viewDistance.detail) ** 2
          if (p.close) {
            scenery.setXYZW(close, p.x, p.y, p.z, p.h)
            for (const { mesh, leaf } of near) {
              mesh.setMatrixAt(close, transform)
              if (leaf) mesh.setColorAt(close, p.color)
            }
            close++
          } else {
            distant.push(p)
          }
        }
        scenery.needsUpdate = true
        for (const { mesh } of near) commit(mesh, close)
        compact()
      })
    }

    function commit(mesh, count) {
      mesh.count = count
      mesh.visible = count !== 0
      if (!count) return
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius += .6
    }

    bushVariants.forEach((parts, idx) => {
      const prepared = shrubPlacements.filter(p => p.variant === idx).map((p) => {
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(p.tiltX, p.yaw, p.tiltZ)
        dummy.scale.set(p.r, p.r * p.heightRatio, p.r)
        dummy.updateMatrix()
        return { ...p, matrix: dummy.matrix.clone() }
      })
      for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geo, part.mat, prepared.length)
        mesh.name = 'groundcover juniper'
        mesh.receiveShadow = true
        mesh.castShadow = !part.isFlowers
        mesh.customDepthMaterial = part.mat.userData.depthMaterial
        group.add(mesh)
        const range = part.isFlowers ? 48 : 70
        bushUpdaters.push((px, pz) => {
          let count = 0
          for (const p of prepared) {
            if ((p.x - px) ** 2 + (p.z - pz) ** 2 > range ** 2) continue
            mesh.setMatrixAt(count, p.matrix)
            if (!part.isFlowers) mesh.setColorAt(count, p.color)
            count++
          }
          commit(mesh, count)
        })
      }
    })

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
