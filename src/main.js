import {distance,horizon} from './distance.js'
import {distantTowns} from './world/horizon.js'
import {prospects} from './world/prospects.js'
import {assetScope} from './world/creatures.js'
import {createLiving} from './world/living.js'
import {indexWorld,nearby} from './world/proximity.js'
import {auditGrounding} from './world/audit.js'
import {streamTerrain} from './world/stream.js'
import {frontier} from './world/frontier.js'
import {addMaterial} from './rpg/progression.js'
import {berth,canBoard,navigable,landing,steer} from './world/sailing.js'
import {prop} from './world/gardens.js'
import {ripplePool} from './effects.js'
import {ISLANDS} from './rpg/config.js'
import {place,layout,ISLAND_HALF,SEA_STACKS} from './world/layout.js'
import {enterExpedition,contain,recover} from './rpg/expedition.js'
import {loadMonsters} from './rpg/monsters.js'
import {portal} from './world/arenas.js'
import {createRoom} from './rpg/room.js'
import {radialTexture} from './beacon.js'
import * as T from 'three'
import {alignSlope} from './world/steering.js'
import {createUI} from './ui/index.js'
import {createSky} from './sky.js'
import {createFilm} from './film.js'
import {createSound} from './sound.js'
import {qualityFor} from './quality.js'
import {createMotor,createView} from './motion.js'
import {createCtrlTap} from './look.js'
import {havenSpring} from './world/springs.js'
import {loadMender} from './rpg/hero.js'
import {createCombat,practice} from './rpg/combat.js'
import {adventureChart} from './world/charts.js'
import {createAdventure} from './world/adventure.js'
import {createHaven,havenHeight,HOME_PLOTS,OVERLOOK,gate,waystone,training} from './world/haven.js'
import {DUNGEONS,ZONES,makeGear,SLOTS} from './rpg/config.js'
import {readGame,saveGame,createState,stats,expForLevel,addExp,addItem,migrateEntranceCoords} from './rpg/progression.js'
import {discoverZone,isAccessible,resetDiscovery} from './rpg/discovery.js'
import {harvest,permitted} from './rpg/travel.js'
import {openAtlas,diorama} from './ui/map3d.js'
import {clouds} from './chart.js'
import {keepers} from './world/keepers.js'
import {createAmbientLife} from './world/ambientLife.js'
import {createLampPool} from './world/lighting.js'
import {spawnPropInstances} from './propsLoader.js'
import {assetCache} from './engine/assets.js'
import {overlay} from './engine/overlay.js'
import {createRuntime} from './engine/runtime.js'
import {createStudioHost} from './engine/studioHost.js'

const canvas=document.querySelector('#world'),root=document.querySelector('#ui')
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.4,6800)
const sky=createSky(scene,renderer,camera,havenHeight,[])
const contacts=scene.userData.contacts
const lampPool=createLampPool(scene)
const film=createFilm(renderer,sky,contacts)
const sound=createSound()
contacts.fishSplash=sound.playFishSplash
const ui=createUI(root,emit)
const state=createState()
const settings={teleport:false,speed:1,fly:false,quality:localStorage.getItem('olu.quality')||'cinematic'}
const keys=new Set(),ctrl=createCtrlTap()
let mode='title',started=false,cursor=true,t=0,last=0,phase=.18,day=1,chart,land,world,motor,view
let fog,ambient,hero,attributes,preview,turn,spin=Math.PI+.25,map,mini,miniRenderer,muted=false,waypoint,prompt,jump=false,stamp=-1
const screenPoint=new T.Vector3()
const shade=new T.Mesh(new T.PlaneGeometry(1.44,1.12).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
  map:radialTexture(),transparent:true,depthWrite:false,color:0x30192d,opacity:.8
}))
scene.add(shade)
const effects=new T.Group()
scene.add(effects)
const combat=createCombat(effects,state,sound,ui,camera,overlay)
const cooldowns=combat.skills.cooldowns
let makeHero,room,selected,returnView,monsterAssets,transitioning=false
const runtime=createRuntime()
let studioTimeOfDay=null,hudHidden=false,studioApi=null,studioLoading=null
overlay.attach(document.body)

const studioHost=createStudioHost({
  scene,camera,renderer,sky,film,assets:assetCache,runtime,
  getWorldRoot:()=>room?.scene??land,
  getIslandId:()=>state.island,
  getIslandIdAt:(x,z)=>chart?.cell(x,z)?.zone.island??0,
  getPlayerPos:()=>motor?[motor.position.x,motor.position.y,motor.position.z]:[0,0,0],
  getQualityTier:()=>settings.quality,
  heightAt:(x,z)=>room?0:chart?.height(x,z)??havenHeight(x,z),
  isWaterAt:(x,z)=>!room&&(chart?.height(x,z)??0)<0,
  setTimeOfDay:hours=>{studioTimeOfDay=hours},
  setHudHidden:hidden=>{
    hudHidden=Boolean(hidden)
    root.classList.toggle('hud-hidden',hudHidden)
    overlay.setVisible(!hudHidden)
    if(hudHidden)sailing.hidden=true
  },
  onCameraChange:st=>{
    if(!st.studioActive&&started&&!map){
      camera.fov=56
      camera.updateProjectionMatrix()
    }
  },
  drawFrame:()=>film.draw(room?.scene??scene,camera,day,!!room)
})

let photoMode=false,seat=null,conversation=null,conversationEnd=0
let swapOrder=0
studioHost.swapHero=async file=>{
  const request=++swapOrder
  const make=await loadMender(file)
  if(request!==swapOrder)return false
  const next=make(),display=make()
  next.apply(state);display.apply(state)
  for(const [old,fresh] of [[hero,next],[preview,display]]){
    old.root.parent?.add(fresh.root)
    old.root.removeFromParent()
    old.root.traverse(o=>{o.skeleton?.dispose();o.material?.dispose()})
  }
  hero=next;preview=display;makeHero=make
  combat.bind(hero,motor,attributes,room?.battle.enemies??world?.foes)
  return true
}
async function toggleStudio(){
  if(studioLoading)return studioLoading
  if(!studioApi){
    studioLoading=import('./studio/index.js')
      .then(({mountStudio})=>{
        studioApi=mountStudio(studioHost,{
          startOpen:false,
          onClose:()=>{
            studioHost.setStudioActive(false)
            if(studioHost.getStudioCamera().hudHidden)studioHost.setStudioCamera({hudHidden:false})
            camera.fov=56
            camera.updateProjectionMatrix()
            if(mode==='play')cursor=true
          }
        })
        return studioApi
      })
      .catch(err=>{
        console.error('Failed to load OLU Studio:',err)
        ui.toast('Could not load OLU Studio')
        return null
      })
      .finally(()=>{studioLoading=null})
    const api=await studioLoading
    if(!api)return
  }
  if(studioApi.isOpen()){
    studioApi.close()
  }else{
    document.exitPointerLock?.()
    cursor=true
    keys.clear()
    studioApi.open()
  }
}

