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
      const px=x+(length<20?offset:Math.sin(i*9)*2)
      const pz=z+(length<20?Math.cos(i)*2:offset)
      const y=Math.max(0,chart.height(px,pz))+1+3*Math.sin(i*21)**2
      mesh.setMatrixAt(i,new T.Matrix4().makeScale(12+i%4,6+i%8,1).setPosition(px,y,pz))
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
export function mapView(root,state,chart,aerial,travel,close,settings){
  root.innerHTML=`<section id="atlas" style="background:${aerial?'transparent':'radial-gradient(ellipse,#234d55ed,#071722fa)'};pointer-events:auto;position:fixed;inset:0;display:grid;place-items:center;color:var(--cream)">
    <nav style="position:absolute;top:2vh;display:flex;gap:7px"></nav>
    <canvas id="chart" width="1200" height="1200" style="height:76vh;width:76vh;border-radius:18px;box-shadow:0 0 0 1px #efd38866"></canvas>
    <footer style="position:absolute;bottom:2vh;display:flex;align-items:center;gap:22px;background:#102934e8;border-radius:16px;padding:9px 16px">◆ Waystone　✧ Portal　⌂ Plot　▴ You
    <label><input type="checkbox" style="accent-color:#e8ba65"> Click Map to Teleport</label><button>Close ×</button></footer>
  </section>`
  const nav=root.querySelector('nav'),box=root.querySelector('input')
  box.checked=settings.teleport
  box.onchange=()=>settings.teleport=box.checked
  for(const i of ISLANDS){
    const b=document.createElement('button')
    const access=isAccessible(state,i.id,ZONES.find(z=>z.island===i.id).id)
    b.innerHTML=(access?'':'🔒 ')+i.short+' · '+discoveryPercent(state,i.id)+'%<br><small>'+(i.id?'Lv '+i.level+'–'+i.maxLevel:'Sanctuary')+'</small>'
    b.disabled=!access
    b.style.cssText='background:#102934ed;color:'+(access?'#ffe3a1':'#87a5ad')+';border:1px solid '+(chart.id===i.id?'#f4c97d':'#45616a')+';border-radius:14px;padding:9px 20px;cursor:pointer'
    b.onclick=()=>travel(i.id)
    nav.append(b)
  }
  root.querySelector('footer button').onclick=close
  return root.querySelector('canvas')
}

export function plot(c,chart,state,p,yaw,t,aerial=false){
  const g=c.getContext('2d'),n=c.width,at=x=>project(x,chart.half)*n
  const big=n>500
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
    const u=at(bank.x),v=at(bank.z)-(gate?n*.045:0),r=gate?n*.11:n*.105
    if(!gate){
      g.fillStyle='#87aec7ed'
      g.fillRect(u,0,at(chart.edges.find(x=>x>bank.x)??chart.half)-u,n)
    }
    for(let i=0;i<(gate?7:48);i++){
      const x=u+(gate?r*.4*Math.cos(i*5):n*(.075+.094*Math.sin(i*5.07+bank.x)))+.017*n*Math.sin(t+i)
      const y=gate?v+.018*n*Math.sin(i):n*((i*7)%47)/47
      const grad=g.createRadialGradient(x,y,0,x,y,r*(.8+.18*Math.cos(i*1.08)))
      grad.addColorStop(0,'#f0f5f9cd')
      grad.addColorStop(.54,'#c4d8e796')
      grad.addColorStop(1,'#93b6db00')
      g.fillStyle=grad
      g.fillRect(x-r,y-r,r*2,r*2)
    }
    g.fillStyle='#25425d'
    g.font='bold '+(big?26:16)+'px Georgia'
    g.fillText('🔒'+(big?' Lv '+zone.level:''),u+(gate?0:n*.07),v)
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
  if(!big){
    g.fillStyle='#ffe7ad'
    g.font='bold 22px Georgia'
    g.strokeText('N',n-27,28);g.fillText('N',n-27,28)
    g.fillText('♦',n-27,51)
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
