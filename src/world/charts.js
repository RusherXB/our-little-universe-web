import {ISLANDS,ZONES} from '../rpg/config.js'
import {townPads} from './towns.js'
import {getBridgeSurfaceHeight} from '../landmarks.js'
import {MathUtils} from 'three'
import {gradePad} from '../island.js'

const {sin,cos,sqrt,min,max,abs}=Math
const {lerp,smootherstep:ease}=MathUtils
// x, z, elevation and depth of the back country for each village.
const chains=[
  null,
  [[-108,12,3,45],[-36,-4,1.8,31],[36,9,3.1,51],[108,-12,3,42]],
  [[-74,-9,6,46],[0,12,5,40],[74,-8,8,50]],
  [[-72,19,1.7,34],[0,-18,1.4,31],[72,18,1.9,34]],
  [[-74,1,6,55],[0,-13,3,47],[74,8,8,54]],
  [[-74,7,9,43],[0,-9,14,41],[74,3,18,48]]
]
const segment=(x,z,a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z
  const u=MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
  return Math.hypot(x-a.x-u*dx,z-a.z-u*dz)
}
export function adventureChart(id){
  const zones=ZONES.filter(z=>z.island===id)
  const centers=chains[id].map(([x,z,y,r],i)=>({x,z,y,r,zone:zones[i].id}))
  const half=id===1?164:133
  const falls=[],pools=[],thermals=[]
  const pond=[0,-1,1,-1,1,-1][id]
  if(id===1){
    const {x,z}=centers[2]
    falls.push({x,z:z-27,top:12,width:5.8,endX:x,endZ:z-17,bottom:0})
    pools.push({x,z:z-14})
  }
  if(pond===1)pools.push({x:0,z:centers[1].z-14})
  // Outlying reef, fjord and summit spurs. The necks join below a
  // smooth maximum, away from the graded route and its bridge channels.
  const spurs=[null,
    [[-128,37,15,25,3],[-89,48,16,19,2],[-50,-36,14,23,2],[22,47,18,27,5],[123,-48,17,34,6]],
    [[-91,-44,20,24,15],[-29,42,20,20,9],[0,56,21,31,13],[80,-51,13,29,12],[96,-37,17,24,11]],
    [[-96,-6,14,19,1],[-51,-39,15,16,1],[-18,-57,20,16,2],[16,-57,15,13,1],[52,-34,12,17,2],[87,-8,19,16,1]],
    [[-61,53,20,29,9],[16,-55,23,31,13],[-8,-65,15,27,12],[86,53,24,21,11]],
    [[-83,47,22,29,14],[-8,-47,20,29,23],[71,-40,21,34,28],[97,30,21,29,20]]
  ][id]
  const shoreEnd=id===3?62:56
  function natural(x,z){
    if(abs(x)>half+60||abs(z)>135)return -24
    let y=-24
    for(let i=0;i<centers.length;i++){
      const c=centers[i],dx=x-c.x,dz=z-c.z
      if(abs(dx)>shoreEnd+5||abs(dz)>115)continue
      const a=sin(.12*z+.6*i)+.66*cos(.22*x+.09*z)+.32*sin(.43*x-.34*z)
      const px=dx+1.72*a,pz=dz+2.61*sin(.12*x+i)+.94*cos(.37*z)
      const d=sqrt(px*px+pz*pz*(33/c.r)**2+.01)
      if(d>shoreEnd)continue
      const ridge=ease(-dz,12,35)*(3+1.75*cos(dx*.31)+sin(.29*z))
      const hills=c.y+.38*a+.3*cos(.19*x-.15*z)+ridge*(id===4||id===5?2.25:.6)
      const shelf=-2.8-21.2*ease(d,38,shoreEnd)
      let h=lerp(hills,shelf,ease(d,id===3?20:23,35))
      if(id===3){
        // A crescent of shallow coral shoals around an inner tidal pool.
        const basin=Math.hypot(dx+.7*sin(z*.3),(dz+14)*.84)
        h=lerp(h,-2.1,1-ease(basin,4,11))
      }
      y=(y+h+Math.sqrt((y-h)**2+.0001))*.5
    }
    for(const [cx,cz,rx,rz,h] of spurs){
      if(abs(x-cx)>rx*1.9||abs(z-cz)>rz*1.9)continue
      const d=Math.hypot((x-cx)/rx,(z-cz)/rz)+.063*sin(z*.42+x*.16)+.039*cos(x*.37-z*.28)
      const bank=h*(1-ease(d,.02,1.03))-2.7*ease(d,.77,1.24)-21.3*ease(d,1.21,1.78)
      const k=max(0,2-abs(y-bank))
      y=max(y,bank)+.125*k*k
    }
    for(const lake of pools){
      const d=Math.hypot(x-lake.x,(z-lake.z)*1.07)+.42*sin(x*.63)+.26*cos(z*.71)
      if(id===1){
        const wall=ease(lake.z-z,5,13)*(1-ease(lake.z-z,15,24))*(1-ease(abs(x-lake.x),3,12))
        y=lerp(y,12,wall)
      }
      y=lerp(y,-1.35+.024*d*d,1-ease(d,4,11.9))
    }
    return y
  }
  const pads=townPads(id,centers)
  const towns=pads.slice()
  const pins=[],stones=[],ferries=[],bridges=[],portals=[],edges=[],clouds=[],paths=[]
  const pad=(p,w,d,y)=>pads.push({...p,w,d,y})
  for(const [i,c] of centers.entries()){
    const portal={x:c.x+10,z:c.z-11,zone:c.zone}
    portals.push(portal)
    pins.push({...portal,icon:'✧',color:['','#b0f5a5','#ffba6b','#78f4ff','#d3f1ff','#f1a5ff'][id]})
    pad(portal,7,6,c.y)
    pad(c,6,5,c.y)
    paths.push([c,portal])
    if(i===0){
      const home={x:c.x-15,z:c.z+11,zone:'haven'}
      ferries.push(home)
      paths.push([home,c]);pad(home,8,6,c.y)
    }
    if(i===centers.length-1&&id<5){
      const next=ZONES.find(v=>v.island===id+1).id
      const ferry={x:c.x+15,z:c.z+11,zone:next}
      ferries.push(ferry)
      paths.push([ferry,c]);pad(ferry,8,6,c.y)
      clouds.push({...ferry,z:ferry.z-4,id:next})
      stones.push({x:ferry.x-3.6,z:ferry.z+2,zone:next})
    }
    if(!i)continue
    const prev=centers[i-1],ux=c.x-prev.x,uz=c.z-prev.z
    const span=Math.hypot(ux,uz),u=ux/span,v=uz/span
    const reach=id===3?23:25
    const a={x:prev.x+reach*u,z:prev.z+reach*v}
    const b={x:c.x-reach*u,z:c.z-reach*v}
    const x=(prev.x+c.x)/2,z=(prev.z+c.z)/2
    paths.push([prev,a],[a,b],[b,c])
    edges.push(x)
    clouds.push({x,z:0,id:c.zone,length:half*2})
    bridges.push({id:'pass-'+id+'-'+i,ax:a.x,az:a.z,bx:b.x,bz:b.z,width:4.1,archRise:id===3?.46:1.27,timber:id===2||id===3||id===1&&i===3})
    pad(a,7,8,prev.y);pad(b,7,8,c.y)
    stones.push({x:a.x-3*u-2.4*v,z:a.z-3*v+2.4*u,zone:c.zone})
    if(id===3)thermals.push({x,z:z-10,r:5,base:0,top:35})
  }
  for(const s of stones){
    pins.push({...s,zone:null,icon:'◆'})
    pad(s,2.4,2.4)
  }
  for(const f of ferries)pins.push({...f,zone:null,icon:'⚓'})
  // Join adjacent parcels before grading, so a waystone shares the bridge
  // approach or ferry landing it stands on. Authored elevations take priority.
  const plots=[]
  for(const p of pads){
    const touching=q=>abs(p.x-q.x)<(p.w+q.w)*.5+1 && abs(p.z-q.z)<(p.d+q.d)*.5+1
    const parcel=[p]
    for(let j=plots.length-1;j>=0;j--){
      if(plots[j].some(touching))parcel.push(...plots.splice(j,1)[0])
    }
    plots.push(parcel)
  }
  for(const plot of plots){
    const core=plot.find(p=>p.y!==undefined)??plot.reduce((a,b)=>a.w*a.d>b.w*b.d?a:b)
    const level=core.y??max(.92,natural(core.x,core.z))
    for(const p of plot)p.y=level
  }
  function height(x,z){
    if(abs(x)>half+60||abs(z)>135)return -24
    let y=natural(x,z)
    let restore=false
    for(const p of pads){
      if(abs(x-p.x)>p.w*.5+4.8||abs(z-p.z)>p.d*.5+4.8)continue
      const gap=max(abs(x-p.x)-p.w*.5,abs(z-p.z)-p.d*.5)
      if(gap<=0)return p.y
      if(gap<1)restore=true
      y=gradePad(y,x,z,p.x,p.z,0,1,p.w*.5,p.d*.5,p.y,p.build?1.6:4.8)
    }
    // A final narrow blend at the pad rims keeps the broad grading slopes
    // from changing a neighbour's footprint, including in crowded markets.
    if(restore)for(const p of pads){
      if(abs(x-p.x)>p.w*.5+1||abs(z-p.z)>p.d*.5+1)continue
      y=gradePad(y,x,z,p.x,p.z,0,1,p.w*.5,p.d*.5,p.y,1)
    }
    return y
  }
  function trail(x,z){
    let d=99
    for(const [a,b] of paths)d=min(d,segment(x,z,a,b))
    return d
  }
  function surface(x,z,feet=0){
    let h=height(x,z)
    for(const bridge of bridges)h=max(h,getBridgeSurfaceHeight(bridge,height,x,z,feet))
    return h
  }
  return {id,name:ISLANDS[id].name,zones,centers,half,height,surface,trail,pads,townPads:towns,
    pins,stones,portals,edges,bridges,ferries,clouds,thermals,falls,spawn:centers[0],
    sites:{BROOKS:pools,WETLANDS:pools,HARBORS:ferries,CHIMES:stones,CRYSTAL:portals,CASCADES:falls,
      CAMPFIRE_SITES:towns.filter(p=>p.build==='campfire_hearth')}}
}
