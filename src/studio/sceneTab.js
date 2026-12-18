import * as THREE from 'three'
import { PARAM_BOUNDS, clampParam } from '../engine/contract.js'

const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

function normalizeDeg(rad) {
  let deg = (Number(rad) || 0) * RAD_TO_DEG
  deg = ((deg + 180) % 360 + 360) % 360 - 180
  return Math.round(deg * 10) / 10
}

function roundVal(v, digits = 2) {
  const f = Math.pow(10, digits)
  return Math.round((Number(v) || 0) * f) / f
}

export function createSceneTab({
  host,
  ui,
  gizmo,
  isTabActive,
  isPlacementActive,
  onAfterMutate,
  notify
}) {
  const root = document.createElement('div')
  root.className = 'olu-studio-pane'
  root.dataset.testid = 'studio-pane-scene'

  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()

  let searchQuery = ''
  let filterMode = 'all' // 'all' | 'placed' | 'world'
  let wasGizmoAction = false
  let downX = 0
  let downY = 0
  let downBtn = -1

  // --- Outliner Section ---
  const outlinerSec = ui.section('Scene Outliner')
  const countBadge = document.createElement('span')
  countBadge.className = 'olu-studio-badge teal'
  countBadge.textContent = '0'
  outlinerSec.querySelector('.olu-studio-section-head')?.append(countBadge)

  const searchInput = document.createElement('input')
  searchInput.type = 'search'
  searchInput.className = 'olu-studio-input'
  searchInput.dataset.testid = 'scene-search'
  searchInput.placeholder = 'Filter objects by name or kind...'
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim().toLowerCase()
    renderOutliner()
  })

  const filterRow = document.createElement('div')
  filterRow.className = 'olu-studio-chips'
  const filterBtns = new Map()
  for (const [id, label] of [
    ['all', 'All'],
    ['placed', 'Placed'],
    ['world', 'World']
  ]) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'olu-studio-chip'
    btn.dataset.testid = `scene-filter-${id}`
    btn.setAttribute('aria-pressed', String(id === filterMode))
    btn.textContent = label
    btn.addEventListener('click', () => {
      filterMode = id
      for (const [fid, fbtn] of filterBtns) {
        fbtn.setAttribute('aria-pressed', String(fid === filterMode))
      }
      renderOutliner()
    })
    filterBtns.set(id, btn)
    filterRow.append(btn)
  }

  const outlinerList = document.createElement('div')
  outlinerList.className = 'olu-studio-outliner'
  outlinerList.dataset.testid = 'scene-outliner'
  outlinerList.setAttribute('role', 'listbox')
  outlinerList.setAttribute('aria-label', 'Selectable Scene Objects')

  outlinerSec.append(searchInput, filterRow, outlinerList)

  // --- Gizmo Controls Section ---
  const gizmoSec = ui.section('Transform Gizmo')

  const modeSeg = document.createElement('div')
  modeSeg.className = 'olu-studio-seg'
  const modeBtns = new Map()
  for (const [modeId, label] of [
    ['translate', 'Move (W)'],
    ['rotate', 'Rotate (E)'],
    ['scale', 'Scale (R)']
  ]) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.dataset.gizmoMode = modeId
    btn.dataset.testid = `gizmo-mode-${modeId}`
    btn.setAttribute('aria-pressed', String(gizmo.getMode() === modeId))
    btn.textContent = label
    btn.addEventListener('click', () => setGizmoMode(modeId))
    modeBtns.set(modeId, btn)
    modeSeg.append(btn)
  }

  const snapRow = document.createElement('label')
  snapRow.className = 'olu-studio-switch-row'
  const snapLbl = document.createElement('span')
  snapLbl.style.fontWeight = '650'
  snapLbl.textContent = 'Ground Snap'
  const snapToggle = document.createElement('input')
  snapToggle.type = 'checkbox'
  snapToggle.className = 'olu-studio-switch'
  snapToggle.dataset.testid = 'gizmo-ground-snap'
  snapToggle.checked = gizmo.isGroundSnap()
  snapToggle.setAttribute('aria-label', 'Ground Snap')
  snapToggle.addEventListener('change', () => {
    gizmo.setGroundSnap(snapToggle.checked)
  })
  snapRow.append(snapLbl, snapToggle)

  gizmoSec.append(modeSeg, snapRow)

  // --- Inspector Steppers & Actions ---
  const inspSec = ui.section('Selected Transform')
  const selectedNameEl = document.createElement('span')
  selectedNameEl.className = 'olu-studio-muted'
  selectedNameEl.dataset.testid = 'scene-selected-label'
  selectedNameEl.textContent = 'None'
  inspSec.querySelector('.olu-studio-section-head')?.append(selectedNameEl)

  const steppersGrid = document.createElement('div')
  steppersGrid.className = 'olu-studio-steppers'

  function createStepper({ key, label, step, min, max, fullWidth = false, toUi, fromUi }) {
    const wrap = document.createElement('div')
    wrap.className = `olu-studio-stepper${fullWidth ? ' olu-studio-stepper-full' : ''}`

    const lbl = document.createElement('span')
    lbl.className = 'olu-studio-slider-label'
    lbl.textContent = label

    const box = document.createElement('div')
    box.className = 'olu-studio-stepper-box'

    const decBtn = document.createElement('button')
    decBtn.type = 'button'
    decBtn.dataset.testid = `step-dec-${key}`
    decBtn.textContent = '−'
    decBtn.setAttribute('aria-label', `Decrease ${label}`)

    const input = document.createElement('input')
    input.type = 'number'
    input.step = String(step)
    if (min !== undefined) input.min = String(min)
    if (max !== undefined) input.max = String(max)
    input.dataset.testid = `step-input-${key}`
    input.setAttribute('aria-label', label)

    const incBtn = document.createElement('button')
    incBtn.type = 'button'
    incBtn.dataset.testid = `step-inc-${key}`
    incBtn.textContent = '+'
    incBtn.setAttribute('aria-label', `Increase ${label}`)

    let editBeforeTrs = null

    function buildNextTrs(baseTrs, uiValue) {
      const next = { ...baseTrs }
      const raw = Number(uiValue)
      if (!Number.isFinite(raw)) return null
      fromUi(next, raw)
      return next
    }

    decBtn.addEventListener('click', () => {
      const id = host.getSelectedId?.()
      if (!id) return
      const cur = host.getObjectTransform?.(id)
      if (!cur) return
      const nextVal = toUi(cur) - step
      const nextTrs = buildNextTrs(cur, nextVal)
      if (!nextTrs) return
      host.applyTransform?.(id, nextTrs, { recordUndo: true, beforeTrs: cur })
      syncSteppers(nextTrs, true)
      onAfterMutate?.('transform')
    })

    incBtn.addEventListener('click', () => {
      const id = host.getSelectedId?.()
      if (!id) return
      const cur = host.getObjectTransform?.(id)
      if (!cur) return
      const nextVal = toUi(cur) + step
      const nextTrs = buildNextTrs(cur, nextVal)
      if (!nextTrs) return
      host.applyTransform?.(id, nextTrs, { recordUndo: true, beforeTrs: cur })
      syncSteppers(nextTrs, true)
      onAfterMutate?.('transform')
    })

    input.addEventListener('focus', () => {
      const id = host.getSelectedId?.()
      editBeforeTrs = id ? host.getObjectTransform?.(id) : null
    })

    input.addEventListener('input', () => {
      const id = host.getSelectedId?.()
      if (!id) return
      const cur = host.getObjectTransform?.(id)
      if (!cur) return
      const nextTrs = buildNextTrs(cur, input.value)
      if (!nextTrs) return
      host.applyTransform?.(id, nextTrs, { recordUndo: false })
    })

    input.addEventListener('change', () => {
      const id = host.getSelectedId?.()
      if (!id) return
      const cur = host.getObjectTransform?.(id)
      if (!cur) return
      const nextTrs = buildNextTrs(cur, input.value)
      if (!nextTrs) return
      if (editBeforeTrs) {
        host.applyTransform?.(id, nextTrs, { recordUndo: false })
        host.commitTransformSession?.(id, editBeforeTrs, nextTrs)
        editBeforeTrs = { ...nextTrs }
      } else {
        host.applyTransform?.(id, nextTrs, { recordUndo: true, beforeTrs: cur })
      }
      syncSteppers(nextTrs, true)
      onAfterMutate?.('transform')
    })

    box.append(decBtn, input, incBtn)
    wrap.append(lbl, box)
    steppersGrid.append(wrap)

    return {
      setValue(trs, force = false) {
        if (!trs) {
          input.value = ''
          return
        }
        if (!force && document.activeElement === input) return
        input.value = String(toUi(trs))
      },
      setDisabled(disabled) {
        decBtn.disabled = disabled
        incBtn.disabled = disabled
        input.disabled = disabled
      }
    }
  }

  const steppers = [
    createStepper({
      key: 'x',
      label: 'X',
      step: 0.25,
      toUi: (t) => roundVal(t.x, 2),
      fromUi: (t, v) => {
        t.x = v
      }
    }),
    createStepper({
      key: 'y',
      label: 'Y',
      step: 0.25,
      toUi: (t) => roundVal(t.y, 2),
      fromUi: (t, v) => {
        t.y = v
      }
    }),
    createStepper({
      key: 'z',
      label: 'Z',
      step: 0.25,
      toUi: (t) => roundVal(t.z, 2),
      fromUi: (t, v) => {
        t.z = v
      }
    }),
    createStepper({
      key: 'ry',
      label: 'Rot Y°',
      step: 15,
      toUi: (t) => normalizeDeg(t.ry),
      fromUi: (t, v) => {
        t.ry = v * DEG_TO_RAD
      }
    }),
    createStepper({
      key: 'scale',
      label: 'Scale',
      step: 0.1,
      min: PARAM_BOUNDS.scale[0],
      max: PARAM_BOUNDS.scale[1],
      fullWidth: true,
      toUi: (t) => roundVal(t.sx ?? 1, 2),
      fromUi: (t, v) => {
        const s = clampParam('scale', v, 1)
        t.sx = s
        t.sy = s
        t.sz = s
      }
    })
  ]

  const actionRow = document.createElement('div')
  actionRow.className = 'olu-studio-row wrap'

  const focusBtn = document.createElement('button')
  focusBtn.type = 'button'
  focusBtn.className = 'olu-studio-btn compact'
  focusBtn.dataset.testid = 'scene-focus-btn'
  focusBtn.textContent = 'Focus Camera'
  focusBtn.addEventListener('click', () => {
    const id = host.getSelectedId?.()
    if (id && host.focusObject?.(id)) {
      notify?.('Focused camera on selection', 'ok')
    }
  })

  const dupBtn = document.createElement('button')
  dupBtn.type = 'button'
  dupBtn.className = 'olu-studio-btn compact gold'
  dupBtn.dataset.testid = 'scene-duplicate-btn'
  dupBtn.textContent = 'Duplicate'
  dupBtn.addEventListener('click', () => {
    const dup = host.duplicateSelection?.()
    if (dup) {
      const nextId = dup.uid || dup.id
      if (nextId) host.selectObject?.(nextId)
      onAfterMutate?.('duplicate')
      notify?.(`Duplicated ${dup.label || 'item'}`, 'ok')
    } else {
      notify?.('Selected object cannot be duplicated', 'error')
    }
  })

  const delBtn = document.createElement('button')
  delBtn.type = 'button'
  delBtn.className = 'olu-studio-btn compact danger'
  delBtn.dataset.testid = 'scene-delete-btn'
  delBtn.textContent = 'Delete'
  delBtn.addEventListener('click', () => {
    const id = host.getSelectedId?.()
    if (!id) return
    if (host.removePlacement?.(id)) {
      onAfterMutate?.('remove')
      notify?.('Removed placed object', 'ok')
    }
  })

  actionRow.append(focusBtn, dupBtn, delBtn)
  inspSec.append(steppersGrid, actionRow)
  root.append(outlinerSec, gizmoSec, inspSec)

  function setGizmoMode(nextMode) {
    gizmo.setMode(nextMode)
    for (const [mId, btn] of modeBtns) {
      btn.setAttribute('aria-pressed', String(mId === gizmo.getMode()))
    }
  }

  function syncSteppers(trs, force = false) {
    for (const s of steppers) s.setValue(trs, force)
  }

  function renderOutliner() {
    const objects = host.getSelectableObjects?.() || []
    const selectedId = host.getSelectedId?.() || null

    const filtered = objects.filter((item) => {
      if (filterMode === 'placed' && !item.placed) return false
      if (filterMode === 'world' && item.placed) return false
      if (searchQuery) {
        const hay = `${item.label || ''} ${item.kind || ''} ${item.category || ''} ${item.id || ''}`.toLowerCase()
        if (!hay.includes(searchQuery)) return false
      }
      return true
    })

    countBadge.textContent = `${filtered.length}`
    outlinerList.textContent = ''

    if (filtered.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'olu-studio-muted'
      empty.style.padding = '8px 6px'
      empty.textContent = objects.length === 0 ? 'No selectable objects on this island.' : 'No matching objects.'
      outlinerList.append(empty)
      return
    }

    for (const item of filtered) {
      const row = document.createElement('button')
      row.type = 'button'
      row.className = 'olu-studio-outliner-item'
      row.dataset.objectId = item.id
      row.dataset.testid = `outliner-item-${item.id}`
      row.setAttribute('role', 'option')
      row.setAttribute('aria-selected', String(item.id === selectedId))

      const meta = document.createElement('div')
      meta.className = 'olu-studio-item-meta'
      const nameEl = document.createElement('span')
      nameEl.className = 'olu-studio-item-name'
      nameEl.textContent = item.label || item.id
      const subEl = document.createElement('span')
      subEl.className = 'olu-studio-item-sub'
      subEl.textContent = [item.kind, item.category].filter(Boolean).join(' · ') || 'object'
      meta.append(nameEl, subEl)

      row.append(meta)
      if (item.placed) {
        const badge = document.createElement('span')
        badge.className = 'olu-studio-badge gold'
        badge.textContent = 'Placed'
        row.append(badge)
      }

      row.addEventListener('click', () => {
        host.selectObject?.(item.id)
      })

      outlinerList.append(row)
    }
  }

  function refresh() {
    renderOutliner()

    const objects = host.getSelectableObjects?.() || []
    const selectedId = host.getSelectedId?.() || null
    const selectedItem = selectedId ? objects.find((o) => o.id === selectedId) : null
    const trs = selectedId ? host.getObjectTransform?.(selectedId) || selectedItem?.trs || null : null

    selectedNameEl.textContent = selectedItem ? selectedItem.label || selectedItem.id : 'None'

    const hasSelection = Boolean(selectedId && trs)
    for (const s of steppers) s.setDisabled(!hasSelection)
    syncSteppers(trs)

    focusBtn.disabled = !selectedId
    dupBtn.disabled = !selectedId
    delBtn.disabled = !(selectedItem && selectedItem.placed)

    if (isTabActive?.()) {
      if (selectedId) gizmo.attach(selectedId)
      else gizmo.detach()
    }
  }

  // --- 3D Viewport Click-to-Select ---
  const domElement = host.getRenderer?.()?.domElement || null

  function onCanvasPointerDown(e) {
    if (!isTabActive?.() || isPlacementActive?.()) return
    downBtn = e.button
    downX = e.clientX
    downY = e.clientY
    wasGizmoAction = gizmo.isDragging() || gizmo.isAxisHovered()
  }

  function onCanvasPointerUp(e) {
    if (!isTabActive?.() || isPlacementActive?.()) return
    if (downBtn !== 0 || e.button !== 0) return
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY)
    const gizmoBusy = wasGizmoAction || gizmo.isDragging()
    wasGizmoAction = false
    if (gizmoBusy || dist >= 6) return

    const camera = host.getCamera?.()
    if (!domElement || !camera) return
    const rect = domElement.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)

    const objects = host.getSelectableObjects?.() || []
    const rootToId = new Map()
    const roots = []
    for (const item of objects) {
      const obj = host.getObject3D?.(item.id)
      if (obj && obj.visible) {
        rootToId.set(obj, item.id)
        roots.push(obj)
      }
    }
    if (roots.length === 0) return

    const hits = raycaster.intersectObjects(roots, true)
    let matchedId = null
    for (const hit of hits) {
      let cur = hit.object
      while (cur) {
        if (rootToId.has(cur)) {
          matchedId = rootToId.get(cur)
          break
        }
        cur = cur.parent
      }
      if (matchedId) break
    }

    host.selectObject?.(matchedId)
  }

  if (domElement) {
    domElement.addEventListener('pointerdown', onCanvasPointerDown)
    domElement.addEventListener('pointerup', onCanvasPointerUp)
  }

  refresh()

  return {
    element: root,
    refresh,
    syncSteppers,
    setGizmoMode,
    dispose() {
      if (domElement) {
        domElement.removeEventListener('pointerdown', onCanvasPointerDown)
        domElement.removeEventListener('pointerup', onCanvasPointerUp)
      }
      root.remove()
    }
  }
}
