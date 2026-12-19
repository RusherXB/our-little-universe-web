import * as T from 'three'
import { gradePad } from '../island.js'
import { cottage } from '../landmarks.js'
import { createButterflies, createGulls } from '../wildlife.js'
import { createSheep, duckFlock, finishBatch, animalBatch } from '../animals.js'
import { updatePropLanternGlass, spawnPropInstances, loadPropTemplate } from '../propsLoader.js'
import { radialTexture, glow, modelKit } from '../beacon.js'
import { shore, meadow, woodland, prop } from './gardens.js'
import { makeLamp } from './lighting.js'

const { exp, sin, cos, abs, min, hypot, PI }=Math
const { lerp, smootherstep }=T.MathUtils

export const gate={x:-8,z:-85}, waystone={x:-11.2,z:-81.0}, training={x:26,z:6}
export const OVERLOOK={x:46,z:36,w:18,d:16,y:4.6}
export const BROOK_SPAN={x0:-92,x1:-16}
export const brookZ=x=>-4.2-2.6*sin(.14*(x+16))
export const HOME_PLOTS=[
  {id:'orchard',x:52,z:-26,w:19,d:16,y:3.1,border:true},
  {id:'brook',x:-46,z:24,w:20,d:17,y:2.65,border:true},
  {id:'south',x:6,z:54,w:20,d:18,y:3.4,border:true}
]
export const HAVEN_PADS=[
  ...HOME_PLOTS,
  OVERLOOK,
  {...gate,z:-84,w:11,d:9,y:1.25},
  {...training,w:15,d:14,y:2.1},
  {x:6,z:-9,w:6.5,d:6.5,y:2.28},
  {x:4,z:1,w:5.5,d:5.4,y:1.56},
  {x:-46,z:-42,w:11,d:10,y:4.2}
]

const segment=(x,z,ax,az,bx,bz)=>{
  const dx=bx-ax,dz=bz-az
  const u=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
  return hypot(x-ax-u*dx,z-az-u*dz)
}

export function havenHeight(x,z){
  if(abs(x)>166||abs(z)>166)return -24
  const r=hypot(x+.09*z+6.4*sin(z*.068),z*.965+4.8*cos(.115*x))
  const edge=r+3.4*sin(.115*z+.045*x)+2.4*cos(.215*x-.095*z)
  if(edge>=154)return -24
  const ridge=exp(-(((x+40)/26)**2+((z+44)/20)**2))
  const inland=1.96+.52*sin(.11*x+.1*z)+.51*cos(.15*x-.11*z)
    +6.2*ridge+3.4*exp(-(((x-46)/24)**2+((z-36)/18)**2))
    +2.9*exp(-(((x-46)/22)**2+((z+46)/20)**2))
    +2.9*exp(-(((x+50)/18)**2+((z-46)/22)**2))
  const shelfT=T.MathUtils.clamp((edge-78)/76,0,1)
  const sea=-24*Math.pow(shelfT,1.25)
  let y=lerp(inland,sea,smootherstep(edge,74,106))
  const pool=hypot((x+11)/9.5,(z+4+.48*cos(.55*x))/7.4)
  const creek=abs(z-brookZ(x))
  const channel=smootherstep(-x,12,19)*(1-smootherstep(-x,92,106))
  y=lerp(y,-.86,channel*(1-smootherstep(creek,.55,5.9)))
  y=lerp(y,-1.72+.72*pool*pool,1-smootherstep(pool,.6,1.3))
  for(const p of HAVEN_PADS)y=gradePad(y,x,z,p.x,p.z,0,1,p.w/2,p.d/2,p.y,6.4)
  return Math.max(-24,y)
}

const TRAIL_LINKS=[
  [gate.x,gate.z,-2,-46],
  [-2,-46,6,-9],
  [6,-9,4,1],
  [4,1,26,6],
  [26,6,52,-26],
  [52,-26,18,-56],
  [18,-56,gate.x,gate.z],
  [26,6,46,36],
  [46,36,6,54],
  [6,54,-46,24],
  [-46,24,-12,10],
  [-12,10,4,1],
  [-2,-46,-46,-42]
]

