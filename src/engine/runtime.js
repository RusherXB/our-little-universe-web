/**
 * Fixed-clamp frame-loop runtime host with rolling 60-sample FPS/frameMs ring buffer
 * and Three.js renderer stats snapshot helper.
 */

export const FRAME_SAMPLE_CAP = 60
export const DEFAULT_MAX_DT = 0.05

export function createRuntime({
  maxDt = DEFAULT_MAX_DT,
  sampleCap = FRAME_SAMPLE_CAP,
  raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null,
  caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : null,
  now = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now())
} = {}) {
  const subscribers = new Set()
  const frameMsRing = new Float64Array(sampleCap)
  const fpsRing = new Float64Array(sampleCap)
  let sampleHead = 0
  let sampleCount = 0

  let running = false
  let paused = false
  let timeScale = 1
  let rafId = null
  let lastTime = 0
  let elapsed = 0

  function recordSample(rawMs) {
    const safeMs = Number.isFinite(rawMs) && rawMs > 0 ? rawMs : 16.6667
    frameMsRing[sampleHead] = safeMs
    fpsRing[sampleHead] = Math.min(240, 1000 / safeMs)
    sampleHead = (sampleHead + 1) % sampleCap
    if (sampleCount < sampleCap) sampleCount += 1
  }

  function step(nowMs) {
    const current = Number.isFinite(nowMs) ? nowMs : now()
    const rawMs = lastTime > 0 ? Math.max(0.001, current - lastTime) : 16.6667
    lastTime = current
    recordSample(rawMs)

    const rawDt = Math.min(maxDt, rawMs / 1000) || 0.016
    const dt = paused ? 0 : rawDt * timeScale
    elapsed += dt

    const frame = { dt, rawDt, elapsed, now: current, paused, timeScale }
    for (const fn of [...subscribers]) {
      fn(frame)
    }
    return frame
  }

  function tick(nowMs) {
    if (!running) return
    step(nowMs)
    if (running && raf) {
      rafId = raf(tick)
    }
  }

  function start(fn) {
    if (typeof fn === 'function') subscribers.add(fn)
    if (running) return
    running = true
    lastTime = 0
    if (raf) {
      rafId = raf(tick)
    }
  }

  function stop() {
    running = false
    if (rafId !== null && caf) {
      caf(rafId)
    }
    rafId = null
  }

  function setTimeScale(scale) {
    const n = Number(scale)
    if (!Number.isFinite(n)) return timeScale
    timeScale = Math.max(0, Math.min(8, n))
    return timeScale
  }

  function getTimeScale() {
    return timeScale
  }

  function setPaused(flag) {
    paused = Boolean(flag)
    return paused
  }

  function isPaused() {
    return paused
  }

  function isRunning() {
    return running
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') {
      throw new TypeError('Runtime subscriber must be a function')
    }
    subscribers.add(fn)
    return () => subscribers.delete(fn)
  }

  function orderedHistory(ring) {
    const out = new Array(sampleCount)
    const start = sampleCount < sampleCap ? 0 : sampleHead
    for (let i = 0; i < sampleCount; i++) {
      out[i] = Math.round(ring[(start + i) % sampleCap] * 10) / 10
    }
    return out
  }

  function metrics() {
    let totalMs = 0
    for (let i = 0; i < sampleCount; i++) totalMs += frameMsRing[i]
    const avgMs = sampleCount > 0 ? totalMs / sampleCount : 16.67
    const fps = avgMs > 0 ? 1000 / avgMs : 0
    return {
      fps,
      frameMs: avgMs,
      elapsed,
      paused,
      timeScale,
      samples: sampleCount,
      history: orderedHistory(fpsRing),
      frameMsHistory: orderedHistory(frameMsRing)
    }
  }

  return {
    start,
    stop,
    step,
    setTimeScale,
    getTimeScale,
    setPaused,
    isPaused,
    isRunning,
    subscribe,
    metrics
  }
}

export function collectPerfSnapshot(renderer, extra = {}) {
  const info = renderer?.info || {}
  const render = info.render || {}
  const memory = info.memory || {}
  const pos = Array.isArray(extra.pos) && extra.pos.length >= 3
    ? [Number(extra.pos[0]) || 0, Number(extra.pos[1]) || 0, Number(extra.pos[2]) || 0]
    : [0, 0, 0]

  return {
    fps: Number.isFinite(extra.fps) ? Math.round(extra.fps * 10) / 10 : 0,
    frameMs: Number.isFinite(extra.frameMs) ? Math.round(extra.frameMs * 100) / 100 : 0,
    calls: Number.isFinite(extra.calls) ? extra.calls : (render.calls ?? 0),
    tris: Number.isFinite(extra.tris) ? extra.tris : (render.triangles ?? 0),
    geoms: memory.geometries ?? 0,
    textures: memory.textures ?? 0,
    programs: Array.isArray(info.programs) ? info.programs.length : (info.programs ?? 0),
    cacheEntries: extra.cacheEntries ?? 0,
    islandId: Number.isFinite(extra.islandId) ? extra.islandId : 0,
    pos,
    history: Array.isArray(extra.history) ? extra.history.slice() : []
  }
}
