import * as THREE from 'three'

const { sin, cos, sqrt, exp, pow, floor, min, max, abs, PI } = Math
const TAU = 2 * PI
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v))
const mix = (a, b, t) => a + (b - a) * t
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

function makeRng(initialSeed) {
  let s = initialSeed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Smooth 3D harmonic billow noise for organic, painterly leaf clouds (zero sharp edges).
function fbm3(x, y, z, seed) {
  const sx = x * 2.15 + seed * 1.37
  const sy = y * 2.15 - seed * 0.91
  const sz = z * 2.15 + seed * 2.03
  const o1 = sin(sx + cos(sy * 0.92)) * cos(sz + sin(sx * 0.77))
  const o2 = sin(sy * 1.83 - sx * 1.41 + sz * 1.19)
  const o3 = cos(sz * 2.61 + sx * 2.11 - sy * 1.67)
  return 0.56 * o1 + 0.3 * o2 + 0.14 * o3
}

// Build a seam-free, welded indexed subdivided icosphere so vertex normals
// average cleanly across every adjacent triangle with zero UV-seam creases.
const icoCache = new Map()
function getWeldedIcosphere(detail = 3) {
  if (icoCache.has(detail)) return icoCache.get(detail)
  const t = (1 + sqrt(5)) / 2
  const verts = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1]
  ].map(([x, y, z]) => {
    const l = sqrt(x * x + y * y + z * z)
    return [x / l, y / l, z / l]
  })

  let faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1]
  ]

  for (let d = 0; d < detail; d++) {
    const cache = new Map()
    const next = []
    const mid = (a, b) => {
      const lo = a < b ? a : b
      const hi = a < b ? b : a
      const key = lo * 65536 + hi
      const hit = cache.get(key)
      if (hit !== undefined) return hit
      const va = verts[a],
        vb = verts[b]
      const mx = va[0] + vb[0],
        my = va[1] + vb[1],
        mz = va[2] + vb[2]
      const l = sqrt(mx * mx + my * my + mz * mz)
      const idx = verts.length
      verts.push([mx / l, my / l, mz / l])
      cache.set(key, idx)
      return idx
    }
    for (const [a, b, c] of faces) {
      const ab = mid(a, b),
        bc = mid(b, c),
        ca = mid(c, a)
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca])
    }
    faces = next
  }

  const flatIndices = []
  for (const [a, b, c] of faces) flatIndices.push(a, b, c)
  const data = { verts, indices: flatIndices }
  icoCache.set(detail, data)
  return data
}

class SmoothMeshBuilder {
  positions = []
  colors = []
  sways = []
  grads = []
  indices = []

  addSubGeometry(sub) {
    const offset = this.positions.length / 3
    for (let i = 0; i < sub.positions.length; i++) this.positions.push(sub.positions[i])
    for (let i = 0; i < sub.colors.length; i++) this.colors.push(sub.colors[i])
    for (let i = 0; i < sub.sways.length; i++) this.sways.push(sub.sways[i])
    for (let i = 0; i < sub.grads.length; i++) this.grads.push(sub.grads[i])
    for (let i = 0; i < sub.indices.length; i++) this.indices.push(offset + sub.indices[i])
  }

  toGeometry() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sways, 1))
    geo.setAttribute('aCanopyGrad', new THREE.Float32BufferAttribute(this.grads, 1))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
}

