import * as T from 'three'
import { modelKit, createBeacon, radialTexture, glow } from '../beacon.js'
import { cottage, windmill } from '../landmarks.js'
import { rail } from '../joinery.js'
import { prop } from './gardens.js'
import { spawnPropInstances } from '../propsLoader.js'
import { makeLamp } from './lighting.js'

const {sin,cos,abs,PI,max,min}=Math

// Each group is relative to a waystone approach. Use the same dimensions
// for ground grading, flower exclusions and the final model transforms.
const plans = {
  1:[
    [
      ['windmill',-2,-16,8,8,.12],['cottage',-11,-9,8,8,.43],
      ['orchard_barn',-1,12,9,9,PI],['hay_bale',5,8,2,2,-.29],
      ['hay_bale',6.5,8.3,1.5,2,.08],['wishing_well',-11,4,3.2,3.2,.1],
      ['hay_bale',-22,-12,2,2,.4],['split_log_bench',20,-24,3,2,-.6],
      ['stone_lantern',24,-22,1.5,1.5],['bistro_set',-26,2,3,2,.3]
    ],[
      ['lighthouse',-12,-15,9,10],['tea_pavilion',0,-14,10,10,0,.78],
      ['market_stall',-12,-5,4.4,3,.13],['market_stall_teal',-7,-5,4.5,3,-.13],
      ['coastal_bakery',-8,11,9,9,PI-.26],['bistro_set',-1,6,3,2,.6],
      ['boat_house',5,11,9,9,PI+.35],['harbor_barrel',5,-4,1,1],
      ['harbor_barrel',-24,-10,1.4,1.4],['split_log_bench',22,-18,3,2,2.2],
      ['stone_lantern',25,-16,1.5,1.5],['explorer_tent',-24,16,5,5,.7]
    ],[
      ['ruin',-12,-11,7,5,.38],['wishing_well',-8,6,3,3,.62],
      ['stone_lantern',-6,-4,1.5,1.5],['stone_lantern',6,-4,1.5,1.5],
      ['tea_pavilion',3,11,10,10,0,.85],
      ['split_log_bench',-20,-4,3,2,.45],['stone_lantern',-18,-12,1.5,1.5],
      ['stone_lantern',18,-12,1.5,1.5],['bistro_set',20,16,3,2,-.4]
    ],[
      ['torii_gate',0,-13,8,3,0,1.32],['tea_pavilion',-12,-12,11,11,0,.88],
      ['cottage',-7,11,8,8,PI-.58],['split_log_bench',2,6,3,2],
      ['stone_lantern',-5.5,-5,1.5,1.5],['stone_lantern',3.5,-7,1.5,1.5],
      ['stone_lantern',-18,-22,1.5,1.5],['stone_lantern',18,-22,1.5,1.5],
      ['split_log_bench',-22,-4,3,2,1.1],['wishing_well',16,-24,3.2,3.2,.2]
    ]
  ],
  2:[
    [
      ['cottage',-4,-15,8,8,.24],['explorer_tent',-10,-8,4.6,4.6,.52],
      ['campfire_hearth',-6,-7,2.9,2.9],['split_log_bench',-7.1,-3.7,2.4,1,.15],
      ['explorer_tent',4,8,5,5,-2.2],['woodlog',-9,-4,1.2,1,.47],
      ['explorer_tent',24,-18,5,5,-2.4],['campfire_hearth',20,-16,2.9,2.9],
      ['split_log_bench',20,-12.5,2.4,1,.1],['woodlog',23.5,-13.5,1.2,1,.6]
    ],[
      ['split_log_bench',-6,-5,3,2,-.52],['stone_lantern',8,-4,2,2],
      ['explorer_tent',-13,-13,5,5,.93],['cottage',1,11,8,8,PI],
      ['campfire_hearth',-6,7,3,3],
      ['stone_lantern',22,-22,1.5,1.5],['stone_lantern',-22,-6,1.5,1.5],
      ['split_log_bench',23,-19,3,2,-.5],['explorer_tent',-26,8,5,5,.7]
    ],[
      ['ruin',-1,-15,8,5,-.13,1.2],['orchard_barn',-11,-9,9,9,.43],
      ['market_stall',-4,6,5,3.5,PI],['wishing_well',4,9,3.5,3.5],
      ['explorer_tent',22,-16,5,5,-2.0],['campfire_hearth',18,-14,2.9,2.9],
      ['split_log_bench',19,-10.5,2.4,1,.2],['stone_lantern',-22,12,1.5,1.5]
    ]
  ],
  3:[
    [
      ['boat_house',-12,-14,9,9,.08],['beach_lounger',-7,-6,4,4,.38],
      ['beach_lounger',-14,-5,4,4,.3],['market_stall_teal',4,8,5,4,3],
      ['harbor_barrel',-10,3.8,1.4,1.4],['harbor_barrel',-9,3.7,1.2,1.2],
      ['beach_lounger',20,-16,4,4,-.5],['beach_lounger',24,-14,4,4,-.4],
      ['harbor_barrel',18,-20,1.4,1.4],['bistro_set',-22,8,3,3,.3]
    ],[
      ['ruin',-10,-16,8,5,.28,1.2],['ruin',-13,-9,7,6,1.26],
      ['bistro_set',-6,6,3,3,.2],['tea_pavilion',4,11,10,10,0,.83],
      ['bistro_set',22,-4,3,3,-.2],['stone_lantern',20,-14,1.5,1.5],
      ['beach_lounger',-22,-4,4,4,.4],['harbor_barrel',-24,2,1.4,1.4]
    ],[
      ['ruin',1,10,9,6,-.05,1.5],['ruin',-12,-11,7,7,.76],
      ['ruin',-9,9,7,7,-.92],['stone_lantern',-5,-6,2,2],
      ['stone_lantern',3,-7,2,2],['obelisk',1,-6,3,3],
      ['stone_lantern',20,-16,1.5,1.5],['stone_lantern',-22,-6,1.5,1.5],
      ['bistro_set',18,12,3,3,.5],['beach_lounger',-20,14,4,4,-.3]
    ]
  ],
  4:[
    [
      ['cottage',-2,-15,8,8,.07],['wishing_well',-11,-8,3.2,3.2],
      ['stone_lantern',-6,-6,2,2],['stone_lantern',3,-7,2,2],
      ['campfire_hearth',5,8,3,3],['split_log_bench',2.6,8,1.5,2.5,1.46],
      ['stone_lantern',-22,-18,1.5,1.5],['stone_lantern',20,-18,1.5,1.5],
      ['split_log_bench',-24,-2,3,2,1.4],['explorer_tent',22,12,5,5,-2.5]
    ],[
      ['stone_lantern',-5,-5,2,2],['stone_lantern',8,-4,2,2],
      ['tea_pavilion',-5,11,11,11,0,.87],['ruin',-14,-13,7,6,1.18],
      ['stone_lantern',-20,-18,1.5,1.5],['stone_lantern',20,-18,1.5,1.5],
      ['stone_lantern',20,12,1.5,1.5],['split_log_bench',23,12,3,2,-.4]
    ],[
      ['torii_gate',0,-13,8,3,0,1.28],['ruin',-12,-9,7,6,1.03],
      ['observatory_telescope',-7,6,2,2,.63],['campfire_hearth',2,9,3,3],
      ['stone_lantern',-6,-4,2,2],['stone_lantern',6,-4,2,2],
      ['observatory_telescope',22,-16,2,2,-.7],['campfire_hearth',20,-12,3,3],
      ['split_log_bench',23.5,-12,1.5,2.5,1.5],['stone_lantern',-22,-18,1.5,1.5]
    ]
  ],
  5:[
    [
      ['storm_arch',0,-14,11,4],['obelisk',-8,-7,3,3],
      ['obelisk',8,7,3,3,0,1.4],['stone_lantern',8,-4,1.5,1.5],
      ['obelisk',-22,-20,3,3,0,1.25],['obelisk',22,-20,3,3,0,1.25],
      ['stone_lantern',-20,12,1.5,1.5],['stone_lantern',20,12,1.5,1.5]
    ],[
      ['obelisk',0,-14,4,4,0,1.7],['obelisk',-8,-9,3,3],
      ['obelisk',-13,-5,2,2,0,.71],['ruin',7,11,7,6,-.58],
      ['storm_arch',-7,11,11,5,.1],
      ['obelisk',22,-20,3,3,0,1.35],['stone_lantern',-22,-16,1.5,1.5],
      ['stone_lantern',20,10,1.5,1.5],['split_log_bench',23,8,3,2,-.7]
    ],[
      ['storm_arch',0,-16,14,5,0,1.3],['obelisk',-8,-8,3,3,0,1.32],
      ['obelisk',6,-4,2,2],['ruin',-9,10,8,7,-.5,1.16],
      ['observatory_telescope',3,6,2,2,-.85],
      ['obelisk',-22,-20,3,3,0,1.4],['obelisk',22,-20,3,3,0,1.4],
      ['observatory_telescope',-20,14,2,2,.7],['stone_lantern',20,12,1.5,1.5]
    ]
  ]
}

