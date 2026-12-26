import * as T from 'three'
import {roof} from '../world/horizon.js'
import {ZONES} from '../rpg/config.js'
import {districts} from '../world/districts.js'
const {sin,cos,hypot}=Math
const {clamp,damp}=T.MathUtils
const gold=0xffc959
const colors={Towns:0xffbb56,Dungeons:0xda7398,Piers:0x59d3ef,Shrines:0xa39cff,Farms:0xa6db72,Waypoints:gold}
export function points(chart){
  if(!chart.parts)return chart.pins.map((p,i)=>({...p,name:i?'Encounter':'Return gate',kind:'Dungeons'}))
  const town=p=>ZONES.find(z=>z.id===p.zone)?.name
  return [
    ...chart.landmarks.map(p=>({...p,kind:p.build==='windmill'?'Farms':'Shrines'})),
    ...chart.centers.map(p=>({...p,name:town(p),kind:'Towns'})),
    ...chart.docks.map(p=>({x:p.ax,z:p.az,name:'Pier · '+(chart.parts[p.id].name||'Haven'),kind:'Piers'})),
    ...chart.portals.map(p=>({...p,name:town(p)+' gate',kind:'Dungeons'})),
    ...districts.map(p=>({...p,kind:/Pasture|Meadow|Garden|Apple/.test(p.name)?'Farms':'Towns',local:true}))
  ]
}
export function groundHit(ray,chart){
  // Intersect the same shore/height function used by walking and boats.
  if(ray.direction.y>=0)return
  const p=new T.Vector3()
  let lo=0,hi=(ray.origin.y+25)/-ray.direction.y
  for(let i=0;i<24;i++){
    const t=(lo+hi)/2
    ray.at(t,p)
    if(p.y>Math.max(0,chart.height(p.x,p.z)))lo=t
    else hi=t
  }
  if(Math.max(Math.abs(p.x),Math.abs(p.z))<chart.half)return p
}

