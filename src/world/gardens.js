import {floraRadius} from '../distance.js'
import {hubs} from './hubs.js'
import {livingSites} from './livingSites.js'
import {noise} from '../mineral.js'
import { surface } from '../surfaces.js'
import * as T from 'three'
import { createFoliageMaterials, loadQuaterniusFoliage } from '../foliage.js'
import { spawnPropGroup } from '../propsLoader.js'
import { bendGLSL } from '../quality.js'
import { RockBatch } from '../island.js'

const { sin, cos, abs, max, floor, PI } = Math
const { smoothstep, smootherstep, lerp } = T.MathUtils
export const seeded = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const distanceToPad = ({ x, z, w, d }, px, pz) => max(abs(px-x)-w/2, abs(pz-z)-d/2)
export const clear = (pads,x,z,r=0) => !pads.some(p => distanceToPad(p,x,z)<r)

export function prop(scene,name,x,y,z,yaw=0,size=1) {
  const mount = new T.Group()
  mount.name = name
  mount.position.set(x,y,z)
  mount.rotation.y = yaw
  mount.scale.setScalar(size)
  scene.add(mount)
  spawnPropGroup(name).then(g => { if (g) mount.add(g) })
  return mount
}

// Complete underwater bathymetry, with the outer edge buried below the shelf.
export function shore(scene, height, radius, trail, palette={}, steps=384) {
  const g = new T.PlaneGeometry(radius*2,radius*2,steps,steps).rotateX(-PI/2)
  const p = g.attributes.position, colors = new Float32Array(p.count*3)
  const c = new T.Color(), light = new T.Color(palette.light ?? 0xc9cf60)
  const cool = new T.Color(palette.cool ?? 0x70ab60), path = new T.Color(palette.path ?? 0xe9ba79)
  const sand = new T.Color(palette.sand ?? 0xffdfa5), sea = new T.Color(0x527f84), deepBed = new T.Color(0x284e5c)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), z=p.getZ(i), y=height(x,z)
    p.setY(i,y)
    const wave=sin(x*.21+sin(z*.45))+cos(z*.35+x*.1)+.38*sin(1.4*x-1.89*z)
    c.copy(cool).lerp(light,.49+.19*wave)
    if(y>0) c.lerp(path,.93*(1-smoothstep(trail(x,z)+.13*wave,.48,1.68)))
    c.lerp(sand,1-smoothstep(y,.16,.97+.13*wave)).lerp(sea,smoothstep(-y,.2,5.5))
    if(y<0)c.lerp(deepBed,smoothstep(-y,.6,9.5))
    c.multiplyScalar(.96+.022*wave+.027*sin(x*4.9+z*3.7)).toArray(colors,3*i)
  }
  g.setAttribute('color', new T.BufferAttribute(colors,3))
  g.computeVertexNormals()
  // The shared shelf closes deep water. Omit coplanar tile skirts.
  const indices=g.index.array,kept=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],d=indices[i+2]
    if(max(p.getY(a),p.getY(b),p.getY(d))> -23.99)kept.push(a,b,d)
  }
  g.setIndex(kept)
  const m=new T.Mesh(g,surface({vertexColors:true}, 'ground'))
  m.receiveShadow=true
  m.name='Herb banks and shoals'
  scene.add(m)
  if(scene.position.x||scene.position.z)return
  const bed = new T.Mesh(new T.PlaneGeometry(7600,7600).rotateX(-PI/2),new T.MeshLambertMaterial({color:sea}))
  bed.position.y=-24.09
  bed.name='Continental shelf'
  scene.add(bed)
}

