import * as T from 'three'
import { FIELDS, inStructureFootprint, waterLevelAt } from './island.js'
import { animalBatch, createSheep, finishBatch } from './animals.js'
import { createAquatic } from './aquatic.js'
import { loadPropTemplate } from './propsLoader.js'
const { sin, cos, hypot, PI } = Math
const TAU = 2 * PI

// A flock or a patch of butterflies shares one dynamic vertex buffer. Wing
// joints move in local space before the banking and heading transforms.
function flock(scene, maxTriangles, lit = true) {
  const p = new Float32Array(maxTriangles * 9)
  const c = new Float32Array(maxTriangles * 9)
  const geo = new T.BufferGeometry()
  const position = new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(c, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setAttribute('color', colors)
  const Material = lit ? T.MeshLambertMaterial : T.MeshBasicMaterial
  const mesh = new T.Mesh(
    geo,
    new Material({ vertexColors: true, side: T.DoubleSide, ...(lit ? { flatShading: true } : {}) })
  )
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  scene.add(mesh)
  let i = 0
  function point(v, col) {
    p[i] = v[0]
    p[i + 1] = v[1]
    p[i + 2] = v[2]
    col.toArray(c, i)
    i += 3
  }
  return {
    mesh,
    tri(a, b, d, color) {
      point(a, color)
      point(b, color)
      point(d, color)
    },
    finish() {
      mesh.visible = i > 0
      if (!i) return
      // Flat shading uses screen derivatives. Only upload the visible prefix.
      geo.setDrawRange(0, i / 3)
      for (const attribute of [position, colors]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, i)
        attribute.needsUpdate = true
      }
      i = 0
    }
  }
}

export function createGulls(scene, routes) {
  const { mesh, tri, finish } = flock(scene, 88 * 20, false)
  mesh.name = 'Circling gulls'
  const dark = new T.Color(0x463e49),
    light = new T.Color(0xead7b7),
    slate = new T.Color(0xa39690)
  // Flocks above the inlet, cape, Starlight Lagoon, Emerald Tidepool, Pinecrest, and Blossom Coast.
  const birds = []
  for (const [x, z, y, r, count, start] of routes ?? [
    [-17, -3, 20, 24, 6, -0.8],
    [-48, 41, 12, 22, 5, 2],
    [56, -16, 31, 33, 6, 4],
    [6, -60, 35, 27, 4, 4.7],
    [106, 92, 19, 28, 6, 1.3],
    [-96, -88, 28, 28, 5, 3.1],
    [-124, 34, 34, 24, 5, 5.2],
    [-116, 126, 21, 24, 6, 0.7],
    [172, -38, 25, 26, 5, 2.4],
    [-68, -152, 39, 26, 5, 4.1],
    [-57, -1, 25, 27, 4, 0.3],
    [-175, -155, 37, 28, 5, 5.5],
    [-45, -255, 65, 40, 4, 1.1],
    [-206, 209, 24, 35, 5, 2.6],
    [-111, 260, 31, 32, 6, 3.7],
    [-5, 225, 23, 31, 5, 4.2]
  ]) {
    for (let i = 0; i < count; i++) {
      birds.push({
        x: x + 2 * cos(7 * i),
        z: z + 4 * sin(i * 2.1),
        y: y + sin(2 * i) * 1.1 + i * 0.67,
        r: r + 3.7 * sin(i * 2),
        phase: start + i * 0.175,
        freq: 5.7 + i * 0.28
      })
    }
  }
  function update(t, day, viewer) {
    mesh.visible = day > 0.07
    if (!mesh.visible) return
    mesh.material.color.setScalar(0.26 + 0.74 * day)
    for (const { x, z, y, r, phase, freq } of birds) {
      if ((x - viewer.x) ** 2 + (z - viewer.z) ** 2 > 210 ** 2) continue
      const a = t * 0.149 + phase
      const bank = 0.15 + 0.16 * sin(a * 3.7)
      const bx = x + r * cos(a),
        by = y + sin(1.1 * a + phase) * 1.63,
        bz = z + r * 0.71 * sin(a)
      const len = hypot(sin(a), cos(a) * 0.71),
        dx = -sin(a) / len,
        dz = (cos(a) * 0.71) / len
      const flap =
        0.28 + 0.55 * sin(t * freq + phase) * T.MathUtils.smoothstep(sin(t * 0.93 + phase * 8), -0.4, 0.7)
      function at(u, h, v) {
        const span = u * cos(bank) - h * sin(bank)
        return [bx + span * dz + dx * v, by + h * cos(bank) + u * sin(bank), bz - span * dx + dz * v]
      }
      const beak = at(0, 0.02, 0.42),
        tail = at(0, 0.08, -0.39),
        low = at(0, -0.085, 0.02)
      for (const s of [-1, 1]) {
        const neck = at(s * 0.083, 0.017, 0.166),
          back = at(s * 0.049, 0.012, -0.19)
        const elbow = at(s * 0.39, flap * 0.42, 0.089),
          wrist = at(s * 0.58, flap * 0.55 - 0.028, -0.09)
        const rear = at(s * 0.41, flap * 0.42 - 0.026, -0.16)
        const tip = at(s * (0.88 - 0.14 * Math.abs(flap)), flap * 0.72 - 0.145, -0.28)
        tri(neck, back, beak, slate)
        tri(back, tail, at(s * 0.117, 0.072, -0.37), dark)
        tri(back, tail, low, slate)
        tri(neck, beak, low, dark)
        tri(neck, low, back, slate)
        tri(neck, back, elbow, light)
        tri(elbow, back, rear, slate)
        tri(elbow, rear, wrist, slate)
        tri(rear, wrist, tip, dark)
        tri(wrist, elbow, tip, dark)
      }
    }
    finish()
  }
  return update
}

