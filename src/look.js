import { MathUtils } from 'three'

const { clamp } = MathUtils
export const MIN_PITCH = -0.37
export const MAX_PITCH = 1.26
const DEFAULT_PITCH = 0.175
const MOUSE_GAIN = 0.0036 // radians per pixel, independent of window size

export function readLookSettings(storage) {
  const settings = { invertY: false, sensitivity: 100 }
  try {
    settings.invertY = storage.getItem('ourLittleUniverse.invertY') === '1'
    const saved = Number(storage.getItem('ourLittleUniverse.lookSensitivity'))
    if (saved >= 25 && saved <= 250) settings.sensitivity = saved
  } catch {
    // Private browsing and file URLs can disable persistence.
  }
  return settings
}

export function lookDelta(dx, dy, grab, height, settings) {
  const gain = grab ? -4.35 / Math.max(550, height) : (MOUSE_GAIN * settings.sensitivity) / 100
  return [dx * gain, dy * gain * (settings.invertY ? -1 : 1)]
}

// The chase camera, compass and movement all use one heading. Only the
// unconsumed mouse displacement is filtered, never the absolute heading.
export function createLook(view) {
  let pendingX = 0,
    pendingY = 0,
    turnTime = 0,
    tiltTime = 0
  let centering = null
  function stop() {
    pendingX = pendingY = turnTime = tiltTime = 0
    centering = null
  }
  function turn(dx, dy) {
    if (!Number.isFinite(dx + dy) || !(dx || dy)) return
    centering = null
    pendingX += dx
    pendingY = clamp(view.pitch + pendingY + dy, MIN_PITCH, MAX_PITCH) - view.pitch
  }
  function center(heading, pitch = DEFAULT_PITCH, bearing = null) {
    stop()
    const angle = heading - view.yaw
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
    centering = {
      yaw: view.yaw,
      pitch: view.pitch,
      delta,
      bearing,
      target: clamp(pitch, MIN_PITCH, MAX_PITCH),
      duration: (bearing ? 0.18 : 0.12) + (0.26 * Math.abs(delta)) / Math.PI,
      elapsed: 0
    }
  }
  function advance(dt, input, reducedMotion) {
    if (dt <= 0) return
    const turn = input.turn || 0,
      tilt = input.tilt || 0
    if (turn || tilt) centering = null
    if (centering) {
      const c = centering
      c.elapsed += dt
      if (c.bearing) {
        // A runner can cover several metres during a large turn. Adjust the
        // endpoint only while turning, following the same arc across north.
        const correction = c.bearing() - c.yaw - c.delta
        c.delta += Math.atan2(Math.sin(correction), Math.cos(correction))
      }
      const mix = reducedMotion ? 1 : MathUtils.smoothstep(c.elapsed, 0, c.duration)
      view.yaw = c.yaw + mix * c.delta
      view.pitch = c.pitch + mix * (c.target - c.pitch)
      if (mix === 1) centering = null
      return
    }
    // A tap is a fine adjustment. A held key reaches full rate quickly,
    // with no continued rotation once the key is released.
    turnTime = turn ? turnTime + dt : 0
    tiltTime = tilt ? tiltTime + dt : 0
    const ramp = (held) => 0.48 + 0.52 * MathUtils.smoothstep(held - dt / 2, 0, 0.115)
    const fraction =
      reducedMotion || Math.abs(pendingX) + Math.abs(pendingY) < 0.0001 ? 1 : 1 - Math.exp(-dt / 0.012)
    view.yaw += pendingX * fraction + turn * ramp(turnTime) * dt * 2.4
    view.pitch = clamp(
      view.pitch + pendingY * fraction + tilt * ramp(tiltTime) * dt * 1.2,
      MIN_PITCH,
      MAX_PITCH
    )
    pendingX *= 1 - fraction
    pendingY *= 1 - fraction
  }
  return { stop, turn, center, advance }
}

export const MAX_MOUSE_SPIKE = 120