// A five-blade tuft or a small six-petal wildflower. Per-tip bend includes
// all nearby actors, while roots stay fixed even on steeper shoulders.
export function gardenMesh(scene, sky, points, bloom, palette) {
  if(!points.length) return
  const positions=[], colors=[], indices=[], normals=[]
  const vertex=(x,y,z,c)=>{
    positions.push(x,y,z)
    normals.push(0,1,0)
    colors.push(c.r,c.g,c.b)
  }
  const base=new T.Color(palette.grassBase ?? 0x528041), tip=new T.Color(palette.grassTip ?? 0xa9cf73)
  const cream=new T.Color(0xfffbee), amber=new T.Color(0xecaf42)
  for (let j=0;j<(bloom?1:5);j++){
    const a=j*2.4, x=cos(a), z=sin(a),r=bloom?0:.045*j, w=bloom?.018:.029
    const k=positions.length/3
    vertex(x*r+w*z,-.068,z*r-w*x,base)
    vertex(x*r-w*z,-.068,z*r+w*x,base)
    if(!bloom){
      // A broad shoulder and curved, off-centre tip on the lavender sedges.
      const h=.164+.041*sin(j*5), bend=.065+.036*cos(j)
      vertex(x*r*1.31+.63*w*z,h*.63,z*r*1.31-.63*w*x,tip)
      vertex(x*r*1.31-.63*w*z,h*.63,z*r*1.31+.63*w*x,tip)
      vertex(x*(r*1.63+bend),h,z*(r*1.63+bend),tip)
      indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
    }else{
      vertex(x*r*1.68,bloom?.31:.28+.08*sin(j*5),z*r*1.68,tip)
      indices.push(k,k+1,k+2)
    }
  }
  if(bloom) {
    for(let j=0;j<6;j++){
      const a=j*PI/3, x=cos(a), z=sin(a),k=positions.length/3
      vertex(0,.31,0,amber)
      vertex(.066*x+.036*z,.335,.066*z-.036*x,cream)
      vertex(.066*x-.036*z,.335,.066*z+.036*x,cream)
      vertex(.101*x,.353+.013*cos(3*a),.101*z,cream)
      indices.push(k,k+1,k+2,k+1,k+2,k+3)
    }
  }
  const geometry=new T.BufferGeometry()
  for (const [key,arr] of Object.entries({position:positions,color:colors,normal:normals}))
    geometry.setAttribute(key,new T.Float32BufferAttribute(arr,3))
  geometry.setIndex(indices)
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const center=mat.userData.center=new T.Vector2()
  mat.onBeforeCompile=s=>{
    s.uniforms.floraRadius=floraRadius
    s.uniforms.coverFocus={value:center}
    s.uniforms.walkers=scene.userData.contacts.dry.uniform
    s.uniforms.seconds=sky.uniforms.seconds
    s.uniforms.solar=sky.uniforms.solar
    s.uniforms.sunGain=sky.uniforms.sunIntensityMult
    s.uniforms.day=sky.uniforms.day
    s.vertexShader = bendGLSL+'uniform float floraRadius; uniform vec2 coverFocus; varying vec2 leafLight; uniform float seconds; uniform vec3 solar;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 anchor = (modelMatrix*instanceMatrix[3]).xyz;
    float phase = dot(anchor.xz,vec2(.82,.36))-1.9*seconds;
    float flex = max(position.y,0.);
    // Two joint bend with a pinned root and a lagging flexible tip.
    float hinge=max(0.,flex-.085);
    // Transform world wind into each rotated tuft's rest frame.
    vec2 wind=normalize((vec3(.88,0.,.47)*mat3(instanceMatrix)).xz);
    float gust=sin(phase+.63*sin(.4*phase+anchor.z));
    float angle=.23*gust;
    float tipAngle=angle+.34*sin(phase+.72);
    float rotation=flex>.085?tipAngle:angle;
    float lateral=dot(position.xz,wind)*smoothstep(.0,.085,flex);
    transformed.xz+=wind*((flex-hinge)*sin(angle)+hinge*sin(tipAngle)+lateral*(cos(rotation)-1.));
    transformed.y+=(flex-hinge)*(cos(angle)-1.)+hinge*(cos(tipAngle)-1.)-lateral*sin(rotation);
    transformed += flex * (bendAt(anchor)*mat3(instanceMatrix));
    float edge=pow(max(dot(normalize(anchor-cameraPosition),solar),0.),4.);
    leafLight=vec2(flex,edge*(1.14+.12*sin(phase*2.1)));
    transformed.xz+=vec2(.83,.25)*flex*flex*1.65;
    // Collapse each plant around its root. Stable phase in parcel-local space,
    // independent of light, wind and camera orientation.
    vec2 site=instanceMatrix[3].xz;
    float seed=fract(dot(fract(site*vec2(.1031,.11369)),vec2(31.7,57.3)));
    float end=floraRadius*mix(.58,1.,seed);
    transformed*=1.-smoothstep(end-24.,end,distance(site,coverFocus));`)
    s.fragmentShader='varying vec2 leafLight; uniform float sunGain,day;\n'+s.fragmentShader
      .replace('#include <opaque_fragment>',`
        outgoingLight*=.84+.16*smoothstep(0.,.18,leafLight.x);
        outgoingLight+=day*diffuseColor.rgb*vec3(.045,.073,.058)*smoothstep(0.,.21,leafLight.x);
        outgoingLight+=vec3(1.,.83,.39)*diffuseColor.rgb*sunGain*day*leafLight.x*leafLight.y*1.7;
        #include <opaque_fragment>`)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
  }
  const mesh=new T.InstancedMesh(geometry,mat,points.length)
  mesh.name=bloom?'groundcover daisies':'groundcover fescue'
  mesh.receiveShadow=true
  const p=new T.Object3D()
  const sample=scene.userData.contacts.rootHeight
  for (let i=0;i<points.length;i++) {
    const [x,y,z,r,c]=points[i]
    p.position.set(x,sample?sample(x+scene.position.x,z+scene.position.z):y,z)
    p.rotation.y=i*2.4
    p.scale.setScalar(r)
    p.updateMatrix()
    mesh.setMatrixAt(i,p.matrix)
    if(c) mesh.setColorAt(i,c)
  }
  scene.add(mesh)
  return mesh
}

