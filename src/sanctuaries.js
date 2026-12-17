import * as T from 'three'
import { modelKit, glow } from './beacon.js'
import { plank, finishTimber, cord, rail } from './joinery.js'
import { spawnPropInstances } from './propsLoader.js'
import { OBSERVATORY_DECK_SPEC as deck, RockBatch, TENT_SITES, GARDEN_STEPS } from './island.js'

const { PI, sin, cos, abs, hypot, atan2, max, min } = Math
const TAU = 2 * PI
const cream = 0xf5dbb2,
  gold = 0xe5aa4f,
  bronze = 0x975335,
  indigo = 0x29435a,
  teal = 0x308582
const stone = [0xb3a295, 0xc7b59c, 0xdac7ae, 0x9b8983, 0xc7b59c]
const v = (...p) => new T.Vector3(...p)
const transform = (x, y, z, a = 0, s = 1) =>
  new T.Matrix4()
    .makeRotationY(a)
    .scale(v(s, s, s))
    .setPosition(x, y, z)

function ring(kit, x, y, z, r, t, color) {
  kit.add(new T.TorusGeometry(r, t, 6, 64), color, x, y, z, PI / 2)
}

function star(kit, x, y, z, r, angle = 0) {
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2 + angle
    const g = new T.ConeGeometry(0.16 * r, r, 4)
    kit.add(g, j % 2 ? cream : gold, x + sin(a) * r * 0.5, y, z + cos(a) * r * 0.5, PI / 2, a)
  }
}