export function havenTrail(x,z){
  let d=99
  for(const [ax,az,bx,bz] of TRAIL_LINKS)d=min(d,segment(x,z,ax,az,bx,bz))
  return min(d,hypot(x-4,z-1)*.51)
}

const sheep=[
  [-5,7],[-8,5],[11,-5],[21,15],[-21,-13],[-27,-16],[9,21],
  [36,-14],[40,22],[-34,36],[-22,-32],[18,40]
]
const heroes=[
  [-3.9,3.5,5.4,'sakura'],[8.8,3.9,7.3,'broadleaf'],[11,-11,7.6,'sakura'],
  [1.5,-14,7.5,'birch'],[-16,1.8,6.4,'birch'],[-5.8,-15,7.7,'broadleaf'],
  [-14,-12,6,'sakura'],[-14,-14,8.8,'pine'],[4.5,10,6,'broadleaf'],
  [9.8,8,5.3,'birch'],[-9,12,7,'broadleaf'],[-15,-80,8.2,'pine'],
  [-1,-83,7.6,'pine'],[36,30,6.8,'sakura'],[56,28,7.4,'birch'],
  [-55,-38,8.5,'pine']
]

function welcome(scene,obstacles) {
  const panes=modelKit(), tex=radialTexture()
  const lamps=scene.userData.contacts.lamps
  const at=(x,z,r,h)=>obstacles.push({x,z,r,top:havenHeight(x,z)+h})
  cottage(scene,havenHeight,obstacles,6,-9,-.35,0x268c88,0xffedcc,(w,h,p,angle)=>{
    panes.box(0xffeed5,w,h,.04,p.x,p.y,p.z,0,angle)
    lamps.push(makeLamp(p.x,p.y,p.z,'window'))
  })
  const windows=panes.finish()
  windows.castShadow=false
  windows.material=new T.MeshBasicMaterial({vertexColors:true})
  scene.add(windows)
  const place=(name,x,z,yaw=0,size=1)=>prop(scene,name,x,havenHeight(x,z),z,yaw,size)
  const arch=place('ferry',gate.x,gate.z)
  arch.add(glow(tex,0x74e4fc,4,6,.6))
  arch.children[0].position.y=2.4
  at(gate.x+2.6,gate.z,.7,4)
  at(gate.x-2.6,gate.z,.7,4)
  const beacon=place('waystone',waystone.x,waystone.z,.35)
  at(waystone.x,waystone.z,.55,2)
  const wisp=glow(tex,0x59edff,2.9,3)
  wisp.position.y=1.61
  beacon.add(wisp)
  const fire=place('campfire_hearth',4,1)
  at(4,1,.88,1.62)
  const heart=glow(tex,0xff762a,2.6,2.1,.86)
  heart.position.y=.54
  fire.add(heart)
  lamps.push(makeLamp(4,havenHeight(4,1)+.66,1,'campfire'))

  // Picnic bluff & lantern overlook micro-POI (SE ridge) + west ridge camp
  const ovx=OVERLOOK.x, ovz=OVERLOOK.z, ovy=havenHeight(ovx,ovz)
  const pavX=ovx+3, pavZ=ovz-1, pavS=.85, pavY=havenHeight(pavX,pavZ)
  place('tea_pavilion',pavX,pavZ,0,pavS)
  at(pavX,pavZ,1.0,1.2)
  lamps.push(makeLamp(pavX,pavY+2.25*pavS,pavZ,'pavilion'))
  for(let i=0;i<8;i++){
    const a=PI/8+i*PI/4
    at(pavX+cos(a)*3.7,pavZ+sin(a)*3.7,.22,3.4)
    lamps.push(makeLamp(pavX+cos(a)*5.05*pavS,pavY+3.22*pavS,pavZ+sin(a)*5.05*pavS,'pavilion_eave'))
  }
  place('bistro_set',ovx-5,ovz+4,.45)
  at(ovx-5,ovz+4,.86,.95)
  lamps.push(makeLamp(ovx-5-sin(.45)*.085,havenHeight(ovx-5,ovz+4)+1.02,ovz+4-cos(.45)*.085,'candle'))
  place('split_log_bench',ovx-2,ovz+6,1.15)
  at(ovx-2,ovz+6,.57,.44)
  const ovFire=place('campfire_hearth',ovx-5.2,ovz-3.2)
  at(ovx-5.2,ovz-3.2,.88,1.52)
  const ovHeart=glow(tex,0xff762a,2.4,1.9,.84)
  ovHeart.position.y=.54
  ovFire.add(ovHeart)
  lamps.push(makeLamp(ovx-5.2,ovy+.66,ovz-3.2,'campfire'))
  place('explorer_tent',-46,-43,.6)
  at(-46,-43,1.32,1.8)
  place('split_log_bench',-43,-39.5,-.3)
  at(-43,-39.5,.57,.44)
  const campLog=place('woodlog',-48,-39.2,.5)
  campLog.name='camp_woodlog'
  at(-48,-39.2,.32,.45)

  const lanternSpots=[
    [4-1.9,-.93],[4+1.9,-.93],
    [ovx-7.4,ovz+1],[ovx+7.4,ovz+5],
    [-42.2,-44.2],[-18,-48],[18,-56],[20,6]
  ]
  const lanternMats=[]
  const lanternPose=new T.Object3D()
  for (const [x,z] of lanternSpots) {
    const ly=havenHeight(x,z)
    lanternPose.position.set(x,ly,z)
    lanternPose.updateMatrix()
    lanternMats.push(lanternPose.matrix.clone())
    at(x,z,.29,1.65)
    lamps.push(makeLamp(x,ly+1.18,z,'lantern'))
  }
  spawnPropInstances(scene,'stone_lantern',lanternMats)
  place('split_log_bench',6,1.36,1.32)
  at(6,1.36,.55,.66)
  place('wishing_well',-16,18,.74)
  at(-16,18,1.05,2.8)
  const embers=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    color:0xff961d,side:T.DoubleSide,transparent:true,map:tex,depthWrite:false,blending:T.AdditiveBlending
  }),42)
  embers.frustumCulled=false
  const dummy=new T.Object3D()
  fire.add(embers)
  let embersReady=false
  return (t,day,focus)=>{
    wisp.material.opacity=.76+.21*sin(t*2.2)
    windows.material.color.set(0xffca72).multiplyScalar(1.58-1.05*day)
    updatePropLanternGlass(day)
    heart.material.opacity=.84+.09*sin(t*14)
    ovHeart.material.opacity=.82+.1*sin(t*13+1.4)
    if(embersReady&&focus){
      const dx=focus.x-4,dz=focus.z-1
      if(dx*dx+dz*dz>48*48)return
    }
    for(let j=0;j<42;j++){
      const flame=j<14,u=(j*.382+t*(flame?1.7:.57))%1
      const a=j*2.4+u,r=.34*(1-u*.82)
      dummy.position.set(cos(a)*r+.23*u*u,.16+u*(flame?.63:1.87),sin(a)*r)
      const s=(1-u)*(flame?.68:.14)
      dummy.scale.set(s,flame?s*1.65:s,s)
      dummy.rotation.y=a
      dummy.updateMatrix()
      embers.setMatrixAt(j,dummy.matrix)
    }
    embers.instanceMatrix.needsUpdate=true
    embersReady=true
  }
}

