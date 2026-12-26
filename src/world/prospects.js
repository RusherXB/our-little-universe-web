import * as T from 'three'
import {windmill,cottage} from '../landmarks.js'
import {createBeacon,radialTexture,modelKit} from '../beacon.js'
import {fields} from '../hinterland.js'
import {plank,finishTimber,rail} from '../joinery.js'
import {prop,seeded} from './gardens.js'
import {makeLamp} from './lighting.js'
import {horizon} from '../distance.js'
import {HOME_PLOTS} from './haven.js'
import {RockBatch} from '../island.js'

function paddock(group,chart,x,z,obstacles){
  const {height,trail}=chart
  const kit=modelKit()
  let previous
  for(let j=0;j<=18;j++){
    // Leave a wide entrance facing the road.
    const a=2.03+j*(Math.PI*2-.89)/18
    const u=x+11+6.1*Math.cos(a),v=z-1+9.6*Math.sin(a)
    if(trail(u,v)<2.45){previous=null;continue}
    const h=height(u,v)
    plank(kit,0x926041,.19,1.24,.21,u,h+.48,v,0,-a,.033*Math.sin(j))
    plank(kit,0xfcd286,.24,.12,.25,u,h+1.08,v,0,-a)
    const point={x:u,y:h,z:v}
    if(previous){
      const dx=u-previous.x,dz=v-previous.z,dy=h-previous.y,d=Math.hypot(dx,dz)
      for(const top of [.38,.82])
        plank(kit,top>.4?0xc08854:0xb67844,Math.hypot(d,dy)+.07,.14,.105,u-dx/2,h-dy/2+top,v-dz/2,0,-Math.atan2(dz,dx),Math.atan2(dy,d))
      rail(obstacles,previous,point,.87)
    }
    previous=point
  }
  finishTimber(kit,group).name='Split rail paddock'
  const rand=seeded(93)
  return fields(group,height,(a,b)=>a+rand()*(b-a),[
    {x:x-9,z:z+1,rx:5.4,rz:10.2,kind:'wheat'},
    {x:x-6,z:z+11,rx:6.1,rz:1.6,kind:'poppy'}
  ],trail)
}

export function prospects(land,chart,obstacles){
  const mounts=[],motions=[],viewer=new T.Vector3(),tex=radialTexture()
  const lamps=land.userData.contacts.lamps
  function windows(w,h,p){lamps.push(makeLamp(p.x,p.y,p.z,'window'))}
  for(const {x,z,y,build,zone,name} of chart.landmarks){
    const group=new T.Group()
    group.name=name
    land.add(group)
    mounts.push({group,x,z})
    const place=(type,dx,dz,scale=1,angle=0,lift=0)=>prop(group,type,x+dx,y+lift,z+dz,angle,scale)
    if(build==='windmill'){
      const grain=paddock(group,chart,x,z,obstacles)
      motions.push((t,p)=>grain(t,p))
      const wheel=windmill(group,chart.height,obstacles,x,z,windows,-.46)
      motions.push(t=>wheel.rotation.z=t*.47+.09*Math.sin(t))
      for(let j=0;j<3;j++){
        const dx=8,dz=-3.5+2.55*j
        place('hay_bale',dx,dz,1,.43*j)
        obstacles.push({x:x+dx,z:z+dz,r:1.05,top:y+1.25,hay:true})
      }
    }else if(build==='lighthouse'){
      const mount=new T.Group(),light=createBeacon(mount,tex)
      group.add(mount)
      mount.position.set(x-26,y-18,z+19)
      motions.push((t,p,day)=>light.update(t,day<.55,0,viewer.copy(p).sub(mount.position)))
      obstacles.push({x,z,r:3.25,top:y+18})
    }else{
      if(build==='observatory_telescope'){
        place('vault_bay',0,0,1.35)
        place('obelisk',0,-5,5)
        place(build,6,3,1.6,-.6)
      }else if(build==='torii_gate'){
        for(let j=-2;j<=2;j++)place(build,0,j*4,1.55)
      }else if(build==='tea_pavilion'){
        place(build,0,0,1.65)
        if(zone===1){
          place(build,0,0,1.19,0,7)
          place(build,0,0,.8,0,12)
        }else for(const side of [-1,1])place('prism_cluster',side*9,-3,2.4)
      }else{
        place(build,0,0,build==='storm_arch'?3:1.2)
        if(build==='storm_arch')for(const s of [-1,1])place('obelisk',s*8,4,2.1)
      }
      if(build!=='torii_gate'&&build!=='storm_arch')obstacles.push({x,z,r:2.6,top:y+7})
    }
    for(const side of [-1,1]){
      place('stone_lantern',side*5,8)
      lamps.push(makeLamp(x+side*5,y+1.18,z+8))
    }
  }
  // Keep the vacant plots green. Occupy a small rear portion of each
  // with a cottage and leave the front garden open to exploration.
  for(const [i,{x,z}] of HOME_PLOTS.entries()){
    const house=new T.Group()
    land.add(house)
    cottage(house,chart.height,obstacles,x,z-3,.17-i*.18,[0xc76448,0x668769,0x4788a2][i],0xffedcf,windows)
    mounts.push({group:house,x,z})
  }
  const crags=new RockBatch()
  for(const [x,z] of [[-2040,-475],[1689,-395],[1338,503],[215,877],[1795,408],[-1120,480]]){
    for(let i=-9;i<=9;i++){
      if(Math.abs(i)<3)continue
      const u=x+Math.sin(i)*6,v=z+i*8
      crags.stone(u,chart.height(u,v)-1,v,6+Math.cos(i)*2,5+3*Math.cos(i*.6),1.4,true)
    }
  }
  crags.mesh(land,'Coastal limestone',false)
  return (t,p,day)=>{
    for(const {group,x,z} of mounts)group.visible=(x-p.x)**2+(z-p.z)**2<(horizon.value+25)**2
    for(const run of motions)run(t,p,day)
  }
}
