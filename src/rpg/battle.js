import * as T from 'three'

const ranks = {
  sprite:   { life: 1.15, harm: 7, speed: 2.1, reach: 1.35, radius: 1.9, tell: .88 },
  imp:      { life: 1.55, harm: 9, speed: 3.3, reach: 1.25, radius: 1.7, tell: .74 },
  wisp:     { life: 1.25, harm: 10, speed: 2.4, reach: 12, radius: 1.15, tell: .98 },
  golem:    { life: 3.5, harm: 16, speed: 1.68, reach: 2.8, radius: 3.7, tell: 1.15 },
  guardian: { life: 11, harm: 24, speed: 2.5, reach: 3.3, radius: 4.35, tell: 1.18 }
}
const guardians = ['', 'Orin, Keeper of Moss', 'Cinderheart', 'Admiral Nacre', 'The Winter King', 'Crown of Thunder']
const parties = [
  ['sprite','imp','sprite','wisp'],
  ['wisp','sprite','golem','imp','imp'],
  ['guardian']
]
const sparkColors = [0xffc961,0xa5ff8e,0xff863e,0x31ebef,0x99cfff,0xc499ff]
const projScreenMatrix = new T.Matrix4()
const frustum = new T.Frustum()

// The outer boundary is fixed at windup. The inner ring reaches it on the
// damage frame, so the visual and the dodge test have the same centre and clock.
function createWarnings(group) {
  const geo = new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
  const pool = []
  function acquire(){
    const spare = pool.pop()
    if(spare){
      spare.ring.visible=false
      spare.values.elapsed.value=0
      spare.values.ranged.value=0
      return spare
    }
    const values = { elapsed:{value:0}, ranged:{value:0} }
    const ring = new T.Mesh(geo, new T.ShaderMaterial({
      uniforms: values, transparent:true, depthWrite:false,
      vertexShader: `
        varying vec2 coord;
        void main(){
          coord = uv*2.-1.;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float elapsed,ranged;
        varying vec2 coord;
        void main(){
          float r=length(coord);
          float w=max(.01,fwidth(r));
          float tick=1.-smoothstep(.025,.025+w,abs(.91-r)+abs(sin(atan(coord.y,coord.x)*8.))*.12);
          float edge=smoothstep(.94-w,.96,r)+tick;
          float pulse=1.-smoothstep(.01,.025+w,abs(elapsed-r));
          vec3 dye=mix(vec3(1.7,.085,.06),vec3(1.3,.07,.58),ranged);
          float glow=min(1.,edge+pulse);
          gl_FragColor=vec4(dye+vec3(.63,.45,.1)*glow,
            (1.-smoothstep(1.-w,1.,r))*min(1.,.14+.21*elapsed+.72*glow));
          #include <colorspace_fragment>
        }`
    }))
    ring.visible=false
    group.add(ring)
    return {ring,values}
  }
  function release(w){
    if(!w)return
    w.ring.visible=false
    w.values.elapsed.value=0
    w.values.ranged.value=0
    pool.push(w)
  }
  function clear(){
    for(const w of pool)w.ring.visible=false
  }
  return {acquire,release,clear}
}

