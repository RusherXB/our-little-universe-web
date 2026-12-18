import './studio.css'
import { createAtmosphereTab } from './atmosphereTab.js'
import { createSceneTab } from './sceneTab.js'
import { createPrefabsTab } from './prefabsTab.js'
import { createPhotoTab } from './photoTab.js'
import { createPerfPill } from './perfPill.js'
import { createStudioGizmo } from './gizmo.js'

const VALID_TABS = ['mood', 'scene', 'build', 'photo']

const ICONS = {
  crest:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.1 4.9L19 10l-4.9 2.1L12 17l-2.1-4.9L5 10l4.9-2.1L12 3z"/><circle cx="18.5" cy="18.5" r="2.2"/></svg>',
  mood:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  scene:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
  build:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l5 6h-3l4 6H6l4-6H7l5-6z"/><path d="M12 15v6"/></svg>',
  camera:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
  undo:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  redo:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  save:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>',
  export:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  import:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  tree:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l5 7h-3l4 6H6l4-6H7l5-7z"/><path d="M12 16v5"/></svg>',
  leaf:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5c-6 0-11 3-13 9 5 2 10 0 13-9z"/><path d="M4 20c3-4 6-7 10-9"/></svg>',
  lantern:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6M8 8h8l1 8H7l1-8zM10 20h4"/></svg>',
  gem:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12l4 5-10 12L2 9l4-5z"/><path d="M2 9h20"/></svg>',
  home:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>',
  cube:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/></svg>'
}

function isEditableTarget(target) {
  if (!target || typeof target.tagName !== 'string') return false
  if (target.isContentEditable) return true
  const tag = target.tagName.toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const type = String(target.type || 'text').toLowerCase()
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(type)
  }
  return false
}

function stopIsolation(surface) {
  if (!surface) return
  const stopOnly = (e) => {
    e.stopPropagation()
  }
  const stopKey = (e) => {
    if (e.code === 'F9') return
    e.stopPropagation()
  }

  for (const ev of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'mousedown',
    'mouseup',
    'mousemove',
    'click',
    'dblclick',
    'contextmenu',
    'wheel',
    'touchstart',
    'touchmove',
    'touchend'
  ]) {
    surface.addEventListener(ev, stopOnly)
  }
  surface.addEventListener('keydown', stopKey)
  surface.addEventListener('keyup', stopKey)
  surface.addEventListener('keypress', stopKey)
}

function createSharedUiHelpers() {
  return {
    icon(name) {
      return ICONS[name] || ICONS.cube
    },
    stopIsolation,
    section(title, badgeText) {
      const sec = document.createElement('section')
      sec.className = 'olu-studio-section'
      const head = document.createElement('div')
      head.className = 'olu-studio-section-head'
      const kicker = document.createElement('span')
      kicker.className = 'olu-studio-kicker'
      kicker.textContent = title
      head.append(kicker)
      if (badgeText) {
        const badge = document.createElement('span')
        badge.className = 'olu-studio-muted'
        badge.textContent = badgeText
        head.append(badge)
      }
      sec.append(head)
      return sec
    },
    slider({ label, testId, min, max, step, format, onInput }) {
      const row = document.createElement('label')
      row.className = 'olu-studio-slider-row'

      const top = document.createElement('div')
      top.className = 'olu-studio-slider-top'
      const lbl = document.createElement('span')
      lbl.className = 'olu-studio-slider-label'
      lbl.textContent = label
      const out = document.createElement('output')
      out.className = 'olu-studio-output'
      out.dataset.testid = testId ? `${testId}-value` : ''
      top.append(lbl, out)

      const range = document.createElement('input')
      range.type = 'range'
      range.className = 'olu-studio-range'
      range.min = String(min)
      range.max = String(max)
      range.step = String(step)
      if (testId) range.dataset.testid = testId

      function updateVisual(val, displayOverride) {
        const num = Number(val)
        const span = max - min || 1
        const pct = Math.max(0, Math.min(100, ((num - min) / span) * 100))
        range.style.setProperty('--progress', `${pct.toFixed(2)}%`)
        out.textContent =
          displayOverride !== undefined ? displayOverride : format ? format(num) : String(num)
      }

      range.addEventListener('input', () => {
        const num = Number(range.value)
        updateVisual(num)
        onInput?.(num)
      })

      row.append(top, range)
      return {
        el: row,
        input: range,
        set(val, displayOverride) {
          const clamped = Math.max(min, Math.min(max, Number(val) || 0))
          if (document.activeElement !== range) {
            range.value = String(clamped)
          }
          updateVisual(document.activeElement === range ? Number(range.value) : clamped, displayOverride)
        }
      }
    }
  }
}