try{
  const saved=JSON.parse(localStorage.getItem('olu.fx'))
  if(saved)studioHost.applyAtmosphere(saved,{recordUndo:false})
}catch{}
function resize(){
  contacts.quality=qualityFor(settings.quality)
  film.enabled=settings.quality!=='performance'
  renderer.setPixelRatio(Math.min(1.25,devicePixelRatio)*contacts.quality.scale)
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
function disposeObject(o){
  o.removeFromParent()
  o.traverse(m=>{
    m.shadow?.dispose()
    if(m.geometry&&!assetCache.isManaged(m.geometry))m.geometry.dispose()
    if(Array.isArray(m.material))m.material.forEach(v=>{if(v&&!assetCache.isManaged(v))v.dispose()})
    else if(m.material&&!assetCache.isManaged(m.material))m.material.dispose()
    if(m.isInstancedMesh)m.dispose()
  })
}
function dress(){
  attributes=stats(state)
  if(!hero){
    hero=makeHero()
    preview=makeHero()
    scene.add(hero.root)
  }
  hero.apply(state)
  preview.apply(state)
  if(motor)combat.bind(hero,motor,attributes)
}
function attachPreview(slot){
  if(!turn){
    const render=new T.WebGLRenderer({antialias:true,alpha:true})
    const stage=new T.Scene(),eye=new T.PerspectiveCamera(31,1,.08,20)
    const key=new T.DirectionalLight(0xffe3ac,2.25)
    key.position.set(-2,4,3)
    const rim=new T.DirectionalLight(0x87dbff,2.2)
    rim.position.set(1,2,-3)
    const shadow=shade.clone()
    shadow.material=shade.material.clone()
    shadow.position.y=.006
    const rimProfile=[[0,-.085],[.78,-.085],[.82,-.06],[.83,-.02],[.8,0],[0,0]]
    const dais=new T.Mesh(new T.LatheGeometry(rimProfile.map(([r,y])=>new T.Vector2(r,y)),72),new T.MeshStandardMaterial({color:0x2b4853,roughness:.64}))
    for(const radius of [.66,.725,.82]){
      const ring=new T.Mesh(new T.TorusGeometry(radius,.008,6,96),new T.MeshStandardMaterial({color:0xffd674,metalness:.3}))
      ring.rotation.x=Math.PI/2
      ring.position.y=radius>.8?-.023:.002
      dais.add(ring)
    }
    stage.add(dais,shadow,preview.root,key,rim,new T.HemisphereLight(0xf0fbff,0xd4ae99,1.8))
    const c=render.domElement
    c.style.cssText='width:100%;height:100%;display:block;cursor:grab'
    c.onpointerdown=e=>c.setPointerCapture(e.pointerId)
    c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))spin+=e.movementX*.012}
    turn={scene:stage,eye,render,c}
  }
  turn.eye.position.set(0,1.26,4.58)
  turn.eye.lookAt(0,.93,0)
  slot.append(turn.c)
  spin=Math.PI+.22
}
function showcase(dt){
  const {c,render,eye}=turn
  const a=c.clientWidth,b=c.clientHeight
  if(!a||!b)return
  if(c.width!==a*2||c.height!==b*2){
    render.setSize(a*2,b*2,false)
    eye.aspect=a/b
    eye.updateProjectionMatrix()
  }
  preview.root.rotation.y=spin+.14*Math.sin(t*.68)
  preview.update(t,dt,0,true,0,false)
  render.render(turn.scene,eye)
}

