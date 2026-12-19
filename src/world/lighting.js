import * as T from 'three'

// Physical color temperatures & candela defaults calibrated for Three.js 0.180.0 (decay = 2).
// `colorIdx` maps into the 4 temperature bands encoded inside lightAtlas (src/optics.js):
//   0 = campfire orange (~1850K), 1 = candle/lantern amber (~2050-2450K),
//   2 = pavilion/window honey (~2550-2600K), 3 = arcane/portal cyan-mint.
export const EMITTER_PROFILES = {
  campfire: {
    color: 0xff7724,
    intensity: 17.5,
    distance: 10.6,
    atlasRadius: 5.6,
    atlasStrength: 0.56,
    colorIdx: 0,
    flicker: 0.12,
    jitter: 0.04,
    priority: 1.35
  },
  candle: {
    color: 0xffa442,
    intensity: 2.3,
    distance: 4.0,
    atlasRadius: 2.5,
    atlasStrength: 0.24,
    colorIdx: 1,
    flicker: 0.06,
    jitter: 0.012,
    priority: 1.05
  },
  lantern: {
    color: 0xff9e42,
    intensity: 6.8,
    distance: 7.4,
    atlasRadius: 4.4,
    atlasStrength: 0.32,
    colorIdx: 1,
    flicker: 0.03,
    jitter: 0,
    priority: 1.15
  },
  pavilion: {
    color: 0xffb65c,
    intensity: 24.5,
    distance: 12.8,
    atlasRadius: 5.6,
    atlasStrength: 0.34,
    colorIdx: 2,
    flicker: 0.02,
    jitter: 0,
    priority: 1.45
  },
  pavilion_eave: {
    color: 0xffb860,
    intensity: 0,
    distance: 0,
    atlasRadius: 3.2,
    atlasStrength: 0.18,
    colorIdx: 2,
    flicker: 0,
    jitter: 0,
    pool: false
  },
  window: {
    color: 0xffb058,
    intensity: 6.8,
    distance: 7.6,
    atlasRadius: 4.6,
    atlasStrength: 0.32,
    colorIdx: 2,
    flicker: 0.015,
    jitter: 0,
    priority: 0.95
  },
  stall: {
    color: 0xffb454,
    intensity: 8.5,
    distance: 8.4,
    atlasRadius: 5.0,
    atlasStrength: 0.50,
    colorIdx: 1,
    flicker: 0.035,
    jitter: 0,
    priority: 1.05
  },
  door: {
    color: 0xffb85e,
    intensity: 9.0,
    distance: 8.8,
    atlasRadius: 5.4,
    atlasStrength: 0.52,
    colorIdx: 2,
    flicker: 0.02,
    jitter: 0,
    priority: 1.05
  },
  portal: {
    color: 0x72f0d8,
    intensity: 9.5,
    distance: 9.2,
    atlasRadius: 5.5,
    atlasStrength: 0.54,
    colorIdx: 3,
    flicker: 0.05,
    jitter: 0,
    priority: 1.15
  },
  arcane: {
    color: 0x86e0ff,
    intensity: 6.5,
    distance: 7.5,
    atlasRadius: 4.8,
    atlasStrength: 0.42,
    colorIdx: 3,
    flicker: 0.04,
    jitter: 0,
    priority: 0.9
  },
  hero_lantern: {
    color: 0x90e0ff,
    intensity: 1.25,
    distance: 3.8,
    atlasRadius: 0,
    atlasStrength: 0,
    colorIdx: 3,
    flicker: 0.03,
    jitter: 0,
    priority: 0.6
  }
}

export function emitterProfile(lamp) {
  return EMITTER_PROFILES[lamp?.kind] || EMITTER_PROFILES.lantern
}

export function makeLamp(x, y, z, kind = 'lantern', extra = null) {
  return extra ? { x, y, z, kind, ...extra } : { x, y, z, kind }
}

const POOL_SIZE = 6
const MAX_RANGE = 30
const FADE_START = 21

