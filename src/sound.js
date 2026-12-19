// Procedural Web Audio synthesizer: physically shaped ocean waves, resonant
// liquid water bubbles, anti-masking EQ, dynamic music ducking, and 6-bus mixer.
import { BLOSSOM_POND, ORCHARD_POND, CAMPFIRE_SITES, FALLS, waterLevelAt } from './island.js'
import { SEA_STACKS } from './world/layout.js'
const { sin, cos, min, max, pow, random, PI } = Math
const hz = (key) => 440 * 2 ** ((key - 69) / 12)
const clamp01 = (v) => min(1, max(0, v))
const smoothstep = (x, edge0, edge1) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

const DUCK_LINEAR = 10 ** (-2.5 / 20) // -2.5 dB dynamic bed ducking under melodies
const OCEAN_RADII = [4, 10, 17, 25, 34]
const SHORE_ANGLES = Array.from({ length: 8 }, (_, i) => [cos((i * PI) / 4), sin((i * PI) / 4)])
const BUBBLE_BANDS = [
  [580, 5.6],
  [890, 6.2],
  [1280, 6.8],
  [1720, 7.4]
]
export const CASCADES = [...FALLS, { x: -170, z: -136, top: 23.36, endX: -170, endZ: -136, bottom: 17.44 }]
const BROOKS = [...[BLOSSOM_POND, ORCHARD_POND].map((p) => ({ ...p, y: p.waterY })), { x: -161, z: -136, y: 17.3 }]
const WETLANDS = [...BROOKS, { x: 106, y: 0, z: 88 }]
const CRYSTAL = [{ x: -57, y: 6.48, z: 0 }]
const HARBORS = [
  { x: 104, y: 9, z: 80 },
  { x: 138, y: 7, z: 92 },
  { x: 65, y: 12, z: -17 },
  { x: -48, y: 13, z: 52 },
  { x: -118, y: 8, z: 134 },
  { x: -188, y: 12, z: 210 },
  { x: -107, y: 14, z: 268 },
  { x: -1, y: 9, z: 217 }
]
const CHIMES = [
  { x: 154, y: 14, z: -40, stone: true },
  { x: 170, y: 13, z: -46, stone: true },
  { x: 206, y: 27, z: -86, stone: true },
  { x: -68, y: 25, z: -148 },
  { x: -45, y: 45, z: -258 }
]

// Camera right is (cos(yaw), 0, sin(yaw)). Use a soft center to avoid a
// hard pan when walking through a source. For falls, listen to the nearest
// point along the full cascade, from the lip down to the plunge pool.
export function sourceMix(position, yaw, sources, radius) {
  if (!position) return null
  let best = radius ** 2,
    site,
    side
  for (const source of sources) {
    let x = source.x - position.x
    let y = (source.y ?? source.top ?? 0) - position.y
    let z = source.z - position.z
    if (source.endX !== undefined) {
      const dx = source.endX - source.x,
        dy = source.bottom - source.top,
        dz = source.endZ - source.z
      const u = clamp01(-(dx * x + dy * y + dz * z) / max(0.01, dx * dx + dy * dy + dz * dz))
      x += u * dx
      y += u * dy
      z += u * dz
    }
    const distance = x * x + y * y + z * z
    if (distance >= best) continue
    best = distance
    site = source
    side = (x * cos(yaw) + z * sin(yaw)) / Math.sqrt(distance + 9)
  }
  return site ? { site, side: 0.82 * side, gain: 1 - smoothstep(Math.sqrt(best), 2.5, radius) } : null
}

export const AUDIO_DEFAULTS = {
  master: 0.8,
  music: 0.8,
  ocean: 0.35,
  water: 0.65,
  wind: 0.4,
  sfx: 0.75
}

// Compute calm shoreline proximity [0, 1] using radial horizontal distance
// and player elevation so inland meadows and Sunward Hill stay serene.
export function shoreProximity(position, heightFn, seaOnly=false) {
  if (!position) return 0
  const x = position.x ?? 0
  const y = position.y ?? 0
  const z = position.z ?? 0
  if (!seaOnly && waterLevelAt(x, z) > 0) return 0
  const elev = 1 - smoothstep(y, 1.0, 11.5)
  if (elev <= 0) return 0
  if (typeof heightFn !== 'function') return elev
  const centerH = heightFn(x, z)
  if (centerH <= 0.35) return elev
  let minDist = Infinity
  for (const [dx, dz] of SHORE_ANGLES) {
    let prevR = 0
    let prevH = centerH
    for (const r of OCEAN_RADII) {
      const h = heightFn(x + dx * r, z + dz * r)
      if (h <= 0.35) {
        const span = max(0.0001, prevH - h)
        const d = prevR + ((r - prevR) * (prevH - 0.35)) / span
        if (d < minDist) minDist = d
        break
      }
      prevR = r
      prevH = h
    }
  }
  const horiz = Number.isFinite(minDist) ? 1 - smoothstep(minDist, 4, 32) : 0
  return horiz * elev
}

