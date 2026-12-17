import './game.css'
import * as T from 'three'
import { createGame } from './game.js'
import { createSound } from './sound.js'
import { drawMap, drawMinimap, shardAt } from './map.js'
import { createHUD } from './hud.js'
import { bindLook, readLookSettings } from './look.js'
import { REGIONS, MAP_HALF } from './island.js'

const $ = (id) => document.getElementById(id)
const { sin, cos, PI, max, min, hypot } = Math
const clamp = T.MathUtils.clamp
const canvas = $('world')
const sound = createSound()
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const desktopPointer = matchMedia('(hover: hover) and (pointer: fine)')
let renderer
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
} catch (error) {
  $('loading').textContent =
    'Our Little Universe needs WebGL 2. Open this file in a browser with graphics acceleration enabled.'
  $('loading').classList.add('error')
  throw error
}
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const game = createGame(
  renderer,
  innerWidth / innerHeight,
  sound,
  {
    found(count, shard) {
      hud.found(count, shard)
    },
    won({ elapsed, travelled, flown }) {
      fadeScene()
      mode = 'won'
      document.body.classList.remove('clean')
      document.body.dataset.mode = mode
      const seconds = Math.floor(elapsed)
      $('journeyTime').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
      $('journeyDistance').textContent = Math.round(travelled) + ' m'
      $('journeyFlight').textContent = Math.round(flown) + ' m'
      $('flightStat').hidden = flown < 1
      setFinaleReady(reduced)
      openPanel('win')
    }
  },
  reduced
)
const { view, navigation } = game
const hud = createHUD(game, reduced)
const { tip } = hud
let mode = 'title',
  panel = '',
  muted = false,
  aerial = false,
  cursorUnlocked = false,
  savedCursor = false
const aerialVec = new T.Vector3()
const aerialLabelNodes = REGIONS.map((region) => {
  const el = document.createElement('div')
  el.className = 'aerialRegion'
  el.textContent = region.name
  if (region.water) el.dataset.water = '1'
  if (region.kind === 'new') el.dataset.new = '1'
  $('aerialLabels').append(el)
  return { region, el }
})
let resolution = 1,
  redraw = true,
  backToPause = false,
  canContinue = false
function resize() {
  redraw = true
  const ratio = min(devicePixelRatio, 1.7, Math.sqrt(2950000 / (innerWidth * innerHeight)))
  renderer.setPixelRatio(ratio * resolution)
  renderer.setSize(innerWidth, innerHeight)
  game.resize(innerWidth / innerHeight)
}
resize()
window.addEventListener('resize', resize)
const keys = new Set()
let jump = false,
  heldJump = false,
  stickX = 0,
  stickY = 0,
  stickId = null
let storage
try {
  storage = window.localStorage
} catch {}
const settings = readLookSettings(storage)
const canOrbit = () => mode === 'play' && !panel && !aerial && !cursorUnlocked
const endLook = bindLook(canvas, view, settings, canOrbit)
function syncCursorUI() {
  const playingClean = mode === 'play' && !panel && !aerial
  document.body.dataset.cursor = playingClean ? (cursorUnlocked ? 'free' : 'locked') : 'free'
  $('cursorHint').hidden = !(playingClean && cursorUnlocked)
}
function setCursorUnlocked(unlocked, tryLock = true) {
  cursorUnlocked = Boolean(unlocked)
  syncCursorUI()
  if (cursorUnlocked) {
    endLook()
  } else {
    endLook.arm(2)
    if (tryLock && canOrbit()) endLook.lock()
  }
}
function release() {
  keys.clear()
  jump = heldJump = false
  stickX = stickY = 0
  endLook()
  stickId = null
  $('joystick').firstElementChild.style.transform = ''
}
function readInput() {
  const press = (...codes) => Number(codes.some((c) => keys.has(c)))
  const lockCam = cursorUnlocked || aerial || Boolean(panel) || mode !== 'play'
  const input = {
    forward: press('KeyW', 'ArrowUp') - press('KeyS', 'ArrowDown') - stickY,
    side: press('KeyD', 'ArrowRight') - press('KeyA', 'ArrowLeft') + stickX,
    turn: lockCam ? 0 : press('KeyE') - press('KeyQ'),
    tilt: lockCam ? 0 : press('KeyX') - press('KeyZ'),
    jump,
    glide: heldJump || keys.has('Space'),
    fast: press('ShiftLeft', 'ShiftRight') || hypot(stickX, stickY) > 0.91
  }
  jump = false
  return input
}

