// Procedural Web Audio synthesizer: physically shaped ocean waves, resonant
// liquid water bubbles, anti-masking EQ, dynamic music ducking, and 6-bus mixer.
import { CAMPFIRE_SITES } from './island.js'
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
export function shoreProximity(position, heightFn) {
  if (!position) return 0
  const x = position.x ?? 0
  const y = position.y ?? 0
  const z = position.z ?? 0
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
    0.5 * (pow(max(0, sin(p1 - 0.35)), 1.6) + pow(max(0, sin(p2 - 0.35)), 1.6)) * 0.72 +
    0.28 * max(crestL, crestR)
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
    nextCrackle = 0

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
      for (let j = 0; j < ch.length; j++)
        ch[j] = (2 * random() - 1) * (decay ? (1 - j / ch.length) ** decay : 1)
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
    const Audio = window.AudioContext || window.webkitAudioContext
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

    strings = ctx.createPeriodicWave(
      new Float32Array(6),
      new Float32Array([0, 0.85, 0.27, 0.125, 0.025, 0.012])
    )
    nextBar = now + 0.26
    nextCall = now + 3.8 + random() * 2
  }

  function applyMusic(now = ctx?.currentTime ?? 0) {
    if (!ctx) return
    ramp(orchestra.gain, musicOn ? channels.music * (paused ? 0.38 : 1) : 0, 0.16, now)
    if (!musicOn) {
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

  function music(now, day) {
    if (now + 0.25 < nextBar) return
    const t = max(now + 0.025, nextBar),
      measure = 5.5
    const [chord, melody] = score[bar % score.length]
    for (let j = 0; j < chord.length; j++) {
      const f = hz(chord[j])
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
          0.035 - 0.003 * i,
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

  // A rising cry with a quavering fall. Shorter calls at night.
  function birds(now, day) {
    if (now < nextCall) return
    const side = random() * 1.6 - 0.8
    if (day > 0.35) {
      const calls = 1 + Math.floor(random() * 3)
      for (let i = 0; i < calls; i++) {
        const t = now + i * 0.51,
          peak = (1160 + random() * 205) * (1 - 0.08 * i)
        const dest = pan(natureBus, side * (1 - 0.19 * i))
        const o = tone(envelope(dest, t, 0.082, 0.6, 0.018), t, 0.6, peak * 0.72, peak * 0.72, strings)
        o.frequency.linearRampToValueAtTime(peak, t + 0.082)
        o.frequency.linearRampToValueAtTime(peak * 0.92, t + 0.16)
        o.frequency.exponentialRampToValueAtTime(peak * 0.46, t + 0.48)
        tone(gain(o.frequency, 28), t, 0.61, 22, 8)
      }
      nextCall = now + 11 + random() * 17
    } else {
      const dest = pan(natureBus, side)
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.083
        tone(envelope(dest, t, 0.013, 0.064, 0.006), t, 0.065, 3830, 3990)
      }
      nextCall = now + 0.72 + random() * 2.5
    }
  }

  function brush(t, f, length, volume, x = 0, target = sfxBus, buffer = pinkNoise) {
    const pulse = envelope(pan(target, x), t, 0.012, length, volume)
    hiss(filter(pulse, 'bandpass', f, 0.9), t, length, buffer)
  }

  // Resonant liquid bubble & ripple synthesis: 4 parallel high-Q bandpass
  // filters (580, 890, 1280, 1720 Hz, Q 5.6-7.4) with staggered droplet chirps.
  function waterRipples(t, volume, count = 4) {
    for (let j = 0; j < count; j++) {
      const [freq, q] = BUBBLE_BANDS[j % BUBBLE_BANDS.length]
      const at = t + j * 0.042 + random() * 0.025
      const len = 0.055 + random() * 0.045
      const side = (j % 2 === 0 ? -1 : 1) * (0.12 + random() * 0.28)
      const dest = pan(waterFilter, side)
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

  function select() {
    if (ctx && !muted) bell(81, ctx.currentTime, 0.065, 0.52)
  }

  function teleport() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    bell(74, t, 0.055, 1.05, -0.18)
    bell(81, t + 0.065, 0.062, 1.25, 0.18)
  }

  // Gentle crackling ember pops only when near campfire hearths.
  function hearthCrackle(now, position) {
    if (!position || now < nextCrackle) return
    let near = 0
    for (const c of CAMPFIRE_SITES) {
      const d = Math.hypot(position.x - c.x, position.z - c.z)
      if (d < 14) near = max(near, 1 - smoothstep(d, 2.5, 14))
    }
    if (near <= 0.02) return
    nextCrackle = now + 0.14 + random() * 0.36
    const side = (random() - 0.5) * 0.45
    const popFreq = 920 + random() * 720
    const len = 0.025 + random() * 0.032
    const dest = pan(sfxBus, side)
    hiss(filter(envelope(dest, now, 0.002, len, 0.052 * near), 'bandpass', popFreq, 3.2), now, len, pinkNoise)
  }

  function update(time, daylight, motor, yaw, shard, footing, heightFn) {
    if (!ctx || muted || paused) return
    const now = ctx.currentTime
    const { speed, grounded, swimming, gliding, position } = motor || {}
    if (now > lastUpdate + 0.07) {
      lastUpdate = now
      const shore = shoreProximity(position, heightFn)
      const submerged = Boolean(swimming || (position && position.y < -0.25))
      const wave = oceanWaveEnvelope(time, shore)

      ramp(swellGain.gain, wave.swell, 0.28, now)
      ramp(surfGainL.gain, wave.surfL, 0.22, now)
      ramp(surfGainR.gain, wave.surfR, 0.22, now)
      ramp(surfFilterL.frequency, wave.freqL, 0.25, now)
      ramp(surfFilterR.frequency, wave.freqR, 0.25, now)

      ramp(waterFilter.frequency, submerged ? 240 : 18000, submerged ? 0.14 : 0.2, now)
      ramp(underwaterGain.gain, submerged ? 0.045 : 0, 0.2, now)

      const gust = 0.5 + 0.26 * sin(0.42 * time) + 0.24 * sin(0.76 * time)
      const breezeGain = (0.02 + 0.035 * gust) * (0.45 + 0.55 * (1 - shore))
      ramp(wind.gain, breezeGain, 0.45, now)
      ramp(windBand.frequency, 320 + 360 * gust, 0.45, now)

      const rush = gliding ? min(1, speed / 11.8) : 0
      const flutter = 0.88 + 0.09 * sin(11 * time) + 0.03 * sin(21 * time)
      ramp(sail.gain, rush * 0.11 * flutter, 0.12, now)
      ramp(sailFilter.frequency, 340 + 300 * rush * flutter, 0.15, now)

      if (duckUntil && now > duckUntil) {
        duckUntil = 0
        ramp(oceanDuck.gain, 1, 0.35, now)
        ramp(windDuck.gain, 1, 0.35, now)
      }

      if (motor && speed > 0.8) shimmer(now, position, yaw, shard)
      if (motor) hearthCrackle(now, position)
      music(now, daylight)
      if (motor) birds(now, daylight)
    }
    if (speed > 0.7 && (grounded || swimming) && now > nextStep) {
      const pace = min(1, speed / 8)
      nextStep = now + (swimming ? 0.67 : PI / (6 + speed * 1.6))
      const side = (++stride % 2 === 0 ? 1 : -1) * 0.14
      const surface = footing(position)
      if (swimming || surface === 'water') return splash(now, swimming ? 0.48 : 0.36)
      const grass = surface === 'grass',
        stone = surface === 'stone',
        sand = surface === 'sand'
      brush(now, (stone ? 650 : 300) + random() * 170, stone ? 0.08 : 0.13, 0.14 + pace * 0.065, side)
      brush(
        now + 0.024,
        (grass ? 2250 : 1400) + random() * 520,
        grass || sand ? 0.17 : 0.1,
        grass ? 0.064 : 0.03,
        side
      )
      const volume = (0.049 + pace * 0.027) * (grass ? 0.72 : sand ? 0.54 : 1)
      tone(envelope(sfxBus, now, 0.004, 0.12, volume), now, 0.12, (stone ? 216 : 127) + random() * 30, 58)
    }
  }
  return {
    start,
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