function sunCourt(scene, height, obstacles, floors, texture) {
  const kit = modelKit(),
    x = -57,
    z = 0,
    base = height(x, z)
  // Moss-stained concentric steps. The same levels supply walking support.
  const steps = [
    [5.4, 0.16],
    [4.85, 0.32],
    [4.26, 0.48]
  ]
  for (const [i, [r, h]] of steps.entries()) kit.cyl(stone[i], r - 0.04, r, 0.34, x, base + h - 0.17, z, 48)
  const level = base + 0.48
  floors.push((a, b) => {
    const r = hypot(a - x, b - z)
    if (r > 5.4) return -Infinity
    return base + (r <= 4.26 ? 0.48 : r <= 4.85 ? 0.32 : 0.16)
  })
  for (const r of [2.65, 2.88, 3.97]) ring(kit, x, level, z, r, 0.039, bronze)
  for (let j = 0; j < 24; j++) {
    const a = (j * TAU) / 24
    star(kit, x + 3.46 * sin(a), level + 0.024, z + 3.46 * cos(a), j % 3 === 0 ? 0.39 : 0.19, a)
  }
  // A sunburst suspended within two nested hoops of patinated metal.
  for (const r of [1.02, 1.27]) kit.add(new T.TorusGeometry(r, 0.048, 7, 48), gold, x, level + 2.62, z)
  for (let j = 0; j < 20; j++) {
    const a = (j * TAU) / 20
    kit.add(
      new T.ConeGeometry(0.114, j % 5 ? 0.38 : 0.72, 5),
      gold,
      x + 1.4 * sin(a),
      level + 2.62 + 1.4 * cos(a),
      z,
      0,
      0,
      -a
    )
  }
  for (const [r, h, color] of [
    [1, 0.13, indigo],
    [0.86, 0.28, cream],
    [0.68, 0.52, teal],
    [0.79, 0.65, gold],
    [0.64, 0.74, indigo]
  ])
    kit.cyl(color, r, r + 0.06, 0.26, x, level + h - 0.13, z, 16)
  obstacles.push({ x, z, r: 1, top: level + 3.8 })
  const gem = new T.Mesh(new T.OctahedronGeometry(0.73), new T.MeshBasicMaterial({ color: 0xffecaa }))
  gem.scale.set(0.69, 1.18, 0.69)
  const light = glow(texture, 0xffad28, 5)
  scene.add(gem, light)
  // A curved ferry landing follows the low eastern bank. Each tread samples
  // the same radial strip, leaving an open berth opposite the steps.
  const dock = modelKit()
  const at = (a, r, y) => v(x + cos(a) * r, y, z + sin(a) * r)
  let previousPost
  for (let i = 0; i < 38; i++) {
    const a = -0.62 + (i + 0.5) * 0.032
    const p = at(a, 16.65, 1.22)
    plank(dock, i % 2 ? 0x995f3c : 0xb47a52, 2.5, 0.16, 0.535, p.x, 1.14, p.z, 0, -a)
    if (i % 4 === 0 || i === 37) {
      for (const r of [15.61, 17.7]) {
        const b = at(a, r, 1.22),
          bed = min(0.55, height(b.x, b.z) - 0.32)
        dock.cyl(bronze, 0.135, 0.17, 1.06 - bed, b.x, (bed + 1.06) / 2, b.z, 9)
        dock.cyl(indigo, 0.17, 0.17, 0.12, b.x, 0.95, b.z, 9)
      }
      if (i <= 12 || i >= 24) {
        const q = at(a, 17.7, 1.22)
        dock.cyl(bronze, 0.114, 0.135, 1, q.x, 1.7, q.z, 10)
        dock.cyl(gold, 0.14, 0.14, 0.08, q.x, 2.21, q.z, 10)
        if (previousPost && i !== 24) {
          rail(obstacles, previousPost, q)
          for (const dy of [0.5, 0.88])
            cord(dock, previousPost.clone().setY(q.y + dy), q.clone().setY(q.y + dy), 0.14, 0.033)
        }
        previousPost = q
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const r = 11.2 + i * 0.47
    plank(dock, 0xb8764a, 0.46, 0.27, 2.45, x + r, 1.085 + (8 - i) * 0.126, z)
  }
  floors.push((px, pz, feet) => {
    const dx = px - x,
      dz = pz - z,
      r = hypot(dx, dz)
    const angle = atan2(dz, dx)
    if (angle >= -0.62 && angle <= 0.596 && r >= 15.4 && r <= 17.9 && feet > 0.52) return 1.22
    if (abs(dz) < 1.23 && dx > 11 && dx < 15.4) return 1.22 + max(0, 14.96 - dx) * 0.268
    return -Infinity
  })
  finishTimber(dock, scene)
  scene.add(kit.finish())
  spawnPropInstances(scene, 'wooden_rowboat', [transform(-37.45, 0.14, -1.4, 0.07)])
  return (t) => {
    gem.position.set(x, level + 2.6 + 0.095 * sin(t * 1.65), z)
    gem.rotation.y = t * 0.62
    gem.material.color.setRGB(3.25+.39*cos(1.65*t),1.84+.31*sin(1.65*t),.45)
    light.position.copy(gem.position)
    light.material.opacity = 0.55 + 0.18 * cos(1.65 * t)
  }
}

function starDial(scene, height, obstacles, floors) {
  const kit = modelKit(),
    x = -45,
    z = -258,
    y = height(x, z)
  const at = (a, r, h) => v(x + sin(a) * r, y + h, z + cos(a) * r)
  kit.cyl(0x8f7970, 10.3, 10.5, 0.32, x, y - 0.08, z, 80)
  kit.cyl(indigo, 7, 7, 0.055, x, y + 0.095, z, 80)
  for (const r of [1.4, 4.8, 5.5, 6.4, 6.88, 9.8]) ring(kit, x, y + 0.12, z, r, 0.045, gold)
  for (let j = 0; j < 48; j++) {
    const a = (j * TAU) / 48
    const p = at(a, 6, 0.15)
    plank(kit, j % 4 ? cream : gold, 0.078, 0.04, j % 4 ? 0.32 : 0.81, p.x, p.y, p.z, 0, a)
    if (j % 4 === 0) {
      const q = at(a, 3.9, 0.155)
      star(kit, q.x, q.y, q.z, 0.42, a)
      if (j % 12 === 0) kit.beam(gold, 0.035, at(a, 1.42, 0.15), at(a, 3.26, 0.15))
    }
    if (j % 2) {
      const r = 1.62 + 1.84 * (0.5 + 0.5 * sin(17 * j))
      const q = at(a, r, 0.14)
      kit.add(new T.SphereGeometry(0.062, 6, 4), cream, q.x, q.y, q.z)
      if (j % 8 !== 1)
        kit.beam(0xb7ccca, 0.014, q, at(a - TAU / 24, 1.62 + 1.84 * (0.5 + 0.5 * sin(17 * (j - 2))), 0.14))
    }
  }
  const center = at(0, 0, 0.91)
  kit.cyl(cream, 1, 1.23, 0.6, x, y + 0.36, z, 20)
  kit.cyl(gold, 1.09, 1.04, 0.13, x, y + 0.705, z, 20)
  kit.cyl(teal, 0.52, 0.77, 0.39, ...center.toArray(), 18)
  obstacles.push({ x, z, r: 1.1, top: y + 4.5 })
  for (let i = 0; i < 4; i++)
    kit.add(
      new T.TorusGeometry(1.51 - i * 0.19, 0.058, 8, 48),
      i % 2 ? gold : bronze,
      x,
      y + 2.68,
      z,
      0.53 + i * 0.67,
      i * 0.72
    )
  kit.add(new T.SphereGeometry(0.47, 18, 12), gold, x, y + 2.68, z)
  kit.beam(gold, 0.055, at(0, 0, 0.85), at(0, 0, 4.44))
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 48; i++) {
      const a = (TAU * i) / 48
      if (abs(sin(a)) < 0.28 || abs(cos(a)) < 0.28) continue
      const r = 7.64 + 0.87 * row,
        h = 0.32 + row * 0.22
      const p = at(a, r, h - 0.2)
      plank(kit, stone[(i + row) % 5], r * 0.128, 0.4, 0.9, p.x, p.y, p.z, 0, a)
      if (row === 2 && i % 4 === 0) {
        kit.cyl(0xbaa690, 0.28, 0.39, 1.15, p.x, y + 1.28, p.z, 10)
        kit.cyl(gold, 0.33, 0.35, 0.11, p.x, y + 1.85, p.z, 10)
        kit.add(new T.OctahedronGeometry(0.21), cream, p.x, y + 2.09, p.z)
        obstacles.push({ x: p.x, z: p.z, r: 0.34, top: y + 2.31 })
      }
    }
  floors.push((px, pz) => {
    const dx = px - x,
      dz = pz - z,
      r = hypot(dx, dz)
    if (r > 10.3) return -Infinity
    const a = (Math.round((atan2(dx, dz) * 48) / TAU) * TAU) / 48
    if (r > 7.2 && r < 9.82 && abs(sin(a)) >= 0.28 && abs(cos(a)) >= 0.28)
      return y + 0.32 + 0.22 * min(2, Math.floor((r - 7.2) / 0.87))
    return y + (r <= 7 ? 0.1225 : 0.08)
  })
  const mesh = kit.finish()
  mesh.userData.walkable = true
  scene.add(mesh)
}

function hillGarden(scene, height, obstacles) {
  const kit = modelKit(),
    bank = new RockBatch()
  for (let layer = 0; layer < 3; layer++)
    for (let j = 0; j < 29; j++) {
      const x = 100.85 + j * 0.71 + (layer % 2) * 0.29
      const z = 50 + 0.034 * (x - 106) ** 2 - layer * 0.14
      const y = height(x, z)
      plank(
        kit,
        stone[(j + layer) % 5],
        0.723,
        0.36,
        0.6,
        x,
        y - 0.18 + layer * 0.275,
        z,
        0,
        -atan2(0.068 * (x - 106), 1),
        0.021 * sin(j)
      )
      if (layer === 2) {
        obstacles.push({ x, z, r: 0.35, top: y + 0.56 })
        if (j % 3)
          for (let k = 0; k < 8; k++) {
            kit.add(
              new T.SphereGeometry(0.13, 5, 4).scale(0.53, 1, 0.48),
              k % 2 ? 0x536e38 : 0x7d9f42,
              x + 0.11 * sin(k * 2),
              y + 0.59 - k * 0.079,
              z + 0.35,
              0.18,
              j,
              0.67 * cos(k * 3)
            )
          }
      }
    }
  // A stone revetment with openings facing the three bridges.
  for (let i = 0; i < 84; i++) {
    const a = (TAU * i) / 84,
      x = 106 + cos(a) * 10.9,
      z = 98 + sin(a) * 10.75
    if (abs(sin(a)) < 0.28 || abs(cos(a)) < 0.26) continue
    const y = height(x, z)
    bank.stone(x, y - 0.35, z, 0.63, 0.56 + 0.18 * sin(i * 11), 1)
  }
  for (const [i,{x,z}] of GARDEN_STEPS.entries()) {
    kit.cyl(stone[i % 5], 0.39, 0.47, 0.19, x, height(x, z) - 0.056, z, 9)
  }
  const x = 160,
    z = -39,
    y = height(x, z)
  kit.cyl(0x796f69, 0.68, 0.51, 0.45, x, y + 0.16, z, 14)
  ring(kit, x, y + 0.4, z, 0.58, 0.115, 0x8a8280)
  kit.cyl(teal, 0.49, 0.49, 0.03, x, y + 0.397, z, 24)
  obstacles.push({ x, z, r: 0.68, top: y + 0.54 })
  for (const sign of [-1, 1]) {
    kit.cyl(0x98834c, 0.059, 0.083, 1.3, x + 0.64, y + 0.6, z + sign * 0.2, 9)
  }
  kit.beam(0xb0a05f, 0.085, v(x + 0.08, y + 0.94, z), v(x + 1.16, y + 1.37, z), 9)
  kit.beam(bronze, 0.046, v(x + 0.64, y + 1.16, z - 0.26), v(x + 0.64, y + 1.16, z + 0.26), 8)
  kit.cyl(0x9bdada, 0.016, 0.025, 0.53, x + 0.08, y + 0.665, z, 7)
  bank.mesh(scene, 'Lantern shore')
  scene.add(kit.finish())
  const gardenSeat = transform(150, height(150, -46), -46, 0.46)
  spawnPropInstances(scene, 'split_log_bench', [gardenSeat])
  obstacles.push({ x: 150, z: -46, r: 0.85, top: height(150, -46) + 0.53 })
}

function stargazer(scene, height, obstacles) {
  const kit = modelKit(),
    y = deck.level
  const at = (u, d, h = 0) =>
    v(deck.x + u * sin(deck.yaw) + d * cos(deck.yaw), y + h, deck.z - u * cos(deck.yaw) + d * sin(deck.yaw))
  const a = -deck.yaw,
    center = at(5.25, 0.86)
  obstacles.push({ x: center.x, z: center.z, r: 0.36, top: y + 1.2 })
  kit.cyl(bronze, 0.06, 0.11, 1, ...at(5.25, 0.86, 0.49).toArray(), 10)
  plank(kit, bronze, 0.79, 0.12, 0.59, ...at(5.25, 0.86, 1).toArray(), -0.42, a)
  plank(kit, indigo, 0.69, 0.02, 0.49, ...at(5.25, 0.86, 1.07).toArray(), -0.42, a)
  for (let i = 0; i < 12; i++) {
    const p = at(5.25 - 0.154 * cos(i * 2.4), 0.86 + 0.23 * sin(i * 2.4), 1.09 + 0.065 * cos(i * 2.4))
    kit.add(new T.SphereGeometry(0.014, 5, 4), cream, ...p.toArray())
  }
  plank(kit, teal, 1.81, 0.038, 2.44, ...at(6.7, -0.22, 0.021).toArray(), 0, a)
  for (const u of [5.61, 5.69, 7.71, 7.79])
    plank(kit, gold, 1.81, 0.008, 0.048, ...at(u, -0.22, 0.044).toArray(), 0, a)
  for (const s of [-1, 1]) {
    kit.cyl(bronze, 0.041, 0.065, 2.4, ...at(3.2, s * 1.5, 1.2).toArray(), 8)
    kit.beam(bronze, 0.04, at(3.2, s * 1.5, 2.26), at(3.2, s * 1.01, 2.26))
    for (let i = 0; i < 4; i++) {
      const d = s * (1.06 + i * 0.09)
      kit.cyl(gold, 0.024, 0.025, 0.28 + i * 0.044, ...at(3.2, d, 1.94).toArray(), 7)
      kit.beam(cream, 0.009, at(3.2, d, 2.26), at(3.2, d, 2))
    }
  }
  for (const t of TENT_SITES) {
    const y = height(t.x, t.z)
    kit.cyl(0xa88666, 2.15, 2.3, 0.116, t.x, y - 0.054, t.z, 20)
    for (let i = 0; i < 28; i++) {
      const a = (TAU * i) / 28
      kit.add(
        new T.SphereGeometry(0.17, 7, 5).scale(1.4, 0.62, 1),
        stone[i % 5],
        t.x + 2.16 * sin(a),
        y,
        t.z + 2.16 * cos(a),
        0,
        a
      )
    }
  }
  scene.add(kit.finish())
}

export function createSanctuaries(scene, height, obstacles, floors, texture) {
  starDial(scene, height, obstacles, floors)
  hillGarden(scene, height, obstacles)
  stargazer(scene, height, obstacles)
  return sunCourt(scene, height, obstacles, floors, texture)
}
