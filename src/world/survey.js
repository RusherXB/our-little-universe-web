import {biome} from './continent.js'
// Traverse a metre grid with four-neighbour connectivity, independently
// of bridges, boats and discovery state. Count only positive elevations.
export function survey(sea){
  const w=sea.half*2,n=w*w,mask=new Uint8Array(n),stack=new Int32Array(n)
  const bounds=[Infinity,Infinity,-Infinity,-Infinity],area=[0,0,0,0,0,0]
  let dry=0,low=0,peak=0,slope=0
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const x=i-sea.half,z=j-sea.half,y=sea.height(x,z)
    if(y<=0)continue
    dry++
    if(y>=1&&y<=12)low++
    peak=Math.max(peak,y)
    const dx=Math.max(Math.abs(sea.height(x+1,z)-y),Math.abs(sea.height(x-1,z)-y))
    const dz=Math.max(Math.abs(sea.height(x,z+1)-y),Math.abs(sea.height(x,z-1)-y))
    slope=Math.max(slope,Math.hypot(dx,dz))
    mask[j*w+i]=1
    bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z)
    bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z)
    area[biome(x,z)]++
  }
  let head=0,end=0
  const add=k=>{if(mask[k]===1){stack[end++]=k;mask[k]=2}}
  add(sea.half*(w+1))
  while(head<end){const k=stack[head++];add(k-1);add(k+1);add(k-w);add(k+w)}
  const detached=[]
  for(let i=0;i<n;i++)if(mask[i]===1){
    const start=end
    add(i)
    while(head<end){const k=stack[head++];add(k-1);add(k+1);add(k-w);add(k+w)}
    detached.push([i%w-sea.half,Math.floor(i/w)-sea.half,end-start])
  }
  return {dry,area,low:100*low/dry,bounds,peak,slope:Math.atan(slope)*180/Math.PI,cutFill:sea.cutFill,detached}
}
