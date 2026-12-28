import * as T from 'three'

// Tile coordinates are periodic, including derivatives across each boundary.
// Linear RGB + cavity, tangent XY + roughness + relief. No atlas edge bleed.
export const finishes=['limestone','meadow','ruins','cedar','cliff','snow','linen']
const N=512,area=N*N
const {sin,cos,abs,floor,min,max,hypot}=Math
const frac=x=>x-floor(x),clamp=x=>max(0,min(1,x))
const hash=(x,y)=>frac(sin(x*91.37+y*79.33)*43758.5453)
let maps
export function painterlyAtlas(){
  if(maps)return maps
  const color=new Uint8Array(area*4*finishes.length),relief=new Uint8Array(color.length)
  const height=new Float32Array(area)
  for(let layer=0;layer<finishes.length;layer++){
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const u=x/N,v=y/N,a=u*2*Math.PI,b=v*2*Math.PI
      const i=(layer*area+y*N+x)*4
      const speck=hash(x,y)-.5,swirl=sin(a*3+b*2)+.51*cos(b*7-a)+.26*sin(19*a-5*b)
      let l=.82+.048*swirl+.07*speck,r=1,g=1,blue=1,h=.52,ao=1,rough=.79
      if(layer===0||layer===2){
        const wall=layer===2
        const t=v*(wall?4:7)+.025*swirl+.011*sin(13*a)
        const row=floor(t),bias=hash(0,(row+8*7)%(wall?4:7))
        const s=u*(wall?3:5)+bias+.036*sin(b*4)+.01*cos(17*b)
        const X=frac(s)-.5,Y=frac(t)-.5
        const d=min(.5-abs(X),.5-abs(Y),.66*(.935-abs(X)-abs(Y)))+.014*speck
        const bevel=clamp((d-.012)*18),stone=hash((floor(s)+15)%(wall?3:5),bias)
        const moss=clamp((.16-d)*8)*clamp(.34+swirl*.62+speck+.4*sin(a*24))
        const sun=wall?clamp(1-abs(hypot(X,Y*.69)-.186-.026*cos(12*Math.atan2(Y,X)))*93):0
        h=.19+.47*bevel+.08*stone-.12*sun
        l=(.45+.45*bevel+.18*stone+.07*swirl-.21*sun)*(.95+.1*speck)
        r=1-.62*moss;g=.94-.22*moss;blue=.83-.59*moss
        ao=.67+.33*bevel;rough=.89-.19*bevel
        if(!wall){
          h=.34+.22*bevel+.035*stone
          l=(.71+.20*bevel+.105*stone+.05*swirl)*(.97+.06*speck)
          r=1-.26*moss;g=.978-.12*moss;blue=.92-.28*moss
          ao=.89+.11*bevel
        }
      }else if(layer===1){
        const brush=sin(56*a-19*b+3*swirl+2*cos(13*b))
        const clover=clamp((sin(17*a+swirl)*cos(14*b)+.22*sin(38*a+22*b)-.74)*6)
        h+=.035*brush+.09*clover
        l+=.055*brush+.11*clover+.026*sin(24*b+swirl)
        r=.74+.21*clover;g=1.11;blue=.76
        ao=.91+.08*brush
      }else if(layer===3){
        const grain=sin(46*b+3*swirl+sin(14*b)),gap=abs(sin(5*b))
        const nail=hypot(abs(frac(u*2)-.5)-.42,abs(frac(v*5)-.5)-.31)<.033
        h+=.045*grain-.22*clamp(1-gap*8)+(nail?.12:0)
        l+=.09*grain+.06*sin(95*b+swirl)
        if(nail||gap<.076)l*=.38
        g=.87;blue=.72;rough=nail?.35:.76
      }else if(layer===4){
        const line=frac(8*v+swirl*.32+abs(sin(6*a))*.16)
        const facet=floor((line+.1*speck)*5)/5
        h+=.21*facet;l+=.27*facet-.15;blue=1.08
      }else if(layer===5){
        l=.91+.032*swirl+.13*speck;r=.88;g=.96;blue=1.08
        h+=speck*.052;rough=speck>.475?.24:.84
      }else{
        const weave=sin(128*a)*sin(128*b),check=(sin(4*a)>0?1:0)+(cos(4*b)>0?1:0)
        l=.98+.09*weave-.095*check
        blue=g=1-.24*check
        if(abs(sin(8*a))<.1||abs(cos(8*b))<.1)l*=.73
        h+=.022*weave;rough=.95
      }
      height[y*N+x]=h+.014*speck
      color[i]=255*clamp(r*l);color[i+1]=255*clamp(g*l);color[i+2]=255*clamp(blue*l);color[i+3]=255*ao
      relief[i+2]=255*rough;relief[i+3]=255*clamp(height[y*N+x])
    }
    const at=(x,y)=>height[(y&511)*N+(x&511)]
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=(layer*area+y*N+x)*4
      relief[i]=255*clamp(.5+1.26*(at(x-1,y)-at(x+1,y)))
      relief[i+1]=255*clamp(.5+1.26*(at(x,y-1)-at(x,y+1)))
    }
  }
  function texture(data){
    const t=new T.DataArrayTexture(data,N,N,finishes.length)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter
    t.generateMipmaps=t.needsUpdate=true
    t.anisotropy=4
    return t
  }
  return maps={paintMap:{value:texture(color)},finishMap:{value:texture(relief)}}
}

export function paint(shader,coord,blend=''){
  Object.assign(shader.uniforms,painterlyAtlas())
  shader.fragmentShader='uniform highp sampler2DArray paintMap,finishMap;\n'+shader.fragmentShader.replace('#include <lights_physical_fragment>',`
    ${coord}
    vec4 pigment=texture(paintMap,atlasCoord);
    vec3 enamel=texture(finishMap,atlasCoord).rgb;
    ${blend}
    diffuseColor.rgb*=mix(vec3(1.),1.145*pigment.rgb*pigment.a,paintAmount);
    roughnessFactor=mix(roughnessFactor,enamel.z,.58*paintAmount);
    vec3 dp=dFdx(-vViewPosition),dq=dFdy(-vViewPosition);
    vec2 tx=dFdx(atlasCoord.xy),ty=dFdy(atlasCoord.xy);
    vec3 Tdir=dp*ty.y-dq*tx.y,Bdir=dq*tx.x-dp*ty.x;
    float gain=sign(tx.x*ty.y-tx.y*ty.x)*inversesqrt(max(1.e-12,max(dot(Tdir,Tdir),dot(Bdir,Bdir))));
    normal=normalize(normal+paintAmount*gain*(Tdir*(enamel.x*2.-1.)+Bdir*(enamel.y*2.-1.)));
    #include <lights_physical_fragment>`)
  softSun(shader)
}
export function softSun(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
      float incidence=dot(normal,directionalLights[0].direction);
      float wrap=smoothstep(-.16,.34,incidence);
      reflectedLight.directDiffuse*=mix(.83,1.107,wrap);
      reflectedLight.indirectDiffuse*=mix(vec3(.96,.984,1.05),vec3(1.),wrap);
    #endif`)
}
