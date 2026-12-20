/**
 * Curated cohesive atmosphere + water presets for OLU Studio.
 * All values are clamped to src/engine/contract.js bounds with strictly positive
 * Beer-Lambert extinction coefficients.
 */

import {
  DEFAULT_ATMOSPHERE,
  DEFAULT_WATER,
  clampAtmosphere,
  clampWater
} from '../../engine/contract.js'

function definePreset({ id, label, description, gradient, atmosphere, water }) {
  const clampedAtm = Object.freeze(clampAtmosphere({ ...atmosphere, presetId: id }, DEFAULT_ATMOSPHERE))
  const clampedWater = Object.freeze(clampWater(water, DEFAULT_WATER))
  return Object.freeze({
    id,
    name: label,
    label,
    description,
    gradient,
    atmosphere: clampedAtm,
    water: clampedWater
  })
}

export const STUDIO_PRESETS = Object.freeze([
  definePreset({
    id: 'ghibli-noon',
    label: 'Ghibli Noon',
    description: 'Crisp azure sky, airy foliage, and bright turquoise shallows.',
    gradient: 'linear-gradient(135deg, #4db8ff 0%, #c6f0ff 52%, #2ec7b7 100%)',
    atmosphere: {
      timeOfDay: 12.2,
      sunIntensity: 1.12,
      sunWarmth: 0.08,
      fogDensity: 0.82,
      exposure: 1.04,
      bloomStrength: 0.92,
      bloomThreshold: 1.16,
      auroraBoost: 0.0,
      skyTint: '#9be0ff'
    },
    water: {
      extinctionR: 0.68,
      extinctionG: 0.105,
      extinctionB: 0.072,
      fresnelScale: 0.95,
      waveHeight: 0.95,
      foamIntensity: 1.05,
      causticsGain: 1.25
    }
  }),
  definePreset({
    id: 'honey-sunset',
    label: 'Honey Sunset',
    description: 'Warm peach-amber golden hour, cool-lavender shadows, and glowing lanterns.',
    gradient: 'linear-gradient(135deg, #ff9955 0%, #ffd588 50%, #7d5ca8 100%)',
    atmosphere: {
      timeOfDay: 17.15,
      sunIntensity: 1.24,
      sunWarmth: 0.78,
      fogDensity: 1.12,
      sunShafts: 1.32,
      contactAO: 1.08,
      exposure: 1.06,
      bloomStrength: 1.35,
      bloomThreshold: 0.98,
      auroraBoost: 0.0,
      skyTint: '#ffb27a'
    },
    water: {
      extinctionR: 0.56,
      extinctionG: 0.135,
      extinctionB: 0.095,
      fresnelScale: 1.25,
      waveHeight: 0.85,
      foamIntensity: 0.95,
      causticsGain: 0.95
    }
  }),
  definePreset({
    id: 'starlight-dream',
    label: 'Starlight Dream',
    description: 'Deep-indigo twilight, vivid aurora shimmer, and amber lantern pools.',
    gradient: 'linear-gradient(135deg, #1b2559 0%, #4b4ea8 54%, #ffbe66 100%)',
    atmosphere: {
      timeOfDay: 22.8,
      sunIntensity: 1.15,
      sunWarmth: -0.35,
      fogDensity: 0.95,
      contactAO: 0.82,
      exposure: 1.12,
      bloomStrength: 1.48,
      bloomThreshold: 0.92,
      auroraBoost: 1.15,
      skyTint: '#6b6fd8'
    },
    water: {
      extinctionR: 0.85,
      extinctionG: 0.16,
      extinctionB: 0.095,
      fresnelScale: 1.35,
      waveHeight: 0.72,
      foamIntensity: 0.88,
      causticsGain: 0.8
    }
  }),
  definePreset({
    id: 'azure-crystal',
    label: 'Azure Crystal',
    description: 'Ultra-clear shallow visibility, balanced Fresnel, and luminous caustics.',
    gradient: 'linear-gradient(135deg, #1c9be0 0%, #7ef5ff 54%, #aaf7dc 100%)',
    atmosphere: {
      timeOfDay: 13.0,
      sunIntensity: 1.18,
      sunWarmth: -0.08,
      fogDensity: 0.65,
      exposure: 1.05,
      bloomStrength: 0.88,
      bloomThreshold: 1.18,
      auroraBoost: 0.0,
      skyTint: '#7ae8ff'
    },
    water: {
      extinctionR: 0.42,
      extinctionG: 0.068,
      extinctionB: 0.048,
      fresnelScale: 1.0,
      waveHeight: 0.7,
      foamIntensity: 0.85,
      causticsGain: 1.85
    }
  }),
  definePreset({
    id: 'misty-dawn',
    label: 'Misty Dawn',
    description: 'Pastel rose-gold horizon and soft morning valley haze.',
    gradient: 'linear-gradient(135deg, #f3a4b8 0%, #ffe3c4 56%, #8fb2d8 100%)',
    atmosphere: {
      timeOfDay: 6.45,
      sunIntensity: 1.04,
      sunWarmth: 0.42,
      fogDensity: 1.65,
      exposure: 1.02,
      bloomStrength: 1.22,
      bloomThreshold: 1.02,
      auroraBoost: 0.1,
      skyTint: '#f2adc0'
    },
    water: {
      extinctionR: 0.65,
      extinctionG: 0.13,
      extinctionB: 0.10,
      fresnelScale: 1.18,
      waveHeight: 0.62,
      foamIntensity: 0.78,
      causticsGain: 0.9
    }
  }),
  definePreset({
    id: 'frostveil-aurora',
    label: 'Frostveil Aurora',
    description: 'Crisp glacial silver-blue light with vivid emerald-violet aurora ribbons.',
    gradient: 'linear-gradient(135deg, #1b3859 0%, #2dd9a3 52%, #9a6bff 100%)',
    atmosphere: {
      timeOfDay: 23.6,
      sunIntensity: 1.22,
      sunWarmth: -0.68,
      fogDensity: 1.08,
      exposure: 1.14,
      bloomStrength: 1.38,
      bloomThreshold: 0.95,
      auroraBoost: 1.45,
      skyTint: '#8be8df'
    },
    water: {
      extinctionR: 0.78,
      extinctionG: 0.115,
      extinctionB: 0.075,
      fresnelScale: 1.32,
      waveHeight: 0.8,
      foamIntensity: 1.12,
      causticsGain: 1.15
    }
  })
])

const PRESET_MAP = new Map(STUDIO_PRESETS.map((p) => [p.id, p]))

export function listPresets() {
  return STUDIO_PRESETS.map((p) => ({
    ...p,
    atmosphere: { ...p.atmosphere },
    water: { ...p.water }
  }))
}

export function getPreset(id) {
  const p = PRESET_MAP.get(id)
  if (!p) return null
  return {
    ...p,
    atmosphere: { ...p.atmosphere },
    water: { ...p.water }
  }
}
