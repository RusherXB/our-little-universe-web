import * as THREE from 'three'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'

const _worldPos = new THREE.Vector3()
const _worldQuat = new THREE.Quaternion()
const _worldScale = new THREE.Vector3()
const _worldEuler = new THREE.Euler()
const _parentPos = new THREE.Vector3()

function cloneTrs(t) {
  if (!t) return null
  return {
    x: Number(t.x) || 0,
    y: Number(t.y) || 0,
    z: Number(t.z) || 0,
    rx: Number(t.rx) || 0,
    ry: Number(t.ry) || 0,
    rz: Number(t.rz) || 0,
    sx: Number(t.sx) || 1,
    sy: Number(t.sy) || 1,
    sz: Number(t.sz) || 1
  }
}

function readLocalTrs(obj) {
  return {
    x: obj.position.x,
    y: obj.position.y,
    z: obj.position.z,
    rx: obj.rotation.x,
    ry: obj.rotation.y,
    rz: obj.rotation.z,
    sx: obj.scale.x,
    sy: obj.scale.y,
    sz: obj.scale.z
  }
}

function readWorldTrs(obj) {
  obj.updateMatrixWorld()
  obj.matrixWorld.decompose(_worldPos, _worldQuat, _worldScale)
  _worldEuler.setFromQuaternion(_worldQuat, obj.rotation.order || 'XYZ')
  return {
    x: _worldPos.x,
    y: _worldPos.y,
    z: _worldPos.z,
    rx: _worldEuler.x,
    ry: _worldEuler.y,
    rz: _worldEuler.z,
    sx: _worldScale.x,
    sy: _worldScale.y,
    sz: _worldScale.z
  }
}

function trsDiffers(a, b, eps = 1e-4) {
  if (!a || !b) return true
  return (
    Math.abs(a.x - b.x) > eps ||
    Math.abs(a.y - b.y) > eps ||
    Math.abs(a.z - b.z) > eps ||
    Math.abs(a.rx - b.rx) > eps ||
    Math.abs(a.ry - b.ry) > eps ||
    Math.abs(a.rz - b.rz) > eps ||
    Math.abs(a.sx - b.sx) > eps ||
    Math.abs(a.sy - b.sy) > eps ||
    Math.abs(a.sz - b.sz) > eps
  )
}

/**
 * Wraps Three.js 0.180.0 TransformControls using controls.getHelper(),
 * Ground Snap on translate, and single-command commitTransformSession per drag.
 */
