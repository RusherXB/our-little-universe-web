import * as THREE from 'three'
import { createWater } from './water.js'
import { createContacts } from './quality.js'
import { HALF as WORLD_HALF } from './world/layout.js'

const TAU = 2 * Math.PI
const { lerp, smoothstep } = THREE.MathUtils
const clamp = (v) => Math.max(0, Math.min(1, v))
const color = (hex) => new THREE.Color(hex)

// Bake toroidal value noise into a small tiling texture. R is a cloud
// density field. GB hold gradients and A stores finer rippling highlights.
function weatherNoise() {
  const n = 256
  const field = new Float32Array(n * n)
  let seed = 45216
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let octave = 0; octave < 6; octave++) {
    const size = 4 << octave
    const grid = Float32Array.from({ length: size * size }, random)
    const get = (x, y) => grid[(x % size) + (y % size) * size]
    const scale = size / n,
      amplitude = 0.48 * Math.pow(0.53, octave)
    for (let j = 0; j < n; j++) {
      const y = Math.floor(j * scale),
        v = smoothstep(j * scale - y, 0, 1)
      for (let i = 0; i < n; i++) {
        const x = Math.floor(i * scale),
          u = smoothstep(i * scale - x, 0, 1)
        field[i + j * n] +=
          lerp(lerp(get(x, y), get(x + 1, y), u), lerp(get(x, y + 1), get(x + 1, y + 1), u), v) * amplitude
      }
    }
  }
  const data = new Uint8Array(n * n * 4)
  for (let i = 0; i < field.length; i++) {
    const x = i % n,
      y = i - x
    data[4 * i] = field[i] * 255
    data[4 * i + 1] = clamp(0.5 + 19 * (field[y + ((x + 1) % n)] - field[i])) * 255
    data[4 * i + 2] = clamp(0.5 + 19 * (field[(i + n) % field.length] - field[i])) * 255
    data[4 * i + 3] = random() * 255
  }
  const texture = new THREE.DataTexture(data, n, n)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

const lighting = /* glsl */ `
  uniform vec3 solar, lunar, skyTint;
  uniform float day, dusk, seconds, aerial, biome, influence;
  uniform float sunIntensityMult, sunWarmth, auroraBoost, skyTintMix;
  uniform sampler2D weather;
  const vec3 peach = vec3(1., .704, .453);
  const vec3 night = vec3(.165, .234, .405);
  vec3 horizon() {
    return mix(night, mix(vec3(.83,.93,.99),peach,dusk), day);
  }
  vec3 gradeSkyMood(vec3 col) {
    vec3 warmTone = mix(vec3(1.), vec3(1.16, .96, .78), clamp(sunWarmth, 0., 1.) * .55);
    vec3 coolTone = mix(vec3(1.), vec3(.84, .95, 1.18), clamp(-sunWarmth, 0., 1.) * .55);
    col *= warmTone * coolTone;
    col = mix(col, col * skyTint * 1.15, clamp(skyTintMix, 0., 1.) * .72);
    col *= mix(1., sunIntensityMult, .38);
    return col;
  }
`

