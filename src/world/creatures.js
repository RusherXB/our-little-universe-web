import {steerActor,jobs,alignSlope} from './steering.js'
import {nearby} from './proximity.js'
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
  const base=(jobs.includes(id)||id==='cow'||id==='chicken')?'pass6':livingById.has(id)?'pass3/'+livingById.get(id).worker:'pass5'
  const promise=assetCache.acquire(key,()=>loader.loadAsync('./models/'+base+'/'+id+'.glb'))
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
  return {phase:a-Math.floor(a),rate:.88+.24*(b-Math.floor(b))}
}

// Only nearby routes allocate a skeleton. The distance hysteresis prevents
// repeated activation as the camera crosses the edge of a habitat.
const stride={cow:1.1,chicken:.36,villager:1.33,sheep:.72,goat:.72,arctic_hare:.48,woodland_deer:.95,meadow_fox:.69,snow_fox_winter:.69}
const habits={cow:['Graze','Graze','LookAround'],chicken:['Peck','Peck','Idle'],villager:['Tend','Idle','Tend'],sheep:['Graze_LowerHead','Chew','LookAround','Idle_Breathe','Rest_LieDown'],goat:['LookAround','Graze_LowerHead','Chew','Rest_LieDown'],
  arctic_hare:['Nibble','EarPerch','Idle_Twitch'],woodland_deer:['Graze','HeadTurn','Idle_Alert'],meadow_fox:['Sniff_Ground','LookAtPlayer','Idle_Sit','Sleep_Curl'],snow_fox_winter:['Sniff_Ground','LookAtPlayer','Idle_Sit','Sleep_Curl']}
export function cycleSpeed(id,scale,duration,rate){
  return (stride[id]??.5)*scale*rate/duration
}
export function creatures(group,id,routes,height,fishPose,obstacles=[]){
  if(!routes.length||typeof document==='undefined')return ()=>{}
  const info=livingById.get(id)
  let asset,owner=group
  while(owner&&!scopes.has(owner))owner=owner.parent
  const scope=scopes.get(owner)
  loadLiving(id,group).then(g=>{asset=g})
  const resident=jobs.includes(id)||id==='villager',choices=resident?['Tend','Talk','Idle','Tend']:habits[id]??['Idle']
  const flock=routes.map((r,i)=>({...r,source:r,clock:cadence(r.x,r.z,r.phase??i),yaw:r.yaw??0,
    x0:r.x,z0:r.z,move:0,wait:0,goal:0,last:-1,model:null}))
  function activate(a){
    const model=a.model=clone(asset.scene)
    a.direction=a.yaw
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
    if(resident){
      model.traverse(o=>{
        if(!o.isSkinnedMesh)return
        const prior=o.material
        o.material=prior.clone()
        o.material.onBeforeCompile=prior.onBeforeCompile
        o.material.color.setHex([0xfff4e8,0xffdfc2,0xeee4ff,0xd7f9ff][Math.floor(a.clock.phase*4)])
        scope?.get('material:'+o.material.uuid,o.material)
      })
    }
    a.mixer=new T.AnimationMixer(model)
    for(const clip of asset.animations){
      const action=a.mixer.clipAction(clip)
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
      let action=a.Move,rate=a.clock.rate
      let hx=0,hz=0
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
        const shy=!resident&&d2<2.8**2,home=Math.hypot(a.x-a.x0,a.z-a.z0)
        if(home>(resident?6:a.space?1.8:2.5))a.homeward=true
        if(home<.6)a.homeward=false
        const outside=a.homeward
        if(t>=a.wait){
          a.goal=sin(u*2.37)>-.14?1:0
          a.wait=t+2.6+1.22*cos(u*1.73)
          a.direction=a.yaw+2.45*sin(u)
          a.habit=choices[Math.floor(a.clock.phase*10+a.wait)%choices.length]
        }
        const talk=resident&&d2<13
        const route=resident&&a.source.stop
        const distance=route?Math.hypot(route.x-a.x,route.z-a.z):Infinity
        let target=talk?atan2(-dx,-dz):outside?atan2(a.x0-a.x,a.z0-a.z):shy?atan2(dx,dz):
          !a.goal&&d2<30?atan2(-dx,-dz):a.direction??a.yaw
        if(route&&!talk){
          a.goal=distance>route.radius
          a.habit=route.clip
          if(distance>.1)target=atan2(route.x-a.x,route.z-a.z)
        }
        const colliders=nearby(obstacles,a.x,a.z)
        const walk=shy?(a.Flee_Bound||a.Trot_Hop||a.Trot||a.Hop||a.Move):(a.Walk||a.Hop||a.Trot||a.Move)
        const strideLength=(resident?stride.villager:stride[id]??.65)*scale
        const duration=walk.getClip().duration
        let desired=!talk&&((outside&&!route)||shy||a.goal)?strideLength*rate/duration*(shy?1.24:1):0
        for(const other of flock)if(other!==a&&(a.x+.62*sin(a.yaw)-other.x)**2+(a.z+.62*cos(a.yaw)-other.z)**2<.61){
          desired=0;target=a.yaw+1.5;break
        }
        const px=a.x,pz=a.z
        let actual=steerActor(a,t,dt,target,colliders,a.radius??(resident?.34:Math.max(.44,scale*.72)),desired,route?distance:outside?home:2)
        hx=height(a.x+.5,a.z)-height(a.x-.5,a.z)
        hz=height(a.x,a.z+.5)-height(a.x,a.z-.5)
        if(height(a.x,a.z)<=.06||Math.hypot(hx,hz)>.48){
          a.x=px;a.z=pz;a.move=actual=0;a.homeward=true;a.direction=a.yaw+Math.PI
        }
        action=a.walking&&actual>.012?walk:talk?(a.Wave||a.Idle):(a[a.habit]||a.Idle)
        if(action!==a.active&&a.active&&t<a.switchAt)action=a.active
        if(action===walk)rate=actual*duration/strideLength
        if(resident){a.source.x=a.x;a.source.z=a.z;a.source.y=height(a.x,a.z)}
        m.position.set(a.x,height(a.x,a.z),a.z)
        alignSlope(m,a.yaw,hx,hz)
        group.userData.contacts?.shade?.(a.x,m.position.y,a.z,scale*.33)
      }
      if(!fishPose)m.scale.setScalar(scale)
      if(action!==a.active){
        action.enabled=true
        action.setEffectiveWeight(1).play()
        if(a.active)action.crossFadeFrom(a.active,.23,false)
        a.active=action
        a.switchAt=t+.92
      }
      action.setEffectiveTimeScale(rate)
      a.mixer.update(dt)
    }
  }
}
