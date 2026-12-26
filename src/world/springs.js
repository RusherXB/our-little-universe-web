// Authored in each district's coordinates. The channel runs south.
export const havenSpring={x:-69,z:-27,top:5.8,width:6,endX:-69,endZ:-5,bottom:0}
export const sunlitSpring={x:58,z:-33,top:8.2,width:7.8,endX:58,endZ:-8,bottom:0}

export function watersheds(stamp,parts,seeds){
  const {abs,hypot,min,max,sin,cos}=Math
  const fade=(t,a,b)=>{const u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
  for(const [i,s] of [havenSpring,sunlitSpring].entries()){
    const c=parts.find(p=>p.id===i)
    if(!c)continue
    const x=s.x+c.originX,z=s.z+c.originZ,L=s.endZ-s.z
    stamp(x,z,36,59,(h,u,v,k)=>{
      if(seeds.has(k))return h
      const edge=abs(u+.75*sin(v*.31))
      const shoulder=(1-fade(edge,8,32+2*sin(v*.28)))*(1-fade(-v,14,36))*(1-fade(v,L-6,L+8))
      const shelf=s.top+.99+.23*sin(u*.69)+.16*cos(v*.51)-max(0,v)*s.top/L
      const bowl=hypot(u,(v+6)*.81)
      const feed=min(fade(bowl,4.2,7.3),max(fade(edge,s.width*.36,s.width*.68),fade(abs(v),2,6)))
      const channel=s.top-.88-max(0,v)*s.top/L
      const bank=v<1?feed:fade(edge,s.width*.4,s.width*.93)
      const bluff=channel+(shelf-channel)*bank
      const y=h+shoulder*(bluff-h)
      const plunge=hypot(u,v-L)
      return y+(-2.1-y)*(1-fade(plunge,3.6,10))
    })
    // A meandering outlet joins the brook in Haven and the eastern bridge in Sunlit.
    if(!i)stamp(x+15,z+L,22,13,(y,u,v,k)=>{
      if(seeds.has(k))return y
      const d=hypot(max(0,abs(u)-14),v-.8+2.6*sin(.14*(u+x+31)))
      return min(y,-1.26+(y+1.26)*fade(d,1.8,8.6))
    })
    if(i)stamp(x+28,z+L,37,16,(y,u,v,k)=>{
      if(seeds.has(k))return y
      const midway=-4*sin((u+28)*Math.PI/58)
      const d=hypot(max(0,abs(u-1)-29),v-midway)
      return min(y,-1.35+(y+1.35)*fade(d,1.6,9.8))
    })
  }
}