// Sculpt a single smooth organic leaf-cloud lobe with welded indexed normals,
// soft 3D wind-swept billows, and canopy AO/tip gradients.
function sculptLeafLobe({
  cx,
  cy,
  cz,
  rx,
  ry,
  rz,
  detail = 3,
  seedOffset = 0,
  color,
  crownCenter,
  crownRadius = 0.35,
  flattenBottom = 0.62,
  flameTaper = 0,
  swayScale = 1,
  billowAmp = 0.14
}) {
  const { verts, indices } = getWeldedIcosphere(detail)
  const positions = []
  const colors = []
  const sways = []
  const grads = []
  const tmp = new THREE.Color()

  for (let i = 0; i < verts.length; i++) {
    let [nx, ny, nz] = verts[i]
    const n = fbm3(nx, ny, nz, seedOffset)
    const rad = 1 + billowAmp * n

    let lx = nx * rx * rad
    let ly = ny * ry * rad
    let lz = nz * rz * rad

    if (flameTaper > 0) {
      // Smooth Mediterranean cypress flame silhouette: fuller lower waist, gently tapered spire tip.
      const u = clamp((ny + 1) * 0.5)
      const profile = mix(1.0, pow(sin(clamp(u * 0.92 + 0.08) * PI), 0.58) * (1 - 0.34 * u), flameTaper)
      lx *= profile
      lz *= profile
      ly += 0.09 * ry * pow(u, 2.2)
    } else if (ny < 0 && flattenBottom < 1) {
      // Coastal stone pines have softly flattened undersides and billowing upper domes.
      ly *= mix(1, flattenBottom, clamp(-ny))
    }

    const px = cx + lx
    const py = cy + ly
    const pz = cz + lz
    positions.push(px, py, pz)

    // Smooth canopy AO: interior & underside get cool-emerald depth; outer sunlit tips brighten cleanly.
    const lobeUp = smoothstep(-0.85, 0.85, ny)
    const dx = px - crownCenter[0]
    const dy = (py - crownCenter[1]) * 0.85
    const dz = pz - crownCenter[2]
    const outer = clamp(sqrt(dx * dx + dy * dy + dz * dz) / max(0.08, crownRadius))
    const grad = clamp(0.45 * lobeUp + 0.42 * outer + 0.13 * clamp(0.5 + 0.5 * n))
    grads.push(grad)

    const ao = mix(0.56, 1.18, grad)
    tmp.copy(color)
    tmp.r *= mix(0.74, 1.08, grad) * ao
    tmp.g *= mix(0.86, 1.05, grad) * ao
    tmp.b *= mix(0.95, 0.92, grad) * ao
    colors.push(tmp.r, tmp.g, tmp.b)

    // Sway rises smoothly with tree height and outward radial tip exposure.
    const sway = clamp((0.28 + 0.72 * outer) * smoothstep(0.12, 0.95, py)) * swayScale
    sways.push(sway)
  }

  return { positions, colors, sways, grads, indices }
}

