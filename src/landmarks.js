import * as T from 'three'
import { modelKit, radialTexture, glow } from './beacon.js'
import {
  BRIDGE_SPECS,
  PIER_SPECS,
  GLIDE_DECK_SPEC,
  TIDEPOOL_DECK_SPEC,
  OBSERVATORY_DECK_SPEC,
  GROVE_ARCHES,
  HIGH_WINDMILL_SITE,
  LAGOON_COTTAGE_SITE,
  ORCHARD_COTTAGE_SITE,
  LANTERN_ISLET_SITE,
  BLOSSOM_SHRINE_SITE,
  BLOSSOM_POND,
  ORCHARD_POND,
  SEA_ARCH_SITE,
  CAMPFIRE_SITES,
  WATER_LEVEL
} from './island.js'

const { sin, cos, PI, hypot, max, min, abs } = Math
const TAU = 2 * PI
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v))
const lerp = (a, b, t) => a + (b - a) * t
const vec = (...args) => new T.Vector3(...args)
const white = 0xffedcc,
  stone = 0xc5afa0,
  slate = 0x716976,
  dark = 0x382730
const pine = 0x884833,
  cedar = 0x633435,
  clay = 0xc44623,
  tile = 0xf3763c
const brass = 0xedb458,
  sea = 0x167c84,
  indigo = 0x314d70

// A local frame for each building keeps its geometry, windows and rounded
// collision footprint together when it's fitted to a hillside.
function site(scene, obstacles, x, y, z, angle) {
  const group = new T.Group()
  group.position.set(x, y, z)
  group.rotation.y = angle
  scene.add(group)
  const point = (dx, dy, dz) =>
    vec(x + dx * cos(angle) + dz * sin(angle), y + dy, z + dz * cos(angle) - dx * sin(angle))
  const solid = (dx, dz, r, h) => {
    const p = point(dx, h, dz)
    obstacles.push({ x: p.x, z: p.z, r, top: p.y })
  }
  return { group, solid, point }
}

function cottage(scene, height, obstacles, x, z, angle, trim, stucco, windows, lift = 0.3) {
  const { group, solid, point } = site(scene, obstacles, x, height(x, z) + lift, z, angle)
  const m = modelKit()
  const { box, beam, cyl, add } = m
  const w = 2.3,
    d = 1.75,
    h = 2.86,
    rise = 1.16
  for (const dx of [-1.37, 0, 1.37]) {
    for (const dz of [-0.82, 0.82]) solid(dx, dz, 1.08, 4.1)
  }
  // Limewash, masonry skirt and gable. A tall footing accommodates slope.
  box(0x827276, w * 2 + 0.14, 2.4, d * 2 + 0.14, 0, -1.14, 0)
  box(stucco, w * 2, h, d * 2, 0, h * 0.5, 0)
  box(stone, w * 2 + 0.1, 0.31, d * 2 + 0.1, 0, 0.2, 0)
  const end = new T.Shape()
  end.moveTo(-w, 0)
  end.lineTo(w, 0)
  end.lineTo(0, rise)
  end.closePath()
  add(new T.ExtrudeGeometry(end, { depth: d * 2, bevelEnabled: false }), stucco, 0, h, -d)
  const pitch = Math.atan2(rise, w)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const material = [0x967e77, 0x796c70, 0x99827d, 0x776569][j]
      box(material, 0.72, 0.19, 0.048, (j - 1.5) * 1.16, -0.24 - 0.22 * (j % 3), s * (d + 0.056))
      box(material, 0.048, 0.18, 0.54, s * (w + 0.056), -0.19 - 0.2 * (j % 3), (j - 1.5) * 0.888)
    }
    box(pine, w * 2 + 0.28, 0.145, 0.16, 0, h, d * s)
    box(cedar, 0.16, 0.17, d * 2 + 0.45, w * s, h - 0.05, 0)
    for (let i = -2; i <= 2; i++) {
      box(cedar, 0.12, 0.135, 0.38, i * 0.94, h - 0.12, s * (d + 0.13))
    }
    const r = (w + 0.32) / 2,
      tileY = h + rise + 0.1 - r * Math.tan(pitch)
    box(clay, (2 * r) / cos(pitch), 0.18, d * 2 + 0.78, r * s, tileY, 0, 0, 0, -pitch * s)
    for (let i = -8; i <= 8; i++) {
      const line = i * 0.25
      const edge = vec(s * (w + 0.33), h + 0.015, line)
      beam([0xe3572c, tile, 0xe15e37][(i + 8) % 3], 0.086, vec(0, h + rise + 0.19, line), edge, 6)
    }
    for (let j = 1; j < 5; j++) {
      const t = j * 0.51
      box(
        0xd5502c,
        0.044,
        0.079,
        d * 2 + 0.75,
        t * s,
        h + rise + 0.162 - t * Math.tan(pitch),
        0,
        0,
        0,
        -pitch * s
      )
    }
  }
  beam(0xff8849, 0.135, vec(0, h + rise + 0.18, -d - 0.41), vec(0, h + rise + 0.18, d + 0.41), 8)

  // Deep casements and paneled shutters on all four sides.
  function windowAt(dx, dz, rot, sill, flowers = false) {
    function detail(kit, c, x, y, z, w, h, d) {
      kit.box(
        c,
        w,
        h,
        d,
        dx + x * cos(rot) + z * sin(rot),
        sill + y,
        dz + z * cos(rot) - x * sin(rot),
        0,
        rot
      )
    }
    const b = (...args) => detail(m, ...args)
    b(dark, 0, 0.55, 0.045, 0.88, 1.18, 0.13)
    const pane = point(dx + 0.125 * sin(rot), sill + 0.56, dz + 0.125 * cos(rot))
    windows(0.73, 1, pane, angle + rot, 0)
    b(pine, 0, 0.56, 0.167, 0.055, 1.07, 0.076)
    b(pine, 0, 0.62, 0.17, 0.78, 0.057, 0.067)
    for (const s of [-1, 1]) {
      b(trim, s * 0.653, 0.55, 0.067, 0.37, 1.17, 0.096)
      for (let i = 0; i < 4; i++) b(0x245066, s * 0.653, 0.27 + 0.175 * i, 0.118, 0.28, 0.038, 0.04)
      b(0xffefcf, s * 0.65, 0.998, 0.122, 0.298, 0.07, 0.012)
    }
    b(white, 0, -0.08, 0.125, 1.14, 0.125, 0.32)
    if (!flowers) return
    b(clay, 0, -0.17, 0.24, 1.035, 0.27, 0.32)
    b(tile, 0, -0.055, 0.24, 1.11, 0.088, 0.36)
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.15
      const pos = vec(
        dx + a * cos(rot) + 0.26 * sin(rot),
        sill + 0.02 + 0.12 * sin(7 * i),
        dz + 0.26 * cos(rot) - a * sin(rot)
      )
      add(new T.IcosahedronGeometry(0.157), i % 2 ? 0x568046 : 0x72983d, ...pos.toArray())
      add(new T.IcosahedronGeometry(0.084), i % 3 ? 0xf24d58 : 0xffb579, pos.x, pos.y + 0.118, pos.z + 0.07)
    }
  }
  for (const s of [-1, 1]) {
    windowAt(1.446 * s, d, 0, 1.06, true)
    windowAt(1.195 * s, -d, PI, 1.1)
    windowAt(w * s, 0, (s * PI) / 2, 1.07)
  }
  // Entrance with louver, handle, lintel, and terracotta steps.
  box(dark, 1.073, 2.18, 0.14, 0, 1.08, d + 0.035)
  for (let i = -2; i <= 2; i++) box(trim, 0.18, 2.075, 0.123, i * 0.185, 1.05, d + 0.077)
  for (const y of [0.27, 1.88]) box(0x285463, 0.96, 0.104, 0.081, 0, y, d + 0.146)
  add(new T.SphereGeometry(0.066, 6, 5), brass, 0.31, 1.04, d + 0.204)
  box(stone, 1.34, 0.168, 0.31, 0, 2.24, d + 0.055)
  for (let i = 0; i < 3; i++) {
    box(stone, 1.3 + i * 0.14, 1.21, 0.38, 0, -0.558 - 0.2 * i, d + 0.22 + i * 0.36)
    box(0xdc8460, 1.36 + i * 0.14, 0.065, 0.43, 0, 0.042 - 0.2 * i, d + 0.22 + i * 0.36)
  }
  // A small circular vent and a capped chimney.
  add(new T.CylinderGeometry(0.26, 0.26, 0.12, 12), trim, 0, 3.27, d + 0.05, PI / 2)
  add(new T.CylinderGeometry(0.18, 0.18, 0.13, 12), dark, 0, 3.27, d + 0.061, PI / 2)
  box(white, 0.5, 1.7, 0.47, 1.35, 3.77, -0.69)
  box(tile, 0.64, 0.11, 0.61, 1.35, 4.63, -0.69)
  box(dark, 0.41, 0.205, 0.4, 1.35, 4.77, -0.69)
  box(clay, 0.67, 0.125, 0.65, 1.35, 4.94, -0.69)
  for (const dx of [-1.85, 1.85]) {
    const p = point(dx, 0, 2.104),
      base = height(p.x, p.z) - p.y
    cyl(clay, 0.217, 0.139, 0.48, dx, base + 0.15, 2.104, 8)
    cyl(tile, 0.232, 0.229, 0.081, dx, base + 0.35, 2.104, 8)
    add(new T.DodecahedronGeometry(0.237), 0x54763e, dx, base + 0.564, 2.104)
    add(new T.DodecahedronGeometry(0.173), 0x7da642, dx + 0.07, base + 0.748, 2.104)
  }
  group.add(m.finish())
  return point
}

