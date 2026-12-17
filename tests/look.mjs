import test from 'node:test'
import assert from 'node:assert/strict'
import { bindLook, createLook, lookDelta, readLookSettings, MAX_PITCH, createCtrlTap } from '../src/look.js'

const defaults = { invertY: false, sensitivity: 100 }
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`)

test('look preferences use the saved keys and tolerate missing or blocked storage', () => {
  const items = { 'ourLittleUniverse.invertY': '1', 'ourLittleUniverse.lookSensitivity': '165' }
  const storage = { getItem: (key) => items[key] }
  assert.deepEqual(readLookSettings(storage), { invertY: true, sensitivity: 165 })
  for (const value of ['invalid', '0', '251']) {
    items['ourLittleUniverse.lookSensitivity'] = value
    assert.deepEqual(readLookSettings(storage), { invertY: true, sensitivity: 100 })
  }
  assert.deepEqual(readLookSettings(), defaults)
  const blocked = {
    getItem() {
      throw new Error('blocked')
    }
  }
  assert.deepEqual(readLookSettings(blocked), defaults)
})

test('mouse sensitivity scales both axes equally and only vertical look inverts', () => {
  const [x, y] = lookDelta(24, 24, false, 540, defaults)
  assert.ok(x > 0)
  near(y, x)
  const [right, up] = lookDelta(24, 24, false, 1080, { invertY: true, sensitivity: 150 })
  near(right, 1.5 * x)
  near(up, -1.5 * y)
})

test('E/X turn right and down, Q/Z reverse, and releasing keys stops rotation', () => {
  for (const sign of [1, -1]) {
    const view = { yaw: 0, pitch: 0 }
    const look = createLook(view)
    look.advance(1 / 60, { turn: sign, tilt: sign })
    assert.ok(view.yaw * sign > 0 && view.pitch * sign > 0)
    const released = { ...view }
    look.advance(1 / 60, {})
    assert.deepEqual(view, released)
  }
})

test('smoothing consumes the full delta at varied frame rates and stop clears pending input', () => {
  for (const fps of [30, 60, 120]) {
    const view = { yaw: 0, pitch: 0 }
    const look = createLook(view)
    look.turn(0.2, 0.4)
    for (let i = 0; i < fps / 2; i++) look.advance(1 / fps, {})
    near(view.yaw, 0.2)
    near(view.pitch, 0.4)
    look.turn(1, 1)
    look.stop()
    look.advance(1 / fps, {})
    near(view.yaw, 0.2)
    near(view.pitch, 0.4)
  }
})

test('centering takes the short arc across ±π and yields to fresh input', () => {
  const view = { yaw: Math.PI - 0.1, pitch: 0 }
  const look = createLook(view)
  look.center(-Math.PI + 0.1, 0.2)
  look.advance(0.05, {})
  assert.ok(view.yaw > Math.PI - 0.1 && view.yaw < Math.PI + 0.1)
  look.advance(0.4, {})
  near(view.yaw, Math.PI + 0.1)
  near(view.pitch, 0.2)
  look.center(0)
  look.turn(0.1, 10)
  look.advance(1 / 60, {}, true)
  near(view.yaw, Math.PI + 0.2)
  near(view.pitch, MAX_PITCH)
})

// Minimal DOM event surfaces covering auto pointer lock, free-look fallback, and touch drag.
function pointerRig(t, playingInit = true) {
  let playing = playingInit
  const canvas = new EventTarget()
  const view = { yaw: 0, pitch: 0, zoom: 6 }
  view.look = createLook(view)
  const env = { document: new EventTarget(), window: new EventTarget(), innerHeight: 720 }
  for (const [key, value] of Object.entries(env)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    globalThis[key] = value
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous)
      else delete globalThis[key]
    })
  }
  const { document, window } = env
  const lock = (element) => {
    document.pointerLockElement = element
    document.dispatchEvent(new Event('pointerlockchange'))
  }
  document.exitPointerLock = () => lock(null)
  canvas.classList = { add() {}, remove() {} }
  let requests = 0
  canvas.requestPointerLock = () => {
    requests++
  }
  const endLook = bindLook(canvas, view, defaults, () => playing)
  const send = (type, props = {}) => {
    const target = ['pointerdown', 'lostpointercapture', 'wheel'].includes(type) ? canvas : window
    const event = new Event(type, { cancelable: true })
    const mouse = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 0, clientX: 30, clientY: 30 }
    target.dispatchEvent(Object.assign(event, mouse, props))
    view.look.advance(1 / 60, {}, true)
    return event
  }
  return {
    canvas,
    view,
    document,
    lock,
    send,
    endLook,
    setPlaying: (v) => {
      playing = v
    },
    requests: () => requests
  }
}

test('360 free-look orbits freely on mouse movement after settling events and wraps smoothly', (t) => {
  const { view, send, endLook } = pointerRig(t)
  // First move seeds cursor baseline, followed by 2 settling skips for spike safety, then rotates freely.
  send('pointermove', { clientX: 100, clientY: 100, buttons: 0 })
  send('pointermove', { clientX: 115, clientY: 105, buttons: 0 })
  send('pointermove', { clientX: 130, clientY: 110, buttons: 0 })
  assert.equal(view.yaw, 0)
  send('pointermove', { clientX: 170, clientY: 130, buttons: 0 })
  assert.ok(view.yaw > 0 && view.pitch > 0)
  const stepYaw = view.yaw
  for (let i = 0; i < 60; i++) send('pointermove', { clientX: 170 + (i + 1) * 40, clientY: 130, buttons: 0 })
  assert.ok(view.yaw - stepYaw > Math.PI * 1.5)
  endLook()
})

test('pointer lock auto-engages on click, ignores lock/unlock spikes, and uses movementX/Y', (t) => {
  const { canvas, view, document, lock, send, endLook, requests, setPlaying } = pointerRig(t)
  send('pointerdown', { button: 0 })
  assert.equal(requests(), 1)
  lock(canvas)
  assert.equal(document.pointerLockElement, canvas)
  // First 2 movement events right after acquiring lock are ignored + any >120px spike is rejected.
  send('pointermove', { movementX: 300, movementY: 200 })
  send('pointermove', { movementX: 30, movementY: 20 })
  assert.equal(view.yaw, 0)
  send('pointermove', { movementX: 250, movementY: 10 }) // abnormal spike rejected
  assert.equal(view.yaw, 0)
  send('pointermove', { movementX: 25, movementY: 15, clientX: 30, clientY: 30 })
  const lockedYaw = view.yaw
  assert.ok(lockedYaw > 0 && view.pitch > 0)
  // Exiting to Alt cursor / pause / map releases pointer lock cleanly and freezes camera.
  setPlaying(false)
  endLook()
  assert.equal(document.pointerLockElement, null)
  send('pointermove', { clientX: 240, clientY: 200 })
  near(view.yaw, lockedYaw)
  // Resuming via endLook.lock() re-requests pointer lock.
  setPlaying(true)
  endLook.lock()
  assert.equal(requests(), 2)
})

test('denied pointer lock uses seamless client deltas without menu-exit jump', (t) => {
  const { canvas, view, send, endLook, setPlaying } = pointerRig(t, false)
  canvas.requestPointerLock = () => Promise.reject(new Error('denied'))
  send('pointermove', { clientX: 400, clientY: 300 })
  assert.equal(view.yaw, 0)
  setPlaying(true)
  endLook.arm(2)
  endLook.lock()
  // Baseline + 2 settling events prevent sudden jump on Alt / menu resume.
  send('pointermove', { clientX: 420, clientY: 310 })
  send('pointermove', { clientX: 440, clientY: 320 })
  send('pointermove', { clientX: 460, clientY: 330 })
  assert.equal(view.yaw, 0)
  send('pointermove', { clientX: 485, clientY: 345 })
  assert.ok(view.yaw > 0 && view.pitch > 0)
})

test('touch retains grab direction without requesting pointer lock', (t) => {
  const { view, send, requests } = pointerRig(t)
  send('pointerdown', { pointerType: 'touch', button: 0, clientX: 30, clientY: 30 })
  send('pointermove', { pointerType: 'touch', buttons: 1, clientX: 50, clientY: 50 })
  assert.ok(view.yaw < 0 && view.pitch < 0)
  assert.equal(requests(), 0)
})

test('context menu is suppressed during active play and wheel zooms chase arm', (t) => {
  const { view, send } = pointerRig(t)
  assert.ok(send('contextmenu').defaultPrevented)
  const initial = view.zoom
  assert.ok(send('wheel', { deltaY: -3, deltaMode: 1 }).defaultPrevented)
  assert.ok(view.zoom < initial)
  send('wheel', { deltaY: 96, deltaMode: 0 })
  near(view.zoom, initial)
  assert.ok(!send('wheel', { deltaY: -20, ctrlKey: true }).defaultPrevented)
  near(view.zoom, initial)
})

test('standalone Ctrl tap toggles cursor lock while Ctrl+Key browser combos are preserved', () => {
  const tap = createCtrlTap()
  // Clean single tap toggles on release
  assert.equal(tap.onKeyDown('ControlLeft', false), false)
  assert.equal(tap.onKeyDown('ControlLeft', true), false)
  assert.equal(tap.onKeyUp('ControlLeft'), true)
  // Second tap with ControlRight also toggles
  assert.equal(tap.onKeyDown('ControlRight', false), false)
  assert.equal(tap.onKeyUp('ControlRight'), true)
  // Browser combo Ctrl+R / Ctrl+W / Ctrl+Tab must NOT toggle cursor
  assert.equal(tap.onKeyDown('ControlLeft', false), false)
  assert.equal(tap.onKeyDown('KeyR', false), false)
  assert.equal(tap.onKeyUp('KeyR'), false)
  assert.equal(tap.onKeyUp('ControlLeft'), false)
})
