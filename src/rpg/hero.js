import * as T from 'three'
import {loadLiving} from '../world/creatures.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {SLOTS,RARITIES} from './config.js'

const speedOf={Walk:1.8,Run:5.2,Sprint:9,Swim_Move:3.9}

export async function loadMender(){
  const asset=await loadLiving('hero_zael_chibi')
  // Blender starts each take at frame one. Align its first key with mixer time zero.
  for(const clip of asset.animations){
    for(const track of clip.tracks){
      const start=track.times[0]
      for(let i=0;i<track.times.length;i++)track.times[i]-=start
    }
    clip.resetDuration()
  }
  return function make(){
    const root=new T.Group(),model=clone(asset.scene)
    model.rotation.y=Math.PI
    root.add(model)
    const mixer=new T.AnimationMixer(model)
    const actions=new Map(asset.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
    const gear={}
    for(const slot of SLOTS)gear[slot]=model.getObjectByName('Gear_'+slot)
    const axe=model.getObjectByName('Axe')
    model.traverse(o=>{
      if(!o.isMesh)return
      o.castShadow=true
      o.receiveShadow=true
      o.frustumCulled=false
      o.material=o.material.clone()
      if(o.material.name==='Skin'){
        o.material.emissive.setRGB(.14,.073,.043)
      }
      o.userData.base=o.material.color.clone()
      o.userData.emission=o.material.emissive.clone()
    })
    const tuft=model.getObjectByName('Hair_Tuft'),scarf=model.getObjectByName('Scarf_2')
    const pane=model.getObjectByName('Lantern'),light=new T.Vector3()
    const lantern=()=>gear.secondary?.visible?pane.getWorldPosition(light):null
    let current,remaining=0,active='',weapon=true,air=false
    function apply(state){
      for(const slot of SLOTS){
        if(!gear[slot])continue
        const item=state.items.find(i=>i.uid===state.equipment[slot])
        gear[slot].visible=!!item
        if(slot==='weapon')weapon=!!item
        gear[slot].traverse(o=>{
          if(!o.isMesh)return
          const m=o.material
          m.color.copy(o.userData.base)
          m.emissive.copy(o.userData.emission)
          if(item&&item.rarity!=='common'){
            const tint=new T.Color(RARITIES[item.rarity])
            m.color.lerp(tint,/Spark|Gold/.test(m.name)?.86:.2)
            if(/Spark/.test(m.name))m.emissive.copy(tint)
          }
        })
      }
      model.traverse(o=>{
        if(!o.isMesh)return
        const key=o.material.name.toLowerCase()
        if(Object.hasOwn(state.appearance,key))o.material.color.set(state.appearance[key])
      })
    }
    function play(name,once=true){
      const next=actions.get(name)
      if(!next||(!once&&current===next))return
      next.reset()
      next.setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
      next.clampWhenFinished=once
      next.setEffectiveWeight(1).setEffectiveTimeScale(1).play()
      if(current&&current!==next)current.crossFadeTo(next,.16,false)
      current=next
      active=name
      remaining=once?next.getClip().duration-.075:0
    }
    function update(t,dt,speed,grounded,vy,swimming,gliding,combat=false,boat=false){
      remaining-=dt
      if(air&&grounded&&remaining<=0)play('Land_Soft')
      air=!grounded&&!swimming&&!boat
      if(remaining<=0){
        const idle=combat?'Idle_CombatReady':'Idle_Calm'
        play(boat?'Boat':gliding?'Glide':swimming?(speed>.4?'Swim_Move':'Swim_Idle'):
          air?(vy<-.8?'Fall':'Jump_Air'):speed<.24?idle:speed<2.8?'Walk':speed<6.4?'Run':'Sprint',false)
      }
      if(speedOf[active])current.timeScale=T.MathUtils.clamp(speed/speedOf[active],.2,3.5)
      if(axe)axe.visible=active==='Chop_Tree'
      if(gear.weapon)gear.weapon.visible=weapon&&active!=='Chop_Tree'
      mixer.update(dt)
      const flutter=(1+Math.min(speed,9)*.22)*Math.sin(t*3.7+.4*Math.sin(t))
      tuft.rotation.z=.042*flutter
      scarf.rotation.y=.09*flutter
    }
    function reset(){
      mixer.stopAllAction()
      current=null
      air=false
      play('Idle_Calm',false)
      mixer.update(0)
    }
    reset()
    return {root,lantern,apply,update,reset,play,model,mixer,actions}
  }
}
