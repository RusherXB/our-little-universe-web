import {penAt,free} from './steering.js'
import {distance,horizon} from '../distance.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {livingById} from './livingCatalog.js'
import {livingSites} from './livingSites.js'
import {creatures,loadLiving} from './creatures.js'
import {makeLamp} from './lighting.js'
import {archDetails} from './arcade.js'
import {paint} from '../textures/painterlyAtlas.js'
import {microEffects} from './microEffects.js'

const {sin,cos,min,max}=Math
function material(sky){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.77})
  mat.onBeforeCompile=s=>{
    s.uniforms.breezeClock=sky.uniforms.seconds
    s.uniforms.region=sky.uniforms.biome
    s.vertexShader='attribute vec4 detail; attribute vec3 finishBand; varying vec3 surfaceBand,paintP,paintN; varying vec3 glowTint; uniform float region; uniform float breezeClock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      glowTint=detail.rgb;
      surfaceBand=finishBand;paintP=position;paintN=abs(normal);
      float offset=dot(instanceMatrix[3].xz,vec2(.324,.436));
      float beat=breezeClock*2.3+offset;
      float gust=.69+.23*sin(breezeClock*.73+offset*.35);
      gust*=region==5.?1.+.55*pow(sin(3.14159*fract(.158*breezeClock)),10.):region==3.?1.24:.91;
      float ripple=sin(beat+position.x*1.97+position.y*1.56);
      transformed.xz+=detail.w*gust*vec2(.55*sin(beat)+.18*ripple,.5*sin(beat*.82)+.6*ripple);
    `)
    s.fragmentShader='varying vec3 surfaceBand,paintP,paintN; varying vec3 glowTint;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=glowTint;
    `).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=surfaceBand.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=surfaceBand.y;')
    paint(s,`
      vec2 uvPaint=paintN.y>.61?paintP.xz:paintN.x>paintN.z?paintP.zy:paintP.xy;
      vec3 atlasCoord=vec3(uvPaint*(surfaceBand.z==6.?1.4:.67),surfaceBand.z);
      float paintAmount=surfaceBand.z==1.?.32:.92;`)
  }
  return mat
}

// Identical displacement at sewn edges. Ramp from the support, not the hem.
function bend(id,x,y,kind){
  if(id==='beach_cabana'&&kind==='Cozy_cloth')return .14*T.MathUtils.smoothstep(2-y,0,1.65)
  if(id==='reef_kite')return .091*T.MathUtils.smoothstep(y,0,2)
  if(id==='storm_banner_standard')return kind==='Cozy_cloth' ? .39*T.MathUtils.smoothstep(3.88-y,0,2.5):0
  if(id.startsWith('palm_'))return .22*T.MathUtils.smoothstep(y,.85,7)
  if(id==='aurora_chime_stand')return kind==='Cozy_cloth' ? .19*T.MathUtils.smoothstep(2.5-y,0,1.3):0
  if(/market_bunting|hanging_sky/.test(id))return .094*max(0,1-(x/2.1)**2)*min(1,y)
  if(/wisteria|flower_patch|fern_cluster|sapling|frozen_pond|spruce|berry_bush/.test(id))
    return .065*T.MathUtils.smoothstep(y,0,id.includes('spruce')?5:1.2)
  return 0
}

function parts(root,id){
  const result=[]
  for(const node of root.children){
    const segments=[]
    node.traverse(o=>{
      if(!o.isMesh)return
      const g=o.geometry.clone(),v=g.attributes.position
      const data=new T.BufferAttribute(new Float32Array(v.count*4),4)
      const e=o.material.emissive
      const finish=new T.BufferAttribute(new Float32Array(v.count*3),3)
      const kind=o.material.name
      const tile=/cloth|fabric/.test(kind)?6:/stone|rock/.test(kind)?2:/wood|rope/.test(kind)?3:/snow/.test(kind)?5:1
      for(let i=0;i<v.count;i++){
        finish.setXYZ(i,o.material.roughness,o.material.metalness,tile)
        data.setXYZW(i,e.r*.83,e.g*.83,e.b*.83,bend(id,v.getX(i),v.getY(i),o.material.name))
      }
      g.setAttribute('finishBand',finish)
      g.setAttribute('detail',data)
      segments.push(g)
    })
    if(id==='mossy_ruin_arch')segments.push(archDetails())
    const geometry=mergeGeometries(segments)
    for(const g of segments)g.dispose()
    result.push({geometry,node})
  }
  return result
}

function fixture(s,info,lamps,obstacles){
  const {x,y,z,scale:k,yaw,id}=s
  if(info.light){
    const cool=info.light==='arcane',fire=info.light==='campfire'
    const [px,py,pz]=info.pane
    const power=id==='ranger_watchtower'?11:fire?9:cool?4.6:4.1
    const radius=min(5.4,2.6+.57*py)*k
    const color=fire?0xff7325:cool?(id.includes('geode')?0xb079ff:0x60e5ff):py>2?0xffb964:0xff973a
    for(const u of id==='lantern_torii_gate'?[-1.15,1.15]:[px]){
      lamps.push(makeLamp(x+k*(u*cos(yaw)+pz*sin(yaw)),y+py*k,z+k*(pz*cos(yaw)-u*sin(yaw)),info.light,
        {color,intensity:power*k,distance:radius*1.84,atlasRadius:radius,atlasStrength:cool?.29:fire?.43:.25}))
    }
  }
  if(s.medium!=='ground'||info.worker==='wildlife'||info.size[1]<.65)return
  const open=/arch|gate|tent|shelter|cabana|bunting|hanging|hotspring|mittens/.test(id)
  const r=open ? .19:min(1.4,max(.2,min(...info.feet)*k*.85))
  for(const u of open?[-1,1]:[0]){
    const d=u*info.feet[0]*k*.9
    obstacles.push({x:x+d*cos(yaw),z:z-d*sin(yaw),r,top:y+k*info.size[1]})
  }
}

