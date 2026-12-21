import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {hubs} from './hubs.js'
import {livingSites} from './livingSites.js'

const tales=[
  ['Pip','The mill wheel never sleeps. I count its turns until the lanterns wake.'],
  ['Rue','Stand still for a moment. The deer will come closer.'],
  ['Mint','The pavilion serves its first pot at sunrise.'],
  ['Peach','My best apples grow under the wisteria.'],
  ['Sorrel','There’s a quiet bench beside the shrine.'],
  ['Shell','Look past the palms for the reef fish.'],
  ['Eira','Follow the steam to the warm spring.'],
  ['Echo','The drum remembers every storm that passed through here.']
]
export function keeperSites(chart){
  const sites=[]
  for(const [i,[u,v]] of hubs.entries()){
    for(let j=0;j<240;j++){
      const a=j*2.4+i,r=2.4+j*.029,x=u+r*Math.sin(a),z=v+r*Math.cos(a)
      const h=chart.height,y=h(x,z)
      if(y<.32||chart.trail(x,z)<3.6||Math.hypot(h(x+.5,z)-h(x-.5,z),h(x,z+.5)-h(x,z-.5))>.42)continue
      if(livingSites.some(s=>Math.hypot(s.x-x,s.z-z)<s.space+.53))continue
      const [name,line]=tales[i]
      sites.push({name,line,x,z,y})
      break
    }
  }
  return sites
}

// Small seed spirits with tulip bonnets. All eight share one draw call.
export function keepers(root,chart){
  const sites=keeperSites(chart),pieces=[]
  function oval(x,y,z,w,h,d,tint,roll=0){
    const g=new T.SphereGeometry(1,12,8).scale(w,h,d).rotateZ(roll).translate(x,y,z)
    const c=new T.Color(tint),attr=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b)
    g.setAttribute('color',attr);pieces.push(g)
  }
  oval(0,.43,0,.24,.32,.22,0x348b84)
  oval(0,.71,0,.31,.257,.27,0xffdeb3)
  oval(0,.89,0,.38,.114,.33,0xbe453a)
  oval(0,.976,0,.276,.184,.245,0xf06446)
  for(const s of [-1,1]){
    oval(.108*s,.095,.04,.096,.1,.14,0x643d36)
    oval(.236*s,.445,.024,.076,.15,.093,0xf0a340,.49*s)
    oval(.098*s,.71,.257,.031,.057,.021,0x281a2a)
    oval(.098*s,.732,.278,.013,.013,.009,0xffffff)
    oval(.179*s,.648,.217,.041,.019,.021,0xe28069)
    oval(.068*s,1.165,0,.052,.132,.052,0x7da643,-s*.94)
    oval(.124*s,.535,.19,.108,.044,.06,0xffbd43)
  }
  const geo=mergeGeometries(pieces)
  pieces.forEach(g=>g.dispose())
  const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.83}),sites.length)
  mesh.name='Seed keepers';mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  root.add(mesh)
  const o=new T.Object3D()
  function update(t,p){
    let n=0
    for(const [i,k] of sites.entries()){
      const dx=p.x-k.x,dz=p.z-k.z,d=dx*dx+dz*dz
      if(d>70*70)continue
      const u=t*(1.3+.048*i)+3*i
      o.position.set(k.x,k.y,k.z)
      o.rotation.set(0,d<18?Math.atan2(dx,dz):.61*Math.sin(u*.34),.041*Math.cos(u))
      o.scale.y=1+.022*Math.sin(u*2)
      o.updateMatrix();mesh.setMatrixAt(n++,o.matrix)
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true
  }
  return {sites,update}
}