export function openAtlas(root,camera,scene,chart,player,travel,mark,current){
  const dungeon=!chart.parts,limit=chart.half
  const initial=camera.clone(),target=new T.Vector3(),eye=new T.Vector3()
  const items=points(chart),disabled=new Set()
  if(current)items.unshift(current)
  let x=player.x,z=player.z,tx=x,tz=z,yaw=0,pitch=.94,zoom=dungeon?36:108,range=12
  const pins=new T.Group(),heads=[],picker=new T.Raycaster()
  const gem=new T.OctahedronGeometry(.52),stem=new T.CylinderGeometry(.07,.025,1.8,8)
  const mats=new Map()
  for(const p of items){
    const color=colors[p.kind]
    if(!mats.has(color))mats.set(color,new T.MeshBasicMaterial({color,fog:false,depthTest:false,transparent:true,depthWrite:false}))
    const anchor=new T.Group(),head=new T.Mesh(gem,mats.get(color)),beam=new T.Mesh(stem,mats.get(color))
    head.position.y=2;beam.position.y=.9
    head.renderOrder=110;beam.renderOrder=109
    head.userData.point=p
    anchor.position.set(p.x,dungeon?.25:Math.max(.2,chart.height(p.x,p.z)),p.z)
    anchor.add(head,beam);pins.add(anchor);heads.push(head)
  }
  const hero=new T.Mesh(new T.ConeGeometry(.58,1.5,4),new T.MeshBasicMaterial({color:0xff7029,depthTest:false,transparent:true}))
  hero.renderOrder=120
  hero.position.copy(player)
  hero.rotation.x=-Math.PI/2
  pins.add(hero)
  scene.add(pins)
  root.innerHTML='<div class="atlasSurface"></div><header class="atlasBar glass"><h2>World atlas</h2><button id="fit">Overview</button><button id="home">Locate me</button><button data-do="play">Close ×</button></header><aside class="legend glass"></aside><section class="mapInfo glass" hidden><small></small><h2></h2><button class="brass">Fast travel</button> <button>Set waypoint</button></section><footer class="atlasHelp glass">Drag to pan　·　Right-drag to orbit　·　Scroll to zoom　·　Click to mark</footer>'
  const $=s=>root.querySelector(s),surface=$('.atlasSurface'),card=$('.mapInfo')
  $('#fit').onclick=()=>{tx=0;tz=dungeon?0:-380;zoom=dungeon?42:4750;pitch=1.34;yaw=0}
  $('#home').onclick=()=>{tx=player.x;tz=player.z;zoom=dungeon?32:95}
  for(const [kind,color] of Object.entries(colors)){
    if(dungeon&&kind!=='Dungeons')continue
    const b=document.createElement('button')
    const outlines={Towns:'M2 11L12 3L22 11V21H3ZM10 21V13H15V21',Dungeons:'M3 21V12A9 9 0 0 1 21 12V21ZM9 21V12A3 3 0 0 1 15 12V21',Piers:'M2 12H22L18 19H6ZM12 12V2L20 9H12',Shrines:'M2 5H22M4 10H20M7 6V21M17 6V21',Farms:'M12 22V10Q4 11 3 4Q11 3 12 10Q15 3 22 4Q21 12 12 13',Waypoints:'M12 22Q-5 3 12 2Q29 3 12 22ZM10 9H14'}
    b.innerHTML=`<svg viewBox="0 0 24 24" width="22" height="22"><path d="${outlines[kind]}" fill="#${color.toString(16)}" stroke="#5e432c" stroke-width="1.7" stroke-linejoin="round"/></svg>${kind}`
    b.setAttribute('aria-pressed','true')
    b.onclick=()=>{
      if(disabled.has(kind))disabled.delete(kind);else disabled.add(kind)
      b.setAttribute('aria-pressed',String(!disabled.has(kind)))
    }
    $('.legend').append(b)
  }
  let drag
  surface.oncontextmenu=e=>e.preventDefault()
  surface.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,button:e.button};surface.setPointerCapture(e.pointerId)}
  surface.onpointermove=e=>{
    if(!drag)return
    if(drag.button===2){
      yaw-=e.movementX*.006
      pitch=clamp(pitch+e.movementY*.006,.32,1.54)
    }else{
      const k=zoom/innerHeight
      tx=clamp(tx-k*(e.movementX*cos(yaw)+e.movementY*sin(yaw)), -limit,limit)
      tz=clamp(tz-k*(e.movementY*cos(yaw)-e.movementX*sin(yaw)), -limit,limit)
    }
  }
  surface.onwheel=e=>{zoom=clamp(zoom*Math.exp(e.deltaY*.0014),dungeon?9:18,dungeon?56:5500)}
  surface.onpointercancel=()=>drag=null
  surface.onpointerup=e=>{
    const start=drag;drag=null
    if(!start||start.button||hypot(e.clientX-start.x,e.clientY-start.y)>5)return
    picker.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
    const hit=picker.intersectObjects(heads.filter(m=>m.parent.visible),false)[0]
    const pos=hit?.object.userData.point??groundHit(picker.ray,chart)
    if(!pos){card.hidden=true;return}
    const {x,z}=pos
    card.hidden=false
    card.querySelector('h2').textContent=pos.name||'Custom waypoint'
    card.querySelector('small').textContent=(pos.kind||'Waypoint')+'   ·   '+Math.round(x)+' / '+Math.round(z)
    const [go,set]=card.querySelectorAll('button')
    go.hidden=dungeon||!pos.name||chart.height(x,z)<0
    go.onclick=()=>travel(x,z)
    set.hidden=dungeon
    set.onclick=()=>mark(x,z)
  }
  return {
    focus:target,
    update(dt){
      x=damp(x,tx,9,dt);z=damp(z,tz,9,dt);range=damp(range,zoom,7,dt)
      target.set(x,dungeon?0:Math.max(0,chart.height(x,z)),z)
      eye.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(range).add(target)
      camera.position.lerp(eye,1-Math.exp(-dt*13))
      camera.lookAt(target)
      camera.near=Math.max(.4,range*.003)
      camera.updateProjectionMatrix()
      const size=range*.018
      hero.scale.setScalar(size)
      for(const head of heads){
        const p=head.userData.point
        const show=!disabled.has(p.kind)&&(!p.local||range<590)&&(range<980||p.kind!=='Dungeons'||disabled.has('Towns')||dungeon)
        head.parent.visible=show
        if(show){head.parent.scale.setScalar(size);head.parent.quaternion.copy(camera.quaternion);head.rotation.y+=dt}
      }
    },
    close(){
      pins.removeFromParent()
      for(const m of mats.values())m.dispose()
      gem.dispose();stem.dispose();hero.geometry.dispose();hero.material.dispose()
      camera.copy(initial)
      camera.aspect=innerWidth/innerHeight
      camera.updateProjectionMatrix()
    }
  }
}

