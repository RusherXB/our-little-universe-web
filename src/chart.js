import * as T from 'three'
import {ISLANDS,ZONES} from './rpg/config.js'
import {permitted} from './rpg/travel.js'
import {discoveryPercent,isAccessible} from './rpg/discovery.js'
import {project,unproject} from './rpg/travel.js'

function canvas(n){
  const c=document.createElement('canvas')
  c.width=c.height=n
  return c
}

export function clouds(group,chart,state){
  const banks=[]
  const c=canvas(128),g=c.getContext('2d')
  const grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [a,b] of [[0,1],[.45,.93],[.7,.66],[1,0]]) grad.addColorStop(a,'rgba(249,251,250,'+b+')')
  g.fillStyle=grad
  g.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(c)
  for(const bank of chart.clouds){
    const {left,right,z,depth,id}=bank
    const width=right-left,length=2*width+4*depth
    const mat=new T.ShaderMaterial({
      uniforms:{mist:{value:map},light:{value:1},opacity:{value:1},time:{value:0}},
      transparent:true,depthWrite:false,
      vertexShader:`
        uniform float time; varying vec2 st;
        void main(){
          st=uv;
          vec3 p=instanceMatrix[3].xyz;
          float phase=float(gl_InstanceID)*1.76;
          p.x+=sin(time*.6+phase)*1.2;
          p.y+=cos(time*.42+phase)*.63;
          vec4 center=modelViewMatrix*vec4(p,1.);
          center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        varying vec2 st;uniform sampler2D mist;uniform float opacity,light;
        void main(){
          vec3 fog=mix(vec3(.09,.14,.32),vec3(.76,.87,1.),light);
          gl_FragColor=vec4(fog*(.88+.22*st.y),texture2D(mist,st).a*opacity);
          #include <colorspace_fragment>
        }`
    })
    const count=Math.ceil(length/4)
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,count)
    for(let i=0;i<count;i++){
      const d=length*i/count
      const px=left+T.MathUtils.clamp(Math.min(d,2*width+2*depth-d),0,width)+Math.sin(i*1.9)*4.6+Math.cos(i*7.3)*2.0
      const pz=z-depth+T.MathUtils.clamp(Math.min(d-width,length-d),0,2*depth)+Math.cos(i*1.7)*3.4+Math.sin(i*3.1)*1.4
      const y=Math.max(0,chart.height(px,pz))+3+4*Math.sin(i*21)**2
      mesh.setMatrixAt(i,new T.Matrix4().makeScale(22+i%6,16+i%10,1).setPosition(px,y,pz))
    }
    group.add(mesh)
    banks.push({bank:chart.clouds[banks.length],mesh,zone:ZONES.find(v=>v.id===id),opacity:1})
  }
  return (t,dt,day)=>{
    for(const b of banks){
      b.opacity=T.MathUtils.damp(b.opacity,isAccessible(state,b.zone.island,b.zone.id)?0:1,3,dt)
      b.bank.alpha=b.opacity
      b.mesh.visible=b.opacity>.02
      const u=b.mesh.material.uniforms
      u.opacity.value=b.opacity*.74
      u.light.value=day
      u.time.value=t
    }
  }
}
const atlas=new Map()
function illustration(chart){
  if(atlas.has(chart.id))return atlas.get(chart.id)
  const n=chart.parts?1040:440,c=canvas(n),g=c.getContext('2d')
  if(!chart.bed){
    const gradient=g.createRadialGradient(220,220,0,220,220,208)
    gradient.addColorStop(0,'#4a6776');gradient.addColorStop(1,'#1d3444')
    g.fillStyle=gradient;g.fillRect(0,0,n,n)
    g.lineWidth=3
    for(const r of [46,130,186,195]){
      g.beginPath();g.arc(220,220,r,0,Math.PI*2)
      g.strokeStyle=r===195?'#edc581':'#749096';g.stroke()
    }
    atlas.set(chart.id,c)
    return c
  }
  const {data,width}=chart.bed,offset=(width-1)/2
  function height(x,z){
    x=T.MathUtils.clamp(x+offset,0,width-1.001);z=T.MathUtils.clamp(z+offset,0,width-1.001)
    const i=Math.floor(z)*width+Math.floor(x),a=x%1,b=z%1
    return (data[i]*(1-a)+data[i+1]*a)*(1-b)+(data[i+width]*(1-a)+data[i+width+1]*a)*b
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let u=unproject(x/n,chart.half),v=unproject(y/n,chart.half)
    let h=height(u,v),shade=height(u-.8,v-1)-h
    let color=h< -12?'#16425a':h< -6?'#1f5569':h< -2?'#236f7f':h<0?'#4fa69c':h<1?'#e2cd94':h>18?'#d0d4bc':h>9?'#769566':h>4?'#83ac76':'#a0c886'
    g.fillStyle=color
    g.fillRect(x,y,1,1)
    g.fillStyle=shade>.1?'#092c3b26':shade<-.15?'#fef2c525':'#072c3510'
    g.fillRect(x,y,1,1)
  }
  g.strokeStyle='#ffe999c9'
  g.lineWidth=3
  for(const b of chart.bridges||[]){
    g.beginPath()
    g.moveTo(n*project(b.ax,chart.half),n*project(b.az,chart.half))
    g.lineTo(n*project(b.bx,chart.half),n*project(b.bz,chart.half))
    g.stroke()
  }
  atlas.set(chart.id,c)
  return c
}
const lockSvg=`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 7V5.2a3 3 0 0 1 6 0V7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="3.2" y="7" width="9.6" height="6.8" rx="2.2" fill="currentColor"/></svg>`
export function mapFocus(chart,id){
  const part=chart.parts?.[id]
  return part?{x:part.originX,z:part.originZ,half:part.half+21}:{x:0,z:0,half:chart.half}
}
export function mapPoint(frame,u,v){
  return {x:frame.x+unproject(u,frame.half),z:frame.z+unproject(v,frame.half)}
}
export function mapView(root,state,chart,aerial,close,settings){
  root.innerHTML=`<section id="atlas" style="background:${aerial?'transparent':'radial-gradient(ellipse,#234d55ed,#071722fa)'};pointer-events:auto;position:fixed;inset:0;display:grid;place-items:center;color:var(--cream)">
    <nav style="position:absolute;top:2vh;display:flex;gap:7px;max-width:98vw;overflow:auto"></nav>
    <canvas id="chart" width="1200" height="1200" style="height:min(76vh,96vw);width:min(76vh,96vw);border-radius:18px;box-shadow:0 0 0 1px #efd38866"></canvas>
    <footer style="position:absolute;bottom:2vh;display:flex;align-items:center;gap:18px;background:#102934e8;border-radius:16px;padding:9px 16px"><span>◆ Waystone　✧ Portal　⌂ Plot　⛵ Boat　▴ You</span>
    <label><input type="checkbox"> Click Map to Teleport</label><button>Close ×</button></footer>
  </section>`
  const nav=root.querySelector('nav'),box=root.querySelector('input')
  box.checked=settings.teleport
  box.onchange=()=>settings.teleport=box.checked
  const c=root.querySelector('canvas')
  c.frame=mapFocus(chart)
  let target=c.frame
  c.pan=dt=>{
    for(const k of ['x','z','half'])c.frame[k]=T.MathUtils.damp(c.frame[k],target[k],7,dt)
  }
  if(chart.parts)for(const i of [{id:-1,short:'All Islands'},...ISLANDS]){
    const b=document.createElement('button')
    const access=i.id<0||isAccessible(state,i.id,chart.parts[i.id].zones[0].id)
    const sub=i.id<0?'World Map':i.id?'Lv '+i.level+'–'+i.maxLevel:'Sanctuary'
    const label=i.id<0?i.short:`${i.short} · ${discoveryPercent(state,i.id)}%`
    b.innerHTML=`<span>${access?'':lockSvg}${label}</span><small>${sub}</small>`
    b.setAttribute('aria-pressed',i.id===-1?'true':'false')
    b.classList.toggle('locked',!access)
    b.style.cssText='border:2px solid '+(i.id===-1?'#f4c97d':'#5b7c8588')+';border-radius:18px;padding:8px 14px;cursor:pointer'
    b.onclick=()=>{
      target=mapFocus(chart,i.id)
      for(const button of nav.children){
        const active=button===b
        button.setAttribute('aria-pressed',active?'true':'false')
        button.style.borderColor=active?'#f4c97d':'#5b7c8588'
      }
    }
    nav.append(b)
  }
  root.querySelector('footer button').onclick=close
  return root.querySelector('canvas')
}

