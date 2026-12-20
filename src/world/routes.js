import { CatmullRomCurve3,Vector3 } from 'three'

// Short spline spans indexed in metres, shared by grading, vegetation and paint.
export function roads(lines) {
  const grid=new Map(), polylines=[]
  const key=(x,z)=>x*8192+z
  for(const line of lines){
    const curve=new CatmullRomCurve3(line.map(([x,z])=>new Vector3(x,0,z)))
    const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/2))
    polylines.push(points)
    for(let j=1;j<points.length;j++){
      const {x,z}=points[j-1],dx=points[j].x-x,dz=points[j].z-z
      const seg={x,z,dx,dz,inv:1/Math.max(.00001,dx*dx+dz*dz)}
      for(let a=Math.floor((x-21)/16);a<=Math.floor((x+21)/16);a++)
        for(let b=Math.floor((z-21)/16);b<=Math.floor((z+21)/16);b++){
          const k=key(a,b)
          if(!grid.has(k))grid.set(k,[])
          grid.get(k).push(seg)
        }
    }
  }
  function distance(x,z,out){
    const items=grid.get(key(Math.floor(x/16),Math.floor(z/16)))
    if(!items)return 99
    let best=9801
    for(const s of items){
      const u=x-s.x,v=z-s.z
      const t=Math.min(1,Math.max(0,(u*s.dx+v*s.dz)*s.inv))
      const d=(u-t*s.dx)**2+(v-t*s.dz)**2
      if(d>=best)continue
      best=d
      if(out){out.x=s.x+t*s.dx;out.z=s.z+t*s.dz}
    }
    return Math.sqrt(best)
  }
  distance.lines=polylines
  return distance
}

export const havenRoad=roads([
  [[-8,-85],[-6,-63],[0,-47],[3,-27],[1,-12],[.7,2],[8,5],[18,10],[26,11],[37,22],[39,33]],
  [[1,2],[-11,10],[-26,14],[-32,28],[-21,40],[-7,43],[14,41],[36,35]],
  [[0,-47],[-16,-44],[-33,-39],[-40,-39]],
  [[18,9],[23,-4],[35,-16],[39,-35],[23,-51],[0,-47]]
])
export const highway=roads([
  [[-8,-85],[-26,-124],[8,-174],[82,-217],[167,-273],[214,-300],[242,-300],[270,-300],[303,-300],[354,-338],[398,-368],[398,-418]],
  [[-26,-124],[-110,-191],[-222,-220],[-325,-328],[-419,-360],[-533,-337],[-626,-382],[-626,-436]],
  [[14,41],[23,70],[14,105],[31,155],[18,194],[0,224],[0,259]],
  [[8,-174],[-64,-305],[-95,-476],[-202,-613],[-213,-733],[-293,-834],[-450,-912],[-507,-986],[-507,-1048]],
  [[398,-418],[404,-454],[317,-546],[229,-632],[88,-691],[-110,-675],[-202,-613]],
  [[-626,-436],[-626,-469],[-594,-560],[-511,-684],[-404,-778],[-293,-834]],
  [[303,-300],[366,-214],[345,-102],[350,-30],[387,78],[564,193],[588,326],[608,429],[606,494],[627,508],[647,495]],
  [[642,-416],[674,-523],[823,-631],[903,-764],[1045,-842],[1088,-901]],
  [[642,-416],[699,-306],[658,-184],[696,-69],[583,39],[564,193]],
  [[-974,-404],[-997,-327],[-1106,-288],[-1232,-368],[-1301,-470]]
])
