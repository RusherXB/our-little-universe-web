import * as T from 'three'
import { modelKit, radialTexture, glow } from './beacon.js'
import {
  BRIDGE_SPECS,
  PIER_SPECS,
  GLIDE_DECK_SPEC,
  GROVE_ARCHES,
  HIGH_WINDMILL_SITE,
  LAGOON_COTTAGE_SITE,
  WATER_LEVEL
} from './island.js'

const { sin, cos, PI, hypot, max, min, abs } = Math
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

  const startY = heightFn(ax, az) + 0.08
  const endY = heightFn(bx, bz) + 0.08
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

// Cohesive stylized stone arch bridge with continuous flagstone UVs, arched parapet walls,
// barrel vault soffit, deeply grounded narrow abutments, and 4 matching corner lantern pillars.
function stoneBridge(scene, height, obstacles, spec, lanternMaterials, haloTexture) {
  const { ax, az, bx, bz, width, archRise } = spec
  const span = hypot(bx - ax, bz - az)
  const ux = (bx - ax) / span,
    uz = (bz - az) / span
  const angle = Math.atan2(ux, uz)

  const bridgeGroup = new T.Group()
  bridgeGroup.name = `Bridge_${spec.id}`
  bridgeGroup.position.set(ax, 0, az)
  bridgeGroup.rotation.y = angle
  scene.add(bridgeGroup)

  const startY = height(ax, az) + 0.08
  const endY = height(bx, bz) + 0.08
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

  // 1) Continuous sculpted stone-paver walkway deck (UV-mapped, zero flat striped quads).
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
    deckPos.push(-deckHalfW, y, u, 0, y + 0.022, u, deckHalfW, y, u)
    deckUv.push(0, vCoord, 0.5, vCoord, 1, vCoord)
    deckCol.push(0.91, 0.9, 0.89, 1.0, 1.0, 0.99, 0.91, 0.9, 0.89)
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

  // 2) Continuous sculpted arch spandrels, barrel vault soffit, parapets & narrow grounded abutments.
  const kit = modelKit()
  const { box, cyl } = kit
  const wallHalfX = width * 0.5 - 0.16
  const parapetH = 0.5
  const archThickness = 0.62

  // Deeply grounded narrow shoreline abutment cheeks flush under parapet walls (zero sticking-out aprons).
  for (const [endU, baseY] of [
    [-0.95, min(startY, shoreY0)],
    [span + 0.95, min(endY, shoreY1)]
  ]) {
    const subBottom = baseY - 2.6
    const totalH = (endU < 0 ? startY : endY) - subBottom
    box(bridgeShadowStone, width - 0.08, totalH, 1.9, 0, subBottom + totalH * 0.5 - 0.05, endU)
    for (const side of [-1, 1]) {
      box(bridgeTrimStone, 0.34, totalH + 0.35, 2.2, side * wallHalfX, subBottom + (totalH + 0.35) * 0.5, endU)
    }
  }

  for (let i = 0; i < segs; i++) {
    const u0 = lerp(uMin, uMax, i / segs),
      u1 = lerp(uMin, uMax, (i + 1) / segs),
      uc = (u0 + u1) * 0.5
    const y0 = deckYAtU(u0),
      y1 = deckYAtU(u1),
      yc = (y0 + y1) * 0.5
    const du = u1 - u0
    const slope = Math.atan2(y1 - y0, du)
    const segLen = du / cos(slope) + 0.04

    const spanT = clamp(uc / span, 0, 1)
    const vaultDrop = archThickness + 0.72 * (1 - 4 * spanT * (1 - spanT)) * (uc > 0 && uc < span ? 1 : 0.3)
    box(bridgeShadowStone, width - 0.3, vaultDrop, segLen, 0, yc - vaultDrop * 0.5 - 0.03, uc, -slope, 0)

    if (uc >= -0.45 && uc <= span + 0.45) {
      for (const side of [-1, 1]) {
        const sx = side * wallHalfX
        box(bridgeTrimStone, 0.3, parapetH, segLen, sx, yc + parapetH * 0.5 - 0.04, uc, -slope, 0)
        box(bridgeCopingStone, 0.38, 0.1, segLen + 0.01, sx, yc + parapetH - 0.01, uc, -slope, 0)
        box(bridgeCopingStone, 0.09, 0.16, segLen, sx + side * 0.16, yc - 0.09, uc, -slope, 0)
      }
    }
  }

  // Carved keystone medallion on outer faces at mid-span + intermediate buttress pilasters.
  for (const frac of [0.25, 0.5, 0.75]) {
    const u = span * frac
    const yc = deckYAtU(u)
    for (const side of [-1, 1]) {
      const sx = side * wallHalfX
      box(bridgeCopingStone, 0.42, parapetH + 0.24, 0.42, sx, yc + parapetH * 0.5 - 0.02, u)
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

  for (let i = 1; i < 8; i++) {
    const u = (span * i) / 8
    const yc = deckYAtU(u)
    for (const side of [-1, 1]) {
      localVec.set(side * (wallHalfX + 0.04), yc, u).applyMatrix4(bridgeGroup.matrixWorld)
      obstacles.push({ x: localVec.x, z: localVec.z, r: 0.22, top: yc + parapetH })
    }
  }

  return {
    group: bridgeGroup,
    lanterns: cornerLanternAnchors,
    sprites: bridgeSprites,
    floor: (x, z, feet) => getBridgeSurfaceHeight(spec, height, x, z, feet)
  }
}

// Walkable weathered wooden pier where every plank, under-deck piling, corner bollard,
// lantern mesh, and halo Sprite are built cleanly inside the pier's local THREE.Group.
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
  const startU = 1.9
  const rampSlope = Math.atan2(deckY - bankY, startU)
  const rampSpan = hypot(startU, deckY - bankY)

  box(cedar, width + 0.1, 0.9, 0.45, 0, bankY - 0.35, -0.05)
  box(0x9b623f, width, 0.15, rampSpan + 0.25, 0, (bankY + deckY) * 0.5 - 0.075, startU * 0.5, -rampSlope, 0)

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
      if (u < -0.3 || u > length + 0.25) return -Infinity
      const v = dx * uz - dz * ux
      if (abs(v) > width * 0.5 + 0.12) return -Infinity
      const topY = u < startU ? lerp(bankY, deckY, clamp(u / startU, 0, 1)) : deckY
      return feet >= topY - 0.72 ? topY : -Infinity
    }
  }
}

// High panoramic gliding launch deck on Misty Crag Overlook facing the lighthouse & sunset strait.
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
  floors.push(glideOverlookDeck(scene, height, obstacles, GLIDE_DECK_SPEC, lampCenters))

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
