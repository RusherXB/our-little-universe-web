import * as T from 'three'
import { BLOSSOM_POND, ORCHARD_POND, FALLS, RockBatch, weatherStone } from './island.js'
import { modelKit } from './beacon.js'

const { PI, sin, cos, max, min, hypot } = Math
const TAU = 2 * PI
const vec = (x, y, z) => new T.Vector3(x, y, z)

export function decorateSeaArch(mat) {
  if (!mat.map) mat.color.set(0x998777)
  return weatherStone(mat)
}

const waterColor = /* glsl */ `
  uniform float day, seconds;
  uniform vec3 solar, environmentLight;
  vec3 lightWater(vec3 c) {
    return c * environmentLight;
  }
`
const output = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function cascade(scene, f, height, uniforms) {
  const dx = f.endX - f.x,
    dz = f.endZ - f.z,
    length = hypot(dx, dz)
  const at = (t, w, y) => vec(f.x + t * dx + (dz * w) / length, y, f.z + t * dz - (dx * w) / length)
  const rock = new RockBatch()
  // A submerged inlet connects the top ellipse to the first lip.
  const headwater=new T.Mesh(new T.CircleGeometry(7.15,64),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:waterColor+`varying vec2 p;uniform sampler2D weather;
    void main(){
      float n=texture2D(weather,p*.67+vec2(.0,seconds*.056)).r;
      float froth=smoothstep(.32,.48,length(p-.5)+.07*n);
      vec3 c=mix(vec3(.024,.34,.39),vec3(.52,.88,.81),.28*n+.67*froth);
      gl_FragColor=vec4(lightWater(c),.92);
    `+output
  }))
  headwater.name='Spring-fed pond'
  headwater.rotation.x=-PI/2
  headwater.position.copy(at(-5.45/length,0,f.top-.018))
  scene.add(headwater)
  for(let i=0;i<38;i++){
    const theta=i*2.4,rx=5.6+.72*sin(i*7)
    const p=at(1+rx*sin(theta)/length,rx*cos(theta),0)
    const y=height(p.x,p.z)
    if(y<-.98||y>1.1)continue
    rock.stone(p.x,y-.26,p.z,.34+.22*cos(i),.38+.26*sin(3*i),.8,true)
  }
  const positions = [],
    uvs = [],
    triangles = [],
    impacts = []
  const rows = 54,
    cols = 32
  const drop = (f.top - f.bottom) / 3
  // Three pools held back by eroded stone lips. Between lips the
  // horizontal velocity is constant while gravity accelerates the fall.
  for (let stage = 0; stage < 3; stage++) {
    const crest = f.top - drop * stage
    const head = stage / 3
    for (let i = -3; i <= 3; i++) {
      const p = at(head + 0.046, i * f.width * 0.161, crest)
      const bed = min(height(p.x, p.z), crest - 1.6)
      rock.stone(p.x, bed - 0.5, p.z, 1.95 + 0.23 * cos(i * 3), crest - bed - .14 - 0.12 * sin(i * 3.51), 1.04, true)
    }
    for (const sign of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const t = (stage + i * 0.2) / 3
        const p = at(t, sign * (0.56 * f.width + 0.93 + 0.4 * sin(34 * t)), 0)
        const y = height(p.x, p.z) - 1.4
        const top = crest - drop * (i * 0.2) ** 2 + 0.68 + 1.37 * sin(t * 21 + sign)
        rock.stone(p.x, y, p.z, 1.75 + 0.54 * cos(i * 7), max(1.6, top - y), 0.95, true)
      }
    for (let i = 0; i < 7; i++) {
      const p = at((stage + 1) / 3, f.width * (i - 3) * 0.123, crest - drop + 0.08)
      impacts.push(p)
    }
  }
  for (let row = 0; row <= rows; row++) {
    const u = row / rows
    const stage = min(2, Math.floor(u * 3))
    const s = u * 3 - stage
    for (let j = 0; j <= cols; j++) {
      const v = j / cols
      const lip = 0.34 + 0.083 * sin(v * 14.2 + stage) + 0.043 * cos(v * 29)
      const fall = max(0, (s - lip) / (1 - lip))
      const width = f.width * (0.9 + 0.06 * sin(u * 18) - 0.08 * fall)
      const y = f.top - (stage + fall * fall) * drop + 0.081 * sin(v * 33 + u * 7) + 0.072 * cos(v * 17)
      const p = at(u + 0.01 * sin(21 * v + u * 11) * sin(PI * s), width * (v - 0.5) + 0.28 * sin(13 * u), y)
      positions.push(p.x, p.y, p.z)
      uvs.push(v, u * 3)
      const n = row * (cols + 1) + j
      if (row && j) triangles.push(n - cols - 2, n - 1, n, n - cols - 2, n, n - cols - 1)
    }
  }
  rock.mesh(scene, 'Waterfall ledges', true, f.bottom)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying float fresnel;
      varying vec2 stream;
      uniform float seconds;
      void main() {
        stream = uv;
        fresnel=pow(1.-clamp(abs(dot(normalMatrix*normal,normalize(-(modelViewMatrix*vec4(position,1.)).xyz))),0.,1.),3.);
        vec3 p = position;
        p.y += sin(uv.x*39. + uv.y*12. - seconds*4.)*.049;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader:
      waterColor +
      /* glsl */ `
      uniform sampler2D weather;
      varying float fresnel;
      varying vec2 stream;
      void main(){
        float cascade = fract(stream.y);
        float x = stream.x;
        vec3 a = texture2D(weather, vec2(x*.93, stream.y*.102-seconds*.114)).rgb;
        vec3 b = texture2D(weather, vec2(x*3.75, stream.y*.26-seconds*.37)).rgb;
        float strand = smoothstep(.35,.73,.57*a.r+.43*b.r);
        float edge = smoothstep(.29,.51,abs(x-.5)+.086*(b.r-.5));
        float pool = 1.-smoothstep(.035,.23,min(cascade,1.-cascade));
        float lip=.34+.083*sin(x*14.2+floor(stream.y))+.043*cos(x*29.);
        float crest=1.-smoothstep(.0,.105,abs(cascade-lip+.045*(b.r-.5)));
        float filaments=texture2D(weather, vec2(x*7.4+.051*a.g,stream.y*.17-seconds*.54)).r;
        float flutes=sin(x*137.+a.r*6.+sin(stream.y*21.-seconds*13.));
        float lace=smoothstep(.47,.76,filaments*.66+b.r*.34+flutes*.142);
        float froth=clamp(pool*.87+edge*.78+strand*.33+lace*.61+.55*crest*b.g,0.,1.);
        vec3 water = mix(vec3(.028,.40,.46),vec3(.41,.80,.86),.17+.41*a.r);
        vec3 col = mix(water+.24*fresnel,vec3(.91,.99,1.),froth);
        float alpha = (1.-smoothstep(.87,1.,edge))*(.68+.28*froth);
        #ifdef VEIL
          alpha*=clamp(lace*(.28+strand)+crest*.34+pool*.46,0.,.8);
          col=vec3(.94,.995,1.);
        #endif
        gl_FragColor = vec4(lightWater(col), alpha);
      ` +
      output
  })
  mat.forceSinglePass = true
  const sheet = new T.Mesh(geometry, mat)
  sheet.name = 'Cascading spring'
  scene.add(sheet)
  const veilMat = mat.clone()
  veilMat.uniforms = uniforms
  veilMat.defines = { VEIL: 1 }
  veilMat.forceSinglePass = true
  const veil = new T.Mesh(geometry, veilMat)
  veil.position.set((0.24 * dx) / length, 0.084, (0.24 * dz) / length)
  veil.renderOrder = 1
  scene.add(veil)

  // A small spectral arc in the spray, with both ends lost in the mist.
  const bow = new T.PlaneGeometry(1, 1, 48, 1)
  const pos = bow.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const theta = 0.27 + (pos.getX(i) + 0.5) * 2.54
    const r = f.width * (0.56 + pos.getY(i) * 0.097)
    const q = at(1.055, r * cos(theta) + f.width * 0.19, f.bottom - 0.68 + r * sin(theta))
    pos.setXYZ(i, q.x, q.y, q.z)
  }
  const arc = new T.Mesh(
    bow,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        waterColor +
        `
    varying vec2 v;
    void main(){
      vec3 spectrum=.54+.46*cos(4.55*v.y+vec3(1.81,-2.09,0.));
      float visibility=smoothstep(.32,.92,day)*pow(sin(3.14159*v.x),2.);
      gl_FragColor=vec4(spectrum,visibility*(.16+.035*sin(seconds)) * smoothstep(.0,.26,min(v.y,1.-v.y)));
    ` +
        output
    })
  )
  arc.material.forceSinglePass = true
  arc.renderOrder = 3
  scene.add(arc)
  return impacts
}