// Build a smooth spline-curved, organically tapered trunk or limb using
// twist-free parallel transport frames and flared buttress roots at ground entry.
function buildSplineBranch({
  points,
  rStart,
  rEnd,
  radialSegs = 16,
  tubularSegs = 20,
  barkColor,
  seedOffset = 0,
  flareRoot = false,
  swayBase = 0,
  swayTip = 0.55
}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.5
  )
  const positions = []
  const colors = []
  const sways = []
  const grads = []
  const indices = []

  const tangents = []
  const normals = []
  const binormals = []
  const upGuess = new THREE.Vector3(0, 0, 1)

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs
    const tan = curve.getTangent(t).normalize()
    tangents.push(tan)
    if (i === 0) {
      const ref = abs(tan.dot(upGuess)) > 0.92 ? new THREE.Vector3(1, 0, 0) : upGuess
      const n0 = new THREE.Vector3().crossVectors(ref, tan).normalize()
      normals.push(n0)
      binormals.push(new THREE.Vector3().crossVectors(tan, n0).normalize())
    } else {
      const prevTan = tangents[i - 1]
      const prevN = normals[i - 1].clone()
      const axis = new THREE.Vector3().crossVectors(prevTan, tan)
      const len = axis.length()
      if (len > 1e-5) {
        axis.divideScalar(len)
        const angle = Math.acos(clamp(prevTan.dot(tan), -1, 1))
        prevN.applyAxisAngle(axis, angle)
      }
      prevN.normalize()
      normals.push(prevN)
      binormals.push(new THREE.Vector3().crossVectors(tan, prevN).normalize())
    }
  }

  const pos = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const tmp = new THREE.Color()

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs
    curve.getPoint(t, pos)
    const nVec = normals[i]
    const bVec = binormals[i]
    const baseR = mix(rStart, rEnd, pow(t, 0.85))
    const flare = flareRoot ? 1 + 0.65 * exp(-t * 8.5) : 1
    const ringSway = mix(swayBase, swayTip, smoothstep(0.15, 1, pos.y))

    for (let j = 0; j < radialSegs; j++) {
      const theta = (TAU * j) / radialSegs
      const rootRib = flareRoot ? 1 + 0.17 * cos(4 * theta + seedOffset) * exp(-t * 7.5) : 1
      const barkRipple = 1 + 0.045 * sin(5 * theta + t * 8 + seedOffset)
      const r = baseR * flare * rootRib * barkRipple
      const ca = cos(theta),
        sa = sin(theta)

      dir.set(
        nVec.x * ca + bVec.x * sa,
        nVec.y * ca + bVec.y * sa,
        nVec.z * ca + bVec.z * sa
      )
      positions.push(pos.x + dir.x * r, pos.y + dir.y * r, pos.z + dir.z * r)

      // Subtle vertical bark furrow grain + grounded root AO darkening.
      const grain = 0.88 + 0.12 * sin(6 * theta + sin(t * 9 + seedOffset))
      const heightShade = flareRoot ? mix(0.56, 1.04, smoothstep(0, 0.34, t)) : mix(0.76, 1.02, t)
      const shade = grain * heightShade
      tmp.copy(barkColor)
      colors.push(tmp.r * shade, tmp.g * shade, tmp.b * shade)
      sways.push(ringSway)
      grads.push(0)
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const a0 = i * radialSegs
    const b0 = (i + 1) * radialSegs
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs
      indices.push(a0 + j, b0 + j, a0 + jn, a0 + jn, b0 + j, b0 + jn)
    }
  }

  // Smooth rounded cap at limb tip so even unhidden tips never show open holes.
  const tipCenterIdx = positions.length / 3
  curve.getPoint(1, pos)
  const tipTan = tangents[tubularSegs]
  positions.push(
    pos.x + tipTan.x * rEnd * 0.5,
    pos.y + tipTan.y * rEnd * 0.5,
    pos.z + tipTan.z * rEnd * 0.5
  )
  colors.push(barkColor.r * 0.9, barkColor.g * 0.9, barkColor.b * 0.9)
  sways.push(swayTip)
  grads.push(0)
  const lastRing = tubularSegs * radialSegs
  for (let j = 0; j < radialSegs; j++) {
    const jn = (j + 1) % radialSegs
    indices.push(lastRing + j, tipCenterIdx, lastRing + jn)
  }

  return { positions, colors, sways, grads, indices }
}