export function createStudioGizmo(host, { onObjectChange, onDragStateChange } = {}) {
  const scene = host.getScene?.()
  const camera = host.getCamera?.()
  const renderer = host.getRenderer?.()
  const domElement = renderer?.domElement || null

  if (!scene || !camera || !domElement) {
    return {
      attach() {},
      detach() {},
      hide() {},
      setMode() {},
      getMode: () => 'translate',
      setGroundSnap() {},
      isGroundSnap: () => true,
      isDragging: () => false,
      isAxisHovered: () => false,
      getAttachedId: () => null,
      refresh() {},
      dispose() {}
    }
  }

  const prevTouchAction = domElement.style.touchAction
  const controls = new TransformControls(camera, domElement)
  controls.setSize(0.92)
  controls.enabled = false

  const helper = controls.getHelper()
  let helperMounted = false
  let attachedId = null
  let mode = 'translate'
  let groundSnap = true
  let dragging = false
  let beforeTrs = null
  let dragUsesWorld = false
  let disposed = false

  function ensureHelperInScene() {
    if (disposed) return
    if (!helperMounted || helper.parent !== scene) {
      scene.add(helper)
      helperMounted = true
    }
  }

  function removeHelperFromScene() {
    if (helperMounted || helper.parent) {
      helper.removeFromParent()
      helperMounted = false
    }
  }

  function detectHostUsesWorld(obj, hostTrs) {
    if (!hostTrs || !obj.parent) return false
    const local = readLocalTrs(obj)
    const localDist = Math.hypot(hostTrs.x - local.x, hostTrs.y - local.y, hostTrs.z - local.z)
    if (localDist < 1e-3) return false
    const world = readWorldTrs(obj)
    const worldDist = Math.hypot(hostTrs.x - world.x, hostTrs.y - world.y, hostTrs.z - world.z)
    return worldDist < 1e-3
  }

  function readEffectiveTrs(obj) {
    return dragUsesWorld ? readWorldTrs(obj) : readLocalTrs(obj)
  }

  function handleDraggingChanged(event) {
    if (disposed) return
    const active = Boolean(event.value)
    dragging = active
    host.setGizmoDragging?.(active)

    if (active) {
      const obj = controls.object
      if (attachedId && obj) {
        const hostTrs = host.getObjectTransform?.(attachedId)
        dragUsesWorld = detectHostUsesWorld(obj, hostTrs)
        beforeTrs = cloneTrs(hostTrs || readEffectiveTrs(obj))
      } else {
        beforeTrs = null
      }
      onDragStateChange?.(true)
    } else {
      const obj = controls.object
      if (attachedId && obj && beforeTrs) {
        const afterTrs = readEffectiveTrs(obj)
        if (trsDiffers(beforeTrs, afterTrs)) {
          host.applyTransform?.(attachedId, afterTrs, { recordUndo: false })
          host.commitTransformSession?.(attachedId, beforeTrs, afterTrs)
        }
      }
      beforeTrs = null
      onDragStateChange?.(false)
    }
  }

  function handleObjectChange() {
    if (disposed || !dragging || !attachedId || !controls.object) return
    const obj = controls.object

    if (groundSnap && controls.mode === 'translate' && controls.axis !== 'Y') {
      obj.updateMatrixWorld()
      _worldPos.setFromMatrixPosition(obj.matrixWorld)
      const groundY = host.heightAt?.(_worldPos.x, _worldPos.z)
      if (Number.isFinite(groundY)) {
        const parentY = obj.parent ? _parentPos.setFromMatrixPosition(obj.parent.matrixWorld).y : 0
        obj.position.y = groundY - parentY
        obj.updateMatrixWorld()
      }
    }

    const currentTrs = readEffectiveTrs(obj)
    host.applyTransform?.(attachedId, currentTrs, { recordUndo: false })
    onObjectChange?.(attachedId, currentTrs)
  }

  controls.addEventListener('dragging-changed', handleDraggingChanged)
  controls.addEventListener('objectChange', handleObjectChange)

  function attach(id) {
    if (disposed) return
    if (!id) {
      detach()
      return
    }
    const obj = host.getObject3D?.(id)
    if (!obj || !obj.parent) {
      detach()
      return
    }
    attachedId = id
    ensureHelperInScene()
    controls.setMode(mode)
    if (controls.object !== obj) controls.attach(obj)
    controls.enabled = true
  }

  function detach() {
    if (dragging) {
      dragging = false
      host.setGizmoDragging?.(false)
      onDragStateChange?.(false)
    }
    beforeTrs = null
    attachedId = null
    controls.enabled = false
    if (controls.object) controls.detach()
  }

  function hide() {
    detach()
    removeHelperFromScene()
  }

  function setMode(nextMode) {
    if (!['translate', 'rotate', 'scale'].includes(nextMode)) return
    mode = nextMode
    controls.setMode(nextMode)
  }

  function setGroundSnap(enabled) {
    groundSnap = Boolean(enabled)
  }

  function refresh() {
    if (disposed || dragging) return
    if (!attachedId) return
    const obj = host.getObject3D?.(attachedId)
    if (!obj || !obj.parent) {
      detach()
      return
    }
    if (controls.object !== obj) {
      ensureHelperInScene()
      controls.attach(obj)
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    detach()
    controls.removeEventListener('dragging-changed', handleDraggingChanged)
    controls.removeEventListener('objectChange', handleObjectChange)
    removeHelperFromScene()
    controls.dispose()
    domElement.style.touchAction = prevTouchAction
  }

  return {
    attach,
    detach,
    hide,
    setMode,
    getMode: () => mode,
    setGroundSnap,
    isGroundSnap: () => groundSnap,
    isDragging: () => dragging,
    isAxisHovered: () => controls.axis !== null,
    getAttachedId: () => attachedId,
    refresh,
    dispose
  }
}
