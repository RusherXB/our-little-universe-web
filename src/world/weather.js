import * as T from 'three'
import {animalBatch,finishBatch,createSheep} from '../animals.js'
import {createButterflies,createGulls} from '../wildlife.js'
import {loadPropTemplate,spawnPropInstances} from '../propsLoader.js'
import {ripplePool,thermalRibbons} from '../effects.js'
import {createFish} from '../aquatic.js'
import {cascade,spray,splashRings} from '../waterscape.js'
import {clear,seeded} from './gardens.js'

const {sin,cos,abs,PI,atan2,min,max}=Math

// Seed in world space. A single pass supplies the local sky with flurries,
// golden leaves, sakura petals or slowly ascending stars, even from a glider.
function drift(group,sky,{id,centers,height,half}){
  const cold=id===4,storm=id===5
  const rand=seeded(id+4321)
  const xyz=[],colors=[],data=[]
  const ink=new T.Color()
  const palette=[
    [],[0xffccd6,0xfff1df],[0xff9224,0xd63b21,0xffd233],
    [0x86eaff,0xffefb6],[0xf2fcff,0xc9e7ff],[0xffd87f,0xccdaff]
  ][id]
  const scale=Math.max(1,(half||133)/(id===1?164:133))
  const target=cold?5200:2400
  const maxTries=target*4
  for(let tries=0;tries<maxTries&&xyz.length/3<target;tries++){
    const i=xyz.length/3
    const {x,z,r}=id===1&&tries%3!==0?centers[3]:centers[tries%centers.length]
    const spanX=Math.max(64*scale,r*2.2),spanZ=Math.max(64*scale,r*2.0)
    const px=x+spanX*(rand()-.5),pz=z+spanZ*(rand()-.5),h=height(px,pz)
    if(h<0&&id!==3)continue
    if(id===3&&(h< -2.6||h>.25))continue
    xyz.push(px,max(h,0),pz)
    ink.set(palette[i%palette.length])
    colors.push(ink.r,ink.g,ink.b)
    data.push(rand(),rand(),rand())
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(data,3))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=16
  const mat=new T.ShaderMaterial({
    uniforms:sky.uniforms,transparent:true,depthWrite:false,
    blending:storm||id===3?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      uniform float seconds,biome;
      attribute vec3 tint,seed;
      varying vec3 hue;
      varying float fade,theta;
      void main(){
        bool rising=biome==3.||biome==5.;
        float cycle=fract(seed.x+seconds*(.078+seed.z*.068));
        theta=6.283*(seed.y+cycle*1.7);
        vec3 p=position;
        p.y+=(rising?cycle:1.-cycle)*(biome==3.?1.3:8.+6.*seed.y);
        p.x+=cycle*3.+.75*sin(theta)+.34*sin(theta*1.8+seed.z*6.);
        p.y+=.12*sin(theta*2.+4.*seed.y);
        p.z+=.68*cos(theta*.74);
        vec4 q=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        fade=sin(cycle*3.14159265)*(1.-smoothstep(32.,72.,-q.z));
        hue=tint*(.85+.15*cos(theta*3.));
        fade*=smoothstep(.65,2.,-q.z);
        gl_PointSize=min(32.,max(1.,(biome==4.?35.:79.)*(.6+seed.z)/max(1.,-q.z)));
      }`,
    fragmentShader:`
      uniform float day,biome;
      varying vec3 hue;
      varying float fade,theta;
      void main(){
        vec2 d=2.*gl_PointCoord-1.;
        vec2 p=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*d;
        float r=length(p);
        vec3 rgb=hue;
        if(biome<3.){
          float fold=abs(cos(theta*.86));
          r=length(vec2(p.x,(p.y+.27*p.x*p.x)/(.19+.42*fold)));
          rgb*=.74+.41*fold+.17*smoothstep(-.06,.06,p.y);
        }
        if(biome==4.){
          float ice=pow(.5+.5*cos(6.*atan(p.y,p.x)),6.);
          r*=1.6-.6*ice;
          rgb+=vec3(.72,.84,1.)*ice*pow(.5+.5*sin(theta*3.),8.);
        }
        if(biome==3.||biome==5.){
          r+=abs(p.x*p.y)*3.8;
          rgb*=2.4;
        }else rgb*=mix(vec3(.3,.37,.64),vec3(1.),day);
        gl_FragColor=vec4(rgb,fade*(1.-smoothstep(.29,1.,r)));
        #include <colorspace_fragment>
      }`
  })
  const motes=new T.Points(geo,mat)
  motes.name='groundcover windblown motes'
  group.add(motes)
  return ()=>geo.setDrawRange(0,Math.floor(geo.attributes.position.count*group.userData.contacts.quality.density))
}

function steam(group,sky,anchors){
  const xyz=[],seeds=[]
  const rand=seeded(109)
  for(const {x,y,z,r} of anchors){
    for(let j=0;j<(r>1?62:9);j++){
      const a=j*2.3999
      xyz.push(x+r*rand()*cos(a),y,z+r*rand()*sin(a))
      seeds.push(rand(),rand(),r>1?1:.44)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,3))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=5
  const vapor=new T.Points(geo,new T.ShaderMaterial({
    uniforms:sky.uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float seconds;
      attribute vec3 seed;
      varying float fade;
      void main(){
        float age=fract(seconds*(.19+seed.y*.12)+seed.x);
        vec3 p=position;
        p+=vec3(age*(1.2+sin(age*5.+seed.y*6.)),age*3.,sin(age*6.+seed.x*6.)*.22)*seed.z;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=min(220.,(1.+age)*seed.z*1320./max(1.,-v.z));
        fade=sin(age*3.14159)*.24*smoothstep(.05,1.,-v.z);
      }`,
    fragmentShader:`
      uniform float day;
      varying float fade;
      void main(){
        float d=distance(gl_PointCoord,vec2(.5));
        gl_FragColor=vec4(mix(vec3(.36,.45,.69),vec3(.86,.97,1.),day),fade*(1.-smoothstep(.06,.49,d)));
        #include <colorspace_fragment>
      }`
  }))
  vapor.name='Mineral steam'
  vapor.renderOrder=2
  group.add(vapor)
}

