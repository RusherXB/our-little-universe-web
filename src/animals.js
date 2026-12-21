import {creatures} from './world/creatures.js'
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

export function createSheep(scene, height, obstacles, flock = grazingRoutes(height, obstacles)) {
  return creatures(scene,'sheep',flock,height,null,obstacles)
}