function windmill(scene, height, obstacles, x, z, windows, angle = 0.94) {
  const { group, solid, point } = site(scene, obstacles, x, height(x, z), z, angle)
  const fixed = modelKit(),
    rotor = modelKit()
  const { cyl, box, beam, add } = fixed
  solid(0, 0, 2.26, 10)
  cyl(stone, 2.56, 2.72, 1.51, 0, -0.346, 0)
  cyl(white, 1.68, 2.28, 7.56, 0, 4.118, 0)
  cyl(sea, 2.27, 2.29, 0.55, 0, 0.69, 0)
  cyl(sea, 1.766, 1.799, 0.46, 0, 7.44, 0)
  cyl(pine, 2.019, 1.94, 0.279, 0, 7.94, 0)
  cyl(clay, 0.266, 2.088, 1.744, 0, 8.95, 0)
  cyl(pine, 0.067, 0.08, 0.65, 0, 10.064, 0)
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8
    beam(
      tile,
      0.063,
      vec(0.253 * sin(a), 9.825, 0.253 * cos(a)),
      vec(2.074 * sin(a), 8.083, 2.074 * cos(a)),
      5
    )
  }
  for (let i = 1; i < 8; i++) {
    const a = (i * PI) / 4,
      y = i % 2 ? 4.9 : 2.98,
      r = 2.35 - 0.081 * y
    windows(0.525, 1.09, point((r + 0.131) * sin(a), y, (r + 0.131) * cos(a)), a + angle, -0.083)
    for (const [c, w, h, d, b] of [
      [sea, 0.773, 1.35, 0.146, 0],
      [pine, 0.073, 1.16, 0.141, 0.119],
      [pine, 0.56, 0.06, 0.14, 0.12]
    ]) {
      box(c, w, h, d, (r + b) * sin(a), y, (r + b) * cos(a), -0.083, a)
    }
  }
  for (let i = 0; i < 4; i++) {
    box(stone, 1.39 + 0.19 * i, 1.945, 0.48, 0, -0.505 - i * 0.185, 2.36 + 0.41 * i)
    box(white, 1.48 + 0.19 * i, 0.08, 0.49, 0, 0.476 - i * 0.185, 2.36 + 0.41 * i)
  }
  box(cedar, 1.44, 2.48, 0.25, 0, 1.56, 2.155)
  box(sea, 1.17, 2.29, 0.206, 0, 1.553, 2.245)
  box(pine, 1.795, 0.16, 0.56, 0, 2.867, 2.285)
  for (const y of [0.86, 1.992]) box(indigo, 1.168, 0.12, 0.06, 0, y, 2.364)
  add(new T.SphereGeometry(0.089, 7, 5), brass, 0.372, 1.469, 2.389)
  beam(cedar, 0.239, vec(0, 7.31, 1.44), vec(0, 7.31, 3.1))
  group.add(fixed.finish())

  // Eight wind-filled cloth sails stretch between the radial spars.
  const p = (a, r, b = 0, depth = 0) => vec(r * cos(a) - b * sin(a), r * sin(a) + b * cos(a), depth)
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4
    rotor.beam(pine, 0.083, p(a, 0.22), p(a, 5.13), 6)
    rotor.beam(cedar, 0.049, p(a, 3.53), p(a + PI / 4, 3.53), 5)
    rotor.beam(0xdeb369, 0.022, p(a, 4.85, 1.76), p(a + PI / 4, 5.12), 5)
    rotor.beam(0xd4aa61, 0.02, p(a, 4.8), p(a, 0.01, 0.01, 0.75), 5)
    const at = (r, s) => p(a, r, (r - 0.78) * 0.435 * s, 0.041 + sin(s * PI) * 0.069 * r)
    for (let j = 0; j < 4; j++) {
      const lo = j / 4,
        hi = (j + 1) / 4
      for (const [start, end, color] of [
        [0.78, 4.42, 0xfff0c9],
        [4.42, 4.6, sea],
        [4.6, 4.84, 0xfff4d7]
      ]) {
        const g = new T.BufferGeometry().setFromPoints([
          at(start, lo),
          at(end, lo),
          at(end, hi),
          at(end, hi),
          at(start, hi),
          at(start, lo)
        ])
        g.computeVertexNormals()
        rotor.add(g, color, 0, 0, 0)
      }
    }
  }
  rotor.add(new T.CylinderGeometry(0.32, 0.364, 0.64, 12), cedar, 0, 0, 0.23, PI / 2)
  rotor.add(new T.CylinderGeometry(0.22, 0.238, 0.32, 12), brass, 0, 0, 0.64, PI / 2)
  const wheel = rotor.finish()
  wheel.material.side = T.DoubleSide
  wheel.position.set(0, 7.31, 3.07)
  group.add(wheel)
  return wheel
}

// A remnant of the old sun temple. Each side of the arch can be walked
// around independently, and the surviving keystone spans a clear opening.
function arch(scene, height, obstacles, x, z, angle = -0.65) {
  const { group, solid, point } = site(scene, obstacles, x, height(x, z), z, angle)
  const kit = modelKit()
  const { box, add, cyl } = kit
  const patina = [0xe6d2b3, 0xd3bfa6, 0xc2b7a3, 0xf3dbb9]
  for (const s of [-1, 1]) {
    const at = 2.4 * s
    solid(at, 0, 0.82, 5.4)
    box(stone, 1.76, 1.73, 1.64, at, -0.29, 0)
    box(white, 1.53, 0.24, 1.5, at, 0.62, 0)
    for (let j = 0; j < 5; j++) {
      cyl(
        patina[(j + 2 + (s < 0 ? 2 : 0)) % 4],
        0.61 - j * 0.023,
        0.636 - j * 0.023,
        0.586,
        at,
        1.035 + j * 0.593,
        0,
        10
      )
    }
    box(stone, 1.3, 0.24, 1.32, at, 3.785, 0)
    box(white, 1.53, 0.164, 1.502, at, 3.962, 0)
  }
  const step = PI / 13
  for (let i = 0; i < 13; i++) {
    const a = i * step + step * 0.016,
      b = a + step * 0.968
    const keystone = i === 6
    const inner = keystone ? 1.75 : 1.88,
      outer = keystone ? 3.15 : 2.934
    const shape = new T.Shape()
    shape.moveTo(inner * cos(a), inner * sin(a))
    shape.lineTo(outer * cos(a), outer * sin(a))
    shape.lineTo(outer * cos(b), outer * sin(b))
    shape.lineTo(inner * cos(b), inner * sin(b))
    shape.closePath()
    const depth = keystone ? 1.21 : 1.055
    add(
      new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }),
      keystone ? brass : patina[i % 4],
      0,
      4.04,
      -depth / 2
    )
  }
  for (const s of [-1, 1]) {
    box(sea, 0.36, 0.36, 0.093, 0, 6.46, s * 0.63, 0, 0, PI / 4)
    box(brass, 0.175, 0.175, 0.098, 0, 6.46, s * 0.64, 0, 0, PI / 4)
  }
  for (const [dx, dz, len] of [
    [-5.7, 0.47, 3],
    [-5.47, 3.64, 1],
    [4.24, 4.54, 2]
  ]) {
    const p = point(dx, 0, dz),
      base = height(p.x, p.z) - p.y
    solid(dx, dz, 0.63, len * 0.76 + 0.27 + base)
    box(stone, 1.14, 2.25, 1.14, dx, base - 0.78, dz)
    for (let i = 0; i < len; i++) cyl(patina[i], 0.453, 0.474, 0.7, dx, base + i * 0.711 + 0.66, dz, 9)
  }
  group.add(kit.finish())
}

// Cloth is pinned along the catenary. The free edge lifts and snaps in
// the breeze, with more slack in the longer lengths of drying linen.
function clotheslines(scene, height, obstacles, home, left, right) {
  const rig = modelKit(),
    surfaces = []
  const post = home(6.33, 2.1, -1.15)
  const ground = height(post.x, post.z)
  rig.beam(pine, 0.089, vec(post.x, ground - 0.26, post.z), post)
  obstacles.push({ x: post.x, z: post.z, r: 0.093, top: post.y })
  rig.add(new T.SphereGeometry(0.124, 6, 4), brass, ...post.toArray())

  function line(a, b, n, sheets) {
    const at = (t) => {
      const p = a.clone().lerp(b, t)
      p.y -= (sheets ? 0.49 : 0.88) * t * (1 - t)
      return p
    }
    for (let i = 0; i < 12; i++) rig.beam(cedar, 0.021, at(i / 12), at((i + 1) / 12), 4)
    for (let i = 0; i < n; i++) {
      const width = (sheets ? 0.385 : 0.331) / n
      const center = (i + 0.5) / n
      const len = sheets ? 0.82 + 0.16 * sin(i * 2.4) : 0.57
      const colors = sheets ? [0xfff0e0, sea, 0xfdc858, white] : [clay, brass, sea, white]
      for (let k = 0; k < 4; k++) {
        const upper = k / 4,
          lower = (k + 1) / 4
        const pos = (s, t) => {
          const p = at(center + width * s * (sheets ? 1 : 1 - t))
          p.y -= len * t
          return p
        }
        const shape = [pos(-1, upper), pos(1, upper), pos(1, lower), pos(-1, lower)]
        const tint = sheets && k === 2 ? 0xfff4db : colors[i % 4]
        for (const j of [0, 1, 2, 2, 3, 0]) {
          surfaces.push({ p: shape[j], t: j < 2 ? upper : lower, tint })
        }
      }
    }
  }
  line(home(2.26, 2.56, -1.15), post, 4, true)
  line(left(0, 4.18, 2.15), right(0, 4.18, 2.15), 9, false)
  scene.add(rig.finish())
  const geometry = new T.BufferGeometry().setFromPoints(surfaces.map((v) => v.p))
  const colors = surfaces.flatMap((v) => new T.Color(v.tint).toArray())
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  geometry.boundingSphere.radius += 1
  const fabric = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  scene.add(fabric)
  const coords = geometry.attributes.position
  return (time) => {
    for (let i = 0; i < surfaces.length; i++) {
      const { p, t } = surfaces[i]
      const wave = sin(p.x * 1.18 + p.z * 0.38 + time * 3.56 - t * 3.2)
      const bend = (0.23 + 0.134 * wave) * t
      coords.setXYZ(i, p.x - bend, p.y + bend * bend, p.z + bend * 0.77)
    }
    coords.needsUpdate = true
  }
}