function residents(scene,obstacles){
  const pasture=createSheep(scene,havenHeight,obstacles,sheep.map(([x,z],i)=>({
    x,z,y:havenHeight(x,z),phase:i*2.71,size:i%3===1?.67:.96
  })))
  const butterflies=createButterflies(scene,havenHeight,[[4,6],[-3,2],[-11,6],[6,-5],[14,10],
    ...HOME_PLOTS.map(p=>[p.x+p.w/2,p.z]),[OVERLOOK.x-4,OVERLOOK.z+2],[28,-38],[-32,-26],[-16,-70]],[])
  const birds=createGulls(scene,[[-5,-8,14,18,5,2],[22,6,18,22,5,0],[-44,-26,24,18,4,1],[44,32,20,20,5,3]])
  const ducks=duckFlock(scene,6)
  const bunnySites=[[3,8],[12,11],[-12,8],[-9,-19],[-12,22],[34,-12],[36,24],[-32,28],[16,44]]
  let bunnyBatch
  loadPropTemplate('bunny').then(parts=>{
    if(!parts?.length)return
    bunnyBatch=animalBatch(scene,'Haven bunnies',parts[0].geo,parts[0].mat,bunnySites.length)
  })
  const dummy=new T.Object3D(),pads=[]
  for(let i=0;i<22;i++){
    const a=(i%5)*.22+Math.floor(i/5)*1.42,r=5.8+.58*sin(i*2)
    const x=-11+r*cos(a),z=-4+r*.78*sin(a)
    if(havenHeight(x,z)>-.17)continue
    dummy.position.set(x,.023,z)
    dummy.scale.setScalar(.52+.22*sin(i))
    dummy.rotation.y=i*2.4
    dummy.updateMatrix()
    pads.push(dummy.matrix.clone())
  }
  spawnPropInstances(scene,'lily_pad',pads,{castShadow:false})
  return (t,day,focus)=>{
    pasture(t,focus)
    butterflies(t,day,focus)
    birds(t,day,focus)
    for(let i=0;i<6;i++){
      const a=t*.168-i*.42+(i>2?3.5:0),x=-11+4.1*cos(a),z=-4+3.0*sin(a)
      dummy.position.set(x,.023+.015*sin(t*4+i),z)
      dummy.rotation.set(.062*sin(t*3+i),Math.atan2(-4.1*sin(a),3.0*cos(a)),0)
      dummy.scale.setScalar(i%3?.75:1.3)
      dummy.updateMatrix()
      ducks.setMatrixAt(i,dummy.matrix)
      scene.userData.contacts.wet.add(x,0,z,.39)
    }
    finishBatch(ducks,6)
    if(bunnyBatch){
      dummy.scale.setScalar(1)
      for(let i=0;i<bunnySites.length;i++){
        const [bx0,bz0]=bunnySites[i]
        const beat=t*.32+i*.35,u=beat%1,d=smootherstep(u,.15,.61)
        const p=(Math.floor(beat)+d)*1.57
        const bx=bx0+1.08*cos(p),bz=bz0+1.08*sin(p)
        dummy.position.set(bx,havenHeight(bx,bz)+.29*abs(sin(PI*2*d)),bz)
        dummy.rotation.set(-.2*sin(4*PI*d),-p,.042*sin(t*2+i))
        dummy.updateMatrix()
        bunnyBatch.setMatrixAt(i,dummy.matrix)
      }
      finishBatch(bunnyBatch,bunnySites.length)
    }
  }
}

export function createHaven(scene,sky,obstacles,state){
  const height=havenHeight,trail=havenTrail
  const layout={height,trail,radius:102,pads:HAVEN_PADS}
  shore(scene,height,176,trail,{},384)
  const hearth=welcome(scene,obstacles)
  const garden=meadow(scene,sky,{...layout,count:74000})
  const forest=woodland(scene,sky,obstacles,state,{
    ...layout,heroes,density:.58,
    exclude:(x,z)=>(abs(x)<15&&z<15&&z>-14)||sheep.some(([a,b])=>(x-a)**2+(z-b)**2<5)||
      hypot(x-OVERLOOK.x,z-OVERLOOK.z)<11.5
  })
  const animals=residents(scene,obstacles)
  return {height,trees:forest.trees,chop:forest.chop,ready:forest.ready,
    update(t,dt,day,focus){
      garden()
      forest.update(t,dt,focus)
      animals(t,day,focus)
      hearth(t,day,focus)
    }
  }
}
