import * as T from 'three'
import {biome} from './world/continent.js'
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
          float edge=length(st-.5);
          vec3 fog=mix(vec3(.11,.16,.34),mix(vec3(.52,.67,.94),vec3(1.,.91,.81),1.-smoothstep(.05,.45,edge)),light);
          gl_FragColor=vec4(fog*(.9+.18*st.y),texture2D(mist,st).a*opacity);
          #include <colorspace_fragment>
        }`
    })
    const cols=Math.min(17,Math.max(3,Math.round(width/35))),rows=Math.min(21,Math.max(4,Math.round((depth*2)/39)))
    const count=cols*rows
    let placed=0
    const stepX=width/cols,stepZ=(depth*2)/rows
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,count)
    for(let r=0;r<rows;r++)for(let col=0;col<cols;col++){
      const i=r*cols+col
      const u=(col+.5)/cols,v=(r+.5)/rows
      const px=left+u*width+Math.sin(i*2.17+z*.05)*Math.min(12,stepX*.28)
      const pz=z-depth+v*depth*2+Math.cos(i*1.83+left*.05)*Math.min(12,stepZ*.28)
      const level=chart.height(px,pz)
      if(level< -3.4)continue
      const y=Math.max(0,level)+6+10*Math.sin(i*2.7)**2
      const sx=Math.max(48,stepX*2.15+(i%4)*6),sy=Math.max(42,stepZ*2.0+(i%3)*6)
      mesh.setMatrixAt(placed++,new T.Matrix4().makeScale(sx,sy,1).setPosition(px,y,pz))
    }
    mesh.count=placed
    group.add(mesh)
    banks.push({bank:chart.clouds[banks.length],mesh,zone:ZONES.find(v=>v.id===id),opacity:1})
  }
  return (t,dt,day)=>{
    for(const b of banks){
      b.opacity=T.MathUtils.damp(b.opacity,isAccessible(state,b.zone.island,b.zone.id)?0:1,3,dt)
      b.bank.alpha=b.opacity
      b.mesh.visible=b.opacity>.02
      const u=b.mesh.material.uniforms
      u.opacity.value=b.opacity*.76
      u.light.value=day
      u.time.value=t
    }
  }
}
const atlas=new Map()
function illustration(chart){
  if(atlas.has(chart.id))return atlas.get(chart.id)
  const n=chart.parts?1040:440,c=canvas(n),g=c.getContext('2d')
  if(!chart.bed&&!chart.parts){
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
  const {data,width}=chart.bed??{},offset=(width-1)/2
  function height(x,z){
    if(chart.parts)return chart.height(x,z)
    x=T.MathUtils.clamp(x+offset,0,width-1.001);z=T.MathUtils.clamp(z+offset,0,width-1.001)
    const i=Math.floor(z)*width+Math.floor(x),a=x%1,b=z%1
    return (data[i]*(1-a)+data[i+1]*a)*(1-b)+(data[i+width]*(1-a)+data[i+width+1]*a)*b
  }
  const img=g.createImageData(n,n),px=img.data
  const colors=[[96,178,107],[184,192,95],[218,148,82],[98,194,153],[201,224,233],[106,147,168]]
  // Feather the painted boundaries while retaining exact discovery cells.
  // Sample the same regional classifier used for placement and the survey.
  const blend=[[-1,0],[1,0],[0,-1],[0,1],[-.4,-.4],[.4,.4],[-.4,.4],[.4,-.4]]
  for(let y=0;y<n;y++){
    const v=unproject(y/n,chart.half)
    for(let x=0;x<n;x++){
      const u=unproject(x/n,chart.half)
      const h=height(u,v),shade=height(u-.8,v-1)-h
      let r,gr,b
      if(h< -12){r=0x16;gr=0x42;b=0x5a}
      else if(h< -6){r=0x1f;gr=0x55;b=0x69}
      else if(h< -2){r=0x23;gr=0x6f;b=0x7f}
      else if(h<0){r=0x4f;gr=0xa6;b=0x9c}
      else if(h<1){r=0xe2;gr=0xcd;b=0x94}
      else if(h>18){r=0xd0;gr=0xd4;b=0xbc}
      else if(h>9){r=0x76;gr=0x95;b=0x66}
      else if(h>4){r=0x83;gr=0xac;b=0x76}
      else{r=0xa0;gr=0xc8;b=0x86}
      if(h>1&&chart.parts){
        const x0=u+19*Math.sin(v*.029)+6*Math.cos(v*.074)
        const z0=v+18*Math.sin(u*.021)+9*Math.cos(u*.073)
        r=gr=b=0
        for(const [dx,dz] of blend){
          const ink=colors[biome(x0+dx*72,z0+dz*72)]
          r+=ink[0];gr+=ink[1];b+=ink[2]
        }
        const relief=(1-Math.min(.28,h*.008))/blend.length
        r*=relief;gr*=relief;b*=relief
      }
      if(chart.parts&&h>=-0.45&&h<0.12){r=Math.min(255,r+38);gr=Math.min(255,gr+30);b=Math.min(255,b+22)}
      const k=shade>.1?[-0.15,9,44,59]:shade<-.15?[0.15,254,242,197]:[-0.06,7,44,53]
      const a=Math.abs(k[0])
      const idx=(y*n+x)*4
      px[idx]=Math.round(r*(1-a)+k[1]*a)
      px[idx+1]=Math.round(gr*(1-a)+k[2]*a)
      px[idx+2]=Math.round(b*(1-a)+k[3]*a)
      px[idx+3]=255
    }
  }
  g.putImageData(img,0,0)
  g.lineCap='round'
  g.lineJoin='round'
  for(const line of chart.roads??[]){
    g.strokeStyle='#edcc88'
    g.lineWidth=1.35
    g.beginPath()
    for(const p of line)g.lineTo(n*project(p.x,chart.half),n*project(p.z,chart.half))
    g.stroke()
  }
  for(const b of chart.bridges||[]){
    const ax=n*project(b.ax,chart.half),az=n*project(b.az,chart.half)
    const bx=n*project(b.bx,chart.half),bz=n*project(b.bz,chart.half)
    g.strokeStyle='#13313d99'
    g.lineWidth=chart.parts?5.5:5
    g.beginPath();g.moveTo(ax,az);g.lineTo(bx,bz);g.stroke()
    g.strokeStyle='#ffe999e0'
    g.lineWidth=chart.parts?3.2:3
    g.beginPath();g.moveTo(ax,az);g.lineTo(bx,bz);g.stroke()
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
    <footer style="position:absolute;bottom:2vh;display:flex;align-items:center;gap:18px;background:#102934e8;border-radius:16px;padding:9px 16px"><span>◆ Waystone　✧ Portal　⌂ Plot　⚓ Ferry　⛵ Boat　▴ You</span>
    <label><input type="checkbox"> Click Map to Teleport</label><button>Close ×</button></footer>
  </section>`
  const nav=root.querySelector('nav'),box=root.querySelector('input')
  box.checked=settings.teleport
  box.onchange=()=>settings.teleport=box.checked
  const c=root.querySelector('canvas')
  c.frame=mapFocus(chart)
  let target={...c.frame}
  c.onwheel=e=>{
    e.preventDefault()
    target.half=T.MathUtils.clamp(target.half*Math.exp(e.deltaY*.001),48,chart.half)
  }
  c.onpointermove=e=>{
    if(e.buttons!==2)return
    const k=target.half*2/c.clientWidth
    target.x=T.MathUtils.clamp(target.x-e.movementX*k,-chart.half,chart.half)
    target.z=T.MathUtils.clamp(target.z-e.movementY*k,-chart.half,chart.half)
  }
  c.oncontextmenu=e=>e.preventDefault()
  c.pan=dt=>{
    for(const k of ['x','z','half'])c.frame[k]=T.MathUtils.damp(c.frame[k],target[k],7,dt)
  }
  if(chart.parts)for(const i of [{id:-1,short:'Continent & Sea'},...ISLANDS]){
    const b=document.createElement('button')
    const access=i.id<0||isAccessible(state,i.id,chart.parts[i.id].zones[0].id)
    const sub=i.id<0?'World Map':i.id?'Lv '+i.level+'–'+i.maxLevel:'Sanctuary'
    const label=i.id<0?i.short:`${i.short} · ${discoveryPercent(state,i.id)}%`
    b.innerHTML=`<span>${access?'':lockSvg}${label}</span><small>${sub}</small>`
    b.setAttribute('aria-pressed',i.id===-1?'true':'false')
    b.classList.toggle('locked',!access)
    b.style.cursor='pointer'
    b.onclick=()=>{
      target=mapFocus(chart,i.id)
      for(const button of nav.children){
        button.setAttribute('aria-pressed',button===b?'true':'false')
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
function drawLockBadge(g,cx,cy,level,big,night,compact=false,farOut=false){
  g.save()
  const showText=big
  const h=big?(farOut?26:compact?28:38):20
  const padX=big?(farOut?6:compact?7:14):0
  const iconS=big?(farOut?8.5:compact?9.5:14):8.5
  const gap=farOut?3:compact?4:8
  const text='Lv '+level
  g.font=(big?(farOut?'700 11px':compact?'700 12px':'700 20px'):'700 11px')+" 'Segoe UI Variable','Segoe UI',sans-serif"
  const tw=showText?g.measureText(text).width:0
  const w=showText?padX*2+iconS*1.12+gap+tw:h
  const x=cx-w/2,y=cy-h/2
  g.shadowColor=night?'rgba(10,16,38,.45)':'rgba(18,46,62,.32)'
  g.shadowBlur=big?(compact?8:12):6
  g.shadowOffsetY=big?(compact?2:4):2
  g.fillStyle=night?'rgba(24,38,70,.92)':'rgba(25,62,76,.9)'
  g.beginPath()
  if(g.roundRect)g.roundRect(x,y,w,h,h/2)
  else g.arc(cx,cy,h/2,0,Math.PI*2)
  g.fill()
  g.shadowColor='transparent'
  g.lineWidth=big?(compact?1.8:2.2):1.6
  g.strokeStyle='rgba(247,202,114,.84)'
  g.stroke()
  if(showText){
    drawPadlock(g,x+padX+iconS*.56,cy+.5,iconS,'#f7ca72','#3a2414')
    g.fillStyle='#fff3da'
    g.textAlign='left'
    g.textBaseline='middle'
    g.fillText(text,x+padX+iconS*1.12+gap,cy+.5)
  }else{
    drawPadlock(g,cx,cy+.5,iconS,'#f7ca72','#2d1e12')
  }
  g.restore()
}

export function plot(c,chart,state,p,yaw,t,aerial=false,day){
  const g=c.getContext('2d'),n=c.width,big=n>500
  const frame=c.frame||mapFocus(chart),scale=n/(2*frame.half)
  const worldOut=frame.half>250,farOut=frame.half>600
  const X=x=>n/2+(x-frame.x)*scale,Y=z=>n/2+(z-frame.z)*scale
  const night=day!==undefined?day<=.5:!!(c.closest?.('.mini.night')||(typeof document!=='undefined'&&document.getElementById('ui')?.dataset?.sky==='night'))
  const pal=night
    ?{
      wash:['rgba(56,74,120,.82)','rgba(52,70,114,.52)','rgba(48,66,110,.16)'],
      shade:['rgba(54,70,114,.55)','rgba(50,66,108,.36)','rgba(46,62,102,.12)'],
      body:['rgba(116,134,186,.9)','rgba(96,114,166,.68)','rgba(78,96,148,.18)'],
      hi:['rgba(182,198,238,.68)','rgba(148,166,214,.38)','rgba(124,142,194,.08)']
    }
    :{
      wash:['rgba(228,236,246,.82)','rgba(224,234,244,.52)','rgba(220,232,244,.16)'],
      shade:['rgba(206,220,238,.48)','rgba(202,216,236,.3)','rgba(198,214,234,.1)'],
      body:['rgba(248,240,244,.92)','rgba(238,232,246,.7)','rgba(226,230,244,.18)'],
      hi:['rgba(255,248,236,.72)','rgba(252,238,228,.38)','rgba(244,236,242,.08)']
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
  const cloudPad=40*scale
  for(const bank of chart.clouds){
    const {left,right,z,depth,zone}=bank
    const alpha=bank.alpha??(isAccessible(state,zone.island,zone.id)?0:1)
    if(alpha<.02||X(left)-cloudPad>n||X(right)+cloudPad<0||Y(z-depth)-cloudPad>n||Y(z+depth)+cloudPad<0)continue
    g.globalAlpha=alpha
    const w=(right-left)*scale,h=depth*2*scale,u=X((left+right)/2),v=Y(z)
    const r=Math.max(12,Math.min(w,h)*.38)
    if(!aerial){
      drawPuff(g,u,v,w*.78,h*.76,pal.wash[0],pal.wash[1],pal.wash[2])
      for(let i=0;i<12;i++){
        const a=i*2.39996+bank.z*.03
        const rad=.18+.28*((i%4)/3)
        const x=u+rad*w*Math.cos(a)+2.2*scale*Math.sin(t*.55+i)
        const y=v+rad*h*Math.sin(a)+2.2*scale*Math.cos(t*.48+i)
        const pr=r*(.94+.24*Math.abs(Math.sin(i*1.7)))
        drawPuff(g,x,y+pr*.1,pr*1.18,pr*.96,pal.shade[0],pal.shade[1],pal.shade[2])
      }
      for(let i=0;i<16;i++){
        const a=i*2.39996+bank.left*.02
        const rad=.08+.4*Math.sqrt((i+.5)/16)
        const x=u+rad*w*Math.cos(a)+2*scale*Math.sin(t*.65+i)
        const y=v+rad*h*Math.sin(a)+1.8*scale*Math.cos(t*.52+i)
        const pr=r*(.88+.28*Math.abs(Math.cos(i*1.3)))
        const col=i%3===0?pal.hi:pal.body
        drawPuff(g,x,y,pr*1.12,pr*.94,col[0],col[1],col[2])
      }
    }
    if(!farOut||bank.left===chart.clouds.find(c=>c.zone.island===zone.island)?.left)drawLockBadge(g,u,v,zone.level,big,night,worldOut,farOut)
  }
  g.globalAlpha=1
  g.lineJoin='round'
  g.miterLimit=2
  const pinSize=big?(farOut?20:worldOut?24:34):18
  g.font='bold '+pinSize+"px 'Segoe UI Emoji','Segoe UI Symbol',Georgia,sans-serif"
  g.strokeStyle='#132e39'
  g.lineWidth=big?(worldOut?4:6):3
  for(const pin of chart.pins){
    if(farOut&&pin.icon!=='✦'&&!pin.color)continue
    if(chart.parts&&!permitted(state,chart,pin.x,pin.z))continue
    if(chart.parts&&!big&&pin.icon!=='✧'&&pin.icon!=='⚑'&&pin.icon!=='⛵')continue
    const x=X(pin.x),y=Y(pin.z)
    if(x<-36||x>n+36||y<-36||y>n+36)continue
    if(pin.icon==='⛵'){
      g.fillStyle='rgba(19,46,57,.58)'
      g.beginPath();g.arc(x,y,pinSize*.64,0,Math.PI*2);g.fill()
      g.strokeStyle='#f0c980b8'
      g.lineWidth=big?2:1.6
      g.stroke()
      g.strokeStyle='#132e39'
      g.lineWidth=big?(worldOut?4:6):3
      g.fillText(pin.icon,x,y+1)
      continue
    }
    g.fillStyle=pin.color||'#ffe19e'
    g.strokeText(pin.icon,x,y)
    g.fillText(pin.icon,x,y)
  }
  g.translate(X(p.x),Y(p.z))
  g.rotate(yaw)
  g.fillStyle='#88ffff55'
  g.beginPath();g.moveTo(0,0);g.arc(0,0,n*.084,-2.13,-1.01);g.fill()
  g.fillStyle='#8df6ff'
  g.strokeStyle='#132e39'
  g.lineWidth=big?4:3
  const a=big?(farOut?17:worldOut?18:22):13
  g.beginPath();g.moveTo(0,-a);g.lineTo(a,a);g.lineTo(0,a*.6);g.lineTo(-a,a);g.closePath();g.stroke();g.fill()
  g.restore()
}
