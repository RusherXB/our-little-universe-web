import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {paint} from '../textures/painterlyAtlas.js'
import {assetCache} from '../engine/assets.js'
import {livingById} from './livingCatalog.js'

const {sin,cos,atan2,min,max}=Math
const loader=new GLTFLoader()
const scopes=new WeakMap()
export function assetScope(root){
  const keys=[],pending=[],skeletons=new Set()
  const scope={keys,pending,skeletons,closed:false,
    get(key,factory){
      keys.push(key)
      return assetCache.acquire(key,factory)
    },
    dispose(){
      scope.closed=true
      for(const s of skeletons)s.dispose()
      for(const k of keys)assetCache.release(k)
      scopes.delete(root)
    }}
  scopes.set(root,scope)
  return scope
}
export function loadLiving(id,group){
  let owner=group
  while(owner&&!scopes.has(owner))owner=owner.parent
  const scope=scopes.get(owner)
  const key='living:'+id
  const promise=assetCache.acquire(key,()=>loader.loadAsync('./models/pass3/'+livingById.get(id).worker+'/'+id+'.glb'))
  const ready=promise.then(asset=>{
    if(!scope)return asset
    if(scope.closed)return null
    asset.scene.traverse(m=>{
      if(!m.isMesh)return
      scope.get('geometry:'+m.geometry.uuid,m.geometry)
      scope.get('material:'+m.material.uuid,m.material)
    })
    return asset
  })
  if(scope){
    scope.pending.push(ready)
    scope.keys.push(key)
  }
  return ready
}

export function cadence(x,z,seed=0){
  const a=sin(13.173*x+7.61*z+seed*2.41)*48127.39
  const b=sin(a)*32921.11
  return {phase:a-Math.floor(a),rate:.82+.36*(b-Math.floor(b))}
}

// Only nearby routes allocate a skeleton. The distance hysteresis prevents
// repeated activation as the camera crosses the edge of a habitat.
export function creatures(group,id,routes,height,fishPose){
  if(!routes.length||typeof document==='undefined')return ()=>{}
  const info=livingById.get(id)
  let asset,owner=group
  while(owner&&!scopes.has(owner))owner=owner.parent
  const scope=scopes.get(owner)
  loadLiving(id,group).then(g=>{asset=g})
  const flock=routes.map((r,i)=>({...r,clock:cadence(r.x,r.z,r.phase??i),yaw:r.yaw??0,
    x0:r.x,z0:r.z,move:0,wait:0,goal:0,last:-1,model:null}))
  function activate(a){
    const model=a.model=clone(asset.scene)
    group.add(model)
    model.traverse(m=>{
      if(!m.isSkinnedMesh)return
      m.castShadow=m.receiveShadow=true
      if(!m.material.userData.painted){
        m.material.userData.painted=true
        m.material.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 fur;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfur=position;')
          shader.fragmentShader='varying vec3 fur;\n'+shader.fragmentShader
          paint(shader,'vec3 atlasCoord=vec3(fur.xy+fur.z*.31,6.);float paintAmount=.16;')
        }
      }
      m.frustumCulled=false
      scope?.skeletons.add(m.skeleton)
    })
    a.mixer=new T.AnimationMixer(model)
    for(const clip of asset.animations){
      const action=a.mixer.clipAction(clip).play()
      action.time=a.clock.phase*clip.duration
      a[clip.name]=action
    }
  }
  return (t,p)=>{
    if(!asset)return
    for(const a of flock){
      const dx=a.x-p.x,dz=a.z-p.z,d2=dx*dx+dz*dz
      if(d2>(a.model?.visible?45:40)**2){
        if(a.model)a.model.visible=false
        if(fishPose)a.airborne=false
        a.last=-1
        continue
      }
      if(!a.model)activate(a)
      const m=a.model,scale=a.scale??a.size??1
      m.visible=true
      const dt=a.last<0?0:min(.08,max(0,t-a.last))
      a.last=t
      const u=t*a.clock.rate+6.28*a.clock.phase
      let moving=1
      if(fishPose)fishPose(a,t,m)
      else if(a.medium==='swim'||a.medium==='air'){
        const air=a.medium==='air',r=air?1.2:id==='sea_turtle'?.18:.34
        const x=a.x0+r*cos(u),z=a.z0+r*.6*sin(u)
        const bed=height(x,z)
        const y=air?bed+(id==='meadow_butterfly_set'?.96:2.5)+sin(2*u)*.19:
          min(-.06-info.size[1]*scale,max(bed+.06,a.y*.52-.13+.045*sin(u*2)))
        m.position.set(x,y,z)
        m.rotation.set(.075*cos(u),atan2(-sin(u),.6*cos(u)),.11*sin(u),'YXZ')
      }else{
        const shy=d2<2.8**2,home=Math.hypot(a.x-a.x0,a.z-a.z0)
        const outside=home>(a.space ? .72 : 1.55)
        if(t>=a.wait){
          a.goal=sin(u*2.37)>-.14?1:0
          a.wait=t+1.45+1.22*cos(u*1.73)
          a.direction=a.yaw+2.45*sin(u)
        }
        const target=outside?atan2(a.x0-a.x,a.z0-a.z):shy?atan2(dx,dz):
          !a.goal&&d2<30?atan2(-dx,-dz):a.direction??a.yaw
        const error=atan2(sin(target-a.yaw),cos(target-a.yaw))
        a.yaw+=error*(1-Math.exp(-dt*(shy?6:3.2)))
        moving=(outside||shy||a.goal)?max(0,cos(error)):0
        const step=dt*moving*(shy?1.6:.55)*scale
        const x=a.x+step*sin(a.yaw),z=a.z+step*cos(a.yaw)
        const hx=height(x+.5,z)-height(x-.5,z),hz=height(x,z+.5)-height(x,z-.5)
        if(height(x,z)>.06&&Math.hypot(hx,hz)<.48){a.x=x;a.z=z}
        else {a.direction=a.yaw+Math.PI;moving=0}
        m.position.set(a.x,height(a.x,a.z),a.z)
        m.rotation.set(-Math.atan(hz),a.yaw,Math.atan(hx),'ZXY')
        group.userData.contacts?.shade?.(a.x,m.position.y,a.z,scale*.33)
      }
      if(!fishPose)m.scale.setScalar(scale)
      a.move=T.MathUtils.damp(a.move,moving,13,dt)
      a.Idle.setEffectiveWeight(1-a.move)
      a.Move.setEffectiveWeight(a.move)
      a.mixer.update(dt*a.clock.rate)
    }
  }
}