export function createLiving(land,scope,chart,obstacles,trees,lamps,sky){
  const entries=new Map(),batches=[],actors=[]
  const add=s=>{
    if(!entries.has(s.id))entries.set(s.id,[])
    entries.get(s.id).push(s)
  }
  for(const s of livingSites){
    fixture(s,livingById.get(s.id),lamps,obstacles)
    add(s)
  }
  for(const t of trees)if(t.species==='palm'){
    const id=t.variant?'palm_curved':'palm_tall'
    add({...t,id,scale:t.h/livingById.get(id).size[1]})
  }
  const mat=scope.get('living:wind',()=>material(sky))
  const fx=microEffects(land,livingSites,sky)
  const pose=new T.Object3D(),part=new T.Object3D(),matrix=new T.Matrix4()
  const loads=[]
  for(const [id,list] of entries){
    const info=livingById.get(id)
    if(info.worker==='wildlife'){
      actors.push(creatures(land,id,list,chart.height,null,obstacles))
      continue
    }
    loads.push(loadLiving(id,land).then(asset=>{
      if(!asset)return
      for(const {node,geometry} of parts(asset.scene,id)){
        const mesh=new T.InstancedMesh(geometry,mat,list.length)
        mesh.name=id+' / '+node.name
        mesh.visible=mesh.frustumCulled=false
        mesh.castShadow=mesh.receiveShadow=true
        land.add(mesh)
        batches.push({mesh,node,list,major:info.size[1]>=3,range:min(310,65+info.size[1]*29)**2,
          animated:node.name==='Core'||node.name==='Wheel'})
      }
    }))
  }
  const pastures=chart.landmarks.filter(p=>p.build==='windmill')
  for(const [i,id] of ['sheep','goat'].entries()){
    const flock=pastures.flatMap(p=>Array.from({length:4},(_,j)=>({x:p.x+10+2.6*i,z:p.z+3.5*j-6.5,pen:penAt(p.x,p.z),scale:.84+.06*j})))
    actors.push(creatures(land,id,flock,chart.height,null,obstacles))
  }
  // Keep the stock outside the rail and the approach to the mill clear.
  const yard=[]
  for(const [id,count,radius,dx,dz] of [['cow',2,1.15,21,-1],['chicken',5,.37,5,8]]){
    const stock=[]
    for(const p of pastures)for(let n=0;n<count;n++){
      for(let j=0;j<120;j++){
        const a=j*2.4,d=.48*Math.sqrt(j),x=p.x+dx+d*cos(a),z=p.z+dz+d*sin(a)
        const y=chart.height(x,z)
        if(y<.4||chart.trail(x,z)<1.8+radius||Math.abs(y-chart.height(x+1,z))>.2)continue
        if(!free(obstacles,x,z,radius+.13)||!free(yard,x,z,radius+.15))continue
        if(((x-p.x-11)/7.45)**2+((z-p.z+1)/10.8)**2<1)continue
        stock.push({x,z,y,radius,scale:.9+.066*(n%3),yaw:a})
        yard.push({x,z,r:radius})
        break
      }
    }
    actors.push(creatures(land,id,stock,chart.height,null,obstacles))
  }
  let lastX=Infinity,lastZ=Infinity,lastRange=0,lastDetail=0
  function update(t,dt,day,p){
    const moved=lastRange!==horizon.value||lastDetail!==distance.detail||(p.x-lastX)**2+(p.z-lastZ)**2>6**2
    if(moved){lastRange=horizon.value;lastDetail=distance.detail;lastX=p.x;lastZ=p.z}
    for(const b of batches){
      const {mesh,node,list,range,animated}=b
      if(!moved&&!animated&&b.ready&&(!b.palms||!b.falling))continue
      b.falling=false
      b.ready=true
      b.palms=list.length>1&&list[0].id.startsWith('palm_')
      let n=0
      const limit=b.palms?(175*distance.detail)**2:b.major?horizon.value**2:range*distance.detail**2
      for(const s of list){
        if((s.x-p.x)**2+(s.z-p.z)**2>limit||s.source?.felled&&!s.source.fallMatrix)continue
        if(s.source?.fallMatrix){
          b.falling=true
          const h=livingById.get(s.id).size[1]
          pose.matrix.makeTranslation(s.x-s.source.x,0,s.z-s.source.z).multiply(s.source.fallMatrix)
          pose.scale.setScalar(1/h)
          pose.matrix.scale(pose.scale)
        }else{
          pose.rotation.set(0,s.yaw,0)
          pose.position.set(s.x,s.y-.018,s.z)
          pose.scale.setScalar(s.scale)
          pose.updateMatrix()
        }
        part.position.copy(node.position)
        part.rotation.set(0,0,0)
        if(node.name==='Wheel')part.rotation.z=-t*(s.id==='spinning_pinwheel'?2.3:.66)
        if(node.name==='Core'){
          part.rotation.y=t*.79
          if(s.id!=='orbit_astrolabe')part.position.y+=.09*sin(t*2+s.x)
        }
        part.updateMatrix()
        mesh.setMatrixAt(n++,matrix.multiplyMatrices(pose.matrix,part.matrix))
      }
      mesh.count=n
      mesh.visible=n>0
      if(n)mesh.instanceMatrix.needsUpdate=true
    }
    for(const tick of actors)tick(t,p)
    fx(t,day,p)
  }
  return {sites:livingSites,ready:Promise.all([...loads,...scope.pending]),update,dispose:scope.dispose}
}
