import * as T from 'three'
import {livingById} from './livingCatalog.js'

const {sin,cos,min,max,PI}=Math
const TAU=PI*2
// One fixed point buffer for all emitters. A negative size selects the
// rotating petal silhouette. Alpha is independent of the scene's bloom.
export function microEffects(land,sites,sky){
  const capacity=2048,geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const rgba=new T.BufferAttribute(new Float32Array(capacity*4),4)
  const size=new T.BufferAttribute(new Float32Array(capacity),1)
  geo.setAttribute('position',pos)
  geo.setAttribute('tint',rgba)
  geo.setAttribute('diameter',size)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:sky.uniforms.seconds},
    vertexShader:`
      attribute vec4 tint;
      attribute float diameter;
      varying vec4 pigment;
      varying float angle;
      uniform float clock;
      void main(){
        pigment=tint;
        angle=diameter<0.?clock*3.+position.x:0.;
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(abs(diameter)*399.*projectionMatrix[1][1]/max(.2,-v.z),1.,96.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec4 pigment;
      varying float angle;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        if(angle!=0.){
          q=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*q;
          q.y*=1.8+.7*sin(angle);
          q.y+=.30*(q.x*q.x-.25);
          q.x*=1.+.19*q.y;
        }
        float r=dot(q,q);
        if(r>1.)discard;
        gl_FragColor=vec4(pigment.rgb,pigment.a*(1.-smoothstep(.04,1.,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const cloud=new T.Points(geo,mat)
  cloud.name='Spray, petals and sparks'
  cloud.frustumCulled=false
  land.add(cloud)
  const emitters=sites.filter(s=>livingById.get(s.id).fx).map(s=>({...s,
    ...livingById.get(s.id),c:cos(s.yaw)*s.scale,b:sin(s.yaw)*s.scale}))
  let n,src
  function dot(x,y,z,d,r,g,b,a){
    if(n>=capacity)return
    pos.setXYZ(n,src.x+x*src.c+z*src.b,src.y+y*src.scale,src.z+z*src.c-x*src.b)
    rgba.setXYZW(n,r,g,b,a)
    size.setX(n++,d*src.scale)
  }
  function ring(y,r,t,count,magic){
    for(let i=0;i<count;i++){
      const a=i*TAU/count+t
      dot(r*cos(a),y+.032*sin(3*a),r*sin(a),magic?.104:.064,.4,1.4,1.8,magic?.89:.62)
      if(magic&&i%5===0)dot(r*cos(a),y+.1,r*sin(a),.07,1,.45,2,.8)
    }
  }
  const ambient={c:1,b:0,scale:1}
  return (t,day,p)=>{
    n=0
    for(let k=0;k<emitters.length;k++){
      src=emitters[k]
      if((src.x-p.x)**2+(src.z-p.z)**2>46**2)continue
      const f=src.fx,time=t+k*.83
      if(f==='jets'){
        for(let j=0;j<6;j++){
          const a=j*TAU/6
          for(let i=0;i<30;i++){
            const u=(time*1.35+i/30)%1,r=.105+.94*u
            dot(r*sin(a),1.47+.94*u-2.01*u*u,r*cos(a),.083,.47,1.4,1.8,.86)
          }
        }
        for(let j=0;j<2;j++)ring(.409,.35+.74*((t*.76+j*.5)%1),0,66,false)
      }
      if(f==='arcs'){
        const h=src.id.startsWith('tempest')?3.76:1.96
        ring(h+.11*sin(time*2),.81,time,65,true)
        if(sin(time*3)>.62)for(let j=0;j<3;j++)for(let i=0;i<28;i++){
          const a=j*TAU/3+time,r=.23+i*.023
          dot(r*sin(a),h-.025*i+.05*sin(i*3+t*33),r*cos(a),.08,.69,.91,2.4,.92)
        }
      }
      const fire=f==='soup'||f==='fire'
      for(let i=0;i<60;i++){
        const a=i*2.4,u=(time*(.53+.18*sin(i))+i*.618)%1,fade=sin(PI*u)
        if(f==='spray'){
          const v=(time*1.52+.38*i)%1
          dot(.66*cos(a)*v,.21+2.4*v*(1-v),.55+.54*v*sin(a),.11,.6,1.6,2,1-v)
          dot(.35*sin(a),.155+.06*sin(a+t),.58+u*1.24,.17,.95,1.51,1.65,.75*(1-u))
        }else if(f==='bees'&&i<12){
          const q=a+time*(1.9+.37*cos(a))
          dot(1.26*cos(q),1.33+.39*sin(q*2.3),.8*sin(q),.091,2,.84,.04,.99)
        }else if(f==='spores'||f==='motes'){
          const blue=f==='spores'||src.light==='arcane'
          dot(1.26*cos(a)+.19*sin(time+a),.3+(src.pane?.[1]??.88)*u+.55*u,
            .87*sin(a)+.23*sin(time+i),.067,blue?.3:2,1.47,blue?2:.39,fade*fade)
        }
        if(f==='soup'||f==='steam'){
          const r=f==='steam'?1.89*sin(a*3):.16
          dot(cos(a)*r+.26*u*sin(time+a),(f==='steam'?.35:.78)+1.53*u,
            r*sin(a)+u*.22*cos(time+a),(.25+u*.74)*(f==='steam'?1:.58),.68,1.33,1.42,.165*fade)
        }
        if(fire){
          const h=f==='soup'?.19:1.51,k=f==='soup'?.42:1
          const v=(time*1.87+i*.37)%1,r=.34*k*(1-v)
          dot(r*sin(a)+.094*v*sin(t*11+a),h+k*v*(.68+.23*sin(3*a+t)),
            r*cos(a),k*(.32-.21*v),2.6,.87-.66*v,.04,1-v*v)
          if(i<19)dot(k*(.36*sin(a)+u*.21*sin(a+t*4)),h+2.2*k*u,k*.39*cos(a),.052,2.4,.74,.07,fade)
          if(i<8)dot(k*.3*sin(a+t*5),h+k*(.43+u),.2*cos(a),.47*k,1.4,.64,.18,.06*fade)
        }
      }
    }
    const zone=sky.uniforms.biome.value
    src=ambient
    // World-locked 32 m tile with a feathered boundary around the viewer.
    src.x=p.x;src.z=p.z;src.y=p.y
    for(let i=0;i<132;i++){
      const a=i*2.4,u=(i*.173+t*(.088+.036*sin(i)))%1
      const x=T.MathUtils.euclideanModulo(83*sin(a)+t*.47-p.x,32)-16
      const z=T.MathUtils.euclideanModulo(97*cos(a)-p.z,32)-16
      const fade=max(0,min(1,4-(x*x+z*z)/56))
      if(zone===1||zone===2||zone===4)
        dot(x+sin(a+t),9-10*u,z+cos(t+a),zone===4?.057:-.15,1.4,
          zone===2?.14+.45*(i%2):.69,zone===2?.04:1.4,fade*sin(PI*u)*(.33+.6*day))
      if(day<.42)dot(x+sin(t+a),1.24+.66*sin(t+a)+sin(x*.72),z,.077,1.45,2,.31,
        fade*(1-day/.42)*(.55+.45*cos(t*3+a)))
    }
    geo.setDrawRange(0,n)
    cloud.visible=n>0
    if(n)pos.needsUpdate=rgba.needsUpdate=size.needsUpdate=true
  }
}