function makeSky(uniforms) {
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(6200, 36, 18),
    new THREE.ShaderMaterial({
      uniforms,
      depthWrite: false,
      side: THREE.BackSide,
      vertexShader: /* glsl */ `
        varying vec3 ray;
        void main() {
          ray = position;
          gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
          gl_Position.z = gl_Position.w * .999999;
        }
      `,
      fragmentShader:
        lighting +
        /* glsl */ `
        varying vec3 ray;
        float hash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * .1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x+p3.y)*p3.z);
        }
        void main() {
          vec3 d = normalize(ray);
          float h = max(0.,d.y);
          float ds = length(d-solar);
          float dm = length(d-lunar);
          float facing = max(0., dot(solar,d));
          float glow = pow(facing,5.);
          vec3 zenith = mix(vec3(.015,.024,.093),mix(vec3(.036,.246,.76),vec3(.135,.262,.509),dusk),day);
          vec3 mid = mix(vec3(.055,.096,.234),mix(vec3(.13,.55,.965),vec3(.266,.395,.69),dusk),day);
          vec3 col = mix(horizon(),mid,smoothstep(.045,.389,h));
          col = mix(col,zenith,smoothstep(.32,.77,h));
          col += day * dusk * vec3(.216,-.021,.069) * exp(-3.55*h);
          float air=exp(-h*4.6);
          float mie=.004/pow(max(.056,1.69-1.64*facing),1.35);
          col+=day*(vec3(.026,.044,.084)*air*(1.+facing*facing)+vec3(.95,.58,.31)*mie);
          col+=vec3(.113,-.043,.082)*dusk*day*air*smoothstep(.0,.2,solar.z);
          if (day < .97 && h > .015) {
            vec2 uv = vec2(atan(d.x,d.z),asin(min(h,.99999))) * 115.;
            float star = hash(floor(uv));
            float radius = .12 + .135 * hash(floor(uv)+91.);
            float light = (1.-smoothstep(.0,radius,length(fract(uv)-.5))) * step(.978,star);
            col += light * (.80 + .2*sin(star*1012.+seconds*2.)) * (1.-day) * smoothstep(.02,.24,h);
            float dust = texture2D(weather, d.xz*1.1+d.y*.66).r;
            float belt = dot(d,vec3(.766,-.561,-.31))+(dust-.5)*.17;
            col += vec3(.109,.085,.197)*exp(-abs(belt)*7.)*dust*(1.-day)*smoothstep(.025,.53,h);
          }
          float nightVis = max(1.-day, clamp(auroraBoost,0.,1.5)*.35*(1.-smoothstep(.35,.95,day)));
          float baseHighland = mix(smoothstep(16.,44.,cameraPosition.y),1.,biome==4.?influence:0.);
          float highland = clamp(baseHighland + auroraBoost*.85, 0., 1.+auroraBoost*.75)*(1.-aerial)*nightVis;
          if(highland>.001 && h>.06){
            float az=atan(d.x,d.z);
            float lat=h-.52+.14*sin(az*3.+seconds*.09)+.054*sin(az*8.-seconds*.12);
            float fold=texture2D(weather,vec2(az*2.546479+seconds*.026,h*.45)).r;
            float curtain=exp(-abs(lat+.059*fold)*11.)*(.19+fold*fold*1.21);
            col+=mix(vec3(.051,.68,.483),vec3(.317,.141,.62),smoothstep(-.12,.08,lat))*curtain*highland;
          }
          float meteor=mod(seconds,24.);
          if(meteor<1.8 && day<.3 && h>.15){
            vec3 dir=normalize(vec3(.69-meteor*.56,.94-.33*meteor,mod(floor(seconds/24.),2.)*2.-1.));
            vec3 tail=normalize(vec3(.56,.33,0.)-dir*dot(dir,vec3(.56,.33,0.)));
            float u=clamp(dot(d-dir,tail),0.,.17);
            col+=vec3(.68,.82,1.)*sin(meteor*1.745)*exp(-length(d-normalize(dir+u*tail))*590.)*(1.-u/.17);
          }
          // Project two wind-sheared layers onto the atmosphere.
          vec2 p = d.xz / (h+.076);
          vec2 drift = vec2(seconds*.00135,seconds*.00045);
          vec2 uv = p*vec2(.11,.156) + drift;
          float a = texture2D(weather,uv).r;
          float detail = texture2D(weather,uv*3.7+vec2(.61,.3)-drift*1.7).r;
          float density = a + (detail-.5)*.36;
          // High veil drifts across the slower cumulus bank.
          float veil = texture2D(weather,uv*vec2(.65,2.23)-drift*1.68+.17*a).r;
          col = mix(col,mix(vec3(.21,.28,.48),mix(vec3(.90,.95,1.),peach,dusk),day),
            .31*smoothstep(.44,.68,veil)*smoothstep(.035,.27,h));
          float cloud = smoothstep(.431,.462,density) * smoothstep(.04,.155,h) * smoothstep(.029,.19,ds);
          float edge = smoothstep(.453,.598,density);
          float lower = texture2D(weather,uv*1.053-drift*.053).r;
          float bright = clamp(.94-edge+max(0.,a-lower)*5.4,0.,1.);
          vec3 clouds = mix(vec3(.42,.54,.84),vec3(1.56,1.49,1.32),smoothstep(.27,.51,bright));
          clouds = mix(clouds,mix(vec3(.615,.376,.502),vec3(1.,.757,.542),bright),dusk);
          clouds = mix(vec3(.078,.113,.246),clouds,day);
          float lining=(1.-edge)*pow(facing,5.)*.46;
          clouds+=vec3(.33,.49,.84)*(1.-day)*exp(-dm*5.)*(1.-edge);
          cloud*=mix(smoothstep(.032,.155,dm),1.,day);
          clouds+=1.24*day*lining*mix(vec3(.88,.94,1.),vec3(1.,.62,.27),dusk);
          col = mix(col,clouds,cloud*.96);
          float az=atan(d.z,d.x);
          for(int i=0;i<3;i++){
            float k=float(i);
            float peak=.092-.022*k+.028*sin(az*9.+k)+.029*sin(az*5.+k*4.)+.024*abs(fract(az*6.3662+k*.36)-.5)*2.
                       +.015*abs(fract(az*18.1436+k*.58)-.5)*2.;
            vec3 ridge=mix(vec3(.42,.64,.9),vec3(.22,.42,.71),.42*k);
            col=mix(col,ridge,day*(1.-dusk*.76)*.48*(1.-smoothstep(peak-.002,peak,h))*smoothstep(-.03,.055,d.y));
          }
          vec3 marine=col; if(biome==2.) col*=mix(vec3(1.),vec3(1.07,.97,.91),day);
          if(biome==3.) col*=vec3(.86,1.06,1.04);
          if(biome==4.) col*=vec3(.89,1.,1.12);
          if(biome==5.){
            // Distant, slow sheet-lightning behind the blue-violet cloud shelf.
            float bank=smoothstep(.28,.69,density)*smoothstep(.015,.32,h);
            col=mix(col,col*vec3(.47,.44,.81)+vec3(.047,.019,.068),bank);
            float storm=seconds*.158;
            float flash=pow(max(0.,sin(fract(storm)*3.14159)),10.);
            float bearing=atan(d.x,d.z)+floor(storm)*1.17;
            float fork=(texture2D(weather,vec2(h*.96,floor(storm)*.113)).r-.5)*.32;
            float cut=abs(sin(2.*bearing+fork+.009*sin(h*193.)+.016*sin(h*47.)));
            float bolt=exp(-cut*172.)+.16*exp(-cut*16.);
            col+=vec3(1.27,.89,.57)*bolt*flash*smoothstep(.05,.16,h)*(1.-smoothstep(.3,.45,h));
          }
          col=mix(marine,col,influence); float wisp = texture2D(weather,uv*vec2(.89,5.31)+.436-drift*.8).r;
          col += mix(vec3(.92,.96,1.),vec3(1.,.73,.52),dusk)*.13*day*smoothstep(.15,.43,h)*smoothstep(.54,.73,wisp);
          // Aerosol halo and hot core are kept separate for a crisp disc.
          col += vec3(.281,.092,.003)*glow*dusk*day;
          col += vec3(1.,.235,.036)*exp(-ds*9.)*day;
          col += vec3(1.,.127,.132)*exp(-max(0.,ds-.035)*50.)*day;
          col += vec3(.25,.41,.68)*(exp(-dm*6.)+.18*exp(-abs(dm-.046)*30.))*(1.-day);
          col = mix(col,vec3(1.56,1.41,1.17),1.-smoothstep(.036,.038,ds));
          float maria = texture2D(weather,(d.xy-lunar.xy)*6.8+.501).r;
          vec3 disk = vec3(1.13,1.19,1.28)-vec3(.129,.115,.093)*smoothstep(.404,.646,maria);
          col = mix(col,disk,(1.-smoothstep(.029,.0305,dm))*(1.-smoothstep(.37,1.,day)));
          col = gradeSkyMood(col);
          gl_FragColor = sRGBTransferEOTF(vec4(max(col,0.),1.));
          #include <colorspace_fragment>
        }
      `
    })
  )
  globe.frustumCulled = false
  globe.renderOrder = 900
  return globe
}

