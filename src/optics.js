import * as T from 'three'
export const ATLAS_SIZE = 768, CELL = .5
import { BLOSSOM_POND, ORCHARD_POND } from './island.js'
import { emitterProfile } from './world/lighting.js'

// Tileable Voronoi edge distances. Two animated projections share a single
// mipmapped texture instead of searching nine neighbouring cells per pixel.
export function causticMap(n = 256) {
  const data = new Uint8Array(n * n)
  const grid = 8
  const jitter = (x, z) => 0.5 + 0.39 * Math.sin(((x + grid) % grid) * 45.97 + ((z + grid) % grid) * 72.31)
  for (let i = 0; i < data.length; i++) {
    const x = ((i % n) * grid) / n,
      z = (Math.floor(i / n) * grid) / n
    let first = 10,
      second = 10
    for (let a = Math.floor(x) - 1; a <= Math.floor(x) + 1; a++)
      for (let b = Math.floor(z) - 1; b <= Math.floor(z) + 1; b++) {
        const d = (a + jitter(a, b) - x) ** 2 + (b + jitter(b, a + 2) - z) ** 2
        if (d < first) {
          second = first
          first = d
        } else second = Math.min(second, d)
      }
    data[i] = Math.round(255 * Math.exp(-14 * (Math.sqrt(second) - Math.sqrt(first))))
  }
  const map = new T.DataTexture(data, n, n, T.RedFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// Snap updates to 96 m boundaries. Offsets stay in metres across a recenter.
// Channel A packs 4 color temperature bands + 60 smooth strength bins:
//   0 = empty, otherwise 1 + colorIdx * 60 + bin (max 240).
// Hardware stays NearestFilter so packed offsets never smear into empty cells.
export function lightAtlas(points) {
  const n = ATLAS_SIZE
  const data = new Uint8Array(n * n * 4)
  const best = new Float32Array(n * n)
  const map = new T.DataTexture(data,n,n)
  const origin = new T.Vector2(Infinity,Infinity)
  map.userData.origin=origin
  map.userData.rebuilds=0
  map.recenter=(x,z)=>{
    if(Math.max(Math.abs(x-origin.x-n*CELL/2),Math.abs(z-origin.y-n*CELL/2))<64)return false
    const left=Math.round(x/96)*96-n*CELL/2, top=Math.round(z/96)*96-n*CELL/2
    if(left===origin.x && top===origin.y)return false
    const start=performance.now()
    origin.set(left,top)
    best.fill(0)
    data.fill(0)
    paint(left,top)
    map.needsUpdate=true
    map.userData.rebuilds++
    map.userData.lastMs=performance.now()-start
    return true
  }
  function paint(left,top){
  for (const p of points) {
    const prof = emitterProfile(p)
    const rad = p.atlasRadius ?? prof.atlasRadius ?? 5.0
    const str = p.atlasStrength ?? prof.atlasStrength ?? 0.5
    const colorIdx = p.colorIdx ?? prof.colorIdx ?? 1
    if (rad <= 0 || str <= 0) continue
    const pad = Math.ceil(rad/CELL)
    const rad2 = rad * rad
    const x = (p.x-left)/CELL,z = (p.z-top)/CELL
    if(x < -pad || z < -pad || x>=n+pad || z>=n+pad)continue
    for (let j = Math.floor(z) - pad; j <= Math.floor(z) + pad; j++) {
      if (j < 0 || j >= n) continue
      for (let i = Math.floor(x) - pad; i <= Math.floor(x) + pad; i++) {
        if (i < 0 || i >= n) continue
        const u = (x - i - 0.5)*CELL,
          v = (z - j - 0.5)*CELL
        const d2 = u * u + v * v
        if (d2 >= rad2) continue
        const fall = 1 - d2 / rad2
        const score = str * fall * fall
        const idx = j * n + i
        if (score > best[idx]) {
          best[idx] = score
          const k = idx * 4
          data[k] = Math.min(255, Math.max(0, Math.round(128 + u * 18)))
          data[k + 1] = Math.min(255, Math.max(0, Math.round(p.y<32?(p.y+2)*5:170+(p.y-32)*.5)))
          data[k + 2] = Math.min(255, Math.max(0, Math.round(128 + v * 18)))
          const bin = Math.min(59, Math.max(0, Math.round(Math.min(1, score) * 59)))
          data[k + 3] = 1 + colorIdx * 60 + bin
        }
      }
    }
  }
  }
  map.recenter(0,0)
  // Never hardware-filter packed (dx, y, dz, meta) offsets against empty (0,0,0,0) cells.
  map.magFilter = map.minFilter = T.NearestFilter
  map.generateMipmaps = false
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  map.needsUpdate = true
  return map
}

const pondTest = (p) =>
  `if(length((point-vec2(${p.x.toFixed(1)},${p.z.toFixed(1)}))/vec2(${p.rx},${p.rz}))<1.)return ${p.waterY};`

export const optics = /*glsl*/ `
uniform mat4 unproject;
uniform vec3 eye,airColor,solarRay;
uniform float hazeGain;
uniform vec2 sunScreen,px;
uniform float time,shafts,quality,aerial,shaftLight,causticsGain;
uniform sampler2D depthMap,cells,weather,lamps,bathymetry;
float level(vec2 point){
  #ifndef SEA_LEVEL_ONLY
  // Mill race and aqueduct follow the same grade as their stone channel.
  float u=point.x+170.;
  if(abs(u)<.48 && point.y>=-158.1 && point.y<=-136.18)return 23.36;
  if(u>=-.5 && u<=18.5 && abs(point.y+136.1-.37*sin(.65*u))<.64)
    return 17.43-.013*u-.083*max(0.,u-7.);
  ${pondTest(BLOSSOM_POND)}
  ${pondTest(ORCHARD_POND)}
  #endif
  return 0.;
}
vec3 reconstruct(vec2 uv){
  vec4 p=unproject*vec4(uv*2.-1.,textureLod(depthMap,uv,0.).r*2.-1.,1.);
  return p.xyz/p.w;
}
vec3 surfaceNormal(vec2 uv,vec3 p){
  vec3 pxR=reconstruct(min(uv+vec2(px.x,0.),vec2(.999)));
  vec3 pxU=reconstruct(min(uv+vec2(0.,px.y),vec2(.999)));
  vec3 dx=pxR-p,dy=pxU-p;
  if(dot(dx,dx)>.64||dot(dy,dy)>.64)return vec3(0.,1.,0.);
  vec3 n=cross(dx,dy);
  float len=length(n);
  if(len<.00001)return vec3(0.,1.,0.);
  n/=len;
  return dot(n,eye-p)<0.?-n:n;
}
uniform vec2 lampOrigin;
vec3 lampBounce(vec2 cell,vec2 grid,vec3 receiver,vec3 N){
  const float n=${ATLAS_SIZE}.;
  if(cell.x<0.||cell.y<0.||cell.x>=n||cell.y>=n)return vec3(0.);
  vec4 t=texture2D(lamps,(cell+.5)/n)*255.;
  if(t.a<.5)return vec3(0.);
  float meta=t.a-1.;
  float ci=floor(meta/60.);
  float pwr=mod(meta,60.)/59.;
  vec2 emXZ=(cell+.5)*${CELL}+(t.rb-128.)/18.;
  float emY=t.g<=170.?t.g*.2-2.:32.+(t.g-170.)*2.;
  vec3 toLight=vec3(emXZ.x-grid.x*${CELL},emY-receiver.y,emXZ.y-grid.y*${CELL});
  float d2=dot(toLight,toLight);
  // Steep inverse-square-inspired falloff, windowed smoothly to zero before cell edge.
  float atten=1./(1.+d2*.92);
  float edge=smoothstep(0.,.18,pwr);
  float horiz2=dot(toLight.xz,toLight.xz);
  // Suppress flat wash across vertical stone lantern shafts/roof tops directly around the firebox.
  float nearShaft=mix(.14,1.,smoothstep(.22,.92,horiz2));
  vec3 L=toLight/sqrt(max(d2,.0001));
  float facing=clamp(dot(N,L)*.76+.24,.10,1.);
  vec3 tint=ci<.5?vec3(1.,.38,.09):ci<1.5?vec3(1.,.58,.20):ci<2.5?vec3(1.,.66,.30):vec3(.36,.88,.80);
  float flk=ci<.5?(.93+.07*sin(time*7.3+t.g)):(.97+.03*sin(time*4.2+t.g));
  return tint*atten*edge*facing*nearShaft*pwr*flk;
}
uniform float aoSamples,contactAO,projectionScale,dusk;
// Estimate the visible hemisphere in a local 38 cm neighbourhood. A sloped
// plane contributes nothing. Reject depth jumps instead of outlining silhouettes.
float contactShade(vec3 p){
  float range=length(p-eye);
  if(aoSamples<1. || contactAO<=0. || range>31.)return 0.;
  vec3 N=surfaceNormal(v,p);
  float radius=clamp(.32*projectionScale/(px.y*max(range,.2)),3.,42.);
  vec2 axis=vec2(.924,.383);
  float blocked=0.;
  for(int i=0;i<8;i++){
    if(float(i)>=aoSamples)break;
    vec2 uv=v+axis*px*radius*(.26+.69*mod(float(i)*.625,1.));
    vec3 delta=reconstruct(clamp(uv,px,1.-px))-p;
    float d2=dot(delta,delta);
    float w=max(0.,1.-d2/.1444);
    blocked+=w*w*max(0.,(dot(N,delta)-.006)*inversesqrt(d2+.0002)-.08);
    axis=mat2(-.737,.676,-.676,-.737)*axis;
  }
  return min(.34,blocked*1.48*contactAO/aoSamples)*(1.-smoothstep(17.,31.,range));
}
vec3 atmosphere(vec3 c,vec3 p,float scatter){
  if(aerial>.5)return c;
  float range=length(p-eye);
  if(range<235.){
    float line=level(p.xz);
    float depth=line-p.y;
    vec3 receiver=p;
    if(depth>0. && eye.y>=line){
      receiver=mix(p,eye,depth/max(.001,eye.y-p.y));
      // Keep cost bounds outside the support of every fade. The previous
      // tint changed abruptly at 6 m depth and a camera range of 105 m.
      if(depth<24. && range<220.){
        float visibility=exp(-max(depth,0.)*.16)*(1.-smoothstep(90.,220.,range));
        // Submerged arch footings write opaque depth even under deep,
        // reflective water. Only refract and shade the visible shelf.
        vec2 bedSize=vec2(textureSize(bathymetry,0));
        float shelf=texture2D(bathymetry,.5+receiver.xz/bedSize).r;
        visibility*=1.-smoothstep(5.,16.,line-shelf);
        vec2 st=p.xz+vec2(.31,.46)*p.y;
        vec2 drift=time*vec2(.028,-.021);
        vec2 warp=texture2D(weather,st*.13+drift).gb-.5;
        vec2 offset=warp*vec2(.0027,.0043)*smoothstep(.04,.75,depth);
        vec2 uv=clamp(v+offset,vec2(.001),vec2(.999));
        vec3 through=reconstruct(uv);
        vec2 border=min(uv,1.-uv);
        float valid=smoothstep(.002,.03,min(border.x,border.y))
          *smoothstep(.035,.22,line-through.y)
          *(1.-smoothstep(.12,.65,abs(through.y-p.y)))
          *(1.-smoothstep(.012,.04,abs(level(through.xz)-line)));
        c=mix(c,texture2D(frame,uv).rgb,.68*valid*visibility);
        float glint=texture2D(cells,st*.119+drift*.41+.023*warp).r;
        if(quality>1.) {
          float second=texture2D(cells,st.yx*.156-drift*.62-.027*warp).r;
          glint=.53*(glint+second)+1.86*glint*second;
        }
        float light=glint*smoothstep(.02,.46,depth)*exp(-max(depth,0.)*.55);
        // Pure Beer-Lambert attenuation tames bright snow/sand shelves smoothly into deep teal.
        vec3 bedAtten=exp(-vec3(.71,.19,.095)*max(depth,0.));
        c=mix(c,c*bedAtten,visibility);
        c+=vec3(.68,.95,.92)*light*visibility*(.011+.21*day)*smoothstep(.04,.48,c.g)*causticsGain;
      }
    }
    if(abs(depth)<.25)c*=mix(vec3(.78,.85,.91),vec3(1.),smoothstep(.0,.24,abs(depth)));
    if(day<1.){
      vec2 grid=(receiver.xz-lampOrigin)/${CELL};
      vec2 base=floor(grid-.5);
      vec2 f=grid-.5-base;
      vec2 s=f*f*(3.-2.*f);
      float nAtlas=${ATLAS_SIZE}.;
      float hasAny=texture2D(lamps,(base+.5)/nAtlas).a
        +texture2D(lamps,(base+vec2(1.5,.5))/nAtlas).a
        +texture2D(lamps,(base+vec2(.5,1.5))/nAtlas).a
        +texture2D(lamps,(base+vec2(1.5,1.5))/nAtlas).a;
      if(hasAny>.001){
        vec3 N=surfaceNormal(v,receiver);
        vec3 l00=lampBounce(base,grid,receiver,N);
        vec3 l10=lampBounce(base+vec2(1.,0.),grid,receiver,N);
        vec3 l01=lampBounce(base+vec2(0.,1.),grid,receiver,N);
        vec3 l11=lampBounce(base+vec2(1.,1.),grid,receiver,N);
        vec3 bounce=mix(mix(l00,l10,s.x),mix(l01,l11,s.x),s.y);
        // Albedo-multiplied warm bounce (no milky cream decal wash); restrained ~38% strength
        // because the 6 pooled PBR PointLights carry near-field crisp lighting & shadow fill.
        float luma=dot(c,vec3(.24,.69,.07));
        vec3 albedoProxy=mix(vec3(luma),c,.55);
        vec3 warmFill=bounce*(albedoProxy*1.32+vec3(.014,.010,.007));
        c+=(1.-smoothstep(184.,235.,range))*(1.-day)*warmFill*.36;
      }
    }
    vec2 deck=receiver.xz/360.+solarRay.xz*(1.-receiver.y/360.)/(max(0.,solarRay.y)+.076);
    float cloud=texture2D(weather,deck*vec2(.11,.156)+vec2(.00135,.00045)*time).r;
    c*=1.-vec3(.155,.133,.097)*smoothstep(.06,.28,solarRay.y)*smoothstep(.45,.61,cloud)*(1.-smoothstep(165.,235.,range));
  }
  // Low valley haze separates distant tree lines without veiling the foreground.
  float layer=1.-smoothstep(12.,106.,max(eye.y,p.y));
  float haze=.105*smoothstep(22.,175.,range)+.14*smoothstep(92.,525.,range);
  c=mix(c,airColor,min(.42,haze*hazeGain)*(.55+.45*layer)*(1.-smoothstep(.0,.5,aerial))
    *(1.-step(.999999,texture2D(depthMap,v).r)));
  if(shaftLight>0.){
    vec2 direction=(v-sunScreen)*vec2(px.y/px.x,1.);
    float volume=smoothstep(.3,6.,range)*(1.-smoothstep(180.,680.,range));
    c+=mix(vec3(1.,.89,.66),vec3(1.,.58,.22),dusk)*scatter*shaftLight*volume*exp(-length(direction)*4.2);
  }
  return c;
}
// ACES fit with a restrained toe to retain the hand-painted night palette.
vec3 filmic(vec3 c){
  vec3 x=c*.76;
  vec3 curve=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
  float peak=max(c.r,max(c.g,c.b));
  vec3 graded=mix(c,curve,mix(.16,1.,smoothstep(.045,1.32,peak)));
  // Ease intense filaments into paper white without clipping their colour.
  vec3 hot=max(graded-.82,0.);
  return min(graded,.82)+hot/(1.+hot*2.65);
}`