// Compact contiguous runs of 8 m meadow parcels on movement only.
export function groundCover(scene,sky,points,bloom,palette){
  const parcels=new Map()
  for(const p of points){
    if(!p[3])continue
    const x=floor(p[0]/8),z=floor(p[2]/8),k=x*8192+z
    if(!parcels.has(k))parcels.set(k,{x:x*8+4,z:z*8+4,items:[]})
    parcels.get(k).items.push(p)
  }
  const sorted=[],random=seeded(931)
  for(const parcel of parcels.values()){
    // Tier subsampling must include all the planting passes, including borders.
    for(let i=parcel.items.length-1;i>0;i--){
      const j=floor(random()*(i+1)),item=parcel.items[i]
      parcel.items[i]=parcel.items[j]
      parcel.items[j]=item
    }
    parcel.start=sorted.length
    parcel.count=parcel.items.length
    for(const p of parcel.items)sorted.push(p)
    delete parcel.items
  }
  const mesh=gardenMesh(scene,sky,sorted,bloom,palette)
  if(!mesh)return ()=>{}
  mesh.frustumCulled=false
  const buffers=[mesh.instanceMatrix,mesh.instanceColor].filter(Boolean).map(attr=>({attr,all:attr.array.slice()}))
  let x=Infinity,z=Infinity,last=-1
  return focus=>{
    if(!focus)return
    mesh.material.userData.center.set(focus.x,focus.z)
    const density=bloom?1:scene.userData.contacts.quality.density
    if(last===density+floraRadius.value&&(focus.x-x)**2+(focus.z-z)**2<81)return
    x=focus.x;z=focus.z;last=density+floraRadius.value
    let n=0
    for(const p of parcels.values()){
      const d=(p.x-x)**2+(p.z-z)**2
      // No parcel can be dropped until its nearest corner is fully faded,
      // including the entire 9 m interval between compactions.
      if(d>(floraRadius.value+4*Math.SQRT2+9)**2)continue
      const count=floor(p.count*density)
      for(const {attr,all} of buffers){
        const k=attr.itemSize
        attr.array.set(all.subarray(p.start*k,(p.start+count)*k),n*k)
      }
      n+=count
    }
    mesh.count=n
    for(const {attr} of buffers)if(n){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,n*attr.itemSize)
      attr.needsUpdate=true
    }
  }
}

const colors=[0xe45459,0xeeb958,0x7375dd,0xfff6e5,0xc692e9].map(v=>new T.Color(v))

