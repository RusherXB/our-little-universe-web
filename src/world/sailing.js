import {nearby} from './proximity.js'
import {MathUtils} from 'three'

const {sin,cos,hypot,abs,PI}=Math
function clear(obstacles,x,z,r,boat=false){
  for(const o of nearby(obstacles,x,z)){
    const b=o.bridgeSpec||o.rail
    if(b){
      if(boat&&b.overWater)continue
      const u=(x-b.ax)*b.ux+(z-b.az)*b.uz
      if(u>=-r&&u<=b.span+r&&abs((x-b.ax)*b.uz-(z-b.az)*b.ux)<r+(b.outerHalfW??b.radius))return false
    }else if((x-o.x)**2+(z-o.z)**2<(r+o.r)**2)return false
  }
  return true
}
export function navigable(sea,state,obstacles,x,z){
  if(Math.max(abs(x),abs(z))+2>sea.half||!clear(obstacles,x,z,1.85,true))return false
  for(let i=0;i<=12;i++){
    const a=i*PI/6,u=i?x+1.85*cos(a):x,v=i?z+1.85*sin(a):z
    if(sea.blocked(state,u,v)||sea.height(u,v)>-.31)return false
  }
  return true
}
export function landing(sea,state,obstacles,p){
  for(let d=2;d<=6;d+=.5)for(let i=0;i<24;i++){
    const x=p.x+d*cos(i*PI/12),z=p.z+d*sin(i*PI/12)
    if(sea.blocked(state,x,z))continue
    const y=sea.surface(x,z,999)
    if(y<.08||y>2.6||!clear(obstacles,x,z,.4))continue
    if([[-.4,0],[.4,0],[0,-.4],[0,.4]].every(([u,v])=>abs(sea.surface(x+u,z+v,999)-y)<.45))return {x,z,y}
  }
}
export function berth(sea,state,obstacles,p,range=6){
  for(let d=2;d<=range;d+=.5)for(let i=0;i<24;i++){
    const heading=i*PI/12,x=p.x+d*sin(heading),z=p.z-d*cos(heading)
    if(sea.height(x,z)<-.31&&navigable(sea,state,obstacles,x,z)&&landing(sea,state,obstacles,{x,z}))return {x,z,heading,speed:0}
  }
}
export function steer(b,dt,drive,turn,boost,allowed,openSea=false){
  b.heading+=turn*dt*1.65
  b.speed=MathUtils.damp(b.speed,drive<0?-4:drive*(boost?(openSea?24:19):12.5),drive?2.4:1.6,dt)
  const x=b.x+sin(b.heading)*b.speed*dt,z=b.z-cos(b.heading)*b.speed*dt
  if(!allowed(x,z)){b.speed=0;return false}
  b.x=x;b.z=z
  return true
}
export function canBoard(p,b){
  return !!b&&abs(p.y)<3&&hypot(p.x-b.x,p.z-b.z)<=6.1
}
