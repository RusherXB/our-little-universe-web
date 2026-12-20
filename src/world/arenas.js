import * as T from 'three'
import {spawnPropGroup,spawnPropInstances} from '../propsLoader.js'
import {radialTexture} from '../beacon.js'

const {sin,cos,PI}=Math
const tau=2*PI
const glowMap=radialTexture()
const colors=[0xffcf73,0x69efba,0xff7542,0x42daff,0x9de9ff,0xc3a6ff]

function crest(group,d,returning){
  if(typeof document==='undefined')return
  const c=document.createElement('canvas')
  c.width=512;c.height=132
  const g=c.getContext('2d')
  g.fillStyle='#112438'
  g.strokeStyle='#f1ca82'
  g.lineWidth=6
  g.beginPath()
  for(const [x,y] of [[4,66],[67,7],[445,7],[508,66],[445,125],[67,125]])g.lineTo(x,y)
  g.closePath()
  g.fill();g.stroke()
  g.fillStyle='#ffdf91'
  g.font='bold 56px Georgia';g.textAlign='center'
  g.fillText(returning?'✦  Return  ✦':'✦  Lv '+d.level+'–'+d.maxLevel+'  ✦',256,85)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const label=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
  label.scale.set(2.25,.58,1)
  group.add(label)
  return label
}

// Radial phase is periodic at ±π, so the vortex never reveals a rectangular seam.
const vortex=`
  varying vec2 st;
  uniform float t;
  uniform vec3 tint;
  void main(){
    vec2 p=st*2.-1.;
    float a=atan(p.y,p.x);
    float r=length(p),s=a+3.4*r-.68*t+.08*sin(6.*a+2.*t);
    float band=pow(.5+.5*cos(4.*s),5.)*.33+pow(.5+.5*cos(7.*s+t),18.)*.31;
    float whirl=.6+.32*cos(15.*r+4.*a+t);
    float glow=.18+(.23+band)*whirl + pow(r,7.);
    vec3 col=mix(vec3(.028,.035,.127),tint*glow,smoothstep(.04,.54,r));
    col+=vec3(1.,.85,.44)*(.32*exp(-13.*r)+.37*smoothstep(.87,.99,r)*whirl);
    float ripple=sin(a*5.-t*1.7+sin(9.*a+t))*.021;
    float seam=abs(r-.83+ripple);
    float glints=pow(.5+.5*cos(a*23.+t*1.4),10.);
    col+=tint*(.65+glints)*exp(-seam*81.);
    col+=vec3(1.,.73,.29)*glints*exp(-abs(r-.91)*55.);
    col+=tint*.24*pow(.5+.5*cos(3.*a+18.*r+t*2.),12.)*r;
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`