// Asymmetric breaking-wave cycle: calm trough -> warm low swell -> brief stereo crest -> recede.
export function oceanWaveEnvelope(time, shoreFactor) {
  const p1 = 2 * PI * 0.085 * time
  const p2 = 2 * PI * 0.11 * time + 1.45
  const crestL = pow(max(0, sin(p1)), 3.2)
  const crestR = pow(max(0, sin(p2)), 3.2)
  const body =
    0.5 * (pow(max(0, sin(p1 - 0.35)), 1.6) + pow(max(0, sin(p2 - 0.35)), 1.6)) * 0.72 + 0.28 * max(crestL, crestR)
  const swell = shoreFactor * (0.025 + 0.19 * body)
  const surfL = shoreFactor * 0.125 * crestL
  const surfR = shoreFactor * 0.125 * crestR
  const freqL = 950 + 600 * crestL
  const freqR = 950 + 600 * crestR
  return { crestL, crestR, swell, surfL, surfR, freqL, freqR }
}

// A repeating eight-bar miniature in D, with spaces for the island sounds.
// The lower voices overlap as the higher ones are plucked.
const score = [
  [
    [38, 45, 54, 61],
    [74, null, 81, 76]
  ],
  [
    [47, 54, 62, 66],
    [78, null, null, 73]
  ],
  [
    [43, 50, 59, 62],
    [71, 69, 74, null]
  ],
  [
    [45, 52, 59, 64],
    [76, null, null, null]
  ],
  [
    [42, 49, 57, 64],
    [78, null, 81, 85]
  ],
  [
    [47, 54, 62, 66],
    [83, null, 78, 76]
  ],
  [
    [43, 50, 57, 62],
    [74, null, 71, 69]
  ],
  [
    [45, 52, 57, 64],
    [73, null, 76, 81]
  ]
]

