import * as T from 'three'
import {ISLANDS,ZONES} from './rpg/config.js'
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
  for(const {x,z,id,length=17} of chart.clouds){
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
    const count=Math.floor(length*.83)
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,count)
    for(let i=0;i<count;i++){
      const offset=(i/count-.5)*length
      const px=x+(length<20?offset:Math.sin(i*1.9)*5.2+Math.cos(i*7.3)*2.1)
      const pz=z+(length<20?Math.cos(i)*2:offset+Math.sin(i*3.1)*1.4)
      const y=Math.max(0,chart.height(px,pz))+1+3*Math.sin(i*21)**2
      mesh.setMatrixAt(i,new T.Matrix4().makeScale(14+(i%5)*2.4,7+(i%7)*1.2,1).setPosition(px,y,pz))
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
  const n=440,c=canvas(n),g=c.getContext('2d')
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
    x+=offset;z+=offset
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
export function mapView(root,state,chart,aerial,travel,close,settings){
  root.innerHTML=`<section id="atlas" style="background:${aerial?'transparent':'radial-gradient(ellipse,#234d55ed,#071722fa)'};pointer-events:auto;position:fixed;inset:0;display:grid;place-items:center;color:var(--cream)">
    <nav style="position:absolute;top:2vh;display:flex;gap:7px"></nav>
    <canvas id="chart" width="1200" height="1200" style="height:76vh;width:76vh;border-radius:18px;box-shadow:0 0 0 1px #efd38866"></canvas>
    <footer style="position:absolute;bottom:2vh;display:flex;align-items:center;gap:18px;background:#102934e8;border-radius:16px;padding:9px 16px"><span>◆ Waystone　✧ Portal　⌂ Plot　▴ You</span>
    <label><input type="checkbox"> Click Map to Teleport</label><button>Close ×</button></footer>
  </section>`
  const nav=root.querySelector('nav'),box=root.querySelector('input')
  box.checked=settings.teleport
  box.onchange=()=>settings.teleport=box.checked
  for(const i of ISLANDS){
    const b=document.createElement('button')
    const access=isAccessible(state,i.id,ZONES.find(z=>z.island===i.id).id)
    b.innerHTML=`<span>${access?'':lockSvg}${i.short} · ${discoveryPercent(state,i.id)}%</span><small>${i.id?'Lv '+i.level+'–'+i.maxLevel:'Sanctuary'}</small>`
    b.disabled=!access
    b.style.cssText='border:2px solid '+(chart.id===i.id?'#f4c97d':'#5b7c8588')+';border-radius:18px;padding:8px 16px'
    b.onclick=()=>travel(i.id)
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
  const h=big?42:28,padX=big?16:0,iconS=big?15:11
  const text='Lv '+level
  g.font=(big?'700 22px':'700 13px')+" 'Segoe UI Variable','Segoe UI',sans-serif"
  const tw=big?g.measureText(text).width:0
  const w=big?padX*2+iconS*1.12+9+tw:h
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
  g.lineWidth=big?2.4:1.6
  g.strokeStyle='rgba(247,202,114,.84)'
  g.stroke()
  if(big){
    drawPadlock(g,x+padX+iconS*.56,cy+1,iconS,'#f7ca72','#3a2414')
    g.fillStyle='#fff3da'
    g.textAlign='left'
    g.textBaseline='middle'
    g.fillText(text,x+padX+iconS*1.12+9,cy+1)
  }else{
    drawPadlock(g,cx,cy+.5,iconS,'#f7ca72','#2d1e12')
  }
  g.restore()
}

export function plot(c,chart,state,p,yaw,t,aerial=false,day){
  const g=c.getContext('2d'),n=c.width,at=x=>project(x,chart.half)*n
  const big=n>500
  const night=day!==undefined?day<=.5:!!(c.closest?.('.mini.night')||(typeof document!=='undefined'&&document.getElementById('ui')?.dataset?.sky==='night'))
  const pal=night
    ?{
      shade:['rgba(54,70,114,.55)','rgba(50,66,108,.36)','rgba(46,62,102,.12)'],
      body:['rgba(116,134,186,.9)','rgba(96,114,166,.68)','rgba(78,96,148,.18)'],
      hi:['rgba(182,198,238,.68)','rgba(148,166,214,.38)','rgba(124,142,194,.08)'],
      wash:['rgba(52,68,112,0)','rgba(68,84,132,.8)','rgba(52,68,112,.9)']
    }
    :{
      shade:['rgba(206,220,238,.48)','rgba(202,216,236,.3)','rgba(198,214,234,.1)'],
      body:['rgba(248,240,244,.92)','rgba(238,232,246,.7)','rgba(226,230,244,.18)'],
      hi:['rgba(255,248,236,.72)','rgba(252,238,228,.38)','rgba(244,236,242,.08)'],
      wash:['rgba(226,234,244,0)','rgba(238,234,244,.8)','rgba(224,232,244,.9)']
    }
  g.clearRect(0,0,n,n)
  if(!aerial) g.drawImage(illustration(chart),0,0,n,n)
  g.save()
  g.textAlign='center'
  g.textBaseline='middle'
  for(const bank of chart.clouds){
    const zone=ZONES.find(z=>z.id===bank.id)
    const alpha=bank.alpha??(isAccessible(state,zone.island,zone.id)?0:1)
    if(!alpha)continue
    const gate=!bank.length
    g.globalAlpha=alpha
    const u=at(bank.x),v=at(bank.z)-(gate?n*.048:0),r=gate?n*.072:n*.082
    if(gate){
      const drift=n*.007*Math.sin(t*.7+bank.x)
      const base=[[0,.15,1.25,.66],[-.74,.16,.92,.58],[.76,.15,.92,.58],[-1.28,.12,.68,.46],[1.28,.12,.68,.46]]
      for(const [dx,dy,rx,ry] of base)
        drawPuff(g,u+dx*r+drift,v+dy*r,r*rx,r*ry,pal.shade[0],pal.shade[1],pal.shade[2])
      const crown=[[-.98,.02,.76,.62],[.98,.02,.78,.62],[-.44,-.26,.92,.78],[.46,-.24,.88,.76],[0,-.4,.96,.84],[0,.02,1.15,.68]]
      for(let i=0;i<crown.length;i++){
        const [dx,dy,rx,ry]=crown[i]
        drawPuff(g,u+dx*r+drift+n*.004*Math.sin(t*.9+i),v+dy*r+n*.003*Math.cos(t*.8+i),r*rx,r*ry,pal.body[0],pal.body[1],pal.body[2])
      }
      const peaks=[[-.48,-.42,.56,.44],[.06,-.52,.62,.46],[.52,-.36,.5,.4],[-.96,-.12,.42,.34]]
      for(let i=0;i<peaks.length;i++){
        const [dx,dy,rx,ry]=peaks[i]
        drawPuff(g,u+dx*r+drift*.8,v+dy*r,r*rx,r*ry,pal.hi[0],pal.hi[1],pal.hi[2])
      }
      drawLockBadge(g,u+drift*.5,v-r*.08,zone.level,big,night)
    }else{
      const edgeEnd=at(chart.edges.find(x=>x>bank.x)??chart.half)
      const span=Math.max(0,edgeEnd-u)
      if(span>n*.01){
        const wg=g.createLinearGradient(u+n*.005,0,Math.min(n,u+n*.11),0)
        wg.addColorStop(0,pal.wash[0])
        wg.addColorStop(.55,pal.wash[1])
        wg.addColorStop(1,pal.wash[2])
        g.fillStyle=wg
        const washRight=Math.min(n,edgeEnd+n*.02)
        g.fillRect(u+n*.005,0,Math.max(0,washRight-(u+n*.005)),n)
      }
      const rows=15
      for(let i=0;i<rows;i++){
        const fy=(i/(rows-1))*(n+r*1.2)-r*.6
        const wob=Math.sin(i*2.3+bank.x)*r*.3+n*.006*Math.sin(t*.65+i)
        const sc=.86+.26*Math.abs(Math.sin(i*1.7+bank.x))
        drawPuff(g,u+n*.05+wob,fy+r*.12,r*1.08*sc,r*.92*sc,pal.shade[0],pal.shade[1],pal.shade[2])
      }
      for(let i=0;i<rows;i++){
        const fy=(i/(rows-1))*(n+r*1.2)-r*.6
        const wob=Math.sin(i*2.3+bank.x)*r*.32+n*.007*Math.cos(t*.6+i*1.3)
        const sc=.84+.24*Math.abs(Math.cos(i*1.9+bank.x))
        drawPuff(g,u+n*.046+wob,fy,r*sc,r*.88*sc,pal.body[0],pal.body[1],pal.body[2])
      }
      for(let i=0;i<rows;i+=2){
        const fy=(i/(rows-1))*(n+r*1.0)-r*.5
        const wob=Math.sin(i*2.3+bank.x)*r*.22+n*.005*Math.sin(t*.8+i)
        drawPuff(g,u+n*.07+wob,fy-r*.1,r*.72,r*.6,pal.hi[0],pal.hi[1],pal.hi[2])
      }
      for(let i=0;i<16;i++){
        const fx=u+n*.1+((i*37)%100)/100*Math.max(n*.16,span)
        const fy=((i*29)%100)/100*n
        const sc=1.05+.42*Math.sin(i*1.4+bank.x)
        const col=i%3===0?pal.hi:pal.body
        drawPuff(g,fx+n*.006*Math.sin(t*.5+i),fy+n*.004*Math.cos(t*.4+i),r*sc,r*.88*sc,col[0],col[1],col[2].replace(/[\d.]+\)$/,'0.02)'))
      }
      drawLockBadge(g,Math.min(n-n*.08,u+n*.085),n*.5,zone.level,big,night)
    }
  }
  g.globalAlpha=1
  g.strokeStyle='#132e39'
  g.lineWidth=big?8:5
  for(const pin of chart.pins){
    if(!big && !pin.zone && chart.edges.some(x=>x<pin.x&&!isAccessible(state,chart.id,chart.zones[chart.edges.indexOf(x)+1].id)))continue
    if(pin.zone&&!isAccessible(state,chart.id,pin.zone))continue
    g.font='bold '+(big?40:21)+'px Georgia'
    g.fillStyle=pin.color||'#ffe19e'
    const x=at(pin.x),y=at(pin.z)
    g.strokeText(pin.icon,x,y)
    g.fillText(pin.icon,x,y)
  }
  g.translate(at(p.x),at(p.z))
  g.rotate(yaw)
  g.fillStyle='#88ffff55'
  g.beginPath();g.moveTo(0,0);g.arc(0,0,n*.084,-2.13,-1.01);g.fill()
  g.fillStyle='#8df6ff'
  const a=big?20:10
  g.beginPath();g.moveTo(0,-a);g.lineTo(a,a);g.lineTo(0,a*.6);g.lineTo(-a,a);g.closePath();g.stroke();g.fill()
  g.restore()
}
