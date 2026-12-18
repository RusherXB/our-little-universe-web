import * as THREE from 'three'
import { PREFAB_CATEGORIES, clampParam } from '../engine/contract.js'

const MAX_PLACEMENT_SLOPE = 0.78
const SCALE_MIN = 0.5
const SCALE_MAX = 2.2
const EMERALD_HEX = 0x5de09e
const EMERALD_EMISSIVE = 0x1e7d50
const CORAL_HEX = 0xff8b80
const CORAL_EMISSIVE = 0x8d2b24

const CATEGORY_LABELS = {
  all: 'All',
  trees: 'Trees',
  flora: 'Flora',
  lights: 'Lights',
  props: 'Props',
  rocks: 'Rocks',
  structures: 'Structures'
}

const _raycaster = new THREE.Raycaster()
const _ndc = new THREE.Vector2()
const _pt = new THREE.Vector3()
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const _planeHit = new THREE.Vector3()

function createFallbackGhost(radius = 0.65) {
  const group = new THREE.Group()
  const r = Math.max(0.35, Math.min(2.2, Number(radius) || 0.65))

  const baseGeo = new THREE.CylinderGeometry(r * 0.75, r * 0.9, 0.22, 16)
  const spireGeo = new THREE.OctahedronGeometry(r * 0.55, 0)
  const mat = new THREE.MeshBasicMaterial({
    color: EMERALD_HEX,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  })

  const base = new THREE.Mesh(baseGeo, mat)
  base.position.y = 0.11
  base.userData.__studioOwnedGeo = true

  const spire = new THREE.Mesh(spireGeo, mat)
  spire.position.y = 0.55 + r * 0.4
  spire.userData.__studioOwnedGeo = true

  group.add(base, spire)
  return group
}

function prepareGhostObject(obj) {
  const materials = []
  obj.traverse((child) => {
    child.castShadow = false
    child.receiveShadow = false
    child.raycast = () => {}

    if (child.material) {
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => {
          const cloned = m.clone()
          cloned.transparent = true
          cloned.opacity = Math.min(0.62, cloned.opacity ?? 0.62)
          cloned.depthWrite = false
          materials.push(cloned)
          return cloned
        })
      } else {
        const cloned = child.material.clone()
        cloned.transparent = true
        cloned.opacity = Math.min(0.62, cloned.opacity ?? 0.62)
        cloned.depthWrite = false
        child.material = cloned
        materials.push(cloned)
      }
    }
  })
  obj.userData.__studioGhostMats = materials
  return obj
}

function tintGhostObject(obj, valid) {
  if (!obj) return
  const colorHex = valid ? EMERALD_HEX : CORAL_HEX
  const emissiveHex = valid ? EMERALD_EMISSIVE : CORAL_EMISSIVE
  const mats = obj.userData.__studioGhostMats || []
  for (const mat of mats) {
    if (mat.color) mat.color.setHex(colorHex)
    if (mat.emissive) {
      mat.emissive.setHex(emissiveHex)
      mat.emissiveIntensity = 0.55
    }
  }
}

function disposeGhostObject(obj) {
  if (!obj) return
  obj.removeFromParent()
  const mats = obj.userData.__studioGhostMats || []
  for (const mat of mats) mat.dispose?.()
  obj.traverse((child) => {
    if (child.userData?.__studioOwnedGeo) child.geometry?.dispose?.()
  })
}

