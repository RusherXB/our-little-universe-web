/**
 * Shared Studio Host Contract (OLU Engine v1 <-> Lazy OLU Studio UI).
 * Pure data/constants/validators with zero DOM or Three.js runtime imports
 * so both Node unit tests and browser modules share one source of truth.
 */

export const MANIFEST_SCHEMA = 'olu.studio.draft.v1'
export const MANIFEST_VERSION = 1
export const COMMAND_STACK_CAP = 60

export const DEFAULT_ATMOSPHERE = Object.freeze({
  presetId: null,
  /** Hours in [0, 24). Null keeps live game clock driving sun arc. */
  timeOfDay: null,
  sunIntensity: 1.0,
  /** -1 = cooler silver/azure, 0 = neutral default, +1 = warm amber gold. */
  sunWarmth: 0.0,
  fogDensity: 1.0,
  motionBlur:0, focusMode:0, aperture:.72, horizonBlur:0, depthOfField:.64, dapple:1, vibrance:1,
  contactAO: 1.0,
  sunShafts: 1.0,
  exposure: 1.0,
  bloomStrength: 1.0,
  bloomThreshold: 1.12,
  /** 0 = default, up to +1.5 boosts night aurora ribbons. */
  auroraBoost: 0.0,
  /** Optional subtle horizon tint hex or null for default sky curve. */
  skyTint: null
})

export const DEFAULT_WATER = Object.freeze({
  /** Beer-Lambert RGB extinction per metre (must stay strictly positive). */
  extinctionR: 0.72,
  extinctionG: 0.122,
  extinctionB: 0.084,
  /** Multiplier on Fresnel F0 base reflection strength. */
  fresnelScale: 1.0,
  /** Multiplier on surface wave amplitude. */
  waveHeight: 1.0,
  /** Multiplier on shoreline & wake foam visibility. */
  foamIntensity: 1.0,
  /** Multiplier on underwater Voronoi caustic brightness. */
  causticsGain: 1.0
})

export const DEFAULT_CAMERA = Object.freeze({
  fov: 56,
  hudHidden: false,
  cameraMode: 'orbit'
})

export const PARAM_BOUNDS = Object.freeze({
  timeOfDay: [0, 24],
  sunIntensity: [0.25, 2.2],
  sunWarmth: [-1.0, 1.0],
  focusMode:[0,2], aperture:[0,1], motionBlur:[0,1], horizonBlur:[0,1], depthOfField:[0,1], dapple:[0,1], vibrance:[0,1],
  contactAO: [0, 2],
  sunShafts: [0, 2],
  fogDensity: [0.0, 2.5],
  exposure: [0.5, 1.85],
  bloomStrength: [0.0, 2.4],
  bloomThreshold: [0.55, 2.2],
  auroraBoost: [0.0, 1.5],
  extinctionR: [0.18, 2.0],
  extinctionG: [0.04, 0.8],
  extinctionB: [0.03, 0.6],
  fresnelScale: [0.25, 2.2],
  waveHeight: [0.0, 2.4],
  foamIntensity: [0.0, 2.2],
  causticsGain: [0.0, 2.5],
  fov: [35, 85],
  scale: [0.2, 4.0]
})

export const PREFAB_CATEGORIES = Object.freeze([
  'all',
  'trees',
  'flora',
  'lights',
  'props',
  'rocks',
  'structures'
])

export function clampParam(key, value, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  const bounds = PARAM_BOUNDS[key]
  if (!bounds) return n
  return Math.max(bounds[0], Math.min(bounds[1], n))
}

export function sanitizeHexColor(value) {
  if (typeof value !== 'string') return null
  const s = value.trim()
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : null
}

export function clampAtmosphere(patch = {}, base = DEFAULT_ATMOSPHERE) {
  const out = { ...DEFAULT_ATMOSPHERE, ...base }
  if (patch.presetId !== undefined) out.presetId = typeof patch.presetId === 'string' ? patch.presetId : null
  if (patch.timeOfDay !== undefined) {
    if (patch.timeOfDay === null || patch.timeOfDay === '') out.timeOfDay = null
    else {
      const n = Number(patch.timeOfDay)
      out.timeOfDay = Number.isFinite(n) ? ((n % 24) + 24) % 24 : out.timeOfDay
    }
  }
  for (const key of ['sunIntensity', 'sunWarmth', 'fogDensity', 'motionBlur', 'focusMode', 'aperture', 'depthOfField', 'horizonBlur', 'dapple', 'vibrance', 'contactAO', 'sunShafts', 'exposure', 'bloomStrength', 'bloomThreshold', 'auroraBoost']) {
    if (patch[key] !== undefined) out[key] = clampParam(key, patch[key], out[key])
  }
  if (patch.skyTint !== undefined) out.skyTint = sanitizeHexColor(patch.skyTint)
  return out
}

export function clampWater(patch = {}, base = DEFAULT_WATER) {
  const out = { ...DEFAULT_WATER, ...base }
  for (const key of ['extinctionR', 'extinctionG', 'extinctionB', 'fresnelScale', 'waveHeight', 'foamIntensity', 'causticsGain']) {
    if (patch[key] !== undefined) out[key] = clampParam(key, patch[key], out[key])
  }
  return out
}