// Procedural warm weathered flagstone paver texture for lagoon stone bridges.
let bridgeStoneTex
function getBridgeStoneTexture() {
  if (bridgeStoneTex) return bridgeStoneTex
  const n = 256
  const data = new Uint8Array(n * n * 4)
  const hash2 = (a, b) => {
    let h = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801)
    h = Math.imul(h ^ (h >>> 16), 2246822519)
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }
  const rows = 8
  const cols = 4
  const rowH = n / rows
  const colW = n / cols
  for (let y = 0; y < n; y++) {
    const rIdx = Math.floor(y / rowH)
    const ly = (y % rowH) / rowH
    const offset = (rIdx % 2) * (colW * 0.5)
    for (let x = 0; x < n; x++) {
      const sx = (x + offset) % n
      const cIdx = Math.floor(sx / colW)
      const lx = (sx % colW) / colW
      const grain = (hash2(x, y) - 0.5) * 14 + Math.sin(x * 0.19 + y * 0.11) * 4
      const edgeDist = Math.min(lx, 1 - lx, ly * 0.65, (1 - ly) * 0.65)
      const mortar = edgeDist < 0.055 ? 0 : Math.min(1, (edgeDist - 0.055) / 0.05)
      const blockTint = 0.93 + 0.13 * hash2(cIdx + rIdx * 13, rIdx + 7)
      const bevel = 0.72 + 0.28 * mortar
      const baseR = (218 * blockTint * bevel + grain) * (mortar === 0 ? 0.68 : 1)
      const baseG = (196 * blockTint * bevel + grain * 0.92) * (mortar === 0 ? 0.67 : 1)
      const baseB = (165 * blockTint * bevel + grain * 0.85) * (mortar === 0 ? 0.69 : 1)
      const idx = (x + y * n) * 4
      data[idx] = clamp(Math.round(baseR), 0, 255)
      data[idx + 1] = clamp(Math.round(baseG), 0, 255)
      data[idx + 2] = clamp(Math.round(baseB), 0, 255)
      data[idx + 3] = 255
    }
  }
  const tex = new T.DataTexture(data, n, n, T.RGBAFormat)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  bridgeStoneTex = tex
  return tex
}

const navyCap = 0x244351
const bridgeTrimStone = 0xb8a395
const bridgeCopingStone = 0xdccbb8
const bridgeShadowStone = 0x766664

// Exact mathematical deck surface height shared between visual bridge geometry and player collision.
export function getBridgeSurfaceHeight(spec, heightFn, x, z, feet = 0) {
  const { ax, az, bx, bz, width, archRise } = spec
  const span = hypot(bx - ax, bz - az)
  const ux = (bx - ax) / span,
    uz = (bz - az) / span
  const vx = uz,
    vz = -ux
  const dx = x - ax,
    dz = z - az
  const u = dx * ux + dz * uz
  const approach = 1.65
  if (u < -approach || u > span + approach) return -Infinity
  const v = dx * vx + dz * vz
  if (abs(v) > width * 0.5 + 0.08) return -Infinity

  const startY = heightFn(ax, az) + 0.025
  const endY = heightFn(bx, bz) + 0.025
  let topY
  if (u < 0) {
    const k = clamp((u + approach) / approach, 0, 1)
    const shoreY = heightFn(ax - ux * approach, az - uz * approach)
    topY = lerp(shoreY, startY, k * k * (3 - 2 * k))
  } else if (u > span) {
    const k = clamp((span + approach - u) / approach, 0, 1)
    const shoreY = heightFn(bx + ux * approach, bz + uz * approach)
    topY = lerp(shoreY, endY, k * k * (3 - 2 * k))
  } else {
    const t = u / span
    topY = lerp(startY, endY, t) + archRise * 4 * t * (1 - t)
  }
  return feet >= topY - 0.85 ? topY : -Infinity
}

