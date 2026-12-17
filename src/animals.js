import * as T from 'three'
import { modelKit } from './beacon.js'
import { inStructureFootprint, pathDistance } from './island.js'

const { cos, sin, atan2, PI, abs, max } = Math
const { smoothstep } = T.MathUtils
const TAU = 2 * PI
const sides = [-1, 1]

// One draw per articulated part, shared across all habitats. Compact the
// visible animals into the front of each buffer so distant groups cost no draw.
export function animalBatch(scene, name, geometry, material, capacity) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.name = name
  if (!name.startsWith("groundcover")) mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  mesh.visible = false
  mesh.raycast = () => {}
  scene.add(mesh)
  return mesh
}

export function finishBatch(mesh, count) {
  mesh.visible = count > 0
  mesh.count = count
  if (count) {
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.addUpdateRange(0, 16 * count)
    mesh.instanceMatrix.needsUpdate = true
  }
}

function paintedAnimal(scene, name, count, sculpt) {
  const kit = modelKit()
  const oval = (c, x, y, z, w, h, d, rx, rz) =>
    kit.add(new T.SphereGeometry(1, 8, 5).scale(w, h, d), c, x, y, z, rx, 0, rz)
  sculpt(oval, kit)
  const model = kit.finish()
  return animalBatch(scene, name, model.geometry, model.material, count)
}

export function duckFlock(scene, count) {
  return paintedAnimal(scene, 'Paddling mallards', count, (oval) => {
    oval(0x884729, 0, 0.102, 0, 0.212, 0.189, 0.394)
    oval(0xe7d9b9, 0, 0.118, -0.078, 0.214, 0.164, 0.338)
    oval(0x4f3941, 0, 0.174, -0.335, 0.126, 0.065, 0.157, 0.36)
    oval(0xfff4d2, 0, 0.255, 0.224, 0.119, 0.044, 0.107)
    oval(0x136052, 0, 0.344, 0.239, 0.137, 0.144, 0.141)
    oval(0xffb02b, 0, 0.318, 0.391, 0.092, 0.034, 0.112)
    for (const s of sides) {
      oval(0x21182b, s * 0.103, 0.374, 0.319, 0.021, 0.024, 0.021)
      oval(0xb89b80, s * 0.166, 0.183, -0.088, 0.069, 0.09, 0.24, 0.024, -0.36 * s)
      oval(0x335184, s * 0.189, 0.19, -0.208, 0.041, 0.04, 0.116, 0.06, -0.48 * s)
    }
  })
}

// Search once for a small patch of gently sloped grass. Keep the entire
// walk, including the lowered muzzle, clear of roads, structures and trunks.
export function grazingRoutes(height, obstacles) {
  const routes = []
  for (const [cx, cz] of [
    [41, -119],
    [-184, -146],
    [-95, -86],
    [-45, -51]
  ]) {
    let placed = 0
    for (let j = 0; j < 210 && placed < 4; j++) {
      const a = j * 2.39996
      const radius = 2 + Math.sqrt(j) * 1.21
      const x = cx + cos(a) * radius,
        z = cz + sin(a) * radius
      const y = height(x, z)
      if (y < 1.8 || pathDistance(x, z) < 3 || inStructureFootprint(x, z)) continue
      if (routes.some((r) => (x - r.x) ** 2 + (z - r.z) ** 2 < 4.5 ** 2)) continue
      if (obstacles.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < (2.12 + o.r) ** 2)) continue
      let level = true
      for (let k = 0; k < 8; k++) {
        const b = (k * PI) / 4
        if (abs(height(x + 1.9 * cos(b), z + 1.9 * sin(b)) - y) > 0.42) level = false
      }
      if (!level) continue
      routes.push({ x, y, z, phase: routes.length * 2.34, size: placed === 2 ? 0.69 : 0.91 + 0.11 * sin(j) })
      placed++
    }
  }
  return routes
}

