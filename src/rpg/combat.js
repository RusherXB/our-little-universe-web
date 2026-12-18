import * as T from 'three'
import {createSkills} from './skills.js'
import {prop} from '../world/gardens.js'

export function practice(group,point,obstacles){
  return [-1,0,1].map(i=>{
    const x=point.x+i*2.75,z=point.z-Math.abs(i)*1.5
    const root=prop(group,'training_dummy',x,2.1,z,-i*.35,i?.85:1)
    obstacles.push({x,z,r:.52,top:4.1})
    return {root,position:root.position,hp:Infinity,hit:0}
  })
}
export function createCombat(scene,state,sound,ui,camera){
  const ally={get hp(){return state.hp},get mp(){return state.mp},set mp(v){state.mp=v},shield:0}
  const allies=[ally]
  const floats=[]
  let enemies=[],hero,shake=0,stop=0
  const pt=new T.Vector3()
  function number(actor,value,color){
    const el=document.createElement('b')
    el.style.cssText='position:fixed;pointer-events:none;text-shadow:0 2px 4px #092036,0 0 6px #152234a6;font:bold 25px Georgia;color:'+color
    document.body.append(el)
    el.textContent=value
    floats.push({el,age:0,x:Math.random()*64-32,actor})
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
      for(const f of floats)f.el.remove()
      floats.length=0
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
  function lens(dt,time,space=scene){
    const u=skills.ultimate
    if(u>0){
      camera.translateZ(3*u)
      camera.position.y+=u*1.23
      space.fog?.color.lerp(new T.Color(0x7368ae),u*.47)
    }
    camera.position.y+=shake*Math.sin(time*94)
    shake*=Math.exp(-13*dt)
    camera.updateMatrixWorld()
    for(let i=floats.length-1;i>=0;i--){
      const f=floats[i]
      f.age+=dt
      if(f.age>1.13){f.el.remove();floats.splice(i,1);continue}
      pt.copy(f.actor.position)
      pt.y+=2+f.age*.7
      pt.project(camera)
      f.el.style.opacity=pt.z>1?0:Math.min(1,(1.13-f.age)*3)
      f.el.style.left=(1+pt.x)*innerWidth/2+f.x+'px'
      f.el.style.top=(1-pt.y)*innerHeight/2+'px'
    }
  }
  return {ally,allies,bind,update,cast,lens,number,skills,get paused(){return stop>0}}
}