// Helper generating a clean continuous non-overlapping lofted stone prism along parametric stations.
function loftRibbon(kit, stations, halfWidth, yRangeFn, hexColor) {
  const pos = []
  const col = []
  const idx = []
  const c = new T.Color(hexColor)
  for (let i = 0; i < stations.length; i++) {
    const u = stations[i]
    const [yBot, yTop] = yRangeFn(u)
    const hw = typeof halfWidth === 'function' ? halfWidth(u) : halfWidth
    // 4 vertices per cross-section: (-hw,yBot), (hw,yBot), (hw,yTop), (-hw,yTop)
    pos.push(-hw, yBot, u, hw, yBot, u, hw, yTop, u, -hw, yTop, u)
    for (let k = 0; k < 4; k++) {
      const shade = k >= 2 ? 1.02 : 0.9
      col.push(c.r * shade, c.g * shade, c.b * shade)
    }
    if (i > 0) {
      const a = (i - 1) * 4,
        b = i * 4
      // Outer side faces + top cap + bottom face
      idx.push(
        a + 3, b + 3, a + 2, a + 2, b + 3, b + 2, // top
        a + 0, a + 1, b + 0, a + 1, b + 1, b + 0, // bottom
        a + 0, b + 0, a + 3, a + 3, b + 0, b + 3, // left wall
        a + 1, a + 2, b + 1, a + 2, b + 2, b + 1  // right wall
      )
    }
  }
  const endA = 0,
    endB = (stations.length - 1) * 4
  idx.push(endA + 0, endA + 3, endA + 1, endA + 1, endA + 3, endA + 2)
  idx.push(endB + 0, endB + 1, endB + 3, endB + 1, endB + 2, endB + 3)

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// Cohesive stylized stone arch bridge with continuous flagstone UVs, non-overlapping lofted parapets
// & coping (zero shadow acne), 4 corner lantern pillars inside bridgeGroup, and solid parapet colliders.
function stoneBridge(scene, height, obstacles, spec, lanternMaterials, haloTexture) {
  const { ax, az, bx, bz, width, archRise } = spec
  const span = hypot(bx - ax, bz - az)
  const ux = (bx - ax) / span,
    uz = (bz - az) / span
  const vx = uz,
    vz = -ux
  const angle = Math.atan2(ux, uz)

  const bridgeGroup = new T.Group()
  bridgeGroup.name = `Bridge_${spec.id}`
  bridgeGroup.position.set(ax, 0, az)
  bridgeGroup.rotation.y = angle
  scene.add(bridgeGroup)

  const startY = height(ax, az) + 0.025
  const endY = height(bx, bz) + 0.025
  const shoreY0 = height(ax - ux * 1.65, az - uz * 1.65)
  const shoreY1 = height(bx + ux * 1.65, bz + uz * 1.65)
  const deckYAtU = (u) => {
    if (u < 0) {
      const k = clamp((u + 1.65) / 1.65, 0, 1)
      return lerp(shoreY0, startY, k * k * (3 - 2 * k))
    }
    if (u > span) {
      const k = clamp((span + 1.65 - u) / 1.65, 0, 1)
      return lerp(shoreY1, endY, k * k * (3 - 2 * k))
    }
    const t = u / span
    return lerp(startY, endY, t) + archRise * 4 * t * (1 - t)
  }

  // 1) Continuous sculpted stone-paver walkway deck sitting flush above leveled sand pads.
  const segs = 36
  const deckHalfW = width * 0.5 - 0.28
  const uMin = -1.65,
    uMax = span + 1.65
  const deckPos = [],
    deckUv = [],
    deckCol = [],
    deckIdx = []
  for (let i = 0; i <= segs; i++) {
    const u = lerp(uMin, uMax, i / segs)
    const y = deckYAtU(u)
    const vCoord = u * 0.52
    deckPos.push(-deckHalfW, y, u, 0, y + 0.02, u, deckHalfW, y, u)
    deckUv.push(0, vCoord, 0.5, vCoord, 1, vCoord)
    deckCol.push(0.92, 0.91, 0.9, 1.0, 1.0, 0.99, 0.92, 0.91, 0.9)
    if (i < segs) {
      const r0 = i * 3,
        r1 = (i + 1) * 3
      deckIdx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1, r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2)
    }
  }
  const deckGeo = new T.BufferGeometry()
  deckGeo.setAttribute('position', new T.Float32BufferAttribute(deckPos, 3))
  deckGeo.setAttribute('uv', new T.Float32BufferAttribute(deckUv, 2))
  deckGeo.setAttribute('color', new T.Float32BufferAttribute(deckCol, 3))
  deckGeo.setIndex(deckIdx)
  deckGeo.computeVertexNormals()
  const deckMesh = new T.Mesh(
    deckGeo,
    new T.MeshLambertMaterial({ map: getBridgeStoneTexture(), vertexColors: true })
  )
  deckMesh.castShadow = true
  deckMesh.receiveShadow = true
  deckMesh.userData.walkable = true
  bridgeGroup.add(deckMesh)

  // 2) Continuous welded loft ribbons (vault, side spandrels, parapets, beveled coping) -> zero coplanar shadow acne!
  const stations = Array.from({ length: segs + 1 }, (_, i) => lerp(uMin, uMax, i / segs))
  const parapetStations = Array.from({ length: 30 }, (_, i) => lerp(-0.55, span + 0.55, i / 29))
  const wallHalfX = width * 0.5 - 0.16
  const parapetH = 0.54

  const stoneMat = new T.MeshLambertMaterial({ vertexColors: true })
  const addRibbon = (geo, tx = 0, shadowCast = true) => {
    const m = new T.Mesh(geo, stoneMat)
    m.position.x = tx
    m.castShadow = shadowCast
    m.receiveShadow = true
    m.userData.walkable = true
    bridgeGroup.add(m)
  }

  // Barrel vault core
  addRibbon(
    loftRibbon(null, stations, deckHalfW + 0.02, (u) => {
      const yc = deckYAtU(u)
      const spanT = clamp(u / span, 0, 1)
      const archCurve = 0.68 * (1 - 4 * spanT * (1 - spanT)) * (u > 0 && u < span ? 1 : 0.25)
      return [yc - (0.58 + archCurve) - (u < 0.2 || u > span - 0.2 ? 0.55 : 0), yc - 0.015]
    }, bridgeShadowStone),
    0,
    true
  )

  for (const side of [-1, 1]) {
    const sx = side * wallHalfX
    // Main side parapet + cheek skirt extending slightly below leveled terrain at abutment ends
    addRibbon(
      loftRibbon(null, parapetStations, 0.15, (u) => {
        const yc = deckYAtU(u)
        const deepCheek = u < 1.2 || u > span - 1.2 ? 1.05 : 0.45
        return [yc - deepCheek, yc + parapetH - 0.04]
      }, bridgeTrimStone),
      sx,
      true
    )
    // Smooth coping rail above parapet
    addRibbon(
      loftRibbon(null, parapetStations, 0.19, (u) => {
        const yc = deckYAtU(u)
        return [yc + parapetH - 0.04, yc + parapetH + 0.06]
      }, bridgeCopingStone),
      sx,
      true
    )
    // Low flush threshold curb along approach edges (-1.65 .. -0.55 and span+0.55 .. span+1.65)
    for (const segStations of [
      [-1.65, -1.1, -0.55],
      [span + 0.55, span + 1.1, span + 1.65]
    ]) {
      addRibbon(
        loftRibbon(null, segStations, 0.14, (u) => {
          const yc = deckYAtU(u)
          return [yc - 0.35, yc + 0.12]
        }, bridgeTrimStone),
        sx,
        false
      )
    }
  }

  const kit = modelKit()
  const { box, cyl } = kit

  // Intermediate buttress pilasters & central carved brass keystone medallion
  for (const frac of [0.25, 0.5, 0.75]) {
    const u = span * frac
    const yc = deckYAtU(u)
    for (const side of [-1, 1]) {
      const sx = side * wallHalfX
      box(bridgeCopingStone, 0.42, parapetH + 0.28, 0.42, sx, yc + parapetH * 0.5 - 0.02, u)
      if (frac === 0.5) {
        box(brass, 0.12, 0.32, 0.28, sx + side * 0.18, yc - 0.16, u)
      }
    }
  }

  // 3) Four matching corner stone lantern pillars (all 4 corners built locally inside bridgeGroup).
  const cornerU = [0.25, span - 0.25]
  const cornerLanternAnchors = []
  for (const u of cornerU) {
    const yc = deckYAtU(u)
    for (const side of [-1, 1]) {
      const px = side * wallHalfX
      box(bridgeShadowStone, 0.5, 0.65, 0.5, px, yc - 0.18, u)
      box(bridgeTrimStone, 0.44, 1.08, 0.44, px, yc + 0.52, u)
      box(bridgeCopingStone, 0.52, 0.12, 0.52, px, yc + 1.08, u)
      cyl(dark, 0.16, 0.18, 0.08, px, yc + 1.18, u, 6)
      cyl(navyCap, 0.025, 0.22, 0.14, px, yc + 1.54, u, 6)
      for (let k = 0; k < 4; k++) {
        const ka = (k * PI) / 2 + PI / 4
        cyl(dark, 0.015, 0.015, 0.28, px + 0.14 * cos(ka), yc + 1.34, u + 0.14 * sin(ka), 4)
      }
      cornerLanternAnchors.push({ x: px, y: yc + 1.35, z: u, yc })
    }
  }

  const stoneBody = kit.finish()
  stoneBody.userData.walkable = true
  bridgeGroup.add(stoneBody)

  const bridgeSprites = []
  const glassGeo = new T.CylinderGeometry(0.125, 0.125, 0.26, 8)
  const localVec = new T.Vector3()
  bridgeGroup.updateMatrixWorld(true)

  for (const a of cornerLanternAnchors) {
    const glass = new T.Mesh(glassGeo, lanternMaterials.glass)
    glass.position.set(a.x, a.y, a.z)
    bridgeGroup.add(glass)

    const halo = glow(haloTexture, 0xffc668, 3.6)
    halo.position.set(a.x, a.y + 0.02, a.z)
    bridgeGroup.add(halo)
    bridgeSprites.push(halo)

    localVec.set(a.x, a.yc, a.z).applyMatrix4(bridgeGroup.matrixWorld)
    obstacles.push({ x: localVec.x, z: localVec.z, r: 0.34, top: a.yc + 1.65 })
  }

  // Register exact oriented local-space continuous parapet colliders (zero gaps along full span).
  obstacles.push({
    x: (ax + bx) * 0.5,
    z: (az + bz) * 0.5,
    r: 0,
    bridgeSpec: {
      ax,
      az,
      bx,
      bz,
      span,
      ux,
      uz,
      vx,
      vz,
      innerHalfW: width * 0.5 - 0.31,
      outerHalfW: width * 0.5 + 0.06,
      startY,
      endY,
      archRise,
      parapetColH: 1.25
    }
  })

  return {
    group: bridgeGroup,
    lanterns: cornerLanternAnchors,
    sprites: bridgeSprites,
    floor: (x, z, feet) => getBridgeSurfaceHeight(spec, height, x, z, feet)
  }
}

// Walkable weathered wooden pier where every plank, flush shore landing, under-deck piling,
// corner bollard, lantern mesh, and halo Sprite are built cleanly inside the pier's local THREE.Group.
function woodenPier(scene, height, obstacles, spec, lanternMaterials, haloTexture) {
  const { x: ox, z: oz, dx: rawUx, dz: rawUz, length, width, deckY } = spec
  const dirLen = hypot(rawUx, rawUz) || 1
  const ux = rawUx / dirLen,
    uz = rawUz / dirLen
  const angle = Math.atan2(ux, uz)

  const pierGroup = new T.Group()
  pierGroup.name = `Pier_${spec.id}`
  pierGroup.position.set(ox, 0, oz)
  pierGroup.rotation.y = angle
  scene.add(pierGroup)

  const kit = modelKit()
  const { box, cyl, beam } = kit
  const planks = [0x9f6440, 0xb3754a, 0x8d5738, 0xa86c45]

  const bankY = height(ox, oz)
  const startU = 1.85

  // Flush planked shoreline apron resting cleanly on the leveled pad (no thick dark beam poking through sand!).
  const apronPlanks = 5
  const apronStart = -0.35
  const apronSpan = startU - apronStart
  for (let i = 0; i < apronPlanks; i++) {
    const u = apronStart + ((i + 0.5) * apronSpan) / apronPlanks
    const frac = clamp((u - apronStart) / apronSpan, 0, 1)
    const surfY = lerp(bankY + 0.025, deckY, frac)
    const nextSurfY = lerp(bankY + 0.025, deckY, (i + 1) / apronPlanks)
    const slope = Math.atan2(nextSurfY - surfY, apronSpan / apronPlanks)
    box(planks[i % planks.length], width, 0.09, apronSpan / apronPlanks - 0.03, 0, surfY - 0.045, u, -slope, 0)
  }
  // Recessed timber curb skirts below sand level keeping edge crisp
  for (const side of [-1, 1]) {
    box(cedar, 0.14, 0.18, apronSpan, side * (width * 0.5 - 0.08), (bankY + deckY) * 0.5 - 0.13, (apronStart + startU) * 0.5, -Math.atan2(deckY - bankY, apronSpan), 0)
  }

  const deckSpan = length - startU
  const plankCount = Math.round(deckSpan * 2.15)
  for (let i = 0; i < plankCount; i++) {
    const u = startU + ((i + 0.5) * deckSpan) / plankCount
    box(planks[i % planks.length], width, 0.14, 0.37, 0, deckY - 0.07, u)
  }

  // Structural under-deck pilings terminating STRICTLY below plank undersides (never poking through walkway).
  const pilings = []
  const underDeckTopY = deckY - 0.16
  const pilingStations = [2.2, 2.2 + (length - 2.65) * 0.34, 2.2 + (length - 2.65) * 0.68, length - 0.38]
  pierGroup.updateMatrixWorld(true)
  const localPt = new T.Vector3()

  for (const side of [-1, 1]) {
    const sx = side * (width * 0.5 - 0.2)
    box(cedar, 0.18, 0.2, deckSpan + 0.25, sx, deckY - 0.24, startU + deckSpan * 0.5)
  }

  for (const u of pilingStations) {
    const postXOffset = width * 0.5 - 0.22
    let minSeabed = underDeckTopY - 0.6
    for (const side of [-1, 1]) {
      const px = side * postXOffset
      localPt.set(px, 0, u).applyMatrix4(pierGroup.matrixWorld)
      const seabed = min(underDeckTopY - 0.6, height(localPt.x, localPt.z) - 0.9)
      minSeabed = min(minSeabed, seabed)
      const colH = underDeckTopY - seabed
      cyl(cedar, 0.11, 0.13, colH, px, seabed + colH * 0.5, u, 8)
      pilings.push({ x: px, z: u, topY: underDeckTopY })
    }
    box(cedar, width - 0.24, 0.14, 0.18, 0, underDeckTopY - 0.08, u)
    if (minSeabed < -0.25) {
      beam(
        cedar,
        0.075,
        vec(-postXOffset, min(underDeckTopY - 0.45, WATER_LEVEL + 0.22), u),
        vec(postXOffset, min(underDeckTopY - 0.45, WATER_LEVEL + 0.22), u)
      )
    }
  }

  // Intentional perimeter mooring bollards + tip corner lanterns centered squarely inside pierGroup.
  const endBollardU = length - 0.35
  const midBollardU = startU + (endBollardU - startU) * 0.48
  const bollardX = width * 0.5 - 0.16
  const bollards = []
  const lanterns = []

  for (const [bu, hasLantern] of [
    [midBollardU, false],
    [endBollardU, true]
  ]) {
    for (const side of [-1, 1]) {
      const bx = side * bollardX
      const bollardTop = hasLantern ? deckY + 0.8 : deckY + 0.68
      const bollardH = bollardTop - (deckY - 0.24)
      cyl(cedar, 0.115, 0.13, bollardH, bx, deckY - 0.24 + bollardH * 0.5, bu, 8)
      cyl(brass, 0.132, 0.132, 0.075, bx, bollardTop + 0.02, bu, 8)
      bollards.push({ x: bx, z: bu, hasLantern })

      localPt.set(bx, deckY, bu).applyMatrix4(pierGroup.matrixWorld)
      obstacles.push({ x: localPt.x, z: localPt.z, r: 0.15, top: bollardTop + (hasLantern ? 0.45 : 0.1) })

      if (hasLantern) {
        const ly = bollardTop + 0.08
        cyl(navyCap, 0.12, 0.14, 0.075, bx, ly, bu, 6)
        cyl(navyCap, 0.022, 0.175, 0.12, bx, ly + 0.33, bu, 6)
        for (let k = 0; k < 4; k++) {
          const ka = (k * PI) / 2 + PI / 4
          cyl(dark, 0.013, 0.013, 0.24, bx + 0.115 * cos(ka), ly + 0.16, bu + 0.115 * sin(ka), 4)
        }
        lanterns.push({ x: bx, y: ly + 0.16, z: bu })
      }
    }
  }

  const pierMesh = kit.finish()
  pierMesh.userData.walkable = true
  pierGroup.add(pierMesh)

  const pierSprites = []
  const pierGlassGeo = new T.CylinderGeometry(0.1, 0.1, 0.24, 8)
  for (const l of lanterns) {
    const glass = new T.Mesh(pierGlassGeo, lanternMaterials.glass)
    glass.position.set(l.x, l.y, l.z)
    pierGroup.add(glass)

    const halo = glow(haloTexture, 0xffc668, 3.2)
    halo.position.set(l.x, l.y + 0.02, l.z)
    pierGroup.add(halo)
    pierSprites.push(halo)
  }

  return {
    group: pierGroup,
    pilings,
    bollards,
    lanterns,
    sprites: pierSprites,
    deckY,
    floor(x, z, feet) {
      const dx = x - ox,
        dz = z - oz
      const u = dx * ux + dz * uz
      if (u < -0.35 || u > length + 0.25) return -Infinity
      const v = dx * uz - dz * ux
      if (abs(v) > width * 0.5 + 0.12) return -Infinity
      const topY = u < startU ? lerp(bankY + 0.02, deckY, clamp((u + 0.35) / (startU + 0.35), 0, 1)) : deckY
      return feet >= topY - 0.72 ? topY : -Infinity
    }
  }
}