export function createButterflies(scene, height, patches, fields = FIELDS) {
  const colors = [0xff952c, 0xffdc56, 0xfffaf2, 0x5fe3f4, 0xf87639, 0xffa6c9].map((c) => new T.Color(c))
  const black = new T.Color(0x553644),
    cream = new T.Color(0xffeb96)
  const meadow = []
  for (const [x, z] of patches ?? [
    [6.4, 48.2],
    [10.6, 48.6],
    [14, 37],
    [-7, 53],
    [35, 27],
    [63, 20],
    [56, -32],
    [-29, -50],
    [48, -6],
    [45, 44],
    [17, -31],
    [7, -42],
    [-92, -86],
    [-74, -72],
    [-114, -92],
    [98, 66],
    [106, 98],
    [154, -40],
    [164, -44],
    [48, -120],
    [30, -112],
    [-68, -146],
    [-102, 118],
    [-122, 34],
    [204, -84],
    [-52, -246],
    [-55, 8],
    [-204, 207],
    [1, 221]
  ]) {
    for (let i = 0; i < 4; i++) meadow.push([x + 1.09 * cos(i * 2.4), z + 0.87 * sin(i * 3.5)])
  }
  const beeStart = []
  for (const field of fields) {
    if (field.kind === 'wheat') continue
    for (let i = 0; i < 32; i++) {
      const a = i * 2.39996, r = Math.sqrt((i + 1) / 36)
      const target = i % 3 ? beeStart : meadow
      target.push([field.x + cos(a) * r * field.rx, field.z + sin(a) * r * field.rz])
    }
  }
  const beeIndex = meadow.length
  meadow.push(...beeStart)
  const { mesh, tri, finish } = flock(scene, meadow.length * 24)
  mesh.name = 'groundcover butterflies and bees'
  const gold = new T.Color(0xffb626), white = new T.Color(0xc5edfa)
  function update(t, day, viewer) {
    mesh.visible = day > 0.41
    if (!mesh.visible) return
    for (let i = 0; i < meadow.length; i++) {
      const center = meadow[i]
      const bee = i >= beeIndex
      if ((center[0] - viewer.x) ** 2 + (center[1] - viewer.z) ** 2 > (bee ? 19 : 35) ** 2) continue
      const a = t * (0.64 + (i % 5) * 0.12) + i * 3.65
      const x = center[0] + 0.97 * cos(a) + 0.39 * sin(3.8 * a)
      const z = center[1] + 0.74 * sin(1.67 * a)
      const y = height(x, z) + 0.82 + 0.28 * sin(2.53 * a) + 0.11 * sin(a * 6.34)
      const f = 0.48 + 0.88 * sin(t * ((bee ? 64 : 27) + (i % 6)) + i * 2)
      const yaw = a + 0.63 * cos(a * 2.26)
      const span = (bee ? 0.056 : 0.08) + 0.012 * sin(i * 17)
      const cy = cos(yaw), sy = sin(yaw)
      const top = colors[i % colors.length]
      for (const s of [-1, 1]) {
        if (bee) {
          // Alternating gold and umber thorax bands with translucent-blue wings.
          const local = (u, v, h) => [x + span * (s * u * cy - v * sy), y + span * h, z + span * (s * u * sy + v * cy)]
          const root = local(0, 0.28, 0.19)
          const reach = 1.13 * cos(f)
          tri(root, local(reach, -0.14, sin(f)), local(reach * 0.83, -0.59, sin(f)), white)
          tri(root, local(reach * 0.83, -0.59, sin(f)), local(0, -0.27, 0.18), white)
          for (let j = 0; j < 4; j++) {
            const v = j * 0.32 - 0.64, w = j === 0 ? 0.06 : 0.38, end = j === 3 ? 0.18 : 0.38
            const tint = j % 2 ? black : gold
            const a = local(0, v, w), b = local(w, v, -0.12)
            const c = local(0, v + 0.32, end), d = local(end, v + 0.32, -0.12)
            tri(a, b, c, tint)
            tri(c, b, d, tint)
          }
          continue
        }
        const at = (u, v, h = 0) => {
          const offset = s * span * u * cos(f)
          return [
            x + offset * cy - span * v * sy,
            y + span * (u * sin(f) + h),
            z + offset * sy + span * v * cy
          ]
        }
        const b = at(0, 0.21),
          c = at(0, -0.32),
          d = at(0.73, -0.9),
          e = at(0.88, -0.18)
        const g = at(0.64, 0.56),
          h = at(0.36, 0.62)
        tri(b, c, d, top)
        tri(d, e, b, top)
        tri(e, g, b, cream)
        tri(b, g, h, top)
        tri(d, at(0.96, -0.94), e, black)
        tri(b, h, at(0, 0.65), black)
      }
    }
    finish()
  }
  return update
}

