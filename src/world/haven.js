import * as T from 'three'
import { gradePad } from '../island.js'
import { cottage } from '../landmarks.js'
import { createButterflies, createGulls } from '../wildlife.js'
import { createSheep, duckFlock, finishBatch, animalBatch } from '../animals.js'
import { updatePropLanternGlass, spawnPropInstances, loadPropTemplate } from '../propsLoader.js'
import { radialTexture, glow, modelKit } from '../beacon.js'
import { shore, meadow, woodland, prop } from './gardens.js'

const { exp, sin, cos, abs, min, hypot, PI }=Math
const { lerp, smootherstep }=T.MathUtils

export const gate={x:-5,z:-51}, waystone={x:-7.5,z:-47.8}, training={x:19,z:4}
export const HOME_PLOTS=[
  {id:'orchard',x:32,z:-17,w:14,d:12,y:3.1,border:true},
  {id:'brook',x:-27,z:15,w:15,d:12,y:2.65,border:true},
  {id:'south',x:4,z:35,w:15,d:14,y:3.4,border:true}
]
export const HAVEN_PADS=[
  ...HOME_PLOTS,
  {...gate,z:-50,w:9,d:7,y:1.23},
  {...training,w:13,d:12,y:2.1},
  {x:6,z:-9,w:6.5,d:6.5,y:2.28},
  {x:4,z:1,w:5.5,d:5.4,y:1.56}
]

export function havenHeight(x,z){
  if(abs(x)>125||abs(z)>125)return -24
  const r=hypot(x+.09*z+4*sin(z*.11),z*.965+3*cos(.19*x))
  const edge=r+2.1*sin(.19*z+.07*x)+1.46*cos(.36*x-.16*z)
  if(edge>=100)return -24
  const ridge=exp(-(((x+22)/17)**2+((z+28)/12)**2))
  const inland=1.86+.48*sin(.18*x+.16*z)+.49*cos(.24*x-.17*z)
    +6.4*ridge+3.22*exp(-(((x-26)/14)**2+((z-21)/9)**2))
    +2.84*exp(-(((x+31)/10)**2+((z-28)/13)**2))
  const sea= -2.67*smootherstep(edge,53,76)-21.33*smootherstep(edge,65,100)
  let y=lerp(inland,sea-.38, smootherstep(edge,44,62))
  const pool=hypot((x+9)/8,(z+4+.45*cos(.64*x))/6.25)
  const creek=abs(z+5.2+2.15*sin(.26*x+.7))
  const channel=smootherstep(-x,10,17)*(1-smootherstep(-x,51,62))
  y=lerp(y,-.79,channel*(1-smootherstep(creek,.43,5.65)))
  y=lerp(y,-1.65+.68*pool*pool,1-smootherstep(pool,.6,1.29))
  for(const p of HAVEN_PADS)y=gradePad(y,x,z,p.x,p.z,0,1,p.w/2,p.d/2,p.y,5.7)
  return y
}

export function havenTrail(x,z){
  const ferry=hypot(Math.max(0,z-27,-53-z),x+5*smootherstep(-z,1,42)-.98*sin(.208*z))
  const coastal=hypot(Math.max(0,x-27,-30-x),z-8.06+3.22*sin(.103*x))
  const hearth=hypot(Math.max(0,-z-6,z-5),x-1.7+.51*z)
  return min(ferry,coastal,hearth,hypot(x-4,z-1)*.51)
}

const sheep=[[-5,7],[-8,5],[11,-5],[21,15],[-21,-13],[-27,-16],[9,21]]
const heroes=[
  [-3.9,3.5,5.4,'sakura'],[8.8,3.9,7.3,'broadleaf'],[11,-11,7.6,'sakura'],
  [1.5,-14,7.5,'birch'],[-16,1.8,6.4,'birch'],[-5.8,-15,7.7,'broadleaf'],
  [-14,-12,6,'sakura'],[-14,-14,8.8,'pine'],[4.5,10,6,'broadleaf'],
  [9.8,8,5.3,'birch'],[-9,12,7,'broadleaf'],[-11,-48,7.9,'pine'],[1,-50,7.4,'pine']
]

