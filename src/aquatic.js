import * as T from 'three'
import { BLOSSOM_POND, ORCHARD_POND } from './island.js'
import { animalBatch, duckFlock, finishBatch } from './animals.js'
import { ripplePool } from './effects.js'
import { loadPropTemplate } from './propsLoader.js'

const { sin, cos, PI, min, max, atan2 } = Math
const TAU = 2 * PI
const palette = [0xff793b, 0xffd05a, 0xffede0, 0x4fd5e0, 0xf25b38].map((c) => new T.Color(c))

// Shared water routes for the fish, mallards and lanterns. Fit the orbit
// once, testing the whole track against the actual triangulated bed.
function fitOrbit(height, x, z, radius, level = 0) {
  for (let r = radius; r > 0.8; r *= 0.84) {
    let clear = true
    for (let j = 0; j < 64; j++) {
      const a = (TAU * j) / 64
      if (height(x + cos(a) * r, z + sin(a) * r * 0.68) > level - 0.94) {
        clear = false
        break
      }
    }
    if (clear) return { x, z, r, level }
  }
  return null
}

export function fishRoutes(height, habitats) {
  const shoals = []
  // x, z, radius, count, leap period (seconds), water level
  const sites = habitats ?? [
    [95, 83, 5.2, 8, 14],
    [118, 84, 5.4, 8, 19],
    [95, 113, 4.8, 7, 15],
    [119, 112, 4.8, 7, 18],
    [-120, 132, 5, 7],
    [-61, -16.5, 4.4, 6, 13],
    [-54, 21, 5.1, 8, 17],
    [-33, 0, 4.3, 6, 15],
    [-171, 239, 4.5, 7],
    [-140, 236, 4.2, 7],
    [-203, 252, 6, 6],
    [2, 269, 5, 7],
    [-151, 213, 5, 7],
    [BLOSSOM_POND.x, BLOSSOM_POND.z, 4, 8, 0, BLOSSOM_POND.waterY],
    [ORCHARD_POND.x, ORCHARD_POND.z, 3.6, 7, 0, ORCHARD_POND.waterY]
  ]
  for (const [x, z, radius, count, period, level] of sites) {
    for (let i = 0; i < count; i++) {
      const orbit = fitOrbit(
        height,
        x + sin(i * 1.7),
        z + cos(i * 1.3) * 0.82,
        radius * (0.85 + 0.13 * cos(i * 2.6)),
        level
      )
      if (!orbit) continue
      shoals.push({
        ...orbit,
        period: i ? 0 : period,
        depth: 0.37 + (i % 3) * 0.08,
        speed: 0.47 + 0.03 * sin(i + x),
        phase: i * 0.41 + x * 0.1,
        color: palette[i % palette.length],
        scale: 0.99 + (i % 3) * 0.19,
        airborne: false
      })
    }
  }
  return shoals
}

// A short ballistic arc above the usual track. Pitch follows the velocity
// and both crossings of the waterline leave a ring at the crossing point.
export function sampleFish(f, t, reduced, pose) {
  const a = f.speed * t + f.phase
  const phase = f.period && !reduced ? (t + Math.abs(f.x) * 0.36) % f.period : 2
  const u = min(1, phase / 1.05)
  const lift = 4.9 * u * (1 - u)
  const y = f.level - f.depth + 0.042 * sin(t * 2 + f.phase) + lift
  const pitch = u < 1 ? -atan2((4.9 * (1 - 2 * u)) / 1.05, 2.2) * min(1, lift * 4) : 0
  const heading = atan2(-sin(a), cos(a) * 0.68)
  pose.position.set(f.x + cos(a) * f.r, y, f.z + sin(a) * f.r * 0.68)
  pose.rotation.set(pitch, heading + sin(t * 9.5 + f.phase) * 0.12, 0, 'YXZ')
  pose.scale.setScalar(f.scale)
  pose.updateMatrix()
  return y > f.level
}

