// Keep references to the original colliders (chopping changes their radii).
// Build once after placement. Pad the buckets for the longest camera boom,
// so movement, steering and interaction queries allocate nothing per frame.
const buckets=new WeakMap(),empty=[]
const cell=x=>Math.floor(x/64)
const key=(x,z)=>8192*x+z

export function indexWorld(items){
  const grid=new Map()
  for(const o of items){
    const b=o.bridgeSpec||o.rail
    const x=b?.ax??o.x,z=b?.az??o.z
    const pad=22+(b?b.span+(b.outerHalfW??b.radius??0):(o.r??0))
    for(let i=cell(x-pad);i<=cell(x+pad);i++){
      for(let j=cell(z-pad);j<=cell(z+pad);j++){
        const k=key(i,j)
        if(!grid.has(k))grid.set(k,[])
        grid.get(k).push(o)
      }
    }
  }
  buckets.set(items,{grid,count:items.length})
}

export function nearby(items,x,z){
  const index=buckets.get(items)
  if(!index||index.count!==items.length)return items
  return index.grid.get(key(cell(x),cell(z)))??empty
}