function havenChart(){
  return {id:0,height:havenHeight,spawn:{x:0,z:8},half:ISLAND_HALF[0],zones:[ZONES[0]],edges:[],
    centers:[{x:0,z:8,zone:'haven'}],stones:[{...waystone,zone:'sunlit-1'}],ferries:[{...gate,zone:'sunlit-1'}],portals:[],
    sites:{CASCADES:[havenSpring],BROOKS:[{x:-11,z:-4}],WETLANDS:[{x:-11,z:-4}],HARBORS:[gate],CRYSTAL:[waystone],CHIMES:[gate],
      CAMPFIRE_SITES:[{x:4,z:1},{x:OVERLOOK.x-5.2,z:OVERLOOK.z-3.2}]},
    pins:[...HOME_PLOTS.map(p=>({...p,icon:'⌂'})),{...waystone,icon:'◆'},{...training,icon:'⚑'}]}
}
function buildSeaStacks(parent,obstacles){
  if(!SEA_STACKS?.length)return
  // 100% real sculpted sea_arch.glb coastal outcrops (zero hand-coded primitives,
  // zero flat waterline sand pads, bases sunk deeply below y <= -4m).
  const archMats=[]
  const pose=new T.Object3D()
  for(let i=0;i<SEA_STACKS.length;i++){
    const st=SEA_STACKS[i],ang=i*1.9
    const variants=[
      {dx:0,dz:0,yaw:ang,rx:.04*Math.sin(i*2.1),rz:.03*Math.cos(i*1.7),sx:.68+.06*(i%3),sy:.76+.08*(i%2),sz:.95,y:-2.1},
      {dx:Math.cos(ang+1.2)*2.6,dz:Math.sin(ang+1.2)*2.6,yaw:ang+1.18,rx:-.05,rz:.04,sx:.52+.05*((i+1)%3),sy:.56+.06*((i+1)%2),sz:.85,y:-2.4},
      {dx:Math.cos(ang-1.1)*3.4,dz:Math.sin(ang-1.1)*3.4,yaw:ang+2.25,rx:.03,rz:-.05,sx:.44,sy:.42+.05*(i%3),sz:.78,y:-2.6}
    ]
    for(const v of variants){
      pose.position.set(st.x+v.dx,-4.1,st.z+v.dz)
      pose.rotation.set(v.rx,v.yaw,v.rz,'YXZ')
      pose.scale.set(v.sx,v.sy,v.sz)
      pose.updateMatrix()
      archMats.push(pose.matrix.clone())
    }
    obstacles.push({x:st.x,z:st.z,r:Math.max(10.5,st.r*1.12),top:Math.max(8,st.h*.65)})
  }
  spawnPropInstances(parent,'sea_arch',archMats,{castShadow:true,receiveShadow:true})
  return archMats
}
const sailing=document.createElement('aside')
sailing.id='sailing'
sailing.className='sailing-pill glass'
sailing.hidden=true
let boats=[],aboard,wakes,nextWake=0,nextSlap=0,nextCall=0,callSpot,oldZoom
function dockBoats(){
  boats=[]
  aboard=callSpot=null
  wakes=ripplePool(land,24,true)
  for(const c of chart.parts){
    const {bx,bz,dx,dz}=chart.docks[c.id]
    const b={x:bx+3.4*dx,z:bz+3.4*dz,heading:Math.atan2(dx,-dz),speed:0}
    if(b){
      const boat={...b,island:c.id,icon:'⛵',mesh:prop(land,'wooden_rowboat',b.x,0,b.z)}
      boats.push(boat)
      chart.pins.push(boat)
    }
  }
}
function release(){
  if(!aboard)return
  aboard.speed=0
  aboard=null
  view.zoom=oldZoom
}
function board(hit){
  const p=motor.position
  if(aboard){
    const spot=landing(chart,state,world.obstacles,p)
    if(!spot)return ui.toast('Move closer to a gently sloping shore')
    release()
    motor.reset(spot.x,spot.z,999)
    motor.heading=view.yaw
    return
  }
  const target=hit.target
  if(!canBoard(p,target)||!navigable(chart,state,world.obstacles,target.x,target.z))return
  const boat=target.mesh?target:boats.find(b=>b.island===state.island)
  if(!boat)return
  Object.assign(boat,target)
  if(hit.action==='call'){sound.playFishSplash(p);return}
  aboard=boat
  oldZoom=view.zoom
  view.zoom=9
  view.yaw=boat.heading
  motor.reset(boat.x,boat.z)
  motor.position.y=.1
  motor.swimming=false
  motor.grounded=false
  stamp=-1
  sound.playSurfaceStep('wood',motor.position,.2)
}
function sail(dt,has){
  const b=aboard,turn=has('KeyD')-has('KeyA')
  const ok=steer(b,dt,has('KeyW')-has('KeyS'),turn,has('ShiftLeft')||has('ShiftRight'),
    (x,z)=>navigable(chart,state,world.obstacles,x,z),chart.height(b.x,b.z)<-6)
  if(!ok&&t>barrier){
    const dir=has('KeyS')?-3:3
    const zone=chart.blocked(state,b.x+dir*Math.sin(b.heading),b.z-dir*Math.cos(b.heading))
    if(zone){
      ui.toast(warning(zone));barrier=t+2
      const x=b.x-dir*.18*Math.sin(b.heading),z=b.z+dir*.18*Math.cos(b.heading)
      if(navigable(chart,state,world.obstacles,x,z)){b.x=x;b.z=z}
    }
  }
  view.yaw+=turn*dt*1.65
  motor.position.set(b.x,.1,b.z)
  state.island=chart.cell(b.x,b.z)?.zone.island??0
  motor.heading=b.heading
  b.bank=T.MathUtils.damp(b.bank||0,turn*b.speed*.007,5,dt)
  if(Math.abs(b.speed)>1&&t>nextWake){
    nextWake=t+.13
    // Two diverging foam streaks keep their launch direction through a turn.
    const heading=b.heading+(b.speed<0?Math.PI:0)
    wakes.emit(t,b.x,0,b.z,-1,heading)
    wakes.emit(t,b.x,0,b.z,1,heading)
    if(t>nextSlap){
      sound.playSurfaceStep('water',motor.position,.4)
      if(Math.abs(turn))sound.playSurfaceStep('wood',motor.position,.1)
      nextSlap=t+1.2
    }
  }
}
function boatFrame(){
  wakes.update(t,day)
  for(const b of boats){
    b.mesh.position.set(b.x,.028+.055*Math.sin(t*2+b.island),b.z)
    b.mesh.rotation.set(.035*Math.sin(t*1.6),-b.heading,(b===aboard?b.bank||0:0)+.04*Math.cos(t*1.4),'YXZ')
    contacts.wet.add(b.x,0,b.z,b===aboard?1.3:.32)
  }
  sailing.hidden=hudHidden||!aboard||mode!=='play'
  if(!sailing.hidden&&t-stamp>.055){
    const b=aboard
    let name='Open sea',score=.7
    for(const c of chart.parts){
      const x=c.originX-b.x,z=c.originZ-b.z
      const alignment=(x*Math.sin(b.heading)-z*Math.cos(b.heading))/Math.hypot(x,z)
      if(alignment>score){score=alignment;name=ISLANDS[c.id].name}
    }
    sailing.textContent=Math.abs(b.speed).toFixed(1)+' m/s  ·  '+name+'  ·  [E] Disembark'
  }
}
function loadIsland(id=0,rebuild=false){
  seat=conversation=null
  if(!started){waypoint=null;beacon.visible=false}
  if(!land||rebuild&&(world.cargo.some(c=>!c.chest.visible!==state.salvaged.includes(c.id))||state.felled.length||world.trees.some(tree=>tree.source?.felled||tree.felled)))buildWorld()
  const c=chart.parts[id],spawn=c.point(c.spawn)
  state.island=id
  motor.setFlyMode(settings.fly)
  const e=migrateEntranceCoords(state.entrance,chart)
  if(e&&e.island===id&&chart.cell(e.x,e.z)?.zone.island===id&&teleport(e.x,e.z,e.yaw))
    motor.position.y=e.y
  else teleport(spawn.x,spawn.z)
  state.entrance=null
  combat.bind(hero,motor,attributes,world.foes)
}
function buildWorld(){
  if(ambient){ambient.dispose();ambient=null}
  if(land){disposeObject(land);world.living.dispose()}
  land=new T.Group()
  const scope=assetScope(land)
  land.userData=scene.userData
  contacts.lamps.length=0
  scene.add(land)
  const obstacles=[],trees=[],parts=[havenChart(),...[1,2,3,4,5].map(adventureChart)].map(place)
  chart=layout(parts)
  const terrain=streamTerrain(land,chart)
  const wild=frontier(land,sky,chart,obstacles,state)
  for(const tree of wild.trees)trees.push({...tree,source:tree,grove:wild})
  const arches=buildSeaStacks(land,obstacles),rocks=[]
  const foes=practice(land,training,obstacles)
  sky.uniforms.icePool.value.set(0,0)
  for(const c of parts){
    const group=new T.Group(),far=new T.Group(),local=[],lamps=[]
    const {originX:x,originZ:z}=c
    group.position.set(x,0,z)
    group.userData.ground=(u,v)=>chart.height(u+x,v+z)
    group.userData.trail=(u,v)=>chart.trail(u+x,v+z)
    far.position.copy(group.position)
    land.add(group,far)
    group.userData.contacts={...contacts,lamps,get quality(){return contacts.quality},
      wet:{...contacts.wet,add:(u,y,v,s)=>contacts.wet.add(u+x,y,v+z,s)}}
    const localIcePool={value:new T.Vector2()}
    const localSky={...sky,uniforms:{...sky.uniforms,biome:{value:c.id},icePool:localIcePool}}
    const grove=c.id?createAdventure(group,localSky,local,state,c):createHaven(group,localSky,local,state)
    if(c.id===4)sky.uniforms.icePool.value.set(localIcePool.value.x+x,localIcePool.value.y+z)
    for(const r of grove.stones)rocks.push(c.point(r))
    c.ready=grove.ready
    c.walk=grove.surface||c.height
    for(const m of [...group.children])if(['Herb banks and shoals','Continental shelf','ferry','waystone','lighthouse','obelisk'].includes(m.name))far.add(m)
    const builtLand=land
    c.ready.then?.(()=>{
      if(land!==builtLand)return
      const q=group.getObjectByName('Quaternius Stylized Nature')
      if(!q)return
      for(const ch of [...q.children])if(ch.name?.startsWith('Distant grove ')||ch.name?.startsWith('Horizon foliage '))far.add(ch)
    })
    c.updates=c.portals.map(point=>{
      const y=point.y=c.height(point.x,point.z)
      for(const s of [-1,1])local.push({x:point.x+2.03*s,z:point.z,r:.53,top:y+4.6})
      return portal(group,DUNGEONS.find(d=>d.id===point.zone),point)
    })
    contacts.lamps.push(...lamps.map(c.point))
    for(const o of local){
      if(Number.isFinite(o.x)){o.x+=x;o.z+=z}
      const b=o.rail||o.bridgeSpec
      if(b){b.ax+=x;b.az+=z;if(Number.isFinite(b.bx)){b.bx+=x;b.bz+=z}}
      obstacles.push(o)
    }
    for(const tree of grove.trees)trees.push({...c.point(tree),source:tree,grove})
    const focus=new T.Vector3()
    c.tick=(time,dt,day,p)=>{
      const d=c.distance(p.x,p.z)
      far.visible=d<horizon.value+45
      group.visible=d<Math.max(210,275*distance.detail)
      if(!group.visible)return
      grove.update(time,dt,day,focus.copy(p).sub(group.position))
      for(const update of c.updates)update(time)
    }
  }
  const silhouettes=distantTowns(land,chart,trees)
  const skyline=prospects(land,chart,obstacles)
  // Culling districts used to change NUM_POINT_LIGHTS. That relinked every
  // lit shader. Keep static emitters under stable transforms instead. Preserve
  // lamp-local coordinates used by the beacon's flicker/distance controller.
  const emitters=[]
  land.traverse(o=>{if(o.isPointLight&&o.parent!==land)emitters.push(o)})
  land.updateWorldMatrix(true,false)
  const local=new T.Matrix4().copy(land.matrixWorld).invert()
  for(const light of emitters){
    light.parent.updateWorldMatrix(true,false)
    const mount=new T.Group()
    mount.matrixAutoUpdate=false
    mount.matrix.multiplyMatrices(local,light.parent.matrixWorld)
    land.add(mount)
    mount.add(light)
  }
  const villagers=keepers(land,chart,obstacles)
  const living=createLiving(land,scope,chart,obstacles,trees,contacts.lamps,sky)
  indexWorld(obstacles)
  indexWorld(trees)
  terrain.plant(trees,sky)
  world={living,villagers,terrain,audit:()=>auditGrounding(chart,{trees,rocks,boats,obstacles,arches,living:living.sites}),cargo:wild.cargo,ready:Promise.all([living.ready,wild.ready,...parts.map(c=>c.ready)]).then(terrain.registerGroves),foes,trees,obstacles,chop:tree=>tree.grove.chop(tree.source),update(time,dt,day,p){

    silhouettes(p)
    skyline(time,p,day)
    wild.update(time,dt,p)
    villagers.update(time,p,phase)
    living.update(time,dt,day,p)
    for(const c of parts)c.tick(time,dt,day,p)
  }}
  dockBoats()
  const surface=chart.surface
  motor=createMotor(surface,obstacles,()=>0,(x,y,z)=>{
    for(const jet of chart.thermals)if(y<=jet.top&&Math.hypot(x-jet.x,z-jet.z)<jet.r)
      return T.MathUtils.smoothstep(jet.top-y,0,7)
    return 0
  },chart.half)
  motor.setFlyMode(settings.fly)
  combat.bind(hero,motor,attributes,foes)
  view=createView(camera,surface,obstacles)
  land.userData=scene.userData
  fog=clouds(land,chart,state)
  ambient=createAmbientLife(land,sky,chart,state)
  sound.setSites(chart.sites)
  const bed=sky.sea.material.uniforms.bed
  bed.value.dispose()
  bed.value=terrain.bed
  scene.userData.envVersion=(scene.userData.envVersion||0)+1
  film.refreshLights?.()
  studioHost.ensurePlacementGroup()
  studioHost.applyWorldTransforms()
  scheduleWarmup(world)
}
function warning(zone){
  const previous=ZONES.find(z=>!isAccessible(state,z.island,z.id))
  return 'Discover '+(previous??zone)?.name+' first'
}
function teleport(x,z,yaw=0){
  seat=conversation=null
  if(room){
    if(Math.hypot(x,z)>16)return false
    motor.reset(x,z)
    motor.heading=yaw
    view.reset(motor.position,yaw,.39,7)
    return true
  }
  if(!permitted(state,chart,x,z)){ui.toast(chart.blocked(state,x,z)?warning(chart.blocked(state,x,z)):'Beyond chart bounds');return false}
  release()
  callSpot=null
  state.island=chart.cell(x,z)?.zone.island??0
  motor.reset(x,z,999)
  motor.heading=yaw
  view.reset(motor.position,yaw,.21,5.3)
  hero.reset(t,yaw)
  return true
}
function passage(){
  const veil=document.createElement('div')
  veil.className='passage'
  document.body.append(veil)
  setTimeout(()=>veil.remove(),900)
}
async function enter(){
  if(transitioning||room||!selected||mode!=='dungeon')return
  const run=enterExpedition(state,selected.id,motor.position,view.yaw)
  if(!run)return
  transitioning=true
  try{
    monsterAssets??=loadMonsters()
    const make=await monsterAssets
    if(mode!=='dungeon'||selected!==run.dungeon)return
    passage()
    const chamber=createRoom(run,make,{
      state,hero,combat,ui,sound,camera,quality:contacts.quality,
      changed(levelled){
        if(levelled){dress();hero.play('Victory_LevelUp')}
        persist()
      }
    })
    // Warm the chamber before exposing it to movement or immediate
    // exit. Never dispose a scene while Three is polling its programs.
    try{
      await renderer.compileAsync(chamber.scene,camera)
    }catch(error){
      disposeObject(chamber.scene)
      throw error
    }
    if(mode!=='dungeon'||selected!==run.dungeon){
      disposeObject(chamber.scene)
      return
    }
    release()
    returnView={view,motor}
    room=chamber
    hero.reset(0,0)
    state.entrance=run.origin
    persist()
    motor=room.motor
    view=room.view
    room.scene.add(hero.root,shade,effects)
    sound.setSites({enclosed:true,CRYSTAL:[{x:0,z:13,y:1}]})
    combat.bind(hero,motor,attributes,room.battle.enemies)
    sound.teleport()
    show('play')
  }catch(error){
    monsterAssets=null
    ui.toast('Could not load this chamber. Try again.')
    console.error(error)
  }finally{transitioning=false}
}
function exitRoom(defeat=false){
  if(!room)return
  room.settle()
  const origin=room.run.origin
  scene.add(hero.root,shade,effects)
  disposeObject(room.scene)
  room=null
  motor=returnView.motor
  view=returnView.view
  returnView=null
  state.entrance=null
  combat.bind(hero,motor,attributes,world.foes)
  sound.setSites(chart.sites)
  if(defeat){
    recover(state)
    settings.fly=false
    loadIsland()
  }else {teleport(origin.x,origin.z,origin.yaw);motor.position.y=origin.y}
  passage()
  show('play')
  sound.teleport()
  if(defeat)ui.toast('Rested at Haven · All your treasures are safe')
  persist()
}
function show(next){
  map?.close();map=null;mini=null
  mode=next
  keys.clear()
  jump=false
  if(next!=='play')document.exitPointerLock?.()
  cursor=next!=='play'
  sound.setPaused(next==='pause')
  ui.show(mode,state,{...settings,fx:studioHost.getAtmosphere(),dungeon:selected,channels:sound.getChannels(),saved:!!readGame(),fromTitle:!started})
  if(!sailing.isConnected)root.append(sailing)
  const slot=root.querySelector('#turntable')
  if(slot)attachPreview(slot)
  if(mode==='map'){
    const travelTo=(x,z)=>{
      if(teleport(x,z)){sound.teleport();show('play');persist()}
    }
    const mark=(x,z)=>{
      waypoint={x,z,icon:'✦',name:'My waypoint',kind:'Waypoints'}
      beacon.position.set(x,Math.max(0,chart.height(x,z))+28,z)
      beacon.visible=true
      show('play')
    }
    map=openAtlas(root.querySelector('#screen'),camera,room?.scene??scene,room?.chart??chart,motor.position,travelTo,mark,room?null:waypoint)
  }
  if(mode==='play'){
    mini=miniRenderer??=diorama()
    mini.attach(root.querySelector('.mini'),()=>show('map'))
    root.classList.toggle('muted',muted)
  }
  stamp=-1
}
const beacon=new T.Mesh(new T.CylinderGeometry(.12,.8,56,12),new T.MeshBasicMaterial({color:0xffbf45,transparent:true,opacity:.63,depthWrite:false,blending:T.AdditiveBlending}))
beacon.visible=false
scene.add(beacon)
function persist(){
  if(started&&!saveGame(state))ui.toast('Unable to save locally')
}
function travel(id){
  if(room)exitRoom()
  if(!id)return
  const z=ZONES.find(v=>v.id===id)
  if(!z||!isAccessible(state,z.island,z.id))return ui.toast('Discover this waystone first')

  const point=chart.centers.find(v=>v.zone===id)
  teleport(point.x,point.z)
  persist()
  sound.teleport()
}
function emit(action,value){
  sound.start()
  if(room&&['title','unlock','reset'].includes(action))exitRoom()
  switch(action){
    case 'map':show('map');break
    case 'photo':togglePhoto();break
    case 'mute':sound.setMuted(muted=!muted);root.classList.toggle('muted',muted);break
    case 'swap':studioHost.swapHero(value).then(()=>ui.toast('Hero ready')).catch(e=>alert(e.message));break
    case 'enter':enter();break
    case 'new': Object.assign(state,createState(),{unlockAllOverride:false});dress();show('create');break
    case 'continue':
    case 'begin':
      if(action==='continue')Object.assign(state,readGame(),{unlockAllOverride:false})
      started=true;dress();loadIsland(state.island,true);show('play');persist();sound.collect();break
    case 'title':
      persist();started=false;settings.fly=false;settings.speed=1
      Object.assign(state,createState(),{unlockAllOverride:false});loadIsland(0,true);show('title');break
    case 'change':dress();persist();break
    case 'pause':case 'play':case 'gear':show(action==='play'&&!started?'title':action);break
    case 'fullscreen':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});break
    case 'fx':
      studioHost.applyAtmosphere(value,{recordUndo:false})
      localStorage.setItem('olu.fx',JSON.stringify(Object.fromEntries(['motionBlur','depthOfField','horizonBlur','focusMode','aperture','dapple','vibrance','contactAO','sunShafts'].map(k=>[k,studioHost.getAtmosphere()[k]]))))
      break
    case 'quality':settings.quality=value;localStorage.setItem('olu.quality',value);resize();break
    case 'audio':sound.setChannel(...value);break
    case 'defaults':sound.resetChannels();show('pause');break
    case 'speed':settings.speed=Number(value);break
    case 'fly':settings.fly=!!value;motor.setFlyMode(settings.fly);break
    case 'time':phase=Number(value);break
    case 'unlock':state.unlockAllOverride=!!value
      if(!permitted(state,chart,motor.position.x,motor.position.z))loadIsland()
      show('tools');break
    case 'reset':resetDiscovery(state);loadIsland();show('tools');persist();break
    case 'exp':case 'level':
      addExp(state,action==='level'?expForLevel(state.level):100)
      dress();hero.play("Victory_LevelUp");persist();show('tools');ui.toast('Level '+state.level);break
    case 'sample':addItem(state,makeGear(SLOTS[Math.floor(Math.random()*8)],state.level,'epic'));persist();ui.toast('Epic gear added');break
    case 'travel':travel(value);break
    case 'cast':if(!aboard&&mode==='play')combat.cast(value);break
    case 'interact':interact();break
    case 'dash':dash();break
    case 'studio':if(mode==='tools')show('play');toggleStudio();break
  }
}
function nearest(){
  if(room)return room.nearest()
  if(seat)return {action:'stand',label:'Stand up',target:seat}
  const p=motor.position
  for(const c of world.cargo)if(c.chest.visible&&c.raft===!!aboard&&Math.hypot(c.x-p.x,c.z-p.z)<(aboard?6.7:3.25))
    return {target:c,label:'Recover supplies',action:'salvage'}
  if(aboard)return {target:p,action:'board',label:''}
  let best=null,dist=3.3
  function consider(target,label,action){
    if(Math.abs(p.x-target.x)>dist||Math.abs(p.z-target.z)>dist)return
    const d=Math.hypot(p.x-target.x,p.z-target.z,p.y-chart.height(target.x,target.z))
    if(d<dist){best={target,label,action};dist=d}
  }
  for(const s of chart.stones)if(!state.discovered.includes(s.zone))consider(s,'Activate Waystone','stone')
  for(const ferry of chart.ferries){
    const zone=ZONES.find(z=>z.id===ferry.zone)
    if(isAccessible(state,zone.island,ferry.zone))consider(ferry,'Sail to '+zone.name,'sail')
  }
  for(const portal of chart.portals)consider(portal,'Enter Dungeon','portal')
  for(const tree of nearby(world.trees,p.x,p.z))if(!tree.source.felled&&Math.abs(tree.x-p.x)<dist&&Math.abs(tree.z-p.z)<dist)consider(tree,'Chop','tree')
  for(const s of world.villagers.sites)consider(s,'Talk to '+s.name,'talk')
  for(const s of world.living.sites)if(s.id==='picnic_tea_blanket'||s.id==='fallen_maple_bench')consider(s,'Sit down','sit')
  if(best&& (best.action!=='sail'||dist<2.2))return best
  for(const b of boats)if(canBoard(p,b)&&navigable(chart,state,world.obstacles,b.x,b.z))
    return {target:b,label:'Board boat',action:'board'}
  if(best)return best
  if(t>nextCall){
    nextCall=t+.34
    callSpot=p.y>=0&&p.y<2.6?berth(chart,state,world.obstacles,p):null
  }
  if(canBoard(p,callSpot))return {target:callSpot,label:'Call Boat',action:'call'}
  return null
}
function interact(){
  const hit=nearest()
  if(!hit)return
  if(room){
    if(hit.action==='exit')exitRoom()
    else room.interact(hit.action)
    return
  }
  if(hit.action==='talk'){
    conversation=hit.target;conversationEnd=t+4.5
    ui.dialogue(conversation)
    return
  }
  if(hit.action==='stand'){seat=null;hero.reset();return}
  if(hit.action==='sit'){
    seat=hit.target;conversation=null
    hero.reset()
    return
  }
  if(hit.action==='salvage'){
    hit.target.chest.visible=false
    state.salvaged.push(hit.target.id)
    addMaterial(state,'wood_log',3)
    ui.feed('+3 Wood logs')
    sound.collect(2)
    persist()
    return
  }
  if(['board','call'].includes(hit.action))return board(hit)
  if(hit.action==='portal'){
    selected=DUNGEONS.find(d=>d.id===hit.target.zone)
    show('dungeon')
    return
  }
  if(hit.action==='tree'&&harvest(state,hit.target)){
    hero.play("Chop_Tree")
    world.chop(hit.target)
    sound.playSurfaceStep('wood',hit.target,1)
    ui.feed('+1 Wood log')
  }else if(hit.action==='stone'){
    hero.play('Interact')
    if(discoverZone(state,hit.target.zone)){
      ui.toast(ZONES.find(z=>z.id===hit.target.zone).name+' discovered')
      sound.collect(2)
    }
    else ui.toast('Waystone attuned')
  }else if(hit.action==='sail')travel(hit.target.zone)
  persist()
}
let dashUntil=0
function dash(){if(!aboard&&t>dashUntil+1){dashUntil=t+.22;hero.play("Dodge_Dash")}}
function togglePhoto(){
  if(!started||mode!=='play')return
  photoMode=!photoMode
  if(photoMode)document.exitPointerLock?.()
  studioHost.setStudioCamera({hudHidden:photoMode})
  ui.photo(photoMode,phase,studioHost.getAtmosphere())
}
function keydown(e){
  const k=e.code
  if(k==='F8'&&!e.repeat&&started){
    e.preventDefault()
    togglePhoto()
    return
  }
  if(photoMode){if(k==='Escape')togglePhoto();return}
  if(k==='F9'){
    e.preventDefault()
    if(!e.repeat)toggleStudio()
    return
  }
  if(studioApi?.isOpen())return
  ctrl.onKeyDown(k,e.repeat)
  if(k==='Escape'){
    if(!e.repeat)show(!started?'title':mode==='play'?'pause':'play')
    return
  }
  if(!started||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input[type=text]'))return
  if(k==='Tab'||k==='Space')e.preventDefault()
  if(e.repeat)return
  if(k === 'KeyX')show(mode==='tools'?'play':'tools')
  else if(k==='KeyC'||k==='KeyI')show(mode==='gear'?'play':'gear')
  else if(k==='KeyM'||k==='Tab'){
    show(mode==='map'?'play':'map')
  }else if(mode==='play'){
    keys.add(k)
    if(aboard){if(k==='KeyE')interact();return}
    if(/^Digit[1-6]$/.test(k)||k==='KeyQ')combat.cast(k==='KeyQ'?5:Number(k.slice(-1))-1)
    if(k==='Space')jump=true
    if(k==='KeyE')interact()
    if(k.startsWith('Shift'))dash()
  }
}
function lock(){
  cursor=false
  canvas.requestPointerLock?.()?.catch(()=>{cursor=true})
}
window.addEventListener('keydown',keydown)
window.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(ctrl.onKeyUp(e.code)&&mode==='play'&&!studioApi?.isOpen()){
    if(cursor)lock()
    else{cursor=true;document.exitPointerLock?.()}
  }
})
document.addEventListener('pointerlockchange',()=>cursor=document.pointerLockElement!==canvas)
canvas.onpointerdown=e=>{if(mode==='play'&&!studioApi?.isOpen()&&!cursor&&!document.pointerLockElement)lock()}
document.addEventListener('mousemove',e=>{
  if(e.target.closest?.('#ui')||mode!=='play'||studioHost.isGizmoDragging()||(cursor&&!(e.buttons&1)))return
  view.yaw+=e.movementX*.003
  view.pitch=T.MathUtils.clamp(view.pitch+e.movementY*.003,-.68,1.35)
})
canvas.onwheel=e=>{if(mode==='play'&&!studioApi?.isOpen())view.zoom=T.MathUtils.clamp(view.zoom+.006*e.deltaY,2.7,14)}
window.onblur=()=>{ctrl.reset();keys.clear();persist()}
window.onpagehide=persist
window.onresize=resize
let barrier=0
function move(dt){
  const has=k=>Number(keys.has(k))
  if(seat||conversation){
    if(has('KeyW')||has('KeyA')||has('KeyS')||has('KeyD')||jump){
      seat=conversation=null
      hero.reset()
    }else if(seat)return
  }
  if(aboard)return sail(dt,has)
  const surge=dashUntil>t&&!motor.flyMode
  motor.speedMult=settings.speed*attributes.moveSpeed/5.2*(surge?2:1)
  const oldX=motor.position.x,oldZ=motor.position.z
  const {jumped,opened,landed}=motor.advance(dt,{
    forward:surge?1:has('KeyW')-has('KeyS'),side:has('KeyD')-has('KeyA'),
    fast:has('ShiftLeft')||has('ShiftRight'),glide:has('Space'),flyDown:has('KeyZ')||has('KeyF'),jump
  },view.yaw)
  jump=false
  if(jumped){sound.jump();hero.play("Jump_Start")}
  if(opened)sound.glide()
  if(landed)sound.land(motor.position.y<0)
  if(room){contain(motor.position);return}
  const locked=chart.blocked(state,motor.position.x,motor.position.z)
  if(locked){
    const p=motor.position
    const x=oldX+1.2*(oldX-p.x),z=oldZ+1.2*(oldZ-p.z)
    if(permitted(state,chart,x,z)){p.x=x;p.z=z}
    else {p.x=oldX;p.z=oldZ}
    if(t>barrier){barrier=t+3;ui.toast(warning(locked))}
  }
  state.island=chart.cell(motor.position.x,motor.position.z)?.zone.island??0
}

