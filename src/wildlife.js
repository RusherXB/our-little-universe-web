import * as T from 'three'
import { BLOSSOM_POND, ORCHARD_POND, WATER_LEVEL } from './island.js'
import { loadPropTemplate } from './propsLoader.js'
const { sin, cos, hypot, max, PI } = Math
const TAU = 2 * PI

// A flock or a patch of butterflies shares one dynamic vertex buffer. Wing
// joints move in local space before the banking and heading transforms.
function flock(scene, maxTriangles, lit = true) {
  const p = new Float32Array(maxTriangles * 9)
  const c = new Float32Array(maxTriangles * 9)
  const geo = new T.BufferGeometry()
  const position = new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(c, 3)
  geo.setAttribute('position', position)
  geo.setAttribute('color', colors)
  const Material = lit ? T.MeshLambertMaterial : T.MeshBasicMaterial
  const mesh = new T.Mesh(
    geo,
    new Material({ vertexColors: true, side: T.DoubleSide, ...(lit ? { flatShading: true } : {}) })
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  let i = 0,
    changeColors = true
  function point(v, col) {
    p[i] = v[0]
    p[i + 1] = v[1]
    p[i + 2] = v[2]
    if (changeColors) col.toArray(c, i)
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
      position.needsUpdate = true
      geo.setDrawRange(0, i / 3)
      if (changeColors) {
        colors.needsUpdate = true
        changeColors = false
      }
      if (lit) geo.computeVertexNormals()
      i = 0
    }
  }
}

