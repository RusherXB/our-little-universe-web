import test from 'node:test'
import assert from 'node:assert/strict'
import { AUDIO_DEFAULTS, createSound, oceanWaveEnvelope, shoreProximity, sourceMix } from '../src/sound.js'
import { BLOSSOM_POND, FALLS, height } from '../src/island.js'

function installFakeAudio() {
  const nodes = { filters: [], gains: [], compressors: [], panners: [], sources: [], oscillators: [], ctx: null }
  function makeParam(initial = 0) {
    const calls = []
    return {
      value: initial,
      calls,
      cancelScheduledValues(t) {
        calls.push(['cancel', t])
      },
      setValueAtTime(v, t) {
        this.value = v
        calls.push(['set', v, t])
      },
      linearRampToValueAtTime(v, t) {
        this.value = v
        calls.push(['lin', v, t])
      },
      exponentialRampToValueAtTime(v, t) {
        this.value = v
        calls.push(['exp', v, t])
      },
      setTargetAtTime(v, t, tau) {
        this.value = v
        calls.push(['target', v, t, tau])
      }
    }
  }
  class FakeAudioContext {
    constructor() {
      nodes.ctx = this
      this.currentTime = 1
      this.sampleRate = 48000
      this.state = 'suspended'
      this.destination = { kind: 'destination' }
    }
    resume() {
      this.state = 'running'
      return Promise.resolve()
    }
    createGain() {
      const g = {
        kind: 'gain',
        gain: makeParam(1),
        connections: [],
        connect(t) {
          this.connections.push(t)
        }
      }
      nodes.gains.push(g)
      return g
    }
    createBiquadFilter() {
      const f = {
        kind: 'filter',
        type: 'lowpass',
        frequency: makeParam(350),
        Q: makeParam(1),
        gain: makeParam(0),
        connections: [],
        connect(t) {
          this.connections.push(t)
        }
      }
      nodes.filters.push(f)
      return f
    }
    createDynamicsCompressor() {
      const c = {
        kind: 'compressor',
        threshold: makeParam(-24),
        knee: makeParam(30),
        ratio: makeParam(12),
        attack: makeParam(0.003),
        release: makeParam(0.25),
        connections: [],
        connect(t) {
          this.connections.push(t)
        }
      }
      nodes.compressors.push(c)
      return c
    }
    createConvolver() {
      return {
        buffer: null,
        connections: [],
        connect(t) {
          this.connections.push(t)
        }
      }
    }
    createStereoPanner() {
      const p = {
        pan: makeParam(0),
        connections: [],
        connect(t) {
          this.connections.push(t)
        }
      }
      nodes.panners.push(p)
      return p
    }
    createPeriodicWave() {
      return {}
    }
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return {
        numberOfChannels: channels,
        length,
        duration: length / this.sampleRate,
        getChannelData: (i) => data[i]
      }
    }
    createBufferSource() {
      const s = {
        buffer: null,
        playbackRate: makeParam(1),
        loop: false,
        connections: [],
        connect(t) {
          this.connections.push(t)
        },
        start() {},
        stop() {}
      }
      nodes.sources.push(s)
      return s
    }
    createOscillator() {
      const o = {
        frequency: makeParam(440),
        connections: [],
        setPeriodicWave() {},
        connect(t) {
          this.connections.push(t)
        },
        start() {},
        stop() {}
      }
      nodes.oscillators.push(o)
      return o
    }
  }
  return { nodes, FakeAudioContext }
}

test('AUDIO_DEFAULTS match 6-channel balanced cozy defaults', () => {
  assert.deepEqual(AUDIO_DEFAULTS, {
    master: 0.8,
    music: 0.8,
    ocean: 0.35,
    water: 0.65,
    wind: 0.4,
    sfx: 0.75
  })
})