// Scatter around the actual accepted seeds so pads and lanes stay clear.
// Keep the original RNG untouched and report counts before distance LOD.
export function thicken(scene,grass,flowers,height,trail,pads,verges=false){
  const rand=seeded(verges?418:54),ox=scene.position.x,oz=scene.position.z
  const centers=hubs.map(([x,z,id])=>[x-ox,z-oz,id])
  const sites=livingSites.filter(s=>s.medium==='ground'&&Math.abs(s.x-ox)<310&&Math.abs(s.z-oz)<310)
  function blanket(x,z){
    if(((x+ox-115)/7.2)**2+((z+oz-30)/10.8)**2<1)return true
    const bx=x+ox+26,bz=z+oz+13.6
    return abs(.853*bx+.523*bz)<1.12&&abs(-.523*bx+.853*bz)<.98
  }
  const stats=scene.userData.planting={}
  for(const [kind,items,bloom] of [['grass',grass,false],['flowers',flowers,true]]){
    const initial=items.length
    let baseline=0
    for(let i=0;i<initial;i++){
      const a=items[i],x=a[0],z=a[2]
      if(blanket(x,z)){a[3]=0;continue}
      const path=trail(x,z)
      const hub=!verges&&centers.find(([u,v])=>(x-u)**2+(z-v)**2<24**2)
      if(!hub&&path>5.2)continue
      if(path<2.8){a[3]=0;continue}
      const paved=hub&&hub[2]!==3
      if(paved&&(hub[0]-x)**2+(hub[1]-z)**2<4.35**2){a[3]=0;continue}
      baseline++
      if(bloom)a[4]=colors[i%colors.length]
      for(let j=0;j<9;j++){
        const radius=(bloom?.76:1.2)*Math.sqrt(rand()),angle=rand()*6.283
        const u=x+radius*cos(angle),v=z+radius*sin(angle)
        if(blanket(u,v)||trail(u,v)<2.8||(!verges&&!clear(pads,u,v,.16)))continue
        if(paved&&(hub[0]-u)**2+(hub[1]-v)**2<4.35**2)continue
        const y=height(u,v)
        if(y<.28||Math.hypot(height(u+.5,v)-height(u-.5,v),height(u,v+.5)-height(u,v-.5))>.48)continue
        items.push([u,y,v,(bloom?.8:.47)+rand()*.7,bloom?a[4]:null])
      }
    }
    stats[kind]={baseline,after:items.length-initial+baseline}
    if(!verges){
      // Small companion plants along the feet of masonry and fence posts.
      for(const site of sites)for(let j=0;j<(bloom?7:16);j++){
        const r=site.space*(.88+.36*rand()),t=j*2.4
        const x=site.x-ox+r*cos(t),z=site.z-oz+r*sin(t),y=height(x,z)
        if(blanket(x,z)||y<.29||trail(x,z)<2.8||!clear(pads,x,z,.02))continue
        if(Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5))>.48)continue
        items.push([x,y,z,.23+.49*rand(),bloom?colors[floor(rand()*5)]:null])
      }
    }
    stats[kind].edges=items.length-initial+baseline-stats[kind].after
  }
}

export function meadow(scene,sky,{height,trail,radius,pads,palette={},count=56000,seed=34}) {
  // Reserve home plots for construction in physics only. The meadow grows
  // until a house actually occupies it. Clip real corners to rounded edges.
  pads=pads.map(p=>p.border?{x:p.x,z:p.z-3,w:6,d:6}:{...p,w:p.w*.88,d:p.d*.88})
  const rand=seeded(seed), grass=[], flowers=[]
  const blooms=(palette.petals ?? [0xffb339,0xff7154,0xfff9e0,0xbda0ff]).map(c=>new T.Color(c))
  const plant=(x,z,n)=>{
    const color=blooms[floor(rand()*blooms.length)]
    for(let i=0;i<n;i++) {
      const u=x+rand()*.82-.41,v=z+rand()*.82-.41
      if(!clear(pads,u,v,.14)||height(u,v)<.65)continue
      flowers.push([u,height(u,v),v,.67+.78*rand(),color])
    }
  }
  for(let i=0;i<count;i++){
    const x=(2*rand()-1)*radius, z=(2*rand()-1)*radius
    const y=height(x,z)
    if(y<.78||!clear(pads,x,z,.22)||trail(x,z)<.67+rand()*.54)continue
    grass.push([x,y,z,.47+rand()*.61])
    if(rand()<.029)plant(x,z,3+rand()*4)
  }
  thicken(scene,grass,flowers,height,trail,pads)
  // A short understory fills gaps between taller clumps and thins into the outer fields.
  // Keep furniture, the picnic blanket, paved courtyards and travel lanes clear.
  const under=seeded(seed+618),ox=scene.position.x,oz=scene.position.z
  const courts=hubs.filter(h=>h[2]!==3).map(([x,z])=>[x-ox,z-oz])
  const extent=radius+24
  const samples=Math.min(90000,extent*extent*5)
  for(let i=0;i<samples;i++){
    const x=(2*under()-1)*extent,z=(2*under()-1)*extent
    const edge=Math.max(abs(x),abs(z))-radius
    if(under()<smoothstep(edge,0,24)||!clear(pads,x,z,.15)||trail(x,z)<2.8)continue
    if(courts.some(([a,b])=>(x-a)**2+(z-b)**2<4.35**2))continue
    if(((x+ox-115)/7.2)**2+((z+oz-30)/10.8)**2<1)continue
    const bx=x+ox+26,bz=z+oz+13.6
    if(abs(.853*bx+.523*bz)<1.12&&abs(-.523*bx+.853*bz)<.98)continue
    const y=height(x,z)
    if(y<.78||Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5))>.48)continue
    grass.push([x,y,z,(.38+.45*under())*(1-smoothstep(edge,0,24))])
  }
  for(const p of pads){
    for(const a of grass){
      const u=abs(a[0]-p.x)-p.w/2,v=abs(a[2]-p.z)-p.d/2
      if(max(u,v)>2)continue
      const d=Math.hypot(max(u,0),max(v,0))+.33*sin(a[0]*1.8+a[2])
      a[3]*=smoothstep(d,-.25,1.4)
    }
  }
  const stems=groundCover(scene,sky,grass,false,palette)
  const petals=groundCover(scene,sky,flowers,true,palette)
  return focus=>{stems(focus);petals(focus)}
}

