import * as T from 'three'
import {arena} from '../world/arenas.js'
import {createBattle} from './battle.js'
import {rewards} from './rewards.js'
import {openReward,resolveDamage} from './expedition.js'
import {createMotor,createView} from '../motion.js'
import {createContacts} from '../quality.js'

const colors=[0,0x45816c,0x8d4936,0x266584,0x597daf,0x654583]
export function createRoom(run,makeMonster,context){
  const {state,hero,combat,ui,sound,camera,quality,changed}=context
  const {dungeon}=run
  const scene=new T.Scene()
  scene.userData.contacts=createContacts()
  scene.userData.contacts.quality=quality
  scene.background=new T.Color(colors[dungeon.island]).multiplyScalar(.32)
  scene.fog=new T.FogExp2(scene.background,.026)
  const key=new T.DirectionalLight(0xffdfb3,1.94)
  key.position.set(-9,23,8)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-21,right:21,bottom:-21,top:21,near:.4,far:59})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.setScalar(Math.min(quality.shadow,2048))
  key.shadow.normalBias=.009+.40*42/key.shadow.mapSize.x
  key.shadow.bias=-.00015
  const rim=new T.DirectionalLight(0x9ebfff,1.35)
  rim.position.set(7,6,-9)
  scene.add(key,rim,new T.HemisphereLight(0xd8f3ff,colors[dungeon.island],1.56))
  const visuals=arena(scene,dungeon)
  const floor=()=>0
  const motor=createMotor(floor,visuals.obstacles,()=>-10,()=>0)
  motor.reset(0,9)
  const view=createView(camera,floor,visuals.obstacles)
  view.reset(motor.position,0,.37,7.15)
  hero.reset(0,0)
  const drops=rewards(scene,dungeon,state,combat.ally,ui,sound,changed)
  combat.ally.position=motor.position
  const battle=createBattle(scene,dungeon,combat.ally,makeMonster,{
    wave:msg=>ui.toast(msg),
    hurt(raw){
      if(!state.hp)return
      const damage=resolveDamage(state,combat.ally,raw)
      combat.number(combat.ally,damage?'−'+damage:'Shield',damage?'#ff947d':'#89efff')
      if(damage){hero.play('Hit_React');sound.playSurfaceStep('stone',motor.position,1)}
    },
    drop:drops.drop,
    clear(){
      run.cleared=true
      visuals.reward()
      ui.toast('Guardian defeated · Chest unlocked')
      sound.collect(6)
    }
  })
  const chart={id:'room-'+dungeon.id,half:18,edges:[],zones:[dungeon],clouds:[],
    height:(x,z)=>Math.hypot(x,z)>16?-15:3,pins:[{x:0,z:13,icon:'✧'}]}
  let clock=0
  function update(dt){
    clock+=dt
    visuals.update(clock,dt,camera)
    battle.update(dt,camera)
    drops.update(dt,clock)
  }
  function nearest(){
    const p=motor.position
    if(run.cleared&&!run.opened&&Math.hypot(p.x,p.z)<3.5)
      return {target:{x:0,z:0},label:'Open Chest',action:'chest'}
    if(Math.hypot(p.x,p.z-13)<3.3)
      return {target:{x:0,z:13},label:run.cleared?'Return through portal':'Leave dungeon',action:'exit'}
    const item=drops.nearby()
    if(item)return {target:item.position,label:'Gather loot',action:'pickup'}
  }
  function interact(action){
    if(action==='pickup')drops.grab()
    if(action==='chest'&&openReward(run)){
      hero.play('Interact')
      visuals.open()
      drops.drop(new T.Vector3(0,.4,0),'elite')
      sound.collect(7)
    }
  }
  function mapPins(){
    chart.pins.length=1
    if(run.cleared&&!run.opened)chart.pins.push({x:0,z:0,icon:'▣'})
    for(const e of battle.enemies)if(e.hp>0)chart.pins.push({x:e.position.x,z:e.position.z,icon:'•',color:'#ff846d'})
  }
  return {scene,motor,view,chart,run,nearest,interact,battle,update,mapPins,settle:drops.settle}
}