// Normalized-height (1 unit tall) coastal stone pine prototype with curved flared
// trunk, 4-5 smooth forked limbs reaching inside each crown, and lush overlapping lobes.
function buildPinePrototype(variantSeed, hero = false) {
  const rng = makeRng(variantSeed)
  const wood = new SmoothMeshBuilder()
  const canopy = new SmoothMeshBuilder()

  const bark = new THREE.Color(0x694133)
  const foliageBase = new THREE.Color(0xffffff) // tinted per-instance via instanceColor

  const leanX = hero ? 0.19 : mix(-0.1, 0.12, rng())
  const leanZ = hero ? -0.05 : mix(-0.08, 0.08, rng())
  const sBend = hero ? -0.07 : mix(-0.05, 0.05, rng())

  const trunkPts = hero
    ? [
        [0, -0.26, 0],
        [0, 0.02, 0],
        [sBend * 0.5, 0.2, 0.015],
        [leanX * 0.36, 0.39, leanZ * 0.35],
        [leanX * 0.78, 0.55, leanZ * 0.75],
        [leanX * 0.96, 0.7, leanZ * 0.95]
      ]
    : [
        [0, -0.25, 0],
        [0, 0.02, 0],
        [sBend, 0.22, leanZ * 0.2],
        [leanX * 0.45, 0.43, leanZ * 0.5],
        [leanX * 0.92, 0.65, leanZ * 0.9]
      ]

  wood.addSubGeometry(
    buildSplineBranch({
      points: trunkPts,
      rStart: hero ? 0.062 : 0.05,
      rEnd: hero ? 0.021 : 0.017,
      radialSegs: hero ? 20 : 16,
      tubularSegs: hero ? 24 : 18,
      barkColor: bark,
      seedOffset: variantSeed % 17,
      flareRoot: true,
      swayBase: 0,
      swayTip: 0.42
    })
  )

  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts.map((p) => new THREE.Vector3(...p)))
  const limbCount = hero ? 5 : 4
  const startAngle = hero ? -0.25 : rng() * TAU
  const crownTop = [leanX * 0.85, 0.86, leanZ * 0.85]

  for (let i = 0; i < limbCount; i++) {
    const f = i / max(1, limbCount - 1)
    const isApex = i === limbCount - 1
    const forkT = isApex ? 0.94 : mix(0.54, 0.86, f)
    const origin = trunkCurve.getPoint(forkT)
    const angle = startAngle + i * 2.38 + mix(-0.18, 0.18, rng())
    const reach = isApex ? mix(0.03, 0.07, rng()) : mix(0.18, 0.29, rng()) * (1.08 - 0.3 * f)
    const rise = isApex ? mix(0.16, 0.21, rng()) : mix(0.12, 0.23, rng())

    const cx = origin.x + cos(angle) * reach
    const cy = clamp(origin.y + rise, 0.62, 0.96)
    const cz = origin.z + sin(angle) * reach

    // Embed limb end directly inside the heart of the foliage cloud (+0.04m upward).
    const mid = [
      mix(origin.x, cx, 0.48) - cos(angle) * 0.01,
      mix(origin.y, cy, 0.38) + 0.015,
      mix(origin.z, cz, 0.48) - sin(angle) * 0.01
    ]
    const limbTip = [cx, cy + 0.03, cz]

    wood.addSubGeometry(
      buildSplineBranch({
        points: [
          [origin.x - cos(angle) * 0.008, origin.y - 0.015, origin.z - sin(angle) * 0.008],
          mid,
          limbTip
        ],
        rStart: isApex ? 0.018 : mix(0.021, 0.026, 1 - f),
        rEnd: 0.007,
        radialSegs: hero ? 12 : 10,
        tubularSegs: 12,
        barkColor: bark,
        seedOffset: variantSeed + i * 3.1,
        flareRoot: false,
        swayBase: 0.32,
        swayTip: 0.65
      })
    )

    // Secondary curving sub-limb reaching a side canopy lobe.
    const subAngle = angle + (i % 2 ? 0.68 : -0.68)
    const subDist = mix(0.1, 0.15, rng())
    const sx = cx + cos(subAngle) * subDist
    const sy = cy + mix(-0.02, 0.05, rng())
    const sz = cz + sin(subAngle) * subDist
    wood.addSubGeometry(
      buildSplineBranch({
        points: [mid, [mix(mid[0], sx, 0.55), mix(mid[1], sy, 0.45), mix(mid[2], sz, 0.55)], [sx, sy + 0.01, sz]],
        rStart: 0.011,
        rEnd: 0.0045,
        radialSegs: 8,
        tubularSegs: 8,
        barkColor: bark,
        seedOffset: variantSeed + i * 7.3,
        flareRoot: false,
        swayBase: 0.45,
        swayTip: 0.72
      })
    )

    // Sculpt lush overlapping smooth leaf-cloud lobes around this limb & sub-limb.
    const lobeR = (isApex ? 0.23 : mix(0.18, 0.24, rng())) * (hero ? 1.08 : 1)
    canopy.addSubGeometry(
      sculptLeafLobe({
        cx,
        cy: cy + lobeR * 0.18,
        cz,
        rx: lobeR * 1.18,
        ry: lobeR * 0.64,
        rz: lobeR * 1.12,
        detail: 3,
        seedOffset: variantSeed * 0.13 + i * 2.7,
        color: foliageBase,
        crownCenter: [crownTop[0], 0.76, crownTop[2]],
        crownRadius: 0.44,
        flattenBottom: 0.56,
        swayScale: 0.85,
        billowAmp: 0.15
      })
    )

    // Secondary overlapping cloud over the sub-limb for fluffy asymmetrical silhouette.
    const subR = lobeR * mix(0.68, 0.84, rng())
    canopy.addSubGeometry(
      sculptLeafLobe({
        cx: sx,
        cy: sy + subR * 0.12,
        cz: sz,
        rx: subR * 1.12,
        ry: subR * 0.66,
        rz: subR * 1.05,
        detail: 2,
        seedOffset: variantSeed * 0.29 + i * 4.3,
        color: foliageBase,
        crownCenter: [crownTop[0], 0.76, crownTop[2]],
        crownRadius: 0.44,
        flattenBottom: 0.6,
        swayScale: 1.0,
        billowAmp: 0.16
      })
    )

    // Soft peripheral leafy tufts blending adjacent lobes seamlessly.
    const tuftCount = hero ? 2 : 1
    for (let k = 0; k < tuftCount; k++) {
      const ta = angle + (k ? -0.95 : 0.95) + mix(-0.2, 0.2, rng())
      const td = lobeR * mix(0.56, 0.74, rng())
      const tr = lobeR * mix(0.48, 0.62, rng())
      canopy.addSubGeometry(
        sculptLeafLobe({
          cx: cx + cos(ta) * td,
          cy: cy + lobeR * mix(0.05, 0.34, rng()),
          cz: cz + sin(ta) * td,
          rx: tr * 1.08,
          ry: tr * 0.72,
          rz: tr * 1.02,
          detail: 2,
          seedOffset: variantSeed * 0.41 + i * 5.9 + k * 1.7,
          color: foliageBase,
          crownCenter: [crownTop[0], 0.76, crownTop[2]],
          crownRadius: 0.44,
          flattenBottom: 0.65,
          swayScale: 1.08,
          billowAmp: 0.15
        })
      )
    }
  }

  return { wood: wood.toGeometry(), canopy: canopy.toGeometry() }
}