// Check each animal's entire route at placement time. This keeps the animals
// away from house pads and cliffs without procedural corrections every frame.
function habitats(chart){
  const {centers,height,pads}=chart
  const rand=seeded(85+chart.id)
  const routes=[]
  for(const c of centers){
    let found=0
    for(let j=0;j<300&&found<7;j++){
      const x=c.x+64*(rand()-.5),z=c.z+60*(rand()-.5)
      const y=height(x,z)
      if(y<1||!clear(pads,x,z,3)||routes.some(r=>(x-r.x)**2+(z-r.z)**2<14))continue
      let safe=true
      for(let n=0;n<12;n++){
        const a=n*PI/6
        if(abs(height(x+2.2*cos(a),z+2.2*sin(a))-y)>.65)safe=false
      }
      if(!safe)continue
      routes.push({x,y,z,size:.77+.36*rand(),phase:rand()*6.28})
      found++
    }
  }
  return routes
}

function walkers(group,chart,name,routes){
  const batches=[]
  if(routes.length)loadPropTemplate(name).then(parts=>{
    for(const p of parts??[])batches.push(animalBatch(group,name,p.geo,p.mat,routes.length))
  })
  const pose=new T.Object3D()
  const owl=name==='owl',crab=name==='coastal_crab'
  return (t,focus)=>{
    let n=0
    for(const p of routes){
      if((p.x-focus.x)**2+(p.z-focus.z)**2>50**2)continue
      const beat=t*(crab?2.5:.65)+p.phase
      const u=beat-.93*sin(beat)
      const x=p.x+(owl?0:crab?.62:1.9)*cos(u)
      const z=p.z+(owl||crab?0:1.16)*sin(u)
      const y=chart.height(x,z)
      const bounce=owl?0:.028*(1.-cos(beat))*abs(sin(10*u))
      pose.position.set(x,y+bounce,z)
      pose.rotation.set(crab?0:.077*sin(beat),owl?p.phase+.56*sin(t):crab?.08*sin(9*u):atan2(-1.9*sin(u),1.16*cos(u)),.034*sin(beat*8))
      pose.scale.setScalar(p.size)
      pose.updateMatrix()
      for(const mesh of batches)mesh.setMatrixAt(n,pose.matrix)
      n++
    }
    for(const mesh of batches)finishBatch(mesh,n)
  }
}

function reef(group,chart,rings){
  const {height,centers,id}=chart
  const rand=seeded(909)
  const coral=[],shoals=[],crabs=[]
  const pose=new T.Object3D()
  for(const c of centers){
    const radius=id===3?36:42
    if(id===3)shoals.push([c.x,c.z-14,2.6,5,9])
    for(let i=0;i<850;i++){
      const x=c.x+radius*(2*rand()-1),z=c.z+radius*(2*rand()-1)
      const y=height(x,z)
      if(y> .18&&y<.54&&crabs.length<26&&height(x-.82,z)>.04&&height(x+.82,z)>.04){
        crabs.push({x,z,size:1.14+rand(),phase:i})
      }
      if(y< -1.3&&y> -2.55&&shoals.length<26&&shoals.every(([a,b])=>(a-x)**2+(b-z)**2>169))shoals.push([x,z,3.6,5,11+i%7])
      if(id!==3||y< -2.83||y>-.7||rand()>.32)continue
      pose.position.set(x,y-.085,z)
      pose.rotation.y=i*1.77
      pose.scale.setScalar(min(.63+rand()*.65,-y*.89))
      pose.updateMatrix()
      coral.push(pose.matrix.clone())
    }
  }
  if(coral.length)spawnPropInstances(group,'coral',coral,{castShadow:false})
  const fish=createFish(group,height,false,rings,shoals)
  const scuttle=walkers(group,chart,'coastal_crab',crabs)
  return (t,p)=>{fish(t,p);scuttle(t,p)}
}