function drawPuff(g,x,y,rx,ry,inner,mid,outer){
  g.save()
  g.translate(x,y)
  if(ry!==rx)g.scale(1,ry/rx)
  const zero=outer.replace(/[\d.]+\)$/,'0)')
  const grad=g.createRadialGradient(0,-rx*.06,0,0,0,rx)
  grad.addColorStop(0,inner)
  grad.addColorStop(.48,mid)
  grad.addColorStop(.78,outer)
  grad.addColorStop(1,zero)
  g.fillStyle=grad
  g.beginPath();g.arc(0,0,rx,0,Math.PI*2);g.fill()
  g.restore()
}
function drawPadlock(g,cx,cy,s,color,keyhole){
  g.save()
  g.strokeStyle=color
  g.lineWidth=Math.max(1.4,s*.22)
  g.lineCap='round'
  g.beginPath()
  g.arc(cx,cy-s*.28,s*.36,Math.PI,0)
  g.stroke()
  g.fillStyle=color
  g.beginPath()
  const w=s*1.12,h=s*.84,x=cx-w/2,y=cy-s*.18,r=s*.22
  if(g.roundRect)g.roundRect(x,y,w,h,r)
  else g.rect(x,y,w,h)
  g.fill()
  g.fillStyle=keyhole
  g.beginPath();g.arc(cx,cy+s*.18,s*.13,0,Math.PI*2);g.fill()
  g.restore()
}
function drawLockBadge(g,cx,cy,level,big,night){
  g.save()
  const h=big?38:24,padX=big?14:0,iconS=big?14:10
  const text='Lv '+level
  g.font=(big?'700 20px':'700 12px')+" 'Segoe UI Variable','Segoe UI',sans-serif"
  const tw=big?g.measureText(text).width:0
  const w=big?padX*2+iconS*1.12+8+tw:h
  const x=cx-w/2,y=cy-h/2
  g.shadowColor=night?'rgba(10,16,38,.45)':'rgba(18,46,62,.32)'
  g.shadowBlur=big?12:6
  g.shadowOffsetY=big?4:2
  g.fillStyle=night?'rgba(24,38,70,.92)':'rgba(25,62,76,.9)'
  g.beginPath()
  if(g.roundRect)g.roundRect(x,y,w,h,h/2)
  else g.arc(cx,cy,h/2,0,Math.PI*2)
  g.fill()
  g.shadowColor='transparent'
  g.lineWidth=big?2.2:1.6
  g.strokeStyle='rgba(247,202,114,.84)'
  g.stroke()
  if(big){
    drawPadlock(g,x+padX+iconS*.56,cy+1,iconS,'#f7ca72','#3a2414')
    g.fillStyle='#fff3da'
    g.textAlign='left'
    g.textBaseline='middle'
    g.fillText(text,x+padX+iconS*1.12+8,cy+1)
  }else{
    drawPadlock(g,cx,cy+.5,iconS,'#f7ca72','#2d1e12')
  }
  g.restore()
}

