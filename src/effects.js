import * as T from 'three'
import { glow } from './beacon.js'
import { THERMALS, waterLevelAt } from './island.js'

const { sin, cos, PI, max, min } = Math
const { smoothstep } = T.MathUtils

// World-space rings shared by the traveler, swimming birds and leaping fish.
export function ripplePool(scene, pool = 12, wake = false) {
  const uniforms = { clock: { value: 0 }, day: { value: 1 } }
  const geo = new T.PlaneGeometry(2, 2).rotateX(-PI / 2)
  const material = new T.ShaderMaterial({
    uniforms,
    defines: wake ? { BOAT_WAKE: 1 } : {},
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 ripple;
      attribute vec2 surface;
      #ifdef BOAT_WAKE
        varying float seed;
      #endif
      varying vec2 tex;
      varying float age;
      uniform float clock;
      void main() {
        age=clamp((clock-ripple.z)*.62,0.,1.);
        tex=uv*2.-1.;
        vec3 p=vec3(ripple.x,surface.x+.035,ripple.y);
        #ifdef BOAT_WAKE
          seed=ripple.z*13.+ripple.w;
          vec2 forward=vec2(sin(surface.y),-cos(surface.y));
          vec2 side=vec2(-forward.y,forward.x)*ripple.w;
          p.xz+=forward*(tex.y*1.28-.58-age);
          p.xz+=side*(.65+age*1.76-.36*tex.y+tex.x*(.27+.53*age));
        #else
          p+=position*(.25+age*1.1)*ripple.w;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 tex;
      varying float age;
      uniform float day;
      #ifdef BOAT_WAKE
        varying float seed;
      #endif
      void main() {
        #ifdef BOAT_WAKE
          float drift=seed+age*4.;
          float x=tex.x+.19*sin(9.*tex.y+drift)+.09*sin(22.*tex.y-drift);
          float froth=.57+.24*sin(17.*x+11.*tex.y+drift)+.19*sin(32.*tex.y-drift);
          float alpha=(1.-smoothstep(.04,.67,abs(x)))*froth*(1.-tex.y*tex.y)
            *smoothstep(0.,.09,age)*pow(1.-age,1.6)*.68;
        #else
        float turn=atan(tex.y,tex.x);
        float d=length(tex)+sin(turn*6.)*.02;
        float rim=1.-smoothstep(.016,.076,abs(d-.88));
        float wave=1.-smoothstep(.02,.048,abs(d-.68));
        float alpha=(rim+.52*wave)*(.69+.28*cos(turn*4.0))*(1.-age);
        #endif
        gl_FragColor=vec4(mix(vec3(.23,.55,.81),vec3(.85,1.,1.),day),alpha);
      }`
  })
  const geometry = new T.InstancedBufferGeometry().copy(geo)
  geometry.instanceCount = pool
  const ripples = new T.InstancedBufferAttribute(new Float32Array(pool * 4), 4)
  const surface = new T.InstancedBufferAttribute(new Float32Array(pool * 2), 2)
  geometry.setAttribute('ripple', ripples)
  geometry.setAttribute('surface', surface)
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'groundcover ripples'
  mesh.renderOrder = 3
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  scene.add(mesh)
  let index = 0,
    last = -2
  return {
    emit(time, x, y, z, size, heading = 0) {
      ripples.setXYZW(index, x, z, time, size)
      surface.setXY(index, y, heading)
      ripples.needsUpdate = surface.needsUpdate = true
      index = (index + 1) % pool
      last = time
    },
    reset() {
      ripples.array.fill(0)
      last = -2
      mesh.visible = false
    },
    update(time, day) {
      uniforms.clock.value = time
      uniforms.day.value = day
      mesh.visible = time < last + 1.64
    }
  }
}

function footfall(scene) {
  const pool = 52,
    data = Array.from({ length: pool }, () => ({ start: -Infinity, life: 0 }))
  const geo = new T.IcosahedronGeometry(1, 0)
  const material = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.66 })
  const mesh = new T.InstancedMesh(geo, material, pool)
  mesh.frustumCulled = false
  mesh.name = 'groundcover dust'
  mesh.renderOrder = 4
  scene.add(mesh)
  const dummy = new T.Object3D(),
    tint = new T.Color()
  let index = 0,
    last = 0,
    stride = 0
  function spray(p, wet, n, time, heading, level, petals = false) {
    mesh.visible = true
    n = Math.ceil(n * (scene.parent?.userData.contacts?.quality.density ?? 1))
    for (let j = 0; j < n; j++) {
      const a = heading + j * 2.4,
        spread = 0.24 + Math.random() * 0.93
      const drop = wet ? 2.4 : 0.74
      const particle = data[index]
      particle.wet = wet
      particle.petals = petals
      particle.start = time
      particle.x = p.x + 0.15 * sin(a)
      particle.z = p.z + 0.15 * cos(a)
      particle.y = wet ? level + 0.06 : p.y + 0.08
      particle.vx = spread * sin(a)
      particle.vz = spread * cos(a)
      particle.vy = drop * (0.64 + Math.random() * 0.65)
      particle.size = 0.026 + 0.044 * Math.random()
      particle.life = (wet ? 0.46 : 0.48) + Math.random() * 0.22
      mesh.setColorAt(
        index,
        tint.set(wet ? 0xc0efff : petals ? 0xffacc6 : 0xffd994).multiplyScalar(0.6 + 0.38 * Math.random())
      )
      index = (index + 1) % pool
    }
    mesh.instanceColor.needsUpdate = true
  }
  function update(time, day, motor, landed, level) {
    const p = motor.position,
      wet = p.y < level - 0.05
    if (landed || (motor.speed > (wet ? 1 : 3.5) && (motor.grounded || motor.swimming) && time > last)) {
      spray(
        p,
        wet,
        landed ? (wet ? 26 : 14) : wet ? 4 : 3,
        time,
        motor.heading + stride * PI,
        level,
        !wet && (p.x - 166) ** 2 + (p.z + 48) ** 2 < 33 ** 2
      )
      last = time + (wet ? 0.2 : PI / (6 + motor.speed * 1.6))
      stride++
    }
    if (!mesh.visible && time > last + 0.71) return
    material.color.setScalar(0.27 + day * 0.71)
    mesh.count = data.length
    let live = false
    for (let i = 0; i < data.length; i++) {
      const b = data[i],
        t = time - b.start
      if (t >= b.life || t < 0) {
        dummy.scale.setScalar(0)
      } else {
        live = true
        const size = b.size * (1 - t / b.life)
        const fall = b.wet ? 5.2 : 1.2
        dummy.position.set(b.x + b.vx * t, b.y + t * (b.vy - fall * t), b.z + b.vz * t)
        dummy.rotation.set(t * 8, i, t * 3)
        dummy.scale.set(size, size * (b.wet ? 1.52 : b.petals ? 0.18 : 0.86), size)
      }
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.visible = live
    mesh.instanceMatrix.needsUpdate = true
  }
  return {
    update,
    spray,
    reset() {
      mesh.visible = false
      for (const p of data) p.start = -Infinity
      index = stride = last = 0
    }
  }
}

function shardBurst(scene, texture) {
  const rig = new T.Group()
  const count = 80
  const pieces = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      color: 0xffe283,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    }),
    count
  )
  pieces.frustumCulled = false
  const halo = glow(texture, 0xffc64b, 4)
  const streak = glow(texture, 0xffdd73, 7, 0.34)
  const wave = new T.Mesh(
    new T.RingGeometry(0.979, 1, 64),
    new T.MeshBasicMaterial({
      color: 0xffdf76,
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false
    })
  )
  wave.rotation.x = -PI / 2
  rig.add(halo, streak, wave, pieces)
  rig.visible = false
  scene.add(rig)
  const dummy = new T.Object3D()
  const illumination = new T.PointLight(0xffae38, 0, 6, 1.6)
  scene.add(illumination)
  let birth = -100
  function collect(t, s) {
    rig.position.copy(s.group.position)
    illumination.position.copy(rig.position)
    birth = t
  }
  function update(time, p, heading, lamp) {
    const age = time - birth
    rig.visible = age >= 0 && age < 1.25
    const flash = 1 - smoothstep(age, 0.01, 0.64)
    // Reuse the pickup light for the small pool of light around the pack.
    // The source returns to the traveler with the last of the golden sparks.
    const travel = smoothstep(age, 0.24, 0.8)
    illumination.position.set(p.x - 0.92 * sin(heading), p.y + 1.48, p.z + 0.92 * cos(heading))
    if (travel < 1) illumination.position.lerp(rig.position, 1 - travel)
    illumination.intensity = flash * 15 + lamp * travel
    if (!rig.visible) {
      return
    }
    streak.material.opacity = halo.material.opacity = flash
    streak.scale.x = 4 + age * 10
    halo.scale.setScalar(3 + 3 * flash)
    wave.material.opacity = flash * 0.65
    wave.scale.setScalar(0.2 + age * 4)
    wave.position.y = -0.77 * age
    pieces.material.opacity = 1 - smoothstep(age, 0.5, 1.25)
    for (let i = 0; i < count; i++) {
      const t = max(0, age - (i % 5) * 0.017)
      const f = smoothstep(t, 0.32 + 0.08 * sin(i), 0.89 + 0.21 * cos(i * 7))
      const angle = i * 2.39996 + t * 1.8
      const stretch = (0.5 + 0.62 * (1 + sin(i * 0.37))) * (1 - Math.exp(-5 * t))
      const h = sin(i * 1.02) * stretch + t * 0.93
      dummy.position.set(
        cos(angle) * stretch * (1 - f) + (p.x - rig.position.x) * f,
        h * (1 - f) + (p.y - rig.position.y + 1.34) * f,
        sin(angle) * stretch * (1 - f) + (p.z - rig.position.z) * f
      )
      const size = (0.021 + 0.014 * sin(i * 9)) * (1 - f) * (0.9 + 0.3 * sin(t * 14 + i))
      dummy.scale.set(size, size * 2.2, size)
      dummy.rotation.set(0.4 * sin(angle), angle, 0.24 * cos(angle))
      dummy.updateMatrix()
      pieces.setMatrixAt(i, dummy.matrix)
    }
    pieces.instanceMatrix.needsUpdate = true
  }
  return {
    update,
    collect,
    reset() {
      birth = -100
    }
  }
}

// Two short ribbons of condensation. Sample the moving wingtips in world
// space on a fixed clock so their length is independent of frame rate.
function windTrails(group, tips) {
  const count = 21,
    period = 1 / 48
  const g = new T.BufferGeometry()
  const xyz = new T.BufferAttribute(new Float32Array(count * 4 * 3), 3)
  const colors = new T.BufferAttribute(new Float32Array(count * 4 * 4), 4)
  const indices = []
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < count; i++) {
      const a = (side * count + i) * 2
      const alpha = (1 - i / (count - 1)) ** 1.5
      for (let k = 0; k < 2; k++) colors.setXYZW(a + k, 1, 0.89, 0.62, alpha)
      if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1)
    }
  }
  g.setIndex(indices)
  g.setAttribute('position', xyz.setUsage(T.DynamicDrawUsage))
  g.setAttribute('color', colors)
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending
  })
  const mesh = new T.Mesh(g, material)
  mesh.frustumCulled = false
  mesh.visible = false
  group.add(mesh)
  const wings = tips.map((tip) => ({
    tip,
    now: new T.Vector3(),
    last: new T.Vector3(),
    points: Array.from({ length: count }, () => new T.Vector3())
  }))
  let head = 0,
    last = -1,
    sample = 0,
    launched = 0
  return (time, motor) => {
    if (!motor.gliding && !motor.flying) {
      mesh.visible = false
      last = -1
      return
    }
    const dt = time - last
    if (!dt) return
    for (const w of wings) w.tip.getWorldPosition(w.now)
    if (last < 0 || dt > 0.16) {
      launched = time
      sample = time + period
      for (const w of wings) {
        w.last.copy(w.now)
        for (const p of w.points) p.copy(w.now)
      }
    }
    while (sample <= time) {
      head = (head + 1) % count
      for (const w of wings) w.points[head].lerpVectors(w.last, w.now, (sample - last) / dt)
      sample += period
    }
    last = time
    material.opacity = 0.54 * smoothstep(time - launched, 0.14, 0.46) * smoothstep(motor.speed, 3.5, 11)
    mesh.visible = material.opacity > 0.008
    for (let side = 0; side < wings.length; side++) {
      const w = wings[side]
      w.last.copy(w.now)
      for (let i = 0; i < count; i++) {
        const q = i === 0 ? w.now : w.points[(head + count + 1 - i) % count]
        const u = i / (count - 1)
        const a = (side * count + i) * 2
        const y = q.y + u * (0.07 * sin(u * 6 - time * 6 + side) - 0.11)
        const width = 0.041 * (1 - u * 0.69)
        xyz.setXYZ(a, q.x, y - width, q.z)
        xyz.setXYZ(a + 1, q.x, y + width, q.z)
      }
    }
    xyz.needsUpdate = true
  }
}

// Use a single instanced strip for all rising columns. Each ribbon fades
// at its tips and both ends of its flight, so the loop wraps invisibly.
export function thermalRibbons(scene, jets = THERMALS) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 36, 1))
  const count = jets.length * 5
  const column = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const spiral = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; i++) {
    const { x, z, base, top, r } = jets[Math.floor(i / 5)]
    column.setXYZW(i, x, z, base, top)
    spiral.setXYZ(i, r * (0.58 + 0.19 * cos(i * 1.7)), i * 2.4, 0.2 * (i % 5))
  }
  geo.instanceCount = count
  geo.setAttribute('column', column)
  geo.setAttribute('spiral', spiral)
  const clock = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { clock },
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      uniform float clock;
      attribute vec4 column;
      attribute vec3 spiral;
      varying float opacity;
      void main(){
        float phase = fract(clock*.115+spiral.z);
        float angle = clock*1.27 + spiral.y + position.x*3.4;
        float taper = sin(uv.x*3.14159265) * sin(phase*3.14159265);
        vec2 p = column.xy + vec2(cos(angle),sin(angle))*spiral.x*(.88+.12*phase);
        float h = mix(column.z,column.w,phase) + position.x*3.8 + position.y*.42*taper;
        vec3 world = vec3(p.x,h,p.y);
        float dist = distance(cameraPosition,world);
        opacity = taper * smoothstep(2.,7.,dist)*(1.-smoothstep(85.,155.,dist));
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying float opacity;
      void main(){
        gl_FragColor=vec4(1.,.87,.58,opacity*.68);
        #include <colorspace_fragment>
      }`
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'groundcover updraft ribbons'
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  scene.add(mesh)
  return (time, motor) => {
    clock.value = time
    mesh.visible =
        !motor || Boolean(motor.gliding || motor.flying) &&
        jets.some((s) => (s.x - motor.position.x) ** 2 + (s.z - motor.position.z) ** 2 < 170 ** 2)
  }
}

export function createEffects(scene, tex, hero, reducedMotion) {
  const group = new T.Group()
  scene.add(group)
  const spray = footfall(group)
  const ripples = ripplePool(group, 32)
  let now = 0
  function spawnRipple(x, z, strength = 1) {
    ripples.emit(now, x, waterLevelAt(x, z), z, strength)
  }
  function spawnBurst(type, pos) {
    const wet = type === 'water'
    spray.spray(pos, wet, wet ? 13 : 7, now, 0, waterLevelAt(pos.x, pos.z), type === 'petals')
  }
  let nextRipple = 0
  const burst = shardBurst(group, tex)
  const trails = reducedMotion ? null : windTrails(group, hero.tips)
  const columns = reducedMotion ? null : thermalRibbons(group)
  const lamp = glow(tex, 0xffbe46, 0.52)
  lamp.position.set(0, 0.078, 0.207)
  hero.pack.add(lamp)
  return {
    spawnRipple,
    spawnBurst,
    collect: burst.collect,
    reset() {
      nextRipple = 0
      ripples.reset()
      spray.reset()
      burst.reset()
    },
    update(time, day, motor, landing, title) {
      now = time
      group.visible = !title
      const glowAmount = (1 - smoothstep(day, 0.04, 0.68)) * (motor.swimming ? 0.36 : 1)
      lamp.visible = !title && glowAmount > 0
      lamp.material.opacity = glowAmount * (0.69 + 0.06 * sin(time * 3.2))
      if (title) return
      trails?.(time, motor)
      columns?.(time, motor)
      const p = motor.position
      const level = waterLevelAt(p.x, p.z)
      if (p.y < level - 0.04 && (time >= nextRipple || landing)) {
        spawnRipple(p.x, p.z, landing ? 1.73 : 1)
        nextRipple = time + (motor.speed > 0.5 ? 0.235 : 1.05)
      }
      spray.update(time, day, motor, landing, level)
      ripples.update(time, day)
      burst.update(time, motor.position, motor.heading, glowAmount * 0.98)
    }
  }
}