// Smooth flame-contoured Mediterranean coastal cypress prototype (1 unit tall).
function buildCypressPrototype(variantSeed) {
  const rng = makeRng(variantSeed)
  const wood = new SmoothMeshBuilder()
  const canopy = new SmoothMeshBuilder()

  const bark = new THREE.Color(0x633e32)
  const foliageBase = new THREE.Color(0xffffff)
  const bendX = mix(-0.028, 0.032, rng())
  const bendZ = mix(-0.024, 0.024, rng())

  const trunkPts = [
    [0, -0.26, 0],
    [0, 0.02, 0],
    [bendX * 0.3, 0.28, bendZ * 0.3],
    [bendX * 0.75, 0.58, bendZ * 0.75],
    [bendX * 1.15, 0.85, bendZ * 1.1]
  ]
  wood.addSubGeometry(
    buildSplineBranch({
      points: trunkPts,
      rStart: 0.04,
      rEnd: 0.008,
      radialSegs: 16,
      tubularSegs: 16,
      barkColor: bark,
      seedOffset: variantSeed % 13,
      flareRoot: true,
      swayBase: 0,
      swayTip: 0.55
    })
  )

  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts.map((p) => new THREE.Vector3(...p)))
  const tiers = 5
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1)
    const spinePos = trunkCurve.getPoint(mix(0.38, 0.96, f))
    const belly = sin(clamp(f * 0.78 + 0.22) * PI)
    const tierR = (0.095 + 0.045 * belly) * (1 - 0.52 * pow(f, 1.4))
    const tierH = mix(0.2, 0.14, f)

    canopy.addSubGeometry(
      sculptLeafLobe({
        cx: spinePos.x,
        cy: spinePos.y + tierH * 0.18,
        cz: spinePos.z,
        rx: tierR,
        ry: tierH,
        rz: tierR * mix(0.92, 1.08, rng()),
        detail: 3,
        seedOffset: variantSeed * 0.17 + i * 2.1,
        color: foliageBase,
        crownCenter: [bendX * 0.6, 0.55, bendZ * 0.6],
        crownRadius: 0.42,
        flattenBottom: 0.88,
        flameTaper: 0.78,
        swayScale: mix(0.35, 1.15, f),
        billowAmp: 0.16
      })
    )

    // Spiraled soft foliage tufts giving the spire organic botanical texture.
    const tufts = i < tiers - 1 ? 2 : 1
    for (let k = 0; k < tufts; k++) {
      const a = i * 2.25 + k * 3.1 + rng() * 0.6
      const offset = tierR * 0.42
      const tr = tierR * mix(0.54, 0.72, rng())
      canopy.addSubGeometry(
        sculptLeafLobe({
          cx: spinePos.x + cos(a) * offset,
          cy: spinePos.y + tierH * mix(-0.15, 0.3, rng()),
          cz: spinePos.z + sin(a) * offset,
          rx: tr,
          ry: tierH * 0.72,
          rz: tr,
          detail: 2,
          seedOffset: variantSeed * 0.31 + i * 3.7 + k * 1.9,
          color: foliageBase,
          crownCenter: [bendX * 0.6, 0.55, bendZ * 0.6],
          crownRadius: 0.42,
          flattenBottom: 0.85,
          flameTaper: 0.6,
          swayScale: mix(0.4, 1.2, f),
          billowAmp: 0.15
        })
      )
    }
  }

  return { wood: wood.toGeometry(), canopy: canopy.toGeometry() }
}

