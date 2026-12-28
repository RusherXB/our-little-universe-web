import * as T from 'three'
import {paint} from './textures/painterlyAtlas.js'
import {hubs} from './world/hubs.js'
import { stoneNoise } from './mineral.js'

// Share the mipmapped mineral field. Project from object space on moving
// props and world space on static ground. No new atlas or material groups.
export function surface(options, kind = 'joinery') {
  const mat = new T.MeshStandardMaterial({ roughness: .84, ...options })
  const ground = kind === 'ground', bark = kind === 'bark'
  mat.customProgramCacheKey = () => 'grain/' + kind
  mat.onBeforeCompile = shader => {
    shader.uniforms.grainMap = { value: stoneNoise() }
    shader.vertexShader = 'varying vec3 grainP,grainN;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
      grainN = abs(normal);
      grainP = ${ground ? '(modelMatrix*vec4(transformed,1.)).xyz' : 'position'};
      #include <project_vertex>`)
    shader.fragmentShader = 'varying vec3 grainP,grainN; uniform sampler2D grainMap;\n' +
      shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec2 coord = ${ground ? 'grainP.xz' : bark ? 'vec2(grainP.x+.68*grainP.z,grainP.y)*vec2(13.,1.8)' : '(grainN.y>.65 ? grainP.xz : (grainN.x>grainN.z ? grainP.zy : grainP.xy))'};
        vec3 broad = texture2D(grainMap,coord*.18).rgb-.5;
        vec3 fine = texture2D(grainMap,coord*.87+.045*broad.rg).rgb-.5;
        float wet = ${ground ? '(1.-smoothstep(.0,.55,abs(grainP.y)+.09*broad.g))' : '0.'};
        float grain = .13*broad.g+.19*fine.g+.08*fine.b;
        ${ground ? '' : 'grain += .027*sin(62.*coord.x+8.*broad.r)*max(0.,1.-fwidth(coord.x)*25.);'}
        diffuseColor.rgb *= (1.+grain)*mix(vec3(1.),vec3(.89,.93,.96),wet)
          + vec3(.10,.03,-.07)*broad.r;
        roughnessFactor = clamp(roughnessFactor+.19*fine.r+.11*broad.g-.33*wet,.43,.98);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 perturb = mat3(viewMatrix)*vec3(fine.g,broad.g,fine.b);
        normal = normalize(normal+.083*perturb);
      `)
    if(kind==='relief'){
      relief(shader,mat)
      paint(shader,`
        float tile=cliff>.55?4.:snow>.46?5.:1.;
        float laid=max(cover,court);
        vec2 planar=tile==4.?(abs(N.x)>abs(N.z)?P.zy:P.xy):uv;
        // Use the baked relief at close range. Bound UV travel at grazing angles.
        vec3 facingEye=normalize(cameraPosition-P);
        float nearRelief=1.-smoothstep(5.,23.,length(vViewPosition));
        vec2 slope=facingEye.xz/max(.38,abs(facingEye.y));
        vec2 stoneUV=uv*.36;
        if(nearRelief>0. && laid>.01){
          float height=textureLod(finishMap,vec3(stoneUV,0.),1.).a;
          stoneUV+=slope*(height-.51)*.032*nearRelief;
        }
        vec3 atlasCoord=vec3(planar*.48+.21*tint.rg,tile);
        float paintAmount=smoothstep(.12,.65,y)*(.77+.23*laid);
      `,`
        vec3 pavingUV=vec3(stoneUV,0.);
        pigment=mix(pigment,texture(paintMap,pavingUV),laid);
        enamel=mix(enamel,texture(finishMap,pavingUV).rgb,laid);
      `)
    }else if(bark||kind==='joinery')paint(shader,`
      vec3 atlasCoord=vec3(coord*.58,3.);
      float paintAmount=.49;`)

  }
  return mat
}

// Terrain instances carry only their origin. The same texel supplies the
// elevation to the shore, water and map, even when a patch changes LOD.
function relief(shader,mat){
  shader.uniforms.landBed={value:mat.userData.bed}
  shader.uniforms.routes={value:mat.userData.routes}
  shader.uniforms.canopy={value:mat.userData.canopy}
  shader.uniforms.breeze=mat.userData.sky.seconds
  shader.uniforms.sunDay=mat.userData.sky.day
  shader.uniforms.dapple=mat.userData.sky.dapple
  shader.vertexShader=`
    uniform sampler2D landBed;
    varying vec3 terrainNormal;
    float elev(vec2 p){
      vec2 n=vec2(textureSize(landBed,0));
      return texture2D(landBed,.5+p/n).r;
    }
  `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
    vec2 site=instanceMatrix[3].xz+position.xz;
    vec2 ex=vec2(1.,0.);
    vec3 objectNormal=normalize(vec3(elev(site-ex)-elev(site+ex),2.,elev(site-ex.yx)-elev(site+ex.yx)));
    terrainNormal=objectNormal;
  `).replace('#include <begin_vertex>',`
    vec3 transformed=vec3(position.x,elev(site),position.z);
  `).replace('grainN = abs(normal);','grainN=abs(objectNormal);')
    .replace('grainP = position;', 'grainP = vec3(site.x,transformed.y,site.y);')
  shader.fragmentShader=`
    uniform sampler2D routes,canopy;
    uniform float breeze,sunDay,dapple;
    varying vec3 terrainNormal;
    vec2 stoneCell(vec2 p){
      vec2 id=floor(p),q=fract(p);
      vec2 seed=fract(sin(vec2(dot(id,vec2(41.,73.)),dot(id,vec2(11.,97.))))*3271.);
      vec2 d=(q-.5-(seed-.5)*.39)*vec2(.88,1.17);
      return vec2(length(d)+.16*seed.y,seed.x);
    }
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec3 P=grainP;
    vec2 uv=P.xz;
    float y=P.y;
    vec3 N=normalize(terrainNormal);
    vec3 tint=texture2D(grainMap,uv*.032).rgb;
    float patchiness=.43*tint.r+.37*broad.r+.22*fine.g;
    float border=40.*(patchiness-.4);
    float amber=smoothstep(260.,426.,P.x+border);
    float snow=1.-smoothstep(-978.,-729.,P.z+border);
    float slate=smoothstep(624.,944.,P.x)*snow;
    float reef=smoothstep(162.,360.,P.z)*smoothstep(247.,456.,P.x);
    vec3 meadow=mix(vec3(.019,.192,.054),vec3(.245,.562,.129),clamp(.22+patchiness,0.,1.));
    meadow=mix(meadow,vec3(.55,.71,.121),.59*(1.-smoothstep(-790.,-345.,P.x)));
    meadow=mix(meadow,vec3(.39,.175,.031)+patchiness*vec3(.42,.23,.038),amber);
    meadow=mix(meadow,vec3(.73,.86,1.)+.12*patchiness+.014*sin(uv.x*3.+broad.r*7.),snow);
    meadow=mix(meadow,vec3(.07,.186,.239)+patchiness*vec3(.14,.29,.27),slate);
    meadow=mix(meadow,vec3(.106,.515,.165)+patchiness*.16,reef);
    snow*=1.-slate;
    vec3 sand=vec3(.92,.685,.36)+reef*vec3(.13,.15,.15);
    vec3 earth=mix(sand,meadow,smoothstep(.24,1.24,y+.29*broad.g));
    vec3 weights=pow(abs(N),vec3(4.));
    weights/=max(.001,dot(weights,vec3(1.)));
    float layers=dot(weights,vec3(texture2D(grainMap,P.zy*vec2(.09,.34)).r,
      tint.g,texture2D(grainMap,P.xy*vec2(.09,.34)).r));
    float seam=y*4.5+5.8*layers+2.6*tint.g+sin(.19*uv.x+.13*uv.y);
    float strata=.16*sin(seam)+.08*sin(1.7*seam+3.*layers);
    float cliff=(1.-smoothstep(.82,.96,N.y+.045*broad.r))*(1.-snow*.82);
    vec3 granite=mix(vec3(.099,.093,.127),vec3(.48,.39,.32),layers+.19*strata+.25*fine.g);
    earth=mix(earth,granite,cliff);
    vec2 size=vec2(textureSize(routes,0));
    float r2=texture2D(routes,.5+uv/size).r*10.625;
    vec2 f=fract(uv);
    float road=sqrt(max(0.,r2-.58*dot(f,1.-f)));
    float margin=road+.43*broad.g+.56*fine.r+.18*fine.b;
    float cover=(1.-smoothstep(.86,2.74,margin))*smoothstep(.18,.73,y);
    float rut=1.-smoothstep(.02,.32,abs(road-.66+.19*broad.g));
    vec2 q=mat2(.89,-.456,.456,.89)*uv*vec2(3.15,3.7)+broad.rg*.7+1.6*tint.rg;
    vec2 stone=stoneCell(q);
    float hamlet=min(length(uv),min(length(uv-vec2(256.,-300.)),length(uv-vec2(520.,-405.))));
    float patches=smoothstep(.41,.69,tint.r+.29*broad.g+.08*(1.-smoothstep(19.,70.,hamlet)));
    float paving=(1.-smoothstep(.21,.42,stone.x))*patches;
    float fleck=smoothstep(.32,.49,fine.b);
    vec3 loam=mix(vec3(.53,.415,.269),vec3(.64,.538,.401),paving);
    loam+=vec3(.125,.103,.093)*(stone.y*paving+fleck+fine.g)-.021*rut+.088*broad.g;
    loam=mix(loam,loam*.51+vec3(.27,.34,.44),snow);
    float squareDistance=1.e5;
    ${hubs.filter(h=>h[2]!==3).map(([x,z])=>`squareDistance=min(squareDistance,length(uv-vec2(${x}.,${z}.)));`).join('\n')}
    float court=1.-smoothstep(4.2,5.3,squareDistance+.55*broad.g+.12*fine.r);
    float damp=1.-smoothstep(0.,.98,abs(y)+.13*broad.g);
    diffuseColor.rgb=mix(earth,loam,cover)*(1.+.17*fine.g+.14*broad.g+.08*fine.b-.18*damp);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.54,.455,.34),vec3(.55,.64,.78),snow),court);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.089,.112),smoothstep(.08,6.,-y));
    float shade=texture2D(canopy,.5+uv/size).r;
    vec2 wind=vec2(.015,.009)*breeze+.038*sin(.41*breeze+uv*.83);
    float gaps=texture2D(grainMap,uv*.26+wind).g+.38*fine.g;
    float sunfleck=smoothstep(.43,.69,gaps);
    float light=sunDay*shade*dapple;
    // The canopy bake also occludes skylight at night.
    diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.81,.88),shade);
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.78,.84,.92),vec3(1.64,1.37,1.05),sunfleck),light);
    float glint=smoothstep(.38,.48,fine.g)*pow(max(0.,sin(uv.x*11.+breeze+uv.y*7.)),8.);
    diffuseColor.rgb+=snow*sunDay*vec3(.36,.51,.72)*glint;
    roughnessFactor=clamp(.91-.26*cover-.23*damp+.14*fine.g-.11*paving*cover,.4,.99);
    #include <normal_fragment_maps>
    normal=normalize(normal+mat3(viewMatrix)*vec3(fine.g,broad.r,fine.b)*(.075+.13*cliff+.08*cover));
  `)
}