// Animated crackling campfire hearth + stylized flame cones, ember sparks & smoke plume
function createCampfires(scene, height, obstacles, haloTexture, lanternMaterials, localSprites) {
  const kit = modelKit()
  const { cyl, add } = kit
  const flames = []
  const smokePool = []
  const lights = []
  const smokeGeo = new T.IcosahedronGeometry(0.28, 1)
  const smokeMat = new T.MeshLambertMaterial({ color: 0xe6e0d8, transparent: true, opacity: 0.42, depthWrite: false })
  const emberGeo = new T.IcosahedronGeometry(0.14, 0)
  const flameMat = new T.MeshBasicMaterial({ color: 0xff9a34 })
  const innerFlameMat = new T.MeshBasicMaterial({ color: 0xffe483 })

  for (const camp of CAMPFIRE_SITES) {
    const g = height(camp.x, camp.z)
    // Stone hearth ring
    for (let i = 0; i < 11; i++) {
      const a = (i * PI * 2) / 11
      const rx = camp.x + cos(a) * 0.96,
        rz = camp.z + sin(a) * 0.96
      add(new T.DodecahedronGeometry(0.26 + 0.04 * (i % 3)), i % 2 ? 0x6f6870 : 0x877b76, rx, height(rx, rz) + 0.06, rz, 0, a)
    }
    // Charred firewood logs
    for (let i = 0; i < 3; i++) {
      const a = (i * PI) / 3 + 0.2
      kit.beam(cedar, 0.11, vec(camp.x - cos(a) * 0.52, g + 0.1, camp.z - sin(a) * 0.52), vec(camp.x + cos(a) * 0.52, g + 0.26, camp.z + sin(a) * 0.52), 7)
    }
    obstacles.push({ x: camp.x, z: camp.z, r: 1.05, top: g + 0.7 })

    // Log seating benches around hearth
    for (let b = 0; b < 3; b++) {
      const ba = (b * PI * 2) / 3 + 0.4
      const bx = camp.x + cos(ba) * 2.55,
        bz = camp.z + sin(ba) * 2.55
      const by = height(bx, bz)
      boxAtLocal(kit, [0.42, 0.34, 1.5], bx, by + 0.17, bz, ba, 0x8b5637)
      obstacles.push({ x: bx, z: bz, r: 0.48, top: by + 0.4 })
    }

    const outer = new T.Mesh(new T.ConeGeometry(0.32, 0.86, 6), flameMat)
    outer.position.set(camp.x, g + 0.45, camp.z)
    const inner = new T.Mesh(new T.ConeGeometry(0.18, 0.62, 6), innerFlameMat)
    inner.position.set(camp.x, g + 0.38, camp.z)
    const halo = glow(haloTexture, 0xffaa42, 4.4)
    halo.position.set(camp.x, g + 0.62, camp.z)
    scene.add(outer, inner, halo)
    flames.push({ outer, inner, baseY: g + 0.42, phase: camp.x * 0.17 })
    localSprites.push(halo)

    const light = new T.PointLight(0xff9c48, 2.2, 16, 1.8)
    light.position.set(camp.x, g + 1.15, camp.z)
    scene.add(light)
    lights.push({ light, base: 2.4, phase: camp.z })

    for (let s = 0; s < 7; s++) {
      const puff = new T.Mesh(s % 2 ? emberGeo : smokeGeo, s % 2 ? lanternMaterials.glass : smokeMat)
      scene.add(puff)
      smokePool.push({ mesh: puff, x: camp.x, y: g + 0.6, z: camp.z, seed: s * 0.87 + camp.x, ember: s % 2 === 1 })
    }
  }
  scene.add(kit.finish())

  // Chimney smoke plumes above cozy cottages
  for (const [cx, cz] of [
    [-11.5, 59],
    [LAGOON_COTTAGE_SITE.x, LAGOON_COTTAGE_SITE.z],
    [ORCHARD_COTTAGE_SITE.x, ORCHARD_COTTAGE_SITE.z]
  ]) {
    const cy = height(cx, cz) + 5.2
    for (let s = 0; s < 5; s++) {
      const puff = new T.Mesh(smokeGeo, smokeMat)
      scene.add(puff)
      smokePool.push({ mesh: puff, x: cx + 1.1, y: cy, z: cz - 0.6, seed: s * 1.13 + cz, chimney: true })
    }
  }

  return (time, daylight) => {
    for (const f of flames) {
      const pulse = 0.88 + 0.22 * sin(time * 9.3 + f.phase) + 0.1 * cos(time * 16.7 + f.phase)
      f.outer.scale.set(0.95 + 0.1 * sin(time * 12 + f.phase), pulse, 0.95 + 0.1 * cos(time * 11 + f.phase))
      f.inner.scale.set(0.9, pulse * 1.06, 0.9)
      f.outer.rotation.y = time * 1.8 + f.phase
    }
    for (const l of lights) {
      l.light.intensity = (1.6 + 2.2 * (1 - daylight)) * (0.85 + 0.22 * sin(time * 11 + l.phase))
    }
    for (const p of smokePool) {
      const cycle = ((time * (p.chimney ? 0.22 : 0.42) + p.seed) % 1)
      const rise = cycle * (p.chimney ? 4.4 : 3.6)
      p.mesh.position.set(
        p.x + sin(time * 1.5 + p.seed) * 0.28 * cycle,
        p.y + rise,
        p.z + cos(time * 1.2 + p.seed) * 0.22 * cycle
      )
      const s = p.ember ? (1 - cycle) * 0.55 : (0.55 + cycle * 1.2)
      p.mesh.scale.setScalar(s)
    }
  }
}

function boxAtLocal(kit, [w, h, d], x, y, z, angle, color) {
  kit.box(color, w, h, d, x, y, z, 0, angle)
}