const tints={palm:0x72ca70,birch:0xffd26f,broadleaf:0x98e795,sakura:0xff94b9,pine:0x65c69b,maple:0xff744a}
export function woodland(scene,sky,obstacles,state,{
  height, trail, radius, pads, seed=12, heroes=[], prefix='haven', species=()=> 'broadleaf',
  density=1, tint=tints, treeSize=1, exclude=()=>false
}) {
  const clearings=livingSites.filter(s=>prefix==='frontier'||s.zone===(prefix==='haven'?0:Number(prefix.slice(4))))
  const reserved=(x,z,r)=>clearings.some(s=>(x+scene.position.x-s.x)**2+(z+scene.position.z-s.z)**2<(r+s.space)**2)
  const stones=[],trees=[], shrubs=[], rocks=new RockBatch(),rand=seeded(seed)
  // Minimum-distance rejection across neighbouring spatial buckets.
  const occupied=new Map(),key=(x,z)=>Math.floor(x/6)*8192+Math.floor(z/6)
  const place=(x,z,h,kind)=>{
    if(!gentle(x,z)||trail(x,z)<5.75||exclude(x,z))return
    const bucket=key(x,z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const list=occupied.get(bucket+i*8192+j)
      if(list?.some(t=>(x-t.x)**2+(z-t.z)**2<30))return
    }
    if(!occupied.has(bucket))occupied.set(bucket,[])
    occupied.get(bucket).push({x,z})
    const id=prefix+'-'+trees.length
    const y=height(x,z)-.085
    const felled=state.felled.includes(id)
    const collider={x,z,r:felled?.26:h*.036,top:y+(felled?.42:h*.79)}
    obstacles.push(collider)
    trees.push({x,y,z,h,id,felled,collider,species:kind,variant:floor(rand()*2),scaleXZ:.93+.15*rand(),
      yaw:rand()*6.28,tiltX:.062*rand()-.031,tiltZ:.06*rand()-.03,
      color:new T.Color(tint[kind]??tints[kind]).multiplyScalar(.82+.3*rand())})
  }
  const gentle=(x,z)=>Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5))<.48
  for(const tree of heroes)if(trail(tree[0],tree[1])>5.75&&height(tree[0],tree[1])>.55&&clear(pads,tree[0],tree[1],.3))place(...tree)
  const side=()=>radius*(rand()*2-1)
  const open=(x,z,r)=>clear(pads,x,z,r)&&trail(x,z)>r&&!exclude(x,z)&&
    !obstacles.some(o=>o.r && (x-o.x)**2+(z-o.z)**2<(r+o.r)**2)
  for(let i=0;i<Math.min(3400,radius*radius*density*.16);i++){
    const x=side(),z=side(),y=height(x,z)
    const soil=noise(x*.025+seed,z*.024)+.25*noise(x*.07,z*.07)
    if(y<.92||soil<-.16||!gentle(x,z)||!open(x,z,4.75))continue
    const kind=species(x,z,rand())
    if(kind)place(x,z,(4.2+4.1*rand())*treeSize,kind)
  }
  for(let i=0;i<Math.min(4800,radius*radius*.11);i++){
    const x=side(),z=side(),y=height(x,z),r=.43+rand()*.65
    if(y<.67||!gentle(x,z)||!open(x,z,r+1.83))continue
    shrubs.push({x,y:y-.1,z,r,variant:floor(rand()*4),heightRatio:.76+rand()*.26,
      yaw:rand()*6.28,tiltX:0,tiltZ:0,color:new T.Color(0xd8e6c8)})
  }
  for(let i=0;i<Math.min(7200,radius*radius*.18);i++) {
    const x=side(),z=side(),y=height(x,z)
    if(y < -2.9 || trail(x,z)<5.75 || !open(x,z,2.9))continue
    const r=rand()**2*(y<.6&&y>-.43?.96:.53)+.075,h=r*(.4+.53*rand())
    if(reserved(x,z,r))continue
    stones.push({x,y,z,r})
    rocks.stone(x,y-.06,z,r,h)
    if(r>.44&&h>.36)obstacles.push({x,z,r:r*.86,top:y+h,ledge:true})
  }
  // Keep persistent harvest IDs stable by pruning after the seeded pass.
  for(let i=trees.length-1;i>=0;i--){
    const tree=trees[i]
    if(reserved(tree.x,tree.z,1.55)){
      obstacles.splice(obstacles.indexOf(tree.collider),1)
      trees.splice(i,1)
    }
  }
  for(let i=shrubs.length-1;i>=0;i--)if(reserved(shrubs[i].x,shrubs[i].z,1.1))shrubs.splice(i,1)
  const rockGroup=rocks.mesh(scene,'Lichen and wet granite')
  for(const child of rockGroup.children){
    if(child.name.endsWith(' / pebbles'))child.castShadow=false
  }
  let cull
  const ready=loadQuaterniusFoliage(scene,trees,shrubs,createFoliageMaterials(sky.uniforms.seconds,sky.uniforms),
    (_,update)=>{ cull=update })
  const stump=t=>prop(scene,'stump',t.x,t.y+.045,t.z,t.yaw)
  for(const t of trees)if(t.felled)stump(t)
  const active=[]
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(.18,.09),
    new T.MeshLambertMaterial({side:T.DoubleSide}),96)
  leaves.frustumCulled=false
  leaves.count=0
  leaves.name='Harvest leaf spray'
  scene.add(leaves)
  const dummy=new T.Object3D()
  function chop(tree) {
    if(!tree||tree.felled||!trees.includes(tree))return false
    tree.felled=true
    tree.fallMatrix=new T.Matrix4()
    tree.collider.top=tree.y+.42
    tree.collider.r=.26
    const log=prop(scene,'woodlog',tree.x,tree.y+.36,tree.z+.4)
    log.visible=false
    active.push({tree,log,age:0})
    return true
  }
  function update(t,dt,focus) {
    const dirty=active.length>0
    let n=0
    for(let i=active.length-1;i>=0;i--){
      const drop=active[i], {tree,log}=drop
      const {x,y,z,h,yaw,scaleXZ}=tree
      const age=(drop.age+=dt)
      if(tree.fallMatrix){
        const tilt=smootherstep(age,.23,.94)
        dummy.rotation.set(.074*sin(age*27),yaw,tilt*1.48,'ZXY')
        dummy.position.set(x,y,z)
        const s=h*(1-smootherstep(age,.56,1.03))
        dummy.scale.set(s*scaleXZ,s,s*scaleXZ)
        dummy.updateMatrix()
        tree.fallMatrix.copy(dummy.matrix)
        if(age>=1.03){tree.fallMatrix=null;stump(tree)}
      }
      if(age>.46){
        const u=smoothstep(age,.46,2.4)
        for(let j=0;j<30&&n<leaves.instanceMatrix.count;j++){
          const a=j*2.4,r=(.4+1.8*sin(j)**2)*sin(2*u)
          dummy.position.set(x+r*cos(a)-u, y+(h*(.27+.34*cos(j)**2)+.46*sin(5*u))*(1-u), z+r*sin(a))
          dummy.rotation.set(j+age*5,a,u*5)
          dummy.scale.setScalar(1-u*u)
          dummy.updateMatrix()
          leaves.setMatrixAt(n,dummy.matrix)
          leaves.setColorAt(n++,tree.color)
        }
      }
      if(age>.87) {
        const u=smoothstep(age,.87,2.65)
        log.visible=true
        log.scale.setScalar(smoothstep(age,.87,1.22)*(1-smoothstep(age,2.22,2.65)))
        log.rotation.y=u*5
        log.position.y=y+.54+sin(PI*u)*.78
        if(age>=2.65){ scene.remove(log);active.splice(i,1) }
      }
    }
    leaves.count=n
    if(n)leaves.instanceColor.needsUpdate=leaves.instanceMatrix.needsUpdate=true
    cull?.(focus,dirty)
  }
  return {trees,stones,chop,update,ready}
}
