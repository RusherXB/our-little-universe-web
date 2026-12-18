/**
 * Event bridge decoupling combat floating numbers from direct document.body mutation.
 * Preserves z-index: 1 (under #ui { z-index: 5 }), MAX_FLOATS = 48 pool cap,
 * translate3d GPU transforms, and headless Node safety.
 */

import * as T from 'three'
import { createEventBus } from './events.js'

export const MAX_FLOATS = 48
export const FLOAT_STYLE =
  'position:fixed;left:0;top:0;z-index:1;pointer-events:none;will-change:transform,opacity;text-shadow:0 2px 4px #092036,0 0 6px #152234a6;font:bold 25px Georgia'

export function createOverlayBridge(bus = createEventBus()) {
  const floats = []
  const floatPool = []
  const pt = new T.Vector3()
  let container = null
  let visible = true

  function ensureTarget() {
    if (container) return container
    if (typeof document !== 'undefined') return document.body || null
    return null
  }

  function acquireFloat() {
    if (floatPool.length) {
      const f = floatPool.pop()
      const target = ensureTarget()
      if (f.el && target && f.el.parentNode !== target) target.append(f.el)
      return f
    }
    if (floats.length >= MAX_FLOATS) {
      let oldest = 0
      for (let i = 1; i < floats.length; i++) {
        if (floats[i].age > floats[oldest].age) oldest = i
      }
      const f = floats[oldest]
      floats[oldest] = floats[floats.length - 1]
      floats.pop()
      return f
    }
    let el = null
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      el = document.createElement('b')
      el.style.cssText = FLOAT_STYLE
      el.hidden = true
      const target = ensureTarget()
      if (target) target.append(el)
    }
    return {
      el,
      age: 0,
      x: 0,
      duration: 1.13,
      offsetY: 2,
      rise: 0.7,
      actor: null,
      position: null,
      color: '',
      opacity: 0
    }
  }

  function releaseFloat(f) {
    if (f.el) {
      f.el.hidden = true
      f.el.style.opacity = '0'
    }
    f.actor = null
    f.position = null
    f.opacity = 0
    floatPool.push(f)
  }

  function attach(parent) {
    container = parent || null
    if (container) {
      for (const f of floats) {
        if (f.el && f.el.parentNode !== container) container.append(f.el)
      }
      for (const f of floatPool) {
        if (f.el && f.el.parentNode !== container) container.append(f.el)
      }
    }
    return bridge
  }

  function spawnFloat(payload = {}) {
    const actor = payload.actor || null
    const position = payload.position || null
    if (!actor && !position) return null

    const text = payload.text ?? payload.value ?? ''
    const color = payload.color ?? '#93faff'
    const f = acquireFloat()
    f.age = 0
    f.x = Number.isFinite(payload.xOffset) ? payload.xOffset : Math.random() * 64 - 32
    f.duration = Number.isFinite(payload.duration) ? payload.duration : 1.13
    f.offsetY = Number.isFinite(payload.offsetY) ? payload.offsetY : 2
    f.rise = Number.isFinite(payload.rise) ? payload.rise : 0.7
    f.actor = actor
    f.position = position ? { x: position.x, y: position.y, z: position.z } : null

    if (f.el) {
      if (f.color !== color) {
        f.color = color
        f.el.style.color = color
      }
      f.el.textContent = String(text)
      f.el.style.opacity = '0'
      f.el.hidden = !visible
    } else {
      f.color = color
    }
    f.opacity = 0
    floats.push(f)
    bus.emit('float:spawn', { actor, position: f.position, value: text, color })
    return f
  }

  function update(dt, camera, width, height) {
    if (!floats.length || !camera) return
    const viewW = width ?? (typeof innerWidth !== 'undefined' ? innerWidth : 1280)
    const viewH = height ?? (typeof innerHeight !== 'undefined' ? innerHeight : 720)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]
      f.age += dt
      const src = f.actor?.position || f.position
      if (f.age > f.duration || !src) {
        releaseFloat(f)
        floats[i] = floats[floats.length - 1]
        floats.pop()
        continue
      }
      pt.set(src.x, src.y + f.offsetY + f.age * f.rise, src.z)
      pt.project(camera)
      const op = !visible || pt.z > 1 ? 0 : Math.min(1, (f.duration - f.age) * 3)
      if (op !== f.opacity) {
        f.opacity = op
        if (f.el) f.el.style.opacity = String(op)
      }
      if (op > 0 && f.el) {
        const px = (1 + pt.x) * halfW + f.x
        const py = (1 - pt.y) * halfH
        f.el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`
      }
    }
  }

  function clear() {
    while (floats.length) releaseFloat(floats.pop())
    bus.emit('float:clear')
  }

  function setVisible(flag) {
    visible = Boolean(flag)
    for (const f of floats) {
      if (f.el) f.el.hidden = !visible
    }
  }

  const bridge = {
    MAX_FLOATS,
    attach,
    spawnFloat,
    update,
    clear,
    setVisible,
    on: bus.on,
    off: bus.off,
    once: bus.once,
    activeCount: () => floats.length,
    poolCount: () => floatPool.length
  }
  return bridge
}

export const overlay = createOverlayBridge()
