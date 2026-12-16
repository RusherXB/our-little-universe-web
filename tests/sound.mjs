import test from 'node:test'
import assert from 'node:assert/strict'
import { AUDIO_DEFAULTS, createSound } from '../src/sound.js'

function installFakeAudio() {
  const nodes = { filters: [], gains: [], compressors: [], sources: [], oscillators: [] }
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
      return { buffer: null, connections: [], connect(t) { this.connections.push(t) } }
    }
    createStereoPanner() {
      return { pan: makeParam(0), connections: [], connect(t) { this.connections.push(t) } }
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

test('AUDIO_DEFAULTS match expected balanced levels and water defaults to 0.45', () => {
  assert.deepEqual(AUDIO_DEFAULTS, {
    master: 0.85,
    music: 0.8,
    water: 0.45,
    wind: 0.6,
    sfx: 0.8
  })
})

test('createSound restores original 310bffc water/wind filters and exposes 5 separate GainNode channels', () => {
  const { nodes, FakeAudioContext } = installFakeAudio()
  const prev = globalThis.window
  globalThis.window = { AudioContext: FakeAudioContext }
  try {
    const sound = createSound()
    sound.start()

    // Original 310bffc filters: wind bandpass 415, wash lowpass 335, foam bandpass 1730, sail bandpass 520.
    assert.ok(nodes.filters.some((f) => f.type === 'bandpass' && f.frequency.value === 415 && f.Q.value === 0.72))
    assert.ok(nodes.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 335 && f.Q.value === 0.75))
    assert.ok(nodes.filters.some((f) => f.type === 'bandpass' && f.frequency.value === 1730 && f.Q.value === 0.65))
    assert.ok(nodes.filters.some((f) => f.type === 'bandpass' && f.frequency.value === 520 && f.Q.value === 0.86))

    // Separate channel buses initialized with defaults (master 0.85, music 0.80, water 0.45, wind 0.60, sfx 0.80).
    // Gains created in start(): [0]=master, [1]=roomOut, [2]=hall, [3]=orchestra, [4]=natureBus,
    // [5]=sfxHallBus, [6]=sfxBus, [7]=air, [8]=waterBus, [9]=windBus, [10]=wind, [11]=wash, [12]=foam, [13]=sail.
    const masterGain = nodes.gains[0]
    const orchestraGain = nodes.gains[3]
    const natureGain = nodes.gains[4]
    const sfxHallGain = nodes.gains[5]
    const sfxGain = nodes.gains[6]
    const waterGain = nodes.gains[8]
    const windGain = nodes.gains[9]

    assert.equal(masterGain.gain.value, 0.85)
    assert.equal(orchestraGain.gain.value, 0.8)
    assert.equal(waterGain.gain.value, 0.45)
    assert.equal(windGain.gain.value, 0.6)
    assert.equal(natureGain.gain.value, 0.6)
    assert.equal(sfxGain.gain.value, 0.8)
    assert.equal(sfxHallGain.gain.value, 0.8)

    // Verify independent channel updates use smooth setTargetAtTime ramps.
    sound.setChannel('master', 0.9)
    sound.setChannel('music', 0.5)
    sound.setChannel('water', 0.75)
    sound.setChannel('wind', 0.35)
    sound.setChannel('sfx', 0.65)

    assert.equal(masterGain.gain.value, 0.9)
    assert.equal(orchestraGain.gain.value, 0.5)
    assert.equal(waterGain.gain.value, 0.75)
    assert.equal(windGain.gain.value, 0.35)
    assert.equal(natureGain.gain.value, 0.35)
    assert.equal(sfxGain.gain.value, 0.65)
    assert.equal(sfxHallGain.gain.value, 0.65)

    for (const g of [masterGain, orchestraGain, waterGain, windGain, natureGain, sfxGain, sfxHallGain]) {
      assert.ok(g.gain.calls.some((c) => c[0] === 'cancel'))
      assert.ok(g.gain.calls.some((c) => c[0] === 'target'))
    }

    // Mute drops master to 0 and unmute restores current master channel (0.9), not stale default.
    sound.setMuted(true)
    assert.equal(masterGain.gain.value, 0)
    sound.setMuted(false)
    assert.equal(masterGain.gain.value, 0.9)

    // resetChannels restores all 5 channels to AUDIO_DEFAULTS.
    const restored = sound.resetChannels()
    assert.deepEqual(restored, AUDIO_DEFAULTS)
    assert.equal(masterGain.gain.value, 0.85)
    assert.equal(orchestraGain.gain.value, 0.8)
    assert.equal(waterGain.gain.value, 0.45)
    assert.equal(windGain.gain.value, 0.6)
    assert.equal(sfxGain.gain.value, 0.8)

    // Original shoreline wave & wind updates drive wash, foam, wind, and sail properly.
    sound.update(
      2,
      0.5,
      { speed: 5, grounded: true, swimming: false, gliding: false, position: { x: -40, y: 0.5, z: 45 } },
      0,
      null,
      () => 'sand'
    )
    const washNode = nodes.gains[11]
    const foamNode = nodes.gains[12]
    const windNode = nodes.gains[10]
    assert.ok(washNode.gain.value > 0.25, `expected strong original wash signal, got ${washNode.gain.value}`)
    assert.ok(foamNode.gain.value > 0.05, `expected crisp original foam signal, got ${foamNode.gain.value}`)
    assert.ok(windNode.gain.value > 0.01)
  } finally {
    if (prev === undefined) delete globalThis.window
    else globalThis.window = prev
  }
})
