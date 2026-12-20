import { DEFAULT_WATER, PARAM_BOUNDS, clampWater } from '../engine/contract.js'

const TIME_CHIPS = [
  { id: 'auto', label: 'Auto', hours: null },
  { id: 'dawn', label: 'Dawn', hours: 6.0 },
  { id: 'noon', label: 'Noon', hours: 12.5 },
  { id: 'sunset', label: 'Sunset', hours: 18.2 },
  { id: 'night', label: 'Night', hours: 22.5 }
]

function formatHours(hours) {
  if (hours === null || hours === undefined || !Number.isFinite(Number(hours))) return 'Auto'
  const norm = ((Number(hours) % 24) + 24) % 24
  const hh = Math.floor(norm)
  const mm = Math.round((norm - hh) * 60)
  const adjH = mm === 60 ? (hh + 1) % 24 : hh
  const adjM = mm === 60 ? 0 : mm
  return `${String(adjH).padStart(2, '0')}:${String(adjM).padStart(2, '0')}`
}

function clarityFromWater(w) {
  const r = (Number(w?.extinctionR) || DEFAULT_WATER.extinctionR) / DEFAULT_WATER.extinctionR
  const g = (Number(w?.extinctionG) || DEFAULT_WATER.extinctionG) / DEFAULT_WATER.extinctionG
  const b = (Number(w?.extinctionB) || DEFAULT_WATER.extinctionB) / DEFAULT_WATER.extinctionB
  const avg = Math.max(0.15, (r + g + b) / 3)
  const clarity = 50 - 25 * Math.log2(avg)
  return Math.max(0, Math.min(100, Math.round(clarity)))
}

function waterExtinctionFromClarity(clarity) {
  const mult = Math.pow(2, (50 - Number(clarity)) / 25)
  return clampWater({
    extinctionR: DEFAULT_WATER.extinctionR * mult,
    extinctionG: DEFAULT_WATER.extinctionG * mult,
    extinctionB: DEFAULT_WATER.extinctionB * mult
  })
}

