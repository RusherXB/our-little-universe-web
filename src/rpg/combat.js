import * as T from 'three'
import {createSkills} from './skills.js'
import {prop} from '../world/gardens.js'
import {overlay as defaultOverlay} from '../engine/overlay.js'

const ultFogColor=new T.Color(0x7368ae)

export function practice(group,point,obstacles){
  return [-1,0,1].map(i=>{
    const x=point.x+i*2.75,z=point.z-Math.abs(i)*1.5
    const root=prop(group,'training_dummy',x,2.1,z,-i*.35,i?.85:1)
    obstacles.push({x,z,r:.52,top:4.1})
    return {root,position:root.position,hp:Infinity,hit:0}
  })
}
export function createCombat(scene,state,sound,ui,camera,overlay=defaultOverlay){
  const ally={get hp(){return state.hp},get mp(){return state.mp},set mp(v){state.mp=v},shield:0}
  const allies=[ally]
  let enemies=[],hero,shake=0,stop=0
  function number(actor,value,color){
    if(!actor)return
    overlay.spawnFloat({actor,value,color})
  }
  const skills=createSkills(scene,{
    hit(enemy,amount,crit,push){
      if(enemy.damage)enemy.damage(amount,push)
      else enemy.hit=.42
      number(enemy,(crit?'✦ ':'')+amount,crit?'#ffdb73':'#93faff')
    },
    heal(a,amount){
      state.hp=Math.min(a.stats.maxHp,state.hp+amount)
      number(a,'+'+amount,'#82ffbd')
    },
    animate:name=>hero.play(name),
    sound:sound.cast,
    impact(ms,power){shake=power;stop=ms/1000}
  })
  function bind(player,motor,stats,foes){
    ally.stats=stats
    ally.position=motor.position
    hero=player
    if(foes){
      skills.clear()
      overlay.clear()
      enemies=foes
      ally.shield=0
    }
  }
  function cast(i){
    if(!skills.cast(i,allies,enemies))ui.toast(skills.cooldowns[i]>0?'Recharging':'Restoring mana')
  }
  function update(dt,motor){
    ally.heading=motor.heading
    state.mp=Math.min(ally.stats.maxMp,state.mp+dt*(6+ally.stats.maxMp*.026))
    skills.update(dt,allies,enemies)
    for(const enemy of enemies)if(!enemy.damage&&enemy.hit>0){
      enemy.hit=Math.max(0,enemy.hit-dt)
      enemy.root.rotation.x=-Math.sin(enemy.hit*23)*enemy.hit*.58
    }
    stop=Math.max(0,stop-dt)
  }
  function lens(dt,time,space=scene,fixedCamera=false){
    const u=skills.ultimate
    if(u>0){
      // A Studio camera persists between frames, unlike the gameplay follow camera.
      if(!fixedCamera){
        camera.translateZ(3*u)
        camera.position.y+=u*1.23
      }
      space.fog?.color.lerp(ultFogColor,u*.47)
    }
    if(!fixedCamera)camera.position.y+=shake*Math.sin(time*94)
    shake*=Math.exp(-13*dt)
    camera.updateMatrixWorld()
    overlay.update(dt,camera)
  }
  return {ally,allies,bind,update,cast,lens,number,skills,get paused(){return stop>0}}
}