function welcome(scene,obstacles) {
  const panes=modelKit(), tex=radialTexture()
  const lamps=scene.userData.contacts.lamps
  const at=(x,z,r,h)=>obstacles.push({x,z,r,top:havenHeight(x,z)+h})
  cottage(scene,havenHeight,obstacles,6,-9,-.35,0x268c88,0xffedcc,(w,h,p,angle)=>{
    panes.box(0xffeed5,w,h,.04,p.x,p.y,p.z,0,angle)
    lamps.push(p)
  })
  const windows=panes.finish()
  windows.castShadow=false
  windows.material=new T.MeshBasicMaterial({vertexColors:true})
  scene.add(windows)
  const place=(name,x,z,yaw=0)=>prop(scene,name,x,havenHeight(x,z),z,yaw)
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
  const heart=glow(tex,0xff762a,3,2.4,.94)
  heart.position.y=.54
  fire.add(heart)
  lamps.push({x:4,y:2.17,z:1})
  const lanternMats=[]
  const lanternPose=new T.Object3D()
  for (const s of [-1,1]) {
    const x=4+1.9*s
    lanternPose.position.set(x,havenHeight(x,-.93),-.93)
    lanternPose.updateMatrix()
    lanternMats.push(lanternPose.matrix.clone())
    at(x,-.93,.29,1.65)
    lamps.push({x,y:2.61,z:-.93})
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
  const aura=new T.PointLight(0xff8426,3.6,5.1)
  aura.position.y=.77
  fire.add(aura)
  let embersReady=false
  return (t,day,focus)=>{
    wisp.material.opacity=.76+.21*sin(t*2.2)
    windows.material.color.set(0xffc365).multiplyScalar(2.45-1.91*day)
    updatePropLanternGlass(day)
    heart.material.opacity=.89+.08*sin(t*14)
    aura.intensity=5.3-2.41*day+.75*sin(t*12)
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
    ...HOME_PLOTS.map(p=>[p.x+p.w/2,p.z]),[24,-21],[-14,-14],[-10,-43]],[])
  const birds=createGulls(scene,[[-5,-8,12,15,4,2],[17,5,17,18,4,0],[-34,-21,24,14,3,1]])
  const ducks=duckFlock(scene,5)
  const bunnySites=[[3,8],[12,11],[-12,8],[-9,-19],[-12,22]]
  let bunnyBatch
  loadPropTemplate('bunny').then(parts=>{
    if(!parts?.length)return
    bunnyBatch=animalBatch(scene,'Haven bunnies',parts[0].geo,parts[0].mat,bunnySites.length)
  })
  const dummy=new T.Object3D(),pads=[]
  for(let i=0;i<16;i++){
    const a=(i%4)*.23+Math.floor(i/4)*1.61,r=5+.51*sin(i*2)
    const x=-9+r*cos(a),z=-4+r*.78*sin(a)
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
    for(let i=0;i<5;i++){
      const a=t*.173-i*.42+(i>2?3.5:0),x=-9+3.49*cos(a),z=-4+2.55*sin(a)
      dummy.position.set(x,.023+.015*sin(t*4+i),z)
      dummy.rotation.set(.062*sin(t*3+i),Math.atan2(-3.49*sin(a),2.55*cos(a)),0)
      dummy.scale.setScalar(i%3?.75:1.3)
      dummy.updateMatrix()
      ducks.setMatrixAt(i,dummy.matrix)
      scene.userData.contacts.wet.add(x,0,z,.39)
    }
    finishBatch(ducks,5)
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
  const layout={height,trail,radius:60,pads:HAVEN_PADS}
  shore(scene,height,126,trail,{},384)
  const hearth=welcome(scene,obstacles)
  const garden=meadow(scene,sky,layout)
  const forest=woodland(scene,sky,obstacles,state,{
    ...layout,heroes,
    exclude:(x,z)=>(abs(x)<13&&z<15&&z>-14)||sheep.some(([a,b])=>(x-a)**2+(z-b)**2<5),
    species:(x,z,u)=>abs(x)>35||abs(z)>38?'pine':u<.19?'sakura':u<.48?'birch':'broadleaf'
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