export function createFish(scene, height, reduced, rings, habitats) {
  const shoals = fishRoutes(height, habitats)
  if(!shoals.length) return () => {}
  let mesh
  const pose = new T.Object3D()
  const clock = { value: 0 }
  loadPropTemplate('fish_school').then((parts) => {
    if (!parts?.length) return
    const geo = parts[0].geo.clone().rotateY(PI)
    const mat = parts[0].mat.clone()
    mat.color.setHex(0xffffff)
    mat.emissive.setHex(0x231708)
    // Bend only the trailing half of the body, with a phase offset per fish.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.tailClock = clock
      shader.vertexShader =
        'uniform float tailClock;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        transformed.x += .076*smoothstep(.025,.34,-position.z)*
          sin(10.*tailClock + position.z*8. + instanceMatrix[3].x);`
        )
    }
    mesh = animalBatch(scene, 'Shoals of koi', geo, mat, shoals.length)
  })
  return (time, viewer) => {
    if (!mesh) return
    clock.value = time
    let n = 0
    for (const f of shoals) {
      if ((f.x - viewer.x) ** 2 + (f.z - viewer.z) ** 2 + (f.level - viewer.y) ** 2 > 48 ** 2) {
        f.airborne = false
        continue
      }
      const jumping = sampleFish(f, time, reduced, pose)
      if (jumping !== f.airborne) {
        rings.emit(time, pose.position.x, f.level, pose.position.z, jumping ? 0.52 : 0.9)
        if(!jumping){
          scene.userData.contacts?.spawnBurst?.('water',pose.position)
          scene.userData.contacts?.fishSplash?.(pose.position)
        }
        f.airborne = jumping
      }
      mesh.setMatrixAt(n, pose.matrix)
      mesh.setColorAt(n++, f.color)
    }
    if (n) mesh.instanceColor.needsUpdate = true
    finishBatch(mesh, n)
  }
}

function createDucks(scene, height, rings) {
  const birds = []
  for (const [x, z, r, level] of [
    [-60, 21, 6],
    [-34, -6, 5],
    [104, 80, 6],
    [89, 101, 4.6],
    [170, -49, 4.9, BLOSSOM_POND.waterY],
    [24, -114, 4.4, ORCHARD_POND.waterY]
  ]) {
    const orbit = fitOrbit(height, x, z, r, level)
    if (!orbit) continue
    for (let i = 0; i < 3; i++) {
      birds.push({ ...orbit, phase: z - (i * 1.44) / orbit.r, size: i ? 0.64 : 1, next: 0 })
    }
  }
  const mesh = duckFlock(scene, birds.length)
  const pose = new T.Object3D()
  return (time, viewer) => {
    let n = 0
    for (const b of birds) {
      if ((b.x - viewer.x) ** 2 + (b.z - viewer.z) ** 2 + (b.level - viewer.y) ** 2 > 66 ** 2) continue
      const a = (time * 0.78) / b.r + b.phase
      const x = b.x + b.r * cos(a),
        z = b.z + 0.68 * b.r * sin(a)
      const yaw = atan2(-sin(a), 0.68 * cos(a))
      if (time >= b.next) {
        rings.emit(time, x - 0.27 * sin(yaw), b.level, z - 0.27 * cos(yaw), b.size * 0.55)
        b.next = time + 1.13 + 0.16 * cos(b.phase)
      }
      scene.userData.contacts?.wet.add(x,b.level,z,b.size*.67)
      scene.userData.contacts?.shade?.(x,b.level,z,.42*b.size,.68*b.size,yaw)
      pose.position.set(x, b.level + 0.014 * sin(time * 2 + b.phase), z)
      pose.rotation.set(0.048 * sin(time * 2 + a), yaw, 0.043 * cos(time * 4 + a), 'YXZ')
      pose.scale.setScalar(b.size)
      pose.updateMatrix()
      mesh.setMatrixAt(n++, pose.matrix)
    }
    finishBatch(mesh, n)
  }
}

function createLanterns(scene, height) {
  const lanterns = [
    [92, 86, 2.8],
    [102, 82, 3.1],
    [112, 84, 2.6],
    [120, 88, 3.4],
    [96, 110, 2.9],
    [116, 111, 3.2],
    [88, 104, 2.5],
    [124, 100, 3],
    [168, -46.5, 1.8, BLOSSOM_POND.waterY],
    [172.2, -49.2, 1.6, BLOSSOM_POND.waterY],
    [-65, -15, 1.9],
    [-48, -14, 2.2],
    [-54, 18, 2.4],
    [-61, 19, 2.7],
    [-36, 5, 2.3],
    [22, -115, 1.5, ORCHARD_POND.waterY]
  ]
    .map((site) => fitOrbit(height, ...site))
    .filter(Boolean)
  const trail=new T.InstancedMesh(new T.CircleGeometry(1,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    color:new T.Color(2.5,1.15,.25),transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),lanterns.length*6)
  trail.name='groundcover lotus wakes'
  trail.frustumCulled=false
  trail.visible=false
  scene.add(trail)
  const trace=new T.Matrix4()
  const meshes = []
  const glass = []
  loadPropTemplate('water_lantern').then((parts) => {
    for (const p of parts ?? []) {
      const mat = p.isGlass ? p.mat.clone() : p.mat
      meshes.push(animalBatch(scene, 'Lotus lanterns', p.geo, mat, lanterns.length))
      if (p.isGlass) glass.push(mat)
    }
  })
  const pose = new T.Object3D()
  const dayCol = new T.Color(0xf2d5a0),
    nightCol = new T.Color(0xffcc66).multiplyScalar(1.8)
  return (t, day, viewer) => {
    if (!meshes.length) return
    for (const mat of glass) mat.color.copy(nightCol).lerp(dayCol, day)
    let n = 0
    for (let i = 0; i < lanterns.length; i++) {
      const b = lanterns[i]
      if ((b.x - viewer.x) ** 2 + (b.z - viewer.z) ** 2 > 92 ** 2) continue
      const a = t * 0.14 + i * 1.15
      if(day<.94)for(let j=0;j<6;j++){
        const lag=a-.063*(j+1),size=(6-j)*(.012+.006*sin(t*3+j*9))
        trace.makeScale(1.6*size,1,size)
        trace.setPosition(b.x+cos(lag)*b.r,b.level+.03,b.z+sin(lag)*b.r*.68)
        trail.setMatrixAt(n*6+j,trace)
      }
      pose.position.set(
        b.x + cos(a) * b.r,
        b.level + 0.016 + sin(t * 2.1 + i * 1.7) * 0.018,
        b.z + sin(a) * b.r * 0.68
      )
      scene.userData.contacts?.wet.add(pose.position.x,b.level,pose.position.z,.19)
      pose.rotation.set(sin(t * 1.6 + i) * 0.04, t * 0.2 + i, cos(t * 1.4 + i) * 0.04)
      pose.updateMatrix()
      for (const mesh of meshes) mesh.setMatrixAt(n, pose.matrix)
      n++
    }
    trail.count=6*n
    trail.visible=n>0&&day<.94
    trail.material.opacity=.34*(1-day)
    if(trail.visible)trail.instanceMatrix.needsUpdate=true
    for (const mesh of meshes) finishBatch(mesh, n)
  }
}

// The main beacon points along +Z before rotation. Let its moving beam catch
// small wave facets, with a soft outer penumbra over the two sheltered bays.
function beaconGlints(scene) {
  const clock = { value: 0 },
    dusk = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { clock, dusk },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 world;
      varying float edge;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xz;
        edge=length(uv*2.-1.);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform float clock,dusk;
      varying vec2 world;
      varying float edge;
      void main(){
        vec2 d = world - vec2(26.,-19.);
        float a=clock*.65;
        vec2 axis=vec2(sin(a),cos(a));
        float along=dot(axis,d);
        float crossBeam=abs(dot(vec2(axis.y,-axis.x),d));
        float width=max(1.,.105*along);
        float strip=1.-smoothstep(.1,width,crossBeam);
        float chop=sin(world.y*10.+clock*2.3+sin(world.x*2.1+clock));
        float fleck=smoothstep(.57,.97,chop)*(.5+.5*cos(world.x*5.9+world.y*1.4-clock));
        gl_FragColor=vec4(1.,.67,.27,dusk*(1.-smoothstep(.79,1.,edge))*strip*(.055+.67*fleck)*smoothstep(0.,25.,along));
        #include <colorspace_fragment>
      }`
  })
  const bays = [
    [-57, 0, 33],
    [106, 98, 36]
  ].map(([x, z, r]) => {
    const mesh = new T.Mesh(new T.CircleGeometry(r, 48).rotateX(-PI / 2), mat)
    mesh.position.set(x, 0.017, z)
    mesh.name = 'groundcover beacon glitter'
    mesh.raycast = () => {}
    mesh.renderOrder = 2
    scene.add(mesh)
    return mesh
  })
  return (time, day, lit) => {
    clock.value = time
    dusk.value = 1 - 0.84 * day
    for (const mesh of bays) {
      const x = mesh.position.x - 26,
        z = mesh.position.z + 19
      const a = time * 0.65
      mesh.visible = Boolean(lit && x * sin(a) + z * cos(a) > 0 && Math.abs(x * cos(a) - z * sin(a)) < 55)
    }
  }
}

export function createAquatic(scene, height, reduced) {
  const rings = ripplePool(scene, 48)
  const fish = createFish(scene, height, reduced, rings)
  const ducks = createDucks(scene, height, rings)
  const lanterns = createLanterns(scene, height)
  const glints = beaconGlints(scene)
  return (t, day, viewer, lit) => {
    fish(t, viewer)
    ducks(t, viewer)
    rings.update(t, day)
    lanterns(t, day, viewer)
    glints(t, day, lit)
  }
}