export function createPrefabsTab({
  host,
  ui,
  studioRoot,
  isTabActive,
  onPlacementChange,
  onAfterMutate,
  notify
}) {
  const root = document.createElement('div')
  root.className = 'olu-studio-pane'
  root.dataset.testid = 'studio-pane-build'

  let searchQuery = ''
  let activeCategory = 'all'
  let activePrefab = null
  let ghost = null
  let ghostRequestToken = 0
  let ghostPos = { x: 0, y: 0, z: 0 }
  let ghostValid = false
  let hasCursorPos = false
  let placementYaw = 0
  let placementScale = 1
  let downX = 0
  let downY = 0
  let downBtn = -1

  // --- Search & Category Filter ---
  const filterSec = ui.section('Prefab Catalog')
  const searchInput = document.createElement('input')
  searchInput.type = 'search'
  searchInput.className = 'olu-studio-input'
  searchInput.dataset.testid = 'build-search'
  searchInput.placeholder = 'Search trees, lights, props...'
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim().toLowerCase()
    renderGrid()
  })

  const catWrap = document.createElement('div')
  catWrap.className = 'olu-studio-chips'
  const catBtns = new Map()
  for (const cat of PREFAB_CATEGORIES) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'olu-studio-chip'
    btn.dataset.category = cat
    btn.dataset.testid = `build-cat-${cat}`
    btn.setAttribute('aria-pressed', String(cat === activeCategory))
    btn.textContent = CATEGORY_LABELS[cat] || cat
    btn.addEventListener('click', () => {
      activeCategory = cat
      for (const [cid, cbtn] of catBtns) {
        cbtn.setAttribute('aria-pressed', String(cid === activeCategory))
      }
      renderGrid()
    })
    catBtns.set(cat, btn)
    catWrap.append(btn)
  }

  filterSec.append(searchInput, catWrap)

  // --- Prefab Grid ---
  const gridSec = ui.section('Click to Place in World')
  const gridEl = document.createElement('div')
  gridEl.className = 'olu-studio-prefabs'
  gridEl.dataset.testid = 'build-prefab-grid'
  gridSec.append(gridEl)

  root.append(filterSec, gridSec)

  // --- Floating Placement Hint Pill ---
  const hintPill = document.createElement('aside')
  hintPill.id = 'olu-studio-hint'
  hintPill.className = 'olu-studio-hint'
  hintPill.dataset.testid = 'build-placement-hint'
  hintPill.hidden = true
  ui.stopIsolation?.(hintPill)

  const hintTitle = document.createElement('strong')
  hintTitle.style.color = '#ffe5a0'
  const hintStatus = document.createElement('span')
  hintStatus.className = 'olu-studio-badge'
  const hintMeta = document.createElement('span')
  hintMeta.className = 'olu-studio-muted'
  const hintKeys = document.createElement('span')
  hintKeys.innerHTML =
    '<kbd>Click</kbd> Place · <kbd>Q</kbd>/<kbd>R</kbd> Rotate · <kbd>Wheel</kbd> Scale · <kbd>Right-Click</kbd>/<kbd>Esc</kbd> Cancel'
  const cancelBtn = document.createElement('button')
  cancelBtn.type = 'button'
  cancelBtn.className = 'olu-studio-btn compact danger'
  cancelBtn.textContent = 'Cancel'
  cancelBtn.addEventListener('click', () => cancelPlacement())

  hintPill.append(hintTitle, hintStatus, hintMeta, hintKeys, cancelBtn)
  studioRoot?.append(hintPill)

  function updateHintPill() {
    if (!activePrefab) {
      hintPill.hidden = true
      return
    }
    hintPill.hidden = false
    hintPill.classList.toggle('invalid', !ghostValid)
    hintTitle.textContent = activePrefab.label || activePrefab.id
    hintStatus.textContent = ghostValid ? 'Valid' : 'Blocked (Water / Cliff)'
    hintStatus.style.background = ghostValid
      ? 'rgba(93, 224, 158, 0.24)'
      : 'rgba(255, 139, 128, 0.25)'
    hintStatus.style.color = ghostValid ? '#aef7d1' : '#ffc8c2'
    const deg = Math.round(((placementYaw * 180) / Math.PI + 360) % 360)
    hintMeta.textContent = `${deg}° · ${placementScale.toFixed(2)}×`
  }

  function evaluateSpot(x, z) {
    const y = host.heightAt?.(x, z)
    const water = Boolean(host.isWaterAt?.(x, z))
    const slope = Number(host.slopeAt?.(x, z))
    const valid =
      Number.isFinite(y) && !water && (!Number.isFinite(slope) || slope <= MAX_PLACEMENT_SLOPE)
    return { y: Number.isFinite(y) ? y : 0, valid }
  }

  function applyGhostTransform() {
    if (!ghost) return
    ghost.position.set(ghostPos.x, ghostPos.y, ghostPos.z)
    ghost.rotation.set(0, placementYaw, 0)
    ghost.scale.set(placementScale, placementScale, placementScale)
    tintGhostObject(ghost, ghostValid)
  }

  function raycastTerrainFromNdc(ndcX, ndcY) {
    const camera = host.getCamera?.()
    if (!camera) return null
    _ndc.set(ndcX, ndcY)
    _raycaster.setFromCamera(_ndc, camera)
    const ray = _raycaster.ray

    let prevT = 0.8
    let hitT = null
    for (let t = 0.8; t <= 180; ) {
      ray.at(t, _pt)
      const h = host.heightAt?.(_pt.x, _pt.z)
      if (Number.isFinite(h) && _pt.y <= h) {
        hitT = t
        break
      }
      prevT = t
      t += Math.max(0.9, t * 0.045)
    }

    if (hitT !== null) {
      let lo = prevT
      let hi = hitT
      if (hitT <= 0.85) lo = 0.1
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) * 0.5
        ray.at(mid, _pt)
        const h = host.heightAt?.(_pt.x, _pt.z)
        if (Number.isFinite(h) && _pt.y > h) lo = mid
        else hi = mid
      }
      ray.at((lo + hi) * 0.5, _pt)
      return { x: _pt.x, z: _pt.z }
    }

    if (ray.direction.y < -0.005 && ray.intersectPlane(_groundPlane, _planeHit)) {
      return { x: _planeHit.x, z: _planeHit.z }
    }
    return null
  }

  function updateGhostAtPointer(clientX, clientY) {
    const domElement = host.getRenderer?.()?.domElement
    if (!domElement) return
    const rect = domElement.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1
    const hit = raycastTerrainFromNdc(ndcX, ndcY)
    if (!hit) return
    hasCursorPos = true
    const spot = evaluateSpot(hit.x, hit.z)
    ghostPos = { x: hit.x, y: spot.y, z: hit.z }
    ghostValid = spot.valid
    if (ghost) {
      ghost.visible = true
      applyGhostTransform()
    }
    updateHintPill()
  }

  async function startPlacement(prefab) {
    const token = ++ghostRequestToken
    if (ghost) {
      disposeGhostObject(ghost)
      ghost = null
    }

    activePrefab = prefab
    placementYaw = 0
    placementScale = clampParam(
      'scale',
      Math.max(SCALE_MIN, Math.min(SCALE_MAX, Number(prefab.defaultScale) || 1)),
      1
    )
    hasCursorPos = false
    renderGrid()
    onPlacementChange?.(true)

    // Seed initial spot directly in front of camera view center until mouse moves
    const centerHit = raycastTerrainFromNdc(0, -0.05)
    if (centerHit) {
      const spot = evaluateSpot(centerHit.x, centerHit.z)
      ghostPos = { x: centerHit.x, y: spot.y, z: centerHit.z }
      ghostValid = spot.valid
      hasCursorPos = true
    } else {
      ghostValid = false
    }
    updateHintPill()

    let candidate = null
    try {
      candidate = await host.createGhostObject?.(prefab.id)
    } catch {
      candidate = null
    }
    if (token !== ghostRequestToken || !activePrefab || activePrefab.id !== prefab.id) {
      if (candidate) disposeGhostObject(candidate)
      return
    }

    const scene = host.getScene?.()
    if (!scene) return
    ghost = prepareGhostObject(candidate || createFallbackGhost(prefab.radius))
    ghost.visible = hasCursorPos
    scene.add(ghost)
    applyGhostTransform()
    updateHintPill()
  }

  function cancelPlacement() {
    const wasActive = Boolean(activePrefab || ghost)
    ghostRequestToken++
    activePrefab = null
    hasCursorPos = false
    if (ghost) {
      disposeGhostObject(ghost)
      ghost = null
    }
    updateHintPill()
    renderGrid()
    if (wasActive) onPlacementChange?.(false)
  }

  function prefabIconName(prefab) {
    const cat = String(prefab.category || '').toLowerCase()
    if (cat === 'trees') return 'tree'
    if (cat === 'flora') return 'leaf'
    if (cat === 'lights') return 'lantern'
    if (cat === 'rocks') return 'gem'
    if (cat === 'structures') return 'home'
    return 'cube'
  }

  function renderGrid() {
    const catalog = host.getPrefabCatalog?.() || []
    const filtered = catalog.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false
      if (searchQuery) {
        const hay = `${item.label || ''} ${item.id || ''} ${item.category || ''}`.toLowerCase()
        if (!hay.includes(searchQuery)) return false
      }
      return true
    })

    gridEl.textContent = ''
    if (filtered.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'olu-studio-muted'
      empty.style.gridColumn = '1 / -1'
      empty.textContent = 'No matching prefabs found.'
      gridEl.append(empty)
      return
    }

    for (const prefab of filtered) {
      const card = document.createElement('button')
      card.type = 'button'
      card.className = 'olu-studio-prefab-card'
      card.dataset.prefabId = prefab.id
      card.dataset.testid = `prefab-card-${prefab.id}`
      const isSelected = activePrefab?.id === prefab.id
      card.setAttribute('aria-pressed', String(isSelected))

      const iconBox = document.createElement('div')
      iconBox.className = 'olu-studio-prefab-icon'
      iconBox.innerHTML = ui.icon(prefabIconName(prefab))

      const name = document.createElement('span')
      name.className = 'olu-studio-prefab-name'
      name.textContent = prefab.label || prefab.id

      const cat = document.createElement('span')
      cat.className = 'olu-studio-prefab-cat'
      cat.textContent = prefab.category || 'props'

      card.append(iconBox, name, cat)
      card.addEventListener('click', () => {
        if (activePrefab?.id === prefab.id) cancelPlacement()
        else startPlacement(prefab)
      })
      gridEl.append(card)
    }
  }

  // --- Viewport Listeners for Placement Mode ---
  const domElement = host.getRenderer?.()?.domElement || null

  function onCanvasPointerMove(e) {
    if (!activePrefab || !isTabActive?.()) return
    updateGhostAtPointer(e.clientX, e.clientY)
  }

  function onCanvasPointerDown(e) {
    if (!activePrefab || !isTabActive?.()) return
    downBtn = e.button
    downX = e.clientX
    downY = e.clientY
    if (e.button === 2) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  function onCanvasPointerUp(e) {
    if (!activePrefab || !isTabActive?.()) return
    if (e.button === 2 || downBtn === 2) {
      e.preventDefault()
      e.stopPropagation()
      cancelPlacement()
      return
    }
    if (e.button !== 0 || downBtn !== 0) return
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY)
    if (dist >= 6) return

    updateGhostAtPointer(e.clientX, e.clientY)
    if (!hasCursorPos || !ghostValid) {
      notify?.('Cannot place on water or steep cliff', 'error')
      return
    }

    const placed = host.placePrefab?.(activePrefab.id, {
      x: ghostPos.x,
      y: ghostPos.y,
      z: ghostPos.z,
      rx: 0,
      ry: placementYaw,
      rz: 0,
      sx: placementScale,
      sy: placementScale,
      sz: placementScale
    })
    if (placed) {
      onAfterMutate?.('place')
      notify?.(`Placed ${activePrefab.label || activePrefab.id}`, 'ok')
    } else {
      notify?.('Placement failed at this spot', 'error')
    }
  }

  function onCanvasContextMenu(e) {
    if (!activePrefab || !isTabActive?.()) return
    e.preventDefault()
    e.stopPropagation()
    cancelPlacement()
  }

  function onCanvasWheel(e) {
    if (!activePrefab || !isTabActive?.()) return
    e.preventDefault()
    e.stopPropagation()
    const factor = e.deltaY < 0 ? 1.07 : 0.93
    placementScale = Math.max(SCALE_MIN, Math.min(SCALE_MAX, placementScale * factor))
    applyGhostTransform()
    updateHintPill()
  }

  if (domElement) {
    domElement.addEventListener('pointermove', onCanvasPointerMove)
    domElement.addEventListener('pointerdown', onCanvasPointerDown, true)
    domElement.addEventListener('pointerup', onCanvasPointerUp, true)
    domElement.addEventListener('contextmenu', onCanvasContextMenu, true)
    domElement.addEventListener('wheel', onCanvasWheel, { capture: true, passive: false })
  }

  function handleKeyDown(e) {
    if (!activePrefab || !isTabActive?.()) return false
    if (e.code === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      cancelPlacement()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (e.code === 'KeyQ') {
      e.preventDefault()
      e.stopPropagation()
      placementYaw -= 0.18
      applyGhostTransform()
      updateHintPill()
      return true
    }
    if (e.code === 'KeyR') {
      e.preventDefault()
      e.stopPropagation()
      placementYaw += 0.18
      applyGhostTransform()
      updateHintPill()
      return true
    }
    return false
  }

  renderGrid()

  return {
    element: root,
    refresh: renderGrid,
    isPlacing: () => Boolean(activePrefab),
    cancelPlacement,
    handleKeyDown,
    dispose() {
      cancelPlacement()
      if (domElement) {
        domElement.removeEventListener('pointermove', onCanvasPointerMove)
        domElement.removeEventListener('pointerdown', onCanvasPointerDown, true)
        domElement.removeEventListener('pointerup', onCanvasPointerUp, true)
        domElement.removeEventListener('contextmenu', onCanvasContextMenu, true)
        domElement.removeEventListener('wheel', onCanvasWheel, { capture: true })
      }
      hintPill.remove()
      root.remove()
    }
  }
}