export function townPads(id,centers){
  return plans[id].flatMap((sites,i)=>sites.map(([build,x,z,w,d,angle=0,size=1])=>({
    x:centers[i].x+x,z:centers[i].z+z,w,d,build,angle,size
  })))
}

export function towns(group,sky,obstacles,chart){
  const lamps=group.userData.contacts.lamps
  const tex=radialTexture(),panes=modelKit(),glass=new T.MeshBasicMaterial({vertexColors:true})
  const floors=[],moving=[],instances=new Map()
  const windows=(w,h,p,a,pitch=0)=>{
    panes.box(0xffeed5,w,h,.04,p.x,p.y,p.z,pitch,a)
    lamps.push(makeLamp(p.x,p.y,p.z,'window'))
  }
  function shine(x,y,z,color=0xffc56c,r=2.6,kind='lantern'){
    const sprite=glow(tex,color,r)
    sprite.position.set(x,y,z)
    group.add(sprite)
    lamps.push(makeLamp(x,y,z,kind))
    moving.push((t,day)=>{sprite.material.opacity=(.66-.53*day)*(.96+.04*sin(t*4+x))})
    return sprite
  }
  function batch(name,x,y,z,a,s){
    if(!instances.has(name))instances.set(name,[])
    instances.get(name).push(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(s,s,s)).setPosition(x,y,z))
  }
  for(const {build:name,x,z,angle:a,size:s} of chart.townPads){
    const y=chart.height(x,z)
    const at=(u,v,h=0)=>new T.Vector3(x+s*(u*cos(a)+v*sin(a)),y+s*h,z+s*(v*cos(a)-u*sin(a)))
    const solid=(u,v,r,h)=>{
      const p=at(u,v,h)
      obstacles.push({x:p.x,z:p.z,r:r*s,top:p.y})
    }
    if(name==='windmill'){
      const rotor=windmill(group,chart.height,obstacles,x,z,windows,a)
      moving.push(t=>{rotor.rotation.z=.46*t+.05*sin(t*.5)})
      continue
    }
    if(name==='cottage'){
      cottage(group,chart.height,obstacles,x,z,a,chart.id===2?0xa44533:0x246678,0xffebcf,windows)
      continue
    }
    if(name==='lighthouse'){
      const mount=new T.Group(),viewer=new T.Vector3()
      const light=createBeacon(mount,tex)
      mount.name="lighthouse"
      mount.position.set(x-26,y-18,z+19)
      group.add(mount)
      solid(0,0,3.25,17)
      floors.push((u,v,h)=>light.floor(u-x+26,v-z-19,18)+y-18)
      moving.push((t,day,focus)=>{
        light.update(t,day<.55,0,viewer.copy(focus).sub(mount.position))
        light.deck.gallery.visible=false
      })
      continue
    }
    if(name==='obelisk'){
      const tower=prop(group,name,x,y,z,a,s)
      const halo=shine(x,y+2.7*s,z,0x99e8ff,4.3*s,'arcane')
      moving.push(t=>{
        tower.position.y=y
        tower.rotation.y=a+t*.37
        halo.position.y=tower.position.y+2.64*s
      })
      solid(0,0,.74,4.95)
      continue
    }
    batch(name,x,y,z,a,s)
    if(name==='tea_pavilion'){
      solid(0,0,1.05,1.2)
      lamps.push(makeLamp(x,y+2.25*s,z,'pavilion'))
      const pillar=b=>at(cos(b)*4.35,sin(b)*4.35,.42)
      for(let i=0;i<8;i++){
        const b=PI/8+i*PI/4
        solid(cos(b)*4.35,sin(b)*4.35,.24,3.82)
        if(i%2===0)rail(obstacles,pillar(b),pillar(b+PI/4),.8*s,.085*s)
        const p=at(5.05*cos(b),5.05*sin(b),3.22)
        shine(p.x,p.y,p.z,0xffcf82,1.65,'pavilion_eave')
      }
      floors.push((u,v)=>{
        const dx=abs(u-x),dz=abs(v-z)
        const r=max(dx,dz,(dx+dz)/Math.SQRT2)/s
        return r<5.18?y+s*(r<4.5?.42:r<4.85?.28:.14):-Infinity
      })
    }else if(['torii_gate','ruin','storm_arch'].includes(name)){
      const storm=name==='storm_arch'
      for(const side of [-1,1])solid(side*(storm?3.5:1.9),0,storm?1.05:name==='ruin'?.89:.36,storm?9:5)
      if(storm)shine(x,y+7*s,z,0x7ad6ff,6*s,'arcane')
    }else if(['boat_house','orchard_barn','coastal_bakery'].includes(name)){
      for(const u of [-1.85,0,1.85])for(const v of [-1.38,0,1.38])solid(u,v,1.21,5.8)
      const p=at(-1.312,2.856,2.263)
      shine(p.x,p.y,p.z,0xffc56c,2.1,'door')
    }else if(name==='campfire_hearth'){
      solid(0,0,.87,1.52)
      const fire=shine(x,y+.62,z,0xff792a,2.2,'campfire')
      moving.push(t=>{fire.material.opacity=.84+.09*sin(14*t)})
    }else if(name==='stone_lantern'){
      solid(0,0,.35,1.7)
      shine(x,y+1.18,z,0xffbb68,1.55,'lantern')
    }else if(name.startsWith('market_stall')){
      for(const u of [-1,0,1])solid(u,0,.73,2.5)
      shine(x,y+1.92,z+.61,0xffbc62,1.85,'stall')
    }else{
      if(name==='bistro_set'){
        const p=at(0,-.085,1.02)
        lamps.push(makeLamp(p.x,p.y,p.z,'candle'))
      }
      const [r,h]={
        wishing_well:[1.05,2.8],harbor_barrel:[.32,.73],hay_bale:[.52,1],
        explorer_tent:[1.32,1.8],observatory_telescope:[.49,1.63],woodlog:[.32,.45],
        split_log_bench:[.57,.44],beach_lounger:[.74,1.35],bistro_set:[.86,.95]
      }[name]
      solid(0,0,r,h)
    }
  }
  for(const [name,matrices] of instances)spawnPropInstances(group,name,matrices)
  if(panes.vertexCount){
    const panel=panes.finish()
    panel.material.dispose()
    panel.material=glass
    panel.castShadow=false
    group.add(panel)
  }
  if(chart.id===1||chart.id===3){
    const center=chart.centers[1]
    const ground=group.userData.ground??chart.height
    const clearWater=(x,z)=>{
      for(let i=0;i<8;i++){
        const u=x+2.1*cos(i*PI/4),v=z+2.1*sin(i*PI/4)
        if(ground(u,v)>-.48)return false
      }
      return ground(x,z)<-.74
    }
    for(const x of [center.x-9,center.x+10]){
      let z=center.z-23
      while(z>center.z-65&&!clearWater(x,z))z--
      if(!clearWater(x,z))continue
      const boat=prop(group,'wooden_rowboat',x,0,z,x)
      moving.push(t=>{
        boat.position.y=.022+.061*sin(2.05*t+x)
        boat.rotation.z=.059*cos(1.67*t+x)
        group.userData.contacts.wet.add(x,0,z,.44)
      })
    }
  }
  chart.townSurface=(x,z,h)=>{
    let floor=-Infinity
    for(const get of floors)floor=max(floor,get(x,z,h))
    return floor
  }
  return (t,dt,day,focus)=>{
    glass.color.set(0xffca72).multiplyScalar(1.6-1.06*day)
    for(const animate of moving)animate(t,day,focus)
  }
}
