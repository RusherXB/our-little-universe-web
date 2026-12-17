import * as T from 'three'
import { modelKit, glow } from './beacon.js'
import {
  FIELDS,
  CAMPFIRE_SITES,
  BENCH_SITES,
  COTTAGE_SITES,
  VILLAGE,
  TENT_SITES,
  MARKET_STALL_SITES,
  GARDEN_STEPS,
  BLOSSOM_SHRINE_SITE,
  height
} from './island.js'

const { sin, cos, PI } = Math
// All fixed contacts share one batch. Reserve a small tail for visible animals.
function contacts(scene, texture, field) {
  const pose = new T.Object3D()
  const floor = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      map: texture,
      color: 0x20182c,
      transparent: true,
      depthWrite: false,
      opacity: 0.49,
      polygonOffset: true,
      polygonOffsetFactor: -1
    }),
    192
  )
  floor.name = 'groundcover contact shade'
  floor.frustumCulled = false
  scene.add(floor)
  let n = 0
  function shade(x, y, z, r, width = r, yaw = 0) {
    if (n >= floor.instanceMatrix.count) return
    pose.position.set(x, y + 0.023, z)
    pose.scale.set(r, 1, width)
    pose.rotation.set(0, yaw, 0)
    pose.updateMatrix()
    floor.setMatrixAt(n++, pose.matrix)
  }
  const spot = (p, r, width = r) => shade(p.x, height(p.x, p.z), p.z, r, width, p.yaw)
  for (const p of [...COTTAGE_SITES, ...VILLAGE]) spot(p, 6.3, 6.9)
  for (const p of MARKET_STALL_SITES) spot(p, 3.3, 2.5)
  for (const p of TENT_SITES) spot(p, 3.7)
  for (const p of GARDEN_STEPS) spot(p, 0.87)
  for (const p of BENCH_SITES)
    for (const side of [-0.68, 0.68]) spot({ x: p.x + side * cos(p.yaw), z: p.z - side * sin(p.yaw) }, 0.59)
  const { x, z, angle } = BLOSSOM_SHRINE_SITE
  for (const d of [-1.9, 1.9]) spot({ x: x + d * cos(angle), z: z - d * sin(angle) }, 0.96)
  for (const [x, z] of [
    [151.6, -42.8],
    [156.5, -37.2],
    [163.2, -37.8]
  ])
    spot({ x, z }, 0.98)
  spot({ x: -57, z: 0 }, 8.6)
  const fixed = n
  field.shade = shade
  return () => {
    floor.count = n
    floor.instanceMatrix.needsUpdate = true
    n = fixed
  }
}