// Bustling Starlight Lagoon Seaside Boardwalk, Market Nook, Lantern Islet Pavilion, String Lights & Bunting
function buildLagoonDestination(scene, height, obstacles, lanternMaterials, haloTexture, localSprites) {
  const kit = modelKit()
  const { box, cyl, beam, add } = kit
  const fabrics = [0x217a85, 0xf27d42, 0xf7e3b3, 0x3b6088]

  // 1) Seaside Northern Timber Boardwalk (linking West end, North Pier, Lagoon Cottage, and East Pier)
  const deckSurfY = 1.49
  const bwPlanks = 62
  for (let i = 0; i < bwPlanks; i++) {
    const x = lerp(84, 128, (i + 0.5) / bwPlanks)
    box(i % 2 ? 0xa36841 : 0x915b38, 0.62, 0.14, 3.8, x, deckSurfY - 0.07, 68.5)
  }
  for (const bz of [66.68, 70.32]) box(cedar, 44.2, 0.18, 0.18, 106, deckSurfY - 0.12, bz)

  // 2) 3 Cozy Seaside Market Stalls along z = 65.8 (terracotta/teal/cream striped awnings, crates & glowing jars)
  for (const [idx, sx] of [
    [0, 94.5],
    [1, 106],
    [2, 117.5]
  ]) {
    const y = height(sx, 65.2)
    box(cedar, 3.4, 0.9, 1.35, sx, y + 0.45, 65.2)
    box(0xce9664, 3.55, 0.1, 1.5, sx, y + 0.94, 65.2)
    for (const px of [-1.62, 1.62]) {
      for (const pz of [-0.58, 0.65]) {
        cyl(cedar, 0.07, 0.08, 2.35, sx + px, y + 1.18, 65.2 + pz, 6)
      }
    }
    // Striped fabric stall canopy
    for (let s = 0; s < 5; s++) {
      box(s % 2 ? 0xfff0cf : fabrics[idx % fabrics.length], 0.72, 0.07, 2.05, sx - 1.44 + s * 0.72, y + 2.36, 65.28, -0.22, 0)
    }
    // Goods crates, barrels & glowing honey jars
    box(0xb67a48, 0.56, 0.42, 0.44, sx - 0.95, y + 1.2, 65.18)
    box(0xd78f56, 0.48, 0.36, 0.42, sx + 0.88, y + 1.16, 65.25)
    cyl(clay, 0.19, 0.23, 0.32, sx - 0.15, y + 1.15, 65.2, 8)
    const jar = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.22, 8), lanternMaterials.glass)
    jar.position.set(sx + 0.28, y + 1.12, 65.25)
    scene.add(jar)
    const jarHalo = glow(haloTexture, 0xffbe5b, 2.1)
    jarHalo.position.set(sx + 0.28, y + 1.22, 65.25)
    scene.add(jarHalo)
    localSprites.push(jarHalo)
    obstacles.push({ x: sx, z: 65.2, r: 1.55, top: y + 2.6 })
  }

  // 3) Cafe Tables, Benches, Stacked Barrels & Striped Beach Loungers with Parasols along Starlight Lagoon Beach
  for (const [cx, cz] of [
    [98, 69.2],
    [113, 69.2],
    [101.5, 95.5],
    [110.5, 95.5]
  ]) {
    const ty = max(height(cx, cz), cx >= 84 && cx <= 128 && abs(cz - 68.5) <= 2 ? deckSurfY : -9)
    cyl(cedar, 0.08, 0.11, 0.72, cx, ty + 0.36, cz, 7)
    cyl(0xb97e4c, 0.56, 0.56, 0.08, cx, ty + 0.74, cz, 10)
    const tLamp = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.16, 7), lanternMaterials.glass)
    tLamp.position.set(cx, ty + 0.87, cz)
    scene.add(tLamp)
    const tHalo = glow(haloTexture, 0xffcb70, 1.8)
    tHalo.position.set(cx, ty + 0.92, cz)
    scene.add(tHalo)
    localSprites.push(tHalo)
    obstacles.push({ x: cx, z: cz, r: 0.6, top: ty + 1.0 })
  }
  for (const [lx, lz, rot] of [
    [80, 74, -0.38],
    [131, 74.5, 0.42]
  ]) {
    const y = height(lx, lz)
    box(white, 0.72, 0.12, 1.75, lx, y + 0.24, lz, 0, rot)
    box(0x2a7f86, 0.64, 0.1, 1.65, lx, y + 0.32, lz, 0, rot)
    cyl(cedar, 0.04, 0.045, 2.2, lx + 0.65, y + 1.1, lz - 0.3, 6)
    cyl(0xf3763c, 0.05, 1.25, 0.45, lx + 0.65, y + 2.1, lz - 0.3, 8)
    obstacles.push({ x: lx, z: lz, r: 0.9, top: y + 2.3 })
  }

  // Harbor Cargo Barrels & Crates grounded squarely on Lagoon Piers
  for (const [bx, bz, y] of [
    [88.6, 73.8, 1.05],
    [89.4, 73.9, 1.05],
    [122.7, 74.9, 1.05]
  ]) {
    cyl(0x884c33, 0.26, 0.28, 0.64, bx, y + 0.32, bz, 9)
    cyl(dark, 0.275, 0.275, 0.05, bx, y + 0.5, bz, 9)
    cyl(dark, 0.275, 0.275, 0.05, bx, y + 0.16, bz, 9)
    obstacles.push({ x: bx, z: bz, r: 0.34, top: y + 0.7 })
  }

  // 4) Central Lantern Islet Octagonal Tea Pavilion (`LANTERN_ISLET_SITE` = 106, 98, y=2.05)
  const ix = LANTERN_ISLET_SITE.x,
    iz = LANTERN_ISLET_SITE.z,
    iy = height(ix, iz)
  const deckLvl = iy + 0.22
  cyl(bridgeTrimStone, 5.4, 5.75, 0.56, ix, iy + 0.04, iz, 8)
  cyl(0xa86b42, 4.95, 5.1, 0.14, ix, deckLvl - 0.04, iz, 8)
  cyl(brass, 0.75, 0.85, 0.08, ix, deckLvl + 0.04, iz, 10)
  for (let p = 0; p < 8; p++) {
    const a = (p * PI) / 4 + PI / 8
    const px = ix + cos(a) * 4.25,
      pz = iz + sin(a) * 4.25
    cyl(cedar, 0.14, 0.16, 3.15, px, deckLvl + 1.56, pz, 8)
    obstacles.push({ x: px, z: pz, r: 0.22, top: deckLvl + 3.4 })
    // Eave hanging paper lantern at each octagonal corner
    const hlx = ix + cos(a) * 4.65,
      hlz = iz + sin(a) * 4.65
    cyl(dark, 0.015, 0.015, 0.34, hlx, deckLvl + 2.86, hlz, 4)
    const pLantern = new T.Mesh(new T.SphereGeometry(0.19, 8, 6), lanternMaterials.glass)
    pLantern.scale.set(1, 1.32, 1)
    pLantern.position.set(hlx, deckLvl + 2.62, hlz)
    scene.add(pLantern)
    const pHalo = glow(haloTexture, 0xffc668, 3.0)
    pHalo.position.set(hlx, deckLvl + 2.62, hlz)
    scene.add(pHalo)
    localSprites.push(pHalo)
  }
  cyl(cedar, 4.5, 5.2, 0.24, ix, deckLvl + 3.18, iz, 8)
  cyl(clay, 0.35, 5.55, 1.85, ix, deckLvl + 4.18, iz, 8)
  cyl(brass, 0.05, 0.36, 0.65, ix, deckLvl + 5.28, iz, 8)

  // 5) Hanging Warm String Lights & Waving Bunting anchored across Lagoon Harbor & Pier Posts
  const buntingTriangles = []
  const buntingColors = [0xf27d42, 0xffe484, 0x26898d, 0xf25b57]
  const strandPosts = [
    [85.5, 67.2],
    [95, 67.2],
    [106, 67.2],
    [117, 67.2],
    [126.5, 67.2]
  ]
  for (const [px, pz] of strandPosts) {
    const py = deckSurfY
    cyl(cedar, 0.09, 0.11, 3.1, px, py + 1.55, pz, 7)
    obstacles.push({ x: px, z: pz, r: 0.14, top: py + 3.1 })
  }
  for (let i = 0; i < strandPosts.length - 1; i++) {
    const [ax, az] = strandPosts[i],
      [bx, bz] = strandPosts[i + 1]
    const topY = deckSurfY + 2.98
    const pts = 9
    let prev
    for (let k = 0; k <= pts; k++) {
      const f = k / pts
      const x = lerp(ax, bx, f),
        z = lerp(az, bz, f)
      const y = topY - sin(f * PI) * 0.56
      const p = vec(x, y, z)
      if (prev) beam(dark, 0.014, prev, p, 4)
      prev = p
      if (k > 0 && k < pts) {
        if (k % 2 === 1) {
          const bulb = new T.Mesh(new T.SphereGeometry(0.068, 6, 5), lanternMaterials.glass)
          bulb.position.set(x, y - 0.08, z)
          scene.add(bulb)
          const bHalo = glow(haloTexture, 0xffcc6a, 1.55)
          bHalo.position.set(x, y - 0.08, z)
          scene.add(bHalo)
          localSprites.push(bHalo)
        }
        buntingTriangles.push({ x, y, z, color: buntingColors[(i + k) % buntingColors.length], phase: x * 0.5 })
      }
    }
  }
  const flagGeo = new T.BufferGeometry()
  const flagVerts = new Float32Array(buntingTriangles.length * 9)
  const flagCols = new Float32Array(buntingTriangles.length * 9)
  const fc = new T.Color()
  for (let i = 0; i < buntingTriangles.length; i++) {
    fc.setHex(buntingTriangles[i].color)
    for (let k = 0; k < 3; k++) fc.toArray(flagCols, i * 9 + k * 3)
  }
  flagGeo.setAttribute('position', new T.BufferAttribute(flagVerts, 3).setUsage(T.DynamicDrawUsage))
  flagGeo.setAttribute('color', new T.BufferAttribute(flagCols, 3))
  const buntingMesh = new T.Mesh(flagGeo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  buntingMesh.frustumCulled = false
  scene.add(buntingMesh)

  scene.add(kit.finish())

  const updateBunting = (time) => {
    const attr = flagGeo.attributes.position
    for (let i = 0; i < buntingTriangles.length; i++) {
      const b = buntingTriangles[i]
      const flutter = sin(time * 3.8 + b.phase) * 0.11
      const base = i * 9
      attr.array[base + 0] = b.x - 0.16; attr.array[base + 1] = b.y; attr.array[base + 2] = b.z
      attr.array[base + 3] = b.x + 0.16; attr.array[base + 4] = b.y; attr.array[base + 5] = b.z
      attr.array[base + 6] = b.x + flutter * 0.4; attr.array[base + 7] = b.y - 0.34; attr.array[base + 8] = b.z + 0.1 + flutter
    }
    attr.needsUpdate = true
    flagGeo.computeVertexNormals()
  }

  return {
    update: updateBunting,
    floor(x, z, feet) {
      let best = -Infinity
      if (x >= 83.8 && x <= 128.2 && abs(z - 68.5) <= 2.05) {
        if (feet >= deckSurfY - 0.72) best = max(best, deckSurfY)
      }
      if (hypot(x - ix, z - iz) <= 5.25) {
        if (feet >= deckLvl - 0.72) best = max(best, deckLvl)
      }
      return best
    }
  }
}

