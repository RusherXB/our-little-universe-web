import {highway,havenRoad} from './routes.js'
import {sculpt} from './relief.js'

export const crossing={ax:244,az:-300,bx:268,bz:-300,y:2.7,width:4.36}
export const salvage=[[15,486],[-152,531],[1164,-230],[1512,-536],[-523,437],[1128,880]]
export function biome(x,z){
  if(z< -752)return x>630?5:4
  if(x< -316)return 1
  return x<294?0:z<143?2:3
}
// The terrain is immutable for a given release. Title resets reuse the CPU
// raster and create fresh scene objects, light lists and harvest state.
let terrain
export function continent(parts){
  terrain??=sculpt(parts)
  const {height,pads,docks,cutFill,landmarks}=terrain
  function town(x,z){
    for(const c of parts)
      if(Math.abs(x-c.originX)<c.half+24&&Math.abs(z-c.originZ)<c.zHalf+12)return c
  }
  function trail(x,z){
    const c=town(x,z)
    const t=c?(c.id?c.trail:havenRoad)(x-c.originX,z-c.originZ):99
    return Math.min(t,highway(x,z))
  }
  const sites=[]
  for(const [i,{x,z,y}] of pads.entries()){
    const list=i%2?
      [['explorer_tent',-3,-2,.63],['campfire_hearth',0,1,0],['split_log_bench',2,2,-.8],['harbor_barrel',-5,1,0],['stone_lantern',4,-2,0]]:
      [['ruin',-2,-2,.43],['stone_lantern',3,-1,0],['treasure_chest',0,2,0],['split_log_bench',-3,3,.18]]
    for(const [name,a,b,yaw] of list)sites.push({name,x:x+a,z:z+b,y,yaw})
  }
  return {height,trail,landmarks,frontier:sites,pads,docks,cutFill,town,roads:highway.lines}
}
