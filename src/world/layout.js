import {isAccessible} from '../rpg/discovery.js'

export const HALF=520
export const origins=[[0,0],[-305,65],[-252,-245],[28,244],[111,-265],[320,0]]
export function place(c){
  const [x,z]=origins[c.id]
  c.originX=x
  c.originZ=z
  c.point=p=>({...p,x:p.x+x,z:p.z+z,island:c.id})
  c.distance=(u,v)=>Math.max(0,Math.abs(u-x)-(c.id?c.half:70),Math.abs(v-z)-(c.id?100:70))
  return c
}
export function layout(parts){
  const all=k=>parts.flatMap(c=>(c[k]||[]).map(c.point))
  const sites={}
  for(const c of parts)for(const [k,list] of Object.entries(c.sites))
    (sites[k]??=[]).push(...list.map(c.point))
  const bridges=parts.flatMap(c=>(c.bridges||[]).map(b=>({...b,
    ax:b.ax+c.originX,bx:b.bx+c.originX,az:b.az+c.originZ,bz:b.bz+c.originZ})))
  function closest(x,z){
    let best=parts[0],d=Infinity
    for(const c of parts){
      const r=c.distance(x,z)
      if(r<d){best=c;d=r}
    }
    return best
  }
  function height(x,z){
    const c=closest(x,z),d=c.distance(x,z)
    if(d>=36)return -24
    const f=Math.max(0,(d-14)/22)
    return -24+(24+c.height(x-c.originX,z-c.originZ))*(1-f*f*(3-2*f))
  }
  function surface(x,z,h){
    const c=closest(x,z)
    return c.distance(x,z)>14?height(x,z):c.walk(x-c.originX,z-c.originZ,h)
  }
  // Contiguous zone cells enclose the whole coast, including approaches by sea.
  const cells=parts.flatMap(c=>c.zones.map((zone,i)=>({
    zone,id:zone.id,left:c.originX+(c.edges[i-1]??-c.half-10),
    right:c.originX+(c.edges[i]??c.half+10),z:c.originZ,depth:c.id?108:78
  })))
  function cell(x,z){return cells.find(b=>x>=b.left&&x<b.right&&Math.abs(z-b.z)<=b.depth)}
  function blocked(state,x,z){
    const b=cell(x,z)
    return b&&!isAccessible(state,b.zone.island,b.id)?b.zone:null
  }
  return {id:'ocean',half:HALF,parts,closest,cell,blocked,height,surface,sites,bridges,cells,
    centers:all('centers'),stones:all('stones'),pins:all('pins'),portals:all('portals'),
    ferries:all('ferries'),thermals:all('thermals'),clouds:cells.filter(b=>b.zone.island),edges:[]}
}