export function mountStudio(host, options = {}) {
  if (!host) throw new Error('mountStudio(host) requires a valid StudioHost instance')

  const existing = document.getElementById('olu-studio-root')
  if (existing) existing.remove()

  const ui = createSharedUiHelpers()
  let activeTab = VALID_TABS.includes(options.initialTab) ? options.initialTab : 'mood'
  let open = false
  let dirty = false
  let unmounted = false
  let noticeTimer = null

  // --- Root Wrapper ---
  const studioRoot = document.createElement('div')
  studioRoot.id = 'olu-studio-root'
  studioRoot.dataset.testid = 'olu-studio-root'

  // --- Right-Side Dock ---
  const dock = document.createElement('aside')
  dock.id = 'olu-studio-dock'
  dock.className = 'olu-studio-dock'
  dock.dataset.testid = 'olu-studio-dock'
  dock.setAttribute('aria-label', 'OLU Studio')
  dock.hidden = true
  stopIsolation(dock)

  // --- Header ---
  const header = document.createElement('header')
  header.className = 'olu-studio-header'

  const crest = document.createElement('div')
  crest.className = 'olu-studio-crest'
  const badge = document.createElement('div')
  badge.className = 'olu-studio-crest-badge'
  badge.innerHTML = ui.icon('crest')
  const titleWrap = document.createElement('div')
  titleWrap.className = 'olu-studio-title-wrap'
  const title = document.createElement('h2')
  title.className = 'olu-studio-title'
  title.textContent = 'OLU Studio'
  const draftDot = document.createElement('span')
  draftDot.className = 'olu-studio-draft-dot'
  draftDot.dataset.testid = 'studio-draft-status'
  draftDot.title = 'Draft saved'
  titleWrap.append(title, draftDot)
  crest.append(badge, titleWrap)

  const headActions = document.createElement('div')
  headActions.className = 'olu-studio-head-actions'

  const perfToggleBtn = document.createElement('button')
  perfToggleBtn.type = 'button'
  perfToggleBtn.className = 'olu-studio-btn olu-studio-perf-btn'
  perfToggleBtn.dataset.testid = 'studio-perf-toggle'
  perfToggleBtn.setAttribute('aria-pressed', 'false')
  perfToggleBtn.title = 'Pin/unpin live Performance Sparkline Pill'
  perfToggleBtn.innerHTML = '<span class="olu-studio-pulse"></span><span>Perf</span>'

  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = 'olu-studio-btn icon-only'
  closeBtn.dataset.testid = 'studio-close'
  closeBtn.title = 'Close Studio (F9)'
  closeBtn.setAttribute('aria-label', 'Close Studio')
  closeBtn.innerHTML = ui.icon('close')

  headActions.append(perfToggleBtn, closeBtn)
  header.append(crest, headActions)

  // --- Action Toolbar ---
  const toolbar = document.createElement('div')
  toolbar.className = 'olu-studio-toolbar'

  const undoRedoGroup = document.createElement('div')
  undoRedoGroup.className = 'olu-studio-toolbar-group'

  const undoBtn = document.createElement('button')
  undoBtn.type = 'button'
  undoBtn.className = 'olu-studio-btn icon-only'
  undoBtn.dataset.testid = 'studio-undo'
  undoBtn.title = 'Undo (Ctrl+Z)'
  undoBtn.setAttribute('aria-label', 'Undo')
  undoBtn.innerHTML = ui.icon('undo')

  const redoBtn = document.createElement('button')
  redoBtn.type = 'button'
  redoBtn.className = 'olu-studio-btn icon-only'
  redoBtn.dataset.testid = 'studio-redo'
  redoBtn.title = 'Redo (Ctrl+Y)'
  redoBtn.setAttribute('aria-label', 'Redo')
  redoBtn.innerHTML = ui.icon('redo')

  undoRedoGroup.append(undoBtn, redoBtn)

  const ioGroup = document.createElement('div')
  ioGroup.className = 'olu-studio-toolbar-group'

  const saveBtn = document.createElement('button')
  saveBtn.type = 'button'
  saveBtn.className = 'olu-studio-btn compact'
  saveBtn.dataset.testid = 'studio-save'
  saveBtn.title = 'Save Draft to localStorage'
  saveBtn.innerHTML = `${ui.icon('save')}<span>Save</span>`

  const exportBtn = document.createElement('button')
  exportBtn.type = 'button'
  exportBtn.className = 'olu-studio-btn compact'
  exportBtn.dataset.testid = 'studio-export'
  exportBtn.title = 'Export Studio Manifest JSON'
  exportBtn.innerHTML = `${ui.icon('export')}<span>Export</span>`

  const importBtn = document.createElement('button')
  importBtn.type = 'button'
  importBtn.className = 'olu-studio-btn compact'
  importBtn.dataset.testid = 'studio-import'
  importBtn.title = 'Import Studio Manifest JSON'
  importBtn.innerHTML = `${ui.icon('import')}<span>Import</span>`

  ioGroup.append(saveBtn, exportBtn, importBtn)
  toolbar.append(undoRedoGroup, ioGroup)

  // --- 4 Icon Tabs ---
  const tabBar = document.createElement('nav')
  tabBar.className = 'olu-studio-tabs'
  tabBar.setAttribute('role', 'tablist')
  tabBar.setAttribute('aria-label', 'Studio Sections')

  const tabMeta = [
    ['mood', 'Mood', 'mood'],
    ['scene', 'Scene', 'scene'],
    ['build', 'Build', 'build'],
    ['photo', 'Photo', 'camera']
  ]
  const tabButtons = new Map()
  for (const [id, label, iconName] of tabMeta) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'olu-studio-tab'
    btn.dataset.studioTab = id
    btn.dataset.testid = `studio-tab-${id}`
    btn.setAttribute('role', 'tab')
    btn.setAttribute('aria-selected', 'false')
    btn.innerHTML = `${ui.icon(iconName)}<span>${label}</span>`
    btn.addEventListener('click', () => setTab(id))
    tabButtons.set(id, btn)
    tabBar.append(btn)
  }

  // --- Notice Banner ---
  const noticeEl = document.createElement('div')
  noticeEl.className = 'olu-studio-notice'
  noticeEl.dataset.testid = 'studio-notice'
  noticeEl.hidden = true

  // --- Scrollable Tab Body ---
  const bodyEl = document.createElement('div')
  bodyEl.className = 'olu-studio-body'

  dock.append(header, toolbar, tabBar, noticeEl, bodyEl)

  // --- Import JSON Modal (No native alert/prompt!) ---
  const modalBackdrop = document.createElement('div')
  modalBackdrop.className = 'olu-studio-modal-backdrop'
  modalBackdrop.dataset.testid = 'studio-import-modal'
  modalBackdrop.hidden = true
  stopIsolation(modalBackdrop)

  const modal = document.createElement('div')
  modal.className = 'olu-studio-modal'
  modal.setAttribute('role', 'dialog')
  modal.setAttribute('aria-modal', 'true')
  modal.setAttribute('aria-label', 'Import Studio Manifest')

  const modalHead = document.createElement('div')
  modalHead.className = 'olu-studio-row'
  const modalTitle = document.createElement('h3')
  modalTitle.textContent = 'Import Studio JSON'
  const modalCloseBtn = document.createElement('button')
  modalCloseBtn.type = 'button'
  modalCloseBtn.className = 'olu-studio-btn icon-only'
  modalCloseBtn.innerHTML = ui.icon('close')
  modalCloseBtn.setAttribute('aria-label', 'Close Import Modal')
  modalHead.append(modalTitle, modalCloseBtn)

  const modalHint = document.createElement('span')
  modalHint.className = 'olu-studio-muted'
  modalHint.textContent = 'Choose a .json file or paste an OLU Studio manifest below.'

  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.json,application/json'
  fileInput.className = 'olu-studio-file-input'
  fileInput.dataset.testid = 'import-file-input'

  const filePickBtn = document.createElement('button')
  filePickBtn.type = 'button'
  filePickBtn.className = 'olu-studio-btn compact'
  filePickBtn.dataset.testid = 'import-file-btn'
  filePickBtn.innerHTML = `${ui.icon('import')}<span>Choose .json File</span>`

  const pasteArea = document.createElement('textarea')
  pasteArea.className = 'olu-studio-textarea'
  pasteArea.dataset.testid = 'import-json-textarea'
  pasteArea.placeholder = '{ "schema": "olu.studio.draft.v1", ... }'

  const importErrorEl = document.createElement('div')
  importErrorEl.className = 'olu-studio-notice error'
  importErrorEl.dataset.testid = 'import-error'
  importErrorEl.hidden = true

  const modalActions = document.createElement('div')
  modalActions.className = 'olu-studio-row'
  const modalCancelBtn = document.createElement('button')
  modalCancelBtn.type = 'button'
  modalCancelBtn.className = 'olu-studio-btn compact'
  modalCancelBtn.dataset.testid = 'import-cancel-btn'
  modalCancelBtn.textContent = 'Cancel'
  const modalApplyBtn = document.createElement('button')
  modalApplyBtn.type = 'button'
  modalApplyBtn.className = 'olu-studio-btn compact gold'
  modalApplyBtn.dataset.testid = 'import-apply-btn'
  modalApplyBtn.textContent = 'Import Manifest'
  modalActions.append(modalCancelBtn, modalApplyBtn)

  modal.append(modalHead, modalHint, filePickBtn, fileInput, pasteArea, importErrorEl, modalActions)
  modalBackdrop.append(modal)

  studioRoot.append(dock, modalBackdrop)
  document.body.append(studioRoot)

  function notify(msg, tone = 'info') {
    if (noticeTimer) {
      window.clearTimeout(noticeTimer)
      noticeTimer = null
    }
    noticeEl.textContent = msg
    noticeEl.className = `olu-studio-notice${tone === 'ok' ? ' ok' : tone === 'error' ? ' error' : ''}`
    noticeEl.hidden = false
    noticeTimer = window.setTimeout(() => {
      noticeEl.hidden = true
      noticeTimer = null
    }, 2800)
  }

  function updateDraftStatus(isDirty) {
    dirty = Boolean(isDirty)
    draftDot.classList.toggle('dirty', dirty)
    draftDot.title = dirty ? 'Unsaved draft changes' : 'Draft saved'
    saveBtn.classList.toggle('gold', dirty)
  }

  function updateCommandUi() {
    const cmd = host.getCommandState?.() || {}
    undoBtn.disabled = !cmd.canUndo
    redoBtn.disabled = !cmd.canRedo
    undoBtn.title = cmd.undoLabel ? `Undo: ${cmd.undoLabel} (Ctrl+Z)` : 'Undo (Ctrl+Z)'
    redoBtn.title = cmd.redoLabel ? `Redo: ${cmd.redoLabel} (Ctrl+Y)` : 'Redo (Ctrl+Y)'
  }

  // --- Perf Pill ---
  const perfPill = createPerfPill(host, {
    container: studioRoot,
    stopIsolation,
    onUnpin: () => {
      perfToggleBtn.setAttribute('aria-pressed', 'false')
    }
  })

  // --- Gizmo ---
  let sceneTab = null
  const gizmo = createStudioGizmo(host, {
    onObjectChange: (_id, trs) => {
      sceneTab?.syncSteppers?.(trs)
    },
    onDragStateChange: (isDragging) => {
      if (!isDragging) {
        updateDraftStatus(true)
        updateCommandUi()
      }
    }
  })

  function onAfterMutate(reason) {
    if (reason === 'save' || reason === 'reset' || reason === 'import') {
      updateDraftStatus(false)
    } else {
      updateDraftStatus(true)
    }
    updateCommandUi()
  }

  // --- Tabs ---
  const atmosphereTab = createAtmosphereTab({ host, ui, onAfterMutate, notify })
  const prefabsTab = createPrefabsTab({
    host,
    ui,
    studioRoot,
    isTabActive: () => open && activeTab === 'build',
    onPlacementChange: () => {},
    onAfterMutate,
    notify
  })
  sceneTab = createSceneTab({
    host,
    ui,
    gizmo,
    isTabActive: () => open && activeTab === 'scene',
    isPlacementActive: () => prefabsTab.isPlacing(),
    onAfterMutate,
    notify
  })
  const photoTab = createPhotoTab({ host, ui, onAfterMutate, notify })

  const tabModules = {
    mood: atmosphereTab,
    scene: sceneTab,
    build: prefabsTab,
    photo: photoTab
  }

  for (const [id, mod] of Object.entries(tabModules)) {
    mod.element.hidden = id !== activeTab
    bodyEl.append(mod.element)
  }

  function syncTabState() {
    for (const [id, btn] of tabButtons) {
      const selected = id === activeTab
      btn.classList.toggle('active', selected)
      btn.setAttribute('aria-selected', String(selected))
    }
    for (const [id, mod] of Object.entries(tabModules)) {
      mod.element.hidden = id !== activeTab
    }
    if (!open || activeTab !== 'build') {
      prefabsTab.cancelPlacement()
    }
    if (open && activeTab === 'scene') {
      const selId = host.getSelectedId?.()
      if (selId) gizmo.attach(selId)
      else gizmo.detach()
    } else {
      gizmo.hide()
    }
    tabModules[activeTab]?.refresh?.()
  }

  function setTab(name) {
    if (!VALID_TABS.includes(name)) return activeTab
    activeTab = name
    syncTabState()
    return activeTab
  }

  // --- Toolbar Handlers ---
  closeBtn.addEventListener('click', () => close())
  perfToggleBtn.addEventListener('click', () => togglePerfPill())

  undoBtn.addEventListener('click', () => {
    if (host.undo?.()) {
      refresh()
      updateDraftStatus(true)
      notify('Undone', 'ok')
    }
  })

  redoBtn.addEventListener('click', () => {
    if (host.redo?.()) {
      refresh()
      updateDraftStatus(true)
      notify('Redone', 'ok')
    }
  })

  saveBtn.addEventListener('click', () => {
    const res = host.saveDraft?.()
    if (res?.ok !== false) {
      updateDraftStatus(false)
      notify('Draft saved locally', 'ok')
    } else {
      notify('Failed to save draft', 'error')
    }
  })

  exportBtn.addEventListener('click', () => {
    const json = host.exportManifest?.()
    if (!json) {
      notify('Nothing to export', 'error')
      return
    }
    try {
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'olu-studio-draft.json'
      document.body.append(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      notify('Exported manifest JSON', 'ok')
    } catch {
      notify('Export failed', 'error')
    }
  })

  function openImportModal() {
    importErrorEl.hidden = true
    importErrorEl.textContent = ''
    modalBackdrop.hidden = false
    pasteArea.focus()
  }

  function closeImportModal() {
    modalBackdrop.hidden = true
    importErrorEl.hidden = true
  }

  importBtn.addEventListener('click', openImportModal)
  modalCloseBtn.addEventListener('click', closeImportModal)
  modalCancelBtn.addEventListener('click', closeImportModal)
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeImportModal()
  })

  filePickBtn.addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    if (!file) return
    try {
      pasteArea.value = await file.text()
      importErrorEl.hidden = true
    } catch {
      importErrorEl.textContent = 'Could not read selected file.'
      importErrorEl.hidden = false
    } finally {
      fileInput.value = ''
    }
  })

  modalApplyBtn.addEventListener('click', () => {
    const text = pasteArea.value.trim()
    if (!text) {
      importErrorEl.textContent = 'Paste manifest JSON or pick a .json file first.'
      importErrorEl.hidden = false
      return
    }
    const res = host.importManifest?.(text)
    if (res?.ok) {
      pasteArea.value = ''
      closeImportModal()
      updateDraftStatus(false)
      refresh()
      notify('Manifest imported successfully', 'ok')
    } else {
      importErrorEl.textContent = res?.error || 'Invalid Studio manifest JSON.'
      importErrorEl.hidden = false
    }
  })

  // --- Global Hotkeys (Capture phase so Studio stays isolated & responsive) ---
  function onWindowKeyDown(e) {
    if (!open || unmounted) return
    if (e.code === 'F9') return

    const insideStudio = studioRoot.contains(e.target)
    const editable = isEditableTarget(e.target)

    if (editable) {
      if (insideStudio && e.code === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        if (!modalBackdrop.hidden) closeImportModal()
        else e.target.blur?.()
      }
      return
    }

    if (!modalBackdrop.hidden) {
      if (e.code === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closeImportModal()
      }
      return
    }

    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      if (e.code === 'KeyZ') {
        e.preventDefault()
        e.stopPropagation()
        const ok = e.shiftKey ? host.redo?.() : host.undo?.()
        if (ok) {
          refresh()
          updateDraftStatus(true)
          notify(e.shiftKey ? 'Redone' : 'Undone', 'ok')
        }
        return
      }
      if (e.code === 'KeyY') {
        e.preventDefault()
        e.stopPropagation()
        if (host.redo?.()) {
          refresh()
          updateDraftStatus(true)
          notify('Redone', 'ok')
        }
        return
      }
    }

    if (activeTab === 'build' && prefabsTab.handleKeyDown(e)) {
      return
    }

    if (activeTab === 'scene' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.code === 'KeyW') {
        e.preventDefault()
        e.stopPropagation()
        sceneTab.setGizmoMode('translate')
        return
      }
      if (e.code === 'KeyE') {
        e.preventDefault()
        e.stopPropagation()
        sceneTab.setGizmoMode('rotate')
        return
      }
      if (e.code === 'KeyR') {
        e.preventDefault()
        e.stopPropagation()
        sceneTab.setGizmoMode('scale')
        return
      }
    }
  }

  window.addEventListener('keydown', onWindowKeyDown, true)

  // --- Host Subscriptions ---
  const unsubSelect = host.onSelectChange?.(() => {
    if (!open || unmounted) return
    sceneTab.refresh()
  })

  const unsubState = host.onStateChange?.((reason) => {
    if (unmounted) return
    if (reason === 'save' || reason === 'reset' || reason === 'import') {
      updateDraftStatus(false)
    }
    if (!open) return
    updateCommandUi()
    if (!gizmo.isDragging()) {
      tabModules[activeTab]?.refresh?.()
      gizmo.refresh()
    }
  })

  // --- Lifecycle API ---
  function refresh() {
    if (unmounted) return
    updateCommandUi()
    if (open) syncTabState()
    perfPill.refresh()
  }

  function openStudio() {
    if (unmounted || open) return
    open = true
    dock.hidden = false
    syncTabState()
    updateCommandUi()
  }

  function close() {
    if (unmounted || !open) return
    open = false
    dock.hidden = true
    closeImportModal()
    atmosphereTab.hideConfirm?.()
    prefabsTab.cancelPlacement()
    gizmo.hide()
    host.setGizmoDragging?.(false)
    options.onClose?.()
  }

  function toggle() {
    if (open) close()
    else openStudio()
  }

  function togglePerfPill(force) {
    if (unmounted) return false
    const target = typeof force === 'boolean' ? force : !perfPill.isPinned()
    const pinned = perfPill.setPinned(target)
    perfToggleBtn.setAttribute('aria-pressed', String(pinned))
    return pinned
  }

  function unmount() {
    if (unmounted) return
    unmounted = true
    open = false
    if (noticeTimer) {
      window.clearTimeout(noticeTimer)
      noticeTimer = null
    }
    window.removeEventListener('keydown', onWindowKeyDown, true)
    unsubSelect?.()
    unsubState?.()
    prefabsTab.dispose()
    sceneTab.dispose()
    atmosphereTab.dispose()
    photoTab.dispose()
    gizmo.dispose()
    perfPill.dispose()
    host.setGizmoDragging?.(false)
    studioRoot.remove()
  }

  if (options.startOpen !== false) {
    openStudio()
  }

  return {
    open: openStudio,
    close,
    toggle,
    unmount,
    setTab,
    togglePerfPill,
    isPerfPinned: () => perfPill.isPinned(),
    isOpen: () => open,
    refresh
  }
}