// A layered, broken ring of cliffs across the strait. Colour is driven
// by distance, altitude and the same light as the playable island.
function makeArchipelago(uniforms) {
  const p = []
  const baseRing = Math.round(WORLD_HALF * 1.48)
  for (let layer = 0; layer < 2; layer++) {
    let last
    for (let i = 0; i <= 720; i++) {
      const angle = (i / 720) * TAU,
        a = angle + layer * 2.85
      const r = baseRing + 280 * layer + Math.sin(6 * a) * 48 + Math.cos(19 * a) * 14
      const y =
        (14 +
          Math.sin(7 * a) * 17 +
          Math.cos(11 * a) * 17 +
          Math.sin(24 * a) * 6 +
          Math.cos(47 * a) * 3 +
          Math.sin(65 * a) * 2 +
          Math.cos(150 * a) * 1.4 +
          Math.sin(221 * a) * 0.7) *
        (1 + layer) *
        (0.37 + 0.52 * smoothstep(Math.cos(angle + 0.25), -1, -0.76))
      // Lean the ridges towards the strait and vary the slope at each
      // level. The triangular facets are readable in the low evening sun.
      const ridge = []
      for (let j = 0; j <= 5; j++) {
        const f = j / 5,
          k = a + f * 0.086
        const slope = 0.84 + 0.07 * Math.sin(a * 17 + f) + 0.11 * Math.cos(a * 42 + f * 4)
        const u = angle + f * 0.044 * Math.cos(a * 13.0)
        const v = r * (1 - f * 0.24 * slope)
        const h =
          lerp(y, -7, f) +
          4 * f * (1 - f) * (3.1 * Math.sin(k * 73) + 6 * Math.sin(k * 21) + 1.5 * Math.sin(k * 162))
        const point = [Math.sin(u) * v, h, Math.cos(u) * v]
        if (last && j && Math.max(h, ridge[j - 1][1], last[j - 1][1], last[j][1]) > 0) {
          p.push(...last[j], ...ridge[j - 1], ...last[j - 1], ...last[j], ...point, ...ridge[j - 1])
        }
        ridge.push(point)
      }
      last = ridge
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geometry.computeVertexNormals()
  return new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
      varying vec3 vPos, vNormal;
      void main() {
        vNormal = normal;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
      fragmentShader:
        lighting +
        /* glsl */ `
      varying vec3 vPos,vNormal;
      void main() {
        vec3 d = vPos-cameraPosition;
        float haze = smoothstep(550.,2100.,length(d));
        float sunward = pow(max(dot(normalize(d),solar),0.),5.);
        float light = abs(dot(normalize(vNormal),solar));
        vec3 base = mix(vec3(.032,.052,.129),mix(vec3(.245,.406,.568),vec3(.352,.288,.445),dusk),day);
        base += .080 * light * day;
        vec3 col = mix(base,horizon(),(.14+.45*haze+.24*exp(-max(0.,vPos.y)*.129))*(1.-.72*aerial));
        col += vec3(.22,.092,.024) * sunward * day * dusk;
        col = gradeSkyMood(col);
        gl_FragColor = sRGBTransferEOTF(vec4(col,1.));
        #include <colorspace_fragment>
      }
    `
    })
  )
}

