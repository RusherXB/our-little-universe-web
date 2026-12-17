import * as T from 'three'
import { BLOSSOM_POND, ORCHARD_POND, WORLD_HALF } from './island.js'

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

// Cache the nearest emitter in each half-metre cell. The shader evaluates
// distance in 3D so a light below a bridge won't illuminate the roof above.
export function lightAtlas(points) {
  const n = 4 * WORLD_HALF
  const data = new Uint8Array(n * n * 4)
  for (const p of points) {
    const x = (p.x + WORLD_HALF) * 2,
      z = (p.z + WORLD_HALF) * 2
    for (let j = Math.floor(z) - 11; j <= z + 11; j++)
      for (let i = Math.floor(x) - 11; i <= x + 11; i++) {
        const u = x - i - 0.5,
          v = z - j - 0.5
        const power = Math.round(255 * Math.max(0, 1 - (u * u + v * v) / 121))
        const k = (j * n + i) * 4
        if (power > data[k + 3]) {
          data[k] = 128 + u * 11
          data[k + 1] = Math.min(255, (p.y + 2) * 5)
          data[k + 2] = 128 + v * 11
          data[k + 3] = power
        }
      }
  }
  const map = new T.DataTexture(data, n, n)
  map.needsUpdate = true
  return map
}

const pondTest = (p) =>
  `if(length((point-vec2(${p.x.toFixed(1)},${p.z.toFixed(1)}))/vec2(${p.rx},${p.rz}))<1.)return ${p.waterY};`

export const optics = /*glsl*/ `
uniform mat4 unproject;
uniform vec3 eye;
uniform vec2 sunScreen;
uniform float time,shafts,quality,aerial,shaftLight;
uniform sampler2D depthMap,cells,weather,lamps;
float level(vec2 point){
  // Mill race and aqueduct follow the same grade as their stone channel.
  float u=point.x+170.;
  if(abs(u)<.48 && point.y>=-158.1 && point.y<=-136.18)return 23.36;
  if(u>=-.5 && u<=18.5 && abs(point.y+136.1-.37*sin(.65*u))<.64)
    return 17.43-.013*u-.083*max(0.,u-7.);
  ${pondTest(BLOSSOM_POND)}
  ${pondTest(ORCHARD_POND)}
  return 0.;
}
vec3 reconstruct(vec2 uv){
  vec4 p=unproject*vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.);
  return p.xyz/p.w;
}
vec3 atmosphere(vec3 c){
  if(aerial>.5)return c;
  vec3 p=reconstruct(v);
  float range=length(p-eye);
  if(range<235.){
    // A fine veil separates distant tree lines while the near paths stay saturated.
    float haze=smoothstep(37.,155.,range)*day;
    c=mix(c,mix(vec3(.51,.57,.74),vec3(dot(c,vec3(.26,.64,.1))),.51),haze*.29*(1.-smoothstep(185.,235.,range)));
    float line=level(p.xz);
    float depth=line-p.y;
    vec3 receiver=p;
    if(depth>0. && eye.y>=line){
      receiver=mix(p,eye,depth/max(.001,eye.y-p.y));
      if(depth<6. && range<105.){
        vec2 st=p.xz+vec2(.31,.46)*p.y;
        vec2 drift=time*vec2(.028,-.021);
        vec2 warp=texture2D(weather,st*.13+drift).gb-.5;
        vec2 uv=v+warp*vec2(.0027,.0043)*smoothstep(.04,.75,depth);
        vec3 through=reconstruct(uv);
        // Reject samples outside this body of water or across a dry silhouette.
        if(through.y<line-.035 && abs(through.y-p.y)<.65 && abs(level(through.xz)-line)<.025)
          c=mix(c,texture2D(frame,uv).rgb,.68);
        float glint=texture2D(cells,st*.119+drift*.41+.023*warp).r;
        if(quality>1.) {
          float second=texture2D(cells,st.yx*.156-drift*.62-.027*warp).r;
          glint=.51*(glint+second)+1.6*glint*second;
        }
        float light=glint*smoothstep(.02,.46,depth)*(1.-smoothstep(1.9,5.5,depth));
        c*=mix(vec3(1.),vec3(.38,.969,1.14),smoothstep(0.,2.85,depth));
        c+=vec3(.71,1.,.94)*light*(.011+.177*day)*smoothstep(.04,.48,c.g);
      }
    }
    if(abs(depth)<.25)c*=mix(vec3(.62,.72,.81),vec3(1.),smoothstep(.0,.24,abs(depth)));
    if(day<.98){
      vec2 grid=2.*(receiver.xz+${WORLD_HALF}.);
      vec4 lamp=texture2D(lamps,grid/${4 * WORLD_HALF}.)*255.;
      if(lamp.a>0.){
        vec2 delta=((lamp.rb-128.)/11.+.5-fract(grid))*.5;
        float d=dot(delta,delta)+pow(abs(receiver.y+2.-lamp.g*.2)*.61,2.);
        float warmth=exp(-.32*d)*min(1.,lamp.a*.041);
        c+=(1.-day)*warmth*vec3(.31,.116,.03)*(.97+.03*sin(time*4.6+lamp.g));
      }
    }
    float cloud=texture2D(weather,receiver.xz*.0062+vec2(.0031,.001)*time).r;
    c*=1.-vec3(.135,.118,.061)*day*smoothstep(.38,.64,cloud);
  }
  if(shaftLight>.0 && range<450.){
    vec2 stepUV=(sunScreen-v)*(.32/shafts);
    float sum=0.;
    for(int i=0;i<12;i++){
      if(float(i)>=shafts)break;
      vec2 uv=v+stepUV*(float(i)+.5);
      float z=texture2D(depthMap,uv).r;
      sum+=smoothstep(.996,1.,z)*(1.-float(i)/shafts);
    }
    c+=vec3(1.,.71,.38)*(sum/shafts)*shaftLight*exp(-length(v-sunScreen)*2.1);
  }
  return c;
}
// ACES fit with a restrained toe to retain the hand-painted night palette.
vec3 filmic(vec3 c){
  vec3 x=c*.76;
  vec3 curve=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
  return mix(c,curve,smoothstep(.045,.96,max(c.r,max(c.g,c.b)))*.81+.16);
}`