// Pre-allocated pool of 6 unshadowed physical PointLights (decay = 2).
// Never added or removed at runtime — zero shader recompiles, zero allocation per frame.
export function createLampPool(scene, size = POOL_SIZE) {
  const lights = []
  for (let i = 0; i < size; i++) {
    const light = new T.PointLight(0xffaa50, 0, 8, 2)
    light.name = `PooledLamp:${i}`
    light.castShadow = false
    scene.add(light)
    lights.push(light)
  }

  // Reusable scratch candidate buffer (zero per-frame heap allocation).
  const picked = Array.from({ length: size }, () => ({ score: Infinity, lamp: null, profile: null, d: Infinity }))
  const heroEntry = { x: 0, y: 0, z: 0, kind: 'hero_lantern' }

  function clear() {
    for (let i = 0; i < size; i++) {
      lights[i].intensity = 0
    }
  }

  function update(lamps, focus, day, t, heroPos = null, active = true) {
    // Smoothly turn on across twilight/night, gently dim at midday (0.0 -> off).
    const nightWeight = active ? Math.max(0, Math.min(1, 1 - (day - 0.14) / 0.62)) : 0
    if (nightWeight <= 0.002 || !lamps?.length) {
      clear()
      return 0
    }
    const fx = focus.x, fy = focus.y ?? 0, fz = focus.z
    for (let i = 0; i < size; i++) {
      picked[i].score = Infinity
      picked[i].lamp = null
      picked[i].profile = null
      picked[i].d = Infinity
    }

    const maxSq = MAX_RANGE * MAX_RANGE
    const consider = (lamp, profile) => {
      if (profile.pool === false || profile.intensity <= 0) return
      const dx = lamp.x - fx, dy = (lamp.y - fy) * 0.55, dz = lamp.z - fz
      const dSq = dx * dx + dy * dy + dz * dz
      if (dSq > maxSq) return
      const d = Math.sqrt(dSq)
      // Prioritize closer & more impactful fixtures without hard pops.
      const score = d / (profile.priority || 1)
      if (score >= picked[size - 1].score) return
      let slot = size - 1
      while (slot > 0 && picked[slot - 1].score > score) {
        const dst = picked[slot], src = picked[slot - 1]
        dst.score = src.score
        dst.lamp = src.lamp
        dst.profile = src.profile
        dst.d = src.d
        slot--
      }
      picked[slot].score = score
      picked[slot].lamp = lamp
      picked[slot].profile = profile
      picked[slot].d = d
    }

    for (let i = 0; i < lamps.length; i++) {
      const lamp = lamps[i]
      consider(lamp, emitterProfile(lamp))
    }
    if (heroPos) {
      heroEntry.x = heroPos.x
      heroEntry.y = heroPos.y + 0.95
      heroEntry.z = heroPos.z
      consider(heroEntry, EMITTER_PROFILES.hero_lantern)
    }

    let used = 0
    for (let i = 0; i < size; i++) {
      const entry = picked[i]
      const light = lights[i]
      if (!entry.lamp) {
        light.intensity = 0
        continue
      }
      const p = entry.profile
      const lamp = entry.lamp
      const fade = entry.d <= FADE_START ? 1 : Math.max(0, 1 - (entry.d - FADE_START) / (MAX_RANGE - FADE_START))
      const smoothFade = fade * fade * (3 - 2 * fade)
      const seed = lamp.x * 0.73 + lamp.z * 1.19
      const flk = p.flicker
        ? 1 + p.flicker * (0.6 * Math.sin(t * 7.3 + seed) + 0.4 * Math.sin(t * 13.7 + seed * 1.9))
        : 1
      const jx = p.jitter ? p.jitter * Math.sin(t * 9.1 + seed) : 0
      const jy = p.jitter ? p.jitter * 0.7 * Math.cos(t * 11.4 + seed * 1.3) : 0
      const jz = p.jitter ? p.jitter * Math.cos(t * 8.3 + seed * 0.7) : 0
      light.color.setHex(lamp.color ?? p.color)
      light.distance = lamp.distance ?? p.distance
      light.position.set(lamp.x + jx, lamp.y + jy, lamp.z + jz)
      light.intensity = (lamp.intensity ?? p.intensity) * nightWeight * smoothFade * flk
      used++
    }
    return used
  }

  return { lights, update, clear, size }
}
