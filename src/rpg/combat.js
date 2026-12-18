import * as T from 'three'
import {createSkills} from './skills.js'
import {prop} from '../world/gardens.js'

const ultFogColor=new T.Color(0x7368ae)
const MAX_FLOATS=48
const FLOAT_STYLE='position:fixed;left:0;top:0;z-index:1;pointer-events:none;will-change:transform,opacity;text-shadow:0 2px 4px #092036,0 0 6px #152234a6;font:bold 25px Georgia'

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
  const floats=[],floatPool=[]
  let enemies=[],hero,shake=0,stop=0
  const pt=new T.Vector3()
  function acquireFloat(){
    if(floatPool.length)return floatPool.pop()
    if(floats.length>=MAX_FLOATS){
      let oldest=0
      for(let i=1;i<floats.length;i++)if(floats[i].age>floats[oldest].age)oldest=i
      const f=floats[oldest]
      floats[oldest]=floats[floats.length-1]
      floats.pop()
      return f
    }
    const el=document.createElement('b')
    el.style.cssText=FLOAT_STYLE
    el.hidden=true
    document.body.append(el)
    return {el,age:0,x:0,actor:null,color:'',opacity:0}
  }
  function releaseFloat(f){
    f.el.hidden=true
    f.el.style.opacity='0'
    f.actor=null
    f.opacity=0
    floatPool.push(f)
  }
  function number(actor,value,color){
    if(typeof document==='undefined'||!actor)return
    const f=acquireFloat()
    f.age=0
    f.x=Math.random()*64-32
    f.actor=actor
    if(f.color!==color){f.color=color;f.el.style.color=color}
    f.el.textContent=value
    f.el.style.opacity='0'
    f.opacity=0
    f.el.hidden=false
    floats.push(f)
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
      while(floats.length)releaseFloat(floats.pop())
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
      space.fog?.color.lerp(ultFogColor,u*.47)
    }
    camera.position.y+=shake*Math.sin(time*94)
    shake*=Math.exp(-13*dt)
    camera.updateMatrixWorld()
    if(!floats.length)return
    const halfW=innerWidth*.5,halfH=innerHeight*.5
    for(let i=floats.length-1;i>=0;i--){
      const f=floats[i]
      f.age+=dt
      if(f.age>1.13||!f.actor){
        releaseFloat(f)
        floats[i]=floats[floats.length-1]
        floats.pop()
        continue
      }
      pt.copy(f.actor.position)
      pt.y+=2+f.age*.7
      pt.project(camera)
      const op=pt.z>1?0:Math.min(1,(1.13-f.age)*3)
      if(op!==f.opacity){f.opacity=op;f.el.style.opacity=op}
      if(op>0){
        const px=(1+pt.x)*halfW+f.x
        const py=(1-pt.y)*halfH
        f.el.style.transform=`translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`
      }
    }
  }
  return {ally,allies,bind,update,cast,lens,number,skills,get paused(){return stop>0}}
}
