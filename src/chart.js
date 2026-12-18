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
      const px=left+T.MathUtils.clamp(Math.min(d,2*width+2*depth-d),0,width)+2*Math.sin(i*9)
      const pz=z-depth+T.MathUtils.clamp(Math.min(d-width,length-d),0,2*depth)+2*Math.cos(i)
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
    <footer style="position:absolute;bottom:2vh;display:flex;align-items:center;gap:22px;background:#102934e8;border-radius:16px;padding:9px 16px">◆ Waystone　✧ Portal　⌂ Plot　▴ You
    <label><input type="checkbox" style="accent-color:#e8ba65"> Click Map to Teleport</label><button>Close ×</button></footer>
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
    b.textContent=(access?'':'🔒 ')+i.short+(i.id<0?'':' · '+discoveryPercent(state,i.id)+'%')
    b.style.cssText='white-space:nowrap;background:#102934ed;color:#ffe3a1;border:1px solid #45616a;border-radius:14px;padding:10px;cursor:pointer'
    b.onclick=()=>{
      target=mapFocus(chart,i.id)
      for(const button of nav.children)button.style.borderColor=button===b?'#ffe3a1':'#45616a'
    }
    nav.append(b)
  }
  root.querySelector('footer button').onclick=close
  return root.querySelector('canvas')
}

export function plot(c,chart,state,p,yaw,t,aerial=false){
  const g=c.getContext('2d'),n=c.width,big=n>500
  const frame=c.frame||mapFocus(chart),scale=n/(2*frame.half)
  const X=x=>n/2+(x-frame.x)*scale,Y=z=>n/2+(z-frame.z)*scale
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
    const {left,right,z,depth,alpha,zone}=bank
    if(alpha<.02||X(left)>n||X(right)<0||Y(z-depth)>n||Y(z+depth)<0)continue
    g.globalAlpha=alpha??1
    const w=(right-left)*scale,h=depth*2*scale,u=X((left+right)/2),v=Y(z)
    g.fillStyle='#acc8dfed'
    g.beginPath()
    g.roundRect(u-w/2,v-h/2,w,h,12*scale)
    g.fill()
    for(let i=0;i<26;i++){
      const a=i*2.4
      const x=u+.44*w*Math.cos(a)+3*scale*Math.sin(t+i)
      const y=v+.43*h*Math.sin(a)+4*scale*Math.cos(t*.6+i)
      const r=scale*(32+6*Math.cos(i))
      const grad=g.createRadialGradient(x,y,0,x,y,r)
      grad.addColorStop(0,'#f0f5f9ef')
      grad.addColorStop(1,'#c4d8e700')
      g.fillStyle=grad
      g.fillRect(x-r,y-r,2*r,2*r)
    }
    g.fillStyle='#25425d'
    g.font='bold '+(big?20:12)+'px Georgia'
    g.fillText('🔒'+(big?' '+zone.level:''),u,v)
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
  if(!big){
    g.fillStyle='#ffe7ad'
    g.font='bold 22px Georgia'
    g.strokeText('N',n-27,28);g.fillText('N',n-27,28)
    g.fillText('♦',n-27,51)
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
