import * as T from 'three'
import {distance,horizon} from '../distance.js'

// Hipped roof and eaves, normalized along the ridge. One inexpensive
// silhouette per building beyond the detailed town boundary.
export function roof(){
  const g=new T.BufferGeometry()
  const vertices=[],colors=[]
  for(const [y,w,d,c] of [[-.14,.86,.86,.48],[.58,.86,.86,.7],[.56,1,1,.48],[.72,.79,.73,.92],[1,.5,.04,1]]){
    for(const [x,z] of [[-1,1],[1,1],[1,-1],[-1,-1]]){
      vertices.push(w*x,y,d*z)
      colors.push(c,c,c)
    }
  }
  const idx=[]
  for(let k=0;k<16;k++){
    const j=k%4===3?k-3:k+1
    idx.push(k,j,k+4,k+4,j,j+4)
  }
  idx.push(16,17,18,16,18,19)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}
function palm(){
  const g=new T.BufferGeometry(),v=[],c=[]
  function point(x,y,z,bark=false){
    v.push(x,y,z)
    if(bark)c.push(.28,.138,.062)
    else c.push(.25,.51,.09)
  }
  for(let j=0;j<8;j++){
    const a=j*2.4,dx=Math.cos(a),dz=Math.sin(a),h=.99-.05*(j%3)
    point(0,.88,0);point(dx*.19-dz*.078,h,dz*.19+dx*.078);point(dx*.19+dz*.078,h,dz*.19-dx*.078)
    point(dx*.38,.73, dz*.38);point(dx*.19-dz*.078,h,dz*.19+dx*.078);point(dx*.19+dz*.078,h,dz*.19-dx*.078)
    if(j<3){
      point(dx*.03,0,dz*.03,true);point(-dx*.03,0,-dz*.03,true);point(0,.94,0,true)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.computeVertexNormals()
  return g
}
export function distantTowns(land,chart,trees){
  const roofs=[],spans=[],palms=trees.filter(t=>t.species==='palm')
  for(const part of chart.parts){
    for(const p of part.townPads||[]){
      if(!/house|mill|barn|bakery|pavilion|cottage|stall|vault|arch|gate/.test(p.build))continue
      const {x,z}=part.point(p)
      roofs.push({part,x,z,y:chart.height(x,z),width:p.w*.56,height:p.w*.86,depth:p.d*.55,yaw:p.angle||0})
    }
    for(const b of part.bridges||[]){
      const dx=b.bx-b.ax,dz=b.bz-b.az
      const x=part.originX+b.ax,z=part.originZ+b.az
      const ya=chart.height(x,z),yb=chart.height(x+dx,z+dz)
      spans.push({part,x:x+dx/2,z:z+dz/2,y:(ya+yb)*.5,width:Math.hypot(dx,dz),height:1.2,depth:b.width,yaw:-Math.atan2(dz,dx),roll:Math.atan2(yb-ya,Math.hypot(dx,dz))})
    }
  }
  const pose=new T.Object3D(),color=new T.Color()
  function batch(list,geometry,name){
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({vertexColors:!!geometry.attributes.color,side:T.DoubleSide}),list.length)
    mesh.name=name;mesh.userData.noMirror=true;mesh.frustumCulled=false
    land.add(mesh)
    return p=>{
      let count=0
      for(const a of list){
        const d=(a.x-p.x)**2+(a.z-p.z)**2
        if(d>(horizon.value+20)**2)continue
        if(a.part){
          if(a.part.distance(p.x,p.z)<Math.max(210,275*distance.detail))continue
          pose.scale.set(a.width,a.height,a.depth)
          color.setHex(a.roll!==undefined?0xa68865:[0xc37953,0xab6e40,0xb64531,0x448f92,0xd1e6ee,0x89769e][a.part.id])
        }else{
          if(a.source.felled||d<=(175*distance.detail)**2)continue
          pose.scale.setScalar(a.h)
          color.setHex(0xfffdef)
        }
        pose.position.set(a.x,a.y,a.z)
        pose.rotation.set(0,a.yaw,a.roll||0,'YXZ')
        pose.updateMatrix()
        mesh.setMatrixAt(count,pose.matrix);mesh.setColorAt(count++,color)
      }
      mesh.count=count;mesh.visible=count>0
      if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
    }
  }
  const house=batch(roofs,roof(),'Distant rooftops')
  const deck=batch(spans,new T.BoxGeometry(),'Distant viaducts')
  const canopy=batch(palms,palm(),'Distant fronds')
  let x=Infinity,z=Infinity,r=0,bias=0
  return p=>{
    if(x===p.x&&z===p.z&&r===horizon.value&&bias===distance.detail)return
    x=p.x;z=p.z;r=horizon.value;bias=distance.detail
    house(p);deck(p);canopy(p)
  }
}
