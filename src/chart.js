import * as T from 'three'
import {ZONES} from './rpg/config.js'
import {isAccessible} from './rpg/discovery.js'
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