function drifting(scene, uniforms) {
  const points = [],
    seeds = []
  // Kinds: seeds, pine needles, stardust, embers, steam, sun dust, cloud wisps, surf.
  function cloud(x, y, z, r, kind, count) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        d = r * Math.sqrt((i + 0.5) / count)
      const u = x + d * sin(a),
        v = z + d * cos(a)
      points.push(u, y ?? height(u, v), v)
      seeds.push(kind, (i * 0.619) % 1, sin(i * 36.2), cos(i * 47.4))
    }
  }
  for (const p of FIELDS) cloud(p.x, null, p.z, p.rx, 0, 108)
  for (const [x, z] of [
    [-68, -148],
    [-45, -258],
    [-54, -218]
  ]) {
    cloud(x, null, z, 19, 1, 125)
    cloud(x, null, z, 29, 2, 138)
    cloud(x, height(x, z) + 3, z, 32, 6, 42)
  }
  for (const p of CAMPFIRE_SITES) {
    cloud(p.x, p.y + 0.53, p.z, 0.33, 3, 42)
    cloud(p.x, p.y + 1.16, p.z, 0.081, 4, 15)
  }
  cloud(-57, 3.68, 0, 3.8, 5, 144)
  for (const [x, z] of [
    [99, 80],
    [118, 81],
    [-161, 239],
    [-113, 141],
    [-188, 216],
    [-45, -7]
  ])
    cloud(x, 0.065, z, 10, 7, 132)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('seed', new T.Float32BufferAttribute(seeds, 4))
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute vec4 seed;
    uniform float seconds,day,density;
    varying vec4 tint;
    varying float kind;
    void main(){
      kind=seed.x;
      float t=seconds, b=seed.z, c=seed.w;
      float age=fract(seed.y+t*(kind==3.||kind==4.?.49:.1)*(1.+.35*b));
      vec3 p=position;
      float size=.092;
      float a=sin(3.14159*age);
      tint=vec4(1.9,1.56,.82,.86*day);
      if(kind<2.){
        p+=vec3(3.*age+sin(t+b),.35+(1.-age)*(3.+kind*5.)+.17*sin(t*1.7+c),cos(t*.78+b*5.));
        if(kind==1.)tint=vec4(.47,.33,.05,.83*day);
      }else if(kind==2.){
        p.y+=13.*age;
        tint=vec4(1.65,2.4,5.,(1.-day)*(.56+.39*sin(t*3.+b*30.)));
      }else if(kind<6.){
        p.xz+=age*vec2(sin(4.*age+c)+.57,cos(5.*age+c))*(kind==4.?.32:1.);
        p.y+=age*(kind==5.?5.6:2.4);
        if(kind==3.){tint=vec4(5.,1.15,.05,.96);size=.037;}
        if(kind==4.){tint=vec4(.86,.86,.83,.22);size=.19+age*.43;}
        if(kind==5.){tint=vec4(4.,2.31,.24,.94);size=.068;}
      }else if(kind==6.){
        p+=vec3(age*19.,b*4.,c*2.);
        tint=vec4(.75,.8,.95,.067*day);size=10.;
      }else{
        p.y+=.025*sin(t*3.+c);
        p.x+=.68*age;
        tint=vec4(.15,2.5,3.6,(1.-day)*smoothstep(.17,.96,sin(t*2.+b*30.)));
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      tint.a*=a*(1.-smoothstep(26.,68.,-mv.z))*step(seed.y,density);
      gl_PointSize=clamp(860.*size/max(.75,-mv.z),1.,196.);
      gl_Position=tint.a<.002?vec4(2.,2.,2.,1.):projectionMatrix*mv;
    }`,
    fragmentShader: `
    varying vec4 tint;varying float kind;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      if(kind==1.)q.x=(q.x+q.y*.39)*4.;
      if(kind==6.)q.y*=3.;
      float m=1.-smoothstep(.08,1.,length(q));
      if(kind==0.)m*=.56+.44*pow(abs(sin(atan(q.y,q.x)*6.)),4.);
      gl_FragColor=vec4(tint.rgb,tint.a*m);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const batch = new T.Points(geo, material)
  batch.frustumCulled = false
  batch.name = 'groundcover drifting seeds, spray and sparks'
  scene.add(batch)
}

