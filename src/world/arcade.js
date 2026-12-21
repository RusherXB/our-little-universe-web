import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Extend the two arch feet inside their existing footprint. Bake into
// the masonry instance batch so all arches share the same geometry.
export function archDetails(){
  const pieces=[]
  function add(g,hex,tile=2){
    const c=new T.Color(hex),count=g.attributes.position.count
    if(!g.index)g.setIndex(Array.from({length:count},(_,i)=>i))
    g.deleteAttribute('uv')
    const fill=(name,v)=>{
      const a=new Float32Array(count*v.length)
      for(let i=0;i<count;i++)a.set(v,i*v.length)
      g.setAttribute(name,new T.BufferAttribute(a,v.length))
    }
    fill('color',[c.r,c.g,c.b])
    fill('detail',[0,0,0,tile===1?.033:0])
    fill('finishBand',[.86,0,tile])
    pieces.push(g)
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=side*(1.68+j*.34)
      const profile=[[0,0],[.16,0],[.16,.14],[.11,.2],[.074,.43],[.12,.57],[.13,.63],[0,.63]]
      add(new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),8).translate(x,0,.63),0xd6b68a)
    }
    add(new T.CylinderGeometry(.13,.13,1.33,8).rotateZ(1.571).translate(2.2*side,.68,.63),0xf6d8ac)
    for(let i=0;i<5;i++){
      const start=4.8-i*.29
      for(let j=0;j<11+i*2;j++){
        const y=start-.116*j
        const x=side*(1.12+i*.26+.092*Math.sin(j*.7+i))
        const z=(y>3.5?.49:y>2.5?.69:.58)+.032*Math.sin(j*.5+i)
        add(new T.OctahedronGeometry(.118).scale(.89,1.54,.34).rotateZ((j%2?1:-1)*.76).translate(x,y,z),
          [0x33673e,0x95b831,0x60a248][(j+i)%3],1)
      }
    }
  }
  return mergeGeometries(pieces)
}