export function createSound() {
  let sites, silent=[]
  const local=(name,fallback)=>sites ? sites[name]??silent : fallback
  let ctx,
    output,
    limiter,
    masterShelf,
    master,
    hall,
    orchestra,
    air,
    oceanBus,
    oceanDuck,
    oceanNotch,
    swellGain,
    surfGainL,
    surfGainR,
    surfFilterL,
    surfFilterR,
    waterBus,
    waterFilter,
    cascade,
    cascadePan,
    cascadeFilter,
    underwaterGain,
    windBus,
    windDuck,
    windNotch,
    windCap,
    windBand,
    wind,
    sail,
    sailFilter,
    natureBus,
    sfxBus,
    sfxHallBus,
    noise,
    brownNoise,
    pinkNoise,
    strings
  const channels = { ...AUDIO_DEFAULTS }
  let musicOn = true,
    paused = false,
    muted = false,
    lastShard = null
  let nextCall = 0,
    nextBar = 0,
    bar = 0,
    nextStep = 0,
    duckUntil = 0
  let lastUpdate = -1,
    lastLanding = 0,
    stride = 0,
    nextCrackle = 0,
    nextChime = 0,
    nextLapping = 0,
    nextFrog = 0,
    nextHum = 0
  let listener,
    facing = 0,
    mist,
    mistPan,
    alpineWind,
    surfHush

  function ramp(param, value, tau, now = ctx?.currentTime ?? 0) {
    param.cancelScheduledValues?.(now)
    param.setTargetAtTime(value, now, tau)
  }
  function gain(target, volume) {
    const g = ctx.createGain()
    g.gain.value = volume
    g.connect(target)
    return g
  }
  function pan(target, x) {
    if (!ctx.createStereoPanner) return target
    const p = ctx.createStereoPanner()
    p.pan.value = x
    p.connect(target)
    return p
  }
  function filter(target, type, frequency, q, filterGain = 0) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = frequency
    if (q !== undefined) f.Q.value = q
    if (filterGain && f.gain) f.gain.value = filterGain
    f.connect(target)
    return f
  }
  function seamlessLoop(buf, fadeSeconds) {
    const n = buf.length
    const fade = min(Math.floor(ctx.sampleRate * fadeSeconds), Math.floor(n / 4))
    if (fade <= 0) return buf
    for (let i = 0; i < buf.numberOfChannels; i++) {
      const ch = buf.getChannelData(i)
      for (let j = 0; j < fade; j++) {
        const w = 0.5 - 0.5 * cos((PI * j) / fade)
        ch[j] = ch[j] * w + ch[n - fade + j] * (1 - w)
      }
    }
    return buf
  }
  function normalizeBuffer(buf, targetRms) {
    const n = buf.length
    for (let i = 0; i < buf.numberOfChannels; i++) {
      const ch = buf.getChannelData(i)
      let mean = 0,
        sq = 0
      for (let j = 0; j < n; j++) mean += ch[j]
      mean /= n
      for (let j = 0; j < n; j++) {
        ch[j] -= mean
        sq += ch[j] * ch[j]
      }
      const norm = targetRms / max(0.001, Math.sqrt(sq / n))
      for (let j = 0; j < n; j++) ch[j] = max(-0.95, min(0.95, ch[j] * norm))
    }
    return buf
  }
  function randomBuffer(seconds, decay) {
    const buf = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    for (let i = 0; i < 2; i++) {
      const ch = buf.getChannelData(i)
      for (let j = 0; j < ch.length; j++) ch[j] = (2 * random() - 1) * (decay ? (1 - j / ch.length) ** decay : 1)
    }
    return decay ? buf : seamlessLoop(buf, 0.08)
  }
  function makeBrownBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let i = 0; i < 2; i++) {
      const ch = buf.getChannelData(i)
      let acc = 0
      for (let j = 0; j < len; j++) {
        acc = acc * 0.988 + (2 * random() - 1) * 0.12
        ch[j] = acc
      }
    }
    return seamlessLoop(normalizeBuffer(buf, 0.28), 0.25)
  }
  function makePinkBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let i = 0; i < 2; i++) {
      const ch = buf.getChannelData(i)
      let b0 = 0,
        b1 = 0,
        b2 = 0
      for (let j = 0; j < len; j++) {
        const w = 2 * random() - 1
        b0 = 0.997 * b0 + w * 0.029
        b1 = 0.985 * b1 + w * 0.032
        b2 = 0.95 * b2 + w * 0.048
        ch[j] = b0 + b1 + b2 + w * 0.08
      }
    }
    return seamlessLoop(normalizeBuffer(buf, 0.26), 0.2)
  }
  function hiss(target, time, duration, buffer = noise, rate = 0.8 + 0.3 * random()) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    source.loop = true
    source.connect(target)
    source.start(time, random() * buffer.duration)
    if (duration) source.stop(time + duration + 0.015)
  }
  function envelope(target, start, attack, length, peak) {
    const g = gain(target, 0)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(peak, start + attack)
    g.gain.exponentialRampToValueAtTime(0.00001, start + length)
    return g
  }
  function tone(target, time, duration, start, end, wave) {
    const o = ctx.createOscillator()
    if (wave) o.setPeriodicWave(wave)
    o.frequency.setValueAtTime(start, time)
    if (end !== start) o.frequency.exponentialRampToValueAtTime(end, time + duration)
    o.connect(target)
    o.start(time)
    o.stop(time + duration + 0.012)
    return o
  }
  function triggerDuck(until, now = ctx?.currentTime ?? 0) {
    if (!ctx || !musicOn) return
    duckUntil = max(duckUntil, until)
    ramp(oceanDuck.gain, DUCK_LINEAR, 0.25, now)
    ramp(windDuck.gain, DUCK_LINEAR, 0.25, now)
  }

  function start() {
    const Audio = globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext
    if (!Audio) return
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()?.catch?.(() => {})
      return
    }
    try {
      ctx = new Audio()
    } catch {
      return
    }
    ctx.resume()?.catch?.(() => {})
    const now = ctx.currentTime

    // Master bus conditioning: warm -2.5 dB high-shelf above 5.5 kHz -> soft limiter -> destination.
    limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 10
    limiter.ratio.value = 6
    limiter.attack.value = 0.004
    limiter.release.value = 0.16
    limiter.connect(ctx.destination)

    masterShelf = filter(limiter, 'highshelf', 5500, 0.7, -2.5)
    master = gain(masterShelf, 0)
    ramp(master.gain, muted ? 0 : channels.master, 0.23, now)

    output = ctx.createDynamicsCompressor()
    output.threshold.value = -16
    output.ratio.value = 3.2
    output.knee.value = 12
    output.connect(master)

    noise = randomBuffer(3.7, 0)
    brownNoise = makeBrownBuffer(6.4)
    pinkNoise = makePinkBuffer(5.7)

    const room = ctx.createConvolver()
    room.buffer = randomBuffer(2.35, 3)
    room.connect(gain(output, 0.34))
    hall = gain(output, 0.92)
    hall.connect(room)

    orchestra = gain(hall, musicOn ? channels.music : 0)
    sfxHallBus = gain(hall, channels.sfx)
    sfxBus = gain(output, channels.sfx)

    air = gain(output, 1)

    // 1) Ocean Waves Bus: -4 dB @ 380 Hz anti-masking notch + dynamic music ducking.
    oceanBus = gain(air, channels.ocean)
    oceanDuck = gain(oceanBus, 1)
    oceanNotch = filter(oceanDuck, 'peaking', 380, 1.4, -4)

    swellGain = gain(oceanNotch, 0)
    hiss(filter(swellGain, 'lowpass', 220, 0.65), now, 0, brownNoise, 0.9)

    surfGainL = gain(pan(oceanNotch, -0.25), 0)
    surfFilterL = filter(surfGainL, 'bandpass', 1150, 1.4)
    hiss(filter(surfFilterL, 'lowpass', 2600, 0.7), now, 0, pinkNoise, 0.94)

    surfGainR = gain(pan(oceanNotch, 0.25), 0)
    surfFilterR = filter(surfGainR, 'bandpass', 1150, 1.4)
    hiss(filter(surfFilterR, 'lowpass', 2600, 0.7), now, 0, pinkNoise, 1.03)

    // 2) Clear Water & Splashes Bus: 240 Hz underwater lowpass + subtle current shimmer.
    waterBus = gain(air, channels.water)
    waterFilter = filter(waterBus, 'lowpass', 18000, 0.7)
    underwaterGain = gain(waterBus, 0)
    hiss(filter(underwaterGain, 'bandpass', 165, 1.1), now, 0, brownNoise, 0.88)

    // 3) Wind & Ambience Bus: -4 dB @ 380 Hz notch, airy 320-680 Hz bandpass, <1200 Hz cap, + ducking.
    windBus = gain(air, channels.wind)
    windDuck = gain(windBus, 1)
    windNotch = filter(windDuck, 'peaking', 380, 1.4, -4)
    windCap = filter(windNotch, 'lowpass', 1150, 0.7)
    natureBus = gain(hall, channels.wind)
    wind = gain(windCap, 0)
    windBand = filter(wind, 'bandpass', 460, 0.9)
    hiss(windBand, now, 0, pinkNoise, 0.96)

    sail = gain(windCap, 0)
    sailFilter = filter(sail, 'bandpass', 440, 0.95)
    hiss(sailFilter, now, 0, pinkNoise, 1.02)

    // Two slow, decorrelated layers reuse the existing noise buffers.
    // Roll off the spray and carve space for the pitched chimes and score.
    cascadePan = pan(waterFilter, 0)
    cascade = gain(cascadePan, 0)
    const cascadeEQ = filter(cascade, 'peaking', 410, 1.1, -3.5)
    cascadeFilter = filter(cascadeEQ, 'lowpass', 530, 0.66)
    hiss(filter(cascadeFilter, 'bandpass', 195, 0.78), now, 0, brownNoise, 0.73)
    hiss(filter(cascadeFilter, 'bandpass', 890, 0.82), now, 0, pinkNoise, 0.79)

    mistPan = pan(waterFilter, 0)
    mist = gain(mistPan, 0)
    hiss(filter(filter(mist, 'lowpass', 1120, 0.64), 'bandpass', 740, 0.8), now, 0, pinkNoise, 0.91)
    // Extra spatial layers attach strictly to existing windCap/oceanNotch buses
    // after mist so mixer gain indices stay stable.
    alpineWind = gain(windCap, 0)
    hiss(filter(alpineWind, 'bandpass', 720, 1.35), now, 0, pinkNoise, 1.08)
    surfHush = gain(oceanNotch, 0)
    hiss(filter(surfHush, 'lowpass', 360, 0.72), now, 0, brownNoise, 0.85)
    if (ctx.createDelay) {
      const echo = ctx.createDelay(1)
      echo.delayTime.value = 0.317
      orchestra.connect(echo)
      echo.connect(filter(gain(hall, 0.136), 'lowpass', 2380, 0.61))
    }
    strings = ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 0.85, 0.27, 0.125, 0.025, 0.012]))
    nextBar = now + 0.26
    nextCall = now + 3.8 + random() * 2
  }

  function applyMusic(now = ctx?.currentTime ?? 0) {
    if (!ctx) return
    ramp(orchestra.gain, musicOn ? channels.music * (paused ? 0.38 : 1) : 0, 0.16, now)
    if (!musicOn || !channels.music) {
      duckUntil = 0
      ramp(oceanDuck.gain, 1, 0.25, now)
      ramp(windDuck.gain, 1, 0.25, now)
    }
  }

  function setChannel(name, value) {
    if (!(name in channels)) return
    const v = clamp01(Number(value))
    if (!Number.isFinite(v)) return
    channels[name] = v
    if (!ctx) return
    const now = ctx.currentTime
    if (name === 'master') {
      ramp(master.gain, muted ? 0 : v, 0.045, now)
    } else if (name === 'music') {
      applyMusic(now)
    } else if (name === 'ocean') {
      ramp(oceanBus.gain, v, 0.05, now)
    } else if (name === 'water') {
      ramp(waterBus.gain, v, 0.05, now)
    } else if (name === 'wind') {
      ramp(windBus.gain, v, 0.05, now)
      ramp(natureBus.gain, v, 0.05, now)
    } else if (name === 'sfx') {
      ramp(sfxBus.gain, v, 0.05, now)
      ramp(sfxHallBus.gain, v, 0.05, now)
    }
  }

  function getChannels() {
    return { ...channels }
  }

  function resetChannels() {
    for (const [name, value] of Object.entries(AUDIO_DEFAULTS)) setChannel(name, value)
    return getChannels()
  }

  function setMuted(value) {
    muted = Boolean(value)
    if (ctx) ramp(master.gain, muted ? 0 : channels.master, 0.035)
  }

  function setMusic(value) {
    musicOn = Boolean(value)
    applyMusic()
  }

  function setPaused(value) {
    paused = Boolean(value)
    if (!ctx) return
    const now = ctx.currentTime
    ramp(air.gain, paused ? 0.24 : 1, 0.12, now)
    if (paused) ramp(sail.gain, 0, 0.08, now)
    applyMusic(now)
  }

  function bell(key, time, volume, length = 2, x = 0, target = sfxHallBus) {
    const f = hz(key)
    const g = pan(target, x)
    tone(envelope(g, time, 0.009, length, volume), time, length, f * 1.003, f)
    tone(envelope(g, time, 0.002, 0.44 * length, 0.32 * volume), time, 0.44 * length, f * 2.007, f * 2)
    tone(envelope(g, time, 0.002, 0.18 * length, 0.14 * volume), time, 0.18 * length, f * 3.015, f * 3.01)
  }

  function music(now, day, dusk) {
    if (now + 0.25 < nextBar) return
    const t = max(now + 0.025, nextBar),
      measure = 5.5 + 0.72 * (1 - day)
    const [chord, melody] = score[bar % score.length]
    for (let j = 0; j < chord.length; j++) {
      // Keep the same harmony through transitions, changing register at a bar line.
      const f = hz(chord[j] + (day < 0.35 && j === 3 ? -12 : dusk > 0.5 && j === 0 ? 12 : 0))
      const start = t + j * 0.135
      const g = gain(pan(orchestra, (j - 1.5) * 0.22), 0)
      g.gain.setValueAtTime(0, start)
      g.gain.linearRampToValueAtTime(0.038 - j * 0.005, start + 1.6)
      g.gain.linearRampToValueAtTime(0.019 - j * 0.003, start + 4.4)
      g.gain.exponentialRampToValueAtTime(0.00001, start + 8.5)
      tone(g, start, 8.5, f, f, strings)
      tone(gain(g, 0.52), start, 8.5, f * 1.005, f * 0.997, strings)
    }
    let hasMelody = false
    for (let i = 0; i < 4; i++) {
      if (melody[i] && (i === 0 || random() < 0.66)) {
        hasMelody = true
        const shift = bar % 16 >= 8 || day < 0.35 ? -12 : 0
        bell(
          melody[i] + shift,
          t + (i * measure) / 4,
          0.025 + 0.01 * day - 0.003 * i,
          3.65,
          0.42 * sin(i + bar),
          orchestra
        )
      }
    }
    if (hasMelody) triggerDuck(t + 4.2, now)
    bar++
    nextBar = t + measure
  }

  // A rising cry with a quavering fall. Gentle grove song by morning, cricket shimmer after dusk.
  function birds(now, day, position, yaw) {
    if (now < nextCall || sites?.enclosed) return
    const harbor = sourceMix(position, yaw, local('HARBORS',HARBORS), 51)
    const side = harbor?.side ?? random() * 1.4 - 0.7
    if (day > 0.35 && harbor) {
      const calls = 1 + Math.floor(random() * 3)
      for (let i = 0; i < calls; i++) {
        const t = now + i * 0.51,
          peak = (1160 + random() * 205) * (1 - 0.08 * i)
        const dest = pan(natureBus, side * (1 - 0.19 * i))
        const o = tone(envelope(dest, t, 0.082, 0.6, 0.025 * harbor.gain), t, 0.6, peak * 0.72, peak * 0.72, strings)
        o.frequency.linearRampToValueAtTime(peak, t + 0.082)
        o.frequency.linearRampToValueAtTime(peak * 0.92, t + 0.16)
        o.frequency.exponentialRampToValueAtTime(peak * 0.46, t + 0.48)
        tone(gain(o.frequency, 28), t, 0.61, 22, 8)
      }
      nextCall = now + 8 + random() * 11
    } else if (day > 0.45) {
      const dest = pan(natureBus, side)
      const root = 1480 + random() * 140
      const phrase = [[0, 0.19, 0.011, 1.0, 1.26], [0.22, 0.16, 0.009, 1.33, 1.18], [0.46, 0.24, 0.008, 1.5, 1.42]]
      for (const [offset, dur, vol, s0, s1] of phrase) {
        tone(envelope(dest, now + offset, 0.022, dur, vol), now + offset, dur, root * s0, root * s1)
      }
      nextCall = now + 7.5 + random() * 10
    } else if (day > 0.35) {
      const dest = pan(natureBus, side)
      tone(envelope(dest, now, 0.019, 0.24, 0.012), now, 0.24, 1580, 2240)
      tone(envelope(dest, now + 0.23, 0.019, 0.21, 0.009), now + 0.23, 0.21, 2120, 1860)
      nextCall = now + 9 + random() * 13
    } else {
      const dest = pan(natureBus, side)
      const pulse = 3 + Math.floor(random() * 2)
      for (let i = 0; i < pulse; i++) {
        const t = now + i * 0.088
        tone(envelope(dest, t, 0.014, 0.068, 0.0055), t, 0.068, 3780, 3960)
      }
      const echo = pan(natureBus, -side * 0.65)
      for (let i = 0; i < 3; i++) {
        const t = now + 0.34 + i * 0.095
        tone(envelope(echo, t, 0.014, 0.06, 0.0042), t, 0.062, 4120, 4280)
      }
      nextCall = now + 0.85 + random() * 2.2
    }
  }

  function localAmbience(now, time, position, yaw, daylight) {
    if (position && now >= nextLapping && channels.water) {
      const near = sourceMix(position, yaw, local('BROOKS',BROOKS), 30)
      nextLapping = now + 0.55 + random() * 1.6
      if (near) {
        waterRipples(now, 0.21 * near.gain, 3, near.side)
        brush(now, 370, 0.49, 0.045 * near.gain, near.side, waterFilter, brownNoise)
      }
    }
    if (position && daylight < 0.42 && now >= nextFrog && channels.wind) {
      const frog = sourceMix(position, yaw, local('WETLANDS',WETLANDS), 34)
      nextFrog = now + (frog ? 5 + random() * 7 : 0.7)
      if (frog) {
        const bank = pan(natureBus, frog.side)
        for (let i = 0; i < 3; i++) {
          const at = now + 0.107 * i
          tone(envelope(bank, at, 0.022, 0.096, 0.019 * frog.gain), at, 0.096, 314 - i * 17, 185, strings)
        }
      }
    }
    if (position && channels.sfx && now >= nextHum) {
      const crystal = sourceMix(position, yaw, local('CRYSTAL',CRYSTAL), 9)
      nextHum = now + (crystal ? 1.93 : 0.35)
      if (crystal) {
        const glow = pan(sfxHallBus, crystal.side)
        for (const pitch of [293.66, 440.2, 587.96]) {
          tone(envelope(glow, now, 0.83, 2.8, 0.009 * crystal.gain), now, 2.8, pitch, pitch * 1.002)
        }
      }
    }
    const falls = sourceMix(position, yaw, local('CASCADES',CASCADES), 42)
    if (falls || cascade.gain.value > 0.0001) {
      const amount = falls?.gain ?? 0
      ramp(cascade.gain, amount * (0.21 + 0.016 * sin(time * 1.33)), 0.22, now)
      ramp(cascadeFilter.frequency, 900 + 480 * amount, 0.26, now)
      ramp(mist.gain, amount * 0.052 * (0.93 + 0.07 * sin(time * 0.86)), 0.3, now)
      if (mistPan.pan) ramp(mistPan.pan, (falls?.side ?? 0) * 0.57 - 0.13, 0.27, now)
      if (cascadePan.pan) ramp(cascadePan.pan, falls?.side ?? 0, 0.15, now)
    }
    if (now < nextChime || !channels.wind) return
    const chime = sourceMix(position, yaw, local('CHIMES',CHIMES), 29)
    if (!chime) return
    nextChime = now + 7 + random() * 6
    const stone = chime.site.stone
    const dest = pan(natureBus, chime.side)
    const root = stone ? 74 : 62
    for (let j = 0; j < 3; j++) {
      const at = now + j * (0.18 + 0.09 * random())
      const length = stone ? 2.45 : 0.49
      const f = hz(root + [0, 7, 4][j])
      const peak = (0.035 - j * 0.005) * chime.gain
      tone(envelope(dest, at, 0.009, length, peak), at, length, f * 1.008, f)
      const partial = f * (stone ? 2.72 : 1.92)
      tone(envelope(dest, at, 0.004, length * 0.4, peak * 0.27), at, length * 0.4, partial, partial)
      if (!stone) brush(at, 680, 0.066, 0.042 * chime.gain, chime.side, natureBus)
    }
  }

  function brush(t, f, length, volume, x = 0, target = sfxBus, buffer = pinkNoise) {
    const pulse = envelope(pan(target, x), t, 0.012, length, volume)
    hiss(filter(pulse, 'bandpass', f, 0.9), t, length, buffer)
  }

  // Resonant liquid bubble & ripple synthesis: 4 parallel high-Q bandpass
  // filters (580, 890, 1280, 1720 Hz, Q 5.6-7.4) with staggered droplet chirps.
  function waterRipples(t, volume, count = 4, center = 0) {
    for (let j = 0; j < count; j++) {
      const [freq, q] = BUBBLE_BANDS[j % BUBBLE_BANDS.length]
      const at = t + j * 0.042 + random() * 0.025
      const len = 0.055 + random() * 0.045
      const side = (j % 2 === 0 ? -1 : 1) * (0.12 + random() * 0.28)
      const dest = pan(waterFilter, center + side * (1 - Math.abs(center)))
      const bp = filter(envelope(dest, at, 0.004, len, (0.12 + random() * 0.05) * volume), 'bandpass', freq, q)
      hiss(bp, at, len, pinkNoise, 0.9 + 0.2 * random())
      tone(envelope(dest, at, 0.003, len * 0.9, 0.018 * volume), at, len * 0.9, freq * 0.88, freq * 1.32)
    }
  }

  function splash(t, volume) {
    waterRipples(t, volume, 4)
    if (volume > 0.55) waterRipples(t + 0.09, volume * 0.72, 4)
  }

  function jump() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    brush(t, 520, 0.26, 0.15)
    tone(envelope(sfxBus, t, 0.021, 0.21, 0.064), t, 0.21, 110, 234)
  }
  function glide() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    brush(t, 360, 0.72, 0.22)
    brush(t + 0.095, 620, 0.64, 0.11)
    bell(81, t + 0.15, 0.038, 1.4)
  }
  function land(wet) {
    if (!ctx || muted) return
    const t = ctx.currentTime
    if (t < lastLanding + 0.18) return
    lastLanding = t
    nextStep = t + 0.16
    if (wet) return splash(t, 0.95)
    brush(t, 440, 0.25, 0.28)
    brush(t + 0.012, 1850, 0.13, 0.06)
    tone(envelope(sfxBus, t, 0.008, 0.21, 0.17), t, 0.21, 133, 49)
  }
  function collect(count = 1) {
    if (!ctx || muted) return
    const key = [69, 71, 74, 76, 78, 81, 86][(max(1, count) - 1) % 7],
      t = ctx.currentTime
    triggerDuck(t + 3.0, t)
    bell(key - 12, t, 0.14)
    bell(key - 5, t + 0.085, 0.1)
    bell(key, t + 0.185, 0.14, 2.8)
    bell(key + 12, t + 0.24, 0.043, 1.7)
  }
  function win() {
    if (!ctx || muted) return
    const t = ctx.currentTime + 0.076
    triggerDuck(t + 5.0, ctx.currentTime)
    ;[50, 57, 62, 66, 69, 74, 76, 78, 81, 86].forEach((key, i) => {
      bell(key, t + i * 0.133, 0.145 - i * 0.007, 5.8, 0.38 * sin(i))
    })
    bar = 0
    nextBar = t + 3.25
  }

  // A low answering horn lands on the frame the beacon catches fire.
  function ignite() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    triggerDuck(t + 4.5, t)
    brush(t, 310, 1.42, 0.22)
    brush(t + 0.035, 1650, 0.78, 0.075)
    for (const [note, side] of [
      [38, -0.22],
      [45, 0.22],
      [54, 0]
    ]) {
      const g = envelope(pan(sfxHallBus, side), t, 0.32, 4.8, 0.068)
      tone(g, t, 4.8, hz(note) * 0.992, hz(note), strings)
    }
    bell(86, t + 0.07, 0.089, 3.2)
    nextCall = t + 5
  }

  function shimmer(t, p, yaw, shard) {
    if (!shard) {
      lastShard = null
      return
    }
    const dx = shard.x - p.x,
      dz = shard.z - p.z
    const distance = Math.hypot(dx, dz, shard.y - p.y)
    if (distance > 20) lastShard = null
    if (lastShard === shard || distance >= 15 || distance < 4) return
    lastShard = shard
    const side = (dx * Math.cos(yaw) + dz * sin(yaw)) / distance
    bell(86, t, 0.028, 1.75, 0.78 * side)
    bell(93, t + 0.14, 0.016, 1.45, 0.68 * side)
  }

  function cast(index, pos) {
    if (!ctx || muted || paused || !channels.sfx) return
    const src=sourceMix(listener||pos,facing,[pos],34)
    if(!src)return
    const now=ctx.currentTime, x=src.side, v=src.gain
    const chords=[[86,93],[50,57,74],[62,69,78,81],[71,78],[66,73,81],[50,57,62,69,76,81,86]]
    chords[index].forEach((key,i)=>bell(key,now+i*(index===5?.117:.068),v*.057,1.18+i*.15,x))
    const electric=(at,volume)=>{
      brush(at,1290,.11,.22*volume,x)
      brush(at+.052,380,.22,.31*volume,x)
      tone(envelope(pan(sfxBus,x),at,.008,.32,.1*volume),at,.32,351,64)
    }
    if(index===0||index===4)electric(now,v*.75)
    if(index===3)for(let i=0;i<6;i++)electric(now+.75*i,v*.46)
    if(index===1||index===5){
      const at=now+(index===5?.88:.28)
      electric(at,v)
      brush(at,164,.87,.62*v,x,sfxBus,brownNoise)
      tone(envelope(pan(sfxHallBus,x),at,.016,.94,.2*v),at,.94,112,39)
    }
  }
  function select() {
    if (ctx && !muted) {
      bell(81, ctx.currentTime, 0.045, 0.54)
      bell(88, ctx.currentTime + 0.044, 0.014, 0.41, 0.12)
    }
  }

  function teleport() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    bell(74, t, 0.055, 1.05, -0.18)
    bell(81, t + 0.065, 0.062, 1.25, 0.18)
  }

  // Gentle crackling ember pops only when near campfire hearths.
  function hearthCrackle(now, position, yaw) {
    if (!position || now < nextCrackle) return
    const hearth = sourceMix(position, yaw, local('CAMPFIRE_SITES',CAMPFIRE_SITES), 14)
    if (!hearth || hearth.gain <= 0.02) return
    nextCrackle = now + 0.14 + random() * 0.36
    const side = hearth.side + (random() - 0.5) * 0.17
    const popFreq = 920 + random() * 720
    const len = 0.025 + random() * 0.032
    const dest = pan(sfxBus, side)
    hiss(filter(envelope(dest, now, 0.002, len, 0.085 * hearth.gain), 'bandpass', popFreq, 3.2), now, len, pinkNoise)
  }

  function update(time, daylight, motor, yaw, shard, footing, heightFn, dusk = 0) {
    if (!ctx || muted || paused) return
    const now = ctx.currentTime
    const { speed, grounded, swimming, gliding, position } = motor || {}
    listener = position
    facing = yaw
    if (now > lastUpdate + 0.07) {
      lastUpdate = now
      const shore = sites?.enclosed ? 0 : shoreProximity(position, heightFn,!!sites)
      const submerged = Boolean(swimming || (position && position.y < (sites?0:waterLevelAt(position.x, position.z)) - 0.25))
      const sheltered = sites ? (sourceMix(position||{x:0,z:0},facing,sites.HARBORS||silent,54)?.gain||0) : position ? 1 - smoothstep(Math.hypot(position.x - 106, position.z - 98), 26, 65) : 0
      const wave = oceanWaveEnvelope(time, shore * (1 - 0.44 * sheltered))
      if(sites?.enclosed)wave.swell=wave.surfL=wave.surfR=0

      ramp(swellGain.gain, wave.swell, 0.28, now)
      ramp(surfGainL.gain, wave.surfL * (1 - 0.32 * sheltered), 0.22, now)
      ramp(surfGainR.gain, wave.surfR, 0.22, now)
      ramp(surfFilterL.frequency, wave.freqL, 0.25, now)
      ramp(surfFilterR.frequency, wave.freqR, 0.25, now)

      ramp(waterFilter.frequency, submerged ? 240 : 18000, submerged ? 0.14 : 0.2, now)
      ramp(underwaterGain.gain, submerged ? 0.045 : 0, 0.2, now)

      const gust = 0.5 + 0.26 * sin(0.42 * time) + 0.24 * sin(0.76 * time)
      const breezeGain = (0.02 + 0.035 * gust) * (0.45 + 0.55 * (1 - shore))
      ramp(wind.gain, breezeGain, 0.45, now)
      ramp(windBand.frequency, 320 + 360 * gust, 0.45, now)

      const alpine = !sites?.enclosed && position && position.y > 9 ? smoothstep(position.y, 9, 26) : 0
      ramp(alpineWind.gain, alpine * (0.018 + 0.016 * gust), 0.55, now)

      const stackNear = !sites?.enclosed && position
        ? (sourceMix(position, yaw, local('SEA_STACKS', SEA_STACKS), 48)?.gain ?? 0)
        : 0
      const openSea = !sites?.enclosed && position && typeof heightFn === 'function' && position.y < 6
        ? smoothstep(-heightFn(position.x, position.z), 2.5, 16)
        : 0
      const hushLevel = sites?.enclosed ? 0 : max(stackNear * 0.065, openSea * 0.042) * (0.78 + 0.22 * sin(0.19 * time))
      ramp(surfHush.gain, hushLevel, 0.65, now)

      const rush = gliding || motor?.flying ? min(1, speed / 11.8) : 0
      const flutter = 0.88 + 0.09 * sin(11 * time) + 0.03 * sin(21 * time)
      ramp(sail.gain, rush * 0.11 * flutter, 0.12, now)
      ramp(sailFilter.frequency, 340 + 300 * rush * flutter, 0.15, now)

      if (duckUntil && now > duckUntil) {
        duckUntil = 0
        ramp(oceanDuck.gain, 1, 0.35, now)
        ramp(windDuck.gain, 1, 0.35, now)
      }

      if (motor && speed > 0.8) shimmer(now, position, yaw, shard)
      localAmbience(now, time, position, yaw, daylight)
      if (motor && channels.sfx) hearthCrackle(now, position, yaw)
      if (musicOn && channels.music) music(now, daylight, dusk)
      if (motor && channels.wind) birds(now, daylight, position, yaw)
    }
    if (speed > 0.7 && (grounded || swimming) && now > nextStep) {
      const pace = min(1, speed / 8)
      nextStep = now + (swimming ? 0.67 : PI / (6 + speed * 1.6))
      playSurfaceStep(swimming ? 'water' : footing(position), position, pace)
    }
  }
  function playFishSplash(pos) {
    if (!ctx || muted || paused || !channels.water || !listener) return
    const fish = sourceMix(listener, facing, [pos], 23)
    if (!fish) return
    const t = ctx.currentTime
    const dest = pan(waterFilter, fish.side)
    tone(envelope(dest, t, 0.005, 0.19, 0.063 * fish.gain), t, 0.19, 486, 161)
    waterRipples(t + 0.037, 0.46 * fish.gain, 3, fish.side)
  }
  function playSurfaceStep(surface, pos, pace = 0.5) {
    if (!ctx || muted || paused) return
    const source = sourceMix(listener || pos, facing, [pos], 14)
    if (!source) return
    const now = ctx.currentTime
    const side = source.side + (++stride % 2 === 0 ? 0.12 : -0.12)
    if (surface === 'water' || pos.y < (sites?0:waterLevelAt(pos.x, pos.z))) {
      if (channels.water) waterRipples(now, (0.32 + 0.15 * pace) * source.gain, 4, source.side)
      return
    }
    if (!channels.sfx) return
    const grass = surface === 'grass',
      stone = surface === 'stone',
      sand = surface === 'sand',
      wood = surface === 'wood'
    const dest = pan(sfxBus, side)
    const volume = (0.049 + pace * 0.027) * source.gain
    brush(
      now,
      (stone ? 650 : wood ? 420 : 300) + random() * 170,
      stone ? 0.08 : 0.13,
      (0.14 + pace * 0.065) * source.gain,
      side
    )
    brush(
      now + 0.024,
      (grass ? 1940 : wood ? 840 : 1280) + random() * 370,
      grass || sand ? 0.17 : 0.1,
      (grass ? 0.064 : 0.03) * source.gain,
      side
    )
    tone(
      envelope(dest, now, 0.004, 0.12, volume * (grass ? 0.72 : sand ? 0.54 : 1)),
      now,
      0.12,
      (stone ? 216 : wood ? 164 : 127) + random() * 30,
      wood ? 133 : 58
    )
    if (wood || stone) {
      const f = (wood ? 319 : 925) + random() * 27
      tone(envelope(dest, now, 0.002, wood ? 0.17 : 0.067, volume * 0.39), now, 0.18, f, f * 0.94)
    }
  }
  return {
    start,
    cast,
    setSites(layout) { sites=layout },
    playSurfaceStep,
    playFishSplash,
    setMuted,
    setPaused,
    setMusic,
    setChannel,
    getChannels,
    resetChannels,
    update,
    jump,
    glide,
    land,
    collect,
    win,
    ignite,
    select,
    teleport
  }
}