test('oceanWaveEnvelope produces asymmetric breaking crests with calm troughs and stereo frequency modulation', () => {
  let quietCrests = 0
  let activeCrests = 0
  for (let t = 0; t < 20; t += 0.25) {
    const env = oceanWaveEnvelope(t, 1)
    assert.ok(env.surfL >= 0 && env.surfL <= 0.13)
    assert.ok(env.surfR >= 0 && env.surfR <= 0.13)
    assert.ok(env.freqL >= 950 && env.freqL <= 1550)
    assert.ok(env.freqR >= 950 && env.freqR <= 1550)
    if (env.crestL < 0.02) quietCrests++
    if (env.crestL > 0.65) activeCrests++
  }
  assert.ok(
    quietCrests > activeCrests * 2,
    `expected long calm troughs between wave crests (${quietCrests} vs ${activeCrests})`
  )
  assert.deepEqual(oceanWaveEnvelope(4, 0), {
    crestL: oceanWaveEnvelope(4, 0).crestL,
    crestR: oceanWaveEnvelope(4, 0).crestR,
    swell: 0,
    surfL: 0,
    surfR: 0,
    freqL: oceanWaveEnvelope(4, 0).freqL,
    freqR: oceanWaveEnvelope(4, 0).freqR
  })
})

test('shoreProximity fades cleanly with distance and elevation so Sunward Hill & inland stay serene', () => {
  const beach = shoreProximity({ x: -55, y: 0.4, z: 50 }, height)
  assert.ok(beach > 0.75, `expected strong beach proximity, got ${beach}`)
  assert.equal(shoreProximity({ x: 8, y: height(8, 49), z: 49 }, height), 0)
  assert.equal(shoreProximity({ x: 26, y: 18, z: -19 }, height), 0)
  assert.equal(shoreProximity({ x: 20, y: 15, z: -30 }, height), 0)
})

test('point sources turn with the listener, and a waterfall follows its full 3D channel', () => {
  const source = { x: 6, y: 4, z: 0 }
  const p = { x: 0, y: 4, z: 0 }
  const right = sourceMix(p, 0, [source], 20)
  const left = sourceMix(p, Math.PI, [source], 20)
  assert.ok(right.side > 0.5 && left.side < -0.5)
  assert.equal(right.gain, left.gain)
  assert.ok(Math.abs(sourceMix(p, Math.PI / 2, [source], 20).side) < 1e-8)
  assert.equal(sourceMix({ ...p, y: 25 }, 0, [source], 20), null)
  for (const f of FALLS) {
    const center = { x: (f.x + f.endX) / 2, y: (f.top + f.bottom) / 2, z: (f.z + f.endZ) / 2 }
    const nearest = sourceMix(center, 0, FALLS, 3)
    assert.equal(nearest.site, f)
    assert.equal(nearest.gain, 1)
    assert.equal(nearest.side, 0)
  }
})

test('waterfall audio follows the water channel, fades out inland and respects pause and music settings', () => {
  const { nodes, FakeAudioContext } = installFakeAudio()
  const prev = globalThis.window
  globalThis.window = { AudioContext: FakeAudioContext }
  try {
    const sound = createSound()
    sound.setMusic(false)
    sound.start()
    const f = FALLS[0]
    const position = { x: f.endX - 6, y: f.bottom, z: f.endZ }
    const motor = { position, speed: 0, grounded: true }
    const update = (yaw = 0) => {
      nodes.ctx.currentTime += 0.25
      sound.update(nodes.ctx.currentTime, 0.8, motor, yaw, null, () => 'grass', height)
    }
    const eq = nodes.filters.find((f) => f.type === 'peaking' && f.frequency.value === 410)
    const cascade = eq.connections[0]
    const pan = cascade.connections[0]
    const waterFilter = pan.connections[0]
    const water = waterFilter.connections[0]
    update()
    assert.ok(cascade.gain.value > 0.14 && pan.pan.value > 0)
    update(Math.PI)
    assert.ok(pan.pan.value < 0)
    sound.setChannel('water', 0.23)
    assert.equal(water.gain.value, 0.23)
    const writes = cascade.gain.calls.length
    sound.setPaused(true)
    update()
    assert.equal(cascade.gain.calls.length, writes)
    sound.setPaused(false)
    Object.assign(position, { x: 8, z: 49, y: 13 })
    update()
    assert.equal(cascade.gain.value, 0)
    assert.equal(nodes.oscillators.length, 0)
    Object.assign(position, { x: BLOSSOM_POND.x, z: BLOSSOM_POND.z, y: BLOSSOM_POND.waterY - 1 })
    update()
    assert.equal(waterFilter.frequency.value, 240)
    assert.equal(shoreProximity(position, height), 0)
    assert.ok(nodes.oscillators.length >= 6, 'stone chimes play independently of the music channel')
  } finally {
    if (prev === undefined) delete globalThis.window
    else globalThis.window = prev
  }
})