function starbursts(group,island) {
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),240)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const colors=new T.InstancedBufferAttribute(new Float32Array(240*3),3)
  colors.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor=colors
  group.add(mesh)
  const helper=new T.Object3D(), bursts=[], burstPool=[]
  const gold=new T.Color(0xffba44).multiplyScalar(1.8)
  const dye=new T.Color(sparkColors[island]).multiplyScalar(1.6)
  function burst(point,scale){
    const b=burstPool.pop()||{point:new T.Vector3(),scale:1,t:0}
    b.point.copy(point)
    b.scale=scale
    b.t=0
    bursts.push(b)
  }
  function update(dt){
    let n=0
    for(let i=bursts.length-1;i>=0;i--){
      const b=bursts[i]
      const t=b.t+=dt
      if(t>=1){
        burstPool.push(b)
        bursts[i]=bursts[bursts.length-1]
        bursts.pop()
        continue
      }
      for(let j=0;j<24*b.scale&&n<240;j++){
        const phase=2.4*j
        const r=(1-(1-t)**4)*b.scale*(.72+.48*Math.sin(j*13))
        const y=b.scale*(.4+(.8+(j%5)*.4)*t-t*t)
        helper.position.set(b.point.x+r*Math.cos(phase),y,b.point.z+r*Math.sin(phase))
        helper.rotation.set(t*6+j,phase,0)
        helper.scale.set(.043,.126,.043).multiplyScalar((1-t)*b.scale)
        helper.updateMatrix()
        mesh.setMatrixAt(n,helper.matrix)
        const c=j%2?gold:dye,ci=n*3,ca=colors.array
        ca[ci]=c.r;ca[ci+1]=c.g;ca[ci+2]=c.b
        n++
      }
    }
    mesh.count=n
    mesh.visible=n>0
    if(n){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  return {burst,update}
}

export function createBattle(group,dungeon,ally,makeMonster,events){
  const {level,island}=dungeon
  const stars=starbursts(group,island)
  const warnings=createWarnings(group)
  const enemies=[],shots=[]
  const axis=new T.Vector3(), aim=new T.Vector3()
  const shotMaterial=new T.MeshBasicMaterial({color:new T.Color(0xff5586).multiplyScalar(2)})
  const boltGeometry=new T.SphereGeometry(.175,14,10)
  const hoop=new T.TorusGeometry(.246,.022,5,18)
  const gilt=new T.MeshBasicMaterial({color:new T.Color(0xffcf65).multiplyScalar(1.7)})
  // Retain the missiles under the room so their shared GPU resources
  // are also reachable by the room disposal pass between volleys.
  const quiver=[]
  function missile(){
    const spare=quiver.find(b=>!b.mesh.visible)
    if(spare)return spare
    const mesh=new T.Mesh(boltGeometry,shotMaterial)
    const inner=new T.Mesh(hoop,gilt),outer=new T.Mesh(hoop,gilt)
    outer.rotation.y=Math.PI*.5
    outer.scale.setScalar(1.18)
    mesh.add(inner,outer)
    group.add(mesh)
    const shot={mesh,velocity:new T.Vector3(),harm:0}
    quiver.push(shot)
    return shot
  }
  let wave=0, boss=null, delay=0, complete=false

  function keepInside(p){
    if(p.lengthSq()>14.9**2)p.setLength(14.9)
  }
  function spawn(type,x,z,index){
    const spec=ranks[type]
    const tier=type==='guardian'?'boss':type==='golem'?'elite':'normal'
    const model=makeMonster(type,island)
    const {root}=model,position=root.position
    position.set(x,0,z)
    group.add(root)
    model.play('Idle')
    const maxHp=Math.round(spec.life*(21+4*(level-1)))
    const actor={
      root,model,position,type,tier,spec,maxHp,hp:maxHp,
      power:Math.round(spec.harm*(1+.115*(level-1))),
      turns:0,phase:'approach',cool:.45+.15*index,timer:0,flinch:0,
      velocity:new T.Vector3(),warning:warnings.acquire(),
      damage(amount,push=0){
        if(actor.hp<=0)return
        actor.hp=Math.max(0,actor.hp-amount)
        if(!actor.hp){
          actor.phase='defeat'
          actor.timer=.78
          actor.warning.ring.visible=false
          model.play('Defeat')
          stars.burst(position,tier==='boss'?3:1)
          events.drop(position.clone(),tier)
        }else{
          model.play('Hurt')
          actor.flinch=.23
          if(push>0&&tier!=='boss'){
            axis.subVectors(position,ally.position).setY(0).normalize()
            actor.velocity.addScaledVector(axis,push*8)
            actor.phase='approach'
            actor.cool=.52
            actor.warning.ring.visible=false
          }
        }
      }
    }
    if(tier==='boss'){
      actor.name=guardians[island]
      boss=actor
    }
    enemies.push(actor)
  }
  function nextWave(){
    const party=parties[wave++]
    for(let i=0;i<party.length;i++){
      const u=i-(party.length-1)*.5
      const offset=party.length===1?0:(level-1)%party.length
      spawn(party[(i+offset)%party.length],u*2.84,-1.2-Math.abs(u)*1.25,i)
    }
    events.wave(wave===3?boss.name:'Wave '+wave+' of 3')
  }
  function begin(a){
    const {ring,values}=a.warning
    // Guardians alternate a close ground slam and a volley aimed at the
    // player's original position. Both patterns can be dodged by moving.
    a.volley=a.type==='guardian'&&a.turns%2===1
    a.ranged=a.volley||a.type==='wisp'
    a.phase='tell'
    a.timer=a.spec.tell
    ring.position.copy(a.ranged?ally.position:a.position).setY(.052)
    ring.scale.setScalar(a.ranged?1.32:a.spec.radius)
    values.ranged.value=a.ranged?1:0
    values.elapsed.value=0
    ring.visible=true
    a.model.play('Telegraph')
  }
  function fire(a){
    const target=a.warning.ring.position
    const angle=Math.atan2(target.x-a.position.x,target.z-a.position.z)
    const count=a.volley?2:0
    for(let j=-count;j<=count;j++){
      const theta=angle+.31*j
      const shot=missile()
      shot.mesh.visible=true
      shot.mesh.position.copy(a.position).setY(1)
      shot.velocity.set(Math.sin(theta)*9,0,Math.cos(theta)*9)
      shot.harm=Math.round(a.power*(a.volley?.62:1))
      shots.push(shot)
    }
  }
  function bolts(dt){
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i],p=shot.mesh.position
      p.addScaledVector(shot.velocity,dt)
      shot.mesh.rotation.x+=dt*8
      shot.mesh.rotation.y+=dt*11
      const contact=ally.position.y<1.21&&Math.hypot(ally.position.x-p.x,ally.position.z-p.z)<.59
      if(p.lengthSq()>16**2||contact){
        shot.mesh.visible=false
        shots.splice(i,1)
        if(contact)events.hurt(shot.harm)
        stars.burst(p,.46)
      }
    }
  }
  function step(a,dt,activeFrustum){
    a.model.update(dt,ally.position,activeFrustum)
    a.timer-=dt
    a.flinch-=dt
    const {model,warning:{ring,values},position:p,spec}=a
    if(a.phase==='defeat')return
    if(a.phase==='tell'){
      values.elapsed.value=Math.min(1,1-a.timer/spec.tell)
      if(a.timer>0)return
      if(a.ranged)fire(a)
      else{
        if(ally.position.y<1.12&&Math.hypot(p.x-ally.position.x,p.z-ally.position.z)<=spec.radius)events.hurt(a.power)
        stars.burst(p,spec.radius*.45)
      }
      ring.visible=false
      model.play('Attack')
      a.turns++
      a.phase='recover'
      a.timer=.54
      return
    }
    if(a.phase==='recover'){
      if(a.timer>0)return
      a.cool=a===boss?1.12:1.68
      a.phase='approach'
    }
    // Exponential falloff gives an impulse its specified total displacement.
    const damp=Math.exp(-8*dt)
    p.addScaledVector(a.velocity,(1-damp)/8)
    a.velocity.multiplyScalar(damp)
    keepInside(p)
    if(a.flinch>0)return
    const d=aim.subVectors(ally.position,p).setY(0).length()
    a.root.rotation.y=Math.atan2(aim.x,aim.z)
    a.cool-=dt
    const reach=a===boss&&a.turns%2===1?13:spec.reach
    const move=d>reach+.04
    if(move)p.addScaledVector(aim,Math.min(d-reach,spec.speed*dt)/d)
    for(const b of enemies){
      if(a===b||b.hp<=0)continue
      axis.subVectors(p,b.position)
      const distance=axis.length()
      if(distance<1.32&&distance>.001)p.addScaledVector(axis,(1.32-distance)*Math.min(1,dt*6)/distance)
    }
    keepInside(p)
    if(!move&&a.cool<=0)begin(a)
    else model.play(move?'Chase':'Idle')
  }
  function update(dt,camera){
    stars.update(dt)
    if(complete)return
    let activeFrustum=null
    if(camera){
      camera.updateMatrixWorld()
      projScreenMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projScreenMatrix)
      activeFrustum=frustum
    }
    bolts(dt)
    for(let i=enemies.length-1;i>=0;i--){
      const a=enemies[i]
      step(a,dt,activeFrustum)
      if(a.hp<=0&&a.timer<=0){
        warnings.release(a.warning)
        a.warning=null
        a.root.visible=false
        a.model.dispose?.()
        enemies.splice(i,1)
      }
    }
    if(enemies.length)return
    if(wave===parties.length){
      complete=true
      for(const shot of quiver)shot.mesh.visible=false
      shots.length=0
      warnings.clear()
      events.clear()
    }else if((delay+=dt)>=1.25){
      delay=0
      nextWave()
    }
  }
  nextWave()
  return {update,enemies,get boss(){return boss?.hp>0?boss:null}}
}