function tickFrame({dt}){
  t+=dt
  const playing=mode==='play',p=motor.position,top=!!map
  map?.update(dt)
  beacon.visible=!!waypoint&&!top&&!room
  const desired=top||distance.unlimited?10000:distance.range
  horizon.value=top||desired===10000||horizon.value>2400?desired:T.MathUtils.damp(horizon.value,desired,13,dt)
  if(Math.abs(desired-horizon.value)<.5)horizon.value=desired
  if(camera.far!==horizon.value){camera.far=horizon.value;camera.updateProjectionMatrix()}
  contacts.drawShadows=distance.shadows*2
  if(playing&&!studioApi?.isOpen()){
    if(!combat.paused)move(dt)
    combat.update(dt,motor)
    if(room&&!combat.paused){
      room.update(dt)
      if(state.hp<=0){exitRoom(true);return}
    }
  }
  contacts.begin(p)
  contacts.lampCenter=p
  if(started){
    contacts.dry.add(p.x,p.y,p.z)
    if(p.y<0)contacts.wet.add(p.x,0,p.z,.25+motor.speed*.08)
  }
  if(room){day=.42;lampPool.clear()}
  else{
    const near=chart.parts[chart.cell(p.x,p.z)?.zone.island]??chart.closest(p.x,p.z)
    sky.uniforms.biome.value=near.id
    sky.uniforms.influence.value=1-T.MathUtils.smoothstep(near.distance(p.x,p.z),0,315)
    const activePhase=studioTimeOfDay!==null?((studioTimeOfDay-6)/24+1)%1:phase
    const altitude=studioHost.isStudioCameraActive()?T.MathUtils.smoothstep(camera.position.y,160,850):0
    day=sky.update(t,activePhase,p,top?1:altitude)
    if(top||distance.unlimited){
      scene.fog.near=top?4000:900+distance.clarity*3600
      scene.fog.far=top?14000:8200+distance.clarity*4000
    }else{
      scene.fog.near=horizon.value*(.08+distance.clarity*.21)
      scene.fog.far=horizon.value/Math.max(1,sky.uniforms.fogDensityMult.value)
    }
    world.update(t,dt,day,map?.focus??p)

    fog(t,dt,day)
    boatFrame()
    ambient?.update(t,dt,day,p)

  }
  shade.visible=started&&motor.grounded&&p.y>=0
  shade.position.set(p.x,p.y+.027,p.z)
  hero.root.visible=mode!=='create'
  hero.root.position.copy(p)
  hero.root.rotation.set(0,started?-motor.heading:Math.PI+.18,0)
  if(started&&!aboard&&!room&&!seat&&motor.grounded&&!motor.swimming){
    const dx=chart.height(p.x+.5,p.z)-chart.height(p.x-.5,p.z)
    const dz=chart.height(p.x,p.z+.5)-chart.height(p.x,p.z-.5)
    if(Math.hypot(dx,dz)<.5)alignSlope(hero.root,-motor.heading,dx,dz)
  }
  if(aboard){
    hero.root.rotation.copy(aboard.mesh.rotation)
    hero.root.position.y=aboard.mesh.position.y+.23
  }
  if(seat){
    const bench=seat.id==='fallen_maple_bench'
    hero.root.position.set(seat.x+(bench?0:.987),seat.y+(bench?.43:.039),seat.z-(bench?0:.4))
    hero.root.rotation.y=seat.yaw+Math.PI+(bench?0:.1)
    shade.visible=false
  }
  hero.update(t,combat.paused?0:dt,playing?motor.speed:0,motor.grounded,motor.vy,motor.swimming,motor.gliding,!!room,!!aboard,seat?.id)
  if(!room){
    const lampFocus=studioHost.isStudioCameraActive()
      ? screenPoint.set(0,0,-1).applyQuaternion(camera.quaternion).multiplyScalar(14).add(camera.position)
      : p
    lampPool.update(contacts.lamps,lampFocus,day,t,hero.root.visible?hero.lantern():null,!top)
  }
  if(!started&&!studioHost.isStudioCameraActive()){
    camera.position.set(-1.45+.9*Math.sin(t*.13),p.y+1.38+.18*Math.sin(t*.17),p.z+3.4)
    camera.lookAt(p.x-1.7,p.y+.94,p.z)
  }else if(!top&&!studioHost.isStudioCameraActive()){
    view.update(motor,dt,1,t,false)
    if(studioApi?.isOpen()){
      const stFov=studioHost.getStudioCamera().fov
      if(Math.abs(camera.fov-stFov)>0.01){camera.fov=stFov;camera.updateProjectionMatrix()}
    }
  }
  sound.update(t,day,started?motor:null,view.yaw,null,p=>room?'stone':p.y<0?'water':p.y<.9?'sand':p.y>chart.height(p.x,p.z)+.02?'stone':'grass',chart.height,sky.uniforms.dusk.value)
  const space=room?.scene??scene
  if(playing)combat.lens(dt,t,space,studioHost.isStudioCameraActive())
  if(!room)world.terrain.update(map?.focus??p,camera)
  if(t>conversationEnd)conversation=null
  const subject=seat||conversation
  if(subject&&!top&&!room&&!studioHost.isStudioCameraActive()){
    const {x,y,z}=subject
    const bench=seat?.id==='fallen_maple_bench'
    const yaw=seat?seat.yaw+.65:Math.atan2(p.x-x,p.z-z)+.78
    camera.position.set(x+3*Math.sin(yaw),y+1.43,z+3*Math.cos(yaw))
    camera.lookAt(x+(seat&&!bench?.42:0),y+(bench?.97:.6),z)
  }
  // Measure along the optical axis. A wall pushing the gameplay camera
  // closer must never trigger portrait mode.
  film.uniforms.portrait.value=!top&&!room&&(photoMode||!!subject)
  film.uniforms.subjectDepth.value=0
  if(film.uniforms.portrait.value&&!studioHost.isStudioCameraActive()){
    camera.updateMatrixWorld()
    const target=subject||p
    screenPoint.set(target.x,target.y+(subject ? .6 : 1.35),target.z)
    film.uniforms.subjectDepth.value=-screenPoint.applyMatrix4(camera.matrixWorldInverse).z
  }
  film.draw(space,camera,day,!!room)
  if(turn?.c.isConnected)showcase(dt)
  if(playing&&!hudHidden){
    prompt=nearest()
    if(prompt){
      const {x,z}=prompt.target
      screenPoint.set(x,(room||prompt.action==='board'||prompt.action==='call'?0:chart.height(x,z))+1.7,z).project(camera)
    }
    ui.prompt(!conversation&&prompt&&screenPoint.z<1?prompt.label:'',(screenPoint.x+1)*innerWidth/2,(1-screenPoint.y)*innerHeight/2)
  }
  if(t-stamp>.055){
    stamp=t
    if(playing||mode==='tools'){
      const zone=room?.run.dungeon??(aboard?{name:'Coastal waters'}:chart.cell(p.x,p.z)?.zone)??{name:'Open Sea'}
      const destination=room?room.chart.pins[0]:waypoint||
        chart.stones.find(s=>!state.discovered.includes(s.zone)&&!state.unlockAllOverride)||
        chart.pins.find(s=>s.zone===zone.id) || chart.ferries.at(-1)
      ui.update({state,position:p,waypoint:destination,region:zone.name+(!zone.id?'':zone.island?' · Lv '+zone.level+'–'+zone.maxLevel:' · Safe'),day,yaw:view.yaw,cooldowns,boss:room?.battle.boss})
    }
    if(room)room.mapPins()
    if(mini&&!hudHidden)mini.draw(room?.chart??chart,p,view.yaw,world.trees,t,room?null:waypoint)
  }
}
loadMender().then(make=>{
  makeHero=make
  resize()
  dress()
  loadIsland()
  studioHost.loadSavedDraft()
  // Submit only Haven before revealing the title. No full-scene compile here.
  show('title')
  tickFrame({dt:0})
  document.querySelector('#boot')?.remove()
  runtime.start(tickFrame)
})

