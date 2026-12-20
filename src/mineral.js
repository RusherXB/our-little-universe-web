import * as THREE from 'three'

const { floor, min, max } = Math
const clamp = (v) => min(1, max(0, v))
const mix = (a, b, t) => a + t * (b - a)
// Quintic C2 smootherstep for crease-free terrain transitions.
export function sstep(t) {
  t = clamp(t)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

export function hash(x, z) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}
export function noise(x, z) {
  const a = floor(x),
    b = floor(z),
    u = sstep(x - a),
    v = sstep(z - b)
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v) * 2 - 1
}


let mineralPattern
export function stoneNoise() {
  if (mineralPattern) return mineralPattern
  const n = 128
  const data = new Uint8Array(n * n * 4)
  for (let x=0; x<n; x++) for (let z=0; z<n; z++) {
    const i = (x + n*z) * 4
    data[i] = 127 + 94 * noise(.0625*x,.0625*z) + 30 * noise(.25*x,.25*z)
    data[i+1] = 127 + 126 * noise(.29*x,.29*z)
    data[i+2] = 255 * hash(x,z)
    data[i+3] = 255
  }
  const tex = new THREE.DataTexture(data,n,n)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return mineralPattern = tex
}
