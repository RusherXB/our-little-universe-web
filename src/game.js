import {createAtmosphere} from './atmosphere.js'
import { qualityFor } from './quality.js'
import * as T from 'three'
import { createIsland, height, footing, waterLevelAt } from './island.js'
import { createSky } from './sky.js'
import { createEffects } from './effects.js'
import { createFilm } from './film.js'
import { createFinale } from './finale.js'
import { createCoast } from './coast.js'
import { createLandmarks } from './landmarks.js'
import { createWildlife } from './wildlife.js'
import { createTraveler } from './traveler.js'
import { createBeacon, createShards, radialTexture } from './beacon.js'
import { AERIAL_ZOOM, createMotor, createView, nearestShard } from './motion.js'
import { installVisibility } from './visibility.js'
import { createNavigation } from './navigation.js'

const { sin, max, min, PI } = Math
const { lerp, smoothstep } = T.MathUtils

function groundShadow(scene, tex, surface) {
  const g = new T.PlaneGeometry(1.72, 1.2, 7, 7).rotateX(-PI / 2)
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      map: tex,
      color: 0x281a2c,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  )
  scene.add(mesh)
  return (p) => {
    const a = g.attributes.position
    const ground = surface(p.x, p.z, p.y)
    mesh.visible = ground > -0.01
    if (!mesh.visible) return
    mesh.position.set(p.x, ground, p.z)
    mesh.material.opacity = 0.82 / (1 + max(0, p.y - ground) * 1.7)
    for (let i = 0; i < a.count; i++) {
      const y = surface(p.x + a.getX(i), p.z + a.getZ(i), p.y)
      a.setY(i, T.MathUtils.clamp(y - ground, -0.7, 0.7) + 0.027)
    }
    a.needsUpdate = true
  }
}