// Multi-lobed, smooth groundcover shrub prototype (1 unit radius scale).
function buildShrubPrototype(variantSeed) {
  const rng = makeRng(variantSeed)
  const bush = new SmoothMeshBuilder()
  const baseColor = new THREE.Color(0xffffff)

  const lobes = 5
  const center = [0, 0.14, 0]
  // Central lush mound extending well below y=0 (-0.52m skirt) to stay grounded on steep slopes.
  bush.addSubGeometry(
    sculptLeafLobe({
      cx: 0,
      cy: 0.08,
      cz: 0,
      rx: 0.72,
      ry: 0.58,
      rz: 0.68,
      detail: 3,
      seedOffset: variantSeed * 0.19,
      color: baseColor,
      crownCenter: center,
      crownRadius: 0.85,
      flattenBottom: 0.92,
      swayScale: 0.25,
      billowAmp: 0.17
    })
  )

  for (let i = 0; i < lobes; i++) {
    const a = (TAU * i) / lobes + mix(-0.25, 0.25, rng())
    const dist = mix(0.32, 0.5, rng())
    const r = mix(0.38, 0.54, rng())
    bush.addSubGeometry(
      sculptLeafLobe({
        cx: cos(a) * dist,
        cy: mix(-0.02, 0.16, rng()),
        cz: sin(a) * dist,
        rx: r * 1.08,
        ry: r * mix(0.74, 0.96, rng()),
        rz: r * 1.02,
        detail: 2,
        seedOffset: variantSeed * 0.37 + i * 2.3,
        color: baseColor,
        crownCenter: center,
        crownRadius: 0.85,
        flattenBottom: 0.9,
        swayScale: 0.32,
        billowAmp: 0.16
      })
    )
  }

  return bush.toGeometry()
}

