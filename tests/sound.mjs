import test from 'node:test'
import assert from 'node:assert/strict'
import { createSound, oceanState, shoreProximity } from '../src/sound.js'
import { height } from '../src/island.js'

test('oceanState sweeps low-pass cutoff within 220-480 Hz, caps gain <= 0.10, and muffles at 180 Hz underwater', () => {
  let minFreq = Infinity
  let maxFreq = -Infinity
  let maxGain = 0
  for (let t = 0; t <= 40; t += 0.25) {
    const s = oceanState(t, 1, false)
    minFreq = Math.min(minFreq, s.cutoff)
    maxFreq = Math.max(maxFreq, s.cutoff)
    maxGain = Math.max(maxGain, s.gain)
    assert.ok(s.cutoff >= 220 && s.cutoff <= 480, `cutoff ${s.cutoff} out of range`)
    assert.ok(s.gain >= 0.02 && s.gain <= 0.09, `shore gain ${s.gain} out of cozy cap`)
  }
  assert.ok(minFreq < 270 && maxFreq > 430, `expected slow full wave sweep, got ${minFreq}..${maxFreq}`)
  assert.ok(maxGain <= 0.1)

  const submerged = oceanState(5, 1, true)
  assert.equal(submerged.cutoff, 180)
  assert.equal(oceanState(5, 0, false).gain, 0)
})

test('shoreProximity stays high near water, whispers on Sunward Hill, and reaches 0 inland/high', () => {
  const beach = shoreProximity({ x: -55, y: 0.4, z: 50 }, height)
  assert.ok(beach > 0.75, `expected strong beach proximity, got ${beach}`)

  const hill = shoreProximity({ x: 8, y: height(8, 49), z: 49 }, height)
  assert.ok(hill < 0.15, `expected Sunward Hill to attenuate sea strongly, got ${hill}`)

  const lighthouse = shoreProximity({ x: 26, y: 18, z: -19 }, height)
  assert.equal(lighthouse, 0)

  const farInland = shoreProximity({ x: 20, y: 15, z: -30 }, height)
  assert.equal(farInland, 0)
})

test('createSound builds warm ocean/wind filters, soft master limiter, and ramps gain cleanly', () => {
  const nodes = { filters: [], gains: [], compressors: [], sources: [] }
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
      const g = { kind: 'gain', gain: makeParam(1), connections: [], connect(t) { this.connections.push(t) } }
      nodes.gains.push(g)
      return g
    }
    createBiquadFilter() {
      const f = {
        kind: 'filter',
        type: 'lowpass',
        frequency: makeParam(350),
        Q: makeParam(1),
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
      return { buffer: null, connect() {} }
    }
    createStereoPanner() {
      return { pan: makeParam(0), connect() {} }
    }
    createPeriodicWave() {
      return {}
    }
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return { numberOfChannels: channels, length, duration: length / this.sampleRate, getChannelData: (i) => data[i] }
    }
    createBufferSource() {
      const s = { buffer: null, playbackRate: makeParam(1), loop: false, connect() {}, start() {}, stop() {} }
      nodes.sources.push(s)
      return s
    }
    createOscillator() {
      return { frequency: makeParam(440), setPeriodicWave() {}, connect() {}, start() {}, stop() {} }
    }
  }

  const prev = globalThis.window
  globalThis.window = { AudioContext: FakeAudioContext }
  try {
    const sound = createSound()
    sound.start()

    // Master limiter connects directly to destination.
    assert.ok(nodes.compressors.some((c) => c.connections.includes(nodes.compressors[0].connections[0])))
    assert.equal(nodes.compressors[0].connections[0].kind, 'destination')

    // Ocean lowpass cap (650 Hz) + sweep (Q=0.7) and tightened wind/sail filters <= 600 Hz exist.
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 650))
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.Q.value === 0.7 && f.frequency.value <= 480))
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 580))

    // Swimming drops underwater and ocean lowpass filters to 180 Hz.
    sound.update(
      4,
      0.5,
      { speed: 2.5, grounded: false, swimming: true, gliding: false, position: { x: -40, y: -1.25, z: 10 } },
      0,
      null,
      () => 'water',
      height
    )
    const underwaterMatches = nodes.filters.filter((f) => f.frequency.value === 180)
    assert.equal(underwaterMatches.length, 2)

    // Volume & mute smooth ramps use setTargetAtTime with cancelScheduledValues.
    sound.setVolume(0.5)
    sound.setMuted(true)
    sound.setMuted(false)
    const masterGain = nodes.gains[0].gain
    assert.ok(masterGain.calls.some((c) => c[0] === 'cancel'))
    assert.ok(masterGain.calls.some((c) => c[0] === 'target' && c[1] === 0))
    assert.ok(masterGain.calls.some((c) => c[0] === 'target' && c[1] === 0.4))
  } finally {
    if (prev === undefined) delete globalThis.window
    else globalThis.window = prev
  }
})