function bind(id, fn) {
  $(id).addEventListener('click', (e) => {
    e.currentTarget.blur()
    sound.select()
    fn()
  })
}
const rays = []
for (let i = 1; i < 20; i++) {
  if (i === 10 || i === 16 || i === 17) continue
  const a = (PI * i) / 20,
    len = i % 2 ? 37 : 43
  rays.push(
    'M' +
      (86 + cos(a) * 32) +
      ' ' +
      (58 - sin(a) * 32) +
      'L' +
      (86 + cos(a) * len) +
      ' ' +
      (58 - sin(a) * len)
  )
}
$('rays').setAttribute('d', rays.join(''))
function refreshMap() {
  const { pinned, target } = navigation
  drawMap($('map'), game.height, game.shards, game.motor.position, view.yaw, pinned, target)
  $('pinHint').textContent = pinned
    ? 'Tracking ' + pinned.name
    : !target
      ? 'The beacon shines again.'
      : 'Next stop · ' + target.name + '   /   Select a diamond to change course'
  $('unpin').hidden = !pinned
  $('mapKeys').hidden = !target
}
function faceShard() {
  if (navigation.face()) {
    sound.select()
    if (!reduced)
      $('sighting').animate?.([{ filter: 'brightness(2)' }, { filter: 'brightness(1)' }], { duration: 760 })
  }
}
$('map').addEventListener('click', (event) => {
  const pin = shardAt($('map'), event.clientX, event.clientY, game.shards)
  if (!pin) return
  navigation.pin(navigation.pinned === pin ? null : pin)
  sound.select()
  refreshMap()
})
$('faceShard').addEventListener('click', (e) => {
  e.currentTarget.blur()
  faceShard()
})
function fadeScene() {
  if (!reduced && $('transition').animate)
    $('transition').animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 560, easing: 'ease-out' })
}
function setFinaleReady(ready) {
  $('sheet').classList.toggle('waiting', !ready)
  $('win').inert = !ready
  $('lookout').disabled = $('restart').disabled = $('wander').disabled = !ready
}
function updateAerialOverlay() {
  if (!aerial && view.aerial.blend < 0.02) return
  for (const { region, el } of aerialLabelNodes) {
    aerialVec.set(region.x, region.y + 3, region.z).project(game.camera)
    const visible = aerial && aerialVec.z > 0 && aerialVec.z < 1
    el.hidden = !visible
    if (visible) {
      const px = Math.round((aerialVec.x * 0.5 + 0.5) * innerWidth)
      const py = Math.round((-aerialVec.y * 0.5 + 0.5) * innerHeight)
      el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`
    }
  }
  const p = game.motor.position
  aerialVec.set(p.x, p.y + 1.5, p.z).project(game.camera)
  const playerPin = $('aerialPlayer')
  const showPin = aerial && aerialVec.z > 0 && aerialVec.z < 1
  playerPin.hidden = !showPin
  if (showPin) {
    const px = Math.round((aerialVec.x * 0.5 + 0.5) * innerWidth)
    const py = Math.round((-aerialVec.y * 0.5 + 0.5) * innerHeight)
    playerPin.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${game.motor.heading}rad)`
  }
}
function setAerial(open, relock = true) {
  const next = Boolean(open)
  if (next && mode !== 'play') return
  if (next === aerial) return
  if (next) {
    if (!panel) savedCursor = cursorUnlocked
    release()
    aerial = true
    document.body.dataset.aerial = '1'
    $('aerialOverlay').hidden = false
    game.setAerial(true, true)
    syncCursorUI()
    updateAerialOverlay()
  } else {
    aerial = false
    delete document.body.dataset.aerial
    $('aerialOverlay').hidden = true
    game.setAerial(false)
    cursorUnlocked = savedCursor
    syncCursorUI()
    endLook.arm(2)
    if (relock && canOrbit()) endLook.lock()
  }
}
function openPanel(next) {
  if (next && !panel && !aerial && mode === 'play') savedCursor = cursorUnlocked
  if (next && aerial) setAerial(false, false)
  release()
  sound.setPaused(mode === 'title' || (next !== '' && next !== 'win'))
  backToPause = panel === 'pauseMenu' && next === 'instructions'
  if (next) document.body.classList.remove('clean')
  panel = next
  $('sheet').hidden = !panel
  for (const name of ['instructions', 'pauseMenu', 'atlas', 'win']) $(name).hidden = name !== panel
  if (panel === 'atlas') refreshMap()
  if (panel === 'pauseMenu') $('toLookout').hidden = !game.restored || game.onLookout
  if (panel !== 'win') $('sheet').classList.remove('waiting')
  for (const node of [$('tools'), $('title'), $('how'), $('hud')]) node.inert = !!panel
  if (panel) {
    syncCursorUI()
    $('sheet').setAttribute('aria-labelledby', panel + 'Title')
    document.querySelector('.panel').scrollTop = 0
    $('sheet').focus?.({ preventScroll: true })
  } else {
    if (mode === 'play' && !aerial) cursorUnlocked = savedCursor
    syncCursorUI()
    endLook.arm(2)
    if (canOrbit()) endLook.lock()
  }
}
function closePanel() {
  if (mode === 'won' && !game.finaleReady) return game.revealFinale()
  if (mode === 'won') return enter(false)
  openPanel(backToPause ? 'pauseMenu' : '')
}
function enter(fresh, resuming = false) {
  sound.start()
  if (aerial) setAerial(false, false)
  savedCursor = false
  cursorUnlocked = false
  if (fresh) game.reset()
  if (mode === 'won' || resuming) fadeScene()
  mode = 'play'
  document.body.dataset.mode = mode
  openPanel('')
  setCursorUnlocked(false, true)
  hud.start(fresh)
  if (fresh) return
  if (resuming) tip('Journey resumed', 1.7)
  else tip('The light of Our Little Universe is restored')
}
function home() {
  if (aerial) setAerial(false, false)
  savedCursor = false
  cursorUnlocked = false
  fadeScene()
  canContinue = true
  $('begin').querySelector('span').textContent = 'Continue journey'
  $('new').hidden = false
  mode = 'title'
  document.body.dataset.mode = mode
  openPanel('')
  syncCursorUI()
}
function toggleMute() {
  muted = !muted
  sound.setMuted(muted)
  if (!muted) sound.start()
  $('mute')
    .querySelector('use')
    .setAttribute('href', muted ? '#silent' : '#volume')
  $('mute').title = muted ? 'Unmute sound' : 'Mute sound'
  $('mute').setAttribute('aria-label', $('mute').title)
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    if (mode === 'play') tip('Fullscreen is unavailable in this window')
  }
}
function cycle() {
  tip(game.cycle(), 2.2)
}
function begin() {
  enter(!canContinue, canContinue)
}
bind('begin', begin)
bind('new', () => enter(true))
bind('mute', toggleMute)
bind('fullscreen', fullscreen)
bind('how', () => openPanel('instructions'))
bind('help', () => openPanel('instructions'))
bind('pauseHelp', () => openPanel('instructions'))
let musicOn = true
try {
  musicOn = storage?.getItem('ourLittleUniverse.music') !== '0'
} catch {}
function updateMusic() {
  $('music').textContent = musicOn ? 'Music · On' : 'Music · Off'
  $('music').setAttribute('aria-pressed', String(musicOn))
  sound.setMusic(musicOn)
}
updateMusic()
bind('music', () => {
  musicOn = !musicOn
  try {
    storage?.setItem('ourLittleUniverse.music', musicOn ? '1' : '0')
  } catch {}
  updateMusic()
})
$('quality').hidden = game.film.enabled === undefined
function setQuality(cinematic) {
  game.film.enabled = cinematic
  $('quality').textContent = game.film.enabled ? 'Graphics · Cinematic' : 'Graphics · Performance'
  resolution = game.film.enabled ? 1 : 0.76
  resize()
}
try {
  if (!$('quality').hidden && storage?.getItem('ourLittleUniverse.graphics') === 'performance') setQuality(false)
} catch {}
bind('quality', () => {
  setQuality(!game.film.enabled)
  try {
    storage?.setItem('ourLittleUniverse.graphics', game.film.enabled ? 'cinematic' : 'performance')
  } catch {}
})
function invertLabel() {
  $('invertY').textContent = `Invert vertical look · ${settings.invertY ? 'On' : 'Off'}`
  $('invertY').setAttribute('aria-pressed', String(settings.invertY))
}
invertLabel()
bind('invertY', () => {
  settings.invertY = !settings.invertY
  try {
    storage?.setItem('ourLittleUniverse.invertY', settings.invertY ? '1' : '0')
  } catch {}
  invertLabel()
})
function setSensitivity(value, save) {
  settings.sensitivity = clamp(Number(value), 25, 250)
  $('sensitivity').value = String(settings.sensitivity)
  $('sensitivityValue').textContent = settings.sensitivity + '%'
  $('sensitivity').setAttribute('aria-valuetext', settings.sensitivity + ' percent')
  if (save) {
    try {
      storage?.setItem('ourLittleUniverse.lookSensitivity', String(settings.sensitivity))
    } catch {}
  }
}
setSensitivity(settings.sensitivity, false)
$('sensitivity').addEventListener('input', (event) => setSensitivity(event.target.value, true))
bind('resetSensitivity', () => setSensitivity(100, true))

