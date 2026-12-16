// All of the sound is synthesized here. Buffers for ambient wind, ocean
// waves and stereo room impulse are generated procedurally at start.
const { sin, cos, min, max, random, PI } = Math
const hz = (key) => 440 * 2 ** ((key - 69) / 12)
const clamp01 = (v) => min(1, max(0, v))
const smoothstep = (x, edge0, edge1) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

const OCEAN_RADII = [5, 11, 18, 26, 35]
const SHORE_ANGLES = Array.from({ length: 8 }, (_, i) => [cos((i * PI) / 4), sin((i * PI) / 4)])

// Compute calm ocean presence [0, 1] from both horizontal shoreline distance
// and player elevation so inland meadows and hilltops stay quiet.
export function shoreProximity(position, heightFn) {
  if (!position) return 0
  const x = position.x ?? 0
  const y = position.y ?? 0
  const z = position.z ?? 0
  const elev = 1 - smoothstep(y, 1.5, 14.5)
  if (elev <= 0) return 0
  if (typeof heightFn !== 'function') return (1 - smoothstep(y, 1, 12)) * elev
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
  const horiz = Number.isFinite(minDist) ? 1 - smoothstep(minDist, 4, 34) : 0
  return horiz * elev
}

// Compute gentle ocean wave swell LFO [0, 1] (~0.095 Hz, 1 wave every ~10.5s),
// filter cutoff [220–480 Hz] (or 180 Hz underwater), and capped shoreline gain [<= 0.084].
export function oceanState(time, shoreFactor, swimming) {
  const swell = clamp01(0.5 + 0.38 * sin(2 * PI * 0.095 * time) + 0.12 * sin(2 * PI * 0.045 * time + 1.1))
  const cutoff = swimming ? 180 : 220 + 260 * swell
  const gain = shoreFactor * (0.032 + 0.052 * swell)
  return { swell, cutoff, gain }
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
    wind,
    windBand,
    wash,
    oceanFilter,
    underwaterFilter,
    hall,
    noise,
    oceanNoise,
    strings,
    master,
    orchestra,
    air,
    sail,
    sailFilter
  let musicOn = true,
    paused = false,
    muted = false,
    masterVolume = 0.8,
    lastShard = null
  let nextCall = 0,
    nextBar = 0,
    bar = 0,
    nextStep = 0
  let lastUpdate = -1,
    lastLanding = 0,
    stride = 0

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
  function filter(target, type, frequency, q) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = frequency
    f.Q.value = q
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
  function randomBuffer(seconds, decay) {
    const buf = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    for (let i = 0; i < 2; i++) {
      const ch = buf.getChannelData(i)
      for (let j = 0; j < ch.length; j++)
        ch[j] = (2 * random() - 1) * (decay ? (1 - j / ch.length) ** decay : 1)
    }
    return decay ? buf : seamlessLoop(buf, 0.08)
  }
  // Generate a naturally warm, low-hiss brown/pink-tinted noise loop so ocean
  // swells and coastal breeze sound soft without high-frequency static.
  function warmBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let i = 0; i < 2; i++) {
      const ch = buf.getChannelData(i)
      let lp1 = 0,
        lp2 = 0,
        mean = 0,
        sq = 0
      for (let j = 0; j < len; j++) {
        const white = 2 * random() - 1
        lp1 = lp1 * 0.985 + white * 0.14
        lp2 = lp2 * 0.94 + lp1 * 0.22
        ch[j] = lp2
        mean += lp2
      }
      mean /= len
      for (let j = 0; j < len; j++) {
        ch[j] -= mean
        sq += ch[j] * ch[j]
      }
      const norm = 0.28 / max(0.001, Math.sqrt(sq / len))
      for (let j = 0; j < len; j++) ch[j] = max(-0.95, min(0.95, ch[j] * norm))
    }
    return seamlessLoop(buf, 0.2)
  }
  function hiss(target, time, duration, buffer = noise, rate = 0.78 + 0.35 * random()) {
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
    o.stop(time + duration + 0.015)
    return o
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

    // Soft master limiter directly before destination, fed by master gain and
    // a gentle mix compressor so music and chimes sit warmly above the bed.
    limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 10
    limiter.ratio.value = 6
    limiter.attack.value = 0.004
    limiter.release.value = 0.16
    limiter.connect(ctx.destination)

    master = gain(limiter, 0)
    ramp(master.gain, muted ? 0 : masterVolume, 0.23, now)

    output = ctx.createDynamicsCompressor()
    output.threshold.value = -18
    output.ratio.value = 3
    output.knee.value = 16
    output.attack.value = 0.012
    output.release.value = 0.22
    output.connect(master)

    noise = randomBuffer(3.7, 0)
    oceanNoise = warmBuffer(6.2)

    const room = ctx.createConvolver()
    room.buffer = randomBuffer(2.35, 3)
    room.connect(gain(output, 0.34))
    hall = gain(output, 0.94)
    hall.connect(room)
    orchestra = gain(hall, musicOn ? 1 : 0)

    underwaterFilter = filter(output, 'lowpass', 18000, 0.65)
    air = gain(underwaterFilter, 1)

    strings = ctx.createPeriodicWave(
      new Float32Array(6),
      new Float32Array([0, 0.85, 0.27, 0.125, 0.025, 0.012])
    )

    // Warm, low-passed ocean wave channel: strictly attenuates >700 Hz static
    // while gently sweeping cutoff between 220 Hz and 480 Hz (Q: 0.7).
    wash = gain(air, 0)
    const oceanCap = filter(wash, 'lowpass', 650, 0.5)
    oceanFilter = filter(oceanCap, 'lowpass', 280, 0.7)
    hiss(oceanFilter, now, 0, oceanNoise, 0.92)

    // Gentle breeze channel tightened within 300–600 Hz.
    wind = gain(air, 0)
    const windCap = filter(wind, 'lowpass', 580, 0.7)
    windBand = filter(windCap, 'bandpass', 410, 1.05)
    hiss(windBand, now, 0, oceanNoise, 0.98)

    // Airy glider sail channel tightened below 600 Hz.
    sail = gain(air, 0)
    const sailCap = filter(sail, 'lowpass', 600, 0.7)
    sailFilter = filter(sailCap, 'bandpass', 420, 1.0)
    hiss(sailFilter, now, 0, oceanNoise, 1.04)

    nextBar = now + 0.26
    nextCall = now + 3.8 + random() * 2
  }

  function setMuted(value) {
    muted = Boolean(value)
    if (ctx) ramp(master.gain, muted ? 0 : masterVolume, 0.045)
  }

  function setVolume(value) {
    masterVolume = clamp01(Number(value) || 0) * 0.8
    if (ctx && !muted) ramp(master.gain, masterVolume, 0.06)
  }

  function setMusic(value) {
    musicOn = Boolean(value)
    if (ctx) ramp(orchestra.gain, musicOn ? (paused ? 0.38 : 1) : 0, 0.16)
  }

  function setPaused(value) {
    paused = Boolean(value)
    if (!ctx) return
    const now = ctx.currentTime
    ramp(air.gain, paused ? 0.24 : 1, 0.12, now)
    if (paused) ramp(sail.gain, 0, 0.08, now)
    setMusic(musicOn)
  }

  function bell(key, time, volume, length = 2, x = 0, target = hall) {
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
      g.gain.linearRampToValueAtTime(0.04 - j * 0.005, start + 1.6)
      g.gain.linearRampToValueAtTime(0.02 - j * 0.003, start + 4.4)
      g.gain.exponentialRampToValueAtTime(0.00001, start + 8.5)
      tone(g, start, 8.5, f, f, strings)
      tone(gain(g, 0.52), start, 8.5, f * 1.005, f * 0.997, strings)
    }
    for (let i = 0; i < 4; i++) {
      if (melody[i] && (i === 0 || random() < 0.66)) {
        const shift = bar % 16 >= 8 || day < 0.35 ? -12 : 0
        bell(
          melody[i] + shift,
          t + (i * measure) / 4,
          0.036 - 0.003 * i,
          3.65,
          0.42 * sin(i + bar),
          orchestra
        )
      }
    }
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
        const dest = pan(hall, side * (1 - 0.19 * i))
        const o = tone(envelope(dest, t, 0.082, 0.6, 0.018), t, 0.6, peak * 0.72, peak * 0.72, strings)
        o.frequency.linearRampToValueAtTime(peak, t + 0.082)
        o.frequency.linearRampToValueAtTime(peak * 0.92, t + 0.16)
        o.frequency.exponentialRampToValueAtTime(peak * 0.46, t + 0.48)
        tone(gain(o.frequency, 28), t, 0.61, 22, 8)
      }
      nextCall = now + 11 + random() * 17
    } else {
      const dest = pan(hall, side)
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.083
        tone(envelope(dest, t, 0.013, 0.064, 0.006), t, 0.065, 3830, 3990)
      }
      nextCall = now + 0.72 + random() * 2.5
    }
  }

  function brush(t, f, length, volume, x = 0, target = output, buffer = noise) {
    const pulse = envelope(pan(target, x), t, 0.012, length, volume)
    hiss(filter(pulse, 'bandpass', f, 0.86), t, length, buffer)
  }
  function splash(t, volume) {
    brush(t, 440, 0.42, 0.12 * volume, 0, underwaterFilter, oceanNoise)
    brush(t + 0.04, 980, 0.35, 0.042 * volume, 0, underwaterFilter)
    for (let j = 0; j < 4; j++) {
      const at = t + 0.14 * random(),
        f = 240 + random() * 340
      tone(envelope(underwaterFilter, at, 0.006, 0.085, 0.015 * volume), at, 0.085, f, f * 1.55)
    }
  }
  function jump() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    brush(t, 480, 0.26, 0.12, 0, output, oceanNoise)
    tone(envelope(output, t, 0.021, 0.21, 0.064), t, 0.21, 110, 234)
  }
  function glide() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    brush(t, 340, 0.72, 0.16, 0, output, oceanNoise)
    brush(t + 0.095, 560, 0.65, 0.08, 0, output, oceanNoise)
    bell(81, t + 0.15, 0.04, 1.4)
  }
  function land(wet) {
    if (!ctx || muted) return
    const t = ctx.currentTime
    if (t < lastLanding + 0.18) return
    lastLanding = t
    nextStep = t + 0.16
    if (wet) return splash(t, 0.75)
    brush(t, 420, 0.24, 0.22, 0, output, oceanNoise)
    brush(t + 0.012, 1620, 0.12, 0.045)
    tone(envelope(output, t, 0.008, 0.21, 0.16), t, 0.21, 133, 49)
  }
  function collect(count = 1) {
    if (!ctx || muted) return
    const key = [69, 71, 74, 76, 78, 81, 86][(max(1, count) - 1) % 7],
      t = ctx.currentTime
    bell(key - 12, t, 0.15)
    bell(key - 5, t + 0.085, 0.11)
    bell(key, t + 0.185, 0.15, 2.8)
    bell(key + 12, t + 0.24, 0.046, 1.7)
  }
  function win() {
    if (!ctx || muted) return
    const t = ctx.currentTime + 0.076
    ;[50, 57, 62, 66, 69, 74, 76, 78, 81, 86].forEach((key, i) => {
      bell(key, t + i * 0.133, 0.15 - i * 0.007, 5.8, 0.38 * sin(i))
    })
    bar = 0
    nextBar = t + 3.25
  }

  // A low answering horn lands on the frame the beacon catches fire.
  function ignite() {
    if (!ctx || muted) return
    const t = ctx.currentTime
    brush(t, 310, 1.42, 0.18, 0, output, oceanNoise)
    brush(t + 0.035, 1320, 0.72, 0.055)
    for (const [note, side] of [
      [38, -0.22],
      [45, 0.22],
      [54, 0]
    ]) {
      const g = envelope(pan(hall, side), t, 0.32, 4.8, 0.072)
      tone(g, t, 4.8, hz(note) * 0.992, hz(note), strings)
    }
    bell(86, t + 0.07, 0.092, 3.2)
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
    bell(86, t, 0.03, 1.75, 0.78 * side)
    bell(93, t + 0.14, 0.018, 1.45, 0.68 * side)
  }

  function select() {
    if (ctx && !muted) bell(81, ctx.currentTime, 0.068, 0.52)
  }
  function update(time, daylight, motor, yaw, shard, footing, heightFn) {
    if (!ctx || muted || paused) return
    const now = ctx.currentTime
    const { speed, grounded, swimming, gliding, position } = motor || {}
    if (now > lastUpdate + 0.07) {
      lastUpdate = now
      const shore = shoreProximity(position, heightFn)
      const submerged = Boolean(swimming || (position && position.y < -0.25))
      const ocean = oceanState(time, shore, submerged)
      const gust = 0.5 + 0.26 * sin(0.42 * time) + 0.24 * sin(0.74 * time)
      const breezeGain = (0.02 + 0.045 * gust) * (0.45 + 0.55 * (1 - shore))

      ramp(wash.gain, ocean.gain, 0.45, now)
      ramp(oceanFilter.frequency, ocean.cutoff, submerged ? 0.14 : 0.35, now)
      ramp(underwaterFilter.frequency, submerged ? 180 : 18000, submerged ? 0.14 : 0.2, now)

      ramp(wind.gain, breezeGain, 0.55, now)
      ramp(windBand.frequency, 320 + 210 * gust, 0.45, now)

      const rush = gliding ? min(1, speed / 11.8) : 0
      const flutter = 0.88 + 0.09 * sin(10 * time) + 0.03 * sin(19 * time)
      ramp(sail.gain, rush * 0.085 * flutter, 0.14, now)
      ramp(sailFilter.frequency, 320 + 240 * rush * flutter, 0.16, now)

      if (motor && speed > 0.8) shimmer(now, position, yaw, shard)
      music(now, daylight)
      if (motor) birds(now, daylight)
    }
    if (speed > 0.7 && (grounded || swimming) && now > nextStep) {
      const pace = min(1, speed / 8)
      nextStep = now + (swimming ? 0.67 : PI / (6 + speed * 1.6))
      const side = (++stride % 2 === 0 ? 1 : -1) * 0.14
      const surface = footing(position)
      if (swimming || surface === 'water') return splash(now, 0.32)
      const grass = surface === 'grass',
        stone = surface === 'stone',
        sand = surface === 'sand'
      brush(now, (stone ? 600 : 280) + random() * 140, stone ? 0.08 : 0.12, 0.095 + pace * 0.045, side)
      brush(
        now + 0.024,
        (grass ? 1680 : 1180) + random() * 420,
        grass || sand ? 0.15 : 0.09,
        grass ? 0.042 : 0.022,
        side
      )
      const volume = (0.045 + pace * 0.024) * (grass ? 0.72 : sand ? 0.54 : 1)
      tone(envelope(output, now, 0.004, 0.12, volume), now, 0.12, (stone ? 210 : 124) + random() * 28, 56)
    }
  }
  return { start, setMuted, setVolume, setPaused, setMusic, update, jump, glide, land, collect, win, ignite, select }
}