export function plot(c,chart,state,p,yaw,t,aerial=false,day){
  const g=c.getContext('2d'),n=c.width,big=n>500
  const frame=c.frame||mapFocus(chart),scale=n/(2*frame.half)
  const X=x=>n/2+(x-frame.x)*scale,Y=z=>n/2+(z-frame.z)*scale
  const night=day!==undefined?day<=.5:!!(c.closest?.('.mini.night')||(typeof document!=='undefined'&&document.getElementById('ui')?.dataset?.sky==='night'))
  const pal=night
    ?{
      shade:['rgba(54,70,114,.55)','rgba(50,66,108,.36)','rgba(46,62,102,.12)'],
      body:['rgba(116,134,186,.9)','rgba(96,114,166,.68)','rgba(78,96,148,.18)'],
      hi:['rgba(182,198,238,.68)','rgba(148,166,214,.38)','rgba(124,142,194,.08)'],
      wash:'rgba(56,74,120,.88)'
    }
    :{
      shade:['rgba(206,220,238,.48)','rgba(202,216,236,.3)','rgba(198,214,234,.1)'],
      body:['rgba(248,240,244,.92)','rgba(238,232,246,.7)','rgba(226,230,244,.18)'],
      hi:['rgba(255,248,236,.72)','rgba(252,238,228,.38)','rgba(244,236,242,.08)'],
      wash:'rgba(226,234,244,.86)'
    }
  g.clearRect(0,0,n,n)
  if(!aerial){
    g.fillStyle='#16425a'
    g.fillRect(0,0,n,n)
    const size=2*chart.half*scale
    g.drawImage(illustration(chart),X(-chart.half),Y(-chart.half),size,size)
  }
  g.save()
  g.textAlign='center'
  g.textBaseline='middle'
  for(const bank of chart.clouds){
    const {left,right,z,depth,zone}=bank
    const alpha=bank.alpha??(isAccessible(state,zone.island,zone.id)?0:1)
    if(alpha<.02||X(left)>n||X(right)<0||Y(z-depth)>n||Y(z+depth)<0)continue
    g.globalAlpha=alpha
    const w=(right-left)*scale,h=depth*2*scale,u=X((left+right)/2),v=Y(z)
    const r=Math.max(12,Math.min(w,h)*.34)
    g.fillStyle=pal.wash
    g.beginPath()
    if(g.roundRect)g.roundRect(u-w/2,v-h/2,w,h,Math.min(w,h)*.24)
    else g.rect(u-w/2,v-h/2,w,h)
    g.fill()
    for(let i=0;i<14;i++){
      const a=i*2.4+bank.z*.03
      const x=u+.42*w*Math.cos(a)+2.5*scale*Math.sin(t*.6+i)
      const y=v+.4*h*Math.sin(a)+2.5*scale*Math.cos(t*.5+i)
      const pr=r*(.88+.28*Math.abs(Math.sin(i*1.7)))
      drawPuff(g,x,y+pr*.1,pr*1.12,pr*.86,pal.shade[0],pal.shade[1],pal.shade[2])
    }
    for(let i=0;i<18;i++){
      const a=i*2.39996+bank.left*.02
      const rad=.22+.26*((i%5)/4)
      const x=u+rad*w*1.65*Math.cos(a)+2.2*scale*Math.sin(t*.7+i)
      const y=v+rad*h*1.6*Math.sin(a)+2*scale*Math.cos(t*.55+i)
      const pr=r*(.82+.32*Math.abs(Math.cos(i*1.3)))
      const col=i%3===0?pal.hi:pal.body
      drawPuff(g,x,y,pr,pr*.82,col[0],col[1],col[2].replace(/[\d.]+\)$/,'0.02)'))
    }
    drawLockBadge(g,u,v,zone.level,big,night)
  }
  g.globalAlpha=1
  g.strokeStyle='#132e39'
  g.lineWidth=big?8:5
  for(const pin of chart.pins){
    if(chart.parts&&!permitted(state,chart,pin.x,pin.z))continue
    if(chart.parts&&!big&&pin.icon!=='✧'&&pin.icon!=='⚑'&&pin.icon!=='⛵')continue
    g.font='bold '+(big?(frame.half>230?20:34):11)+'px Georgia'
    g.fillStyle=pin.color||'#ffe19e'
    const x=X(pin.x),y=Y(pin.z)
    g.strokeText(pin.icon,x,y)
    g.fillText(pin.icon,x,y)
  }
  g.translate(X(p.x),Y(p.z))
  g.rotate(yaw)
  g.fillStyle='#88ffff55'
  g.beginPath();g.moveTo(0,0);g.arc(0,0,n*.084,-2.13,-1.01);g.fill()
  g.fillStyle='#8df6ff'
  const a=big?20:10
  g.beginPath();g.moveTo(0,-a);g.lineTo(a,a);g.lineTo(0,a*.6);g.lineTo(-a,a);g.closePath();g.stroke();g.fill()
  g.restore()
}