const times = [
  ['Golden hour', 0.02],
  ['Moonlight', -0.25],
  ['Dawn', -0.52],
  ['Midday', -0.75]
]
const coastToStop = { forward: 0, side: 0, coast: true }
export function createGame(renderer, aspect, sound, events, reducedMotion = false) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(51, aspect, 0.42, 4800)
  const sky = createSky(scene, renderer, camera, height)
  const contacts=scene.userData.contacts
  const film=createFilm(renderer,sky,contacts)
  let revealTraveler
  const island = createIsland(scene, sky.uniforms, (group) => {
    revealTraveler?.register?.(group)
  })
  const hero = createTraveler()
  scene.add(hero.root)
  const tex = radialTexture()
  const landmarks = createLandmarks(scene, height, island.obstacles)
  const coast = createCoast(scene, height, island.obstacles, tex)
  const wildlife = createWildlife(scene, height, reducedMotion, island.obstacles)
  const atmosphere=createAtmosphere(scene,sky,tex,reducedMotion)
  const effects = createEffects(scene, tex, hero, reducedMotion)
  contacts.spawnRipple=effects.spawnRipple
  contacts.spawnBurst=effects.spawnBurst
  contacts.fishSplash=sound.playFishSplash
  const shards = createShards(scene, height, tex)
  const finale = createFinale(scene, shards, reducedMotion)
  const beacon = createBeacon(scene, tex)
  const surface = (x, z, feet) => max(height(x, z), beacon.floor(x, z, feet), landmarks.floor(x, z, feet))
  const shadow = groundShadow(scene, tex, surface)
  island.obstacles.push(
    { x: 26, z: -19, r: 3.64, top: 36, occlusionHeight: 30.2 },
    { x: 26, z: -19, r: 1.85, top: 36 }
  )
  const motor = createMotor(surface, island.obstacles)
  const start = motor.position.clone()
  const view = createView(camera, height, island.obstacles)
  const navigation = createNavigation(shards, motor.position, view)
  revealTraveler = installVisibility(scene, hero.root)
  let t = 0,
    phase = 0.02,
    preset = 0,
    switching = null,
    transition = 0,
    wonTime = 0
  let collected = 0,
    elapsed = 0,
    travelled = 0,
    flown = 0,
    finishDelay = 0,
    ignited = false,
    ending = false
  function returnToHill() {
    motor.reset()
    view.reset()
    hero.reset(t, motor.heading)
    effects.reset()
  }
  function teleportTo(x, z, yaw = view.yaw) {
    const line = waterLevelAt(x,z)-1.25
    const safeY = max(surface(x, z, 999) + 0.06, line)
    motor.reset(x, z, 999)
    motor.position.y = max(motor.position.y, safeY)
    motor.heading = yaw
    motor.vy = 0
    if (!motor.flyMode) {
      motor.grounded = motor.position.y > line
      motor.swimming = motor.position.y <= line
    }
    view.reset(motor.position, yaw, 0.22, view.zoom)
    hero.reset(t, yaw)
    effects.reset()
    return motor.position
  }

  const raycaster = new T.Raycaster()
  const rayNdc = new T.Vector2()
  // Pick the walkable top surface, ignoring trees, roof overhangs, spray
  // and particles. A descending ray can meet a bank before the sea plane.
  function raycastGroundAndWater(ndcX, ndcY) {
    camera.updateMatrixWorld()
    rayNdc.set(ndcX,ndcY)
    raycaster.setFromCamera(rayNdc,camera)
    const {origin,direction} = raycaster.ray
    if (direction.y >= 0) return null
    const slopeX = direction.x / direction.y, slopeZ = direction.z / direction.y
    let x,z
    function level(y) {
      x = origin.x + (y-origin.y) * slopeX
      z = origin.z + (y-origin.y) * slopeZ
      return max(waterLevelAt(x,z),surface(x,z,999))
    }
    let hi = min(origin.y,70)
    for (let lo=hi-0.5; lo>=-0.5; lo-=0.5) {
      if (lo > level(lo)) { hi=lo; continue }
      for (let i=0;i<16;i++) {
        const y = (hi+lo)*0.5
        if (y>level(y)) hi=y
        else lo=y
      }
      return { x, y:lo, z }
    }
    return null
  }
  function setTimePreset(index) {
    preset = ((index % times.length) + times.length) % times.length
    const [label, target] = times[preset]
    let delta = target - phase
    delta -= Math.round(delta)
    switching = { from: phase, to: phase + delta, amount: 0 }
    return label
  }
  function reset() {
    returnToHill()
    navigation.reset()
    for (const s of shards) s.found = false
    phase = 0.02
    switching = null
    ending = ignited = false
    preset = transition = collected = wonTime = elapsed = travelled = flown = finishDelay = 0
  }
  function cycle() {
    preset = (preset + 1) % times.length
    const [label, target] = times[preset]
    let delta = target - phase
    delta -= Math.round(delta)
    switching = { from: phase, to: phase + delta, amount: 0 }
    return label
  }
  function visitLookout() {
    if (!ending) return false
    const deck = beacon.deck
    motor.reset(deck.x, deck.z, deck.level)
    motor.heading = deck.yaw
    view.reset(motor.position, deck.yaw, 0.29, 4.95)
    hero.reset(t, motor.heading)
    effects.reset()
    return true
  }
  function advanceDay(dt) {
    if (switching) {
      switching.amount += dt * (reducedMotion ? 10 : 0.45)
      phase = lerp(switching.from, switching.to, smoothstep(switching.amount, 0, 1))
      if (switching.amount >= 1) switching = null
    } else {
      // Linger in the warm light, especially at the start of a journey.
      const horizon = Math.abs(sin(phase * 2 * PI))
      phase -= dt * lerp(0.000095, 0.00165, smoothstep(horizon, 0.11, 0.38))
    }
    phase = (phase + 1) % 1
  }
  function render(dt, mode, input) {
    const playing = mode === 'play'
    const title = mode === 'title'
    const p = title ? start : motor.position
    let landing = false
    t += dt
    if (playing && dt > 0) {
      const guiding = collected < shards.length
      const previousX = p.x,
        previousZ = p.z
      advanceDay(dt)
      transition = min(1, transition + dt * (reducedMotion ? 12 : 1.18))
      if (!view.aerial.active) view.look.advance(dt, input, reducedMotion)
      const { jumped, landed, opened } = motor.advance(
        dt,
        (!guiding && !ending) || view.aerial.active ? coastToStop : input,
        view.yaw
      )
      if (guiding) {
        elapsed += dt
        const step = Math.hypot(p.x - previousX, p.z - previousZ)
        travelled += step
        if (motor.gliding) flown += step
      }
      landing = landed
      if (jumped) sound.jump()
      if (opened) sound.glide()
      if (landed && !motor.flyMode) sound.land(p.y < waterLevelAt(p.x,p.z))
      const { nearest, distance } = nearestShard(shards, p)
      if (nearest && distance < 2.12 && p.y - nearest.y < 4.25 && nearest.y - p.y < 2.5) {
        nearest.found = true
        navigation.collect(nearest)
        collected++
        effects.collect(t, nearest)
        sound.collect(collected)
        events.found(collected, nearest)
      }
      if (!guiding && !ending) finishDelay += dt
      if (!ending && finishDelay >= (reducedMotion ? 0.72 : 1.1)) {
        ending = true
        sound.win()
        events.won({ elapsed, travelled, flown })
      }
    }
    const { speed, grounded, vy, swimming, heading } = motor
    hero.root.position.copy(p)
    hero.root.rotation.y = title ? -0.15 : -heading
    hero.update(
      t,
      dt,
      playing ? speed : 0,
      title || grounded,
      title ? 0 : vy,
      !title && swimming,
      !title && (motor.gliding || motor.flying)
    )
    shadow(p)
    for (const s of shards) {
      s.group.visible = !s.found && !title
      if (s.group.visible) s.update(t)
    }
    const won = mode === 'won'
    if (won) wonTime += dt
    const cinematic = won && !reducedMotion
    const focus = won ? finale.focus : p
    const lit = !title && ending && (!cinematic || wonTime > 1.76)
    if (won && lit && !ignited) {
      ignited = true
      sound.ignite?.()
    }
    const ignition = cinematic ? Math.exp(-((wonTime - 2.1) ** 2) * 7) : 0
    sky.uniforms.beaconLit.value = lit ? 1 : 0
    beacon.update(t, lit, ignition, focus)
    finale.update(won ? wonTime : 0)
    // Out on the headland the last golden light fades into blue hour.
    let skyPhase = title ? 0.02 : phase
    if (cinematic && sin(phase * PI * 2) > -0.17) {
      const end = phase < 0.26 || phase > 0.74 ? -0.018 : 0.518
      skyPhase = lerp(phase > 0.74 ? phase - 1 : phase, end, smoothstep(wonTime, 0, 2.7))
    }
    const day = sky.update(t, skyPhase, focus, view.aerial.blend)
    contacts.begin(focus)
    if (!title) {
      contacts.dry.add(p.x,p.y,p.z)
      const level=waterLevelAt(p.x,p.z)
      if (p.y<level) contacts.wet.add(p.x,level,p.z,.24+Math.min(.74,motor.speed*.14))
    }
    island.update(t, day, focus)
    wildlife(t, day, focus, motor, lit)
    landmarks.update(t, day, focus)
    coast(t, day)
    atmosphere(t)
    effects.update(t, day, motor, landing, title)
    if (!title && dt > 0) sound.update(t, day, playing ? motor : null, view.yaw, navigation.target, footing, height, sky.uniforms.dusk.value)
    if (won) finale.frame(camera, wonTime)
    else view.update(motor, dt, title ? 0 : transition, t, reducedMotion)
    revealTraveler(p, playing ? (1 - view.aerial.blend) * smoothstep(transition, 0.05, 0.45) : 0)
    film.draw(scene, camera, day)
  }
  function setAerial(active, resetPan = true) {
    view.aerial.active = Boolean(active)
    if (view.aerial.active) {
      view.look.stop()
      if (resetPan) {
        view.aerial.panX = 0
        view.aerial.panZ = 0
        view.aerial.zoom = AERIAL_ZOOM
      }
    }
  }
  function resize(aspect) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  return {
    render,
    film,
    setQuality(name){
      contacts.quality=qualityFor(name)
      if(film.enabled!==undefined) film.enabled=name!=='performance'
    },
    cycle,
    visitLookout,
    returnToHill,
    teleportTo,
    raycastGroundAndWater,
    setTimePreset,
    get surface() {
      return surface
    },
    get restored() {
      return ending
    },
    get atEntrance() {
      const p = motor.position
      return motor.grounded && p.y < 20 && Math.hypot(p.x - 25.1, p.z + 14.4) < 2.6
    },
    get onLookout() {
      const p = motor.position
      return motor.grounded && beacon.deck.supports(p.x - 26, p.z + 19, p.y)
    },
    view,
    setAerial,
    get aerial() {
      return view.aerial.active
    },
    reset,
    motor,
    navigation,
    shards,
    height,
    camera,
    scene,
    resize,
    get finaleReady() {
      return reducedMotion || wonTime >= 2.48
    },
    revealFinale() {
      if (ending) wonTime = max(wonTime, 2.48)
    },
    get count() {
      return collected
    },
    get ready() {
      return island.isReady
    },
    get time() {
      return t
    },
    get phase() {
      return phase
    }
  }
}
