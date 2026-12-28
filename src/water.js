import {horizon as drawHorizon} from './distance.js'
import * as T from 'three'
import { Water } from 'three/addons/objects/Water.js'
import { SEA_FLOOR, WORLD_HALF, BLOSSOM_POND, ORCHARD_POND } from './island.js'
import { presets } from './quality.js'

// Extinction per metre of water, in linear light. Green and blue survive
// longer than red. Reflections replace a portion of the transmitted light.
export const extinction = [0.72, 0.122, 0.084]
export const F0 = 0.021
export function transmission(depth, cosine = 1, channel = 1) {
  const angle=T.MathUtils.clamp(cosine,0,1)
  const fresnel=F0+(1-F0)*(1-angle)**5
  return (1-fresnel)*Math.exp(-extinction[channel]*Math.max(depth,0)/Math.max(.48,angle))
}

export function bathymetry(height,half=WORLD_HALF) {
  const n = 2 * half + 1
  const samples = new Float32Array(n * n)
  for (let i = 0; i < samples.length; i++) samples[i] = height((i % n) - half, Math.floor(i / n) - half)
  const tex = new T.DataTexture(samples, n, n, T.RedFormat, T.FloatType)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

// Same diagonal and barycentric interpolation as height() in island.js.
const sampleBed = /*glsl*/ `
  uniform sampler2D bed;
  float terrain(vec2 p){
    float extent=float(textureSize(bed,0).x-1); vec2 q=p+.5*extent;
    if(any(lessThan(q,vec2(0.)))||any(greaterThanEqual(q,vec2(extent))))return ${SEA_FLOOR}.;
    ivec2 i=ivec2(q);
    vec2 f=fract(q);
    float h10=texelFetch(bed,i+ivec2(1,0),0).r;
    float h01=texelFetch(bed,i+ivec2(0,1),0).r;
    float w=1.-f.x-f.y;
    float exact=w>=0.?texelFetch(bed,i,0).r*w+h10*f.x+h01*f.y:
      texelFetch(bed,i+ivec2(1),0).r*(-w)+h10*(1.-f.y)+h01*(1.-f.x);
    // Match the shore triangles exactly and bilinearly filter the shelf.
    float filtered=texture2D(bed,(q+.5)/vec2(textureSize(bed,0))).r;
    return mix(exact,filtered,smoothstep(.15,1.85,-exact));
  }
`
const vertex = /*glsl*/ `
  #include <common>
  #include <shadowmap_pars_vertex>
  varying vec4 mirror;
  varying vec3 surface;
  uniform mat4 textureMatrix;
  void main(){
    vec4 worldPosition=modelMatrix*vec4(position,1.);
    vec3 transformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);
    #include <shadowmap_vertex>
    surface=worldPosition.xyz;
    mirror=textureMatrix*worldPosition;
    gl_Position=projectionMatrix*viewMatrix*worldPosition;
  }`

const fragment = /*glsl*/ `
  #include <common>
  #include <packing>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  ${sampleBed}
  uniform sampler2D mirrorSampler,weather;
  uniform vec3 solar,lunar,extinction,airColor,environmentLight;
  uniform float keyStrength;
  uniform vec4 swimmers[8];
  uniform float drawDistance,seconds,day,dusk,aerial,beaconLit,hasMirror;
  uniform float fresnelScale,waveHeight,foamIntensity;
  uniform float biome,influence;
  uniform vec2 icePool;
  varying vec3 surface;
  varying vec4 mirror;
  void main(){
    vec2 p=surface.xz;
    float depth=max(0.,surface.y-terrain(p));
    vec3 eye=cameraPosition-surface;
    float dist=length(eye);
    vec3 v=eye/max(dist,.001);
    vec4 a=texture2D(weather,p*.017+vec2(.004,.006)*seconds);
    vec4 b=texture2D(weather,p.yx*.048+vec2(-.009,.005)*seconds);
    vec4 fine=texture2D(weather,p*vec2(.154,.28)+vec2(.032,-.02)*seconds);
    vec2 waves=(a.gb-.5)+.59*(b.bg-.5)+.26*(fine.gb-.5);
    // The sheltered glacial basin is calmer than the open coast. Keep
    // swimmer wakes independent of the reduced wind fetch.
    // Crosswind capillary waves dissipate in the shallows and at distance.
    float nearField=1.-smoothstep(18.,84.,dist);
    vec2 chop=texture2D(weather,p.yx*vec2(.38,.124)+vec2(-.053,.019)*seconds+.045*a.gb).gb-.5;
    waves+=.25*nearField*chop*smoothstep(.0,.82,depth);
    float glacial=1.-smoothstep(8.,14.,distance(p,icePool));
    waves*=(1.-.84*glacial)*waveHeight;
    float wake=0.;
    if(dist<70.){
      for(int i=0;i<8;i++){
        vec4 actor=swimmers[i];
        vec2 delta=p-actor.xz;
        float d=length(delta);
        float strength=actor.w*(1.-smoothstep(.1,.5,abs(actor.y-surface.y)));
        if(strength>0. && d<4.){
          float pulse=d*12.-seconds*5.8+actor.x;
          float mask=(1.-smoothstep(.18,3.3,d))*strength*(1.-smoothstep(54.,70.,dist));
          waves+=.36*mask*sin(pulse)*delta/max(.12,d);
          wake+=mask*smoothstep(.76,1.,cos(pulse));
        }
      }
    }
    float shore=1.-smoothstep(.08,1.85,depth);
    vec3 n=normalize(vec3(waves.x*.197,1.,waves.y*.27));
    float nv=clamp(dot(n,v),0.,1.);
    float fresnel=${F0}+(1.-${F0})*pow(1.-nv,5.);
    fresnel=clamp(fresnel*fresnelScale,0.,1.);
    float shadow=getShadowMask();
    float edge=smoothstep(.0,.15,depth);
    fresnel*=mix(.27,1.,smoothstep(.0,.8,depth));
    fresnel+=(1.-fresnel)*.37*glacial*smoothstep(.07,1.3,depth);
    float sunlit=.25+.75*shadow;
    float optical=depth/max(.48,nv);
    vec3 attenuation=exp(-extinction*optical);
    // Smooth continuous Beer-Lambert absorption & scattering across all depths
    // (no flat Gaussian opacity cliff or narrow cyan-to-royal-blue band).
    float body=1.-exp(-max(depth,0.)*(.28+.62*day));
    float blue=1.-exp(-max(depth,0.)*.155);
    vec3 shallowTint=mix(vec3(.055,.59,.61),vec3(.026,.38,.47),1.-attenuation.r);
    vec3 sea=mix(shallowTint,vec3(.012,.082,.238),blue);
    sea=mix(sea,vec3(.21,.52,.72),glacial*.65);
    sea*=environmentLight;
    sea*=mix(vec3(.34,.5,.69),vec3(1.),shadow);
    vec3 horizon=airColor;
    vec3 sky=mix(horizon,mix(vec3(.014,.032,.087),vec3(.127,.41,.79),day),nv);
    vec2 uv=mirror.xy/max(.001,mirror.w)+waves*vec2(.038,.058)*min(1.,32./dist);
    float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    float valid=hasMirror*smoothstep(.002,.083,border)*smoothstep(.01,.5,mirror.w);
    // Attenuate subpixel distant silhouettes at grazing incidence.
    valid*=1.-.62*smoothstep(93.,390.,dist);
    vec3 reflected=mix(sky,texture2D(mirrorSampler,clamp(uv,.002,.998)).rgb,valid);
    // Keep neutral daytime cloud reflections airy blue-white without dimming sunset or saturated island reflections.
    float reflLuma=dot(reflected,vec3(.299,.587,.114));
    float reflSat=max(reflected.r,max(reflected.g,reflected.b))-min(reflected.r,min(reflected.g,reflected.b));
    float cloudRefl=valid*day*(1.-dusk)*smoothstep(.34,.72,reflLuma)*(1.-smoothstep(.16,.38,reflSat));
    reflected=mix(reflected,vec3(reflLuma*.91,reflLuma*.98,reflLuma*1.09),cloudRefl*.72);
    // Preserve grazing reflection on the open sea. Only tame bright return
    // from sheltered shallows, fading smoothly through the reef envelope.
    float cove=(biome==0.?1.:biome==3.?influence:0.)*(1.-smoothstep(1.4,6.5,depth))*day;
    sea=mix(sea,vec3(.018,.61,.64)*sunlit*environmentLight,.64*cove);
    fresnel*=1.-.43*cove*smoothstep(.13,.83,reflLuma);
    fresnel=mix(fresnel,.045,aerial);
    // Short, broken swash bands follow the bed contour. Filter distant crests.
    float shorePhase=depth*10.+seconds*2.2+3.2*a.r+4.3*b.r+fine.r;
    float ripple=sin(shorePhase)*(1.-smoothstep(.7,3.,fwidth(shorePhase)));
    float foam=(1.-smoothstep(.036,.27,depth+.09*sin(seconds*1.5+4.*a.r)+.22*(fine.r-.44)));
    float crest=depth-.19-.115*sin(1.47*seconds+5.*a.r)-.18*(b.r-.5);
    float lace=smoothstep(.33,.63,fine.r+.23*(chop.x+chop.y));
    foam+=(.32+.34*lace)*exp(-abs(crest)*17.)+.31*smoothstep(.69,.99,ripple)*shore;
    foam=clamp((foam*smoothstep(.29,.67,.58*fine.r+.42*b.r)+.32*wake)*foamIntensity,0.,.92);
    vec3 foamTint=vec3(.85,1.,.954)*environmentLight*sunlit;
    float alpha=mix(mix(body,1.,fresnel),1.,foam);
    vec3 col=mix(mix(sea*body,reflected,fresnel),foamTint,foam);
    vec3 key=solar.y>-.025 ? solar:lunar;
    float direct=clamp(dot(reflect(-v,n),key),0.,1.);
    float strip=max(0.,dot(-v.xz,key.xz)/max(.00001,length(v.xz)*length(key.xz)));
    float spec=pow(direct,620.)*1.89+pow(direct,61.)*.19;
    float facets=.55*fine.a+.31*b.g+.14*a.b;
    float glitter=smoothstep(.62,.82,facets)*smoothstep(.936,1.,strip)*smoothstep(.59,1.,direct);
    float path=smoothstep(.963,.999,strip)*pow(direct,14.)*(.07+.21*facets);
    vec3 shine=mix(vec3(.47,.7,1.),mix(vec3(1.,.94,.73),vec3(1.,.56,.19),dusk),day);
    col+=shine*sunlit*(1.-aerial)*(spec+1.28*glitter+path)*(1.-.58*cove)*keyStrength*smoothstep(0.,.38,depth)*(.44+.56*day);
    col+=vec3(.023,.88,.74)*(1.-day)*shore*pow(fine.a,16.)*(.27+.73*foam);
    if (beaconLit>.0) {
      vec2 offset=p-vec2(26.,-19.);
      vec2 axis=vec2(sin(.65*seconds),cos(.65*seconds));
      float run=dot(offset,axis);
      float side=abs(dot(offset,vec2(axis.y,-axis.x))+2.*waves.x);
      float beam=(1.-smoothstep(.0,1.,side/max(1.,run*.088)))*smoothstep(21.,45.,run)*(1.-smoothstep(143.,180.,run));
      col+=vec3(.84,.43,.13)*beam*smoothstep(.36,.79,fine.a)*(.91-.62*day);
    }
    col=mix(col,horizon*alpha,.89*smoothstep(min(340.,.44*drawDistance),min(1780.,.97*drawDistance),dist)*(1.-.94*aerial));
    // Return straight alpha to the renderer. Bed absorption and caustics
    // are computed from the resolved opaque depth in the optical pass.
    gl_FragColor=vec4(max(vec3(0.),col)/max(.0001,alpha),alpha*edge);
    #include <colorspace_fragment>
  }`

export function createWater(scene, uniforms, height, contacts, ponds = [BLOSSOM_POND, ORCHARD_POND]) {
  const bed = { value: bathymetry(height) }
  const surfaces = []
  const hidden = []
  const size = new T.Vector2()
  let exclude = [],
    version = -1
  const waterDefaults = {
    drawDistance: drawHorizon,
    extinction: uniforms.extinction ?? { value: new T.Vector3(...extinction) },
    fresnelScale: uniforms.fresnelScale ?? { value: 1.0 },
    waveHeight: uniforms.waveHeight ?? { value: 1.0 },
    foamIntensity: uniforms.foamIntensity ?? { value: 1.0 }
  }
  function plane(pond) {
    const geometry = pond ? new T.CircleGeometry(1.065, 96) : new T.PlaneGeometry(ponds.length?5600:15500, ponds.length?5600:15500)
    const mesh = new Water(geometry, { textureWidth: 4, textureHeight: 4, clipBias: 0.001 })
    mesh.rotation.x = -Math.PI / 2
    if (pond) {
      mesh.position.set(pond.x, pond.waterY, pond.z)
      mesh.scale.set(pond.rx, pond.rz, 1)
    }
    mesh.name = pond ? 'Spring-fed pond' : 'StraitWater'
    mesh.receiveShadow = true
    mesh.renderOrder = pond ? -1 : -2
    const m = mesh.material
    Object.assign(m, {
      name: mesh.name,
      lights: true,
      transparent: true,
      depthWrite: false,
      vertexShader: vertex,
      fragmentShader: fragment
    })
    Object.assign(m.uniforms, uniforms, waterDefaults, { bed, swimmers: contacts.wet.uniform, hasMirror: { value: 0 } })
    const rt = m.uniforms.mirrorSampler.value.renderTarget
    const reflect = mesh.onBeforeRender,
      eye = new T.Vector3(),
      orientation = new T.Quaternion()
    let previous = -Infinity, lastPower = -1
    const projection = new T.Matrix4(), lastSun = new T.Vector3()
    mesh.onBeforeRender = (renderer, world, camera) => {
      const q = contacts.quality ?? presets.cinematic
      const t = uniforms.seconds.value
      const distance = pond ? camera.position.distanceToSquared(mesh.position) : 0
      if (!q.reflection || uniforms.aerial.value > 0.3 || distance > 115 ** 2 || camera.position.y < mesh.position.y) {
        m.uniforms.hasMirror.value = 0
        return
      }
      const strength=pond ? 1-T.MathUtils.smoothstep(distance,75**2,115**2) : 1
      m.uniforms.hasMirror.value=Math.min(strength,m.uniforms.hasMirror.value)
      renderer.getDrawingBufferSize(size)
      const width = Math.ceil(size.x * q.reflection),
        h = Math.ceil(size.y * q.reflection)
      if (
        rt.width === width &&
        rt.height === h &&
        t >= previous &&
        t - previous < Math.max(q.interval,1/24) &&
        m.uniforms.hasMirror.value &&
        projection.equals(camera.projectionMatrix) &&
        lastSun.dot(uniforms.solar.value) > .99995 &&
        lastPower === uniforms.sunIntensityMult.value &&
        eye.distanceToSquared(camera.position) < 0.14 &&
        Math.abs(orientation.dot(camera.quaternion)) > 0.9996 &&
        version === (world.userData.envVersion || 0)
      )
        return
      rt.setSize(width, h)
      previous = t
      projection.copy(camera.projectionMatrix)
      lastSun.copy(uniforms.solar.value)
      lastPower = uniforms.sunIntensityMult.value
      orientation.copy(camera.quaternion)
      eye.copy(camera.position)
      if (version !== (world.userData.envVersion || 0)) {
        exclude.length = 0
        version = world.userData.envVersion || 0
        world.traverse((o) => {
          if (surfaces.includes(o) || o.userData.noMirror || o.isPoints || o.isSprite ||
            /stone_lantern|campfire|woodlog|split_log|training_dummy|barrel|treasure_chest|lily_pad|wishing_well|bistro_set|Lichen|sheep|owl|deer|bunny/i.test(o.name) || /grass|flowers|groundcover|pebbles|leaves|butterfl|dust|spray|Distant grove|Quaternius|Ambient Living World/i.test(o.name)) exclude.push(o)
        })
      }
      hidden.length = 0
      for (const o of exclude)
        if (o.visible) {
          hidden.push(o)
          o.visible = false
        }
      try {
        reflect(renderer, world, camera)
        m.uniforms.hasMirror.value = strength
      } finally {
        for (const o of hidden) o.visible = true
      }
    }
    surfaces.push(mesh)
    scene.add(mesh)
    return mesh
  }
  const ocean = plane()
  for (const pond of ponds) plane(pond)
  return ocean
}
