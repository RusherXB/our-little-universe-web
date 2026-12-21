import { actorField, bendGLSL } from './quality.js'
import * as T from 'three'
import { FIELDS, VALLEY_MILLS, pathDistance } from './island.js'
import { modelKit, glow, radialTexture } from './beacon.js'
import { plank, finishTimber, rail } from './joinery.js'

const { sin, cos, PI, hypot, abs, max, min } = Math
const tau = PI * 2
const v = (x, y, z) => new T.Vector3(x, y, z)
const teal = 0x277d7a,
  iron = 0x304659,
  brass = 0xe9af57,
  oak = 0x945838
const stone = [0xb6a28c, 0xbaa994, 0xa69483, 0xd4c3a3, 0x958e81]
const spacing = (obstacles, x, z, r) => obstacles.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > (r + o.r) ** 2)

function instances(scene, model, name, placements) {
  const mesh = new T.InstancedMesh(model.geometry, model.material, placements.length)
  const pose = new T.Object3D()
  for (const [i, [x, y, z, yaw, size, tint]] of placements.entries()) {
    pose.position.set(x, y, z)
    pose.rotation.y = yaw
    pose.scale.setScalar(size)
    pose.updateMatrix()
    mesh.setMatrixAt(i, pose.matrix)
    if (tint) mesh.setColorAt(i, tint)
  }
  mesh.name = name
  mesh.castShadow = model.castShadow
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

// Folded leaves, flower cups and seed spikes share one indexed mesh per variety.
function crop(kind) {
  const positions = [],
    colors = [],
    indices = []
  function tip(x, y, z, tint) {
    new T.Color(tint).toArray(colors, positions.length)
    return positions.push(x, y, z) / 3 - 1
  }
  const grain = kind === 'wheat',
    poppy = kind === 'poppy'
  const leaf = grain ? 0xe6b249 : poppy ? 0x79ac45 : 0x679680
  for (let j = 0; j < (poppy ? 3 : 4); j++) {
    const a = j * 2.4,
      dx = cos(a),
      dz = sin(a)
    const x = dx * (j ? 0.25 : 0.03),
      z = dz * (j ? 0.25 : 0.03),
      h = (grain ? 0.89 : 0.66) - j * 0.045
    const root = tip(x * 0.62, -0.18, z * 0.62, grain ? 0x967331 : 0x326045)
    const mid = tip(x * 0.85, h * 0.47, z * 0.85, leaf)
    indices.push(
      root,
      tip(x * 0.62 - 0.055 * dz, -0.18, z * 0.62 + 0.055 * dx, 0x5e7c37),
      tip(x - 0.012 * dz, h, z + 0.012 * dx, leaf),
      root,
      root + 3,
      tip(x + 0.012 * dz, h, z - 0.012 * dx, leaf)
    )
    for (const s of [-1, 1]) {
      indices.push(root, tip(x + 0.13 * dx + 0.18 * s * dz, h * 0.77, z + 0.13 * dz - 0.18 * s * dx, leaf), mid)
    }
    if (poppy) {
      const center = tip(x, h + 0.022, z, 0x501c2c)
      for (let k = 0; k < 6; k++) {
        const u = (k * PI) / 3,
          r = 0.138
        const rim = (b, y, color) => tip(x + cos(b) * r, h + y + cos(b) * 0.044, z + sin(b) * r, color)
        const l = rim(u - 0.57, 0.07, 0xe9342a),
          b = rim(u + 0.57, 0.07, 0xf74a26)
        indices.push(center, l, b, b, l, rim(u, 0.118, 0xff7852))
      }
    } else {
      if (!grain) {
        // Staggered rings of lavender florets taper toward a pale sunlit tip.
        let last
        for (let k = 0; k < 6; k++) {
          const t = k / 5,
            r = [0.023, 0.074, 0.049, 0.063, 0.043, 0.014][k]
          const ring = []
          for (let l = 0; l < 5; l++) {
            const a = (l * tau) / 5 + k * 0.55
            ring.push(
              tip(
                x + 0.076 * dx * t + r * cos(a),
                h - 0.04 + 0.37 * t + 0.019 * sin(a * 2),
                z + 0.076 * dz * t + r * sin(a),
                [0x43426c, 0x8056bb, 0x694694, 0x9666d2, 0xa481e1, 0xe8cfff][k]
              )
            )
          }
          if (last)
            for (let l = 0; l < 5; l++) {
              const next = (l + 1) % 5
              indices.push(last[l], ring[l], last[next], last[next], ring[l], ring[next])
            }
          last = ring
        }
        indices.push(last[0], last[1], last[2], last[0], last[2], last[3], last[0], last[3], last[4])
        continue
      }
      const base = tip(x, h - 0.06, z, 0xd48626)
      const end = tip(x + 0.075 * dx, h + 0.29, z + 0.075 * dz, 0xffed9a)
      for (let k = 0; k < 4; k++) {
        const u = (k * PI) / 2,
          r = 0.064
        const p = tip(x + cos(u) * r, h + 0.1 + 0.04 * (k % 2), z + sin(u) * r, 0xffc849)
        const q = k === 3 ? end + 1 : p + (k % 2 ? 2 : 1)
        indices.push(base, p, q, end, q, p)
        if (k % 2) indices.push(p, end, tip(x + cos(u) * 0.11, h + 0.33, z + sin(u) * 0.11, 0xffe993))
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3
    )
  )
  return g.setIndex(indices)
}

export function fields(scene, height, rand, plots=FIELDS, roads=pathDistance) {
  const wind = { value: 0 },
    walker = { value: v(0, 0, 0) }
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.fieldWind = wind
    shader.uniforms.walkers = scene.userData.contacts?.dry.uniform ?? actorField(4).uniform
    shader.vertexShader =
      'uniform float fieldWind;\n'+bendGLSL +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 stalk=instanceMatrix*vec4(transformed,1.);
      vec2 p=instanceMatrix[3].xz;
      float wave=dot(p,vec2(.81,.46))-fieldWind*1.8;
      float gust=.09+.13*sin(wave)+.11*sin(wave*.58+p.y*.52+sin(wave));
      float bend=max(0.,position.y);
      vec3 push=bendAt(instanceMatrix[3].xyz);
      stalk.xz+=bend*bend*(vec2(gust,gust*.45)+push.xz*1.68);
      stalk.y+=bend*push.y*.56;
      vec4 mvPosition=modelViewMatrix*stalk;
      gl_Position=projectionMatrix*mvPosition;`
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;'
    )
  }
  const models = {}
  const beds = plots.map(({ x, z, rx, rz, kind }) => {
    const places = []
    const pitch = kind === 'lavender' ? 0.95 : 0.63
    for (let row = -rz; row < rz; row += pitch)
      for (let u = -rx; u < rx; u += 0.49) {
        const w = row + 0.48 * sin(u * 0.15) + rand(-0.09, 0.09)
        const a = x + u + rand(-0.11, 0.11),
          b = z + w
        if ((u / rx) ** 2 + (w / rz) ** 2 > rand(0.93, 1.03) || roads(a, b) < 1.75) continue
        if (VALLEY_MILLS.some(([mx, mz]) => hypot(a - mx, b - mz) < 4.4) || hypot(a + 194, b + 157) < 6) continue
        if ((abs(a + 170) < 1.8 && b > -162 && b < -134) || (a > -171 && a < -150 && abs(b + 136.1) < 1.8)) continue
        if (hypot(a + 188, b + 150) < 2.5) continue
        const tint = new T.Color(rand(0.84, 1.2), rand(0.83, 1.11), rand(0.84, 1.13))
        places.push([a, height(a, b), b, rand(0, tau), rand(0.84, 1.23), tint])
      }
    // Distance thinning takes a uniform sample, preserving the field outline.
    for (let i = places.length - 1; i > 0; i--) {
      const j = Math.floor(rand(0, i + 1))
      ;[places[i], places[j]] = [places[j], places[i]]
    }
    const model = (models[kind] ??= new T.Mesh(crop(kind), mat))
    const mesh = instances(scene, model, kind + ' field', places)
    mesh.computeBoundingSphere()
    return { x, z, mesh, count: places.length }
  })
  return (t, p) => {
    wind.value = t
    if (p) walker.value.copy(p)
    for (const { x, z, mesh, count } of beds) {
      const d = hypot(walker.value.x - x, walker.value.z - z)
      mesh.count = Math.round(count * (1 - T.MathUtils.smoothstep(d, 14, 87)))
      mesh.visible = mesh.count > 0
    }
  }
}

function cart(scene, height, obstacles, rand) {
  const kit = modelKit(),
    x = -185,
    z = -155,
    yaw = 0.31
  for (const side of [-1, 1]) {
    const w = 0.87 * side
    for (const [r, t, color] of [
      [0.58, 0.068, oak],
      [0.644, 0.021, iron],
      [0.16, 0.03, brass]
    ])
      kit.add(new T.TorusGeometry(r, t, 6, 26), color, w, 0.655, 0, 0, PI / 2)
    kit.beam(iron, 0.11, v(0, 0.655, 0), v(w * 1.17, 0.655, 0))
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10
      kit.beam(oak, 0.032, v(w, 0.655, 0), v(w, 0.655 + 0.56 * sin(a), 0.56 * cos(a)))
    }
    for (const end of [-1, 1]) plank(kit, oak, 0.094, 0.78, 0.1, 0.65 * side, 1.11, end * 0.99)
    for (let i = 0; i < 3; i++) {
      plank(kit, i === 2 ? teal : 0xbd8152, 0.088, 0.18, 2.15, 0.693 * side, 0.965 + 0.206 * i, 0)
      plank(kit, 0xb57548, 1.29, 0.18, 0.084, 0, 0.965 + 0.206 * i, side * 1.05)
    }
    kit.beam(oak, 0.066, v(0.51 * side, 0.74, -0.95), v(0.45 * side, 0.24, 2.8))
    kit.beam(iron, 0.06, v(0.48 * side, 0.55, 1.64), v(0.48 * side, -0.08, 1.64))
  }
  plank(kit, 0x7e4730, 1.38, 0.16, 2.1, 0, 0.79, 0)
  for (const [y, z0] of [
    [1.31, -0.49],
    [1.31, 0.49],
    [2.08, 0]
  ]) {
    kit.add(new T.CylinderGeometry(0.453, 0.453, 1.12, 24), 0xedb745, 0, y, z0, 0, 0, PI / 2)
    for (const s of [-1, 1]) {
      kit.add(new T.TorusGeometry(0.45, 0.025, 5, 24), 0x9c622e, 0.37 * s, y, z0, 0, PI / 2)
      for (let j = 1; j < 5; j++)
        kit.add(new T.TorusGeometry(j * 0.094, 0.012, 4, 21), 0xd69b37, 0.563 * s, y, z0, 0, PI / 2)
    }
    for (let j = 0; j < 40; j++) {
      const a = rand(0, tau),
        u = rand(-0.48, 0.48)
      kit.beam(
        0xffda78,
        0.012,
        v(u, y + 0.44 * sin(a), z0 + 0.44 * cos(a)),
        v(u + 0.22, y + 0.48 * sin(a), z0 + 0.48 * cos(a)),
        4
      )
    }
  }
  const cart = finishTimber(kit, scene)
  cart.name = 'Harvest cart'
  cart.position.set(x, height(x, z), z)
  cart.rotation.y = yaw
  for (const u of [-0.55, 0.55, 1.85])
    obstacles.push({
      x: x + u * sin(yaw),
      z: z + u * cos(yaw),
      r: u > 1 ? 0.49 : 0.89,
      top: cart.position.y + (u > 1 ? 0.59 : 2.55)
    })
}

// The flume crosses the trail on three vaulted spans. Its outlet becomes a
// shallow irrigation channel along the upper edge of the poppies.
function aqueduct(scene, height, obstacles, floors) {
  const kit = modelKit(),
    x = -170,
    z = -158.1,
    top = 23.36,
    spring = 19.8
  for (let j = 0; j <= 3; j++) {
    const p = z + 7 * j,
      y = height(x, p) - 0.52
    plank(kit, stone[1], 1.38, spring - y, 1.3, x, (spring + y) / 2, p)
    plank(kit, stone[4], 1.67, 0.32, 1.55, x, spring - 0.13, p)
    plank(kit, stone[3], 1.8, 0.18, 1.67, x, spring + 0.04, p)
    obstacles.push({ x, z: p, r: 0.87, top })
    if (j === 3) break
    const face = new T.Shape()
    face.moveTo(-3.5, 0)
    face.lineTo(-2.85, 0)
    face.absarc(0, 0, 2.85, PI, 0, true)
    face.lineTo(3.5, 0)
    face.lineTo(3.5, 3.44)
    face.lineTo(-3.5, 3.44)
    face.closePath()
    kit.add(
      new T.ExtrudeGeometry(face, { depth: 1.22, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }),
      stone[0],
      x - 0.61,
      spring,
      p + 3.5,
      0,
      PI / 2
    )
    for (let k = 0; k < 19; k++) {
      const a = ((k + 0.5) * PI) / 19
      plank(
        kit,
        k === 9 ? stone[3] : stone[k % 3],
        1.38,
        k === 9 ? 0.62 : 0.43,
        0.495,
        x,
        spring + 3 * sin(a),
        p + 3.5 + 3 * cos(a),
        PI / 2 - a
      )
    }
  }
  const end = z + 21.92
  for (const s of [-1, 1]) plank(kit, stone[3], 0.27, 0.36, 22.5, x + s * 0.605, top, end - 11.25)
  plank(kit, stone[4], 1.53, 0.22, 22.5, x, top - 0.23, end - 11.25)
  kit.cyl(stone[1], 1.07, 1.35, 5.74, x, 21.33, z - 0.65)
  kit.cyl(teal, 0.24, 1.57, 1, x, 24.57, z - 0.65)
  kit.cyl(brass, 0.1, 0.12, 0.59, x, 25.27, z - 0.65)
  obstacles.push({ x, z: z - 0.8, r: 1.36, top: 25.6 })
  const course = (u) => 17.43 - 0.013 * u - 0.083 * max(0, u - 7)
  const bed = (u) => -136.1 + 0.37 * sin(u * 0.65)
  for (let i = -0.5; i < 18; i++) {
    const u = i + 0.5
    plank(kit,stone[(u+2)%5],1.21,.19,1.57,x+u,course(u)-.3,bed(u),0,-.24*cos(u*.65))
    for (const s of [-1, 1]) {
      plank(
        kit,
        stone[(u + 2) % 5],
        1.14,
        0.92,
        0.34,
        x + u,
        course(u) - 0.34,
        bed(u) + 0.73 * s,
        0,
        -0.24 * cos(u * 0.65)
      )
    }
  }
  for (const u of [0, 18])
    plank(kit, stone[1], 0.33, 0.9, 1.75, x + u + (u ? 1 : -1) * 0.43, course(u) - 0.37, bed(u))
  const stonework = kit.finish()
  stonework.name = 'Windmill aqueduct'
  scene.add(stonework)
  floors.push((a, b, feet) => {
    const u = a - x
    if (abs(u) < 0.76 && b >= z && b <= end && feet > top - 0.36) return top + 0.12
    if (u >= -0.63 && u < 18.55 && abs(b - bed(u)) < 0.94 && feet > course(u) - 1.05) return course(u) + 0.05
    return -Infinity
  })
  const pts = [],
    uv = [],
    ind = []
  function strip(n, point, offset) {
    for (let i = 0; i <= n; i++) {
      const k = pts.length / 3
      for (const s of [-1, 1]) {
        pts.push(...point(i, s))
        uv.push(s, offset + i)
      }
      if (i) ind.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  strip(22, (i, s) => [x + 0.48 * s, top, z + (i * (end - z)) / 22], 0)
  strip(12, (i, s) => [x + 0.48 * s, top - (top - course(0)) * (i / 12) ** 2, end + i * 0.024], 22)
  strip(19, (i, s) => [x + i - 0.5, course(i - 0.5), bed(i - 0.5) + 0.64 * s], 34)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ind)
  g.computeVertexNormals()
  const water = new T.MeshLambertMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
  })
  const flow = { value: 0 }
  water.onBeforeCompile = (shader) => {
    shader.uniforms.flow = flow
    shader.uniforms.streamNoise=scene.getObjectByName('StraitWater')?.material.uniforms.weather??{value:null}
    shader.vertexShader =
      'varying vec2 streamUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstreamUV=uv;')
    shader.fragmentShader =
      'uniform float flow; uniform sampler2D streamNoise; varying vec2 streamUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      float lane=streamUV.x;
      vec3 drift=texture2D(streamNoise,vec2(lane*.23,streamUV.y*.22-flow*.24)).rgb;
      float ripple=sin(streamUV.y*5.-flow*4.+sin(8.*lane+flow)+drift.r*4.);
      float edge=smoothstep(.65,.99,abs(lane)+.17*(drift.g-.5))*.63+.26*smoothstep(.81,1.,ripple)*drift.g;
      float froth=1.-smoothstep(.0,1.3,abs(streamUV.y-34.));
      float fall=step(22.,streamUV.y)*step(streamUV.y,34.);
      float lace=smoothstep(.08,.98,sin(lane*36.+ripple*.74)*.54+.48*sin(2.*streamUV.y-flow*12.));
      froth+=fall*(.48+.46*lace)+.24*smoothstep(.6,.88,drift.g);
      diffuseColor.a=clamp(.44+.26*edge+.48*froth+.09*drift.b,.33,.95);
      diffuseColor.rgb=mix(vec3(.024,.36,.42),vec3(.72,.99,.94),clamp(.52*edge+froth,.0,1.));`
      )
  }
  const brook = new T.Mesh(g, water)
  brook.receiveShadow=true
  brook.name = 'Mill race'
  brook.userData.walkable = true
  scene.add(brook)
  return (t) => (flow.value = t)
}