function createGulls(scene) {
  const { mesh, tri, finish } = flock(scene, 56 * 20, false)
  const dark = new T.Color(0x463e49),
    light = new T.Color(0xead7b7),
    slate = new T.Color(0xa39690)
  // Flocks above the inlet, cape, Starlight Lagoon, Emerald Tidepool, Pinecrest, and Blossom Coast.
  const birds = []
  for (const [x, z, y, r, count, start] of [
    [-17, -3, 20, 24, 6, -0.8],
    [-48, 41, 12, 22, 5, 2],
    [56, -16, 31, 33, 6, 4],
    [6, -60, 35, 27, 4, 4.7],
    [106, 92, 19, 28, 6, 1.3],
    [-96, -88, 28, 28, 5, 3.1],
    [-124, 34, 34, 24, 5, 5.2],
    [-116, 126, 21, 24, 6, 0.7],
    [172, -38, 25, 26, 5, 2.4],
    [-68, -152, 34, 26, 5, 4.1]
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
  function update(t, day) {
    mesh.visible = day > 0.07
    mesh.material.color.setScalar(0.26 + 0.74 * day)
    for (const { x, z, y, r, phase, freq } of birds) {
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

function createButterflies(scene, height) {
  const { mesh, tri, finish } = flock(scene, 112 * 12)
  const colors = [0xff952c, 0xffdc56, 0xfffaf2, 0x5fe3f4, 0xf87639, 0xffa6c9].map((c) => new T.Color(c))
  const black = new T.Color(0x553644),
    cream = new T.Color(0xffeb96)
  const meadow = []
  for (const [x, z] of [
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
    [-122, 34]
  ]) {
    for (let i = 0; i < 4; i++) meadow.push([x + 1.09 * cos(i * 2.4), z + 0.87 * sin(i * 3.5)])
  }
  function update(t, day) {
    mesh.visible = day > 0.41
    if (!mesh.visible) return
    for (let i = 0; i < meadow.length; i++) {
      const center = meadow[i]
      const a = t * (0.64 + (i % 5) * 0.12) + i * 3.65
      const x = center[0] + 0.97 * cos(a) + 0.39 * sin(3.8 * a)
      const z = center[1] + 0.74 * sin(1.67 * a)
      const y = height(x, z) + 0.82 + 0.28 * sin(2.53 * a) + 0.11 * sin(a * 6.34)
      const f = 0.48 + 0.88 * sin(t * (27 + (i % 6)) + i * 2)
      const yaw = a + 0.63 * cos(a * 2.26)
      const span = 0.073 + 0.019 * sin(i * 17)
      const top = colors[i % colors.length]
      for (const s of [-1, 1]) {
        const at = (u, v, h = 0) => {
          const offset = s * span * u * cos(f)
          return [
            x + offset * cos(yaw) - span * v * sin(yaw),
            y + span * (u * sin(f) + h),
            z + offset * sin(yaw) + span * v * cos(yaw)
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
        gl_FragColor=vec4(mix(vec3(1.,.83,.38),vec3(1.,.97,.45),night),brightness*(glow+core)*(.74+.42*night));
      }
    `
  })
  const mesh = new T.Points(points, mat)
  mesh.frustumCulled = false
  mesh.name = 'groundcover pollen'
  scene.add(mesh)
  return (t, day, position) => {
    uniforms.origin.value.copy(position)
    uniforms.t.value = t
    uniforms.day.value = day
  }
}

// Colorful Koi & coastal fish schools gliding beneath water surface of Starlight Lagoon, Emerald Tidepool & highland ponds.
function createFish(scene) {
  const schools = []
  const hubs = [
    { x: 96, y: -0.38, z: 84, r: 5.2, count: 8 },
    { x: 117, y: -0.38, z: 86, r: 5.4, count: 8 },
    { x: 94, y: -0.38, z: 112, r: 4.8, count: 7 },
    { x: -120, y: -0.36, z: 132, r: 5.0, count: 7 },
    { x: BLOSSOM_POND.x, y: BLOSSOM_POND.waterY - 0.56, z: BLOSSOM_POND.z, r: 4.0, count: 8 },
    { x: ORCHARD_POND.x, y: ORCHARD_POND.waterY - 0.52, z: ORCHARD_POND.z, r: 3.6, count: 7 }
  ]
  const palette = [0xff793b, 0xffd05a, 0xffede0, 0x4fd5e0, 0xf25b38]
  for (const h of hubs) {
    for (let i = 0; i < h.count; i++) {
      schools.push({
        cx: h.x + sin(i * 1.7) * 1.4,
        y: h.y - (i % 3) * 0.08,
        cz: h.z + cos(i * 1.3) * 1.4,
        r: h.r * (0.62 + 0.36 * ((i * 3) % 5) * 0.2),
        speed: 0.45 + (i % 4) * 0.14,
        phase: i * 0.85 + h.x * 0.1,
        color: new T.Color(palette[i % palette.length]),
        scale: 0.82 + (i % 3) * 0.18
      })
    }
  }
  let fishMesh = null
  loadPropTemplate('fish_school').then((parts) => {
    if (!parts || !parts.length) return
    const p = parts[0]
    const geo = p.geo.clone()
    // Orient sculpted fish nose from -Z (glTF) to +Z so atan2(dx, dz) swims forward
    geo.rotateY(PI)
    const mat = p.mat.clone()
    mat.color.setHex(0xffffff)
    const im = new T.InstancedMesh(geo, mat, schools.length)
    im.frustumCulled = false
    for (let i = 0; i < schools.length; i++) im.setColorAt(i, schools[i].color)
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    scene.add(im)
    fishMesh = im
  })
  const dummy = new T.Object3D()
  return (t) => {
    if (!fishMesh) return
    for (let i = 0; i < schools.length; i++) {
      const f = schools[i]
      const a = t * f.speed + f.phase
      const x = f.cx + cos(a) * f.r
      const z = f.cz + sin(a) * f.r * 0.78
      const dx = -sin(a) * f.r
      const dz = cos(a) * f.r * 0.78
      const wiggle = sin(t * 9.5 + f.phase) * 0.16
      dummy.position.set(x, f.y + sin(t * 2 + f.phase) * 0.035, z)
      dummy.rotation.set(0, Math.atan2(dx, dz) + wiggle, 0)
      dummy.scale.setScalar(f.scale)
      dummy.updateMatrix()
      fishMesh.setMatrixAt(i, dummy.matrix)
    }
    fishMesh.instanceMatrix.needsUpdate = true
  }
}

// Tiny stylized beach crabs scuttling sideways across verified sandy beaches (zero grass spawns!).
function createCrabs(scene, height) {
  const spots = [
    [76, 84, 0.3],
    [80, 80, -0.4],
    [96, 72, 0.1],
    [116, 72, -0.3],
    [128, 76, 0.45],
    [132, 80, -0.5],
    [96, 124, 0.25],
    [116, 128, -0.25]
  ]
  const crabs = spots.map(([x, z, a], i) => ({ x, z, a, phase: i * 1.9 }))
  let crabMesh = null
  loadPropTemplate('coastal_crab').then((parts) => {
    if (!parts || !parts.length) return
    const p = parts[0]
    const im = new T.InstancedMesh(p.geo, p.mat, crabs.length)
    im.frustumCulled = false
    im.castShadow = true
    scene.add(im)
    crabMesh = im
  })
  const dummy = new T.Object3D()
  return (t) => {
    if (!crabMesh) return
    for (let i = 0; i < crabs.length; i++) {
      const c = crabs[i]
      const stride = sin(t * 1.25 + c.phase)
      const x = c.x + cos(c.a) * stride * 1.2
      const z = c.z + sin(c.a) * stride * 1.2
      const y = max(WATER_LEVEL + 0.08, height(x, z)) + 0.015
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, c.a + sin(t * 11 + c.phase) * 0.1, sin(t * 14 + c.phase) * 0.05)
      dummy.updateMatrix()
      crabMesh.setMatrixAt(i, dummy.matrix)
    }
    crabMesh.instanceMatrix.needsUpdate = true
  }
}

// Gently drifting glowing lotus wood-and-paper water lanterns across Starlight Lagoon & Blossom Pond.
function createWaterLanterns(scene) {
  const lanterns = [
    [92, 86, 2.8, 0.04],
    [102, 82, 3.1, 0.03],
    [112, 84, 2.6, -0.03],
    [120, 88, 3.4, -0.04],
    [96, 108, 2.9, 0.03],
    [116, 108, 3.2, -0.03],
    [88, 104, 2.5, 0.02],
    [124, 100, 3.0, -0.02],
    [BLOSSOM_POND.x - 2, BLOSSOM_POND.z + 1.5, 1.8, BLOSSOM_POND.waterY],
    [BLOSSOM_POND.x + 2.2, BLOSSOM_POND.z - 1.2, 1.6, BLOSSOM_POND.waterY]
  ]
  const partMeshes = []
  const glassMats = []
  loadPropTemplate('water_lantern').then((parts) => {
    if (!parts || !parts.length) return
    for (const part of parts) {
      const im = new T.InstancedMesh(part.geo, part.mat, lanterns.length)
      im.frustumCulled = false
      scene.add(im)
      partMeshes.push(im)
      if (part.isGlass) glassMats.push(part.mat)
    }
  })
  const dummy = new T.Object3D()
  const dayCol = new T.Color(0xf2d5a0),
    nightCol = new T.Color(0xffe08a)
  return (t, day) => {
    if (!partMeshes.length) return
    for (const m of glassMats) m.color.copy(nightCol).lerp(dayCol, day * 0.78)
    for (let i = 0; i < lanterns.length; i++) {
      const [bx, bz, r, pondY] = lanterns[i]
      const isPond = i >= 8
      const baseY = isPond ? pondY + 0.015 : WATER_LEVEL + 0.02
      const a = t * 0.14 + i * 1.15
      const x = bx + cos(a) * r
      const z = bz + sin(a * 0.8) * r * 0.7
      const bob = sin(t * 2.1 + i * 1.7) * 0.032
      dummy.position.set(x, baseY + bob, z)
      dummy.rotation.set(sin(t * 1.6 + i) * 0.04, t * 0.2 + i, cos(t * 1.4 + i) * 0.04)
      dummy.updateMatrix()
      for (const im of partMeshes) im.setMatrixAt(i, dummy.matrix)
    }
    for (const im of partMeshes) im.instanceMatrix.needsUpdate = true
  }
}

// Falling pink sakura petals in Blossom Terrace and golden/coral leaves in Whispering Birch Grove.
function createBiomePetals(scene, height) {
  const geo = new T.PlaneGeometry(0.16, 0.12)
  const mat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
  const particles = []
  let seed = 9187
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 120; i++) {
    const isBlossom = i < 64
    const cx = isBlossom ? 154 : -96
    const cz = isBlossom ? -40 : -88
    const x = cx + (rnd() - 0.5) * 44
    const z = cz + (rnd() - 0.5) * 40
    particles.push({
      x,
      z,
      groundY: height(x, z),
      phase: rnd() * TAU,
      speed: 0.9 + rnd() * 0.7,
      spin: 2.2 + rnd() * 2.5,
      color: new T.Color(isBlossom ? (i % 2 ? 0xffbfd4 : 0xffe4ec) : i % 3 ? 0xffcf73 : 0xf48b56)
    })
  }
  const mesh = new T.InstancedMesh(geo, mat, particles.length)
  mesh.frustumCulled = false
  for (let i = 0; i < particles.length; i++) mesh.setColorAt(i, particles[i].color)
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  scene.add(mesh)
  const dummy = new T.Object3D()
  return (t, day) => {
    mesh.visible = day > 0.15
    if (!mesh.visible) return
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      const cycle = (t * 0.11 * p.speed + p.phase) % 1
      const fall = (1 - cycle) * 8.2
      dummy.position.set(p.x + sin(t * 1.4 + p.phase) * 1.15, p.groundY + 0.35 + fall, p.z + cos(t * 1.1 + p.phase) * 0.85)
      dummy.rotation.set(t * p.spin, t * p.spin * 0.7, p.phase)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function createWildlife(scene, height) {
  const gulls = createGulls(scene)
  const butterflies = createButterflies(scene, height)
  const motes = createMotes(scene)
  const fish = createFish(scene)
  const crabs = createCrabs(scene, height)
  const waterLanterns = createWaterLanterns(scene)
  const petals = createBiomePetals(scene, height)
  return function update(time, day, position) {
    gulls(time, day)
    butterflies(time, day)
    motes(time, day, position)
    fish(time)
    crabs(time)
    waterLanterns(time, day)
    petals(time, day)
  }
}