const audioChannels = [
  ['master', 'audioMaster', 'audioMasterValue', 80],
  ['music', 'audioMusic', 'audioMusicValue', 80],
  ['ocean', 'audioOcean', 'audioOceanValue', 35],
  ['water', 'audioWater', 'audioWaterValue', 65],
  ['wind', 'audioWind', 'audioWindValue', 40],
  ['sfx', 'audioSfx', 'audioSfxValue', 75]
]
function setAudioChannel(name, sliderId, outputId, value, save) {
  const pct = Math.round(clamp(Number(value), 0, 100))
  $(sliderId).value = String(pct)
  $(outputId).textContent = pct + '%'
  $(sliderId).setAttribute('aria-valuetext', pct + ' percent')
  sound.setChannel(name, pct / 100)
  if (save) {
    try {
      storage?.setItem(`ourLittleUniverse.audio.${name}`, String(pct))
    } catch {}
  }
}
for (const [name, sliderId, outputId, fallback] of audioChannels) {
  let initial = fallback
  try {
    const raw = storage?.getItem(`ourLittleUniverse.audio.${name}`)
    if (raw !== null && raw !== undefined && raw !== '') {
      const parsed = Number(raw)
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) initial = parsed
    }
  } catch {}
  setAudioChannel(name, sliderId, outputId, initial, false)
  $(sliderId).addEventListener('input', (event) =>
    setAudioChannel(name, sliderId, outputId, event.target.value, true)
  )
}
bind('resetAudio', () => {
  const defaults = sound.resetChannels()
  for (const [name, sliderId, outputId] of audioChannels) {
    setAudioChannel(name, sliderId, outputId, Math.round(defaults[name] * 100), true)
  }
})
bind('pause', () => openPanel('pauseMenu'))
bind('mapButton', () => openPanel('atlas'))
bind('minimapWrap', () => {
  if (mode === 'play' && !panel && !aerial) openPanel('atlas')
})
bind('aerialButton', () => setAerial(!aerial))
bind('unpin', () => {
  navigation.pin(null)
  refreshMap()
})
bind('toHill', () => {
  fadeScene()
  game.returnToHill()
  closePanel()
  tip('Sunward Hill', 2)
})
bind('clock', cycle)
function visitLookout() {
  if (!game.visitLookout()) return
  if (mode === 'won') enter(false)
  else {
    fadeScene()
    openPanel('')
  }
  tip('Lighthouse lookout', 2.8)
}
bind('lookout', visitLookout)
bind('toLookout', visitLookout)
bind('understood', closePanel)
bind('resume', closePanel)
bind('home', home)
bind('restart', () => enter(true))
bind('wander', () => enter(false))
document.querySelector('.dismiss').onclick = closePanel
$('sheet').addEventListener('click', (e) => {
  if (e.target === $('sheet') && mode !== 'won') closePanel()
})
let aerialDragId = null,
  aerialDragX = 0,
  aerialDragY = 0
