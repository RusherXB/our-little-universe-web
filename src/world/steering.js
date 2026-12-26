const {atan2,sin,cos,hypot,min,max}=Math
export const jobs=['Baker','Smith','Farmer','Florist','Fisher','Herbalist','Elder','Explorer']
export function penAt(x,z){return {x:x+11,z:z-1,rx:4.82,rz:8.2}}
export function inPen(p,x,z){
  return !p||((x-p.x)/p.rx)**2+((z-p.z)/p.rz)**2<=1
}
export function free(obstacles,x,z,pad){
  for(const o of obstacles){
    if(o.rail){
      const {ax,az,ux,uz,span,radius}=o.rail
      const along=max(0,min(span,(x-ax)*ux+(z-az)*uz))
      if((x-ax-ux*along)**2+(z-az-uz*along)**2<(pad+radius)**2)return false
    }
    if(o.r>0&&(x-o.x)**2+(z-o.z)**2<(o.r+pad)**2)return false
  }
  return true
}
export function steerActor(a,t,dt,target,obstacles,body,desired,arrival){
  const {pen,x,z}=a
  const dir=sin(a.yaw),forward=cos(a.yaw)
  const left=free(obstacles,x+.82*dir-.34*forward,z+.82*forward+.34*dir,body)
  const right=free(obstacles,x+.82*dir+.34*forward,z+.82*forward-.34*dir,body)
  const clear=free(obstacles,x+.72*dir,z+.72*forward,body)
  if(pen&&!inPen(pen,x+1.35*dir,z+1.35*forward)){
    target=atan2(pen.x-x,pen.z-z)
    desired*=.61
  }
  if((!clear||!left||!right)&&desired){
    if(!(a.avoidUntil>t)){
      a.side=right&&!left?1:left&&!right?-1:sin(a.x0+a.z0)>0?1:-1
      a.avoidUntil=t+1.7
    }
    target=a.yaw+a.side*(clear?.82:1.63)
  }
  const error=atan2(sin(target-a.yaw),cos(target-a.yaw))
  a.yaw+=max(-dt*2.56,min(dt*2.56,error*(1-Math.exp(-5*dt))))
  const goal=desired*max(0,cos(error))*min(1,arrival/1.1)
  a.move+=(goal-a.move)*(1-Math.exp(-dt*6.7))
  const vx=sin(a.yaw),vz=cos(a.yaw)
  const nx=x+vx*dt*a.move,nz=z+vz*dt*a.move
  if(!free(obstacles,nx,nz,body)||!inPen(pen,nx,nz))a.move=0
  if(t>=(a.dwell??0)&&(a.walking?a.move<.1:a.move>.25)){
    a.walking=!a.walking
    a.dwell=t+.92
  }
  if(a.walking){
    a.x+=dt*a.move*vx
    a.z+=dt*a.move*vz
  }
  return a.walking?a.move:0
}

// Rotate local up to the terrain normal, then yaw in the tangent plane.
export function alignSlope(model,yaw,dx,dz){
  model.rotation.set(-atan2(dz,hypot(1,dx)),yaw,Math.atan(dx),'ZXY')
}