// Persistent, low-cost WebGL relief. Rebuild the local ground only when
// crossing an eight-metre margin. Only the camera and arrow move each tick.
export function diorama(){
  const renderer=new T.WebGLRenderer({alpha:false,antialias:true})
  renderer.setSize(288,288,false)
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.2,800)
  scene.background=new T.Color(0x62c7cc)
  const light=new T.DirectionalLight(0xffebc9,2.2)
  light.position.set(-40,80,32)
  scene.add(light,new T.HemisphereLight(0xfff4df,0xcdc7a2,1.85))
  const g=new T.PlaneGeometry(256,256,128,128).rotateX(-Math.PI/2)
  const pos=g.attributes.position,colors=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  g.setAttribute('color',colors)
  const terrain=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
  terrain.frustumCulled=false
  const ocean=new T.Mesh(new T.PlaneGeometry(256,256).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x47bfc7}))
  const landmarks=new T.InstancedMesh(new T.ConeGeometry(1,1,5),new T.MeshLambertMaterial(),2200)
  const houses=new T.InstancedMesh(roof(),new T.MeshLambertMaterial({vertexColors:true}),250)
  const ring=new T.Mesh(new T.TorusGeometry(1,.12,6,24),new T.MeshBasicMaterial({color:gold,depthTest:false,transparent:true}))
  ring.rotation.x=-Math.PI/2
  ring.renderOrder=9
  const decks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0xd29c5d}),64)
  const marker=new T.Mesh(new T.ConeGeometry(1,2.8,4),new T.MeshBasicMaterial({color:0xfff7cb,depthTest:false,transparent:true}))
  marker.renderOrder=10
  scene.add(terrain,ocean,landmarks,decks,marker,houses,ring)
  const color=new T.Color(),pose=new T.Object3D()
  let prev,ox=Infinity,oz=Infinity,zoom=52,north=true,stamp=-1
  function rebuild(chart,p,trees){
    prev=chart;ox=p.x;oz=p.z
    const room=!chart.parts
    terrain.position.set(ox,0,oz);ocean.position.copy(terrain.position)
    for(let i=0;i<pos.count;i++){
      const x=ox+pos.getX(i),z=oz+pos.getZ(i),y=chart.height(x,z)
      pos.setY(i,y)
      color.setHex(room?0xb8a5a1:y<.7?0xeacf94:chart.trail(x,z)<1.85?0xf4dbac:z< -752&&x<630?0xd2e6e8:0x8db566)
      colors.setXYZ(i,color.r,color.g,color.b)
    }
    colors.needsUpdate=pos.needsUpdate=true;g.computeVertexNormals()
    let n=0,b=0,homes=0
    const add=(x,z,r,h,c)=>{
      if(Math.abs(x-ox)>115||Math.abs(z-oz)>115||n>=2200)return
      pose.position.set(x,chart.height(x,z)+h*.5,z);pose.scale.set(r,h,r)
      pose.updateMatrix()
      if(c===0xc97547||c===0xc4754a||c===0xd16b42){
        pose.position.y-=h*.5
        houses.setMatrixAt(homes,pose.matrix);houses.setColorAt(homes++,color.setHex(c))
      }else{
        landmarks.setMatrixAt(n,pose.matrix);landmarks.setColorAt(n++,color.setHex(c))
      }
    }
    pose.rotation.set(0,0,0)
    if(!room){
      for(const a of chart.landmarks)add(a.x,a.z,6,17,0xd16b42)
      for(const c of chart.parts)for(const a of c.townPads||[])add(c.originX+a.x,c.originZ+a.z,a.w*.6,6,0xc97547)
      for(const [x,z] of [[6,-9],[22,-25],[15,-36],[52,-29],[-46,21],[6,51],[-38,-19]])add(x,z,4,8,0xc4754a)
      for(const a of chart.portals)add(a.x,a.z,2.6,13,0xffcf55)
      for(const a of trees)if(!a.source.felled)add(a.x,a.z,a.h*.32,a.h,a.species==='sakura'?0xffabb5:0x327c53)
      for(const q of chart.bridges){
        const dx=q.bx-q.ax,dz=q.bz-q.az
        pose.position.set(q.ax+dx*.5,q.y??chart.height(q.ax,q.az)+1,q.az+dz*.5)
        pose.rotation.y=Math.atan2(dx,dz);pose.scale.set(4,1,hypot(dx,dz));pose.updateMatrix()
        decks.setMatrixAt(b++,pose.matrix)
      }
    }
    for(const m of [landmarks,decks,houses]){
      m.count=m===decks?b:m===houses?homes:n;m.frustumCulled=false;m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
  return {
    attach(host,open){
      host.prepend(renderer.domElement)
      renderer.domElement.onclick=open
      for(const b of host.querySelectorAll('button'))b.onclick=()=>{
        if(b.value==='north')north=!north
        else zoom=clamp(zoom*Number(b.value),18,78)
        b.setAttribute('aria-pressed',String(north))
        stamp=-1
      }
      stamp=-1
    },
    draw(chart,p,yaw,trees,now,waypoint){
      if(stamp>=0&&now-stamp<.083)return
      stamp=now
      if(prev!==chart||hypot(p.x-ox,p.z-oz)>8)rebuild(chart,p,trees)
      const a=north?0:-yaw,r=chart.parts?zoom:18
      Object.assign(cam,{left:-r,right:r,top:r,bottom:-r})
      cam.position.set(p.x+sin(a)*85,p.y+185,p.z+cos(a)*85)
      cam.lookAt(p);cam.updateProjectionMatrix()
      marker.position.copy(p);marker.position.y+=2
      marker.rotation.set(-Math.PI/2,-yaw,0,'YXZ');marker.scale.setScalar(r*.052)
      ring.visible=!!waypoint
      if(waypoint){
        ring.position.set(waypoint.x,Math.max(0,chart.height(waypoint.x,waypoint.z))+2,waypoint.z)
        ring.scale.setScalar(r*(.047+.009*sin(4*now)))
      }
      renderer.render(scene,cam)
    }
  }
}
