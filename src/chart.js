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
    const mat=new T.SpriteMaterial({map,transparent:true,depthWrite:false})
    const puffs=[]
    for(let i=0;i<length*1.65;i++){
      const offset=(i/1.65-length*.5)
      const px=x+(length<20?offset:Math.sin(i*9)*3)
      const pz=z+(length<20?Math.cos(i)*2:offset)
      const y=Math.max(0,chart.height(px,pz))+1+3*Math.sin(i*21)**2
      const s=new T.Sprite(mat)
      s.position.set(px,y,pz)
      s.scale.set(10+i%4,4+i%7,1)
      group.add(s)
      puffs.push({s,px,y})
    }
    banks.push({bank:chart.clouds[banks.length],mat,puffs,zone:ZONES.find(v=>v.id===id),opacity:1})
  }
  return (t,dt,day)=>{
    for(const b of banks){
      b.opacity=T.MathUtils.damp(b.opacity,isAccessible(state,b.zone.island,b.zone.id)?0:1,3,dt)
      b.bank.alpha=b.opacity
      b.mat.opacity=b.opacity*.79
      b.mat.color.setRGB(.24+.65*day,.29+.64*day,.55+.42*day)
      b.puffs.forEach(({s,px,y},i)=>{
        s.visible=b.opacity>.02
        s.position.x=px+Math.sin(t*.51+i)*1.25
        s.position.y=y+Math.cos(i*2+t*.65)*.61
      })
    }
  }
}
const atlas=new Map()
function illustration(chart){
  if(atlas.has(chart.id))return atlas.get(chart.id)
  const n=440,c=canvas(n),g=c.getContext('2d')
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let u=unproject(x/n,chart.half),v=unproject(y/n,chart.half)
    let h=chart.height(u,v),shade=chart.height(u-.8,v-1)-h
    let color=h< -12?'#16425a':h< -6?'#1f5569':h< -2?'#236f7f':h<0?'#4fa69c':h<1?'#e2cd94':h>18?'#d0d4bc':h>9?'#769566':h>4?'#83ac76':'#a0c886'
    g.fillStyle=color
    g.fillRect(x,y,1,1)
    g.fillStyle=shade>.1?'#092c3b26':shade<-.15?'#fef2c525':'#072c3510'
    g.fillRect(x,y,1,1)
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
    b.innerHTML=(access?'':'⌑ ')+i.short+' · '+discoveryPercent(state,i.id)+'%<br><small>'+(i.id?'Lv '+i.level+'–'+i.maxLevel:'Sanctuary')+'</small>'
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
    const u=at(bank.x),v=at(bank.z)-(gate?n*.045:0),r=gate?n*.11:n*.16
    if(!gate){
      g.fillStyle='#87aec7ed'
      g.fillRect(u,0,n,n)
    }
    for(let i=0;i<(gate?7:48);i++){
      const x=u+(gate?r*.4*Math.cos(i*5):n*(i%4)*.078)+.017*n*Math.sin(t+i)
      const y=gate?v+.018*n*Math.sin(i):n*((i*7)%47)/47
      const grad=g.createRadialGradient(x,y,0,x,y,r)
      grad.addColorStop(0,'#f8f3e8')
      grad.addColorStop(.54,'#c4d8e7dd')
      grad.addColorStop(1,'#93b6db00')
      g.fillStyle=grad
      g.fillRect(x-r,y-r,r*2,r*2)
    }
    g.fillStyle='#25425d'
    g.font='bold '+(big?26:16)+'px Georgia'
    g.fillText('⚿'+(big?' Lv '+zone.level:''),u+(gate?0:n*.07),v)
  }
  g.globalAlpha=1
  g.strokeStyle='#132e39'
  g.lineWidth=big?8:5
  for(const pin of chart.pins){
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
