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
  const ducks=paintedAnimal(scene, 'Paddling mallards', count, oval => {
    oval(0x884729, 0, .102, 0, .212, .189, .394)
    oval(0xe7d9b9, 0, .118, -.078, .214, .164, .338)
    oval(0x4f3941, 0, .174, -.335, .126, .065, .157, .36)
    oval(0xfff4d2, 0, .255, .224, .119, .044, .107)
  })
  const heads=paintedAnimal(scene,'Mallard heads',count,oval=>{
    oval(0x136052,0,.09,.015,.137,.144,.141)
    oval(0xffb02b,0,.064,.167,.092,.034,.112)
    for(const s of sides)oval(0x21182b,s*.103,.12,.095,.021,.024,.021)
  })
  const wings=sides.map(s=>paintedAnimal(scene,'Mallard wings',count,oval=>{
    oval(0xb89b80,s*.047,0,-.088,.069,.09,.24,.024,-.36*s)
    oval(0x335184,s*.07,.007,-.208,.041,.04,.116,.06,-.48*s)
    oval(0xf39a37,s*.003,-.246,-.145,.064,.016,.094)
  }))
  const wakes=animalBatch(scene,'Mallard wakes',new T.RingGeometry(.94,1,40).rotateX(-PI/2),
    new T.MeshBasicMaterial({color:0xd7fcff,transparent:true,opacity:.42,depthWrite:false}),2*count)
  wakes.castShadow=wakes.receiveShadow=false
  const joint=new T.Object3D(),matrix=new T.Matrix4()
  function jointAt(batch,i,parent,x,y,z,pitch,yaw,roll){
    joint.position.set(x,y,z)
    joint.rotation.set(pitch,yaw,roll)
    joint.updateMatrix()
    batch.setMatrixAt(i,matrix.multiplyMatrices(parent,joint.matrix))
  }
  ducks.pose=(i,parent,t)=>{
    const u=t+i*3.48,flap=Math.pow(Math.max(0,sin(u*1.1)),8)
    ducks.setMatrixAt(i,parent)
    joint.scale.setScalar(1)
    jointAt(heads,i,parent,0,.255,.224,.08*sin(u*4)+.64*flap,.6*sin(u*1.73),0)
    for(let j=0;j<2;j++){
      const s=sides[j],f=(u*.84+.5*j)%1
      jointAt(wings[j],i,parent,.119*s,.183,0,.19*sin(u*7+s),s*flap*.39,s*flap*(.55+.46*cos(17*u)))
      const r=.21+.38*f
      matrix.makeRotationY(Math.atan2(parent.elements[8],parent.elements[10]))
      matrix.scale(joint.scale.set(r,1,.7*r))
      matrix.setPosition(parent.elements[12]-(.23+f*.52)*parent.elements[8],.032,
        parent.elements[14]-(.23+f*.52)*parent.elements[10])
      wakes.setMatrixAt(2*i+j,matrix)
      joint.scale.setScalar(1)
    }
  }
  ducks.flush=()=>{
    for(const mesh of [ducks,heads,...wings])finishBatch(mesh,count)
    finishBatch(wakes,2*count)
  }
  return ducks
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