function walls(scene, height, obstacles, rand) {
  const kit = modelKit()
  for (const [x, z, n] of [
    [-211, -126, 19],
    [-179, -157, 7],
    [-222, -154, 9],
    [-199, -141, 8],
    [-170, -120, 15]
  ]) {
    for (let i = 0; i < n; i++) {
      const a = x + i * 0.88,
        b = z + 0.31 * sin(0.4 * i)
      if (pathDistance(a, b) < 2.1 || !spacing(obstacles, a, b, 0.54)) continue
      const y = height(a, b)
      for (let k = 0; k < 3; k++) {
        const w = k === 1 ? 0.38 : 0
        plank(
          kit,
          stone[Math.floor(rand(0, 5))],
          0.91,
          k ? 0.29 : 0.54,
          rand(0.42, 0.56),
          a + w,
          y + [-0.075, 0.32, 0.59][k],
          b,
          0,
          rand(-0.12, 0.12),
          rand(-0.06, 0.06)
        )
      }
      obstacles.push({ x: a, z: b, r: 0.46, top: y + 0.73, ledge: true })
    }
  }
  const mesh = kit.finish()
  mesh.name = 'Fieldstone walls'
  scene.add(mesh)
}

function lighthouse(scene, height, obstacles, floors) {
  const x = -108,
    z = 259,
    y = height(x, z)
  const kit = modelKit(),
    plaster = 0xffefd8,
    tile = 0xc55138
  const tower = new T.Group()
  tower.position.set(x, y, z)
  tower.rotation.y = -0.38
  tower.name = 'Sea-Stack Lighthouse'
  scene.add(tower)
  const ring = (h, r, w, c) => kit.add(new T.TorusGeometry(r, w, 7, 40), c, 0, h, 0, PI / 2)
  const drum = (low, high, r1, r2, c) => kit.cyl(c, r2, r1, high - low, 0, (low + high) / 2, 0, 40)
  drum(-0.44, 0.39, 2.49, 2.33, stone[4])
  drum(0.39, 1.05, 2.32, 2.24, teal)
  drum(1.05, 4.7, 2.24, 1.91, plaster)
  drum(4.7, 6.43, 1.91, 1.75, teal)
  drum(6.43, 9.15, 1.75, 1.49, plaster)
  drum(9.15, 9.71, 1.49, 2.15, teal)
  drum(9.71, 9.98, 2.24, 2.24, iron)
  drum(9.98, 10.36, 1.32, 1.29, tile)
  drum(12.34, 12.54, 1.44, 1.52, iron)
  drum(12.54, 12.96, 1.61, 0.94, tile)
  drum(12.96, 13.79, 0.94, 0.16, tile)
  drum(13.72, 14.56, 0.115, 0.04, brass)
  kit.add(new T.SphereGeometry(0.22, 12, 9), brass, 0, 13.9, 0)
  for (const [h, r] of [
    [0.39, 2.33],
    [1.05, 2.25],
    [4.7, 1.93],
    [6.43, 1.77],
    [9.85, 2.25],
    [12.52, 1.58],
    [12.97, 0.94]
  ])
    ring(h, r, 0.046, brass)
  for (const h of [10.49, 10.99]) ring(h, 2.11, 0.04, iron)
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20
    kit.cyl(iron, 0.032, 0.052, 1.05, sin(a) * 2.11, 10.49, cos(a) * 2.11, 8)
    if (i % 2 === 0) kit.cyl(iron, 0.052, 0.066, 2.04, sin(a) * 1.22, 11.35, cos(a) * 1.22, 8)
    if (i % 2 === 1) kit.beam(iron, 0.064, v(1.49 * sin(a), 8.84, 1.49 * cos(a)), v(2.1 * sin(a), 9.74, 2.1 * cos(a)))
  }
  // Recessed, brass-rimmed portholes alternate around the taper.
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 2 + (i >= 4 ? 0.68 : 0),
      h = i >= 4 ? 7.79 : 3.61,
      r = 2.24 - 0.092 * (h - 1.05)
    kit.add(new T.CylinderGeometry(0.39, 0.39, 0.17, 24), iron, r * sin(a), h, r * cos(a), PI / 2, a)
    kit.add(new T.TorusGeometry(0.38, 0.067, 8, 24), brass, (r + 0.09) * sin(a), h, (r + 0.09) * cos(a), 0, a)
    for (const rot of [0, PI / 2])
      plank(kit, brass, 0.7, 0.038, 0.042, (r + 0.1) * sin(a), h, (r + 0.1) * cos(a), 0, a, rot)
  }
  for (let i = -4; i <= 4; i++) {
    const h = 1.85 + Math.sqrt(0.72 ** 2 - (i * 0.158) ** 2)
    plank(kit, i % 2 ? 0x995334 : 0xb96843, 0.155, h, 0.19, 0.158 * i, h / 2, 2.293)
  }
  for (const s of [-1, 1]) kit.cyl(iron, 0.085, 0.09, 1.92, 0.78 * s, 0.96, 2.35)
  kit.add(new T.TorusGeometry(0.78, 0.085, 7, 24, PI), iron, 0, 1.92, 2.35)
  kit.add(new T.SphereGeometry(0.085, 10, 8), brass, 0.49, 1.11, 2.45)
  const shell = kit.finish()
  tower.add(shell)
  // Separate the tapered shaft from the lamp housing so a glider can land on the gallery.
  obstacles.push({ x, z, r: 2.46, top: y + 9.7, occlusionHeight: y + 14.56 })
  obstacles.push({ x, z, r: 1.32, top: y + 14.56 })
  const rim = (a) => v(x + 2.11 * sin(a), y + 9.98, z + 2.11 * cos(a))
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20 + tower.rotation.y
    rail(obstacles, rim(a), rim(a + tau / 20), 1.01, 0.04)
  }
  floors.push((a, b, feet) => {
    const r = hypot(a - x, b - z)
    if (feet >= y + 14.45 && r < 0.28) return y + 14.56
    return feet >= y + 9.7 && r >= 1.32 && r <= 2.24 ? y + 9.98 : -Infinity
  })
  const lens = new T.Mesh(new T.SphereGeometry(0.85, 24, 16), new T.MeshBasicMaterial({ color: 0xffdf8d }))
  lens.position.y = 11.36
  tower.add(lens)
  const flare = glow(radialTexture(), 0xffc978, 10)
  lens.add(flare)
  const cone = new T.CylinderGeometry(0.44, 6, 54, 24, 1, true).translate(0, -27, 0).rotateX(-PI / 2)
  const color = []
  for (let i = 0; i < cone.attributes.position.count; i++)
    color.push(1, 0.82, 0.49, 1 - cone.attributes.position.getZ(i) / 54)
  cone.setAttribute('color', new T.Float32BufferAttribute(color, 4))
  const beam = new T.Mesh(
    cone,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending
    })
  )
  lens.add(beam)
  return (t, day) => {
    beam.rotation.y = t * 0.59
    beam.material.opacity = 0.027 + 0.14 * (1 - day)
    flare.material.opacity = 0.84 - 0.62 * day
  }
}