export function createSheep(scene, height, obstacles) {
  const flock = grazingRoutes(height, obstacles)
  const wool = 0xfff3d6,
    cream = 0xffe2b6,
    face = 0x584146,
    dark = 0x2d2028
  const body = paintedAnimal(scene, 'Pasture sheep', flock.length, (oval) => {
    oval(wool, 0, 0, 0, 0.376, 0.378, 0.594)
    for (const s of sides) {
      for (let i = -1; i <= 1; i++) {
        oval(wool, s * 0.175, 0.023, i * 0.255, 0.24, 0.32, 0.267)
        oval(wool, s * 0.111, 0.21, i * 0.239, 0.177, 0.19, 0.209)
      }
    }
    oval(cream, 0, 0.035, -0.55, 0.132, 0.135, 0.127)
  })
  const head = paintedAnimal(scene, 'Sheep faces', flock.length, (oval) => {
    oval(face, 0, 0, 0.052, 0.19, 0.223, 0.191)
    oval(face, 0, -0.086, 0.151, 0.136, 0.134, 0.157)
    oval(dark, 0, -0.083, 0.3, 0.059, 0.03, 0.024)
    oval(cream, 0, -0.014, -0.132, 0.202, 0.204, 0.203)
    oval(0xffb227, 0, -0.203, -0.04, 0.056, 0.066, 0.061)
    for (const s of sides) {
      oval(face, s * 0.217, 0.046, 0, 0.135, 0.054, 0.078, 0, -0.42 * s)
      oval(0xed9874, s * 0.232, 0.044, 0.049, 0.088, 0.036, 0.029, 0, -0.42 * s)
      oval(dark, s * 0.127, 0.023, 0.192, 0.038, 0.049, 0.038)
      oval(0xffffff, s * 0.138, 0.04, 0.224, 0.012, 0.015, 0.012)
      oval(wool, s * 0.106, 0.164, 0.059, 0.122, 0.105, 0.139)
    }
    oval(wool, 0, 0.181, 0.127, 0.123, 0.116, 0.132)
  })
  const leg = paintedAnimal(scene, 'Sheep hooves', 4 * flock.length, (oval, kit) => {
    kit.cyl(face, 0.078, 0.051, 0.34, 0, 0.238, 0, 7)
    oval(dark, 0, 0.061, 0.011, 0.071, 0.081, 0.081)
    oval(cream, 0, 0.347, 0, 0.117, 0.14, 0.118)
  })
  const pose = new T.Object3D()
  pose.rotation.order = 'YXZ'
  return (time, viewer) => {
    let n = 0,
      feet = 0
    for (const sheep of flock) {
      if ((sheep.x - viewer.x) ** 2 + (sheep.z - viewer.z) ** 2 + (sheep.y - viewer.y) ** 2 > 65 ** 2) continue
      // Each quarter-turn is a short walk followed by a pause to graze.
      const beat = time * 0.103 + sheep.phase
      const u = beat % 1
      const step = smoothstep(u, 0, 0.46)
      const a = ((Math.floor(beat) + step) * PI) / 2 + sheep.phase
      const x = sheep.x + 1.18 * cos(a),
        z = sheep.z + 1.18 * sin(a)
      const dx = -sin(a),
        dz = cos(a)
      const s = sheep.size
      const walk = smoothstep(u, 0, 0.12) * (1 - smoothstep(u, 0.34, 0.46))
      const stride = step * 3 * TAU
      const y = height(x, z) + s * (0.61 + walk * 0.024 * sin(2 * stride))
      scene.userData.contacts?.dry.add(x,y-s*.61,z,.67*s)
      scene.userData.contacts?.shade?.(x,y-s*.61,z,1.04*s,.72*s,-a)
      const slope = atan2(height(x - dx * 0.4, z - dz * 0.4) - height(x + dx * 0.4, z + dz * 0.4), 0.8)
      pose.scale.setScalar(s)
      pose.position.set(x, y, z)
      pose.rotation.set(slope, -a, 0.035 * sin(stride) * walk)
      pose.updateMatrix()
      body.setMatrixAt(n, pose.matrix)
      const near = (x - viewer.x) ** 2 + (z - viewer.z) ** 2 < 10
      const bite = near ? 0 : smoothstep(u, 0.48, 0.58) * (1 - smoothstep(u, 0.88, 1))
      const reach = s * (0.53 + bite * 0.12)
      const mx = x + dx * reach,
        mz = z + dz * reach
      const headY = height(mx, mz) + s * (0.793 - bite * 0.505 + 0.026 * sin(time * 4 + sheep.phase))
      pose.position.set(mx, headY, mz)
      pose.rotation.set(0.08 + 0.89 * bite, -a + 0.16 * sin(beat * 9), 0.066 * cos(beat * 13))
      pose.updateMatrix()
      head.setMatrixAt(n++, pose.matrix)
      for (const side of sides) {
        for (const end of sides) {
          const swing = stride + (end * side < 0 ? PI : 0)
          const along = end * 0.283 + 0.123 * cos(swing) * walk
          const fx = x + s * (along * dx + side * 0.175 * dz)
          const fz = z + s * (along * dz - side * 0.175 * dx)
          pose.position.set(fx, height(fx, fz) + s * 0.09 * max(0, -sin(swing)) * walk, fz)
          pose.rotation.set(-0.31 * cos(swing) * walk, -a, 0)
          pose.updateMatrix()
          leg.setMatrixAt(feet++, pose.matrix)
        }
      }
    }
    finishBatch(body, n)
    finishBatch(head, n)
    finishBatch(leg, feet)
  }
}
