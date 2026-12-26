import {sunlitSpring} from './springs.js'
import {roads,highway} from './routes.js'
import {ISLANDS,ZONES} from '../rpg/config.js'
import {ISLAND_HALF,origins} from './layout.js'
import {townPads} from './towns.js'
import {getBridgeSurfaceHeight} from '../landmarks.js'
import {MathUtils} from 'three'
import {gradePad} from '../island.js'

const {sin,cos,sqrt,min,max,abs}=Math
const {lerp,smootherstep:ease}=MathUtils
// x, z, elevation and depth of the back country for each village (~1.68x linear scale).
const chains=[
  null,
  [[-174,16,3,80],[-58,-6,1.8,56],[58,12,3.1,88],[174,-16,3,76]],
  [[-122,-13,6,80],[0,16,5,72],[122,-11,8,86]],
  [[-118,25,1.7,59],[0,-22,1.4,54],[118,24,1.9,59]],
  [[-122,2,6,90],[0,-17,3,78],[122,11,8,88]],
  [[-122,9,9,76],[0,-12,14,72],[122,4,18,84]]
]
export function adventureChart(id){
  const zones=ZONES.filter(z=>z.island===id)
  const centers=chains[id].map(([x,z,y,r],i)=>({x,z,y,r,zone:zones[i].id}))
  const half=ISLAND_HALF[id]
  const falls=[],pools=[],thermals=[]
  const pond=[0,-1,1,-1,1,-1][id]
  if(id===1){
    const {x,z}=centers[2]
    falls.push(sunlitSpring)
    pools.push({x,z:z-14})
  }
  if(pond===1)pools.push({x:0,z:centers[1].z-14})
  // Outlying reef, fjord and summit spurs (~1.7x spread, kept strictly inside envZ = 170).
  const spurs=[null,
    [[-202,60,26,41,3],[-142,76,27,32,2],[-78,-58,24,38,2],[34,76,30,45,5],[196,-76,28,53,6]],
    [[-148,-70,33,39,15],[-46,68,33,33,9],[0,88,35,48,13],[130,-80,23,45,12],[156,-60,29,39,11]],
    [[-154,-10,23,31,1],[-82,-64,25,26,1],[-28,-90,32,26,2],[26,-90,25,22,1],[82,-56,21,28,2],[140,-12,31,26,1]],
    [[-98,84,35,46,9],[26,-86,38,48,13],[-14,-98,27,42,12],[140,82,40,35,11]],
    [[-136,76,36,47,14],[-14,-76,33,47,23],[116,-64,36,53,28],[158,50,36,47,20]]
  ][id]
  const shoreEnd=id===3?104:99
  function natural(x,z){
    if(abs(x)>half+36||abs(z)>195)return -24
    let y=-24
    for(let i=0;i<centers.length;i++){
      const c=centers[i],dx=x-c.x,dz=z-c.z
      if(abs(dx)>shoreEnd+6||abs(dz)>185)continue
      const a=sin(.075*z+.6*i)+.66*cos(.135*x+.056*z)+.32*sin(.26*x-.21*z)
      const px=dx+2.7*a,pz=dz+4.1*sin(.075*x+i)+1.5*cos(.23*z)
      const d=sqrt(px*px+pz*pz*(56/c.r)**2+.01)
      if(d>shoreEnd)continue
      const ridge=ease(-dz,19,56)*(3+1.75*cos(dx*.19)+sin(.18*z))
      const hills=c.y+.4*a+.32*cos(.12*x-.095*z)+ridge*(id===4||id===5?2.25:.6)
      const shelfT=MathUtils.clamp((d-(id===3?32:37))/(shoreEnd-(id===3?32:37)),0,1)
      const shelf=-24*Math.pow(shelfT,1.22)
      let h=lerp(hills,shelf,ease(d,id===3?30:35,58))
      if(id===3){
        // A crescent of shallow coral shoals around an inner tidal pool.
        const basin=Math.hypot(dx+.9*sin(z*.2),(dz+14)*.84)
        h=lerp(h,-2.1,1-ease(basin,5,14))
      }
      y=(y+h+Math.sqrt((y-h)**2+.0001))*.5
    }
    for(const [cx,cz,rx,rz,h] of spurs){
      if(abs(x-cx)>rx*1.9||abs(z-cz)>rz*1.9)continue
      const d=Math.hypot((x-cx)/rx,(z-cz)/rz)+.063*sin(z*.26+x*.1)+.039*cos(x*.23-z*.17)
      const bankT=MathUtils.clamp((d-.78)/1.0,0,1)
      const bank=h*(1-ease(d,.02,1.02))-24*Math.pow(bankT,1.28)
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
    const portal={x:c.x+12,z:c.z-10,zone:c.zone}
    portals.push(portal)
    pins.push({...portal,icon:'✧',color:['','#b0f5a5','#ffba6b','#78f4ff','#d3f1ff','#f1a5ff'][id]})
    pad(portal,7,6,c.y)
    pad(c,6,5,c.y)
    paths.push([c,portal])
    if(i===0){
      const home={x:c.x-22,z:c.z+16,zone:'haven'}
      ferries.push(home)
      paths.push([home,c]);pad(home,8,6,c.y)
    }
    if(i===centers.length-1&&id<5){
      const next=ZONES.find(v=>v.island===id+1).id
      const ferry={x:c.x+22,z:c.z+16,zone:next}
      ferries.push(ferry)
      paths.push([ferry,c]);pad(ferry,8,6,c.y)
      clouds.push({...ferry,z:ferry.z-4,id:next})
      stones.push({x:ferry.x-3.6,z:ferry.z+2,zone:next})
    }
    if(!i)continue
    const prev=centers[i-1],ux=c.x-prev.x,uz=c.z-prev.z
    const span=Math.hypot(ux,uz),u=ux/span,v=uz/span
    const reach=id===3?49:id===1?46:48
    const a={x:prev.x+reach*u,z:prev.z+reach*v}
    const b={x:c.x-reach*u,z:c.z-reach*v}
    const x=(prev.x+c.x)/2,z=(prev.z+c.z)/2
    paths.push([prev,a],[a,b],[b,c])
    edges.push(x)
    clouds.push({x,z:0,id:c.zone,length:half*2})
    bridges.push({id:'pass-'+id+'-'+i,ax:a.x,az:a.z,bx:b.x,bz:b.z,width:4.1,archRise:id===3?.46:1.27,timber:id===2||id===3||id===1&&i===3})
    pad(a,7,8,prev.y);pad(b,7,8,c.y)
    stones.push({x:a.x-3*u-2.4*v,z:a.z-3*v+2.4*u,zone:c.zone})
    if(id===3)thermals.push({x,z:z-14,r:5.5,base:0,top:38})
  }
  for(const s of stones){
    pins.push({...s,zone:null,icon:'◆'})
    pad(s,2.4,2.4)
  }
  for(const f of ferries)pins.push({...f,zone:null,icon:'⚓'})
  const trail=roads(paths.map(([a,b])=>{
    const bridge=bridges.some(q=>q.ax===a.x&&q.az===a.z)
    const bend=bridge?0:Math.min(.112,3/Math.hypot(b.x-a.x,b.z-a.z))
    return [[a.x,a.z],[(a.x+b.x)/2+(b.z-a.z)*bend,(a.z+b.z)/2-(b.x-a.x)*bend],[b.x,b.z]]
  }))
  // Move small furniture to a free shoulder before grouping grade pads.
  const [ox,oz]=origins[id]
  const distance=(x,z)=>min(trail(x,z),highway(x+ox,z+oz))
  for(const p of towns){
    if(!/lantern|barrel|well|lounger|bench|hay_bale/.test(p.build))continue
    const clearance=2.05+min(p.w,p.d)*.38
    if(distance(p.x,p.z)>=clearance)continue
    search: for(let r=.5;r<11;r+=.5)for(let k=0;k<20;k++){
      const x=p.x+r*cos(k*.31416),z=p.z+r*sin(k*.31416)
      if(abs(z)>39||distance(x,z)<clearance||natural(x,z)<.52)continue
      if(pads.some(q=>q!==p&&abs(q.x-x)<(p.w+q.w)/2+.15&&abs(q.z-z)<(p.d+q.d)/2+.15))continue
      p.x=x;p.z=z
      break search
    }
  }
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
    const level=core.y??centers.reduce((a,b)=>abs(a.x-core.x)<abs(b.x-core.x)?a:b).y
    for(const p of plot)p.y=level
  }
  function height(x,z){
    if(abs(x)>half+36||abs(z)>195)return -24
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