// Long, divided fronds on leaning trunks, and shorter folded leaves in
// branching sprays on the fruit trees. Both canopies stay open between limbs.
function planting(scene, height, obstacles, rand) {
  const leaf = (kit, a, b, width, color) => {
    const spine = b.clone().sub(a)
    const across = v(spine.z, 0, -spine.x).normalize().multiplyScalar(width)
    const mid = a.clone().lerp(b, 0.52)
    const ridge = mid.clone().setY(mid.y + width * 0.56)
    const g = new T.BufferGeometry().setFromPoints([a, mid.clone().add(across), ridge, mid.sub(across), b])
    g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3])
    g.computeVertexNormals()
    kit.add(g, color, 0, 0, 0)
  }
  const palm = modelKit()
  let crown = v(0, -0.41, 0)
  for (let i = 0; i < 13; i++) {
    const p = v(0.007 * i * i, i * 0.45, 0)
    palm.beam(i % 2 ? 0x966247 : 0xb47c54, 0.28 - i * 0.009, crown, p, 10)
    palm.cyl(0x724c36, 0.284 - i * 0.009, 0.292 - i * 0.009, 0.045, p.x, p.y, 0, 10)
    crown = p
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      dx = cos(a),
      dz = sin(a)
    const lift = i * 0.19
    const rachis = (t) => v(crown.x + dx * t * 3.15, crown.y + (2.14 + lift) * t - 3.3 * t * t, dz * t * 3.15)
    for (let j = 0; j < 10; j++) {
      const t = j / 10,
        p = rachis(t)
      palm.beam(0x7e993d, 0.047 - t * 0.028, p, rachis(t + 0.1), 5)
      const len = 0.17 + 0.52 * sin(t * PI)
      for (const s of [-1, 1]) {
        const q = rachis(t + 0.17)
        q.x += s * dz * len
        q.z -= s * dx * len
        q.y -= len * 0.66
        leaf(palm, p, q, 0.205, i < 6 ? 0x28795a : i < 11 ? 0x4a994d : 0x98bd48)
      }
    }
  }
  for (let i = 0; i < 4; i++)
    palm.add(
      new T.SphereGeometry(0.185, 8, 6).scale(1, 1.22, 1),
      0xa47832,
      crown.x + 0.26 * cos(i * 1.57),
      crown.y - 0.2,
      0.26 * sin(i * 1.57)
    )
  const apple = modelKit()
  apple.beam(0x754331, 0.24, v(0, -0.45, 0), v(0.16, 1.6, 0), 10)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 1.56 - i * 0.13
    const center = v(r * cos(a), 2.34 + i * 0.21, r * sin(a))
    const joint = v(0.7 * center.x, center.y - 0.81, 0.7 * center.z)
    apple.beam(oak, 0.107, v(0.16, 1.3, 0), joint)
    apple.beam(oak, 0.073, joint, center)
    for (let j = 0; j < 42; j++) {
      const u = j * 2.4,
        d = rand(0.63, 1.23)
      const tip = center.clone().add(v(d * cos(u), rand(-0.62, 0.91), d * sin(u)))
      const stem = center.clone().lerp(tip, 0.38)
      if (j % 5 === 0) apple.beam(oak, 0.031, center, stem, 5)
      leaf(apple, center, tip, 0.31, j % 3 === 0 ? 0x9cbd44 : j % 2 ? 0x4a873e : 0x75a53a)
      if (j % 13 === 0) {
        const fruit = stem.clone().setY(stem.y - 0.42)
        apple.beam(oak, 0.013, stem, fruit, 4)
        apple.add(new T.SphereGeometry(0.139, 9, 6).scale(1, 0.92, 1), j ? 0xe73c23 : 0xff7731, ...fruit.toArray())
      }
    }
  }
  function orchard(tree, name, sites) {
    const placements = []
    for (const [x, z] of sites) {
      if (pathDistance(x, z) < 2.1 || !spacing(obstacles, x, z, 1.82)) continue
      const y = height(x, z),
        size = rand(0.78, 1.12)
      if (y < 0.4) continue
      placements.push([x, y, z, rand(0, tau), size, new T.Color(1, rand(0.91, 1.12), rand(0.84, 1.04))])
      obstacles.push({ x, z, r: 0.32 * size, top: y + 4.7 * size })
    }
    if (!placements.length) return
    tree.material.side = T.DoubleSide
    instances(scene, tree, name, placements)
  }
  orchard(apple.finish(), 'Valley apple orchard', [
    [-192, -148],
    [-198, -149],
    [-204, -149],
    [-210, -148],
    [-180, -154],
    [-175, -154],
    [-189, -135],
    [-189, -129],
    [-183, -132],
    [-182, -126],
    [-177, -130],
    [-176, -124]
  ])
  const palmModel = palm.finish()
  orchard(palmModel, 'Coral Haven palms', [
    [-206, 193],
    [-208, 197],
    [-198, 201],
    [-193, 198],
    [-206, 213],
    [-200, 216],
    [-194, 221],
    [-185, 218],
    [-181, 209],
    [-187, 225],
    [-213, 230],
    [-220, 232],
    [-227, 233],
    [-226, 227]
  ])
  orchard(palmModel, 'Atoll palms', [
    [-130, 244],
    [-127, 247],
    [-122, 250],
    [-118, 264],
    [-121, 267],
    [-103, 267],
    [-99, 270],
    [-94, 257],
    [-91, 251],
    [-89, 247],
    [-83, 242],
    [-105, 236],
    [-102, 233],
    [-100, 227]
  ])
  const wood = modelKit()
  wood.beam(0xb89879, 0.205, v(-1.58, 0.12, -0.12), v(0.55, 0.14, 0.16), 10)
  wood.beam(0xc3a488, 0.165, v(0.43, 0.14, 0.14), v(1.63, 0.16, -0.18), 9)
  wood.beam(0xcdb697, 0.094, v(0.33, 0.15, 0.14), v(0.95, 0.43, 0.52), 8)
  wood.beam(0xab896c, 0.08, v(-1.22, 0.15, -0.1), v(-1.59, 0.4, -0.69), 7)
  for (let j = 0; j < 25; j++) {
    const a = j * 2.4,
      r = rand(0.32, 0.77)
    leaf(
      wood,
      v(-0.62, -0.08, 0.28),
      v(-0.62 + r * cos(a), rand(0.18, 0.65), 0.28 + r * sin(a)),
      0.11,
      j % 2 ? 0x8da74c : 0x548968
    )
  }
  const model = wood.finish()
  model.material.side = T.DoubleSide
  for (const [x, z] of [
    [-204, 204],
    [-108, 259],
    [0, 219]
  ]) {
    const drift = []
    for (let i = 0; i < 480 && drift.length < 9; i++) {
      const a = rand(x - 44, x + 44),
        b = rand(z - 42, z + 42),
        y = height(a, b),
        yaw = rand(0, tau)
      if (y < 0.19 || y > 1.46 || pathDistance(a, b) < 3.1 || !spacing(obstacles, a, b, 1.4)) continue
      if ([-1, 1].some((s) => abs(height(a + s * 1.35 * cos(yaw), b - s * 1.35 * sin(yaw)) - y) > 0.16)) continue
      drift.push([a, y, b, yaw, rand(0.67, 1)])
      obstacles.push({ x: a, z: b, r: 0.47, top: y + 0.34, ledge: true })
    }
    if (drift.length) instances(scene, model, 'Driftwood and dune grass', drift)
  }
}

export function createHinterland(scene, height, obstacles, floors) {
  let seed = 32197
  const rand = (a, b) => a + (b - a) * ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const crops = fields(scene, height, rand)
  cart(scene, height, obstacles, rand)
  const flow = aqueduct(scene, height, obstacles, floors)
  walls(scene, height, obstacles, rand)
  const beacon = lighthouse(scene, height, obstacles, floors)
  planting(scene, height, obstacles, rand)
  return (time, day, focus) => {
    crops(time, focus)
    flow(time)
    beacon(time, day)
  }
}
