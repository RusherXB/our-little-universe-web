import * as T from 'three'
import { createHinterland } from './hinterland.js'
import { createSanctuaries } from './sanctuaries.js'
import { createWaterscape } from './waterscape.js'
import { finishTimber, plank, cord, rail, timberBridge, buildStairs, promenade } from './joinery.js'
import { surface } from './surfaces.js'
import { modelKit, radialTexture, glow } from './beacon.js'
import { spawnPropInstances, updatePropLanternGlass } from './propsLoader.js'
import {
  VILLAGE, VALLEY_MILLS, DECKS,
  BRIDGE_SPECS,
  PIER_SPECS,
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
  MARKET_STALL_SITES,
  BISTRO_SITES,
  HAY_BALE_SITES,
  TENT_SITES,
  BENCH_SITES,
  WATER_LEVEL
} from './island.js'

const mat4At = (x, y, z, yaw = 0, scale = 1) => {
  const m = new T.Matrix4()
  const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw)
  m.compose(new T.Vector3(x, y, z), q, new T.Vector3(scale, scale, scale))
  return m
}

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

function sprig(kit,p,r,i) {
  for(let j=0;j<5;j++) {
    const a=j*PI*.4+i
    kit.add(new T.SphereGeometry(.12*r,5,3).scale(.48,1.55,.21), j%2?0x47805c:0x899847,
      p.x+.07*r*sin(a),p.y,p.z+.07*r*cos(a),.92,a)
    kit.add(new T.SphereGeometry(.05*r,5,3).scale(.66,1.14,.79), [0xffd5ae,0xee6763,0xe7a4b4][i%3],
      p.x+.045*r*sin(a),p.y+.138*r,p.z+.045*r*cos(a),.84,a)
  }
  kit.add(new T.SphereGeometry(.035*r,6,3),brass,p.x,p.y+.172*r,p.z)
}

export function cottage(scene, height, obstacles, x, z, angle, trim, stucco, windows, lift = 0.3) {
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
      sprig(m,pos,0.78,i)
    }
  }
  for (const s of [-1, 1]) {
    windowAt(1.446 * s, d, 0, 1.06, true)
    windowAt(1.195 * s, -d, PI, 1.1, true)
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
    for(let j=-1;j<=1;j++) sprig(m,vec(dx+.095*j,base+.47+.1*cos(j*2),2.104),1.35,j+1)
    sprig(m,vec(dx+.047,base+.702,2.104),1.18,1)
  }
  group.add(m.finish(surface({vertexColors:true})))
  return point
}