export function createAtmosphereTab({ host, ui, onAfterMutate, notify }) {
  const root = document.createElement('div')
  root.className = 'olu-studio-pane'
  root.dataset.testid = 'studio-pane-mood'

  // --- Presets Section ---
  const presetSec = ui.section('Mood Presets', '1-Click Atmosphere')
  const presetGrid = document.createElement('div')
  presetGrid.className = 'olu-studio-presets'
  presetSec.append(presetGrid)

  const presetButtons = new Map()

  function buildPresetCards() {
    presetGrid.textContent = ''
    presetButtons.clear()
    const presets = host.getPresets?.() || []
    for (const preset of presets) {
      const card = document.createElement('button')
      card.type = 'button'
      card.className = 'olu-studio-preset-card'
      card.dataset.presetId = preset.id
      card.dataset.testid = `preset-card-${preset.id}`
      card.setAttribute('aria-pressed', 'false')
      if (preset.description) card.title = preset.description

      const swatch = document.createElement('div')
      swatch.className = 'olu-studio-preset-swatch'
      swatch.style.background =
        preset.gradient || 'linear-gradient(135deg, #4b8da3, #f7ca72)'

      const lbl = document.createElement('span')
      lbl.className = 'olu-studio-preset-label'
      lbl.textContent = preset.label || preset.name || preset.id

      card.append(swatch, lbl)
      card.addEventListener('click', () => {
        host.applyPreset?.(preset.id)
        onAfterMutate?.('preset')
        notify?.(`Applied ${lbl.textContent}`, 'ok')
      })
      presetButtons.set(preset.id, card)
      presetGrid.append(card)
    }
  }
  buildPresetCards()

  // --- Sun & Sky Section ---
  const skySec = ui.section('Sun & Atmosphere')

  const timeChipsWrap = document.createElement('div')
  timeChipsWrap.className = 'olu-studio-chips'
  const timeChipBtns = new Map()
  for (const chip of TIME_CHIPS) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'olu-studio-chip'
    btn.dataset.testid = `time-chip-${chip.id}`
    btn.setAttribute('aria-pressed', 'false')
    btn.textContent = chip.label
    btn.addEventListener('click', () => {
      host.setTimeOfDay?.(chip.hours)
      onAfterMutate?.('atmosphere')
    })
    timeChipBtns.set(chip.id, { btn, hours: chip.hours })
    timeChipsWrap.append(btn)
  }

  const timeSlider = ui.slider({
    label: 'Time of Day',
    testId: 'slider-timeOfDay',
    min: PARAM_BOUNDS.timeOfDay[0],
    max: PARAM_BOUNDS.timeOfDay[1],
    step: 0.1,
    format: formatHours,
    onInput: (val) => {
      host.setTimeOfDay?.(val)
      onAfterMutate?.('atmosphere')
    }
  })

  const sunIntensitySlider = ui.slider({
    label: 'Sun Intensity',
    testId: 'slider-sunIntensity',
    min: PARAM_BOUNDS.sunIntensity[0],
    max: PARAM_BOUNDS.sunIntensity[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyAtmosphere?.({ sunIntensity: val })
      onAfterMutate?.('atmosphere')
    }
  })

  const sunWarmthSlider = ui.slider({
    label: 'Sun Warmth',
    testId: 'slider-sunWarmth',
    min: PARAM_BOUNDS.sunWarmth[0],
    max: PARAM_BOUNDS.sunWarmth[1],
    step: 0.02,
    format: (v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2)),
    onInput: (val) => {
      host.applyAtmosphere?.({ sunWarmth: val })
      onAfterMutate?.('atmosphere')
    }
  })

  const fogSlider = ui.slider({
    label: 'Fog Density',
    testId: 'slider-fogDensity',
    min: PARAM_BOUNDS.fogDensity[0],
    max: PARAM_BOUNDS.fogDensity[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyAtmosphere?.({ fogDensity: val })
      onAfterMutate?.('atmosphere')
    }
  })

  const exposureSlider = ui.slider({
    label: 'Exposure',
    testId: 'slider-exposure',
    min: PARAM_BOUNDS.exposure[0],
    max: PARAM_BOUNDS.exposure[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.setExposure?.(val)
      onAfterMutate?.('atmosphere')
    }
  })

  const bloomStrengthSlider = ui.slider({
    label: 'Bloom Strength',
    testId: 'slider-bloomStrength',
    min: PARAM_BOUNDS.bloomStrength[0],
    max: PARAM_BOUNDS.bloomStrength[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.setBloom?.({ bloomStrength: val })
      onAfterMutate?.('atmosphere')
    }
  })

  const bloomThresholdSlider = ui.slider({
    label: 'Bloom Threshold',
    testId: 'slider-bloomThreshold',
    min: PARAM_BOUNDS.bloomThreshold[0],
    max: PARAM_BOUNDS.bloomThreshold[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.setBloom?.({ bloomThreshold: val })
      onAfterMutate?.('atmosphere')
    }
  })

  const depthControls = [['contactAO', 'Contact AO'], ['sunShafts', 'Sun Shafts'], ['motionBlur','Motion Blur'], ['depthOfField','Distant DoF'], ['dapple','Dappled light'], ['vibrance','Vibrance']].map(([key, label]) => ({
    key,
    slider: ui.slider({
      label, testId: 'slider-' + key,
      min: PARAM_BOUNDS[key][0], max: PARAM_BOUNDS[key][1], step: 0.02,
      format: v => v.toFixed(2),
      onInput: value => {
        host.applyAtmosphere?.({ [key]: value })
        onAfterMutate?.('atmosphere')
      }
    })
  }))

  const auroraSlider = ui.slider({
    label: 'Aurora Shimmer',
    testId: 'slider-auroraBoost',
    min: PARAM_BOUNDS.auroraBoost[0],
    max: PARAM_BOUNDS.auroraBoost[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyAtmosphere?.({ auroraBoost: val })
      onAfterMutate?.('atmosphere')
    }
  })

  skySec.append(
    timeChipsWrap,
    timeSlider.el,
    sunIntensitySlider.el,
    sunWarmthSlider.el,
    fogSlider.el,
    exposureSlider.el,
    bloomStrengthSlider.el,
    bloomThresholdSlider.el,
    ...depthControls.map(({key,slider})=>{
      const toggle=document.createElement('input')
      toggle.type='checkbox'
      toggle.dataset.testid='toggle-'+key
      toggle.setAttribute('aria-label','Enable '+key)
      toggle.checked=host.getAtmosphere()[key]>0
      toggle.onchange=()=>{
        host.applyAtmosphere({[key]:toggle.checked?(key==='motionBlur'?.46:key==='depthOfField'?.64:1):0})
        slider.set(host.getAtmosphere()[key])
        onAfterMutate?.('atmosphere')
      }
      toggle.style.cssText='accent-color:#f4cd77;width:15px;height:15px;cursor:pointer;margin:0 6px 0 0;vertical-align:middle'
      const caption=slider.el.querySelector('span')??slider.el.firstElementChild
      caption.prepend(toggle)
      slider.el.addEventListener('input',e=>{if(e.target.type==='range')toggle.checked=+e.target.value>0})
      return slider.el
    }),
    auroraSlider.el
  )

  // --- Water Section ---
  const waterSec = ui.section('Ocean & Optics')

  const claritySlider = ui.slider({
    label: 'Water Clarity',
    testId: 'slider-waterClarity',
    min: 0,
    max: 100,
    step: 1,
    format: (v) => `${Math.round(v)}%`,
    onInput: (val) => {
      const next = waterExtinctionFromClarity(val)
      host.applyWaterParams?.({
        extinctionR: next.extinctionR,
        extinctionG: next.extinctionG,
        extinctionB: next.extinctionB
      })
      onAfterMutate?.('water')
    }
  })

  const fineDetails = document.createElement('details')
  fineDetails.className = 'olu-studio-details'
  const fineSummary = document.createElement('summary')
  fineSummary.innerHTML = '<span>Fine Beer-Lambert RGB</span><span>▾</span>'
  const fineBody = document.createElement('div')
  fineBody.style.cssText = 'display:flex;flex-direction:column;gap:7px'

  const extRSlider = ui.slider({
    label: 'Extinction Red',
    testId: 'slider-extinctionR',
    min: PARAM_BOUNDS.extinctionR[0],
    max: PARAM_BOUNDS.extinctionR[1],
    step: 0.01,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyWaterParams?.({ extinctionR: val })
      onAfterMutate?.('water')
    }
  })
  const extGSlider = ui.slider({
    label: 'Extinction Green',
    testId: 'slider-extinctionG',
    min: PARAM_BOUNDS.extinctionG[0],
    max: PARAM_BOUNDS.extinctionG[1],
    step: 0.005,
    format: (v) => v.toFixed(3),
    onInput: (val) => {
      host.applyWaterParams?.({ extinctionG: val })
      onAfterMutate?.('water')
    }
  })
  const extBSlider = ui.slider({
    label: 'Extinction Blue',
    testId: 'slider-extinctionB',
    min: PARAM_BOUNDS.extinctionB[0],
    max: PARAM_BOUNDS.extinctionB[1],
    step: 0.005,
    format: (v) => v.toFixed(3),
    onInput: (val) => {
      host.applyWaterParams?.({ extinctionB: val })
      onAfterMutate?.('water')
    }
  })
  fineBody.append(extRSlider.el, extGSlider.el, extBSlider.el)
  fineDetails.append(fineSummary, fineBody)

  const fresnelSlider = ui.slider({
    label: 'Fresnel Reflection',
    testId: 'slider-fresnelScale',
    min: PARAM_BOUNDS.fresnelScale[0],
    max: PARAM_BOUNDS.fresnelScale[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyWaterParams?.({ fresnelScale: val })
      onAfterMutate?.('water')
    }
  })

  const waveSlider = ui.slider({
    label: 'Wave Height',
    testId: 'slider-waveHeight',
    min: PARAM_BOUNDS.waveHeight[0],
    max: PARAM_BOUNDS.waveHeight[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyWaterParams?.({ waveHeight: val })
      onAfterMutate?.('water')
    }
  })

  const foamSlider = ui.slider({
    label: 'Foam Intensity',
    testId: 'slider-foamIntensity',
    min: PARAM_BOUNDS.foamIntensity[0],
    max: PARAM_BOUNDS.foamIntensity[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyWaterParams?.({ foamIntensity: val })
      onAfterMutate?.('water')
    }
  })

  const causticsSlider = ui.slider({
    label: 'Caustics Brightness',
    testId: 'slider-causticsGain',
    min: PARAM_BOUNDS.causticsGain[0],
    max: PARAM_BOUNDS.causticsGain[1],
    step: 0.02,
    format: (v) => v.toFixed(2),
    onInput: (val) => {
      host.applyWaterParams?.({ causticsGain: val })
      onAfterMutate?.('water')
    }
  })

  waterSec.append(
    claritySlider.el,
    fineDetails,
    fresnelSlider.el,
    waveSlider.el,
    foamSlider.el,
    causticsSlider.el
  )

  // --- Footer Actions (Inline Reset Confirm — zero window.confirm) ---
  const footerSec = ui.section('Preset & Draft')
  const footerRow = document.createElement('div')
  footerRow.className = 'olu-studio-row wrap'

  const saveBtn = document.createElement('button')
  saveBtn.type = 'button'
  saveBtn.className = 'olu-studio-btn gold compact'
  saveBtn.dataset.testid = 'mood-save-draft'
  saveBtn.textContent = 'Save Draft'
  saveBtn.addEventListener('click', () => {
    const res = host.saveDraft?.()
    if (res?.ok !== false) notify?.('Draft saved locally', 'ok')
    else notify?.('Could not save draft', 'error')
    onAfterMutate?.('save')
  })

  const copyBtn = document.createElement('button')
  copyBtn.type = 'button'
  copyBtn.className = 'olu-studio-btn compact'
  copyBtn.dataset.testid = 'mood-copy-json'
  copyBtn.textContent = 'Copy Preset JSON'
  copyBtn.addEventListener('click', async () => {
    const payload = JSON.stringify(
      {
        atmosphere: host.getAtmosphere?.(),
        water: host.getWaterParams?.()
      },
      null,
      2
    )
    try {
      await navigator.clipboard?.writeText(payload)
      notify?.('Preset JSON copied to clipboard', 'ok')
    } catch {
      notify?.('Clipboard unavailable — use Export JSON above', 'error')
    }
  })

  const resetBtn = document.createElement('button')
  resetBtn.type = 'button'
  resetBtn.className = 'olu-studio-btn danger compact'
  resetBtn.dataset.testid = 'mood-reset-default'
  resetBtn.textContent = 'Reset Default'

  const confirmBox = document.createElement('div')
  confirmBox.className = 'olu-studio-confirm'
  confirmBox.hidden = true
  confirmBox.dataset.testid = 'mood-reset-confirm'

  const confirmMsg = document.createElement('span')
  confirmMsg.style.fontSize = '11.5px'
  confirmMsg.textContent = 'Reset atmosphere, water, transforms & placements to default?'

  const confirmRow = document.createElement('div')
  confirmRow.className = 'olu-studio-row'

  const confirmYes = document.createElement('button')
  confirmYes.type = 'button'
  confirmYes.className = 'olu-studio-btn danger compact'
  confirmYes.dataset.testid = 'mood-reset-yes'
  confirmYes.textContent = 'Confirm Reset'

  const confirmNo = document.createElement('button')
  confirmNo.type = 'button'
  confirmNo.className = 'olu-studio-btn compact'
  confirmNo.dataset.testid = 'mood-reset-cancel'
  confirmNo.textContent = 'Cancel'

  confirmRow.append(confirmYes, confirmNo)
  confirmBox.append(confirmMsg, confirmRow)

  resetBtn.addEventListener('click', () => {
    confirmBox.hidden = false
  })
  confirmNo.addEventListener('click', () => {
    confirmBox.hidden = true
  })
  confirmYes.addEventListener('click', () => {
    confirmBox.hidden = true
    host.resetDraft?.()
    onAfterMutate?.('reset')
    notify?.('Reset to default universe mood', 'ok')
  })

  footerRow.append(saveBtn, copyBtn, resetBtn)
  footerSec.append(footerRow, confirmBox)

  root.append(presetSec, skySec, waterSec, footerSec)

  function refresh() {
    if (presetButtons.size === 0) buildPresetCards()

    const atm = host.getAtmosphere?.() || {}
    const water = host.getWaterParams?.() || {}

    for (const [id, card] of presetButtons) {
      card.setAttribute('aria-pressed', String(atm.presetId === id))
    }

    const tod = atm.timeOfDay
    for (const [chipId, { btn, hours }] of timeChipBtns) {
      const active =
        hours === null
          ? tod === null || tod === undefined
          : tod !== null && tod !== undefined && Math.abs(Number(tod) - hours) < 0.08
      btn.setAttribute('aria-pressed', String(active))
      if (chipId === 'auto') btn.title = 'Follow live game clock'
    }

    if (tod === null || tod === undefined) {
      timeSlider.set(12, 'Auto')
    } else {
      timeSlider.set(Number(tod), formatHours(tod))
    }

    sunIntensitySlider.set(atm.sunIntensity ?? 1)
    sunWarmthSlider.set(atm.sunWarmth ?? 0)
    fogSlider.set(atm.fogDensity ?? 1)
    exposureSlider.set(atm.exposure ?? 1)
    bloomStrengthSlider.set(atm.bloomStrength ?? 1)
    bloomThresholdSlider.set(atm.bloomThreshold ?? 1.12)
    for (const { key, slider } of depthControls){
      slider.set(atm[key] ?? 1)
      slider.el.querySelector('input[type=checkbox]').checked=atm[key]>0
    }
    auroraSlider.set(atm.auroraBoost ?? 0)

    claritySlider.set(clarityFromWater(water))
    extRSlider.set(water.extinctionR ?? DEFAULT_WATER.extinctionR)
    extGSlider.set(water.extinctionG ?? DEFAULT_WATER.extinctionG)
    extBSlider.set(water.extinctionB ?? DEFAULT_WATER.extinctionB)
    fresnelSlider.set(water.fresnelScale ?? 1)
    waveSlider.set(water.waveHeight ?? 1)
    foamSlider.set(water.foamIntensity ?? 1)
    causticsSlider.set(water.causticsGain ?? 1)
  }

  refresh()

  return {
    element: root,
    refresh,
    hideConfirm: () => {
      confirmBox.hidden = true
    },
    dispose() {
      root.remove()
    }
  }
}