const aerialOverlay = $('aerialOverlay')
aerialOverlay.addEventListener('pointerdown', (e) => {
  if (!aerial || aerialDragId !== null) return
  aerialDragId = e.pointerId
  aerialDragX = e.clientX
  aerialDragY = e.clientY
  aerialOverlay.classList.add('dragging')
  try {
    aerialOverlay.setPointerCapture?.(aerialDragId)
  } catch {}
})
aerialOverlay.addEventListener('pointermove', (e) => {
  if (!aerial || e.pointerId !== aerialDragId) return
  const dx = e.clientX - aerialDragX
  const dy = e.clientY - aerialDragY
  aerialDragX = e.clientX
  aerialDragY = e.clientY
  const spanScale = (view.aerial.zoom * 1.05) / max(400, innerHeight)
  const limit = MAP_HALF - 16
  view.aerial.panX = clamp(view.aerial.panX - dx * spanScale, -limit, limit)
  view.aerial.panZ = clamp(view.aerial.panZ - dy * spanScale, -limit, limit)
})
const endAerialDrag = (e) => {
  if (e.pointerId !== aerialDragId) return
  aerialDragId = null
  aerialOverlay.classList.remove('dragging')
}
aerialOverlay.addEventListener('pointerup', endAerialDrag)
aerialOverlay.addEventListener('pointercancel', endAerialDrag)
aerialOverlay.addEventListener('lostpointercapture', endAerialDrag)
aerialOverlay.addEventListener('contextmenu', (e) => e.preventDefault())
aerialOverlay.addEventListener(
  'wheel',
  (e) => {
    if (!aerial || e.ctrlKey) return
    e.preventDefault()
    const pixels = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 300 : 1)
    view.aerial.zoom = clamp(view.aerial.zoom + pixels * 0.14, 105, 480)
  },
  { passive: false }
)

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return
  const k = e.code
  if (k === 'AltLeft' || k === 'AltRight') {
    if (mode === 'play') e.preventDefault()
    if (!e.repeat && mode === 'play' && !panel && !aerial) {
      setCursorUnlocked(!cursorUnlocked, true)
    }
    return
  }
  if (e.altKey) return
  if (k === 'Escape') {
    e.preventDefault()
    if (e.repeat) return
    if (aerial) setAerial(false, true)
    else if (panel) closePanel()
    else if (mode === 'play') openPanel('pauseMenu')
    return
  }
  if (!e.repeat && k === 'KeyM' && mode === 'play' && (!panel || panel === 'atlas')) {
    e.preventDefault()
    if (panel === 'atlas') openPanel('')
    setAerial(!aerial)
    return
  }
  if (!e.repeat && k === 'KeyF') fullscreen()
  if (!e.repeat && k === 'KeyH' && mode !== 'won')
    return panel === 'instructions' ? closePanel() : openPanel('instructions')
  if (k === 'Tab' && mode === 'play' && (!panel || panel === 'atlas')) {
    e.preventDefault()
    if (aerial) setAerial(false, false)
    if (!e.repeat) openPanel(panel ? '' : 'atlas')
    return
  }
  if (e.target.closest?.('button') && ['Enter', 'Space'].includes(k)) return
  if (
    !e.repeat &&
    k === 'Enter' &&
    (panel === 'pauseMenu' || panel === 'instructions') &&
    e.target.tagName !== 'INPUT'
  ) {
    e.preventDefault()
    return closePanel()
  }
  if (!e.repeat && k === 'Enter' && mode === 'won') {
    e.preventDefault()
    if (game.finaleReady) closePanel()
    else game.revealFinale()
    return
  }
  if (!e.repeat && (k === 'Enter' || k === 'Space') && mode === 'title' && !panel) {
    e.preventDefault()
    return begin()
  }
  if (panel === 'atlas' && !e.repeat && navigation.target) {
    if (k === 'Backspace' || k === 'Delete') {
      e.preventDefault()
      navigation.pin(null)
      sound.select()
      refreshMap()
      return
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault()
      navigation.cycle(k === 'ArrowRight' ? 1 : -1)
      sound.select()
      refreshMap()
      return
    }
    if (k === 'Enter' || k === 'KeyG') {
      e.preventDefault()
      closePanel()
      faceShard()
      return
    }
  }
  if (panel || aerial || mode !== 'play') return
  if (!e.repeat && k === 'Enter' && game.atEntrance && game.restored) return visitLookout()
  if (!e.repeat && k === 'KeyG') faceShard()
  if (!e.repeat && k === 'KeyP') document.body.classList.toggle('clean')
  if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault()
  if (!e.repeat && k === 'Space') jump = true
  if (!e.repeat && k === 'KeyT') cycle()
  if (!e.repeat && k === 'KeyR') {
    view.look.center(game.motor.heading)
  }
  if (!e.repeat) keys.add(k)
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'AltLeft' || e.code === 'AltRight') {
    if (mode === 'play') e.preventDefault()
  }
  keys.delete(e.code)
})
window.addEventListener('blur', release)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    release()
    if (mode === 'play' && !panel) openPanel('pauseMenu')
    sound.setMuted(true)
  } else sound.setMuted(muted)
})
function stick(e) {
  if (e.pointerId !== stickId) return
  const rect = $('joystick').getBoundingClientRect()
  const x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2
  const len = max(38, hypot(x, y))
  stickX = x / len
  stickY = y / len
  $('joystick').firstElementChild.style.transform = 'translate(' + stickX * 34 + 'px,' + stickY * 34 + 'px)'
}
$('joystick').onpointerdown = (e) => {
  stickId = e.pointerId
  $('joystick').setPointerCapture(stickId)
  stick(e)
}
$('joystick').onpointermove = stick
$('joystick').onlostpointercapture = () => {
  stickId = null
  stickX = stickY = 0
  $('joystick').firstElementChild.style.transform = ''
}
$('jump').onpointerdown = (e) => {
  jump = heldJump = true
  $('jump').setPointerCapture(e.pointerId)
}
$('jump').onlostpointercapture = () => (heldJump = false)