export function portal(group,dungeon,point,returning=false){
  const root=new T.Group()
  root.position.copy(point)
  if(returning)root.rotation.y=PI
  group.add(root)
  spawnPropGroup('dungeon_portal').then(g=>{if(g)root.add(g)})
  const label=crest(root,dungeon,returning)
  const color=new T.Color(colors[dungeon.island])
  const uniforms={t:{value:0},tint:{value:color}}
  const lens=new T.Mesh(new T.CircleGeometry(1.689,72),new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,fragmentShader:vortex,
    vertexShader:`varying vec2 st;void main(){
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  }))
  lens.position.y=1.62
  root.add(lens)
  const specks=motes(root,52,color,2.4,4.7)
  group.userData.contacts?.lamps.push({...point,y:point.y+2,kind:'portal'})
  const update=t=>{
    if(label)label.position.y=4.46+.09*sin(2*t)
    uniforms.t.value=t
    specks(t)
  }
  update.root=root
  update.active=enabled=>{
    lens.visible=enabled
    if(label)label.visible=enabled
  }
  update(0)
  return update
}

function motes(group,n,tint,radius,height){
  const points=new T.BufferGeometry()
  const p=new T.BufferAttribute(new Float32Array(n*3),3)
  points.setAttribute('position',p)
  const sparks=new T.Points(points,new T.PointsMaterial({
    map:glowMap,color:tint.clone().multiplyScalar(1.83),transparent:true,
    blending:T.AdditiveBlending,size:n>100?.135:.24,depthWrite:false
  }))
  sparks.frustumCulled=false
  group.add(sparks)
  return t=>{
    for(let i=0;i<n;i++){
      const a=i*2.4+t*.22
      const u=(i*.57+t*(.19+.06*sin(i*67)))%1
      const r=radius*(.34+.6*cos(i*8)**2)
      p.setXYZ(i,sin(a)*r,height*u,cos(a)*r)
    }
    p.needsUpdate=true
  }
}

// Each entry is a radial score for one cloister. A bay is 15 degrees.
// Bay 12 faces the new arrivals. Leave bay 0 for the return arch.
const layouts={
  'sunlit-1': ['ruin',0x91e49f,[2,6,9,15,18,22],[4,8,16,20],'stone_lantern'],
  'sunlit-2': ['sea_arch',0x61e9df,[3,5,11,13,19,21],[4,9,15,20],'coral'],
  'sunlit-3': ['ferry',0xf8ca6c,[4,10,14,20],[2,6,8,16,18,22],'harbor_barrel'],
  'sunlit-4': ['torii_gate',0xffa3c4,[3,9,15,21],[2,5,8,11,13,16,19,22],'stone_lantern'],
  'emberleaf-1': ['ruin',0xffb566,[4,6,8,16,18,20],[2,9,15,22],'stone_lantern'],
  'emberleaf-2': ['sea_arch',0xff6637,[2,3,5,7,10,14,17,19,21,22],[4,9,15,20],'obelisk'],
  'emberleaf-3': ['torii_gate',0xff9274,[4,8,11,13,16,20],[2,5,7,17,19,22],'waystone'],
  'azure-1': ['ruin',0x65e5ce,[3,10,14,21],[2,4,6,8,11,13,16,18,20,22],'coral'],
  'azure-2': ['sea_arch',0x98bcff,[3,6,9,15,18,21],[4,7,10,14,17,20],'water_lantern'],
  'azure-3': ['storm_arch',0x42caff,[2,4,8,10,14,16,20,22],[5,9,15,19],'coral'],
  'frostveil-1': ['ruin',0x98f7ff,[2,4,5,8,10,14,16,19,20,22],[3,9,15,21],'stone_lantern'],
  'frostveil-2': ['obelisk',0xc6bfff,[3,6,11,13,18,21],[2,4,8,10,14,16,20,22],'waystone'],
  'frostveil-3': ['torii_gate',0x66b8ff,[3,7,9,11,13,15,17,21],[4,6,10,14,18,20],'obelisk'],
  'tempest-1': ['storm_arch',0x9477ff,[2,5,8,16,19,22],[3,6,9,15,18,21],'obelisk'],
  'tempest-2': ['obelisk',0x93beff,[3,7,10,14,17,21],[4,8,11,13,16,20],'stone_lantern'],
  'tempest-3': ['storm_arch',0xffc05f,[3,4,8,9,11,13,15,16,20,21],[2,5,7,10,14,17,19,22],'obelisk']
}

function pose(i,r,y,s=1){
  const a=i*tau/24
  return new T.Matrix4().makeRotationY(a+(r===16.5?0:PI))
    .scale(new T.Vector3(s,s,s)).setPosition(r*sin(a),y,r*cos(a))
}

// Cut the narrow foreground arc as the chase camera crosses the parapet.
// Pillars and crenellations follow the same plane. Floors stay continuous.
function clipWall(material){
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 roomPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 loc=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        loc=instanceMatrix*loc;
      #endif
      roomPoint=(modelMatrix*loc).xyz;
    `)
    s.fragmentShader='varying vec3 roomPoint;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(length(cameraPosition.xz)>13. &&
         dot(normalize(cameraPosition.xz),normalize(roomPoint.xz))>.905 &&
         length(roomPoint.xz)>length(cameraPosition.xz)-10.) discard;
    `)
  }
}


export function arena(group,dungeon){
  const [landmark,highlight,crystals,bays,trim]=layouts[dungeon.id]
  const tint=new T.Color(highlight)
  const ceiling=new T.Mesh(new T.SphereGeometry(86,32,20),new T.ShaderMaterial({
    uniforms:{t:{value:0},tint:{value:tint}},
    depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 ray;
      uniform vec3 tint;
      uniform float t;
      void main(){
        vec3 d=normalize(ray);
        float a=atan(d.x,d.z);
        float h=max(0.,d.y);
        float mist=.5+.5*cos(3.*a+.18*t);
        float veil=h-.08*sin(a*4.+.13*t)-.05*cos(9.*a-.2*t);
        vec3 col=mix(tint*.24+vec3(.018,.02,.058),vec3(.012,.01,.053),smoothstep(.0,.55,h));
        col+=tint*.13*mist*exp(-13.*abs(veil-.21));
        vec2 uv=vec2(a*78.,h*249.);
        float star=fract(sin(dot(floor(uv),vec2(3.19,68.43)))*16381.);
        col+=smoothstep(.973,1.,star)*(1.-smoothstep(0.,.24,length(fract(uv)-.5)));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  ceiling.renderOrder=-10
  group.add(ceiling)
  const obstacles=[],flames=[]
  const halo=new T.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false,color:0xff9341,blending:T.AdditiveBlending})
  const beams=new T.MeshBasicMaterial({color:0xffdb69,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const prism=[]
  const jobs=[]
  function pieces(name,poses){
    jobs.push(spawnPropInstances(group,name,poses,{
      onRegister(m){
        m.material=m.material.clone()
        if(m.name!=='vault_bay:Woodwork')clipWall(m.material)
        if(name==='vault_bay'){
          m.material.color.lerp(tint,m.name.endsWith('Woodwork')?.29:.56)
        }else if(m.name.endsWith('Facets')){
          m.material.color.copy(tint)
          m.material.emissive.copy(tint)
          prism.push(m.material)
        }
      }
    }))
  }
  pieces('vault_bay',Array.from({length:24},(_,i)=>pose(i,16.5,0)))
  const base=new T.Mesh(new T.CircleGeometry(16.8,96).rotateX(-PI/2),new T.MeshLambertMaterial({color:0x362934}))
  base.position.y=-.028
  group.add(base)
  const size={storm_arch:1.1,sea_arch:.32,ruin:1.38,obelisk:2.55,torii_gate:1.48,ferry:1.42}[landmark]
  pieces(landmark,[pose(12,16,0,size)])
  const feature=landmark==='obelisk'?2:4
  for(let x=-feature;x<=feature;x+=1)obstacles.push({x,z:-15.85,r:1.01,top:10})
  function scatter(indices,build,scale){
    pieces(build,indices.map((i,j)=>{
      const k=scale*(1+.22*sin(i*3+j))
      const a=i*tau/24
      obstacles.push({x:15.46*sin(a),z:15.46*cos(a),r:.88*k,top:k*4})
      return pose(i,15.46,0,k)
    }))
  }
  scatter(crystals,'prism_cluster',1.08)
  scatter(bays,trim,trim==='water_lantern'?2.7:trim==='coral'?1.8:1.13)
  // A crown of braziers, their embers pulsing independently.
  const torches=[]
  for(let i=1;i<24;i+=3){
    const m=pose(i,17.19,5.11,.92)
    torches.push(m)
    const flame=new T.Sprite(halo)
    flame.position.setFromMatrixPosition(m)
    flame.position.y+=1.13
    flames.push(flame)
    group.add(flame)
  }
  pieces('stone_lantern',torches)
  const dust=motes(group,210,tint,16,8)
  const exit=portal(group,dungeon,{x:0,y:0,z:13},true)
  exit.active(false)
  const chest=new T.Group(),hinge=new T.Group()
  chest.visible=false
  hinge.position.set(0,.627,-.46)
  chest.add(hinge)
  group.add(chest)
  jobs.push(spawnPropGroup('treasure_chest').then(model=>{
    if(!model)return
    const lid=model.getObjectByName('treasure_chest:Rolltop')
    lid.position.sub(hinge.position)
    hinge.add(lid)
    chest.add(model)
  }))
  const burst=motes(chest,95,new T.Color(0xffc152),1.86,2.7)
  const gleam=new T.Mesh(new T.CylinderGeometry(.87,.24,3.5,48,1,true),beams)
  gleam.position.y=2
  gleam.visible=false
  chest.add(gleam)
  let age=-1,opening=-1
  return {obstacles,ready:Promise.all(jobs),
    reward(){
      if(age>=0)return
      chest.visible=true
      exit.active(true)
      age=0
    },
    open(){
      if(age>=0&&opening<0)opening=0
    },
    update(t,dt,camera){
      dust(t)
      for(const m of prism)m.emissiveIntensity=.27+.16*sin(t*1.83)
      for(let i=0;i<flames.length;i++){
        const h=3.2+.44*sin(t*8+i)
        flames[i].scale.set(h,h,1)
      }
      ceiling.material.uniforms.t.value=t
      exit(t)
      if(camera)exit.root.visible=camera.position.z<12||Math.abs(camera.position.x)>6
      if(age<0)return
      age+=dt
      chest.scale.setScalar(1-Math.exp(-age*7)*cos(age*13))
      if(opening<0)return
      opening+=dt
      hinge.rotation.x=-1.67*(1-Math.exp(-opening*6)*cos(opening*10))
      gleam.visible=opening<2
      beams.opacity=.45*Math.exp(-opening*2)
      burst(opening)
    }
  }
}
