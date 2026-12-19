import * as T from 'three'
import { assetCache } from '../engine/assets.js'
import { origins, ISLAND_HALF, ISLAND_Z_HALF, SEA_CHANNELS, SEA_STACKS } from './layout.js'
import { seeded } from './gardens.js'

const { sin, cos, abs, max, min, hypot, atan2, PI, sqrt } = Math
const TAU = PI * 2
const { clamp, smoothstep } = T.MathUtils

// Module-scope scratch objects to guarantee zero per-frame GC allocations.
const _obj = new T.Object3D()
const _color = new T.Color()
const _mat = new T.Matrix4()

const BIRD_CULL_SQ = 320 * 320
const BUTTERFLY_CULL_SQ = 95 * 95
const BUOY_CULL_SQ = 480 * 480
const LEAP_CULL_SQ = 130 * 130
const SURF_CULL_SQ = 320 * 320

function pushTri(pos, col, a, b, c, color) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
  col.push(color.r, color.g, color.b, color.r, color.g, color.b, color.r, color.g, color.b)
}

// Stylized swept-wing coastal gull silhouette (single non-boxy low-poly bird).
function buildGullGeometry() {
  const pos = [], col = []
  const body = new T.Color(0xfff7ec)
  const wing = new T.Color(0xf2ece4)
  const tip = new T.Color(0x526174)
  const beak = new T.Color(0xf3a353)
  const nose = [0, 0.03, 0.56]
  const neck = [0, 0.05, 0.24]
  const back = [0, 0.03, -0.22]
  const tail = [0, 0.06, -0.52]
  const belly = [0, -0.1, 0.04]
  for (const s of [-1, 1]) {
    const sh = [s * 0.12, 0.04, 0.14]
    const rear = [s * 0.09, 0.03, -0.18]
    const tailCorner = [s * 0.15, 0.06, -0.49]
    const midLead = [s * 0.48, 0.18, 0.06]
    const midTrail = [s * 0.44, 0.14, -0.18]
    const wingTip = [s * 0.98, 0.05, -0.26]
    pushTri(pos, col, nose, sh, neck, beak)
    pushTri(pos, col, nose, belly, sh, body)
    pushTri(pos, col, neck, sh, back, body)
    pushTri(pos, col, sh, belly, rear, body)
    pushTri(pos, col, sh, rear, back, body)
    pushTri(pos, col, back, rear, tail, wing)
    pushTri(pos, col, rear, tailCorner, tail, tip)
    pushTri(pos, col, rear, belly, tail, body)
    pushTri(pos, col, sh, midLead, rear, wing)
    pushTri(pos, col, rear, midLead, midTrail, wing)
    pushTri(pos, col, midLead, wingTip, midTrail, tip)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

// Stylized four-wing butterfly silhouette with cream body accent.
function buildButterflyGeometry() {
  const pos = [], col = []
  const body = new T.Color(0x523947)
  const inner = new T.Color(0xfff9ea)
  const outer = new T.Color(0xffffff)
  const head = [0, 0, 0.09]
  const thor = [0, 0.01, -0.02]
  const abd = [0, -0.01, -0.12]
  for (const s of [-1, 1]) {
    pushTri(pos, col, head, [s * 0.015, 0.01, 0.01], thor, body)
    pushTri(pos, col, thor, [s * 0.015, 0, -0.04], abd, body)
    pushTri(pos, col, head, [s * 0.14, 0.07, 0.13], [s * 0.19, 0.06, 0.0], outer)
    pushTri(pos, col, head, [s * 0.19, 0.06, 0.0], thor, inner)
    pushTri(pos, col, thor, [s * 0.13, 0.05, -0.02], [s * 0.11, 0.04, -0.12], outer)
    pushTri(pos, col, thor, [s * 0.11, 0.04, -0.12], abd, inner)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

// Cozy turned cedar-wood channel buoy body with teal stripe & brass collar.
function buildBuoyBodyGeometry() {
  const profile = [
    new T.Vector2(0.0, -0.55),
    new T.Vector2(0.42, -0.45),
    new T.Vector2(0.58, -0.08),
    new T.Vector2(0.62, 0.14),
    new T.Vector2(0.48, 0.34),
    new T.Vector2(0.24, 0.44),
    new T.Vector2(0.11, 0.56),
    new T.Vector2(0.095, 1.38),
    new T.Vector2(0.24, 1.44),
    new T.Vector2(0.28, 1.52),
    new T.Vector2(0.0, 1.54)
  ]
  const geo = new T.LatheGeometry(profile, 14)
  const p = geo.attributes.position
  const colors = new Float32Array(p.count * 3)
  const cKeel = new T.Color(0x286772)
  const cWood = new T.Color(0xa66f46)
  const cBand = new T.Color(0xe1b45a)
  const cTrim = new T.Color(0x4b3529)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const src = y < 0.06 ? cKeel : y < 0.24 ? cBand : y < 0.52 ? cWood : y < 1.39 ? cTrim : cBand
    colors[i * 3] = src.r
    colors[i * 3 + 1] = src.g
    colors[i * 3 + 2] = src.b
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

// Faceted warm amber lantern cage globe sitting atop each buoy post.
function buildBuoyLanternGeometry() {
  const geo = new T.OctahedronGeometry(0.21, 1)
  geo.scale(0.92, 1.18, 0.92)
  geo.translate(0, 1.72, 0)
  geo.computeBoundingSphere()
  return geo
}

// Stylized silver-coral leaping reef fish with tapered tail fan.
function buildFishGeometry() {
  const pos = [], col = []
  const dorsal = new T.Color(0xff9b7d)
  const silver = new T.Color(0xdcf6ff)
  const fin = new T.Color(0xffd2a6)
  const nose = [0, 0, 0.42]
  const top = [0, 0.14, 0.08]
  const bot = [0, -0.11, 0.08]
  const rear = [0, 0, -0.28]
  const tailT = [0, 0.16, -0.5]
  const tailB = [0, -0.14, -0.5]
  for (const s of [-1, 1]) {
    const side = [s * 0.09, 0.01, 0.08]
    pushTri(pos, col, nose, top, side, dorsal)
    pushTri(pos, col, nose, side, bot, silver)
    pushTri(pos, col, top, rear, side, dorsal)
    pushTri(pos, col, side, rear, bot, silver)
    pushTri(pos, col, rear, tailT, tailB, fin)
  }
  // Tiny dorsal fin crest.
  pushTri(pos, col, [0, 0.13, 0.12], [0, 0.25, -0.05], [0, 0.06, -0.14], fin)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

function buildRingGeometry() {
  const geo = new T.PlaneGeometry(2, 2).rotateX(-PI / 2)
  geo.computeBoundingSphere()
  return geo
}

function markInstanceCount(mesh, count) {
  mesh.count = count
  mesh.visible = count > 0
  if (count > 0) mesh.instanceMatrix.needsUpdate = true
}

function gatherSmokeSources(chart) {
  const sources = []
  const pushUnique = (x, y, z, kind) => {
    for (let i = 0; i < sources.length; i++) {
      const dx = sources[i].x - x
      const dz = sources[i].z - z
      if (dx * dx + dz * dz < 6.25 && sources[i].kind === kind) return
    }
    if (sources.length < 24) sources.push({ x, y, z, kind })
  }
  const heightFn = chart?.height ?? (() => 0)
  const parts = chart?.parts || []
  for (const part of parts) {
    const ox = part.originX ?? origins[part.id]?.[0] ?? 0
    const oz = part.originZ ?? origins[part.id]?.[1] ?? 0
    if (part.townPads) {
      for (const pad of part.townPads) {
        if (pad.build !== 'cottage' && pad.build !== 'coastal_bakery') continue
        const wx = pad.x + ox
        const wz = pad.z + oz
        const groundY = heightFn(wx, wz)
        if (!Number.isFinite(groundY) || groundY < -0.5) continue
        const a = pad.angle || 0
        const s = pad.size || 1
        const offsetX = pad.build === 'cottage' ? 1.15 * s : -1.4 * s
        const offsetZ = pad.build === 'cottage' ? -0.95 * s : -0.6 * s
        const cx = wx + offsetX * cos(a) + offsetZ * sin(a)
        const cz = wz + offsetZ * cos(a) - offsetX * sin(a)
        pushUnique(cx, groundY + (pad.build === 'cottage' ? 5.1 : 5.4) * s, cz, 'smoke')
      }
    } else if (part.id === 0) {
      // Haven cottage default chimney fallback (updated automatically if heightFn places it dry).
      const wx = ox + 6, wz = oz - 9
      const gy = heightFn(wx, wz)
      if (Number.isFinite(gy) && gy > 0.2) pushUnique(wx + 1.1, gy + 5.1, wz - 0.9, 'smoke')
    }
  }
  const hearths = chart?.sites?.CAMPFIRE_SITES || []
  for (const site of hearths) {
    const gy = heightFn(site.x, site.z)
    if (!Number.isFinite(gy) || gy < -0.5) continue
    pushUnique(site.x, gy + 0.65, site.z, 'ember')
  }
  return sources
}

function gatherBuoys(chart) {
  const buoys = []
  const channels = chart?.seaChannels || SEA_CHANNELS
  const stacks = chart?.seaStacks || SEA_STACKS
  const parts = chart?.parts || []
  const heightFn = chart?.height ?? (() => -24)
  const rand = seeded(4041)

  const clearOfIslands = (x, z) => {
    if (parts.length) {
      for (const p of parts) if (p.distance && p.distance(x, z) < 28) return false
    } else {
      for (let i = 0; i < origins.length; i++) {
        const [ox, oz] = origins[i]
        const ex = ISLAND_HALF[i] ?? 226
        const ez = ISLAND_Z_HALF[i] ?? 170
        if (Math.max(0, abs(x - ox) - ex, abs(z - oz) - ez) < 28) return false
      }
    }
    return heightFn(x, z) < -2.5
  }
  const clearOfStacks = (x, z) => {
    for (const s of stacks) {
      const dx = x - s.x, dz = z - s.z
      if (dx * dx + dz * dz < (15 + (s.r || 0) * 0.5) ** 2) return false
    }
    return true
  }
  const clearOfBuoys = (x, z) => {
    for (const b of buoys) {
      const dx = x - b.x, dz = z - b.z
      if (dx * dx + dz * dz < 42 * 42) return false
    }
    return true
  }

  for (const [ia, ib] of channels) {
    if (buoys.length >= 48) break
    const pa = origins[ia], pb = origins[ib]
    if (!pa || !pb) continue
    const dx = pb[0] - pa[0], dz = pb[1] - pa[1]
    const dist = hypot(dx, dz)
    if (dist < 120) continue
    const spacing = 75
    const steps = max(2, Math.floor(dist / spacing))
    const nx = -dz / dist, nz = dx / dist
    for (let k = 1; k < steps; k++) {
      if (buoys.length >= 48) break
      const u = k / steps
      // Slight alternating offset keeps buoys flanking the center lane instead of dead-center.
      const sway = (k % 2 === 0 ? 1 : -1) * (10 + 4 * rand())
      const x = pa[0] + dx * u + nx * sway
      const z = pa[1] + dz * u + nz * sway
      if (!clearOfIslands(x, z) || !clearOfStacks(x, z) || !clearOfBuoys(x, z)) continue
      buoys.push({ x, z, phase: rand() * TAU, tilt: 0.7 + rand() * 0.6, yaw: rand() * TAU })
    }
  }
  return buoys
}

function gatherBirdData(chart) {
  const birds = []
  const stacks = chart?.seaStacks || SEA_STACKS
  const rand = seeded(2027)
  // Per-island flock budgets totaling 40 island birds + 16 sea-stack birds = 56 gulls.
  const islandCounts = [8, 8, 6, 8, 6, 4]
  const islandHeights = [19, 23, 27, 20, 31, 37]
  const islandRadii = [44, 66, 56, 58, 60, 62]
  for (let id = 0; id < origins.length; id++) {
    const [ox, oz] = origins[id]
    const count = islandCounts[id] ?? 6
    const baseY = islandHeights[id] ?? 22
    const baseR = islandRadii[id] ?? 52
    for (let i = 0; i < count; i++) {
      const tint = id === 4 ? 0xe7f4ff : id === 5 ? 0xe5e0f5 : 0xffffff
      birds.push({
        cx: ox + (rand() - 0.5) * 44,
        cz: oz + (rand() - 0.5) * 36,
        y: baseY + rand() * 14,
        rx: baseR * (0.55 + 0.55 * rand()),
        rz: baseR * (0.45 + 0.5 * rand()),
        speed: 0.14 + rand() * 0.11,
        phase: rand() * TAU,
        figure8: i % 2 === 1,
        flapFreq: 2.2 + rand() * 1.4,
        scale: 0.85 + rand() * 0.42,
        tint
      })
    }
  }
  for (const s of stacks) {
    for (let i = 0; i < 2; i++) {
      birds.push({
        cx: s.x,
        cz: s.z,
        y: (s.h || 12) + 8 + i * 4.5,
        rx: (s.r || 10) + 12 + i * 6,
        rz: (s.r || 10) + 10 + i * 4,
        speed: 0.21 + i * 0.05 + rand() * 0.04,
        phase: rand() * TAU,
        figure8: i === 1,
        flapFreq: 2.4 + rand() * 1.2,
        scale: 0.9 + rand() * 0.3,
        tint: 0xfffaf0
      })
    }
  }
  return birds
}

function gatherButterflies(chart) {
  const list = []
  const heightFn = chart?.height ?? (() => -24)
  const rand = seeded(3071)
  const palette = [0xffbcd3, 0xffe48d, 0xbfeaff, 0xffd2a6, 0xd8c3ff, 0xb8f0c8]
  const budgets = [
    [0, 22],
    [1, 22],
    [3, 16]
  ]
  for (const [id, want] of budgets) {
    const part = chart?.parts?.[id]
    const ox = part?.originX ?? origins[id][0]
    const oz = part?.originZ ?? origins[id][1]
    const hx = (part?.half ?? ISLAND_HALF[id]) * 0.65
    const hz = (part?.zHalf ?? ISLAND_Z_HALF[id]) * 0.65
    let placed = 0
    for (let tries = 0; tries < want * 18 && placed < want; tries++) {
      const x = ox + (rand() * 2 - 1) * hx
      const z = oz + (rand() * 2 - 1) * hz
      const y = heightFn(x, z)
      if (!Number.isFinite(y) || y < 0.7 || y > 9) continue
      list.push({
        x, y: y + 0.85 + rand() * 1.25, z,
        rx: 1.6 + rand() * 2.4,
        rz: 1.2 + rand() * 2.1,
        speed: 0.55 + rand() * 0.55,
        phase: rand() * TAU,
        flapFreq: 13 + rand() * 6,
        scale: 0.82 + rand() * 0.45,
        tint: palette[list.length % palette.length]
      })
      placed++
    }
  }
  return list
}

function gatherFireflyPositions(chart) {
  const xyz = []
  const seeds = []
  const heightFn = chart?.height ?? (() => -24)
  const rand = seeded(6019)
  const budgets = [
    [0, 40],
    [1, 40],
    [2, 40]
  ]
  for (const [id, want] of budgets) {
    const part = chart?.parts?.[id]
    const ox = part?.originX ?? origins[id][0]
    const oz = part?.originZ ?? origins[id][1]
    const hx = (part?.half ?? ISLAND_HALF[id]) * 0.72
    const hz = (part?.zHalf ?? ISLAND_Z_HALF[id]) * 0.72
    let placed = 0
    for (let tries = 0; tries < want * 20 && placed < want; tries++) {
      const x = ox + (rand() * 2 - 1) * hx
      const z = oz + (rand() * 2 - 1) * hz
      const y = heightFn(x, z)
      if (!Number.isFinite(y) || y < 0.35 || y > 16) continue
      xyz.push(x, y + 0.65 + rand() * 2.2, z)
      seeds.push(rand(), rand(), rand())
      placed++
    }
  }
  return { xyz, seeds, count: xyz.length / 3 }
}

function gatherLeapSites(chart) {
  const sites = []
  const rand = seeded(7717)
  const stacks = chart?.seaStacks || SEA_STACKS
  const heightFn = chart?.height ?? (() => -24)
  // 8 sites circling sea stacks + 4 shallow cove sites around Haven/Sunlit/Azure.
  for (let i = 0; i < min(8, stacks.length); i++) {
    const s = stacks[i]
    const a = rand() * TAU
    const d = (s.r || 10) + 7 + rand() * 5
    sites.push({
      x: s.x + cos(a) * d,
      z: s.z + sin(a) * d,
      heading: a + PI * 0.5,
      period: 5.5 + rand() * 3.5,
      duration: 0.9,
      phase: rand() * 6,
      arcLen: 3.4 + rand() * 1.4,
      arcH: 1.25 + rand() * 0.75,
      scale: 0.85 + rand() * 0.35
    })
  }
  const coveIds = [0, 1, 3, 5]
  for (const id of coveIds) {
    if (sites.length >= 12) break
    const part = chart?.parts?.[id]
    const ferry = part?.ferries?.[0] ? part.point(part.ferries[0]) : { x: origins[id][0], z: origins[id][1] + 90 }
    let best = null
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU
      for (const r of [14, 24, 34, 48]) {
        const x = ferry.x + cos(a) * r
        const z = ferry.z + sin(a) * r
        const h = heightFn(x, z)
        if (h < -0.6 && h > -6.5) { best = { x, z, a }; break }
      }
      if (best) break
    }
    const sx = best ? best.x : origins[id][0] + (ISLAND_HALF[id] ?? 155) + 22
    const sz = best ? best.z : origins[id][1]
    sites.push({
      x: sx, z: sz,
      heading: (best?.a ?? 0) + PI * 0.5,
      period: 6 + rand() * 3,
      duration: 0.88,
      phase: rand() * 6,
      arcLen: 3.1 + rand() * 1.2,
      arcH: 1.15 + rand() * 0.65,
      scale: 0.8 + rand() * 0.35
    })
  }
  return sites
}

export function createAmbientLife(scene, sky, chart, state) {
  void state
  const group = new T.Group()
  group.name = 'Ambient Living World'
  scene?.add?.(group)

  const ownedGeos = []
  const ownedMats = []
  const acquiredKeys = []
  const meshes = []

  const getSharedGeo = (key, factory) => {
    acquiredKeys.push(key)
    return assetCache.acquire(key, factory)
  }

  // 1. Flocking Coastal Gulls / Birds
  const birdData = gatherBirdData(chart)
  const gullGeo = getSharedGeo('ambient:gullGeo', buildGullGeometry)
  const gullMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  ownedMats.push(gullMat)
  const gullMesh = new T.InstancedMesh(gullGeo, gullMat, max(1, birdData.length))
  gullMesh.name = 'Ambient gulls'
  gullMesh.frustumCulled = false
  gullMesh.castShadow = false
  gullMesh.receiveShadow = false
  gullMesh.raycast = () => {}
  for (let i = 0; i < birdData.length; i++) {
    gullMesh.setColorAt(i, _color.setHex(birdData[i].tint))
  }
  if (gullMesh.instanceColor) gullMesh.instanceColor.needsUpdate = true
  group.add(gullMesh)
  meshes.push(gullMesh)

  // 2. Day Butterflies
  const butterflyData = gatherButterflies(chart)
  const butterflyGeo = getSharedGeo('ambient:butterflyGeo', buildButterflyGeometry)
  const butterflyMat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    opacity: 1
  })
  ownedMats.push(butterflyMat)
  const butterflyMesh = new T.InstancedMesh(butterflyGeo, butterflyMat, max(1, butterflyData.length))
  butterflyMesh.name = 'Ambient butterflies'
  butterflyMesh.frustumCulled = false
  butterflyMesh.raycast = () => {}
  for (let i = 0; i < butterflyData.length; i++) {
    butterflyMesh.setColorAt(i, _color.setHex(butterflyData[i].tint))
  }
  if (butterflyMesh.instanceColor) butterflyMesh.instanceColor.needsUpdate = true
  group.add(butterflyMesh)
  meshes.push(butterflyMesh)

  // 3. Night Fireflies (Additive soft-gold pulsing Points)
  const fireflies = gatherFireflyPositions(chart)
  const fireflyGeo = new T.BufferGeometry()
  fireflyGeo.setAttribute('position', new T.Float32BufferAttribute(fireflies.xyz, 3))
  fireflyGeo.setAttribute('aSeed', new T.Float32BufferAttribute(fireflies.seeds, 3))
  fireflyGeo.computeBoundingSphere()
  if (fireflyGeo.boundingSphere) fireflyGeo.boundingSphere.radius += 12
  ownedGeos.push(fireflyGeo)
  const fireflyUniforms = {
    uTime: { value: 0 },
    uDay: { value: 1 },
    uFocus: { value: new T.Vector3() },
    uHasFocus: { value: 0 }
  }
  const fireflyMat = new T.ShaderMaterial({
    uniforms: fireflyUniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uDay, uHasFocus;
      uniform vec3 uFocus;
      attribute vec3 aSeed;
      varying float vAlpha;
      varying float vWarm;
      void main() {
        float t = uTime * (0.42 + aSeed.z * 0.34) + aSeed.x * 6.283185;
        vec3 p = position + vec3(
          sin(t) * 1.4 + cos(t * 0.53 + aSeed.y * 6.283) * 0.85,
          sin(t * 1.35 + aSeed.z * 6.283) * 0.55,
          cos(t * 0.87 + aSeed.x * 4.1) * 1.35
        );
        float night = 1.0 - smoothstep(0.22, 0.6, uDay);
        float pulse = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (1.8 + aSeed.y * 1.9) + aSeed.x * 19.0), 2.4);
        float distFade = mix(1.0, 1.0 - smoothstep(82.0, 138.0, distance(p.xz, uFocus.xz)), uHasFocus);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((135.0 + 75.0 * aSeed.z) / max(1.0, -mv.z), 1.5, 22.0);
        vAlpha = night * pulse * distFade;
        vWarm = aSeed.y;
      }`,
    fragmentShader: `
      varying float vAlpha;
      varying float vWarm;
      void main() {
        if (vAlpha <= 0.004) discard;
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float halo = pow(max(0.0, 1.0 - r), 2.2) * 0.62;
        float core = 1.0 - smoothstep(0.08, 0.36, r);
        vec3 col = mix(vec3(1.0, 0.82, 0.34), vec3(0.95, 0.98, 0.54), vWarm);
        gl_FragColor = vec4(col, vAlpha * (halo + core));
        #include <colorspace_fragment>
      }`
  })
  ownedMats.push(fireflyMat)
  const fireflyPoints = new T.Points(fireflyGeo, fireflyMat)
  fireflyPoints.name = 'Ambient fireflies'
  fireflyPoints.frustumCulled = false
  fireflyPoints.raycast = () => {}
  group.add(fireflyPoints)

  // 4. Cozy Chimney Smoke & Hearth Embers
  const smokeSources = gatherSmokeSources(chart)
  const smokePos = [], smokeSeed = []
  const emberPos = [], emberSeed = []
  const smokeRand = seeded(5501)
  for (const s of smokeSources) {
    if (s.kind === 'smoke') {
      for (let i = 0; i < 14; i++) {
        smokePos.push(s.x, s.y, s.z)
        smokeSeed.push(smokeRand(), smokeRand(), i / 14)
      }
    } else {
      for (let i = 0; i < 12; i++) {
        emberPos.push(s.x, s.y, s.z)
        emberSeed.push(smokeRand(), smokeRand(), i / 12)
      }
    }
  }
  const smokeUniforms = {
    uTime: { value: 0 },
    uDay: { value: 1 },
    uFocus: { value: new T.Vector3() },
    uHasFocus: { value: 0 }
  }
  const smokeGeo = new T.BufferGeometry()
  smokeGeo.setAttribute('position', new T.Float32BufferAttribute(smokePos, 3))
  smokeGeo.setAttribute('aSeed', new T.Float32BufferAttribute(smokeSeed, 3))
  ownedGeos.push(smokeGeo)
  const smokeMat = new T.ShaderMaterial({
    uniforms: smokeUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uTime, uHasFocus;
      uniform vec3 uFocus;
      attribute vec3 aSeed;
      varying float vAlpha;
      varying float vAge;
      void main() {
        float age = fract(uTime * (0.14 + aSeed.x * 0.06) + aSeed.z);
        vec3 p = position + vec3(
          age * 2.6 + sin(age * 4.5 + aSeed.y * 6.283) * (0.35 + age * 0.8),
          age * 6.2,
          age * 0.9 + cos(age * 3.8 + aSeed.x * 6.283) * (0.28 + age * 0.65)
        );
        float distFade = mix(1.0, 1.0 - smoothstep(105.0, 165.0, distance(p.xz, uFocus.xz)), uHasFocus);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((160.0 + age * 540.0) / max(1.0, -mv.z), 2.0, 92.0);
        vAge = age;
        vAlpha = sin(age * 3.14159265) * 0.28 * distFade * smoothstep(0.5, 2.5, -mv.z);
      }`,
    fragmentShader: `
      uniform float uDay;
      varying float vAlpha;
      varying float vAge;
      void main() {
        if (vAlpha <= 0.004) discard;
        float d = length(gl_PointCoord * 2.0 - 1.0);
        float puff = 1.0 - smoothstep(0.18, 0.98, d);
        vec3 dayCol = mix(vec3(1.0, 0.95, 0.90), vec3(0.89, 0.85, 0.95), vAge * 0.65);
        vec3 nightCol = mix(vec3(0.56, 0.52, 0.72), vec3(0.36, 0.39, 0.58), vAge);
        gl_FragColor = vec4(mix(nightCol, dayCol, uDay), vAlpha * puff);
        #include <colorspace_fragment>
      }`
  })
  ownedMats.push(smokeMat)
  const smokePoints = new T.Points(smokeGeo, smokeMat)
  smokePoints.name = 'Ambient chimney smoke'
  smokePoints.frustumCulled = false
  smokePoints.renderOrder = 2
  smokePoints.raycast = () => {}
  group.add(smokePoints)

  const emberGeo = new T.BufferGeometry()
  emberGeo.setAttribute('position', new T.Float32BufferAttribute(emberPos, 3))
  emberGeo.setAttribute('aSeed', new T.Float32BufferAttribute(emberSeed, 3))
  ownedGeos.push(emberGeo)
  const emberMat = new T.ShaderMaterial({
    uniforms: smokeUniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uHasFocus;
      uniform vec3 uFocus;
      attribute vec3 aSeed;
      varying float vAlpha;
      varying float vAge;
      void main() {
        float age = fract(uTime * (0.28 + aSeed.x * 0.18) + aSeed.z);
        vec3 p = position + vec3(
          sin(age * 6.0 + aSeed.y * 6.283) * (0.24 + age * 0.55) + age * 0.4,
          age * 3.1,
          cos(age * 5.2 + aSeed.x * 6.283) * (0.22 + age * 0.45)
        );
        float distFade = mix(1.0, 1.0 - smoothstep(70.0, 115.0, distance(p.xz, uFocus.xz)), uHasFocus);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((75.0 * (1.0 - age * 0.45)) / max(1.0, -mv.z), 1.5, 14.0);
        vAge = age;
        vAlpha = sin(age * 3.14159265) * 0.9 * distFade;
      }`,
    fragmentShader: `
      varying float vAlpha;
      varying float vAge;
      void main() {
        if (vAlpha <= 0.004) discard;
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float core = 1.0 - smoothstep(0.05, 0.95, r);
        vec3 col = mix(vec3(1.0, 0.86, 0.44), vec3(1.0, 0.44, 0.18), vAge);
        gl_FragColor = vec4(col, vAlpha * core * core);
        #include <colorspace_fragment>
      }`
  })
  ownedMats.push(emberMat)
  const emberPoints = new T.Points(emberGeo, emberMat)
  emberPoints.name = 'Ambient hearth embers'
  emberPoints.frustumCulled = false
  emberPoints.renderOrder = 3
  emberPoints.raycast = () => {}
  group.add(emberPoints)

  // 5. Open-Sea Channel Buoys / Sea Lanterns (visual only — zero blocking collisions)
  const buoyData = gatherBuoys(chart)
  const buoyBodyGeo = getSharedGeo('ambient:buoyBodyGeo', buildBuoyBodyGeometry)
  const buoyLanternGeo = getSharedGeo('ambient:buoyLanternGeo', buildBuoyLanternGeometry)
  const buoyBodyMat = new T.MeshLambertMaterial({ vertexColors: true })
  const buoyLanternMat = new T.MeshBasicMaterial({ color: 0xffd078 })
  ownedMats.push(buoyBodyMat, buoyLanternMat)
  const buoyBodyMesh = new T.InstancedMesh(buoyBodyGeo, buoyBodyMat, max(1, buoyData.length))
  const buoyLanternMesh = new T.InstancedMesh(buoyLanternGeo, buoyLanternMat, max(1, buoyData.length))
  buoyBodyMesh.name = 'Ambient channel buoys'
  buoyLanternMesh.name = 'Ambient channel buoy lanterns'
  buoyBodyMesh.frustumCulled = buoyLanternMesh.frustumCulled = false
  buoyBodyMesh.raycast = buoyLanternMesh.raycast = () => {}
  group.add(buoyBodyMesh, buoyLanternMesh)
  meshes.push(buoyBodyMesh, buoyLanternMesh)

  // 6. Leaping Reef Fish & Expanding Water Ring Hints
  const leapSites = gatherLeapSites(chart)
  const fishGeo = getSharedGeo('ambient:fishGeo', buildFishGeometry)
  const fishMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  ownedMats.push(fishMat)
  const fishMesh = new T.InstancedMesh(fishGeo, fishMat, max(1, leapSites.length))
  fishMesh.name = 'Ambient leaping fish'
  fishMesh.frustumCulled = false
  fishMesh.raycast = () => {}
  group.add(fishMesh)
  meshes.push(fishMesh)

  const ringGeo = getSharedGeo('ambient:ringGeo', buildRingGeometry)
  const leapRingMat = new T.MeshBasicMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: T.DoubleSide
  })
  ownedMats.push(leapRingMat)
  const leapRingMesh = new T.InstancedMesh(ringGeo, leapRingMat, max(1, leapSites.length * 2))
  leapRingMesh.name = 'Ambient leap rings'
  leapRingMesh.frustumCulled = false
  leapRingMesh.raycast = () => {}
  leapRingMesh.renderOrder = 2
  group.add(leapRingMesh)
  meshes.push(leapRingMesh)

  // 7. Surf Foam Ambient Rings around SEA_STACKS
  const stacks = chart?.seaStacks || SEA_STACKS
  const surfRingData = []
  for (let i = 0; i < stacks.length; i++) {
    const s = stacks[i]
    for (let ring = 0; ring < 2; ring++) {
      surfRingData.push({
        x: s.x,
        z: s.z,
        baseR: (s.r || 10) * (1.22 + ring * 0.36),
        phase: i * 1.13 + ring * PI
      })
    }
  }
  const surfUniforms = { uTime: { value: 0 }, uDay: { value: 1 } }
  const surfMat = new T.ShaderMaterial({
    uniforms: surfUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vPhase = float(gl_InstanceID) * 1.37;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uDay;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        float ang = atan(vUv.y, vUv.x);
        float d = length(vUv) + 0.045 * sin(ang * 5.0 + uTime * 0.7 + vPhase) + 0.025 * cos(ang * 9.0 - uTime * 0.5);
        float band = 1.0 - smoothstep(0.03, 0.16, abs(d - 0.78));
        float pulse = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 0.95 + vPhase));
        vec3 col = mix(vec3(0.46, 0.74, 0.88), vec3(0.84, 0.98, 1.0), uDay);
        float alpha = band * pulse * 0.34;
        if (alpha <= 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`
  })
  ownedMats.push(surfMat)
  const surfMesh = new T.InstancedMesh(ringGeo, surfMat, max(1, surfRingData.length))
  surfMesh.name = 'Ambient sea stack surf rings'
  surfMesh.frustumCulled = false
  surfMesh.raycast = () => {}
  surfMesh.renderOrder = 1
  group.add(surfMesh)
  meshes.push(surfMesh)

  let disposed = false

  function update(t = 0, dt = 0, day = 1, focus = null) {
    if (disposed) return
    void dt
    const time = Number.isFinite(t) ? t : 0
    const d = Number.isFinite(day) ? clamp(day, 0, 1) : 1
    const hasFocus = !!focus && Number.isFinite(focus.x) && Number.isFinite(focus.z)
    const fx = hasFocus ? focus.x : 0
    const fz = hasFocus ? focus.z : 0

    // Birds
    let bn = 0
    if (d > 0.05) {
      gullMat.color.setScalar(0.32 + 0.68 * d)
      for (let i = 0; i < birdData.length; i++) {
        const b = birdData[i]
        if (hasFocus) {
          const dx = b.cx - fx, dz = b.cz - fz
          if (dx * dx + dz * dz > BIRD_CULL_SQ) continue
        }
        const a = time * b.speed + b.phase
        const px = b.cx + b.rx * cos(a)
        const pz = b.cz + (b.figure8 ? b.rz * sin(2 * a) * 0.56 : b.rz * sin(a))
        const vx = -b.rx * sin(a) * b.speed
        const vz = (b.figure8 ? b.rz * cos(2 * a) * 1.12 : b.rz * cos(a)) * b.speed
        const py = b.y + sin(a * 1.4 + b.phase) * 1.8
        const bank = 0.22 * sin(a * (b.figure8 ? 2 : 1) + b.phase)
        const wingBeat = 0.65 + 0.35 * sin(time * b.flapFreq + b.phase)
        _obj.position.set(px, py, pz)
        _obj.rotation.set(0.06 * sin(a), atan2(vx, vz), bank, 'YXZ')
        _obj.scale.set(b.scale, b.scale * wingBeat, b.scale)
        _obj.updateMatrix()
        gullMesh.setMatrixAt(bn++, _obj.matrix)
      }
    }
    markInstanceCount(gullMesh, bn)

    // Butterflies (fade smoothly when day < 0.25)
    let bfn = 0
    const bAlpha = smoothstep(d, 0.14, 0.36)
    if (bAlpha > 0.01) {
      butterflyMat.opacity = bAlpha
      for (let i = 0; i < butterflyData.length; i++) {
        const b = butterflyData[i]
        if (hasFocus) {
          const dx = b.x - fx, dz = b.z - fz
          if (dx * dx + dz * dz > BUTTERFLY_CULL_SQ) continue
        }
        const a = time * b.speed + b.phase
        const px = b.x + b.rx * cos(a) + 0.35 * sin(a * 2.7)
        const pz = b.z + b.rz * sin(a * 1.35)
        const py = b.y + 0.38 * sin(a * 2.1 + b.phase)
        const vx = -b.rx * sin(a)
        const vz = b.rz * cos(a * 1.35) * 1.35
        const flap = 0.22 + 0.78 * abs(sin(time * b.flapFreq + b.phase))
        _obj.position.set(px, py, pz)
        _obj.rotation.set(0.12 * sin(a * 2), atan2(vx, vz), 0.14 * cos(a * 1.5), 'YXZ')
        _obj.scale.set(b.scale * flap, b.scale, b.scale)
        _obj.updateMatrix()
        butterflyMesh.setMatrixAt(bfn++, _obj.matrix)
      }
    }
    markInstanceCount(butterflyMesh, bfn)

    // Fireflies
    fireflyUniforms.uTime.value = time
    fireflyUniforms.uDay.value = d
    fireflyUniforms.uHasFocus.value = hasFocus ? 1 : 0
    if (hasFocus) fireflyUniforms.uFocus.value.set(fx, 0, fz)
    fireflyPoints.visible = fireflies.count > 0 && d < 0.62

    // Chimney smoke & hearth embers
    smokeUniforms.uTime.value = time
    smokeUniforms.uDay.value = d
    smokeUniforms.uHasFocus.value = hasFocus ? 1 : 0
    if (hasFocus) smokeUniforms.uFocus.value.set(fx, 0, fz)
    smokePoints.visible = smokePos.length > 0
    emberPoints.visible = emberPos.length > 0

    // Open-sea channel buoys
    const lanternGlow = 1.0 - smoothstep(d, 0.25, 0.68)
    _color.setRGB(
      0.92 + 0.55 * lanternGlow,
      0.72 + 0.35 * lanternGlow,
      0.42 + 0.12 * lanternGlow
    )
    buoyLanternMat.color.copy(_color)
    let byn = 0
    for (let i = 0; i < buoyData.length; i++) {
      const b = buoyData[i]
      if (hasFocus) {
        const dx = b.x - fx, dz = b.z - fz
        if (dx * dx + dz * dz > BUOY_CULL_SQ) continue
      }
      const heave = 0.11 * sin(time * 1.45 + b.phase)
      const roll = 0.08 * sin(time * 1.25 * b.tilt + b.phase)
      const pitch = 0.06 * cos(time * 1.05 * b.tilt + b.phase * 0.7)
      _obj.position.set(b.x, heave, b.z)
      _obj.rotation.set(pitch, b.yaw, roll, 'YXZ')
      _obj.scale.setScalar(1)
      _obj.updateMatrix()
      buoyBodyMesh.setMatrixAt(byn, _obj.matrix)
      buoyLanternMesh.setMatrixAt(byn, _obj.matrix)
      byn++
    }
    markInstanceCount(buoyBodyMesh, byn)
    markInstanceCount(buoyLanternMesh, byn)

    // Leaping reef fish & splash rings
    let fn = 0, rn = 0
    for (let i = 0; i < leapSites.length; i++) {
      const s = leapSites[i]
      if (hasFocus) {
        const dx = s.x - fx, dz = s.z - fz
        if (dx * dx + dz * dz > LEAP_CULL_SQ) continue
      }
      const local = (time + s.phase) % s.period
      const cx = cos(s.heading), sx = sin(s.heading)
      if (local < s.duration) {
        const u = local / s.duration
        const along = (u - 0.5) * s.arcLen
        const py = -0.15 + 4 * s.arcH * u * (1 - u)
        const slope = 4 * s.arcH * (1 - 2 * u) / s.arcLen
        _obj.position.set(s.x + sx * along, py, s.z + cx * along)
        _obj.rotation.set(-atan2(slope, 1), s.heading, 0.12 * sin(u * TAU), 'YXZ')
        _obj.scale.setScalar(s.scale)
        _obj.updateMatrix()
        fishMesh.setMatrixAt(fn++, _obj.matrix)
      }
      // Exit ring (0..1.4s) & plunge ring (duration..duration+1.4s)
      for (let edge = 0; edge < 2; edge++) {
        const age = local - (edge ? s.duration : 0)
        if (age < 0 || age > 1.4) continue
        const p = age / 1.4
        const along = (edge ? 0.5 : -0.5) * s.arcLen
        const radius = (0.45 + p * 2.15) * s.scale
        _obj.position.set(s.x + sx * along, 0.055, s.z + cx * along)
        _obj.rotation.set(0, 0, 0)
        _obj.scale.set(radius, 1, radius * (1 - p * 0.08))
        _obj.updateMatrix()
        _mat.copy(_obj.matrix)
        leapRingMesh.setMatrixAt(rn++, _mat)
      }
    }
    markInstanceCount(fishMesh, fn)
    leapRingMat.opacity = 0.28 + 0.2 * d
    markInstanceCount(leapRingMesh, rn)

    // Surf foam rings around sea stacks
    surfUniforms.uTime.value = time
    surfUniforms.uDay.value = d
    let srn = 0
    for (let i = 0; i < surfRingData.length; i++) {
      const sr = surfRingData[i]
      if (hasFocus) {
        const dx = sr.x - fx, dz = sr.z - fz
        if (dx * dx + dz * dz > SURF_CULL_SQ) continue
      }
      const scale = sr.baseR * (0.96 + 0.08 * sin(time * 0.85 + sr.phase))
      _obj.position.set(sr.x, 0.06, sr.z)
      _obj.rotation.set(0, 0, 0)
      _obj.scale.set(scale, 1, scale)
      _obj.updateMatrix()
      surfMesh.setMatrixAt(srn++, _obj.matrix)
    }
    markInstanceCount(surfMesh, srn)
  }

  function stats() {
    return {
      birds: birdData.length,
      butterflies: butterflyData.length,
      fireflies: fireflies.count,
      smokePlumes: smokeSources.length,
      buoys: buoyData.length,
      leaps: leapSites.length,
      surfRings: surfRingData.length
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    group.removeFromParent()
    for (const m of meshes) m.dispose?.()
    for (const g of ownedGeos) if (!assetCache.isManaged(g)) g.dispose?.()
    for (const mat of ownedMats) if (!assetCache.isManaged(mat)) mat.dispose?.()
    for (const key of acquiredKeys) assetCache.release(key)
  }

  // Prime initial matrices so bounding/inspection before first loop tick sees finite state.
  update(0, 0, 1, null)

  return { update, dispose, stats }
}
