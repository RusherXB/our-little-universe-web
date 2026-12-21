import {horizon} from '../distance.js'
import * as T from 'three'
import { crossing,salvage,biome } from './continent.js'
import { prop,woodland,seeded,groundCover,thicken } from './gardens.js'
import {modelKit} from '../beacon.js'
import { plank,finishTimber,rail } from '../joinery.js'
import { makeLamp } from './lighting.js'
import { noise } from '../mineral.js'

export function frontier(land,sky,chart,obstacles,state){
  const {height,trail,pads,docks}=chart
  const group=new T.Group()
  group.userData.contacts=land.userData.contacts
  land.add(group)
  const fixtures=[],cargo=[]
  function add(name,x,y,z,yaw=0){
    const mesh=prop(group,name,x,y,z,yaw)
    if(name!=='treasure_chest')fixtures.push(mesh)
    return mesh
  }
  function cache(x,z,raft,chest){
    const id='salvage:'+x+','+z
    cargo.push({x,z,id,raft,chest})
    chart.pins.push({x,z,icon:'✦',color:'#ffdf81'})
    chest.visible=!state.salvaged.includes(id)
  }
  for(const p of chart.frontier){
    const {name,x,y,z,yaw}=p
    const obj=add(name,x,y,z,yaw)
    if(name==='treasure_chest')cache(x,z,false,obj)
    if(name==='stone_lantern'||name==='campfire_hearth')
      group.userData.contacts.lamps.push(makeLamp(x,y+(name==='stone_lantern'?1.18:.65),z,name==='stone_lantern'?'lantern':'campfire'))
    obstacles.push({x,z,r:name==='explorer_tent'?1.65:name==='ruin'?1.6:.58,top:y+2})
  }
  for(const b of [crossing,...docks]){
    const {ax:x,az:z,y,dx=1,dz=0}=b
    add('cedar_crossing',x+12*dx,y,z+12*dz,-Math.atan2(dz,dx))
    for(const sign of [-1,1]){
      const a={x:x+2*dz*sign,y,z:z-2*dx*sign}
      rail(obstacles,a,{x:a.x+24*dx,y,z:a.z+24*dz},1.12,.14)
      if(b===crossing)obstacles.at(-1).rail.overWater=true
    }
  }
  const canopy=modelKit()
  for(const s of [-1,1]){
    for(let j=-2;j<=2;j++){
      const x=256+4*j,z=-300+s*2.03
      plank(canopy,0x9c5032,.21,3.65,.21,x,crossing.y+1.77,z)
      plank(canopy,0xe0a05b,.32,.26,.32,x,crossing.y+3.37,z)
      plank(canopy,0x874539,.17,3.25,.19,x,crossing.y+4.06,z-1.04*s,-s*1.1)
    }
    plank(canopy,0x663730,17.6,.22,.25,256,crossing.y+3.57,-300+s*2.03)
    for(let row=0;row<9;row++){
      const d=.15+.32*row
      plank(canopy,row%2?0x336c78:0x417985,18.3,.14,.43,256,crossing.y+4.72-d*.53,-300+s*d,s*.49)
    }
  }
  plank(canopy,0xb45e36,18.7,.3,.42,256,crossing.y+4.79,-300)
  finishTimber(canopy,group).name='Covered river span'
  const floats=salvage.map(([x,z],i)=>{
    const g=new T.Group()
    g.position.set(x,.23,z)
    group.add(g)
    prop(g,'salvage_float',0,0,0)
    prop(g,'harbor_barrel',-1.2,0,.42,.1)
    prop(g,'harbor_barrel',-1.1,0,-.53,.3,.75)
    prop(g,'water_lantern',1.1,.04,-.58,i,.69)
    cache(x,z,true,prop(g,'treasure_chest',.57,0,.57,-.4))
    obstacles.push({x,z,r:2.08,top:1.45})
    return g
  })
  const rand=seeded(940),heroes=[],grass=[],flowers=[]
  // Frame the west approach to the river, keeping a sightline along
  // the centre of the deck. Secondary rows break up the canopy.
  for(const side of [-1,1])for(let j=0;j<10;j++){
    const x=178+6.5*j+1.2*Math.sin(4*j+side),z=-300+side*(7.4+1.3*Math.cos(j))
    heroes.push([x,z,10.5+2.9*Math.sin(7*j+side),j%3?'maple':'birch'])
    heroes.push([x+3,z+side*(8+2*Math.cos(j)),12.8+2*Math.cos(j*2),j%3?'broadleaf':'maple'])
  }
  for(let i=0;i<186000;i++){
    const x=rand()*4540-2260,z=rand()*3680-2250
    if(chart.closest(x,z).distance(x,z)<28)continue
    const y=height(x,z)
    if(y<1.6||trail(x,z)<2.6||pads.some(p=>Math.abs(x-p.x)<8&&Math.abs(z-p.z)<8))continue
    if(docks.some(d=>Math.hypot(x-d.ax,z-d.az)<17))continue
    const moisture=1-Math.min(1,y/18)
    const curvature=height(x+4,z)+height(x-4,z)+height(x,z+4)+height(x,z-4)-4*y
    const soil=noise(x*.011,z*.011)+.24*noise(x*.036,z*.036)+.13*moisture+.07*curvature
    if(i%3===0&&soil>.14&&y<45){
      const id=biome(x,z)
      heroes.push([x,z,5+rand()*7,id===3?'palm':id===4?'pine':id===2?'maple':id===1?(rand()<.58?'sakura':'birch'):'broadleaf'])
    }
    if(i%3===0){
      for(let j=0;j<5;j++){
        const u=x+rand(),v=z+rand()
        if(trail(u,v)<1.9)continue
        const a=[u,height(u,v),v,.8+rand()*.68]
        if(j===0&&rand()<.21)flowers.push(a)
        else grass.push(a)
      }
    }
  }
  // Loose wildflower drifts and denser grass occupy the inner verges.
  for(const line of chart.roads){
    for(let j=1;j<line.length;j++){
      const p=line[j],q=line[j-1]
      if(chart.closest(p.x,p.z).distance(p.x,p.z)<6)continue
      for(const side of [-1,1]){
        const bloom=noise(p.x*.061,p.z*.061+side)>.21
        for(let i=0;i<14;i++){
          const d=side*(1.55+rand()**1.4*8)/2,t=rand()
          const x=p.x+(q.x-p.x)*t+(p.z-q.z)*d,z=p.z+(q.z-p.z)*t-(p.x-q.x)*d
          const y=height(x,z)
          if(y<.6||trail(x,z)<1.55)continue
          const item=[x,y,z,.65+rand()*.69]
          if(bloom&&i%4===0)flowers.push([...item,new T.Color(i%3?0xffc343:0xff6d5e)])
          else grass.push(item)
        }
      }
    }
  }
  thicken(group,grass,flowers,height,trail,pads,true)
  const stems=groundCover(group,sky,grass,false,{})
  const petals=groundCover(group,sky,flowers,true,{})
  const grove=woodland(group,sky,obstacles,state,{height,trail,radius:0,pads:[...pads,...chart.landmarks],heroes,prefix:'frontier'})
  return {...grove,cargo,update(t,dt,p){
    stems(p);petals(p)
    grove.update(t,dt,p)
    for(const m of fixtures)m.visible=m.position.distanceToSquared(p)<(m.name==='cedar_crossing'?horizon.value:290)**2
    for(let i=0;i<floats.length;i++){
      const m=floats[i]
      m.visible=m.position.distanceToSquared(p)<430**2
      if(!m.visible)continue
      m.position.y=.24+.061*Math.sin(t*1.8+i)
      m.rotation.set(.028*Math.sin(t+i),i*.61,.039*Math.cos(t*1.47+i))
      group.userData.contacts.wet.add(m.position.x,0,m.position.z,.6)
    }
  }}
}
