import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { modelKit } from './beacon.js'
import { STAIRS } from './island.js'

const { sin, cos, hypot, PI, atan2, min, max } = Math
const oak = 0x915639,
  heartwood = 0x653d35,
  brass = 0xe6b46b,
  slate = 0x384957
const grain = [0xb2764f, 0xad6842, 0xb97247, 0x9b6041, 0xb5784e]
const v = (x, y, z) => new T.Vector3(x, y, z)
export function plank(kit, color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const radius = min(0.048, w * 0.15, h * 0.15, d * 0.15)
  kit.add(new RoundedBoxGeometry(w, h, d, 1, radius), color, x, y, z, rx, ry, rz)
}

export function finishTimber(kit, scene) {
  const mesh = kit.finish()
  mesh.userData.walkable = true
  // Elongated grain with a finer secondary vein, in joinery-local metres.
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vGrain;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;')
    shader.fragmentShader =
      'varying vec3 vGrain;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float u = vGrain.z*89.+vGrain.y*40.+sin(vGrain.x*4.9+sin(vGrain.z*23.))*1.25;
      diffuseColor.rgb *= 1.+(.048*sin(u)+.023*sin(u*2.8))*(1.-smoothstep(0.35,2.8,fwidth(u)));
    `
      )
  }
  scene.add(mesh)
  return mesh
}

export function rail(obstacles, a, b, h = 0.96, radius = 0.09) {
  const span = hypot(b.x - a.x, b.z - a.z)
  obstacles.push({
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    r: 0,
    rail: { ax: a.x, az: a.z, ux: (b.x - a.x) / span, uz: (b.z - a.z) / span, span, y0: a.y, y1: b.y, h, radius }
  })
}

export function cord(kit, a, b, sag = 0.23, r = 0.025, color = 0xe2bc86) {
  let prev = a
  for (let i = 1; i <= 10; i++) {
    const t = i / 10,
      p = a.clone().lerp(b, t)
    p.y -= (sag * (Math.cosh(1) - Math.cosh(2 * t - 1))) / (Math.cosh(1) - 1)
    kit.beam(color, r, prev, p, 5)
    prev = p
  }
}

export function ropeRail(kit, obstacles, a, b, n) {
  rail(obstacles, a, b, 1.03, 0.095)
  let last
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n)
    kit.cyl(heartwood, 0.09, 0.116, 1.03, p.x, p.y + 0.485, p.z, 9)
    kit.cyl(slate, 0.13, 0.13, 0.14, p.x, p.y + 0.11, p.z, 9)
    for (const dy of [0.5, 0.91, 0.98]) kit.cyl(brass, 0.113, 0.113, 0.04, p.x, p.y + dy, p.z, 9)
    if (last)
      for (const dy of [0.5, 0.91]) cord(kit, last.clone().setY(last.y + dy), p.clone().setY(p.y + dy), 0.18, 0.031)
    last = p
  }
}

export function timberBridge(kit, b, length, deckY, height) {
  const garden = ['drum', 'sakura'].includes(b.id)
  const paint = garden ? 0xb93829 : 0x82432d
  const count = Math.ceil(length / 0.46),
    step = length / count
  const ux = (b.bx - b.ax) / length,
    uz = (b.bz - b.az) / length
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * step
    const pitch = -atan2(deckY(u + step / 2) - deckY(u - step / 2), step)
    plank(kit, grain[i % grain.length], b.width, 0.16, step / cos(pitch) - 0.008, 0, deckY(u) - 0.08, u, pitch)
  }
  const bays = Math.ceil(length / (garden ? 1.85 : 2.9))
  for (const s of [-1, 1]) {
    const x = s * (b.width / 2 - 0.16)
    let last
    for (let j = 0; j <= bays; j++) {
      const u = (j * length) / bays,
        y = deckY(u)
      if (j > 0 && j < bays) {
        kit.cyl(paint, 0.082, 0.117, 1.18, x, y + 0.28, u, 9)
        kit.cyl(slate, 0.13, 0.13, 0.087, x, y + 0.895, u, 9)
        kit.add(new T.SphereGeometry(0.096, 8, 5), brass, x, y + 0.96, u)
      }
      if (j % 2 === 0 && j > 0 && j < bays) {
        const bed = height(b.ax + ux * u + uz * x, b.az + uz * u - ux * x) - 0.35
        const h = y - 0.26 - bed
        if (h > 0.2) {
          kit.cyl(heartwood, 0.205, 0.247, h, x, bed + h / 2, u, 10)
          kit.cyl(0x988582, 0.32, 0.4, min(h, 0.95), x, bed + min(h, 0.95) / 2, u, 9)
          kit.cyl(slate, 0.23, 0.23, 0.11, x, y - 0.48, u, 10)
          if (s === 1) plank(kit, heartwood, b.width + 0.18, 0.24, 0.44, 0, y - 0.29, u)
          if (h > 1.7) kit.beam(heartwood, 0.095, v(x, y - 1.85, u), v(-x, y - 0.43, u))
        }
      }
      if (last) {
        for (const dy of [-0.25, 0.37, 0.81]) {
          const a = v(x, last.y + dy, last.u),
            p = v(x, y + dy, u)
          kit.beam(dy < 0 ? heartwood : paint, dy < 0 ? 0.145 : dy > 0.6 ? 0.081 : 0.041, a, p, 8)
        }
        if (garden)
          for (let k = 1; k <= 4; k++) {
            const t = k / 5
            kit.cyl(
              paint,
              0.037,
              0.037,
              0.79,
              x,
              T.MathUtils.lerp(last.y, y, t) + 0.4,
              T.MathUtils.lerp(last.u, u, t),
              6
            )
          }
      }
      last = { y, u }
    }
  }
}

export function buildStairs(scene, obstacles, floors) {
  for (const s of STAIRS) {
    const kit = modelKit()
    const length = hypot(s.endX - s.x, s.endZ - s.z)
    const ux = (s.endX - s.x) / length,
      uz = (s.endZ - s.z) / length
    const n = Math.ceil((s.top - s.base) / 0.18),
      step = length / n
    const at = (u, v = 0) =>
      new T.Vector3(s.x + ux * u + uz * v, s.base + ((s.top - s.base) * u) / length, s.z + uz * u - ux * v)
    for (let i = 0; i < n; i++) {
      const p = at((i + 0.5) * step)
      plank(kit, grain[i % 5], s.width, 0.25, step + 0.018, p.x, p.y - 0.115, p.z, 0, atan2(ux, uz))
    }
    for (const side of [-1, 1]) {
      const a = at(0, side * (s.width / 2 - 0.1)),
        b = at(length, side * (s.width / 2 - 0.1))
      ropeRail(kit, obstacles, a, b, Math.ceil(length / 2))
      kit.beam(heartwood, 0.115, a.clone().setY(a.y - 0.24), b.clone().setY(b.y - 0.24))
    }
    const mesh = finishTimber(kit, scene)
    mesh.name = 'Steps to ' + s.endZ
    floors.push((x, z, feet) => {
      const u = (x - s.x) * ux + (z - s.z) * uz
      if (u < 0 || u > length || Math.abs((x - s.x) * uz - (z - s.z) * ux) > s.width / 2) return -Infinity
      const y = s.base + ((s.top - s.base) * u) / length
      return feet > y - 0.65 ? y : -Infinity
    })
  }
}

export function promenade(scene, height, obstacles, floors) {
  const kit = modelKit(),
    y = 1.58
  const n = 86
  for (let i = 0; i < n; i++) {
    const x = 84 + (44 * (i + 0.5)) / n
    plank(kit, grain[i % 5], 44 / n - 0.009, 0.155, 4.78, x, y - 0.078, 68.7)
  }
  for (const z of [66.42, 70.98]) {
    plank(kit, heartwood, 44.12, 0.22, 0.21, 106, y - 0.105, z)
    for (let i = 0; i <= 11; i++) {
      const x = 84.2 + i * 3.96,
        bottom = min(y - 0.5, height(x, z) - 0.35)
      const h = y - 0.18 - bottom
      kit.cyl(oak, 0.185, 0.21, h, x, bottom + h * 0.5, z, 9)
      kit.cyl(slate, 0.21, 0.21, 0.085, x, y - 0.235, z, 9)
      if (z > 69) plank(kit, heartwood, 0.21, 0.19, 4.69, x, y - 0.25, 68.7)
    }
  }
  for (const [a, b] of [
    [84.1, 86.1],
    [90.1, 121.8],
    [125.9, 127.9]
  ])
    ropeRail(kit, obstacles, v(a, y, 70.94), v(b, y, 70.94), Math.ceil((b - a) / 3.1))
  for (const x of [84, 128]) {
    const s = x < 100 ? -1 : 1
    for (let j = 0; j < 3; j++) {
      const px = x + s * (0.2 + 0.4 * j),
        py = y - 0.06 * j
      plank(kit, grain[j], 0.398, 0.22, 4.6, px, py - 0.11, 68.7)
    }
  }
  for (const x of [91.5, 119.3]) {
    for (let i = 0; i < 4; i++)
      kit.add(new T.TorusGeometry(0.175 + i * 0.045, 0.024, 6, 26), 0xe3b781, x, y + 0.035, 70.36, PI / 2)
  }
  finishTimber(kit, scene).name = 'Harbor promenade'
  floors.push((x, z, feet) => {
    const d = max(0, Math.abs(x - 106) - 22)
    return d <= 1.2 && Math.abs(z - 68.7) <= 2.39 && feet > y - 0.7 ? y - 0.15 * d : -Infinity
  })
  return y
}