function shafts(scene, uniforms) {
  const sites = [
    [154, -40],
    [-57, 0],
    [-122, 134],
    [-94, -88],
    [-201, -145],
    [173, -54]
  ]
  const beams = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 v; varying float fade;
      uniform vec3 solar;
      uniform float seconds,day;
      void main(){
        vec3 p=instanceMatrix[3].xyz;
        float seed=p.x;
        v=uv;
        vec3 right=vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
        p+=vec3(solar.x*8.,16.,solar.z*8.)*uv.y;
        p+=right*((position.x*(3.-uv.y)+.46*sin(seed+seconds*.31))*instanceMatrix[0].x);
        fade=day*(1.-smoothstep(19.,54.,distance(p,cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec2 v;varying float fade;
      void main(){
        float a=sin(3.14159*v.x)*sin(3.14159*v.y);
        gl_FragColor=vec4(1.,.77,.43,.069*fade*a*a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }),
    sites.length * 5
  )
  const m = new T.Matrix4()
  for (let i = 0; i < 5; i++)
    for (const [j, [x, z]] of sites.entries()) {
      m.makeScale(0.66 + 0.48 * (1 + sin(18 * i + j)), 1, 1)
      m.setPosition(x + sin(i * 27) * 5, Math.max(0, height(x, z)) - 2, z + cos(i * 37) * 5)
      beams.setMatrixAt(i * sites.length + j, m)
    }
  beams.frustumCulled = false
  beams.name = 'groundcover light shafts'
  scene.add(beams)
  return beams
}

// Low woven pads with a rolled piping edge and two small paper lights.
function overlooks(scene, texture, field) {
  const kit = modelKit()
  const paper = new T.MeshBasicMaterial()
  const bodies = new T.InstancedMesh(
    new T.LatheGeometry(
      [
        [0.08, 0],
        [0.115, 0.03],
        [0.136, 0.13],
        [0.115, 0.24],
        [0.08, 0.27]
      ].map(([x, y]) => new T.Vector2(x, y)),
      12
    ),
    paper,
    8
  )
  const matrix = new T.Matrix4()
  let n = 0
  for (const [x, z, y] of [
    [-205, 201],
    [-68, -151.85],
    [207, -89],
    [106, 101.3, height(106, 98) + 0.42]
  ]) {
    for (const sign of [-1, 1]) {
      const px = x + sign * 0.52
      const base = y ?? height(px, z)
      kit.add(
        new T.SphereGeometry(1, 18, 9).scale(0.45, 0.128, 0.42),
        sign === 1 ? 0xc45749 : 0x368c82,
        px,
        base + 0.072,
        z
      )
      kit.add(new T.TorusGeometry(0.416, 0.014, 5, 24), 0xffce80, px, base + 0.104, z, PI / 2)
      for (let i = 0; i < 8; i++) {
        const theta = PI * i * 0.25
        kit.add(
          new T.SphereGeometry(0.039, 6, 4).scale(1, 0.23, 0.61),
          0xf6ce88,
          px + 0.123 * cos(theta),
          base + 0.194,
          z + 0.123 * sin(theta),
          0,
          -theta
        )
      }
      kit.cyl(0x935544, 0.044, 0.064, 0.014, px, base + 0.199, z, 9)
      const u = x + sign * 1.32
      const v = y ?? height(u, z)
      kit.cyl(0x4c3640, 0.145, 0.166, 0.119, u, v + 0.026, z, 12)
      kit.cyl(0x864621, 0.104, 0.149, 0.05, u, v + 0.353, z, 12)
      for (let j = 0; j < 6; j++) kit.cyl(0x8e653b, 0.137, 0.137, 0.008, u, v + 0.132 + 0.029 * j, z, 12)
      kit.add(new T.TorusGeometry(0.069, 0.009, 4, 14, PI), 0x673b26, u, v + 0.38, z)
      bodies.setMatrixAt(n++, matrix.makeTranslation(u, v + 0.072, z))
      field.lamps.push(new T.Vector3(u, v + 0.2, z))
    }
  }
  const pillows = kit.finish()
  pillows.name = 'Paired overlook cushions'
  scene.add(pillows, bodies)
  const lights = []
  for (let i = 0; i < 8; i++) {
    const glowPoint = glow(texture, 0xffc15f, 1.3)
    glowPoint.position.copy(field.lamps[field.lamps.length - 8 + i])
    lights.push(glowPoint)
    scene.add(glowPoint)
  }
  return (t, day) => {
    paper.color.setRGB(3.6 - 2.6 * day, 1.64 - 0.97 * day, 0.34)
    for (const light of lights) light.material.opacity = (1 - day) * (0.43 + 0.08 * sin(3 * t + light.position.x))
  }
}

export function createAtmosphere(scene, sky, texture, reduced) {
  const field = scene.userData.contacts
  const finish = contacts(scene, texture, field)
  const lanterns = overlooks(scene, texture, field)
  const uniforms = { solar: sky.uniforms.solar, day: sky.uniforms.day, seconds: { value: 0 }, density: { value: 1 } }
  drifting(scene, uniforms)
  const beams = shafts(scene, uniforms)
  const halo = new T.Mesh(
    new T.TorusGeometry(1.19, 0.022, 6, 72, PI * 1.91),
    new T.MeshBasicMaterial({
      transparent: true,
      color: new T.Color(3.8, 1.98, 0.32),
      depthWrite: false,
      blending: T.AdditiveBlending
    })
  )
  halo.position.set(-57, 6.48, 0)
  scene.add(halo)
  return (t) => {
    finish()
    lanterns(t, uniforms.day.value)
    const q = field.quality
    uniforms.seconds.value = reduced ? t * 0.23 : t
    uniforms.density.value = q.density * (reduced ? 0.38 : 1)
    beams.count = q.shafts === 0 ? 0 : q.shafts > 6 ? 30 : 12
    halo.rotation.set(0.17, 0.26 * sin(t * 0.42), reduced ? 0 : t * 0.39)
    halo.material.opacity = 0.54 + 0.15 * sin(t * 2.1)
    halo.scale.setScalar(1 + 0.035 * sin(t * 2.1))
  }
}