// Reflective Blossom Pond & Orchard Pond + Blossom Shrine + Farmstead Wishing Well + Sea Arch + Pinecrest Camp!
function buildRegionalStoryProps(scene, height, obstacles, lanternMaterials, haloTexture, localSprites) {
  const kit = modelKit()
  const { box, cyl, beam, add } = kit

  // Helper: Styled tranquil reflective pond water + flat border stones + swaying reeds + lily pads
  const reedBlades = []
  const reedCols = []
  for (const pond of [BLOSSOM_POND, ORCHARD_POND]) {
    const waterMesh = new T.Mesh(
      new T.CircleGeometry(1, 28).rotateX(-PI / 2),
      new T.MeshLambertMaterial({ color: 0x26929b, transparent: true, opacity: 0.86 })
    )
    waterMesh.position.set(pond.x, pond.waterY, pond.z)
    waterMesh.scale.set(pond.rx, 1, pond.rz)
    waterMesh.receiveShadow = true
    scene.add(waterMesh)

    // Smooth bank boulders & cattail reed clumps cleanly anchored along shoreline
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16
      const rx = pond.x + cos(a) * pond.rx * (0.94 + 0.08 * sin(i * 3))
      const rz = pond.z + sin(a) * pond.rz * (0.94 + 0.08 * cos(i * 2))
      const ry = max(pond.waterY - 0.15, height(rx, rz))
      if (i % 2 === 0) add(new T.DodecahedronGeometry(0.45 + 0.15 * (i % 3)), 0x7c7474, rx, ry - 0.08, rz, 0, a)
      if (i % 3 === 0) {
        for (let r = 0; r < 5; r++) {
          const bx = rx + cos(r * 1.4) * 0.35,
            bz = rz + sin(r * 1.4) * 0.35
          const h = 0.85 + 0.35 * (r % 2)
          reedBlades.push({ x: bx, y: ry - 0.1, z: bz, h, phase: bx * 0.3 + bz * 0.2 })
        }
      }
    }
    // Floating lily pads & lotus blossoms
    for (let l = 0; l < 11; l++) {
      const la = l * 2.1,
        lr = 0.35 + (l % 4) * 0.15
      const lx = pond.x + cos(la) * pond.rx * lr,
        lz = pond.z + sin(la) * pond.rz * lr
      cyl(0x4c9e4e, 0.34, 0.34, 0.03, lx, pond.waterY + 0.015, lz, 9)
      if (l % 3 === 0) add(new T.DodecahedronGeometry(0.11), 0xffb3cc, lx + 0.08, pond.waterY + 0.07, lz)
    }
  }

  // Blossom Terrace Cozy Torii Gate & Tea Pavilion (`154, -40`)
  const { x: bx, z: bz, angle: ba } = BLOSSOM_SHRINE_SITE
  const by = height(bx, bz)
  for (const s of [-1, 1]) {
    const px = bx + cos(ba) * s * 1.9,
      pz = bz + sin(ba) * s * 1.9
    cyl(0xc84830, 0.22, 0.26, 4.1, px, by + 2.0, pz, 9)
    cyl(dark, 0.27, 0.29, 0.35, px, by + 0.12, pz, 9)
    obstacles.push({ x: px, z: pz, r: 0.32, top: by + 4.2 })
  }
  box(0xd94e32, 5.4, 0.26, 0.38, bx, by + 3.95, bz, 0, ba)
  box(dark, 5.8, 0.2, 0.48, bx, by + 4.18, bz, 0, ba)
  box(0xc84830, 4.3, 0.22, 0.3, bx, by + 3.25, bz, 0, ba)
  for (const [lx, lz] of [
    [bx - 4.5, bz + 3.2],
    [bx + 4.5, bz - 2.6],
    [161, -43]
  ]) {
    const ly = height(lx, lz)
    box(bridgeTrimStone, 0.48, 0.72, 0.48, lx, ly + 0.32, lz)
    cyl(bridgeCopingStone, 0.22, 0.26, 0.56, lx, ly + 0.88, lz, 6)
    const sl = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.22, 6), lanternMaterials.glass)
    sl.position.set(lx, ly + 1.24, lz)
    scene.add(sl)
    const sh = glow(haloTexture, 0xffc668, 2.5)
    sh.position.set(lx, ly + 1.26, lz)
    scene.add(sh)
    localSprites.push(sh)
    cyl(bridgeShadowStone, 0.04, 0.34, 0.24, lx, ly + 1.44, lz, 6)
    obstacles.push({ x: lx, z: lz, r: 0.35, top: ly + 1.6 })
  }

  // Sunlit Orchard Farmstead Cottage + Wishing Well + Hay Bales + Wheelbarrow
  cottage(scene, height, obstacles, ORCHARD_COTTAGE_SITE.x, ORCHARD_COTTAGE_SITE.z, ORCHARD_COTTAGE_SITE.angle, 0x2c6e78, 0xffedd0, () => {}, 0.12)
  const wx = 44,
    wz = -118,
    wy = height(wx, wz)
  cyl(bridgeTrimStone, 0.95, 1.05, 0.92, wx, wy + 0.42, wz, 12)
  cyl(dark, 0.78, 0.78, 0.93, wx, wy + 0.43, wz, 12)
  for (const s of [-1, 1]) box(cedar, 0.16, 1.85, 0.16, wx + s * 0.86, wy + 1.55, wz)
  box(clay, 2.3, 0.12, 1.45, wx - 0.5, wy + 2.65, wz, 0, 0, 0.42)
  box(clay, 2.3, 0.12, 1.45, wx + 0.5, wy + 2.65, wz, 0, 0, -0.42)
  obstacles.push({ x: wx, z: wz, r: 1.12, top: wy + 2.9 })
  for (const [hx, hz, hyaw, lift] of [
    [47.5, -124.5, 0.35, 0.42],
    [49.2, -123.8, -0.4, 0.42],
    [48.3, -124.1, 0.1, 1.05]
  ]) {
    const gY = height(hx, hz)
    cyl(0xe6be56, 0.58, 0.58, 0.85, hx, gY + lift, hz, 10, PI / 2, hyaw)
    obstacles.push({ x: hx, z: hz, r: 0.68, top: gY + 1.0 })
  }

  // Emerald Tidepool Sculpted Natural Rock Sea Arch (`-124, 131`) with sturdy buttress legs
  const { x: ax, z: az, angle: aa } = SEA_ARCH_SITE
  for (let i = 0; i <= 16; i++) {
    const f = i / 16
    const ang = f * PI
    const spanR = 11.8
    const lx = cos(ang) * spanR,
      ly = sin(ang) * 10.6 - 1.4
    const rx = ax + lx * cos(aa),
      rz = az - lx * sin(aa)
    const archCurve = 1 - sin(ang)
    const blockR = 1.65 + 1.25 * archCurve + 0.35 * sin(i * 2.1)
    add(new T.DodecahedronGeometry(blockR), i % 2 ? 0x625e6f : 0x7a7174, rx, ly, rz, i * 0.4, f * 2)
    if (f < 0.2 || f > 0.8) obstacles.push({ x: rx, z: rz, r: blockR * 0.85, top: 8 })
  }

  // Pinecrest Camp Canvas Explorer Tents & Telescope Observatory Deck props (`-68, -148`, `-60, -158`)
  for (const [tx, tz, trot, tint] of [
    [-72, -144, 0.55, 0xffe5b8],
    [-64, -144, -0.45, 0x56a3a6]
  ]) {
    const ty = height(tx, tz)
    const prism = new T.ConeGeometry(1.95, 2.35, 4)
    prism.rotateY(PI / 4)
    add(prism, tint, tx, ty + 1.15, tz, 0, trot)
    box(dark, 0.9, 1.35, 0.08, tx + sin(trot) * 1.15, ty + 0.65, tz + cos(trot) * 1.15, 0, trot)
    const tLamp = new T.Mesh(new T.SphereGeometry(0.16, 6, 5), lanternMaterials.glass)
    tLamp.position.set(tx, ty + 0.42, tz)
    scene.add(tLamp)
    obstacles.push({ x: tx, z: tz, r: 1.65, top: ty + 2.4 })
  }
  // Brass Tripod Spyglass Telescope on Observatory Overlook Deck (`OBSERVATORY_DECK_SPEC`)
  const ox = OBSERVATORY_DECK_SPEC.x + sin(OBSERVATORY_DECK_SPEC.yaw) * (OBSERVATORY_DECK_SPEC.length - 1.6)
  const oz = OBSERVATORY_DECK_SPEC.z - cos(OBSERVATORY_DECK_SPEC.yaw) * (OBSERVATORY_DECK_SPEC.length - 1.6)
  const oy = OBSERVATORY_DECK_SPEC.level
  for (let t = 0; t < 3; t++) {
    const ta = (t * TAU) / 3
    beam(cedar, 0.04, vec(ox + cos(ta) * 0.45, oy, oz + sin(ta) * 0.45), vec(ox, oy + 1.18, oz), 6)
  }
  beam(brass, 0.09, vec(ox - sin(OBSERVATORY_DECK_SPEC.yaw) * 0.35, oy + 1.12, oz + cos(OBSERVATORY_DECK_SPEC.yaw) * 0.35), vec(ox + sin(OBSERVATORY_DECK_SPEC.yaw) * 0.72, oy + 1.38, oz - cos(OBSERVATORY_DECK_SPEC.yaw) * 0.72), 8)
  obstacles.push({ x: ox, z: oz, r: 0.52, top: oy + 1.5 })

  scene.add(kit.finish())

  // Instanced swaying reed grass around both freshwater ponds
  if (reedBlades.length) {
    const rPos = []
    for (const r of reedBlades) {
      rPos.push(r.x - 0.05, r.y, r.z, r.x + 0.05, r.y, r.z, r.x, r.y + r.h, r.z)
      reedCols.push(0.24, 0.42, 0.28, 0.24, 0.42, 0.28, 0.48, 0.65, 0.34)
    }
    const rGeo = new T.BufferGeometry()
    rGeo.setAttribute('position', new T.Float32BufferAttribute(rPos, 3).setUsage(T.DynamicDrawUsage))
    rGeo.setAttribute('color', new T.Float32BufferAttribute(reedCols, 3))
    rGeo.computeVertexNormals()
    const reeds = new T.Mesh(rGeo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    scene.add(reeds)
    return (time) => {
      const a = rGeo.attributes.position.array
      for (let i = 0; i < reedBlades.length; i++) {
        const rb = reedBlades[i]
        const sway = sin(time * 2.1 + rb.phase) * 0.16
        a[i * 9 + 6] = rb.x + sway
        a[i * 9 + 8] = rb.z + sway * 0.4
      }
      rGeo.attributes.position.needsUpdate = true
    }
  }
  return () => {}
}
// High panoramic gliding launch deck overlooking scenic capes & straits.
function glideOverlookDeck(scene, height, obstacles, spec, lampCenters) {
  const { x: ox, z: oz, yaw, length, width, level } = spec
  const ux = sin(yaw),
    uz = -cos(yaw)
  const angle = Math.atan2(ux, uz)
  const vx = cos(angle),
    vz = -sin(angle)
  const kit = modelKit()
  const { box, cyl, beam } = kit
  const planks = [0xb67443, 0xa36842, 0xc18350, 0xb57344]

  const count = 24
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count
    box(planks[i % 4], width, 0.16, 0.43, ox + ux * u, level - 0.08, oz + uz * u, 0, angle)
  }
  for (const side of [-1, 1]) {
    const sx = vx * side * (width * 0.5 - 0.16),
      sz = vz * side * (width * 0.5 - 0.16)
    box(cedar, 0.22, 0.28, length, ox + ux * length * 0.5 + sx, level - 0.26, oz + uz * length * 0.5 + sz, 0, angle)
    for (let u = 1.2; u <= length - 0.4; u += 3.2) {
      const px = ox + ux * u + sx,
        pz = oz + uz * u + sz
      const gY = height(px, pz) - 0.5
      const colH = level - gY
      cyl(cedar, 0.12, 0.15, colH, px, gY + colH * 0.5, pz, 8)
      cyl(navyCap, 0.08, 0.1, 0.96, px, level + 0.45, pz, 8)
      cyl(brass, 0.095, 0.095, 0.08, px, level + 0.95, pz, 8)
    }
    const tx = ox + ux * (length - 0.5) + sx,
      tz = oz + uz * (length - 0.5) + sz
    cyl(0xfff1c4, 0.11, 0.11, 0.26, tx, level + 1.09, tz, 6)
    cyl(navyCap, 0.02, 0.18, 0.13, tx, level + 1.28, tz, 6)
    lampCenters.push(vec(tx, level + 1.09, tz))
    beam(
      cedar,
      0.13,
      vec(ox + ux * 3.5 + sx * 0.85, height(ox + ux * 3.5, oz + uz * 3.5) - 0.4, oz + uz * 3.5 + sz * 0.85),
      vec(ox + ux * (length - 1.2) + sx, level - 0.25, oz + uz * (length - 1.2) + sz)
    )
  }

  const mesh = kit.finish()
  mesh.userData.walkable = true
  scene.add(mesh)

  return function floor(x, z, feet) {
    const dx = x - ox,
      dz = z - oz
    const u = dx * ux + dz * uz
    if (u < -0.4 || u > length + 0.2) return -Infinity
    const v = dx * vx + dz * vz
    if (abs(v) > width * 0.5 + 0.1) return -Infinity
    return feet >= level - 0.72 ? level : -Infinity
  }
}

