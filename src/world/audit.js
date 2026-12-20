import {livingById} from './livingCatalog.js'
import {HAVEN_PADS,HOME_PLOTS,training,gate,waystone} from './haven.js'
import {landing,navigable} from './sailing.js'

const havenFixtures=[
 ['coastal_bakery',22,-25,9,9],['orchard_barn',15,-36,9,9],
 ['cottage',6,-9,6,6],['ferry',gate.x,gate.z,6,1,1.25,false],['waystone',waystone.x,waystone.z],
 ['campfire_hearth',4,1,2,2],['tea_pavilion',49,35,6,6],['bistro_set',41,40,2,2],
 ['split_log_bench',44,42],['campfire_hearth',40.8,32.8],['explorer_tent',-46,-43,4,4],
 ['split_log_bench',-43,-39.5],['woodlog',-48,-39.2],['split_log_bench',6,1.36],
 ['wishing_well',-16,18,3,3],
 ...[[2.1,-.93],[5.9,-.93],[38.6,37],[53.4,41],[-42.2,-44.2],[-18,-48],[18,-56],[22,7]].map(a=>['stone_lantern',...a,.6,.6]),
 ...[-1,0,1].map(i=>['training_dummy',training.x+i*2.75,training.z-Math.abs(i)*1.5])
]
const buildings=/house|barn|windmill|bakery|cottage|pavilion|vault/
export function auditGrounding(chart,{trees=[],rocks=[],boats=[],obstacles=[],arches=[],living=[]}={}){
  const {height,trail}=chart
  const counts={},violations=[]
  let maxGap=0,treeSlope=0
  const count=k=>counts[k]=(counts[k]||0)+1
  const issue=(name,x,z,reason,value)=>violations.push({name,x,z,reason,value})
  function check(name,x,z,w=1,d=1,y=height(x,z),road=true){
    count(name)
    for(const [u,v] of [[0,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const h=height(x+u*w*.5,z+v*d*.5)
      if(!(h>.08)){issue(name,x,z,'submerged',h);break}
      const gap=Math.abs(h-y)
      maxGap=Math.max(maxGap,gap)
      if(!(gap<=.08)){issue(name,x,z,'gap',gap);break}
    }
    if(road&&trail(x,z)<1.6)issue(name,x,z,'road',trail(x,z))
  }
  for(const a of havenFixtures)check(...a)
  for(const p of HOME_PLOTS)check('plot',p.x,p.z,p.w,p.d,p.y)
  for(const c of chart.parts.slice(1)){
    for(const p of c.townPads)check(p.build,p.x+c.originX,p.z+c.originZ,p.w,p.d,c.height(p.x,p.z),!/gate|arch|ruin/.test(p.build))
    for(const [name,list,w,d] of [['portal',c.portals,6,4],['waystone',c.stones,1,1],['ferry',c.ferries,6,3]]){
      for(const p of list)check(name,p.x+c.originX,p.z+c.originZ,w,d,c.height(p.x,p.z),false)
    }
  }
  for(const p of chart.frontier){
    const w=p.name==='ruin'?6:p.name==='explorer_tent'?4:1.5
    check(p.name,p.x,p.z,w,w*.7,p.y)
  }
  for(const [name,list] of [['tree',trees],['rock',rocks]])for(const {x,y,z} of list){
    count(name)
    const h=height(x,z)
    if(name==='tree'){
      const slope=Math.atan(Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5)))*180/Math.PI
      treeSlope=Math.max(treeSlope,slope)
      if(slope>26)issue(name,x,z,'slope',slope)
    }
    if(name==='tree'&&h<.15)issue(name,x,z,'submerged',h)
    if(Math.abs(h-y-(name==='tree'?.085:0))>.01)issue(name,x,z,'base',h-y)
    if(trail(x,z)<5.75)issue(name,x,z,'road',trail(x,z))
    const c=chart.town(x,z)
    if(!c)continue
    for(const p of c.id?c.townPads:HAVEN_PADS){
      if(Math.abs(x-c.originX-p.x)<p.w/2&&Math.abs(z-c.originZ-p.z)<p.d/2)issue(name,x,z,'parcel',p.build)
    }
  }
  const pads=[...chart.parts.flatMap(c=>(c.pads||HAVEN_PADS).map(c.point)),...chart.pads,...HOME_PLOTS]
  for(let i=0;i<living.length;i++){
    const {id,x,y,z,yaw,scale,medium,space}=living[i]
    const a=livingById.get(id)
    count(id)
    const [w,d]=a.feet.map(n=>n*scale)
    const r=Math.hypot(w,d),c=Math.cos(yaw),s=Math.sin(yaw)
    const slope=Math.atan(Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5)))*180/Math.PI
    if(a.category==='trees')treeSlope=Math.max(treeSlope,slope)
    if(!(slope<=26))issue(id,x,z,'slope',slope)
    if(Math.abs(height(x,z)-y)>.001)issue(id,x,z,'base',y)
    if(trail(x,z)<5.75+r)issue(id,x,z,'road',trail(x,z))
    if(pads.some(p=>Math.abs(x-p.x)<p.w/2+r+.8&&Math.abs(z-p.z)<p.d/2+r+1.7))issue(id,x,z,'parcel')
    for(const b of chart.bridges){
      const u=b.bx-b.ax,v=b.bz-b.az
      const t=Math.max(0,Math.min(1,((x-b.ax)*u+(z-b.az)*v)/(u*u+v*v)))
      if(Math.hypot(x-b.ax-t*u,z-b.az-t*v)<5.75+r)issue(id,x,z,'deck')
    }
    for(const q of living.slice(0,i))
      if(Math.hypot(x-q.x,z-q.z)<space+q.space)issue(id,x,z,'overlap',q.id)
    if(medium==='swim'){
      if(y+a.size[1]*scale>-.1)issue(id,x,z,'depth',y)
      continue
    }
    for(const u of [-w,0,w])for(const v of [-d,0,d]){
      const h=height(x+u*c+v*s,z+v*c-u*s)
      if(medium==='sea'?h>=0:h<=.08)issue(id,x,z,'waterline',h)
      const gap=Math.abs(h-y)
      maxGap=Math.max(maxGap,gap)
      if(!(gap<=.08))issue(id,x,z,'gap',gap)
    }
  }
  for(const b of chart.bridges){
    const pier=b.dx!==undefined
    count(pier?'pier':'bridge')
    const {ax,az,bx,bz}=b
    if(obstacles.length){
      const support=!pier&&b.id?obstacles.some(o=>o.bridgeSpec&&Math.hypot(o.bridgeSpec.ax-ax,o.bridgeSpec.az-az)<.01):
        obstacles.filter(o=>o.rail&&Math.abs(Math.hypot(o.rail.ax-ax,o.rail.az-az)-2)<.01&&o.rail.span>=23.99).length===2
      if(!support)issue('deck',ax,az,'rail')
    }
    for(const [x,z] of pier?[[ax,az]]:[[ax,az],[bx,bz]]){
      const y=b.y??height(x,z)
      if(y<.08||Math.abs(height(x,z)-y)>.08)issue('deck',x,z,'abutment',height(x,z)-y)
    }
    if(Math.abs(height(ax,az)-height(bx,bz))>.35*Math.hypot(ax-bx,az-bz)&&!pier)issue('bridge',ax,az,'slope')
  }
  const state={unlockAllOverride:true}
  for(const b of boats){
    count('boat')
    const {x,z,heading}=b
    if(b.mesh&&Math.abs(b.mesh.position.y)>.09)issue('boat',x,z,'waterline',b.mesh.position.y)
    if(!landing(chart,state,obstacles,b))issue('boat',x,z,'landing')
    for(let d=0;d<=30;d++){
      if(!navigable(chart,state,obstacles,x+d*Math.sin(heading),z-d*Math.cos(heading))){
        issue('boat',x,z,'blocked',d);break
      }
    }
  }
  for(const m of arches){
    count('sea_arch')
    const [x,y,z]=m.elements.slice(12,15)
    if(y> -4||height(x,z)>0)issue('sea_arch',x,z,'waterline',y)
  }
  return {counts,buildings:Object.keys(counts).filter(k=>buildings.test(k)).reduce((n,k)=>n+counts[k],0),
    total:Object.values(counts).reduce((n,v)=>n+v,0),maxGap,treeSlope,violations}
}
