import * as T from 'three'
const { sin, cos, min, max, PI, floor } = Math
const TAU=2*PI
const gold=new T.Color(0xffc15a), blue=new T.Color(0x39cdff), leaf=new T.Color(0x48ff9f), violet=new T.Color(0x8979ff)
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const noise=x=>Math.abs(sin(x*23.786)*531.47)%1

// A fine brass compass rose around a pair of counterturning engraved circles.
// Derivative antialiasing keeps even the little ticks intact when foreshortened.
const engraving=`
  float stroke(float d,float w){
    return 1.-smoothstep(w,w+max(.001,fwidth(d)),abs(d));
  }
  void main(){
    vec2 p=uv0*2.-1.;
    float r=length(p), a=atan(p.y,p.x)+time*.63;
    float ticks=stroke(sin(a*32.)*.031,.003)*stroke(r-.885,.024);
    float lines=stroke(r-.975,.005)+stroke(r-.931,.002)+stroke(r-.84,.004)+stroke(r-.55,.003);
    float b=abs(fract((a-time*.95)*1.27324+.5)-.5);
    float star=stroke(r-.797+b*.53,.004)+stroke(r-.532-b*.53,.004);
    float gems=stroke(abs(r-.87)+abs(fract(a*2.54648+.5)-.5)*.2-.046,.005);
    float g=clamp(gems+star+ticks,0.,1.);
    float alpha=min(1.,lines+g+.21*exp(-abs(r-.91)*14.));
    vec3 col=mix(tint*1.82,vec3(2.07,1.21,.28),g);
    gl_FragColor=vec4(col,alpha*power*(1.-smoothstep(.978,1.,r)));
    #include <colorspace_fragment>
  }`
// A thin expanding front, broken gold arcs and a short-lived dark imprint.
// The imprint travels with the shock and leaves no persistent decal.
const surge=`
  void main(){
    vec2 p=uv0*2.-1.;
    float r=length(p),a=atan(p.y,p.x);
    float aa=max(.002,fwidth(r));
    float notch=pow(.5+.5*cos(12.*a-2.*time),5.);
    float d=r-.84-.025*notch;
    float edge=1.-smoothstep(.005,.009+aa,abs(d));
    float arc=(1.-smoothstep(.004,.008+aa,abs(r-.72)))*smoothstep(-.15,.12,cos(a*6.+time));
    float tail=exp(-abs(d)*16.);
    float ash=.24*(1.-smoothstep(.56,.78,r))*smoothstep(.21,.55,r);
    vec3 light=tint*(1.4*edge+tail)+vec3(1.67,1.01,.27)*arc;
    gl_FragColor=vec4(light,power*min(1.,ash+edge+arc+.46*tail)*(1.-smoothstep(.91,1.,r)));
    #include <colorspace_fragment>
  }`
const shield=`
  void main(){
    float rim=pow(1.-abs(dot(normalize(nrm),normalize(eye))),2.);
    vec2 p=uv0*vec2(32.,16.)+vec2(time*.45,0.);
    vec2 cell=vec2(1.,1.732);
    vec2 a=mod(p,cell)-cell*.5,b=mod(p-cell*.5,cell)-cell*.5;
    vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
    float edge=max(dot(h,vec2(.5,.866)),h.x);
    float wave=pow(.5+.5*cos(p.y*1.1-time*3.),6.);
    float lattice=smoothstep(.45,.49,edge)*(.15+.35*wave);
    gl_FragColor=vec4(tint*(1.3+rim)+vec3(.32)*wave,power*min(1.,.07+.58*rim+lattice));
    #include <colorspace_fragment>
  }`
const shock=`
  void main(){
    float rim=1.-abs(dot(normalize(nrm),normalize(eye)));
    gl_FragColor=vec4(tint*2.4+rim*.56,power*(.36+rim*.62));
    #include <colorspace_fragment>
  }`
const vert=`
  varying vec2 uv0;
  varying vec3 nrm,eye;
  void main(){
    uv0=uv;
    vec4 v=modelViewMatrix*vec4(position,1.);
    nrm=normalMatrix*normal;
    eye=-v.xyz;
    gl_Position=projectionMatrix*v;
  }`
