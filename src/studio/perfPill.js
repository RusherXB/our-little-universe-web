function formatCompact(n) {
  const v = Number(n) || 0
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}k`
  if (v >= 1_000) return `${(v / 1_000).toFixed(2)}k`
  return String(Math.round(v))
}

function createSparkSvg() {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 120 26')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')

  const defs = document.createElementNS(ns, 'defs')
  const grad = document.createElementNS(ns, 'linearGradient')
  grad.id = 'oluStudioSparkFill'
  grad.setAttribute('x1', '0')
  grad.setAttribute('y1', '0')
  grad.setAttribute('x2', '0')
  grad.setAttribute('y2', '1')
  const stop1 = document.createElementNS(ns, 'stop')
  stop1.setAttribute('offset', '0%')
  stop1.setAttribute('stop-color', '#f7ca72')
  stop1.setAttribute('stop-opacity', '0.45')
  const stop2 = document.createElementNS(ns, 'stop')
  stop2.setAttribute('offset', '100%')
  stop2.setAttribute('stop-color', '#5de09e')
  stop2.setAttribute('stop-opacity', '0.02')
  grad.append(stop1, stop2)
  defs.append(grad)

  const guide = document.createElementNS(ns, 'line')
  guide.setAttribute('x1', '0')
  guide.setAttribute('x2', '120')
  guide.setAttribute('y1', '13')
  guide.setAttribute('y2', '13')
  guide.setAttribute('stroke', 'rgba(180, 212, 207, 0.2)')
  guide.setAttribute('stroke-dasharray', '3 3')
  guide.setAttribute('stroke-width', '1')

  const area = document.createElementNS(ns, 'polygon')
  area.setAttribute('fill', 'url(#oluStudioSparkFill)')

  const line = document.createElementNS(ns, 'polyline')
  line.setAttribute('fill', 'none')
  line.setAttribute('stroke', '#f7ca72')
  line.setAttribute('stroke-width', '1.8')
  line.setAttribute('stroke-linecap', 'round')
  line.setAttribute('stroke-linejoin', 'round')

  svg.append(defs, guide, area, line)
  return { svg, area, line }
}

/**
 * Floating 4Hz Perf Sparkline Pill with zero rAF overhead when hidden.
 */
export function createPerfPill(host, { container, stopIsolation, onUnpin } = {}) {
  const pill = document.createElement('aside')
  pill.id = 'olu-studio-perf'
  pill.className = 'olu-studio-perf'
  pill.dataset.testid = 'studio-perf-pill'
  pill.hidden = true
  pill.setAttribute('aria-label', 'Performance Telemetry')

  stopIsolation?.(pill)

  const top = document.createElement('div')
  top.className = 'olu-studio-perf-top'

  const leftMetric = document.createElement('div')
  leftMetric.style.cssText = 'display:flex;align-items:baseline;gap:6px'

  const fpsEl = document.createElement('span')
  fpsEl.className = 'olu-studio-perf-fps'
  fpsEl.dataset.testid = 'perf-fps'
  fpsEl.textContent = '-- FPS'

  const msEl = document.createElement('span')
  msEl.className = 'olu-studio-perf-ms'
  msEl.dataset.testid = 'perf-ms'
  msEl.textContent = '-- ms'

  leftMetric.append(fpsEl, msEl)

  const unpinBtn = document.createElement('button')
  unpinBtn.type = 'button'
  unpinBtn.className = 'olu-studio-btn icon-only'
  unpinBtn.style.cssText = 'width:22px;height:22px;font-size:13px'
  unpinBtn.title = 'Unpin Perf Pill'
  unpinBtn.setAttribute('aria-label', 'Unpin Perf Pill')
  unpinBtn.textContent = '×'
  unpinBtn.addEventListener('click', () => {
    setPinned(false)
    onUnpin?.()
  })

  top.append(leftMetric, unpinBtn)

  const sparkWrap = document.createElement('div')
  sparkWrap.className = 'olu-studio-spark'
  const { svg, area, line } = createSparkSvg()
  sparkWrap.append(svg)

  const grid = document.createElement('div')
  grid.className = 'olu-studio-perf-grid'

  const metrics = [
    ['calls', 'Calls'],
    ['tris', 'Tris'],
    ['geoms', 'Geoms'],
    ['textures', 'Tex'],
    ['programs', 'Prog'],
    ['cache', 'Cache']
  ]
  const valueEls = {}
  for (const [key, label] of metrics) {
    const cell = document.createElement('div')
    cell.className = 'olu-studio-perf-cell'
    const lbl = document.createElement('span')
    lbl.textContent = label
    const val = document.createElement('b')
    val.dataset.testid = `perf-${key}`
    val.textContent = '0'
    valueEls[key] = val
    cell.append(lbl, val)
    grid.append(cell)
  }

  pill.append(top, sparkWrap, grid)
  container?.append(pill)

  let pinned = false
  let timer = null
  const localHistory = []

  function render() {
    const snap = host.getPerfSnapshot?.() || {}
    const fps = Number(snap.fps)
    const frameMs = Number(snap.frameMs)

    fpsEl.textContent = `${Number.isFinite(fps) ? Math.round(fps) : '--'} FPS`
    msEl.textContent = `${Number.isFinite(frameMs) ? frameMs.toFixed(1) : '--'} ms`

    valueEls.calls.textContent = formatCompact(snap.calls ?? 0)
    valueEls.tris.textContent = formatCompact(snap.tris ?? 0)
    valueEls.geoms.textContent = formatCompact(snap.geoms ?? 0)
    valueEls.textures.textContent = formatCompact(snap.textures ?? 0)
    valueEls.programs.textContent = formatCompact(snap.programs ?? 0)
    valueEls.cache.textContent = formatCompact(snap.cacheEntries ?? 0)

    let samples = Array.isArray(snap.history) && snap.history.length > 1 ? snap.history : null
    if (!samples) {
      if (Number.isFinite(fps)) {
        localHistory.push(fps)
        if (localHistory.length > 40) localHistory.shift()
      }
      samples = localHistory
    }

    if (samples.length >= 2) {
      const slice = samples.slice(-40)
      const maxVal = Math.max(60, ...slice)
      const w = 120
      const h = 26
      const pts = slice.map((v, i) => {
        const x = (i / (slice.length - 1)) * w
        const norm = Math.max(0, Math.min(1, Number(v) / maxVal))
        const y = h - 2 - norm * (h - 5)
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      const polyStr = pts.join(' ')
      line.setAttribute('points', polyStr)
      area.setAttribute('points', `0,${h} ${polyStr} ${w},${h}`)
    } else {
      line.setAttribute('points', '0,13 120,13')
      area.setAttribute('points', '0,26 0,13 120,13 120,26')
    }
  }

  function startTimer() {
    if (timer !== null) return
    render()
    timer = window.setInterval(render, 250)
  }

  function stopTimer() {
    if (timer === null) return
    window.clearInterval(timer)
    timer = null
  }

  function setPinned(next) {
    const target = Boolean(next)
    if (pinned === target) return pinned
    pinned = target
    pill.hidden = !pinned
    if (pinned) startTimer()
    else stopTimer()
    return pinned
  }

  function dispose() {
    stopTimer()
    pill.remove()
  }

  return {
    element: pill,
    setPinned,
    isPinned: () => pinned,
    refresh: () => {
      if (pinned) render()
    },
    dispose
  }
}