function scheduleWarmup(owner){
  const queue=[5,1,2,3,4]
  const idle=window.requestIdleCallback?.bind(window)??(fn=>setTimeout(fn,80))
  const focus=new T.Vector3(),eye=camera.clone()
  // Limit each idle callback to a small list of material variants.
  let batches
  async function next(){
    if(owner!==world||!queue.length)return
    const id=queue[0]
    if(!batches){
      batches=[]
      const materials=new Set(),list=[]
      scene.traverse(o=>{
        if(!(o.isMesh||o.isPoints||o.isLine||o.isSprite)||materials.has(o.material))return
        materials.add(o.material)
        list.push(o)
      })
      while(list.length){
        // A shallow compile list keeps the live hierarchy in place.
        const batch=new T.Group()
        batch.children=list.splice(-192)
        batches.push(batch)
      }
    }
    if(batches.length){
      const start=performance.now()
      // Match the film pass. Compiling against the default framebuffer
      // produces a different shader variant and a sync link on first use.
      const previous=renderer.getRenderTarget()
      const target=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType})
      let pending
      try{
        if(film.enabled)renderer.setRenderTarget(target)
        pending=renderer.compileAsync(batches.pop(),eye,scene)
      }finally{
        renderer.setRenderTarget(previous)
        target.dispose()
      }
      performance.measure('olu.compile',{start})
      await pending
      idle(next,{timeout:250})
      return
    }
    if(room||!['title','create','pause','gear','tools'].includes(mode)){
      // Resume the queue when the next menu opens, even after a quick start.
      setTimeout(next,350)
      return
    }
    queue.shift()
    const {originX:x,originZ:z}=chart.parts[id]
    const start=performance.now()
    focus.set(x,chart.height(x,z),z)
    eye.position.set(x,focus.y+2.35,z+5.3)
    eye.lookAt(x,focus.y+1.27,z)
    // One offscreen pass at a time. Never move the player or the gameplay camera.
    const target=new T.WebGLRenderTarget(64,40,{type:T.HalfFloatType})
    const previous=renderer.getRenderTarget()
    try{
      contacts.begin(focus)
      owner.update(t,0,day,focus)
      owner.terrain.update(focus,eye)
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
    }finally{
      renderer.setRenderTarget(previous)
      target.dispose()
    }
    performance.measure('olu.warm.'+id,{start})
    if(queue.length)requestAnimationFrame(()=>idle(next,{timeout:250}))
  }
  owner.ready.then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>idle(next,{timeout:250}))))
}