export function bindLook(canvas, view, settings, canOrbit) {
  let touchId = null,
    hasLast = false,
    skipMoves = 2
  let lastX = 0,
    lastY = 0

  function arm(count = 2) {
    skipMoves = Math.max(skipMoves, count)
    hasLast = false
    view.look.stop()
  }

  function requestLock() {
    if (!canOrbit() || document.pointerLockElement === canvas) return
    arm(2)
    try {
      const pending = canvas.requestPointerLock?.()
      if (pending?.catch) pending.catch(() => {})
    } catch {}
  }

  function end() {
    const id = touchId
    touchId = null
    hasLast = false
    skipMoves = 2
    view.look.stop()
    if (id !== null && canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id)
    if (document.pointerLockElement === canvas) document.exitPointerLock?.()
    canvas.classList.remove('looking')
  }
  end.lock = requestLock
  end.arm = arm

  function lockChanged() {
    arm(2)
    if (document.pointerLockElement === canvas) {
      if (!canOrbit()) {
        document.exitPointerLock?.()
        canvas.classList.remove('looking')
      } else {
        canvas.classList.add('looking')
      }
    } else {
      canvas.classList.remove('looking')
    }
  }
  document.addEventListener('pointerlockchange', lockChanged)

  canvas.addEventListener('pointerdown', (e) => {
    if (!canOrbit()) return
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (touchId !== null) return
      touchId = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
      hasLast = true
      try {
        canvas.setPointerCapture?.(touchId)
      } catch {}
      return
    }
    if (e.pointerType === 'mouse' || !e.pointerType) {
      if (document.pointerLockElement !== canvas) requestLock()
      if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
        lastX = e.clientX
        lastY = e.clientY
        hasLast = true
      }
    }
  })

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (touchId === null || e.pointerId !== touchId || !canOrbit()) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      view.look.turn(...lookDelta(dx, dy, true, innerHeight, settings))
      return
    }

    const relative = document.pointerLockElement === canvas
    if (!canOrbit()) {
      if (relative) end()
      hasLast = false
      return
    }

    let dx = 0,
      dy = 0
    if (relative) {
      // Single clean input path when Pointer Lock is active: movementX/Y only.
      hasLast = false
      if (skipMoves > 0) {
        skipMoves--
        return
      }
      dx = Number.isFinite(e.movementX) ? e.movementX : 0
      dy = Number.isFinite(e.movementY) ? e.movementY : 0
    } else {
      // Fallback relative delta path only runs when Pointer Lock is not active.
      const cx = e.clientX
      const cy = e.clientY
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) return
      if (!hasLast) {
        lastX = cx
        lastY = cy
        hasLast = true
        return
      }
      dx = cx - lastX
      dy = cy - lastY
      lastX = cx
      lastY = cy
      if (skipMoves > 0) {
        skipMoves--
        return
      }
    }

    // Reject Chromium/Windows pointer-lock focus/warp jump spikes cleanly.
    if (Math.abs(dx) > MAX_MOUSE_SPIKE || Math.abs(dy) > MAX_MOUSE_SPIKE) return
    if (dx || dy) view.look.turn(...lookDelta(dx, dy, false, innerHeight, settings))
  })

  window.addEventListener('pointerup', (e) => {
    if (e.pointerId === touchId) end()
  })
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === touchId) end()
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === touchId) end()
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('contextmenu', (e) => {
    if (canOrbit()) e.preventDefault()
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!canOrbit() || e.ctrlKey) return
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 300 : 1)
      view.zoom = clamp(view.zoom + clamp(pixels * 0.004, -1.2, 1.2), 3, 10)
    },
    { passive: false }
  )
  return end
}

// Tracks standalone Ctrl taps without interfering with browser combos (Ctrl+R, Ctrl+W, Ctrl+Tab, etc.).
export function createCtrlTap() {
  let armed = false
  return {
    onKeyDown(code, repeat = false) {
      if (code === 'ControlLeft' || code === 'ControlRight') {
        if (!repeat) armed = true
        return false
      }
      armed = false
      return false
    },
    onKeyUp(code) {
      if (code === 'ControlLeft' || code === 'ControlRight') {
        const fired = armed
        armed = false
        return fired
      }
      return false
    },
    reset() {
      armed = false
    }
  }
}