export function windmill(scene, height, obstacles, x, z, windows, angle = 0.94) {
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
export function stoneBridge(scene, height, obstacles, spec, lanternMaterials, haloTexture) {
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
  if (!spec.timber) {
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
  }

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

  if (!spec.timber) {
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

  }
  const kit = modelKit()
  const { box, cyl } = kit
  if (spec.timber) timberBridge(kit,spec,span,deckYAtU,height)
  if (spec.id === 'skybridge') {
    // The northern gate follows the bridge frame. Its opening stays wider
    // than the walking lane, with piers anchored into the summit shoulder.
    const gateU = span + 1.6
    const sill = deckYAtU(gateU)
    const spring = sill + 3.6
    for (const side of [-1,1]) {
      const x = side*2.8
      const px = ax+ux*gateU+vx*x, pz = az+uz*gateU+vz*x
      const foot = min(sill-.4,height(px,pz)-.7)
      cyl(bridgeShadowStone,.66,.83,sill+.6-foot,x,(foot+sill+.6)/2,gateU,12)
      obstacles.push({x:px,z:pz,r:.78,top:spring+3.3})
      for(let i=0;i<8;i++) {
        cyl(i%3?stone:bridgeTrimStone,.64,.68,.46,x,sill+.73+i*.44,gateU,12)
      }
      for(const y of [.57,3.32,4.1]) cyl(brass,.73,.74,.09,x,sill+y,gateU,12)
      cyl(indigo,.59,.91,.48,x,sill+4.38,gateU,12)
      cyl(0x297878,.09,.66,1.49,x,sill+5.36,gateU,12)
      kit.add(new T.SphereGeometry(.146,10,6),brass,x,sill+6.1,gateU)
    }
    for(let j=0;j<19;j++){
      const a=(j+.5)*PI/19
      const x=2.73*cos(a),y=spring+2.73*sin(a)
      plank(kit,j===9?brass:j%3?stone:bridgeTrimStone,j===9?1.14:.87,.465,1.03,x,y,gateU,0,0,a)
      plank(kit,indigo,.17,.558,1.14,3.22*cos(a),spring+3.22*sin(a),gateU,0,0,a)
    }
    kit.add(new T.TorusGeometry(.33,.046,6,24),brass,0,spring+1.82,gateU)
    kit.add(new T.OctahedronGeometry(.21),0x6ad6cb,0,spring+1.82,gateU)
    kit.beam(brass,.025,vec(0,spring+2.14,gateU),vec(0,spring+2.52,gateU))

    for (const side of [-1,1]){
      const x=side*wallHalfX
      for(let i=0;i<27;i++){
        const u=(i+.5)*span/27
        const t=u/span
        const h=1.1+15*(2*t-1)**2
        plank(kit,[stone,0xbca389,0xcdb296][i%3],.54,h,span/27+.01,x,deckYAtU(u)-h/2-.28,u)
        plank(kit,bridgeCopingStone,.65,.42,span/27+.09,x,deckYAtU(u)-h-.25,u,-Math.atan2(60*(1-2*t)+8,span))
      }
    }
  }
  if (!spec.timber) {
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

  const stoneBody = spec.timber ? finishTimber(kit,bridgeGroup) : kit.finish()
  stoneBody.userData.walkable = true
  if (!spec.timber) bridgeGroup.add(stoneBody)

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
      innerHalfW: width * 0.5 - (spec.timber ? 0.27 : 0.35),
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
export function woodenPier(scene, height, obstacles, spec, lanternMaterials, haloTexture) {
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
    plank(kit,planks[i % planks.length], width, 0.14, deckSpan/plankCount-.012, 0, deckY - 0.07, u)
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

  for (const s of [-1,1]) {
    const x=s*bollardX
    const world = u=>vec(x,deckY,u).applyMatrix4(pierGroup.matrixWorld)
    rail(obstacles,world(midBollardU),world(endBollardU),.87,.105)
    cord(kit,vec(x,deckY+.64,midBollardU),vec(x,deckY+.71,endBollardU),.29,.036)
  }
  finishTimber(kit,pierGroup)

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

// Animated crackling campfire hearth + stylized GLB stone ring/kettle, split-log benches, soft flame wisps & smoke plume
function createCampfires(scene, height, obstacles, haloTexture, lanternMaterials, localSprites) {
  const smokePool = []
  const tongues = []
  const hot = [0xf65714,0xffa428,0xffdf66].map(color => new T.MeshBasicMaterial({color}))
  const lights = []
  const wisps = []
  const smokeMat = new T.SpriteMaterial({ map: haloTexture, color: 0xfff1de, opacity: .52, depthWrite: false })
  const emberGeo = new T.IcosahedronGeometry(0.11, 1)
  const hearthMats = []
  const benchMats = []

  for (const camp of CAMPFIRE_SITES) {
    const g = height(camp.x, camp.z)
    hearthMats.push(mat4At(camp.x, g, camp.z, camp.x * 0.13))
    obstacles.push({ x: camp.x, z: camp.z, r: 1.15, top: g + 1.25 })

    for (let i=0;i<7;i++){
      const geo = new T.LatheGeometry([[0,0],[.105,.02],[.15,.12],[.137,.24],[.081,.33],[.035,.46],[0,.57]].map(([x,y])=>new T.Vector2(x,y)),9)
      const a=geo.attributes.position
      for(let j=0;j<a.count;j++) a.setX(j,a.getX(j)+.105*sin(a.getY(j)*9+i))
      const flame=new T.Mesh(geo,hot[i%3])
      flame.position.set(camp.x+.216*sin(i*2.4),g+.17,camp.z+.216*cos(i*2.4))
      scene.add(flame)
      tongues.push(flame)
    }
    // Soft layered flickering ember glow + translucent rising flame wisps + warm hearth pointLight
    const halo = glow(haloTexture, 0xffaa42, 4.6)
    halo.position.set(camp.x, g + 0.56, camp.z)
    scene.add(halo)
    localSprites.push(halo)
    for (let w = 0; w < 3; w++) {
      const wisp = glow(haloTexture, w === 0 ? 0xffdf7a : 0xff8a30, 1.4 - w * 0.25)
      wisp.position.set(camp.x, g + 0.42 + w * 0.16, camp.z)
      scene.add(wisp)
      wisps.push({ sprite: wisp, x: camp.x, y: g + 0.36 + w * 0.14, z: camp.z, phase: camp.x + w * 1.9, idx: w })
    }

    const light = new T.PointLight(0xff9c48, 2.2, 16, 1.8)
    light.position.set(camp.x, g + 1.15, camp.z)
    scene.add(light)
    lights.push({ light, base: 2.4, phase: camp.z })

    for (let s = 0; s < 7; s++) {
      const puff = s % 2 ? new T.Mesh(emberGeo, lanternMaterials.glass) : new T.Sprite(smokeMat)
      scene.add(puff)
      smokePool.push({ mesh: puff, x: camp.x, y: g + 0.6, z: camp.z, seed: s * 0.87 + camp.x, ember: s % 2 === 1 })
    }
  }

  for (const b of BENCH_SITES) {
    const by = height(b.x, b.z)
    benchMats.push(mat4At(b.x, by, b.z, b.yaw))
    obstacles.push({ x: b.x, z: b.z, r: 0.62, top: by + 0.46 })
  }

  spawnPropInstances(scene, 'campfire_hearth', hearthMats)
  spawnPropInstances(scene, 'split_log_bench', benchMats)

  // Chimney smoke plumes above cozy cottages
  const chimneys=[[-11.5,59,2.93,.3],[58,-14,2.78,.3],[61,-21,-1.47,.87],[106,56,-.14,.35],[54,-124,2.35,.12]]
  for(const p of VILLAGE) if(p.name==='coastal_bakery') chimneys.push([p.x,p.z,p.yaw,1.39,1.722,-1.03])
  for (const [cx,cz,a,lift,dx=1.35,dz=-.69] of chimneys) {
    const cy = height(cx, cz) + 5.04 + lift
    for (let s = 0; s < 5; s++) {
      const puff = new T.Sprite(smokeMat)
      scene.add(puff)
      smokePool.push({ mesh: puff, x: cx+dx*cos(a)+dz*sin(a), y: cy, z: cz-dx*sin(a)+dz*cos(a), seed: s * 1.13 + cz, chimney: true })
    }
  }

  return (time, daylight) => {
    tongues.forEach((m,i)=>{
      m.scale.y=.65+.18*sin(time*9+i)+.1*cos(time*15+i*3)
      m.rotation.y=time*1.6+i
    })
    for (const w of wisps) {
      const bob = sin(time * 8.4 + w.phase) * 0.08
      w.sprite.position.set(w.x + sin(time * 5.2 + w.phase) * 0.07, w.y + bob, w.z + cos(time * 4.8 + w.phase) * 0.06)
      const s = (1.3 - w.idx * 0.22) * (0.86 + 0.24 * sin(time * 11 + w.phase))
      w.sprite.scale.set(s * 0.9, s * 1.25, 1)
      w.sprite.material.opacity = 0.72 + 0.2 * sin(time * 9 + w.phase)
    }
    for (const l of lights) {
      l.light.intensity = (1.6 + 2.2 * (1 - daylight)) * (0.85 + 0.22 * sin(time * 11 + l.phase))
    }
    for (const p of smokePool) {
      const cycle = T.MathUtils.euclideanModulo(time * (p.chimney ? 0.22 : 0.42) + p.seed,1)
      const rise = cycle * (p.chimney ? 4.4 : 3.6)
      p.mesh.position.set(
        p.x + sin(time * 1.5 + p.seed) * 0.28 * cycle,
        p.y + rise,
        p.z + cos(time * 1.2 + p.seed) * 0.22 * cycle
      )
      const s = p.ember ? (1 - cycle) * 0.55 : (0.55 + cycle * 1.2)
      p.mesh.scale.setScalar(s*sin(PI*cycle)**.45)
    }
  }
}

// Bustling Starlight Lagoon Seaside Boardwalk, Stylized Market Stalls, Lantern Islet Tea Pavilion, String Lights & Bunting
function buildLagoonDestination(scene, height, obstacles, lanternMaterials, haloTexture, localSprites) {
  const deckSurfY = 1.58
  const kit = modelKit()
  const { cyl, beam } = kit

  // 2) 3 Handcrafted Stylized Market Stalls along northern edge of boardwalk (`MARKET_STALL_SITES`)
  const stallMats = [],tealMats=[]
  for (const s of MARKET_STALL_SITES) {
    const y = height(s.x, s.z)
    const transforms=s.tint ? tealMats : stallMats
    transforms.push(mat4At(s.x,y,s.z,s.angle))
    for(const dx of [-1.27,1.27]){
      const lamp=glow(haloTexture,0xffbc6c,1.65)
      lamp.position.set(s.x+dx,y+1.73,s.z+.77)
      scene.add(lamp)
      localSprites.push(lamp)
    }
    obstacles.push({ x: s.x, z: s.z, r: 1.65, top: y + 2.55 })
  }
  spawnPropInstances(scene, 'market_stall', stallMats)
  spawnPropInstances(scene, 'market_stall_teal', tealMats)

  // 3) Beveled Bistro Tables & Chairs on level Boardwalk / Shore Patios (never clipping Lantern Islet!)
  const bistroMats = []
  for (const b of BISTRO_SITES) {
    const ty = max(height(b.x, b.z), b.onBoardwalk ? deckSurfY : -9)
    bistroMats.push(mat4At(b.x, ty, b.z, b.x * 0.21))
    const tHalo = glow(haloTexture, 0xffcb70, 1.85)
    tHalo.position.set(b.x, ty + 0.96, b.z)
    scene.add(tHalo)
    localSprites.push(tHalo)
    obstacles.push({ x: b.x, z: b.z, r: 0.72, top: ty + 1.05 })
  }
  // A second tea terrace faces the upper Sakura crossing.
  for (const [x,z] of [[209.6,-91.5],[215.6,-87.3]]) {
    const y=height(x,z)
    bistroMats.push(mat4At(x,y,z,-.6))
    const lamp=glow(haloTexture,0xffcb70,2)
    lamp.position.set(x,y+.91,z)
    localSprites.push(lamp)
    scene.add(lamp)
    obstacles.push({x,z,r:.92,top:y+1.12})
  }
  spawnPropInstances(scene, 'bistro_set', bistroMats)

  // Stylized Beach Loungers & Sun Umbrellas on sandy coves
  const loungerMats = []
  for (const [lx, lz, rot] of [
    [80, 74, -0.38],
    [131, 74.5, 0.42]
  ]) {
    const y = height(lx, lz)
    loungerMats.push(mat4At(lx, y, lz, rot))
    obstacles.push({ x: lx, z: lz, r: 1.05, top: y + 2.3 })
  }
  spawnPropInstances(scene, 'beach_lounger', loungerMats)

  // Narrow troughs sit behind the curb, leaving both pier landings open.
  for(const x of [93,102,110,120]){
    const z=70.51
    for (const sign of [-1,1]) {
      plank(kit,cedar,1.41,.36,.058,x,deckSurfY+.19,z+sign*.18)
      plank(kit,sea,1.46,.066,.071,x,deckSurfY+.36,z+sign*.19)
      plank(kit,pine,.062,.36,.36,x+sign*.69,deckSurfY+.19,z)
    }
    plank(kit,dark,1.38,.14,.35,x,deckSurfY+.23,z)
    for(let i=0;i<10;i++) sprig(kit,vec(x-.59+.13*i,deckSurfY+.44+.05*sin(i),z+.048*cos(3*i)),1.22,i)
    rail(obstacles,vec(x-.66,deckSurfY,z),vec(x+.66,deckSurfY,z),.47,.2)
  }
  // Harbor Oak Barrels grounded squarely on Lagoon Piers
  const barrelMats = []
  for (const [bx, bz, y] of [
    [88.6, 73.8, 1.58],
    [89.4, 73.9, 1.58],
    [122.7, 74.9, 1.58]
  ]) {
    barrelMats.push(mat4At(bx, y, bz, bx * 0.7))
    obstacles.push({ x: bx, z: bz, r: 0.36, top: y + 0.75 })
  }
  spawnPropInstances(scene, 'harbor_barrel', barrelMats)

  // 4) Central Lantern Islet Stylized Octagonal Tea Pavilion (`LANTERN_ISLET_SITE` = 106, 98, y=2.05)
  const ix = LANTERN_ISLET_SITE.x,
    iz = LANTERN_ISLET_SITE.z,
    iy = height(ix, iz)
  const deckLvl = iy + 0.42
  spawnPropInstances(scene, 'tea_pavilion', [mat4At(ix, iy, iz, 0)], { walkable: true })
  obstacles.push({ x: ix, z: iz, r: 1.05, top: deckLvl + 0.85 })
  for (let p = 0; p < 8; p++) {
    const a = (p * PI) / 4 + PI / 8
    const px = ix + cos(a) * 4.35,
      pz = iz + sin(a) * 4.35
    obstacles.push({ x: px, z: pz, r: 0.24, top: deckLvl + 3.4 })
    if (p%2===0) {
      const next = a+PI/4
      rail(obstacles,vec(px,deckLvl,pz),vec(ix+cos(next)*4.35,deckLvl,iz+sin(next)*4.35),.8,.085)
    }
    const hlx = ix + cos(a) * 5.05,
      hlz = iz + sin(a) * 5.05
    const pHalo = glow(haloTexture, 0xffc668, 3.0)
    pHalo.position.set(hlx, iy + 3.22, hlz)
    scene.add(pHalo)
    localSprites.push(pHalo)
  }

  // 5) Hanging Warm String Lights & Waving Bunting along WATERFRONT boardwalk edge (`z = 70.96`, clear of stalls!)
  const buntingTriangles = []
  const buntingColors = [0xf27d42, 0xffe484, 0x26898d, 0xf25b57]
  const strandPosts = [
    [85.5, 70.96],
    [95.0, 70.96],
    [106.0, 70.96],
    [117.0, 70.96],
    [126.5, 70.96]
  ]
  for (const [px, pz] of strandPosts) {
    const py = deckSurfY
    cyl(cedar, 0.085, 0.11, 3.15, px, py + 1.58, pz, 8)
    cyl(brass, 0.11, 0.08, 0.12, px, py + 3.15, pz, 8)
    obstacles.push({ x: px, z: pz, r: 0.14, top: py + 3.15 })
  }
  for (let i = 0; i < strandPosts.length - 1; i++) {
    const [ax, az] = strandPosts[i],
      [bx, bz] = strandPosts[i + 1]
    const topY = deckSurfY + 3.04
    const pts = 11
    let prev
    for (let k = 0; k <= pts; k++) {
      const f = k / pts
      const x = lerp(ax, bx, f),
        z = lerp(az, bz, f)
      const y = topY - (Math.cosh(1)-Math.cosh(2*f-1)) * 1.08
      const p = vec(x, y, z)
      if (prev) beam(dark, 0.014, prev, p, 5)
      prev = p
      if (k > 0 && k < pts) {
        if (k % 2 === 1) {
          const bulb = new T.Mesh(new T.SphereGeometry(0.068, 7, 5), lanternMaterials.glass)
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
      const edge = max(abs(x-ix),abs(z-iz),(abs(x-ix)+abs(z-iz))/Math.SQRT2)
      if (edge <= 5.03) {
        if (feet >= deckLvl - 0.72) best = max(best, deckLvl)
      } else if (edge <= 6.35) {
        // Gentle ramp along the N/S/E/W entrance flights of the stylized pavilion
        const dx = abs(x - ix),
          dz = abs(z - iz)
        if (min(dx, dz) <= 1.35 && max(dx, dz) >= 4.9) {
          const t = clamp(1 - (max(dx, dz) - 5.0) / 1.35)
          const stairY = lerp(iy + 0.04, deckLvl, t)
          if (feet >= stairY - 0.68) best = max(best, stairY)
        }
      }
      return best
    }
  }
}

// Reflective Blossom & Orchard Ponds + Blossom Torii/Lanterns + Wishing Well/Hay Bales + Sea Arch + Pinecrest Tents & Telescope
function buildRegionalStoryProps(scene, height, obstacles, lanternMaterials, haloTexture, localSprites) {
  const water = createWaterscape(scene,height)
  const lilyMats = []
  const clusterAngles = [.15, .93, 1.71, 2.47, 3.24, 4.05, 4.82, 5.62]
  const clusterSeeds = [
    [-0.14, 0.72, 0.85, 0.4],
    [0.08, 0.62, 1.05, 1.9],
    [0.24, 0.78, 0.76, 3.3],
    [-0.02, 0.79, 0.92, 4.7]
  ]
  for (const pond of [BLOSSOM_POND, ORCHARD_POND]) {
    for (const ca of clusterAngles) {
      for (const [da, rMul, sc, rot] of clusterSeeds) {
        const la = ca + da
        const lx = pond.x + cos(la) * pond.rx * rMul
        const lz = pond.z + sin(la) * pond.rz * rMul
        // Keep flowers clear of the plunge pool and bridge piers.
        if (pond===BLOSSOM_POND && hypot(lx-175,lz+52)<3.6) continue
        if (height(lx,lz)>pond.waterY-.2 || (pond===BLOSSOM_POND && abs(lz-(-46+(lx-159)*4/22))<1.9)) continue
        lilyMats.push(mat4At(lx, pond.waterY + 0.015, lz, rot + ca, sc * 1.32))
      }
    }
  }
  for (let i=0;i<34;i++) {
    const x=-43+sin(2.4*i)*(1+i*.09), z=9+cos(2.4*i)*(1+i*.12)
    if (height(x,z)<-.18) lilyMats.push(mat4At(x,.04,z,i,.72+.25*sin(i)))
  }
  spawnPropInstances(scene, 'lily_pad', lilyMats, { castShadow: false })

  // Blossom Terrace Curved Torii Gate & Carved Stone Lanterns (`154, -40`)
  const { x: bx, z: bz, angle: ba } = BLOSSOM_SHRINE_SITE
  const by = height(bx, bz)
  spawnPropInstances(scene, 'torii_gate', [mat4At(bx, by, bz, ba)])
  for (const s of [-1, 1]) {
    const px = bx + cos(ba) * s * 1.9,
      pz = bz - sin(ba) * s * 1.9
    obstacles.push({ x: px, z: pz, r: 0.36, top: by + 4.4 })
  }
  const stoneLanternMats = []
  for (const [lx, lz] of [
    [151.6, -42.8],
    [156.5, -37.2],
    [163.2, -37.8]
  ]) {
    const ly = height(lx, lz)
    stoneLanternMats.push(mat4At(lx, ly, lz, lx * 0.1))
    const sh = glow(haloTexture, 0xffc668, 2.5)
    sh.position.set(lx, ly + 1.18, lz)
    scene.add(sh)
    localSprites.push(sh)
    obstacles.push({ x: lx, z: lz, r: 0.42, top: ly + 1.75 })
  }
  spawnPropInstances(scene, 'stone_lantern', stoneLanternMats)

  // Sunlit Orchard Farmstead Cottage + Circular Masonry Wishing Well + Twined Straw Hay Bales
  cottage(scene, height, obstacles, ORCHARD_COTTAGE_SITE.x, ORCHARD_COTTAGE_SITE.z, ORCHARD_COTTAGE_SITE.angle, 0x2c6e78, 0xffedd0, () => {}, 0.12)
  const wx = 44,
    wz = -118,
    wy = height(wx, wz)
  spawnPropInstances(scene, 'wishing_well', [mat4At(wx, wy, wz, 0.3)])
  obstacles.push({ x: wx, z: wz, r: 1.18, top: wy + 3.0 })

  const hayMats = []
  for (const h of HAY_BALE_SITES) {
    const gY = height(h.x, h.z)
    hayMats.push(mat4At(h.x, gY, h.z, h.yaw))
    obstacles.push({ x: h.x, z: h.z, r: 0.62, top: gY + 1.0 })
  }
  spawnPropInstances(scene, 'hay_bale', hayMats)

  // Emerald Tidepool Continuous Organic Sculpted Limestone Sea Arch (`-124, 131`)
  const { x: ax, z: az, angle: aa } = SEA_ARCH_SITE
  spawnPropInstances(scene, 'sea_arch', [mat4At(ax, 0, az, aa), mat4At(-169, 0, 244, -0.4, .85)], { walkable: true })
  // Match the piers and the six low tidal shelves on each foot of both arches.
  for (const [cx,cz,yaw,scale] of [[ax,az,aa,1],[-169,244,-.4,.85]]) {
    const add = (u,v,r,top) => obstacles.push({
      x:cx+scale*(u*cos(yaw)+v*sin(yaw)), z:cz+scale*(v*cos(yaw)-u*sin(yaw)),
      r:r*scale,top:top*scale
    })
    for (const s of [-1,1]) {
      add(11.67*s,0,3.35,7.2)
      for (let i=0;i<6;i++){
        const a=i*PI/3+.41*s
        add(12.1*s+cos(a)*2.72,-2.54*sin(a),1.59,.911+1.03*sin(i+s))
      }
    }
  }

  // Pinecrest Camp Draped Explorer Canvas Tents & Observatory Brass Tripod Telescope
  const tentMats = []
  for (const t of TENT_SITES) {
    const ty = height(t.x, t.z)
    tentMats.push(mat4At(t.x, ty, t.z, t.yaw))
    const tHalo = glow(haloTexture, 0xffcc6a, 1.9)
    tHalo.position.set(t.x+.332*cos(t.yaw)+.824*sin(t.yaw),ty+.245,t.z+.824*cos(t.yaw)-.332*sin(t.yaw))
    scene.add(tHalo)
    localSprites.push(tHalo)
    obstacles.push({ x: t.x, z: t.z, r: 1.68, top: ty + 1.75 })
  }
  spawnPropInstances(scene, 'explorer_tent', tentMats)

  const ox = OBSERVATORY_DECK_SPEC.x + sin(OBSERVATORY_DECK_SPEC.yaw) * (OBSERVATORY_DECK_SPEC.length - 1.6)
  const oz = OBSERVATORY_DECK_SPEC.z - cos(OBSERVATORY_DECK_SPEC.yaw) * (OBSERVATORY_DECK_SPEC.length - 1.6)
  const oy = OBSERVATORY_DECK_SPEC.level
  spawnPropInstances(scene, 'observatory_telescope', [mat4At(ox, oy, oz, -OBSERVATORY_DECK_SPEC.yaw)])
  obstacles.push({ x: ox, z: oz, r: 0.52, top: oy + 1.75 })

  return water
}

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
    plank(kit,planks[i % 4], width, 0.16, length/count-.007, ox + ux * u, level - 0.08, oz + uz * u, 0, angle)
  }
  for (const side of [-1, 1]) {
    const sx = vx * side * (width * 0.5 - 0.16),
      sz = vz * side * (width * 0.5 - 0.16)
    box(cedar, 0.22, 0.28, length, ox + ux * length * 0.5 + sx, level - 0.26, oz + uz * length * 0.5 + sz, 0, angle)
    const post = u => vec(ox+ux*u+sx,level,oz+uz*u+sz)
    rail(obstacles,post(.45),post(length-.5),1.04,.1)
    for(const h of [.45,.86]) beam(cedar,.046,post(.45).setY(level+h),post(length-.5).setY(level+h))
    for (let i=0; i<=4; i++) {
      const u=lerp(.45,length-.5,i/4)
      const px = ox + ux * u + sx,
        pz = oz + uz * u + sz
      const gY = height(px, pz) - 0.5
      const colH = max(.08,level - .16 - gY)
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

  finishTimber(kit,scene)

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

// Hammered copper fish on a brass spindle above the harbor roof.
function harborVane(scene, height) {
  const {x,z} = LAGOON_COTTAGE_SITE
  const y = height(x,z) + 4.52
  const post = modelKit(), vane = modelKit()
  post.cyl(indigo,.055,.092,1.36,x,y+.56,z,10)
  for (const dy of [.18,.75,1.24]) post.add(new T.SphereGeometry(.103,10,7),brass,x,y+dy,z)
  post.beam(brass,.029,vec(x-.49,y+.59,z),vec(x+.49,y+.59,z))
  post.beam(brass,.029,vec(x,y+.59,z-.49),vec(x,y+.59,z+.49))
  scene.add(post.finish())
  vane.beam(brass,.033,vec(-.99,0,0),vec(.85,0,0))
  vane.add(new T.ConeGeometry(.136,.36,7),brass,.89,0,0,0,0,-PI/2)
  vane.add(new T.SphereGeometry(.22,14,9).scale(1.56,.93,.34),sea,-.39,0,0)
  for (const sign of [-1,1]) {
    vane.add(new T.ConeGeometry(.106,.4,6),tile,-.79,sign*.106,0,0,0,-PI/2+sign*.51)
    vane.add(new T.SphereGeometry(.046,8,6),brass,-.23,.041,sign*.06)
  }
  const fish = vane.finish()
  fish.position.set(x,y+.995,z)
  scene.add(fish)
  return t => { fish.rotation.y=t*.34+.48*sin(t*1.46)+.18*sin(t*3.2) }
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
  const vane = harborVane(scene, height)
  const flutter = clotheslines(scene, height, obstacles, home, left, right)
  const wheels = [
    windmill(scene, height, obstacles, -43, -51.5, windows, 0.94),
    windmill(scene, height, obstacles, HIGH_WINDMILL_SITE.x, HIGH_WINDMILL_SITE.z, windows, 1.38)
  ]
  arch(scene, height, obstacles, 24, -44, -0.65)
  arch(scene,height,obstacles,-57,0,0)
  arch(scene,height,obstacles,-42,-235,-.145)
  const updateHinterland = createHinterland(scene,height,obstacles,floors)
  const updateCourt = createSanctuaries(scene,height,obstacles,floors,haloTexture)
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
  for (const deck of DECKS) {
    floors.push(glideOverlookDeck(scene, height, obstacles, deck, lampCenters))
  }
  promenade(scene,height,obstacles,floors)
  buildStairs(scene,obstacles,floors)
  for(const [x,z] of VALLEY_MILLS) wheels.push(windmill(scene,height,obstacles,x,z,windows,-.78+x*.025))
  for(const p of VILLAGE){
    lampCenters.push(vec(p.x-1.312*cos(p.yaw)+2.856*sin(p.yaw),p.y+2.263,p.z+1.312*sin(p.yaw)+2.856*cos(p.yaw)))
    spawnPropInstances(scene,p.name,[mat4At(p.x,p.y,p.z,p.yaw)])
    const {solid}=site(scene,obstacles,p.x,p.y,p.z,p.yaw)
    for(const dx of [-1.85,0,1.85])for(const dz of [-1.38,0,1.38])solid(dx,dz,1.21,5.8)
  }
  // Stone doorstep dimensions correspond to the three treads in house() in build_props.py.
  for (const p of VILLAGE) {
    const w = p.name === 'coastal_bakery' ? .765 : p.name === 'boat_house' ? 1.21 : 1.13
    floors.push((x,z) => {
      const u = (x-p.x)*sin(p.yaw)+(z-p.z)*cos(p.yaw)
      if (u<2.5 || u>3.33) return -Infinity
      const i = clamp(Math.floor((u-2.5)/.26),0,2)
      const v = (x-p.x)*cos(p.yaw)-(z-p.z)*sin(p.yaw)
      return abs(v)<=w+.258+.081*i ? p.y+.337-.11*i : -Infinity
    })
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
  const lamps=scene.userData.contacts?.lamps
  if(lamps) {
    lamps.push(...centers,...lampCenters,vec(-57,6.4,0),vec(44,10,-118))
    for (const sp of localSprites) lamps.push(sp.getWorldPosition(vec()))
  }
  const daylightColor = new T.Color(0x354658),
    nightColor = new T.Color(0xffbc63).multiplyScalar(2.35),
    lanternDayColor = new T.Color(0xd2bfa0),
    lanternNightColor = new T.Color(0xffd98e).multiplyScalar(2.7)
  return {
    piers,
    bridges,
    floor(x, z, feet = 0) {
      let best = -Infinity
      for (const fn of floors) best = max(best, fn(x, z, feet))
      return best
    },
    update(time, daylight, focus) {
      for (let i = 0; i < wheels.length; i++) {
        wheels[i].rotation.z = time * (0.36 + i * 0.08) + sin(time * 0.51 + i) * 0.05
      }
      updateCourt(time)
      updateHinterland(time,daylight,focus)
      vane(time)
      flutter(time)
      updateLagoon.update(time)
      updateCampfires(time, daylight)
      updateReeds(time,daylight,focus)
      glass.material.color.copy(nightColor).lerp(daylightColor, daylight)
      lanternGlassMat.color.copy(lanternNightColor).lerp(lanternDayColor, daylight * 0.85)
      updatePropLanternGlass(daylight)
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
