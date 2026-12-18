import * as T from 'three'
import { SKILLS } from './config.js'
import { createStormArt } from './stormArt.js'

const { sin, cos, round } = Math
const living = a => a.hp > 0
const nearby = (group, p, r) => group.filter(a => living(a) && a.position.distanceToSquared(p) <= r*r)

function closest(group, p, r, seen=[]) {
  let result, best = r*r
  for(const actor of group){
    if(!living(actor) || seen.includes(actor)) continue
    const d = actor.position.distanceToSquared(p)
    if(d <= best){ best=d; result=actor }
  }
  return result
}

// All targeting is evaluated in metres. A field stays where it was invoked,
// while an ally's shield or regenerative aura follows that ally.
export function createSkills(scene, events, random=Math.random){
  const art=createStormArt(scene)
  const cooldowns=SKILLS.map(()=>0)
  const active=[]
  let ultimate=0
  function cast(index, allies, enemies){
    const s=SKILLS[index], caster=allies[0]
    if(!s || !caster || !living(caster) || cooldowns[index]>0 || !(caster.mp>=s.mp)) return false
    const p=caster.position.clone(), heading=caster.heading||0
    const aim=closest(enemies,p,s.range)
    const center=s.range ? aim?.position.clone() || p.clone().addScaledVector(
      new T.Vector3(sin(heading),0,-cos(heading)),7) : p
    const chain=[]
    if(index===0){
      for(let target=aim;target && chain.length<s.chains;){
        chain.push(target)
        target=closest(enemies,target.position,s.radius,chain)
      }
    }
    caster.mp-=s.mp
    cooldowns[index]=s.cooldown
    active.push({index,s,p,center,heading,chain,stats:{...caster.stats},age:0,ticks:0,
      life:[.92,1.35,4.21,4.5,7,2.66][index],recipients:[]})
    events.animate('Cast_'+s.id)
    events.sound(index,caster.position)
    if(index===4){
      const f=active.at(-1)
      f.recipients=nearby(allies,p,s.radius)
      for(const a of f.recipients)a.shield=round(f.stats.healPower*s.shield)
    }
    return true
  }
  function damage(f,a,push=0){
    if(!living(a))return
    const crit=random()<f.stats.critRate
    const value=round(f.stats.electricAtk*f.s.attack*(crit?f.stats.critMult:1))
    events.hit(a,value,crit,push)
  }
  function mend(f,strength){
    for(const a of f.recipients)if(living(a)) events.heal(a,round(strength*f.stats.healPower))
  }
  function update(dt,allies,enemies){
    for(let i=0;i<cooldowns.length;i++){
      cooldowns[i]=cooldowns[i]-dt<1e-7?0:cooldowns[i]-dt
    }
    art.begin()
    ultimate=0
    for(let i=active.length-1;i>=0;i--){
      const f=active[i],{s,p,center,index,chain}=f
      const a=f.age+=dt
      if(index===0){
        while(f.ticks<chain.length && a>=.2+f.ticks*.06)damage(f,chain[f.ticks++])
      }
      if(index===1 && a>=.28 && !f.ticks){
        f.ticks=1
        for(const e of nearby(enemies,p,s.radius))damage(f,e,1.65)
        events.impact(45,.08)
      }
      if(index===2){
        while(f.ticks<=s.duration && a>=.2+f.ticks){
          if(!f.ticks)f.recipients=nearby(allies,p,s.radius)
          mend(f,f.ticks++ ? s.regen : s.heal)
        }
      }
      if(index===3){
        while(f.ticks*s.interval<s.duration && a>=.15+f.ticks*s.interval){
          for(const e of nearby(enemies,center,s.radius))damage(f,e)
          f.ticks++
        }
      }
      if(index===4){
        while(f.ticks<s.duration && a>=1+f.ticks){
          f.ticks++
          mend(f,s.regen)
          for(const e of enemies){
            const ally=f.recipients.find(u=>living(u)&&u.shield>0&&u.position.distanceToSquared(e.position)<=2.2**2)
            if(ally)damage(f,e,.45)
          }
        }
        if(a>=s.duration)for(const u of f.recipients)u.shield=0
      }
      if(index===5){
        ultimate=Math.min(1,a*2,Math.max(0,(f.life-a)*.95))
        if(a>=.88 && !f.ticks){
          f.ticks=1
          f.recipients=nearby(allies,p,s.radius)
          mend(f,s.heal)
          for(const e of nearby(enemies,p,s.radius))damage(f,e,2.35)
          events.impact(60,.17)
        }
      }
      if(a>=f.life)active.splice(i,1)
      else art.draw(f,enemies)
    }
    art.end()
  }
  function clear(){
    for(const f of active)if(f.index===4)for(const a of f.recipients)a.shield=0
    active.length=0
    ultimate=0
    art.begin()
    art.end()
  }
  return {cast,update,cooldowns,clear,get ultimate(){return ultimate}}
}