// Create shared stylized materials for smooth bark and rim-lit wind-swayed foliage.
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

  const barkMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false })
  barkMat.customProgramCacheKey = () => 'stylized-bark'
  barkMat.onBeforeCompile = (shader) => {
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
        transformed.x += 0.016 * bGust * aSway;
        transformed.z += 0.009 * bGust * aSway;
      `
      )
  }

  function makeCanopyMaterial(cacheTag, macroSway = 0.018, rippleSway = 0.024, rimPower = 1.0) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false })
    mat.customProgramCacheKey = () => cacheTag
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
        varying vec3 vFoliageWorldNormal;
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
          float fRipple = sin(windTime * 2.5 + dot(transformed.xyz * 6.0 + vec3(fAnchor.x, 0.0, fAnchor.y), vec3(1.5, 1.1, 1.3)));
          transformed.x += (${macroSway.toFixed(4)} * fGust + ${rippleSway.toFixed(4)} * fRipple) * aSway;
          transformed.z += (${(macroSway * 0.56).toFixed(4)} * fGust - ${(rippleSway * 0.72).toFixed(4)} * fRipple) * aSway;
          transformed.y += ${(rippleSway * 0.42).toFixed(4)} * cos(windTime * 2.1 + transformed.x * 5.0 + fAnchor.x) * aSway;

          vec4 fWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            fWorld = instanceMatrix * fWorld;
          #endif
          fWorld = modelMatrix * fWorld;
          vFoliageWorldPos = fWorld.xyz;

          vec3 fNorm = objectNormal;
          #ifdef USE_INSTANCING
            fNorm = mat3(instanceMatrix) * fNorm;
          #endif
          vFoliageWorldNormal = normalize(mat3(modelMatrix) * fNorm);
        `
        )

      shader.fragmentShader =
        `
        uniform vec3 uSolar;
        uniform vec3 uLunar;
        uniform float uDay;
        uniform float uDusk;
        varying vec3 vFoliageWorldPos;
        varying vec3 vFoliageWorldNormal;
        varying float vCanopyGrad;
      ` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            vec3 shadowTint = vec3(0.84, 0.94, 0.92);
            vec3 tipTint = mix(vec3(1.06, 1.05, 0.96), vec3(1.14, 1.05, 0.87), uDusk * uDay);
            diffuseColor.rgb *= mix(shadowTint, tipTint, smoothstep(0.05, 0.95, vCanopyGrad));
          `
          )
          .replace(
            '#include <opaque_fragment>',
            `
            vec3 viewDirF = normalize(cameraPosition - vFoliageWorldPos);
            vec3 nrmF = normalize(vFoliageWorldNormal);
            vec3 keyDirF = normalize(uSolar.y > -0.025 ? uSolar : uLunar);
            float fresnelF = pow(1.0 - max(0.0, dot(nrmF, viewDirF)), 2.5);
            float backlitF = pow(max(0.0, dot(-viewDirF, keyDirF)), 2.1) * 0.68 + max(0.0, dot(nrmF, keyDirF) * 0.5 + 0.5) * 0.32;
            vec3 rimColF = mix(vec3(0.24, 0.42, 0.80), mix(vec3(0.82, 0.96, 0.60), vec3(1.0, 0.72, 0.34), uDusk), uDay);
            outgoingLight += rimColF * fresnelF * backlitF * (0.14 + 0.26 * uDusk * uDay) * ${rimPower.toFixed(3)} * (0.25 + 0.75 * vCanopyGrad) * (0.42 + 0.58 * uDay);
            #include <opaque_fragment>
          `
          )
    }
    return mat
  }

  const foliageMat = makeCanopyMaterial('stylized-foliage', 0.016, 0.015, 1.0)
  const shrubMat = makeCanopyMaterial('stylized-shrub', 0.012, 0.018, 0.72)

  return { barkMat, foliageMat, shrubMat }
}

// Assemble InstancedMeshes for all trees (pines, hero pine, cypresses) with per-instance
// color tint and per-instance scenery bounds attribute for camera-to-player occlusion fade.
export function buildForestInstances(scene, placements, materials) {
  const heroProto = buildPinePrototype(101, true)
  const pineProtos = [
    buildPinePrototype(211, false),
    buildPinePrototype(337, false),
    buildPinePrototype(499, false)
  ]
  const cypressProtos = [
    buildCypressPrototype(613),
    buildCypressPrototype(743),
    buildCypressPrototype(887)
  ]

  const groups = {
    hero: [],
    pines: [[], [], []],
    cypresses: [[], [], []]
  }

  for (const item of placements) {
    if (item.hero) groups.hero.push(item)
    else if (item.type === 'pine') groups.pines[item.variant % 3].push(item)
    else groups.cypresses[item.variant % 3].push(item)
  }

  const dummy = new THREE.Object3D()
  function spawnBatch(proto, list, name) {
    if (!list.length) return
    const sceneryData = new Float32Array(list.length * 4)
    for (let i = 0; i < list.length; i++) {
      const p = list[i]
      sceneryData[i * 4] = p.x
      sceneryData[i * 4 + 1] = p.y
      sceneryData[i * 4 + 2] = p.z
      sceneryData[i * 4 + 3] = p.h
    }
    const woodGeo = proto.wood.clone()
    woodGeo.setAttribute('scenery', new THREE.InstancedBufferAttribute(sceneryData, 4))
    const woodMesh = new THREE.InstancedMesh(woodGeo, materials.barkMat, list.length)
    woodMesh.name = 'Corkscrew pines ' + name
    woodMesh.castShadow = true
    woodMesh.receiveShadow = true

    const canopyGeo = proto.canopy.clone()
    canopyGeo.setAttribute('scenery', new THREE.InstancedBufferAttribute(sceneryData, 4))
    const canopyMesh = new THREE.InstancedMesh(canopyGeo, materials.foliageMat, list.length)
    canopyMesh.name = 'Pine crowns ' + name
    canopyMesh.castShadow = true
    canopyMesh.receiveShadow = true

    for (let i = 0; i < list.length; i++) {
      const p = list[i]
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.tiltX, p.yaw, p.tiltZ)
      dummy.scale.set(p.h * p.scaleXZ, p.h, p.h * p.scaleXZ)
      dummy.updateMatrix()
      woodMesh.setMatrixAt(i, dummy.matrix)
      canopyMesh.setMatrixAt(i, dummy.matrix)
      canopyMesh.setColorAt(i, p.color)
    }
    woodMesh.instanceMatrix.needsUpdate = true
    canopyMesh.instanceMatrix.needsUpdate = true
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true
    woodMesh.computeBoundingSphere()
    canopyMesh.computeBoundingSphere()
    scene.add(woodMesh, canopyMesh)
  }

  spawnBatch(heroProto, groups.hero, 'hero')
  pineProtos.forEach((p, idx) => spawnBatch(p, groups.pines[idx], 'pine-' + idx))
  cypressProtos.forEach((p, idx) => spawnBatch(p, groups.cypresses[idx], 'cypress-' + idx))
}

// Assemble InstancedMeshes for smooth, multi-lobed coastal groundcover shrubs.
export function buildShrubInstances(scene, placements, materials) {
  const protos = [buildShrubPrototype(911), buildShrubPrototype(1031), buildShrubPrototype(1181)]
  const buckets = [[], [], []]
  for (const item of placements) buckets[item.variant % 3].push(item)

  const dummy = new THREE.Object3D()
  buckets.forEach((list, idx) => {
    if (!list.length) return
    const mesh = new THREE.InstancedMesh(protos[idx], materials.shrubMat, list.length)
    mesh.name = 'groundcover juniper'
    mesh.castShadow = false
    mesh.receiveShadow = true
    for (let i = 0; i < list.length; i++) {
      const p = list[i]
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.tiltX, p.yaw, p.tiltZ)
      dummy.scale.set(p.r, p.r * p.heightRatio, p.r)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, p.color)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
    scene.add(mesh)
  })
}
