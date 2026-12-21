import { causticMap, lightAtlas, optics } from './optics.js'
import * as T from 'three'

// Work in linear light through the optical passes. Extract only the very
// brightest parts of the image, diffuse them at quarter size, then grade.
export function createFilm(renderer, sky, contacts) {
  const filmUniforms = {
    motionBlur:{value:0},subjectDepth:{value:0},focusMode:{value:0},portrait:{value:false},aperture:{value:.72},depthOfField:{value:.64},vibrance:{value:1},
    exposure: { value: 1.0 },
    sunShafts: { value: 1.0 },
    contactAO: { value: 1.0 },
    bloomStrength: { value: 0.78 },
    bloomThreshold: { value: 1.22 },
    causticsGain: { value: 1.0 }
  }
  const lastRenderStats = { calls: 0, triangles: 0 }
  const direct = (scene, camera) => {
    renderer.render(scene, camera)
    lastRenderStats.calls = renderer.info?.render?.calls ?? 0
    lastRenderStats.triangles = renderer.info?.render?.triangles ?? 0
  }
  if (!renderer.isWebGLRenderer || !renderer.extensions.has('EXT_color_buffer_float')) {
    return { enabled: false, draw: direct, uniforms: filmUniforms, lastRenderStats }
  }

  const gl = renderer.getContext()
  const supported = gl.getInternalformatParameter?.(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
  if (!supported?.length) return { enabled: false, draw: direct, uniforms: filmUniforms, lastRenderStats }
  const samples = supported.includes(4) ? 4 : supported.includes(2) ? 2 : 0
  if (!samples) return { enabled: false, draw: direct, uniforms: filmUniforms, lastRenderStats }
  const color = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples })
  color.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType)
  const low = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const a = low(),
    b = low()
  const screen = new T.Scene()
  const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const quad = new T.Mesh(geo)
  quad.frustumCulled = false
  screen.add(quad)
  function stage(uniforms, fragment) {
    return new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 v;void main(){ v=position.xy*.5+.5;gl_Position=vec4(position,1.); }',
      fragmentShader: 'varying vec2 v;\n' + fragment
    })
  }
  const step = new T.Vector2(),
    size = new T.Vector2()
  const lens = {
    previousVP:{value:new T.Matrix4()},motion:{value:0},defocus:{value:0},vibrance:filmUniforms.vibrance,
    portrait:{value:false},subjectDepth:filmUniforms.subjectDepth,aperture:filmUniforms.aperture,
    planes:{value:new T.Vector2()},enclosed: {value:false},
    depthMap: { value: color.depthTexture },
    unproject: { value: new T.Matrix4() },
    eye: { value: new T.Vector3() },
    sunScreen: { value: new T.Vector2() },
    px: { value: step },
    shaftLight: { value: 0 },
    shafts: { value: 0 },
    aoSamples: { value: 0 },
    contactAO: filmUniforms.contactAO,
    projectionScale: { value: 1 },
    mistColor: { value: new T.Color() },
    mistDensity: sky.uniforms.fogDensityMult,
    dusk: sky.uniforms.dusk,
    quality: { value: 0 },
    causticsGain: filmUniforms.causticsGain,
    weather: sky.uniforms.weather,
    time: sky.uniforms.seconds,
    aerial: sky.uniforms.aerial,
    bathymetry: sky.sea.material.uniforms.bed,
    cells: { value: causticMap() },
    lampOrigin: {value:new T.Vector2()},
    lamps: { value: null }
  }
  const isolate = stage(
    { frame: { value: color.texture }, px: lens.px, bloomThreshold: filmUniforms.bloomThreshold,
      sunScreen: lens.sunScreen, shafts: lens.shafts, depthMap: lens.depthMap, shaftLight: lens.shaftLight },
    `
    uniform sampler2D frame;
    uniform vec2 px;
    uniform float bloomThreshold,shafts,shaftLight;
    uniform vec2 sunScreen;
    uniform sampler2D depthMap;
    // Integrate sky visibility into the spare alpha channel of quarter-size bloom.
    // The same separable kernel softens the sparse radial samples.
    float scattering(){
      if(shaftLight<=0. || shafts<1.)return 0.;
      vec2 ray=sunScreen-v;
      float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      float light=0.,slits=0.;
      // Weight open slivers of sky flanked by nearby silhouettes more
      // strongly than uninterrupted sky. Work in screen pixels.
      vec2 across=normalize(vec2(-ray.y,ray.x)+vec2(.00001))*px;
      for(int i=0;i<28;i++){
        if(float(i)>=shafts)break;
        float u=(float(i)+offset)/shafts;
        // Concentrate samples near the emitter where small canopy
        // openings become long continuous beams.
        float radial=1.-(1.-u)*(1.-u);
        vec2 uv=v+ray*radial*.972;
        float sky=smoothstep(.989,.998,texture2D(depthMap,uv).r);
        light+=sky*(.96-.22*u);
        if(shafts>12.&&sky>0.){
          vec2 side=across*mix(18.,4.,radial);
          float edge=2.-smoothstep(.989,.998,texture2D(depthMap,uv+side).r)
                        -smoothstep(.989,.998,texture2D(depthMap,uv-side).r);
          slits+=sky*edge;
        }
      }
      return .38*pow(light/shafts,1.6)+min(.69,slits*3.1/shafts);
    }
    vec3 bright(vec2 p) {
      vec3 c=texture2D(frame,p).rgb;
      float l=dot(c,vec3(.24,.69,.07));
      return min(c,vec3(2.2))*smoothstep(bloomThreshold,bloomThreshold+.42,l);
    }
    void main(){
      vec2 u=vec2(px.x,-px.y);
      vec3 c=bright(v+px)+bright(v-px)+bright(v+u)+bright(v-u);
      gl_FragColor=vec4(c*.25,scattering());
    }
  `
  )
  const blur = stage(
    { frame: { value: a.texture }, delta: { value: new T.Vector2() } },
    `
    uniform sampler2D frame;
    uniform vec2 delta;
    void main() {
      vec4 col=texture2D(frame,v)*.196;
      col+=(texture2D(frame,v+delta*1.41)+texture2D(frame,v-delta*1.41))*.289;
      col+=(texture2D(frame,v+delta*3.39)+texture2D(frame,v-delta*3.39))*.095;
      col+=(texture2D(frame,v+delta*5.42)+texture2D(frame,v-delta*5.42))*.018;
      gl_FragColor=col;
    }
  `
  )
  const sun = new T.Vector3()
  const lastEye=new T.Vector3(Infinity,0,0),lastOrientation=new T.Quaternion()
  let lastScene=null
  const finish = stage(
    {
      ...lens,
      frame: { value: color.texture },
      glare: { value: a.texture },
      day: { value: 1 },
      exposure: filmUniforms.exposure,
      bloomStrength: filmUniforms.bloomStrength
    },
    `
    uniform sampler2D frame,glare;
    uniform float day,exposure,bloomStrength;
    uniform bool enclosed,portrait;
    uniform vec2 planes;
    uniform float aperture,subjectDepth;
    uniform mat4 previousVP;
    uniform float motion,defocus,vibrance;
    ${sky.seaLevelOnly ? '#define SEA_LEVEL_ONLY' : ''}
    ${optics}
    float linearZ(vec2 uv){
      float d=texture2D(depthMap,uv).r;
      return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
    }
    // Rear focus only. Reject taps whose own blur disk cannot cover the
    // destination. Opaque cutout hair writes the same depth as skin.
    vec3 bokeh(vec3 source){
      if(defocus<=0.||aperture<=0.)return source;
      float z=linearZ(v);
      float focus=portrait?(subjectDepth>0.?subjectDepth:min(45.,linearZ(vec2(.5)))):45.;
      float edge=portrait?focus+max(.13,.045*focus):65.;
      if(z<=edge)return source;
      float coc=portrait?smoothstep(0.,.76,1.-edge/z):smoothstep(65.,140.,z);
      float radius=aperture*coc*(portrait?15.:3.3);
      if(radius<.25)return source;
      float taps=portrait?48.:9.;
      vec2 dir=vec2(1.,0.);
      vec3 sum=source;float w=1.;
      for(int i=0;i<48;i++){
        if(float(i)>=taps)break;
        float r=sqrt((float(i)+.5)/taps);
        dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
        vec2 uv=clamp(v+dir*px*r*radius,px,1.-px);
        float sampleZ=linearZ(uv);
        if(sampleZ<=edge)continue;
        vec3 col=texture2D(frame,uv).rgb;
        float k=smoothstep(edge,edge*1.07,sampleZ)*(1.+.65*smoothstep(.7,2.,dot(col,vec3(.25,.66,.09))));
        sum+=k*col;w+=k;
      }
      return mix(source,sum/w,min(1.,defocus*(portrait?1.6:.48))*smoothstep(0.,.35,coc));
    }
    void main(){
      vec3 c=texture2D(frame,v).rgb;
      vec3 point=reconstruct(v);
      // Reproject the opaque surface. Reject discontinuities and sky samples,
      // protect the subject at screen centre, and never sample the DOM HUD.
      float depth=texture2D(depthMap,v).r;
      float range=length(point-eye);
      if(aerial<.1)c=bokeh(c);
      if(aerial<.1&&motion>0.&&depth<.99998){
        vec4 old=previousVP*vec4(point,1.);
        vec2 delta=(v-.5-.5*old.xy/max(old.w,.001))/px;
        float speed=length(delta);
        float protect=smoothstep(.095,.37,length((v-.5)*vec2(1.5,1.)));
        vec2 velocity=delta/max(speed,.001)*min(5.5,speed*motion)*protect;

        if(length(velocity)>.38){
          vec3 acc=c; float weights=1.;
          for(int i=0;i<5;i++){

            vec2 offset=velocity*(float(i)*.41-.64);
            vec2 uv=clamp(v+px*offset,px,1.-px);
            float z=texture2D(depthMap,uv).r;
            float w=1.-smoothstep(.015,.09,abs(z-depth)/max(1.-depth,.00005));
            acc+=texture2D(frame,uv).rgb*w; weights+=w;
          }
          c=acc/weights;
        }
      }
      vec4 scatter=texture2D(glare,v);
      if(!enclosed)c=atmosphere(c,point,scatter.a);
      if(enclosed || (aerial<.5 && point.y>level(point.xz)+.015))
        c*=1.-contactShade(point)*vec3(1.,.92,.84);
      c*=exposure;
      vec3 glow=scatter.rgb;
      vec3 grade=mix(vec3(1.04,1.10,1.18),vec3(1.07,1.012,1.034),day);
      c*=grade;
      float shade=1.-smoothstep(.035,.32,dot(c,vec3(.24,.69,.07)));
      c+=day*shade*vec3(.009,.019,.064);
      float luma=dot(c,vec3(.24,.69,.07));
      c=mix(vec3(luma),c,1.+day*(.076+.112*vibrance));
      c=max(c,vec3(0.));
      c*=mix(vec3(.93,.99,1.075),vec3(1.034,1.006,.984),smoothstep(.06,.66,luma));
      c*=mix(vec3(1.),mix(vec3(.93,.994,1.096),vec3(1.046,1.019,.988),smoothstep(.08,.79,luma)),vibrance*day);
      c=filmic(c+glow*mix(.34,.22,day)*bloomStrength);
      vec2 d=v-.5;
      c*=1.-.125*smoothstep(.08,.55,dot(d,d));
      c=sRGBTransferOETF(vec4(c,1.)).rgb;
      c+=vec3(.015,.014,.036)*(1.-smoothstep(.0,.23,luma));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor=vec4(c+(grain-.5)*.009,1.);
    }
  `
  )
  function pass(shader, target) {
    quad.material = shader
    renderer.setRenderTarget(target)
    renderer.render(screen, eye)
  }
  const film = { enabled: true, uniforms: filmUniforms, lastRenderStats, draw, get lampWindow(){return lens.lamps.value?.userData}, refreshLights(){ lens.lamps.value?.dispose(); lens.lamps.value=null } }
  function draw(scene, camera, day, enclosed=false) {
    lens.enclosed.value=enclosed
    if (!film.enabled) return direct(scene, camera)
    camera.updateMatrixWorld()
    lens.eye.value.copy(camera.position)
    lens.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    lens.lamps.value ??= lightAtlas(contacts.lamps)
    const focus=contacts.lampCenter??camera.position
    if(!enclosed)lens.lamps.value.recenter(focus.x,focus.z)
    lens.lampOrigin.value.copy(lens.lamps.value.userData.origin)
    lens.quality.value = contacts.quality.caustics
    const full=contacts.quality.shafts>=12
    lens.shafts.value=full?28:contacts.quality.shafts
    const cut=scene!==lastScene||camera.position.distanceToSquared(lastEye)>16||lastOrientation.angleTo(camera.quaternion)>.38
    lens.motion.value=!cut?filmUniforms.motionBlur.value:0
    lens.planes.value.set(camera.near,camera.far)
    const mode=filmUniforms.focusMode.value
    lens.portrait.value=mode===2||(mode===0&&filmUniforms.portrait.value)
    lens.defocus.value=!enclosed?filmUniforms.depthOfField.value:0
    if(cut)lens.previousVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    lens.aoSamples.value = contacts.quality.aoSamples
    lens.projectionScale.value = .5*camera.projectionMatrix.elements[5]
    if(scene.fog)lens.mistColor.value.copy(scene.fog.color)
    sun.copy(sky.uniforms.solar.value).multiplyScalar(350).add(camera.position).project(camera)
    lens.sunScreen.value.set(0.5 + 0.5 * sun.x, 0.5 + 0.5 * sun.y)
    lens.shaftLight.value =
      !enclosed && sun.z < 1 && sun.z > -1 && sky.uniforms.aerial.value < .5
        ? day * (1.48 + 1.11 * sky.uniforms.dusk.value) * filmUniforms.sunShafts.value
          * sky.uniforms.sunIntensityMult.value * (1 - T.MathUtils.smoothstep(Math.max(Math.abs(sun.x),Math.abs(sun.y)),.94,1.39))
        : 0
    renderer.getDrawingBufferSize(size)
    if (color.width !== size.x || color.height !== size.y) {
      color.setSize(size.x, size.y)
      a.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
      b.setSize(a.width, a.height)
      step.set(1 / size.x, 1 / size.y)
    }
    renderer.setRenderTarget(color)
    renderer.render(scene, camera)
    lastRenderStats.calls = renderer.info?.render?.calls ?? 0
    lastRenderStats.triangles = renderer.info?.render?.triangles ?? 0
    pass(isolate, a)
    blur.uniforms.delta.value.set(.69 / a.width, 0)
    blur.uniforms.frame.value = a.texture
    pass(blur, b)
    blur.uniforms.delta.value.set(0, .69 / a.height)
    blur.uniforms.frame.value = b.texture
    pass(blur, a)
    finish.uniforms.day.value = day
    pass(finish, null)
    lastEye.copy(camera.position)
    lastOrientation.copy(camera.quaternion)
    lens.previousVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    lastScene=scene
  }
  return film
}
