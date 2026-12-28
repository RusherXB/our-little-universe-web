import * as T from 'three'
import {floraRadius} from '../distance.js'

// A rolling lattice, anchored to integer world cells, independent of the
// authored garden parcels. No re-seeding, readbacks or uploads during travel.
export function understory(root,sky,bed,routes,plots){
  const g=new T.InstancedBufferGeometry(),positions=[],offsets=[],faces=[]
  // Each draw instance covers a 12 m patch. Cull entire patches on CPU.
  for(let k=0;k<144;k++)for(let j=0;j<4;j++){
    const i=positions.length/3
    for(let v=0;v<5;v++)offsets.push(k%12,Math.floor(k/12))
    const a=j*2.4,x=Math.sin(a),z=Math.cos(a)
    const h=.18+.035*Math.cos(j*8)
    positions.push(x*.09-z*.047,-.04,z*.09+x*.047,x*.09+z*.047,-.04,z*.09-x*.047,
      x*.205-z*.029,h*.87,z*.205+x*.029,x*.205+z*.029,h*.87,z*.205-x*.029,x*.226,h,z*.226)
    faces.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4)
  }
  g.setIndex(faces)
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('cellOffset',new T.Float32BufferAttribute(offsets,2))
  const origin=new T.InstancedBufferAttribute(new Float32Array(32*32*2),2)
  g.setAttribute('origin',origin)
  const focus={value:new T.Vector2()}
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{focus,plots:{value:plots},bed:{value:bed},paths:{value:routes},radius:floraRadius,clock:sky.uniforms.seconds,environmentLight:sky.uniforms.environmentLight},
    vertexShader:`
      uniform sampler2D bed,paths,plots;
      uniform vec2 focus;
      uniform float radius,clock;
      attribute vec2 cellOffset,origin;
      varying vec3 hue;
      vec3 jitter(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.xxy+q.yzz)*q.zyx);
      }
      void main(){
        vec2 cell=origin+cellOffset;
        vec3 rnd=jitter(cell);
        vec2 site=cell+rnd.xy;
        float d=distance(site,focus);
        float fade=1.-smoothstep(radius*.54,radius,d);
        vec2 uv=.5+site/vec2(textureSize(bed,0));
        float y=textureLod(bed,uv,0.).r;
        float verge=textureLod(paths,uv,0.).r;
        float lawn=smoothstep(78.,124.,length(site))*textureLod(plots,uv,0.).r;
        float size=fade*smoothstep(.35,.92,y)*smoothstep(.27,.93,verge)*lawn;
        if(size<.005){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 v=position*size*(.63+.89*rnd.z);
        v.x+=max(0.,v.y)*.27*sin(clock*1.9+site.x+site.y*.77);
        bool snow=site.y< -752.&&site.x<630.;
        bool autumn=site.y<143.&&site.y>=-752.&&site.x>294.;
        vec3 base=snow?vec3(.27,.44,.48):autumn?vec3(.38,.19,.045):vec3(.101,.28,.038);
        vec3 tip=snow?vec3(.78,.94,1.):autumn?vec3(1.,.57,.1):vec3(.53,.79,.14);
        if(rnd.y>.93)tip=rnd.z>.5?vec3(1.,.46,.54):vec3(1.,.93,.55);
        hue=mix(base,tip,smoothstep(.0,.19,position.y));
        gl_Position=projectionMatrix*viewMatrix*vec4(vec3(site.x,y,site.y)+v,1.);
      }`,
    fragmentShader:`
      varying vec3 hue;
      uniform vec3 environmentLight;
      void main(){
        gl_FragColor=vec4(hue*environmentLight,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const m=new T.Mesh(g,mat)
  m.name='Continental fescue'
  m.userData.noMirror=true
  m.frustumCulled=false
  root.add(m)
  let lastX=Infinity,lastZ=Infinity,lastRadius=0
  return p=>{
    focus.value.set(p.x,p.z)
    m.visible=p.y<100
    const r=floraRadius.value
    if(Math.abs(lastX-p.x)+Math.abs(lastZ-p.z)<4&&r===lastRadius)return
    lastX=p.x;lastZ=p.z;lastRadius=r
    let n=0
    for(let z=Math.floor((p.z-r-6)/12)*12;z<p.z+r+6;z+=12){
      for(let x=Math.floor((p.x-r-6)/12)*12;x<p.x+r+6;x+=12){
        if((x+6-p.x)**2+(z+6-p.z)**2>(r+14)**2||(x+6)**2+(z+6)**2<69**2)continue
        origin.setXY(n++,x,z)
      }
    }
    g.instanceCount=n
    origin.needsUpdate=true
  }
}