function createMotes(scene) {
  let seed = 5839
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const points = new T.BufferGeometry()
  points.setAttribute(
    'position',
    new T.Float32BufferAttribute(Float32Array.from({ length: 380 * 3 }, random), 3)
  )
  const uniforms = { t: { value: 0 }, day: { value: 1 }, origin: { value: new T.Vector3() } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float t,day;
      uniform vec3 origin;
      varying float brightness;
      varying float night;
      void main(){
        float seed=position.z*200.;
        vec3 frame=vec3(40.,10.,40.);
        vec3 wave=vec3(-t*.48+sin(t*.83+seed),sin(t*.73+seed)+.55*cos(t*.9+seed),cos(t*.68-seed));
        vec3 p=mod(position*frame+wave-origin,frame)-frame*.5;
        vec4 view=modelViewMatrix*vec4(origin+p+vec3(0.,3.3,0.),1.);
        night=1.-day;
        brightness=(.56+.44*sin(t*1.9+seed))*smoothstep(1.7,4.,-view.z)*(1.-smoothstep(9.,21.,length(p)));
        brightness*=1.-smoothstep(3.,5.,abs(p.y));
        // A slow individual pulse and low, irregular flight distinguish
        // fireflies from the finer daytime pollen.
        float pulse=pow(.5+.5*sin(t*(1.6+position.y)+seed),3.);
        brightness=mix(brightness,brightness*(.2+2.2*pulse),night);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((29.+night*85.)/max(.2,-view.z),1.,24.);
      }
    `,
    fragmentShader: `
      varying float brightness;
      varying float night;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float glow=pow(max(0.,1.-r),2.)*.65;
        float core=1.-smoothstep(.08,.38,r);
        gl_FragColor=vec4(mix(vec3(1.,.83,.38),vec3(.91,1.,.29),night),brightness*(glow+core)*(.74+.42*night));
        #include <colorspace_fragment>
      }
    `
  })
  const mesh = new T.Points(points, mat)
  mesh.frustumCulled = false
  mesh.name = 'groundcover pollen and fireflies'
  scene.add(mesh)
  return (t, day, position) => {
    uniforms.origin.value.copy(position)
    uniforms.t.value = t
    uniforms.day.value = day
  }
}

// Search for short runs of dry sand along the surf and around the tide pools.
export function crabRuns(height, obstacles = []) {
  const routes = []
  for (const [cx, cz] of [
    [76, 84], [84, 80], [128, 82], [96, 124], [116, 128], [-110, 129], [-122, 118],
    [-135, 134], [-111, 142], [-136, 250], [-172, 220], [-190, 233], [0, 261]
  ]) {
    for (let j = 0; j < 110; j++) {
      const angle = j * 2.39996
      const x = cx + Math.sqrt(j) * cos(angle), z = cz + Math.sqrt(j) * sin(angle)
      if (height(x, z) > 1 || height(x, z) < 0.12 || inStructureFootprint(x, z, 0.2)) continue
      if (obstacles.some(o => (x-o.x)**2+(z-o.z)**2 < (o.r+1.37)**2)) continue
      const yaw = Math.atan2(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1))
      const dx = 0.92 * cos(yaw), dz = -0.92 * sin(yaw)
      if ([-1, -0.5, 0.5, 1].some((s) => {
        const y = height(x + s * dx, z + s * dz)
        return y < 0.06 || y > 1.2
      })) continue
      routes.push({ x, z, yaw, dx, dz, phase: routes.length * 1.9 })
      break
    }
  }
  return routes
}

function createCrabs(scene, height, obstacles) {
  const crabs = crabRuns(height, obstacles)
  let mesh
  loadPropTemplate('coastal_crab').then((parts) => {
    if (!parts?.length) return
    mesh = animalBatch(scene, 'Sand crabs', parts[0].geo, parts[0].mat, crabs.length)
    mesh.castShadow = true
  })
  const pose = new T.Object3D()
  return (t, viewer) => {
    if (!mesh) return
    let n = 0
    for (const c of crabs) {
      if ((c.x - viewer.x) ** 2 + (c.z - viewer.z) ** 2 > 39 ** 2) continue
      const stride = sin(t * 1.25 + c.phase)
      const x = c.x + c.dx * stride, z = c.z + c.dz * stride
      pose.position.set(x, height(x, z) + 0.015, z)
      scene.userData.contacts?.shade?.(x,pose.position.y,z,.32)
      pose.rotation.set(0, c.yaw + sin(t * 11 + c.phase) * 0.1, sin(t * 14 + c.phase) * 0.05)
      pose.updateMatrix()
      mesh.setMatrixAt(n++, pose.matrix)
    }
    finishBatch(mesh, n)
  }
}

function createBiomePetals(scene, height, reduced) {
  const geo = new T.CircleGeometry(1, 6).scale(0.087, 0.056, 1)
  const mat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
  const particles = []
  let seed = 9187
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const [cx, cz, count] of [[154, -40, 230], [204, -84, 310], [-96, -88, 180]]) {
    const blossom = cx > 0
    for (let i = 0; i < count; i++) {
      const x = cx + (rnd() - 0.5) * 48, z = cz + (rnd() - 0.5) * 43
      particles.push({
        x, z, groundY: height(x, z), phase: rnd() * TAU, speed: 0.9 + rnd() * 0.7,
        spin: 2.2 + rnd() * 2.5,
        color: new T.Color(blossom ? (i % 2 ? 0xffaccd : 0xffe4ec) : i % 3 ? 0xffcf73 : 0xf48b56)
      })
    }
  }
  const mesh = animalBatch(scene, 'groundcover sakura petals and birch leaves', geo, mat, particles.length)
  const dummy = new T.Object3D()
  return (t, day, viewer) => {
    let n = 0
    mat.color.setScalar(0.22 + day * 0.78)
    if (day > 0.12) {
      for (let i = 0; i < particles.length; i += reduced ? 4 : 1) {
        const p = particles[i]
        if ((p.x - viewer.x) ** 2 + (p.z - viewer.z) ** 2 + (p.groundY - viewer.y) ** 2 > 35 ** 2) continue
        const cycle = (t * 0.11 * p.speed + p.phase) % 1
        const drift = sin(t * 1.4 + p.phase)
        const x=p.x+3*cycle+drift+1.2*sin(.76*t+p.z*.28)
        const z=p.z+cos(t*1.1+p.phase)+sin(cycle*8+t*.49)
        const level=waterLevelAt(x,z)
        const y=Math.max(level+.04,p.groundY+.08+(1-cycle)*8.2)
        dummy.position.set(x,y,z)
        if(y<=level+.06) dummy.rotation.set(-PI*.5,0,p.phase)
        else dummy.rotation.set(t * p.spin, t * p.spin * 0.7, p.phase)
        dummy.scale.setScalar(Math.min(1, 8 * cycle, 6 * (1 - cycle)))
        dummy.updateMatrix()
        mesh.setMatrixAt(n, dummy.matrix)
        mesh.setColorAt(n++, p.color)
      }
    }
    if (n) mesh.instanceColor.needsUpdate = true
    finishBatch(mesh, n)
  }
}

export function createWildlife(scene, height, reduced = false, obstacles = []) {
  const gulls = createGulls(scene)
  const butterflies = createButterflies(scene, height)
  const motes = createMotes(scene)
  const aquatic = createAquatic(scene, height, reduced)
  const crabs = createCrabs(scene, height, obstacles)
  const petals = createBiomePetals(scene, height, reduced)
  const sheep = createSheep(scene, height, obstacles)
  return function update(time, day, position, motor, lit = false) {
    const t = reduced ? time * 0.55 : time
    gulls(t, day, position)
    butterflies(t, day, position)
    motes(t, day, position)
    aquatic(time, day, position, lit)
    crabs(t, position)
    petals(t, day, position)
    sheep(t, position)
  }
}