test('createSound builds 6 separate GainNode channels, anti-masking EQ, resonant bubbles, and ducking', () => {
  const { nodes, FakeAudioContext } = installFakeAudio()
  const prev = globalThis.window
  globalThis.window = { AudioContext: FakeAudioContext }
  try {
    const sound = createSound()
    sound.start()

    // Master high-shelf (-2.5 dB @ 5500 Hz) feeds soft limiter -> destination.
    assert.equal(nodes.compressors[0].connections[0].kind, 'destination')
    assert.ok(
      nodes.filters.some((f) => f.type === 'highshelf' && f.frequency.value === 5500 && f.gain.value === -2.5)
    )

    // Anti-masking -4 dB @ 380 Hz notches on Ocean and Wind buses + 220 Hz ocean swell + 2600 Hz surf cap + <1200 Hz wind cap.
    const notches = nodes.filters.filter(
      (f) => f.type === 'peaking' && f.frequency.value === 380 && f.gain.value === -4
    )
    assert.equal(notches.length, 2)
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 220 && f.Q.value === 0.65))
    assert.equal(nodes.filters.filter((f) => f.type === 'lowpass' && f.frequency.value === 2600).length, 2)
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 1150))
    assert.ok(nodes.panners.some((p) => p.pan.value === -0.25))
    assert.ok(nodes.panners.some((p) => p.pan.value === 0.25))

    // Separate channel gains:
    // gains[0]=master, [1]=roomOut, [2]=hall, [3]=orchestra, [4]=sfxHallBus, [5]=sfxBus, [6]=air,
    // [7]=oceanBus, [8]=oceanDuck, [9]=swellGain, [10]=surfGainL, [11]=surfGainR,
    // [12]=waterBus, [13]=underwaterGain, [14]=windBus, [15]=windDuck, [16]=natureBus
    const masterGain = nodes.gains[0]
    const musicGain = nodes.gains[3]
    const sfxHallGain = nodes.gains[4]
    const sfxGain = nodes.gains[5]
    const oceanGain = nodes.gains[7]
    const oceanDuck = nodes.gains[8]
    const waterGain = nodes.gains[12]
    const windGain = nodes.gains[14]
    const windDuck = nodes.gains[15]
    const natureGain = nodes.gains[16]

    assert.equal(masterGain.gain.value, 0.8)
    assert.equal(musicGain.gain.value, 0.8)
    assert.equal(oceanGain.gain.value, 0.35)
    assert.equal(waterGain.gain.value, 0.65)
    assert.equal(windGain.gain.value, 0.4)
    assert.equal(natureGain.gain.value, 0.4)
    assert.equal(sfxGain.gain.value, 0.75)
    assert.equal(sfxHallGain.gain.value, 0.75)

    // Independent channel updates use setTargetAtTime ramps.
    sound.setChannel('master', 0.9)
    sound.setChannel('music', 0.5)
    sound.setChannel('ocean', 0.25)
    sound.setChannel('water', 0.85)
    sound.setChannel('wind', 0.3)
    sound.setChannel('sfx', 0.6)

    assert.equal(masterGain.gain.value, 0.9)
    assert.equal(musicGain.gain.value, 0.5)
    assert.equal(oceanGain.gain.value, 0.25)
    assert.equal(waterGain.gain.value, 0.85)
    assert.equal(windGain.gain.value, 0.3)
    assert.equal(natureGain.gain.value, 0.3)
    assert.equal(sfxGain.gain.value, 0.6)
    assert.equal(sfxHallGain.gain.value, 0.6)

    for (const g of [masterGain, musicGain, oceanGain, waterGain, windGain, natureGain, sfxGain, sfxHallGain]) {
      assert.ok(g.gain.calls.some((c) => c[0] === 'cancel'))
      assert.ok(g.gain.calls.some((c) => c[0] === 'target'))
    }

    // Mute drops master to 0 and unmute restores current master channel (0.9).
    sound.setMuted(true)
    assert.equal(masterGain.gain.value, 0)
    sound.setMuted(false)
    assert.equal(masterGain.gain.value, 0.9)

    // Reset restores all 6 defaults.
    assert.deepEqual(sound.resetChannels(), AUDIO_DEFAULTS)

    // Resonant water splash triggers 4 parallel high-Q bandpass filters (580, 890, 1280, 1720 Hz, Q >= 5.5)
    // and triggers 240 Hz underwater lowpass when swimming.
    const filtersBefore = nodes.filters.length
    sound.land(true)
    const splashFilters = nodes.filters.slice(filtersBefore)
    for (const freq of [580, 890, 1280, 1720]) {
      assert.ok(
        splashFilters.some((f) => f.type === 'bandpass' && f.frequency.value === freq && f.Q.value >= 5.5),
        `expected resonant bubble filter at ${freq} Hz`
      )
    }

    nodes.ctx.currentTime = 1.5
    sound.update(
      4,
      0.5,
      { speed: 3, grounded: false, swimming: true, gliding: false, position: { x: -45, y: -1.25, z: 10 } },
      0,
      null,
      () => 'water',
      height
    )
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 240))

    // Music bar triggers -2.5 dB dynamic ducking on oceanDuck and windDuck (~0.7499).
    assert.ok(Math.abs(oceanDuck.gain.value - 10 ** (-2.5 / 20)) < 1e-4)
    assert.ok(Math.abs(windDuck.gain.value - 10 ** (-2.5 / 20)) < 1e-4)

    // After phrase completes and next bar hasn't started yet, ducking releases back toward 1.0.
    nodes.ctx.currentTime = 6.0
    sound.update(
      5,
      0.5,
      { speed: 1, grounded: true, swimming: false, gliding: false, position: { x: -45, y: 0.5, z: 10 } },
      0,
      null,
      () => 'sand',
      height
    )
    assert.equal(oceanDuck.gain.value, 1)
    assert.equal(windDuck.gain.value, 1)
  } finally {
    if (prev === undefined) delete globalThis.window
    else globalThis.window = prev
  }
})
test('position foley pans toward its source and keeps wood, fish and pond calls on their own buses', () => {
  const { nodes, FakeAudioContext } = installFakeAudio()
  const previous = globalThis.window
  globalThis.window = { AudioContext: FakeAudioContext }
  try {
    const sound = createSound()
    sound.setMusic(false)
    sound.start()
    const listener = { position: { x: 92, y: 1.58, z: 68 }, grounded: true, speed: 0 }
    sound.update(1, 1, listener, 0, null, () => 'wood', height)
    const count = nodes.panners.length
    sound.playSurfaceStep('wood', { x: 97, y: 1.58, z: 68 })
    const knocks = nodes.panners.slice(count)
    assert.ok(knocks.length >= 3 && knocks.every((p) => p.pan.value > 0 && p.connections[0] === nodes.gains[5]))
    const from = nodes.panners.length
    sound.playSurfaceStep('water', { x: 90, y: -0.4, z: 76 })
    sound.playFishSplash({ x: 90, y: -0.3, z: 76 })
    const wet = nodes.panners.slice(from)
    assert.ok(wet.length >= 8 && wet.every((p) => p.connections[0].connections[0] === nodes.gains[12]))
    const voices = nodes.oscillators.length
    sound.playFishSplash({ x: 200, y: 0, z: 68 })
    sound.setPaused(true)
    sound.playSurfaceStep('stone', listener.position)
    assert.equal(nodes.oscillators.length, voices)
    sound.setPaused(false)
    // Allow the full 0.55–2.15 second lapping interval.
    nodes.ctx.currentTime += 2.2
    const start = nodes.panners.length
    listener.position = { x: 24, y: 8, z: -114 }
    sound.update(3, 0, listener, 0, null, () => 'grass', height)
    const ambient = nodes.panners.slice(start)
    assert.ok(ambient.some((p) => p.connections[0] === nodes.gains[16]))
    assert.ok(ambient.some((p) => p.connections[0].connections[0] === nodes.gains[12]))
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  }
})