let previous = 0,
  started = false,
  frames = 0,
  period = 0,
  headroom = 0
function loop(now) {
  const dt = previous ? min(0.085, (now - previous) / 1000) : 1 / 60
  previous = now
  if ((!panel || mode === 'won' || !started || redraw) && !document.hidden) {
    redraw = false
    const paused = panel && mode !== 'won'
    const input = readInput()
    game.render(paused ? 0 : dt, mode, input)
    if (mode === 'play') {
      hud.update(paused ? 0 : dt, input)
      if (!paused && !aerial && desktopPointer.matches) {
        drawMinimap($('minimap'), game.height, game.shards, game.motor.position, view.yaw, navigation.pinned, navigation.target)
      }
      updateAerialOverlay()
    }
    if (mode === 'won' && game.finaleReady && $('win').inert) setFinaleReady(true)
    if (!started && (game.ready || now > 4500)) {
      started = true
      $('loading').style.opacity = '0'
    }
    if (!paused) {
      period += dt
      frames++
    }
    if (period > 2.5) {
      const fps = frames / period
      // React quickly to sluggish input. Wait for two good samples before
      // increasing resolution, to avoid repeatedly reallocating targets.
      headroom = fps > 56 ? headroom + 1 : 0
      if (fps < 38 && resolution > 0.65) {
        resolution = max(0.64, resolution - (fps < 25 ? 0.18 : 0.1))
        resize()
      } else if (headroom >= 2 && resolution < 0.999 && game.film.enabled !== false) {
        headroom = 0
        resolution = min(1, resolution + 0.06)
        resize()
      }
      frames = period = 0
    }
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