// A single batch of billowing droplets per spray field. The age and
// ballistic trajectory are evaluated on the GPU, including the mirror pass.
export function spray(scene, anchors, uniforms, beach = false) {
  const xyz = [],
    seeds = []
  const count = beach ? 8 : 26
  for (const p of anchors)
    for (let i = 0; i < count; i++) {
      xyz.push(p.x, p.y, p.z)
      const k = seeds.length + 5
      seeds.push((k * 0.6397) % 1, sin(k * 5.3), cos(k * 0.607), i % 5 === 0 ? 1 : i % 4 === 1 ? 0.55 : 0)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('seed', new T.Float32BufferAttribute(seeds, 4))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius += 3
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float seconds;
      attribute vec4 seed;
      varying float mist, visibility;
      void main(){
        mist = seed.w;
        float t = fract(seed.x + seconds*mix(1.03,.46,mist));
        vec3 p = position;
        p.xz += seed.yz * (.28 + t*1.02);
        p.y += t*mix((1.-t)*(3.41+seed.y*1.5),1.64,mist);
        float churn=1.-smoothstep(.04,.18,abs(mist-.55));
        p.y=mix(p.y,position.y+.33*sin(3.14159*t),churn);
        visibility = sin(3.14159*t)*mix(.78,.126,mist);
        ${beach ? 'visibility *= smoothstep(.01,.93,sin(seconds*1.51+position.x*.54));' : ''}
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(157.,projectionMatrix[1][1]*mix(23.,520.+360.*t,mist)/max(1.,-mv.z));
      }`,
    fragmentShader:
      waterColor +
      /* glsl */ `
      varying float mist, visibility;
      void main(){
        float d = distance(gl_PointCoord,vec2(.5))*2.;
        vec2 q=gl_PointCoord-.5;
        float swirl=sin(seconds*2.7+q.y*11.)*cos(q.x*14.-seconds*1.8);
        float alpha = (1.-smoothstep(.0,.99,d+.11*mist*swirl))*visibility;
        if(alpha<.002)discard;
        gl_FragColor = vec4(lightWater(vec3(.85,.96,1.)),alpha);
      ` +
      output
  })
  const particles = new T.Points(geo, mat)
  particles.renderOrder = 2
  particles.name = 'Sea spray'
  scene.add(particles)
  return particles
}

export function splashRings(scene, anchors, uniforms) {
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-PI / 2)
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float seconds;
      varying vec2 local;
      varying float life;
      void main() {
        vec3 origin = instanceMatrix[3].xyz;
        local = uv - .5;
        life = fract(dot(origin.xz,vec2(1.277,.685)) + seconds*.69);
        vec3 p = origin + position * (1.32 + 2.79*life);
        p.y += .024;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader:
      waterColor +
      /* glsl */ `
      varying vec2 local;
      varying float life;
      void main() {
        float edge = length(local)+.013*sin(local.x*33.)+.016*cos(local.y*28.);
        float alpha = (1.-smoothstep(.014,.078,abs(edge-.391)))*.59*sin(3.14159*life);
        gl_FragColor = vec4(lightWater(vec3(.76,.97,1.)),alpha);
      ` +
      output
  })
  const mesh = new T.InstancedMesh(geometry, mat, anchors.length)
  anchors.forEach((p, i) => mesh.setMatrixAt(i, new T.Matrix4().setPosition(p)))
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius += 2
  mesh.name = 'Impact foam'
  mesh.renderOrder = 1
  scene.add(mesh)
}

export function createWaterscape(scene, height) {
  const sky = scene.getObjectByName('StraitWater')?.material.uniforms
  const uniforms = {
    environmentLight: sky?.environmentLight || { value: new T.Color() },
    weather: sky?.weather || { value: null },
    solar: sky?.solar || { value: vec(0.2, 0.8, 0.4) },
    day: { value: 1 },
    seconds: { value: 0 }
  }
  banks(scene, height, uniforms)
  const local = []
  // Scatter patchy fans of rounded gravel. Keep the water column above
  // each bed open, especially on the shallow parts of the fish orbits.
  for (const [cx, cz, r, level] of [
    [95, 80, 13, 0],
    [117, 81, 13, 0],
    [-42, 5, 17, 0],
    [-55, -15, 15, 0],
    [-171, 241, 18, 0],
    [-120, 132, 12, 0],
    [-192, 218, 13, 0],
    [95, 108, 14, 0],
    ...[BLOSSOM_POND, ORCHARD_POND].map((p) => [p.x, p.z, p.rx, p.waterY])
  ]) {
    const pebbles = new RockBatch()
    for (let j = 0; j < 87; j++) {
      const a = j * 2.4,
        d = r * Math.sqrt((j + 0.25) / 87)
      const x = cx + d * sin(a),
        z = cz + d * cos(a)
      for (let k = 0; k < 8; k++) {
        const px = x + 0.135 * k * cos(k * 2.4 + j),
          pz = z + 0.16 * k * sin(k * 2.4 + j)
        const bed = height(px, pz),
          depth = level - bed
        if (depth < 0.14 || depth > 3.9 || (level && Math.hypot((px - cx) / r, (pz - cz) / (r * 0.77)) > 0.92))
          continue
        const radius = Math.min(depth * 0.51, (0.06 + 0.086 * (1 + sin(j * 35 + k * 21))) * (k === 0 ? 2.05 : 1))
        pebbles.stone(px, bed - 0.03, pz, radius, radius * 0.69, 0.84)
      }
    }
    pebbles.mesh(scene, 'Shoal ' + cx + ' ' + cz, true, level)
  }
  for (const pond of [BLOSSOM_POND, ORCHARD_POND]) {
    const bank = new RockBatch()
    for (let k = 0; k < 51; k++) {
      const a = k * 2.39996
      const r = 0.926 + 0.085 * cos(a * 3) + 0.056 * sin(k * 9.3)
      const x = pond.x + cos(a) * pond.rx * r,
        z = pond.z + sin(a) * pond.rz * r
      if (Math.abs(z - (-46 + ((x - 159) * 4) / 22)) < 2 && pond === BLOSSOM_POND) continue
      const size = 0.35 + 0.29 * (1 + sin(k * 11.33))
      bank.stone(x, height(x, z) - 0.21 * size, z, size, 0.73 * size, 0.87)
    }
    bank.mesh(scene, 'Mossy river stones', true, pond.waterY)
  }
  for (const f of FALLS) {
    const impacts = cascade(scene, f, height, uniforms)
    splashRings(scene, impacts, uniforms)
    local.push([spray(scene, impacts, uniforms), f.x, f.z])
  }
  local.push([spray(scene, [vec(-170, 17.44, -136)], uniforms), -170, -136])
  const breakers = []
  for (let j = 0; j < 42; j++) {
    const a = j * 2.39996
    const x = -122 + cos(a) * 13.6,
      z = 134 + sin(a) * 15.3
    if (z < 145 && height(x, z) < -0.08) breakers.push(vec(x, 0.05, z))
  }
  if (breakers.length) local.push([spray(scene, breakers, uniforms, true), -122, 134])
  return (t, day, focus) => {
    uniforms.seconds.value = t
    uniforms.day.value = day
    const contacts = scene.userData.contacts
    for (const f of FALLS) contacts?.wet.add(f.endX, f.bottom, f.endZ, 1.35)
    for (const [mesh, x, z] of local) {
      mesh.visible = !focus || (focus.x - x) ** 2 + (focus.z - z) ** 2 < 150 ** 2
      mesh.geometry.setDrawRange(
        0,
        Math.ceil(mesh.geometry.attributes.position.count * (contacts?.quality.density ?? 1))
      )
    }
  }
}

// A single wave uniform moves the tips while submerged roots remain fixed.
// Reeds, fronds and coral use the same depth as the fish paths.
function banks(scene, height, uniforms) {
  const stems = modelKit(),
    rock = new RockBatch()
  const fronds = [],
    colors = [],
    flex = []
  function leaves(x, y, z, r, c) {
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4 + z,
        size = r * (0.78 + 0.22 * sin(3 * j + x))
      const col = new T.Color(c).multiplyScalar(0.86 + 0.14 * sin(j * 2))
      const tip = (i, side) => {
        const u = i / 4,
          w = side * 0.079 * size * sin(PI * u)
        fronds.push(
          x + cos(a) * u * u * size * 0.68 + w * sin(a),
          y + size * (u + 0.24 * sin(PI * u)),
          z + sin(a) * u * u * size * 0.68 - w * cos(a)
        )
        colors.push(col.r * (0.35 + u), col.g * (0.38 + u), col.b * (0.35 + u))
        flex.push(size * u * u)
      }
      for (let j = 0; j < 4; j++) {
        tip(j, -1)
        tip(j, 1)
        tip(j + 1, 1)
        tip(j, -1)
        tip(j + 1, 1)
        tip(j + 1, -1)
      }
    }
  }
  for (const p of [BLOSSOM_POND, ORCHARD_POND]) {
    for (let i = 0; i < 118; i++) {
      const a = i * 2.4
      if (cos(a * 5) < -0.44) continue
      const r = 0.851 + 0.056 * sin(i * 9.3)
      const x = p.x + r * p.rx * cos(a),
        z = p.z + r * p.rz * sin(a),
        y = height(x, z)
      if (p === BLOSSOM_POND && absDistance(x, z) < 2.05) continue
      if (y > p.waterY + 0.35 || y < p.waterY - 1) continue
      const h = p.waterY - y + 1.02 + 0.32 * sin(13 * i)
      leaves(x, y - 0.07, z, h * 0.84, i % 2 ? 0x659447 : 0x487c48)
      if (i % 2 === 0) continue
      const tip = vec(x, y + h, z)
      stems.beam(0x597441, 0.021, vec(x, y - 0.09, z), tip, 5)
      stems.cyl(0x8f532d, 0.046, 0.067, 0.275, x, y + h - 0.06, z, 7)
      stems.cyl(0xe7c284, 0.018, 0.024, 0.105, x, y + h + 0.12, z, 5)
    }
  }
  for (const [cx, cz, r, level] of [
    [95, 80, 13, 0],
    [119, 82, 12, 0],
    [-43, 1, 16, 0],
    [-56, -12, 12, 0],
    ...[BLOSSOM_POND, ORCHARD_POND].map((p) => [p.x, p.z, p.rx, p.waterY])
  ]) {
    for (let j = 0; j < 65; j++) {
      const a = j * 2.4,
        d = r * (0.58 + 0.32 * sin(13 * j))
      const x = cx + cos(a) * d,
        z = cz + sin(a) * d * (level ? 0.77 : 1),
        y = height(x, z)
      if (level - y < 0.24 || level - y > 2.8) continue
      for (let k = 0; k < 3; k++)
        leaves(
          x + 0.16 * k,
          y - 0.09,
          z + 0.12 * k,
          min(0.46, (level - y) * 0.65) * (0.77 + 0.21 * sin(j + k)),
          k % 2 ? 0x447c47 : 0x2f855e
        )
    }
  }
  function absDistance(x, z) {
    return Math.abs(z + 46 - ((x - 159) * 4) / 22)
  }
  for (const [x, z, r] of [
    [-124, 132, 12],
    [-166, 239, 4.8],
    [-169, 244, 15],
    [-151, 227, 22],
    [-86, 239, 21],
    [-195, 182, 21],
    [108, 102, 17],
    [183, 173, 22]
  ]) {
    for (let j = 0; j < (r < 5 ? 68 : 170); j++) {
      const a = 2.4 * j,
        d = r * (0.35 + (0.61 * (j % 17)) / 16)
      const bx = x + d * sin(a),
        bz = z + d * cos(a),
        y = height(bx, bz)
      if (y > -0.48 || y < -2.7) continue
      const h = min(0.93, -y - 0.19) * (0.68 + 0.32 * sin(j * 7))
      if (j % 3 !== 0) {
        leaves(bx, y - 0.08, bz, h, j % 2 ? 0x267e61 : 0x519f62)
        continue
      }
      const tint = [0xf6785e, 0xe7ad51, 0xd87585][(j % 7) % 3]
      rock.stone(bx, y - 0.12, bz, 0.33, h * 0.5)
      for (let k = -2; k <= 2; k++) {
        const top = vec(bx + k * h * 0.17, y + h * (0.85 + 0.15 * cos(k)), bz + 0.08 * sin(k))
        const mid = vec(bx + k * h * 0.15, y + h * 0.4, bz)
        stems.beam(tint, 0.055, vec(bx, y, bz), mid, 6)
        stems.beam(tint, 0.042, mid, top, 6)
        stems.add(new T.SphereGeometry(0.047, 6, 4), 0xffcc91, ...top.toArray())
      }
    }
  }
  for (const f of FALLS)
    for (let i = 0; i < 57; i++) {
      const t = i / 56,
        dx = f.endX - f.x,
        dz = f.endZ - f.z
      const w = ((i % 2 ? 1 : -1) * (f.width * 0.5 + 3.35 + 1.6 * sin(31 * i))) / hypot(dx, dz)
      const x = f.x + dx * t + w * dz,
        z = f.z + dz * t - w * dx
      leaves(x, height(x, z) - 0.23, z, 1.3 + 0.46 * cos(i * 14), i % 3 ? 0x4c8649 : 0x8eae57)
    }
  rock.mesh(scene, 'Coral ledges', false)
  const mesh = stems.finish()
  mesh.name = 'groundcover cattails and coral'
  mesh.castShadow = false
  scene.add(mesh)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(fronds, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('bend', new T.Float32BufferAttribute(flex, 1))
  g.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = uniforms.seconds
    shader.vertexShader =
      'uniform float breeze; attribute float bend;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x += .138*bend*sin(breeze*1.9 + position.z + position.y);
      transformed.z += .084*bend*sin(breeze*1.1 + position.x);
    `
      )
  }
  const plants = new T.Mesh(g, mat)
  plants.name = 'groundcover river and reef flora'
  scene.add(plants)
}