function meshPool(scene,geometry,code,maxCount=32){
  const objects=[]
  let count=0
  // Allocate once, including the material uniforms, before the first cast.
  for(let i=0;i<maxCount;i++){
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      vertexShader:vert,fragmentShader:`uniform float time,power; uniform vec3 tint;
      varying vec2 uv0; varying vec3 nrm,eye;`+code,
      uniforms:{time:{value:0},power:{value:1},tint:{value:new T.Color()}},
      transparent:true,depthWrite:false,side:code===shield?T.FrontSide:T.DoubleSide,forceSinglePass:true
    }))
    mesh.renderOrder=5
    mesh.visible=false
    objects.push(mesh)
    scene.add(mesh)
  }
  function place(p,y,r,hue,age,power){
    if(power<=0 || r<.01 || count>=maxCount)return
    const obj=objects[count++],u=obj.material.uniforms
    obj.visible=true
    obj.position.set(p.x,p.y+y,p.z)
    obj.scale.setScalar(r)
    if(hue.isColor)u.tint.value.copy(hue)
    else u.tint.value.set(hue)
    u.time.value=age
    u.power.value=power
  }
  return {place,begin(){count=0},end(){for(let i=count;i<objects.length;i++)objects[i].visible=false}}
}

// One draw for every branch and one for the particles. Matrix columns pack
// world endpoints for camera-facing strips, or size and spin for flecks.
function sprites(scene,strip,capacity){
  const geo=new T.PlaneGeometry(2,2)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 q; varying vec3 pigment; varying float alpha;
      void main(){
        q=position.xy;
        pigment=instanceColor;
        alpha=instanceMatrix[3].w;
        vec4 a=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        ${strip?`
          vec4 b=modelViewMatrix*vec4(instanceMatrix[0].xyz,1.);
          vec2 d=b.xy-a.xy;
          vec2 w=d/max(.0001,length(d))*instanceMatrix[1].x*1.85;
          a=mix(a,b,uv.y);
          a.xy+=vec2(-w.y,w.x)*q.x+w*.08*q.y;
        `:`
          vec3 v=instanceMatrix[0].xyz;
          float s=sin(v.z),c=cos(v.z);
          a.xy+=mat2(c,s,-s,c)*(v.xy*q);
        `}
        gl_Position=projectionMatrix*a;
      }`,
    fragmentShader:`
      varying vec2 q; varying vec3 pigment; varying float alpha;
      void main(){
        ${strip?`
          float r=abs(q.x);
          float core=1.-smoothstep(.023,.072+min(.22,fwidth(q.x)),r);
          float ribbon=exp(-r*4.1)*(1.-smoothstep(.6,1.,r));
          vec3 col=pigment*(1.31+.54*ribbon)+vec3(1.5,1.63,1.72)*core;
          gl_FragColor=vec4(col,alpha*min(1.,core+.74*ribbon));
        `:`
          vec2 u=abs(q);
          float d=length(q);
          float ray=max(u.x,u.y)+2.7*min(u.x,u.y);
          float f=exp(-3.*d)+1.-smoothstep(.17,.96,ray);
          gl_FragColor=vec4(pigment*2.5+vec3(f*.41),min(1.,f)*alpha*(1.-smoothstep(.7,1.,d)));
        `}
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(geo,mat,capacity)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=6
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const colors=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
  colors.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor=colors
  const color=new T.Color()
  scene.add(mesh)
  function put(x,y,z,u,v,w,hue,opacity=1,width=0){
    if(mesh.count>=capacity||opacity<=0)return
    const k=mesh.count++,i=16*k,m=mesh.instanceMatrix.array
    m[i]=u;m[i+1]=v;m[i+2]=w;m[i+4]=width
    m[i+12]=x;m[i+13]=y;m[i+14]=z;m[i+15]=opacity
    const c=hue.isColor?hue:color.set(hue),ci=k*3,ca=colors.array
    ca[ci]=c.r;ca[ci+1]=c.g;ca[ci+2]=c.b
  }
  return {put,begin(){mesh.count=0},end(){
    mesh.visible=mesh.count>0
    if(mesh.visible){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }}
}

export function createStormArt(scene){
  const disc=new T.PlaneGeometry(2,2).rotateX(-PI/2)
  const ring=meshPool(scene,disc,engraving,18)
  const wave=meshPool(scene,disc,surge,10)
  const dome=meshPool(scene,new T.SphereGeometry(1,48,24),shield,4)
  const torus=meshPool(scene,new T.TorusGeometry(1,.04,12,96).rotateX(-PI/2),shock,8)
  const dust=sprites(scene,false,680), arc=sprites(scene,true,900)
  const pools=[ring,dome,torus,dust,arc,wave]
  const spot=new T.PointLight(blue,0,5)
  scene.add(spot)
  const bead=dust.put
  function flash(p,color,intensity){
    if(intensity<=spot.intensity)return
    spot.position.copy(p);spot.position.y+=1.4
    if(color.isColor)spot.color.copy(color)
    else spot.color.set(color)
    spot.intensity=intensity
  }
  function bolt(p,start,q,end,time,power,hue=blue,width=.105){
    if(power<=0)return
    const a=p.x,b=p.y+start,c=p.z,dx=q.x-a,dy=q.y+end-b,dz=q.z-c
    const len=Math.hypot(dx,dy,dz)
    const lift=Math.abs(dy)<.12 ? .19 : 1
    let x=a,y=b,z=c
    for(let j=1;j<=16;j++){
      const u=j/16,f=floor(time*19)*39+j,e=min(.67,len*.094)*sin(PI*u)
      const tx=a+dx*u+e*sin(f*81),ty=b+dy*u+lift*e*cos(39*f),tz=c+dz*u+e*sin(f*17)
      arc.put(x,y,z,tx,ty,tz,hue,power,width)
      if(j%5===0){
        const sx=x+e*cos(f)*2,sy=y+.16*dy+lift*e*sin(f),sz=z+e*sin(f)*2
        arc.put(x,y,z,sx,sy,sz,hue,power*.79,width*.52)
        arc.put(sx,sy,sz,sx+dx*.08+e,sy+dy*.1,sz+dz*.06,gold,power*.69,width*.38)
      }
      x=tx;y=ty;z=tz
    }
  }
  const q=new T.Vector3(), tip=new T.Vector3()
  function radial(p,a,r,h=0){return q.set(p.x+r*cos(a),p.y+h,p.z+r*sin(a))}
  function motes(p,time,r,h,n,hue,power,rain=false){
    for(let j=0;j<n;j++){
      const u=(time*.74+noise(j))%1,a=TAU*noise(j+47)+time*1.48
      const w=.039+.093*noise(j+6),d=r*(.42+.57*noise(j+33))
      bead(p.x+d*cos(a),p.y+h*(rain?1-u:u),p.z+d*sin(a),rain?.029:w,
        rain?.37:w*1.7,rain?.085:a,j%3?hue:gold,sin(PI*u)*power)
    }
  }
  // Time in seconds since impact. Particles inherit radial momentum,
  // coast upwards and drift down as the expanding crest loses energy.
  function impact(p,t,r,hue,strength=1){
    if(t<0 || t>=.78)return
    const u=t/.78,front=1-(1-u)**3,power=strength*(1-smooth(u,.24,1))
    wave.place(p,.053,r*(.12+.88*front),hue,t,power)
    flash(p,hue,8*power*(1-smooth(t,.02,.33)))
    for(let i=0;i<24;i++){
      const a=i*2.4+u*.25,d=(.16+.72*noise(i+31))*r*front
      const h=.06+u*(1-u)*(1.3+3.4*noise(i+11))
      bead(p.x+cos(a)*d+.21*u,h+p.y,p.z+sin(a)*d,.042,.105,a,i%3?hue:gold,power)
    }
  }
  function draw({age:a,index,p,s,center,chain,recipients,life},enemies){
    const fade=1-smooth(a,life*.63,life)
    const r=s.radius
    if(index===0){
      const f=smooth(a,0,.21)
      tip.lerpVectors(p,center,f);tip.y+=1.01+.54*sin(PI*f)
      bead(tip.x,tip.y,tip.z,.47,.47,a*4,blue,fade)
      bead(tip.x,tip.y,tip.z,.28,.73,-a*5,gold,fade)
      flash(tip,blue,5*fade*(1-smooth(a,.18,.42)))
      impact(center,a-.2,1.92,blue)
      ring.place(center,.077,1.23,blue,a,fade*f)
      bolt(p,1.15,tip,0,a,fade)
      for(let i=0;i<chain.length;i++){
        const point=chain[i].position
        if(i>0 && a>.18+i*.06)bolt(chain[i-1].position,1,point,1,a,fade)
        bolt(point,1.08,point,.03,a,fade,blue,.068)
        motes(point,a,.78,1.58,24,blue,fade)
      }
    }
    if(index===1){
      const wave=smooth(a,.16,.83)
      const radius=.53+(r-.53)*wave
      ring.place(p,.068,radius,blue,a,fade)
      torus.place(p,.18,radius,blue,a,fade)
      for(let j=0;j<9;j++)bolt(p,.26,radial(p,j*TAU/9+a*.5,radius),.29,a,fade,blue,.083)
      impact(p,a-.23,r*1.08,blue)
      motes(p,a,radius,1.55,64,gold,fade)
    }
    if(index===2){
      impact(p,a-.16,r*.86,leaf)
      ring.place(p,.08,r*smooth(a,.08,1.4),leaf,a,1-smooth(a,.8,1.64))
      for(const u of recipients){
        const v=u.position
        ring.place(v,.12,1.43,leaf,a,fade)
        torus.place(v,1.96+.13*sin(a*5),.53,gold,a,fade)
        motes(v,a,1.14,2.82,64,leaf,fade)
        const pulse=1-smooth(a%1,.09,.42)
        bolt(v,.22,radial(v,a*4,.69,2.06),0,a,pulse*fade*.72,leaf,.058)
        flash(v,gold,4.4*fade*pulse)
      }
    }
    if(index===3){
      const f=fade*smooth(a,0,.16)
      const pulse=1-smooth(a%s.interval,.4,.73)
      ring.place(center,.094,r,violet,a,f)
      ring.place(center,4.15,r*.62,blue,-a*1.33,f)
      torus.place(center,4.21,r*.55,violet,a,f)
      bolt(center,4.24,center,.16,a,f*pulse,blue,.172)
      for(let j=0;j<3;j++){
        const theta=j*TAU/3+a*1.91
        tip.copy(radial(center,theta,r*.52,4.22))
        bolt(tip,0,radial(center,theta+.55,r*.4),0,a,f*pulse,violet,.123)
      }
      if(a>.15)impact(center,(a-.15)%s.interval,r*.87,blue,f)
      flash(center,violet,5*f*pulse)
      motes(center,a,2.4,4,68,blue,f)
    }
    if(index===4){
      for(const u of recipients)if(u.shield>0){
        const v=u.position,w=smooth(a,0,.29),f=1-smooth(a,6.28,7)
        impact(v,a,2.12,blue)
        const pulse=1-smooth(a%1,.13,.46)
        tip.copy(radial(v,a*2,1.5,.85))
        bolt(tip,0,radial(v,a*2+1.37,1.48,.99),0,a,pulse*f,blue,.063)
        motes(v,a,1.42,2.05,22,blue,f*.62)
        flash(v,blue,3.6*pulse*f)
        dome.place(v,.75,1.59*w,blue,a,f)
        ring.place(v,.09,1.54*w,blue,a,f)
        for(let j=0;j<12;j++){
          const angle=j*TAU/12+a*2
          radial(v,angle,w*1.57,.89+.43*sin(angle*2+a))
          bead(q.x,q.y,q.z,.13,.24,angle,j%2?blue:gold,f)
        }
        for(const e of enemies)if(e.position.distanceToSquared(v)<4.84)
          bolt(v,.95,e.position,1,a,f*(1-smooth(a%1,.12,.38)),blue,.066)
      }
    }
    if(index===5){
      const big=smooth(a,0,.84),f=fade*smooth(a,0,.19)
      for(let j=0;j<3;j++){
        const d=r*big*(1-j*.34)
        ring.place(p,.085+.035*j,d,j%2?gold:violet,(j%2?1:-1)*a,f*(.85-.16*j))
        ring.place(p,6.9+j*.29,d*.75,j%2?violet:gold,(j%2?-1:1)*a,f*(.74-.14*j))
      }
      motes(p,a,r*.8,7.1,180,blue,f,true)
      motes(p,a,r*.51,4,95,gold,f)
      if(a>.65){
        for(let j=0;j<13;j++){
          const d=1.95+5.12*noise(j+1),theta=j*2.4
          const strike=max(0,1-Math.abs((a-.76-j*.047)%1.03)*1.83)
          radial(p,theta,d)
          bolt(q,7,q,0,a,f*strike,j%3?blue:gold,.21)
          bead(q.x,q.y+.34,q.z,.43,1.54,0,gold,strike*f)
        }
        for(const e of enemies)if(e.position.distanceToSquared(p)<r*r)
          bolt(e.position,7,e.position,0,a,f,blue,.18)
        impact(p,a-.88,r*1.08,gold,f)
        flash(p,blue,6*f*(1-smooth(a,.92,1.51)))
      }
    }
  }
  return {draw,begin(){spot.intensity=0;for(const pool of pools)pool.begin()},end(){for(const pool of pools)pool.end()}}
}
