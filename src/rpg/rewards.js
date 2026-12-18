import * as T from 'three'
import {RARITIES,MATERIALS} from './config.js'
import {collectLoot} from './expedition.js'
import {rollLoot} from './loot.js'
import {radialTexture} from '../beacon.js'

const sparkColor=new T.Color(0x81faff)
const coinColor=new T.Color(0xffcc44)
const haloGold=new T.Color(0xffc463)
const shaftGold=new T.Color(0xffb24b)
const sparkGold=new T.Color(0xffe490)

// Pools are bounded by one full room plus the chest. All pickups in a
// bundle have one owner and commit their inventory transaction together.
export function rewards(group,dungeon,state,actor,ui,sound,onChange){
  const pickups=[],pickupPool=[],spark=radialTexture()
  const dot=new T.Object3D(),color=new T.Color(),target=new T.Vector3()
  const pool=(geo,mat,count)=>{
    const batch=new T.InstancedMesh(geo,mat,count)
    batch.frustumCulled=false
    batch.visible=false
    batch.count=0
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const colors=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    colors.setUsage(T.DynamicDrawUsage)
    batch.instanceColor=colors
    group.add(batch)
    return batch
  }
  const sparks=pool(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial(),320)
  const coins=pool(new T.LatheGeometry([[0,-.15],[.85,-.15],[.96,-.1],[1,0],[.96,.1],[.85,.15],[0,.15]].map(p=>new T.Vector2(...p)),20),
    new T.MeshStandardMaterial({roughness:.28,metalness:.28,emissive:0xad5c05,emissiveIntensity:.45}),96)
  const shaftMat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
    vertexShader:`varying vec2 st;varying vec3 hue;
      void main(){st=uv;hue=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;varying vec3 hue;
      void main(){gl_FragColor=vec4(hue*1.7,(1.-st.y)*(1.-st.y)*(.38+.22*cos(st.x*50.27)));}`
  })
  const shafts=pool(new T.CylinderGeometry(1,.54,1,24,1,true),shaftMat,18)
  const halos=pool(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:spark,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),18)
  const batches=[sparks,coins,shafts,halos]
  let celebration=0
  function token(batch,x,y,z,w,h,d,spin,hue){
    if(batch.count>=batch.instanceMatrix.count)return
    dot.position.set(x,y,z)
    dot.rotation.set(batch===coins?1.4:0,spin,0,'YXZ')
    dot.scale.set(w,h,d)
    dot.updateMatrix()
    const k=batch.count++
    batch.setMatrixAt(k,dot.matrix)
    const c=hue.isColor?hue:color.set(hue),ci=k*3,ca=batch.instanceColor.array
    ca[ci]=c.r;ca[ci+1]=c.g;ca[ci+2]=c.b
  }
  function drop(position,tier){
    const loot=rollLoot(dungeon.level,tier)
    const pick=pickupPool.pop()||{position:new T.Vector3(),loot:null,age:0,hue:0}
    pick.position.copy(position)
    pick.loot=loot
    pick.age=0
    pick.hue=RARITIES[loot.items[0]?.rarity]||0xf6be61
    pickups.push(pick)
    sound.select()
  }
  function grant(i){
    const pick=pickups.splice(i,1)[0]
    const loot=pick.loot
    pick.loot=null
    pickupPool.push(pick)
    const levels=collectLoot(state,loot)
    ui.feed('+'+loot.exp+' EXP   ·   +'+loot.gold+' gold')
    for(const [key,n] of Object.entries(loot.materials))ui.feed('+'+n+' '+MATERIALS[key])
    for(const item of loot.items)ui.feed(item.rarity+' · '+item.name)
    sound.collect(Math.min(7,loot.items.length+1))
    if(levels.length){
      ui.toast('Level '+state.level+'   ·   Storm Mender')
      celebration=2.2
      sound.win()
    }
    onChange(levels.length>0)
  }
  function nearby(){
    return pickups.find(p=>p.position.distanceToSquared(actor.position)<10)
  }
  function update(dt,t){
    for(const b of batches)b.count=0
    for(let i=pickups.length-1;i>=0;i--){
      const pick=pickups[i],p=pick.position,a=pick.age+=dt
      target.copy(actor.position);target.y+=.74
      const r=p.distanceTo(target)
      if(a>.68&&(a>2.15||r<6)){
        p.lerp(target,1-Math.exp(-dt*6.5))
        if(r<.55){grant(i);continue}
      }
      const {x,z}=p,y=Math.max(.09,p.y)+.32+.54*Math.max(0,Math.sin(Math.min(Math.PI,a*5)))
      token(halos,x,.04,z,2.6,1,2.6,0,pick.hue)
      if(pick.loot.items.length)token(shafts,x,y+1.34,z,.15,3.3,.15,t,pick.hue)
      for(let j=0;j<6;j++){
        const phi=t*2+j*2.4,u=Math.sin(phi)*.39,v=Math.cos(phi)*.39
        token(sparks,x+u,y+.41+Math.sin(phi*3)*.27,z+v,.071,.096,.071,t,sparkColor)
        token(coins,x-u,y+Math.sin(phi*2)*.16,z-v,.127,.127,.127,phi,coinColor)
      }
    }
    if(celebration>0){
      celebration=Math.max(0,celebration-dt)
      const {x,y,z}=actor.position
      const k=Math.sin(Math.PI*celebration/2.2)
      token(halos,x,y+.03,z,5*k,1,5*k,0,haloGold)
      token(shafts,x,y+3,z,k*.94,6,.94*k,t,shaftGold)
      for(let j=0;j<92;j++){
        const a=t*2.1+j*2.4,r=.49+.83*Math.sin(j)**2
        token(sparks,x+r*Math.sin(a),y+((t+j*.74)%1.5)*2.65,z+r*Math.cos(a),.033*k,.096*k,.033*k,t,sparkGold)
      }
    }
    for(const b of batches){
      b.visible=b.count>0
      if(b.count){
        b.instanceMatrix.needsUpdate=true
        if(b.instanceColor)b.instanceColor.needsUpdate=true
      }
    }
  }
  return {drop,update,nearby,grab(){const p=nearby();if(p)grant(pickups.indexOf(p))},
    settle(){while(pickups.length)grant(0);for(const b of batches){b.count=0;b.visible=false}}}
}
