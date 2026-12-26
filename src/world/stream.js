import {understory} from './understory.js'
import {distance,horizon} from '../distance.js'
import * as T from 'three'
import {surface} from '../surfaces.js'

const tile=128
// The outer edge of each coarse cell keeps every metre sample on the
// tile perimeter. Neighbours can change resolution independently.
function patch(step){
  const vertices=[],indices=[],seen=new Map()
  function vert(x,z){
    const k=x+z*(tile+1)
    if(!seen.has(k)){seen.set(k,vertices.length/3);vertices.push(x,0,z)}
    return seen.get(k)
  }
  for(let z=0;z<tile;z+=step)for(let x=0;x<tile;x+=step){
    const a=vert(x,z),b=vert(x,z+step),c=vert(x+step,z+step),d=vert(x+step,z)
    if(step===1||x&&z&&x+step<tile&&z+step<tile)indices.push(a,b,d,b,c,d)
    else{
      const mid=vert(x+step/2,z+step/2)
      function side(u,v,dx,dz,n){
        for(let i=0;i<n;i++)indices.push(mid,vert(u+i*dx/n,v+i*dz/n),vert(u+(i+1)*dx/n,v+(i+1)*dz/n))
      }
      side(x,z,0,step,x===0?step:1)
      side(x,z+step,step,0,z+step===tile?step:1)
      side(x+step,z+step,0,-step,x+step===tile?step:1)
      side(x+step,z,-step,0,z===0?step:1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  return g
}
function texture(data,n,type){
  const map=new T.DataTexture(data,n,n,T.RedFormat,type)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
// Ground cover uses the rendered b-d diagonal, not bilinear chart heights.
// Read the same half-float samples as the terrain vertex shader.
export function rootSampler(packed,n){
  const half=(n-1)/2
  const at=i=>T.DataUtils.fromHalfFloat(packed[i])
  return (x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,k=(j+half)*n+i+half
    const b=at(k+n),d=at(k+1)
    return u+v<=1 ? at(k)*(1-u-v)+u*d+v*b : at(k+n+1)*(u+v-1)+(1-u)*b+(1-v)*d
  }
}

export function streamTerrain(land,chart){
  const half=chart.half,n=2*half+1
  const packed=new Uint16Array(n*n).fill(T.DataUtils.toHalfFloat(-24))
  const roads=new Uint8Array(n*n).fill(255)
  const tiles=[]
  // Skip unoccupied deep ocean. The full bed is also the map and water source.
  for(let z=-half;z<half;z+=tile)for(let x=-half;x<half;x+=tile){
    let high=-24
    for(let j=z;j<=z+tile;j+=16)for(let i=x;i<=x+tile;i+=16)high=Math.max(high,chart.height(i,j))
    if(high<=-23.999)continue
    tiles.push({x,z,box:new T.Box3(new T.Vector3(x-38,-63,z-38),new T.Vector3(x+tile+38,273,z+tile+38))})
    for(let j=z;j<=z+tile;j++)for(let i=x;i<=x+tile;i++){
      const k=(j+half)*n+i+half,h=chart.height(i,j)
      packed[k]=T.DataUtils.toHalfFloat(h)
      if(h>0)roads[k]=Math.min(255,Math.round(chart.trail(i,j)**2*24))
    }
  }
  land.userData.contacts.rootHeight=rootSampler(packed,n)
  const bed=texture(packed,n,T.HalfFloatType),routes=texture(roads,n,T.UnsignedByteType)
  let cover
  const mat=surface({},'relief')
  mat.userData.bed=bed
  mat.userData.routes=routes
  mat.addEventListener('dispose',()=>routes.dispose())
  const levels=[1,4,8].map(step=>{
    const mesh=new T.InstancedMesh(patch(step),mat,tiles.length)
    mesh.name='Terrain '+step+' m'
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    mesh.userData.noMirror=step===8
    land.add(mesh)
    return mesh
  })
  const bottom=new T.Mesh(new T.PlaneGeometry(15500,15500).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x284e5c}))
  bottom.position.y=-24.09
  bottom.name='Continental shelf'
  land.add(bottom)
  const matrix=new T.Matrix4()
  const frustum=new T.Frustum(),last=new T.Quaternion()
  let lastRange=0,lastDetail=0,lastFlora=0,lastX=Infinity,lastZ=Infinity,lastFov=0,lastAspect=0
  const eye=new T.Vector3(Infinity,0,0)
  const cameraView={frustum,eye},groves=[]
  function registerGroves(){
    land.traverse(o=>{
      if(o.name.startsWith('Distant grove ')&&o.userData.updateView)groves.push(o.userData.updateView)
    })
    lastX=Infinity
  }
  function update(p,camera){
    cover?.(p)
    if(camera){
      if(lastRange===horizon.value&&lastDetail===distance.detail&&lastFlora===distance.flora&&Math.abs(lastX-p.x)+Math.abs(lastZ-p.z)<9&&eye.distanceToSquared(camera.position)<36&&
         last.angleTo(camera.quaternion)<.035&&lastFov===camera.fov&&lastAspect===camera.aspect)return
      lastRange=horizon.value;lastDetail=distance.detail;lastFlora=distance.flora
      last.copy(camera.quaternion)
      eye.copy(camera.position)
      lastFov=camera.fov;lastAspect=camera.aspect
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const updateView of groves)updateView(cameraView)
    }
    lastX=p.x;lastZ=p.z
    for(const m of levels)m.count=0
    for(const {x,z,box} of tiles){
      if(camera&&!frustum.intersectsBox(box))continue
      const d=Math.max(Math.abs(x+tile/2-p.x),Math.abs(z+tile/2-p.z))
      // Keep every live ground-cover root on the same 1 m triangles used by height().
      if(camera&&d>horizon.value+110)continue
      const m=levels[d<distance.flora+tile/2+9?0:d<380*distance.detail?1:2]
      m.setMatrixAt(m.count++,matrix.makeTranslation(x,0,z))
    }
    for(const m of levels)m.instanceMatrix.needsUpdate=true
  }
  update({x:0,z:0})
  function plant(trees,sky){
    const side=half,shade=new Uint8Array(side*side)
    // Soft ellipses follow occupied foundations only. A spare parcel
    // must never clear an entire garden.
    const garden=new Uint8Array(side*side).fill(255)
    function mask(x,z,rx,rz){
      const u=(x+half)/2-.5,v=(z+half)/2-.5
      for(let j=Math.floor(v-rz*.5-1);j<=v+rz*.5+1;j++)
        for(let i=Math.floor(u-rx*.5-1);i<=u+rx*.5+1;i++){
          const k=j*side+i,r=2*Math.hypot((i-u)/rx,(j-v)/rz)
          garden[k]=Math.min(garden[k],255*T.MathUtils.smoothstep(r,.68,1.14))
        }
    }
    for(const c of chart.parts)for(const a of c.townPads||[])
      mask(a.x+c.originX,a.z+c.originZ,a.w*.54,a.d*.54)
    for(const a of chart.landmarks){
      mask(a.x,a.z,a.build==='tea_pavilion'?9:4,4)
      if(a.build==='windmill')mask(a.x+11,a.z-1,10.8,16)
    }
    const plots=texture(garden,side,T.UnsignedByteType)
    mat.addEventListener('dispose',()=>plots.dispose())
    cover=understory(land,sky,bed,routes,plots)
    for(const t of trees){
      if(t.felled)continue
      const u=(t.x+half)*.5,v=(t.z+half)*.5,r=t.h*.31
      for(let z=Math.floor(v-r);z<=v+r;z++)for(let x=Math.floor(u-r);x<=u+r;x++){
        const k=z*side+x
        shade[k]=Math.max(shade[k],215*(1-((x-u)**2+(z-v)**2)/(r*r)))
      }
    }
    mat.userData.canopy=texture(shade,side,T.UnsignedByteType)
    mat.userData.sky=sky.uniforms
    mat.addEventListener('dispose',()=>mat.userData.canopy.dispose())
  }
  return {update,bed,plant,registerGroves}
}