export function createLandmarks(scene, height, obstacles) {
  // All windows share one draw and a second, soft glow pass after dusk.
  const panes = modelKit(),
    centers = [],
    lampCenters = [],
    floors = [],
    piers = [],
    bridges = [],
    localSprites = []
  const lanternGlassMat = new T.MeshBasicMaterial({ color: 0xffe69c })
  const haloTexture = radialTexture()
  const windows = (w, h, p, angle, tilt) => {
    panes.box(0xffffff, w, h, 0.04, p.x, p.y, p.z, tilt, angle)
    centers.push(p.clone().add(vec(sin(angle) * 0.22, 0, cos(angle) * 0.22)))
  }
  const home = cottage(scene, height, obstacles, -11.5, 59, 2.93, sea, white, windows)
  const left = cottage(scene, height, obstacles, 58, -14, 2.78, indigo, 0xffd89a, windows)
  const right = cottage(scene, height, obstacles, 61, -21, -1.47, 0x258583, white, windows, 0.87)
  cottage(
    scene,
    height,
    obstacles,
    LAGOON_COTTAGE_SITE.x,
    LAGOON_COTTAGE_SITE.z,
    LAGOON_COTTAGE_SITE.angle,
    0x258583,
    0xffefd2,
    windows,
    0.35
  )
  const flutter = clotheslines(scene, height, obstacles, home, left, right)
  const wheels = [
    windmill(scene, height, obstacles, -43, -51.5, windows, 0.94),
    windmill(scene, height, obstacles, HIGH_WINDMILL_SITE.x, HIGH_WINDMILL_SITE.z, windows, 1.38)
  ]
  arch(scene, height, obstacles, 24, -44, -0.65)
  for (const a of GROVE_ARCHES) arch(scene, height, obstacles, a.x, a.z, a.angle)
  for (const spec of BRIDGE_SPECS) {
    const b = stoneBridge(scene, height, obstacles, spec, { glass: lanternGlassMat }, haloTexture)
    bridges.push(b)
    floors.push(b.floor)
    localSprites.push(...b.sprites)
  }
  for (const spec of PIER_SPECS) {
    const p = woodenPier(scene, height, obstacles, spec, { glass: lanternGlassMat }, haloTexture)
    piers.push(p)
    floors.push(p.floor)
    localSprites.push(...p.sprites)
  }
  for (const deck of [GLIDE_DECK_SPEC, TIDEPOOL_DECK_SPEC, OBSERVATORY_DECK_SPEC]) {
    floors.push(glideOverlookDeck(scene, height, obstacles, deck, lampCenters))
  }
  const updateLagoon = buildLagoonDestination(scene, height, obstacles, { glass: lanternGlassMat }, haloTexture, localSprites)
  floors.push(updateLagoon.floor)
  const updateCampfires = createCampfires(scene, height, obstacles, haloTexture, { glass: lanternGlassMat }, localSprites)
  const updateReeds = buildRegionalStoryProps(scene, height, obstacles, { glass: lanternGlassMat }, haloTexture, localSprites)

  const glow = new T.Points(
    new T.BufferGeometry().setFromPoints(centers),
    new T.PointsMaterial({
      color: 0xff9945,
      size: 6.7,
      map: haloTexture,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false
    })
  )
  const beaconGlow = new T.Points(
    new T.BufferGeometry().setFromPoints(lampCenters),
    new T.PointsMaterial({
      color: 0xffc668,
      size: 4.5,
      map: haloTexture,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false
    })
  )
  const glass = panes.finish()
  glass.material = new T.MeshBasicMaterial()
  glass.castShadow = false
  scene.add(glass, glow, beaconGlow)
  const daylightColor = new T.Color(0x354658),
    nightColor = new T.Color(0xffbc63),
    lanternDayColor = new T.Color(0xd2bfa0),
    lanternNightColor = new T.Color(0xffe59b)
  return {
    piers,
    bridges,
    floor(x, z, feet = 0) {
      let best = -Infinity
      for (const fn of floors) best = max(best, fn(x, z, feet))
      return best
    },
    update(time, daylight) {
      for (let i = 0; i < wheels.length; i++) {
        wheels[i].rotation.z = time * (0.36 + i * 0.08) + sin(time * 0.51 + i) * 0.05
      }
      flutter(time)
      updateLagoon.update(time)
      updateCampfires(time, daylight)
      updateReeds(time)
      glass.material.color.copy(nightColor).lerp(daylightColor, daylight)
      lanternGlassMat.color.copy(lanternNightColor).lerp(lanternDayColor, daylight * 0.85)
      glow.visible = beaconGlow.visible = daylight < 0.98
      glow.material.opacity = 0.53 * (1 - daylight)
      beaconGlow.material.opacity = 0.85 * (1 - daylight)
      const haloAlpha = 0.82 * (1 - daylight * 0.92)
      for (const sp of localSprites) {
        sp.visible = daylight < 0.98
        sp.material.opacity = haloAlpha
      }
    }
  }
}
