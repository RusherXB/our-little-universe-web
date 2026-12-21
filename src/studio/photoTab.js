import {distanceControls} from '../distance.js'
import { PARAM_BOUNDS } from '../engine/contract.js'

export function createPhotoTab({ host, ui, onAfterMutate, notify }) {
  const root = document.createElement('div')
  root.className = 'olu-studio-pane'
  root.dataset.testid = 'studio-pane-photo'

  // --- Lens & HUD Section ---
  const lensSec = ui.section('Lens & Framing')

  const fovSlider = ui.slider({
    label: 'Field of View',
    testId: 'slider-fov',
    min: PARAM_BOUNDS.fov[0],
    max: PARAM_BOUNDS.fov[1],
    step: 1,
    format: (v) => `${Math.round(v)}°`,
    onInput: (val) => {
      host.setStudioCamera?.({ fov: Math.round(val) })
      onAfterMutate?.('camera')
    }
  })

  const hudRow = document.createElement('label')
  hudRow.className = 'olu-studio-switch-row'
  const hudTextWrap = document.createElement('div')
  hudTextWrap.style.cssText = 'display:flex;flex-direction:column;gap:2px'
  const hudLabel = document.createElement('span')
  hudLabel.style.fontWeight = '650'
  hudLabel.textContent = 'Hide Game HUD'
  const hudSub = document.createElement('span')
  hudSub.className = 'olu-studio-muted'
  hudSub.textContent = 'Keeps Studio dock visible for framing'
  hudTextWrap.append(hudLabel, hudSub)

  const hudToggle = document.createElement('input')
  hudToggle.type = 'checkbox'
  hudToggle.className = 'olu-studio-switch'
  hudToggle.dataset.testid = 'photo-hide-hud'
  hudToggle.setAttribute('aria-label', 'Hide Game HUD')
  hudToggle.addEventListener('change', () => {
    host.setStudioCamera?.({ hudHidden: hudToggle.checked })
    onAfterMutate?.('camera')
  })
  hudRow.append(hudTextWrap, hudToggle)

  const captureBtn = document.createElement('button')
  captureBtn.type = 'button'
  captureBtn.className = 'olu-studio-btn gold'
  captureBtn.dataset.testid = 'photo-capture-png'
  captureBtn.innerHTML = `${ui.icon('camera')}<span>Capture PNG</span>`
  captureBtn.addEventListener('click', async () => {
    captureBtn.disabled = true
    try {
      const dataUrl = await host.captureScreenshot?.()
      if (!dataUrl) {
        notify?.('Screenshot capture returned empty frame', 'error')
        return
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `olu-studio-${stamp}.png`
      document.body.append(a)
      a.click()
      a.remove()
      notify?.('Captured PNG screenshot', 'ok')
    } catch (err) {
      notify?.(`Capture failed: ${err?.message || 'error'}`, 'error')
    } finally {
      captureBtn.disabled = false
    }
  })

  lensSec.append(fovSlider.el, hudRow, captureBtn)

  // --- Camera Bookmarks Section ---
  const bmSec = ui.section('Camera Bookmarks')
  const saveRow = document.createElement('div')
  saveRow.className = 'olu-studio-row'

  const nameInput = document.createElement('input')
  nameInput.type = 'text'
  nameInput.className = 'olu-studio-input'
  nameInput.dataset.testid = 'bookmark-name-input'
  nameInput.placeholder = 'Bookmark name (e.g. Harbor Sunset)'
  nameInput.maxLength = 42

  const saveBmBtn = document.createElement('button')
  saveBmBtn.type = 'button'
  saveBmBtn.className = 'olu-studio-btn compact gold'
  saveBmBtn.dataset.testid = 'bookmark-save-btn'
  saveBmBtn.textContent = 'Save'

  function handleSaveBookmark() {
    const trimmed = nameInput.value.trim()
    if (!trimmed) {
      nameInput.focus()
      notify?.('Enter a bookmark name first', 'error')
      return
    }
    const saved = host.saveCameraBookmark?.(trimmed)
    if (saved) {
      nameInput.value = ''
      refresh()
      onAfterMutate?.('bookmark')
      notify?.(`Saved bookmark "${trimmed}"`, 'ok')
    } else {
      notify?.('Could not save bookmark', 'error')
    }
  }

  saveBmBtn.addEventListener('click', handleSaveBookmark)
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSaveBookmark()
    }
  })

  saveRow.append(nameInput, saveBmBtn)

  const bmList = document.createElement('div')
  bmList.className = 'olu-studio-bookmarks'
  bmList.dataset.testid = 'bookmark-list'

  bmSec.append(saveRow, bmList)
  const slot=ui.section('Playable hero · Sarah')
  const drop=document.createElement('label'),picker=document.createElement('input')
  picker.type='file';picker.accept='.vrm,.glb';picker.hidden=true
  drop.className='olu-studio-btn'
  drop.style.cssText='border:1px dashed #dfba72;padding:12px;cursor:pointer'
  drop.textContent='Drop or choose .vrm / .glb'
  const back=document.createElement('button')
  back.className='olu-studio-btn compact';back.textContent='Restore Sarah'
  async function swap(file){
    try{
      await host.swapHero(file)
      drop.firstChild.textContent=file?.name??'Drop or choose .vrm / .glb'
      notify?.('Live preview applied for this session','success')
    }catch(e){notify?.(e.message,'error')}
  }
  picker.onchange=()=>{if(picker.files[0])swap(picker.files[0]);picker.value=''}
  drop.ondragover=e=>e.preventDefault()
  drop.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])swap(e.dataTransfer.files[0])}
  back.onclick=()=>swap(null)
  drop.append(picker)
  slot.append(drop,back)
  const controls=ui.section('Bokeh · F8')
  const sliders=[]
  for(const [key,label] of [['depthOfField','DoF Strength'],['horizonBlur','Horizon blur'],['focusMode','Focus Mode'],['aperture','Aperture']]){
    const mode=key==='focusMode'
    const slider=ui.slider({label,testId:'lens-'+key,min:0,max:mode?2:1,step:mode?1:.01,
      format:v=>mode?['Auto','Explore','Portrait'][v]:Math.round(v*100)+'%',
      onInput:v=>{host.applyAtmosphere({[key]:v});onAfterMutate?.('atmosphere')}})
    sliders.push([key,slider]);controls.append(slider.el)
  }
  const draw=ui.section('World visibility')
  const visibility=distanceControls()
  draw.append(visibility.panel)
  root.append(slot,draw,controls,lensSec,bmSec)

  function refresh() {
    visibility.sync()
    for(const [key,slider] of sliders)slider.set(host.getAtmosphere()[key])
    const cam = host.getStudioCamera?.() || {}
    fovSlider.set(cam.fov ?? 56)
    hudToggle.checked = Boolean(cam.hudHidden)

    const bookmarks = host.getCameraBookmarks?.() || []
    bmList.textContent = ''
    if (bookmarks.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'olu-studio-muted'
      empty.style.padding = '4px 2px'
      empty.textContent = 'No camera bookmarks saved yet.'
      bmList.append(empty)
      return
    }

    for (const bm of bookmarks) {
      const row = document.createElement('div')
      row.className = 'olu-studio-bookmark-row'
      row.dataset.bookmarkName = bm.name

      const meta = document.createElement('div')
      meta.className = 'olu-studio-item-meta'
      const title = document.createElement('span')
      title.className = 'olu-studio-item-name'
      title.textContent = bm.name
      const sub = document.createElement('span')
      sub.className = 'olu-studio-item-sub'
      const fovText = Number.isFinite(Number(bm.fov)) ? `${Math.round(bm.fov)}°` : '56°'
      const islandText = Number.isFinite(Number(bm.islandId)) ? `Island ${bm.islandId}` : ''
      sub.textContent = [fovText, islandText].filter(Boolean).join(' · ')
      meta.append(title, sub)

      const actions = document.createElement('div')
      actions.className = 'olu-studio-toolbar-group'

      const jumpBtn = document.createElement('button')
      jumpBtn.type = 'button'
      jumpBtn.className = 'olu-studio-btn compact'
      jumpBtn.dataset.testid = `bookmark-jump-${bm.name}`
      jumpBtn.textContent = 'Jump'
      jumpBtn.addEventListener('click', () => {
        const ok = host.jumpCameraBookmark?.(bm.name)
        if (ok) {
          refresh()
          notify?.(`Jumped to "${bm.name}"`, 'ok')
        }
      })

      const delBtn = document.createElement('button')
      delBtn.type = 'button'
      delBtn.className = 'olu-studio-btn danger icon-only'
      delBtn.style.cssText = 'width:26px;height:26px'
      delBtn.dataset.testid = `bookmark-delete-${bm.name}`
      delBtn.title = `Delete ${bm.name}`
      delBtn.setAttribute('aria-label', `Delete ${bm.name}`)
      delBtn.innerHTML = ui.icon('trash')
      delBtn.addEventListener('click', () => {
        if (host.deleteCameraBookmark?.(bm.name)) {
          refresh()
          onAfterMutate?.('bookmark')
          notify?.(`Removed "${bm.name}"`, 'ok')
        }
      })

      actions.append(jumpBtn, delBtn)
      row.append(meta, actions)
      bmList.append(row)
    }
  }

  refresh()

  return {
    element: root,
    refresh,
    dispose() {
      root.remove()
    }
  }
}
