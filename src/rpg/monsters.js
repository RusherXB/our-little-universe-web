import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'

const spirits=['sprite','imp','wisp','golem','guardian']
const dyes=[0,0x91dfa1,0xff8c51,0x51cce5,0xe2faff,0xc498ff]
const lights=[0,0xfde981,0xffb24f,0x7af7ee,0x79cfff,0xeaacff]
const sizes=[1,1,.96,1.03,1.06,1.11]

let factory
export function loadMonsters(){
  if(!factory){
    const loader=new GLTFLoader()
    factory=Promise.all(spirits.map(name=>loader.loadAsync('./models/'+name+'.glb')))
      .then(models=>(type,island)=>instantiate(models[spirits.indexOf(type)],island,type==='guardian'))
      .catch(error=>{factory=null;throw error})
  }
  return factory
}

function instantiate(asset,island,guardian){
  const root=clone(asset.scene)
  const mixer=new T.AnimationMixer(root)
  const clips=new Map(asset.animations.map(c=>[c.name,mixer.clipAction(c)]))
  const surfaces=[]
  const fade={value:0}
  root.scale.setScalar(sizes[island]*(guardian?1.58:1))
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    mesh.castShadow=mesh.receiveShadow=true
    const m=mesh.material=mesh.material.clone()
    if(m.name==='Petals')m.color.set(dyes[island])
    if(m.name==='Heartstone'){
      m.color.set(lights[island])
      m.emissive.set(lights[island])
    }
    m.onBeforeCompile=shader=>{
      shader.uniforms.fade=fade
      shader.fragmentShader='uniform float fade;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if(fade>0.){
           float spark=fract(52.982*fract(dot(floor(gl_FragCoord.xy*.37),vec2(.06711,.00583))));
           if(spark<fade)discard;
           outgoingLight+=vec3(1.,.66,.28)*(1.-smoothstep(fade,fade+.18,spark));
         }
         #include <opaque_fragment>`)
    }
    surfaces.push(m)
  })
  let active,name,age=0
  function play(next){
    if(name==='Defeat'||(name===next&&next!=='Hurt'))return
    if((name==='Hurt'&&age<.21||name==='Attack'&&age<.36)&&(next==='Idle'||next==='Chase'))return
    const action=clips.get(next)
    if(!action)throw new RangeError('Unknown monster action '+next)
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1)
    const repeats=next==='Idle'||next==='Chase'
    if(!repeats){
      action.setLoop(T.LoopOnce,1)
      action.clampWhenFinished=true
    }
    if(next==='Idle')action.time=Math.random()*action.getClip().duration
    if(active&&active!==action)active.crossFadeTo(action,next==='Hurt'?.048:.105,false)
    action.play()
    name=next
    active=action
    age=0
  }
  function update(dt){
    age+=dt
    mixer.update(dt)
    const dead=name==='Defeat'
    const flash=name==='Hurt'?Math.max(0,1-age*5):dead?Math.max(0,1-age*2):0
    const charge=name==='Telegraph'?Math.min(1,age*1.4):0
    for(const m of surfaces){
      if(m.name==='Heartstone'){
        m.emissiveIntensity=1.15+charge*1.8+flash
      }else{
        m.emissive.setRGB(flash+.32*charge,.65*flash+.045*charge,.4*flash+.023*charge)
      }
    }
    if(dead){
      fade.value=T.MathUtils.smoothstep(age,.22,.75)
      if(age>.44)root.traverse(m=>{m.castShadow=false})
      if(age>=.75)root.visible=false
    }
  }
  play('Idle')
  return {root,play,update}
}