const _lanternMat = new T.Matrix4()
const _lanternWorld = new T.Matrix4()
const _lanternPos = new T.Vector3()
const _localInv = new T.Matrix4()

export function collectLanternSources(root) {
  if (!root) return []
  root.updateMatrixWorld?.(true)
  const sources = []
  const pushDeduped = (x, y, z) => {
    for (let i = 0; i < sources.length; i++) {
      const dx = sources[i].x - x
      const dz = sources[i].z - z
      if (dx * dx + dz * dz < 0.25) return
    }
    sources.push({ x, y: y + 1.55, z, r: 0.3 })
  }
  root.traverse((o) => {
    const name = o.name || ''
    if (name !== 'stone_lantern' && !name.startsWith('stone_lantern:')) return
    if (/LanternGlass/i.test(name)) return
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, _lanternMat)
        _lanternWorld.multiplyMatrices(o.matrixWorld, _lanternMat)
        _lanternPos.setFromMatrixPosition(_lanternWorld)
        pushDeduped(_lanternPos.x, _lanternPos.y, _lanternPos.z)
      }
    } else {
      _lanternPos.setFromMatrixPosition(o.matrixWorld)
      pushDeduped(_lanternPos.x, _lanternPos.y, _lanternPos.z)
    }
  })
  return sources
}

function toGroupLocalSources(group, sources) {
  group.updateMatrixWorld?.(true)
  _localInv.copy(group.matrixWorld).invert()
  return sources.map((s) => {
    _lanternPos.set(s.x, s.y, s.z).applyMatrix4(_localInv)
    return { x: _lanternPos.x, y: _lanternPos.y, z: _lanternPos.z, r: s.r }
  })
}

export function weather(group,sky,chart){
  const {id,centers,height,falls,thermals}=chart
  const rings=ripplePool(group)
  const updates=[]
  const wind=thermals.length?thermalRibbons(group,thermals):null
  const currents=drift(group,sky,chart)
  const birds=createGulls(group,centers.map(({x,z,y},i)=>[x,z,y+17,18,5,2*i]))
  const range=habitats(chart)
  const insects=id<=3?createButterflies(group,height,range.map(({x,z})=>[x,z]),[]):null
  if(id===1){
    updates.push(createSheep(group,height,[],range.filter(r=>r.x< -60)))
    for(const f of falls){
      const hits=cascade(group,{...f,width:5.8},height,sky.uniforms)
      splashRings(group,hits,sky.uniforms)
      spray(group,hits,sky.uniforms)
    }
  }
  if(id===1||id===3)updates.push(reef(group,chart,rings))
  let steamCollected=id!==4
  let lastEnvVersion=group.userData?.envVersion??-1
  if(id===2||id===4){
    updates.push(walkers(group,chart,id===2?'fox':'snow_fox',range.filter((_,i)=>i%2)))
    updates.push(walkers(group,chart,id===2?'deer':'owl',range.filter((_,i)=>!(i%2))))
    if(id===2)steam(group,sky,[{x:centers[1].x,y:.04,z:centers[1].z-14,r:5.4}])
    else {
      sky.uniforms.icePool?.value.set(centers[1].x,centers[1].z-14)
      const sources=collectLanternSources(group)
      if(sources.length){
        steam(group,sky,toGroupLocalSources(group,sources))
        steamCollected=true
      }
    }
  }
  return (t,dt,day,focus)=>{
    if(!steamCollected){
      const envVer=group.userData?.envVersion??0
      if(envVer!==lastEnvVersion){
        lastEnvVersion=envVer
        const sources=collectLanternSources(group)
        if(sources.length){
          steam(group,sky,toGroupLocalSources(group,sources))
          steamCollected=true
        }
      }
    }
    birds(t,day,focus)
    insects?.(t,day,focus)
    for(const fn of updates)fn(t,focus)
    rings.update(t,day)
    wind?.(t)
    currents()
  }
}