export function createSky(scene, renderer, camera, height, ponds) {
  const uniforms = {
    weather: { value: weatherNoise() },
    biome: { value: 0 }, influence:{value:1},
    icePool: { value: new THREE.Vector2() },
    seconds: { value: 0 },
    beaconLit: { value: 0 },
    day: { value: 1 },
    dusk: { value: 1 },
    solar: { value: new THREE.Vector3() },
    lunar: { value: new THREE.Vector3() },
    aerial: { value: 0 },
    sunIntensityMult: { value: 1.0 },
    sunWarmth: { value: 0.0 },
    fogDensityMult: { value: 1.0 },
    dapple: { value: 1.0 },
    auroraBoost: { value: 0.0 },
    skyTint: { value: new THREE.Color(1, 1, 1) },
    skyTintMix: { value: 0.0 },
    extinction: { value: new THREE.Vector3(0.72, 0.122, 0.084) },
    fresnelScale: { value: 1.0 },
    waveHeight: { value: 1.0 },
    foamIntensity: { value: 1.0 }
  }
  const sky = makeSky(uniforms)
  const contacts = scene.userData.contacts ??= createContacts()
  const sea = createWater(scene, uniforms, height, contacts, ponds)
  sea.name = 'StraitWater'
  const hills = makeArchipelago(uniforms)
  const hemi = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  sun.castShadow = true
  const shadow = sun.shadow
  function fitShadow({shadow: resolution, shadowSpan}) {
    const r=shadowSpan*.5, texel=shadowSpan/resolution
    if(shadow.mapSize.x!==resolution){
      shadow.map?.dispose()
      shadow.map=null
      shadow.mapSize.setScalar(resolution)
    }
    Object.assign(shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:25,far:245})
    shadow.camera.updateProjectionMatrix()
    // PCFSoft uses a fixed kernel. Scale receiver offset with its world footprint.
    shadow.bias=-(.009+.32*texel)/220
    shadow.normalBias=.011+.44*texel
  }
  fitShadow(contacts.quality)
  scene.fog = new THREE.FogExp2(0xffd1a9, 0.00118)
  scene.add(sky, hills, hemi, sun, sun.target)
  const sunColor = color(0xffb967),
    skyColor = color(0xbacff6)
  const fogColor = color(0xffcd9b),
    groundColor = color(0xd09988)
  const axisU=new THREE.Vector3(),axisV=new THREE.Vector3(),up=new THREE.Vector3(0,1,0)
  const midnight=color(0x85b2eb),bounce=color(0x625586),nightFog=color(0x1c2f59)
  const warmSunTint=color(0xffaa55),coolSunTint=color(0x9fd4ff)
  const axes=[axisU,axisV]
  let azureClarity=0
  function update(time, phase, playerPosition, aerial = 0) {
    const {shadow:resolution,shadowSpan}=contacts.quality
    if(shadow.mapSize.x!==resolution)fitShadow(contacts.quality)
    uniforms.aerial.value = aerial
    hills.visible = ponds?.length!==0 && aerial < .48
    azureClarity+=(Number(uniforms.biome.value===3)-azureClarity)*.025
    scene.fog.density = lerp(ponds?.length===0?0.00054:0.00134, 0.00014, aerial) * uniforms.fogDensityMult.value * (1-.115*azureClarity)
    const x = Math.cos(phase * TAU),
      y = Math.sin(phase * TAU)
    const solar = uniforms.solar.value
      .set(-0.25 * x + 0.3 * y, 0.949 * y, -0.968 * x - 0.0775 * y)
      .normalize()
    // A shallow lunar arc keeps the moon and its reflection in view at
    // midnight. It crosses the bay after the last of the sunlight fades.
    const angle = phase * TAU + Math.PI * 0.5 + 0.171
    const lunar = uniforms.lunar.value.set(-Math.sin(angle), -0.154 * y, -Math.cos(angle)).normalize()
    const day = smoothstep(solar.y, -0.18, 0.07)
    const dusk = 1 - smoothstep(Math.abs(solar.y), 0.055, 0.51)
    uniforms.seconds.value = time
    uniforms.day.value = day
    uniforms.dusk.value = dusk

    const key = solar.y > -0.025 ? solar : lunar
    sun.position.copy(key)
    sun.position.y = Math.max(0.285, sun.position.y)
    sun.position.normalize()
    // Quantize translation in the two axes of the light's orthographic view.
    axisU.crossVectors(up,sun.position).normalize()
    axisV.crossVectors(sun.position,axisU)
    const step=shadowSpan/resolution
    const target=sun.target.position.copy(playerPosition)
    for(const axis of axes){
      const d=target.dot(axis)
      target.addScaledVector(axis,Math.round(d/step)*step-d)
    }
    sun.position.multiplyScalar(135).add(target)
    sun.color.set(0xffefd6).lerp(sunColor, dusk)
    sun.intensity = (2.72 + dusk * 0.49) * smoothstep(solar.y, -0.025, 0.107)
    if (key === lunar) {
      sun.color.set(0x7faef8)
      sun.intensity = 1.05 * smoothstep(lunar.y, 0.01, 0.096)
    }
    const warmth = uniforms.sunWarmth.value
    if (warmth > 0) sun.color.lerp(warmSunTint, Math.min(1, warmth) * 0.55)
    else if (warmth < 0) sun.color.lerp(coolSunTint, Math.min(1, -warmth) * 0.55)
    sun.intensity *= uniforms.sunIntensityMult.value
    hemi.color
      .set(0xabcaff)
      .lerp(skyColor, dusk)
      .lerp(midnight, 1 - day)
    hemi.groundColor
      .set(0x8995ca)
      .lerp(groundColor, dusk)
      .lerp(bounce, 1 - day)
    hemi.intensity = lerp(0.81, 1.71, day) * lerp(1, uniforms.sunIntensityMult.value, 0.45)
    scene.fog.color
      .set(0xd9efff)
      .lerp(fogColor, dusk)
      .lerp(nightFog, 1 - day)
    if (uniforms.skyTintMix.value > 0) {
      const mixAmt = Math.min(1, uniforms.skyTintMix.value)
      scene.fog.color.lerp(uniforms.skyTint.value, mixAmt * 0.45)
      hemi.color.lerp(uniforms.skyTint.value, mixAmt * 0.3)
    }
    if (warmth > 0) scene.fog.color.lerp(warmSunTint, Math.min(1, warmth) * 0.22)
    else if (warmth < 0) scene.fog.color.lerp(coolSunTint, Math.min(1, -warmth) * 0.22)
    return day
  }
  return { update, sun, sky, sea, uniforms, seaLevelOnly: ponds?.length === 0 }
}