export function clampTransform(trs = {}, fallback = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 }) {
  const num = (v, fb) => (Number.isFinite(Number(v)) ? Number(v) : fb)
  const sc = (v, fb) => clampParam('scale', v, fb)
  return {
    x: num(trs.x, fallback.x),
    y: num(trs.y, fallback.y),
    z: num(trs.z, fallback.z),
    rx: num(trs.rx, fallback.rx),
    ry: num(trs.ry, fallback.ry),
    rz: num(trs.rz, fallback.rz),
    sx: sc(trs.sx ?? trs.scale, fallback.sx),
    sy: sc(trs.sy ?? trs.scale, fallback.sy),
    sz: sc(trs.sz ?? trs.scale, fallback.sz)
  }
}

export function createEmptyManifest() {
  return {
    schema: MANIFEST_SCHEMA,
    version: MANIFEST_VERSION,
    updatedAt: new Date().toISOString(),
    atmosphere: { ...DEFAULT_ATMOSPHERE },
    water: { ...DEFAULT_WATER },
    /** @type {Record<string, {x:number,y:number,z:number,rx:number,ry:number,rz:number,sx:number,sy:number,sz:number}>} */
    transforms: {},
    /** @type {Array<{uid:string,prefabId:string,islandId:number,trs:{x:number,y:number,z:number,rx:number,ry:number,rz:number,sx:number,sy:number,sz:number}}>} */
    placements: [],
    /** @type {Array<{name:string,pos:[number,number,number],target:[number,number,number],fov:number,islandId:number}>} */
    bookmarks: []
  }
}

/**
 * @typedef {Object} StudioHost
 * @property {() => Object} getAtmosphere
 * @property {(patch: Object) => Object} applyAtmosphere
 * @property {() => Object} getWaterParams
 * @property {(patch: Object) => Object} applyWaterParams
 * @property {(hours: number|null) => Object} setTimeOfDay
 * @property {(val: number) => Object} setExposure
 * @property {(patch: {bloomStrength?: number, bloomThreshold?: number}) => Object} setBloom
 * @property {() => Array<Object>} getPresets
 * @property {(presetId: string) => Object} applyPreset
 * @property {() => Array<{id:string,label:string,kind:string,category:string,islandId:number,placed:boolean,prefabId?:string,trs:Object}>} getSelectableObjects
 * @property {() => string|null} getSelectedId
 * @property {(id: string|null) => Object|null} selectObject
 * @property {(id: string) => Object|null} getObject3D
 * @property {(id: string) => Object|null} getObjectTransform
 * @property {(id: string, trs: Object, opts?: {recordUndo?:boolean,beforeTrs?:Object}) => boolean} applyTransform
 * @property {(id: string) => boolean} focusObject
 * @property {(id: string, beforeTrs: Object, afterTrs: Object) => void} commitTransformSession
 * @property {() => Array<{id:string,label:string,category:string,icon:string,radius:number,defaultScale:number,modelName?:string}>} getPrefabCatalog
 * @property {(prefabId: string, trs: Object) => Object|null} placePrefab
 * @property {(uid: string) => boolean} removePlacement
 * @property {() => Object|null} duplicateSelection
 * @property {() => {fps:number,frameMs:number,calls:number,tris:number,geoms:number,textures:number,programs:number,cacheEntries:number,islandId:number,pos:[number,number,number],history:number[]}} getPerfSnapshot
 * @property {() => {fov:number,hudHidden:boolean,cameraMode:string}} getStudioCamera
 * @property {(patch: {fov?:number,hudHidden?:boolean,cameraMode?:string}) => Object} setStudioCamera
 * @property {(name: string) => Object|null} saveCameraBookmark
 * @property {(name: string) => boolean} jumpCameraBookmark
 * @property {(name: string) => boolean} deleteCameraBookmark
 * @property {() => Array<Object>} getCameraBookmarks
 * @property {() => {canUndo:boolean,canRedo:boolean,undoLabel:string|null,redoLabel:string|null}} getCommandState
 * @property {() => boolean} undo
 * @property {() => boolean} redo
 * @property {() => string} exportManifest
 * @property {(json: string|Object) => {ok:boolean,error?:string}} importManifest
 * @property {() => {ok:boolean,updatedAt?:string}} saveDraft
 * @property {() => void} resetDraft
 * @property {(x: number, z: number) => number} heightAt
 * @property {(x: number, z: number) => number} slopeAt
 * @property {(x: number, z: number) => boolean} isWaterAt
 * @property {() => Object} getScene
 * @property {() => Object} getCamera
 * @property {() => Object} getRenderer
 * @property {(active: boolean) => void} setGizmoDragging
 * @property {() => boolean} isGizmoDragging
 * @property {(cb: (id:string|null) => void) => () => void} onSelectChange
 * @property {(cb: (reason:string) => void) => () => void} onStateChange
 * @property {() => Promise<string|null>} captureScreenshot
 * @property {(prefabId: string) => Promise<Object|null>} createGhostObject
 */
