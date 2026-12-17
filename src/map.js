import { CatmullRomCurve3, Vector3 } from 'three'
import {
  trails,
  REGIONS, VILLAGE, VALLEY_MILLS, STAIRS,
  MAP_HALF,
  BRIDGE_SPECS,
  PIER_SPECS,
  HIGH_WINDMILL_SITE,
  COTTAGE_SITES,
  LANTERN_ISLET_SITE,
  BLOSSOM_POND,
  ORCHARD_POND,
  CAMPFIRE_SITES
} from './island.js'

const { max, min, abs, sin, cos, PI } = Math
const size = 720,
  half = size / 2
export const scale = half / MAP_HALF
export const MINIMAP_CROP = 128
export const pixel = (x) => half + x * scale
export const worldCoord = (u) => (u - half) / scale

export function mapToWorld(clientX, clientY, rect) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, z: 0 }
  const u = ((clientX - rect.left) * size) / rect.width
  const v = ((clientY - rect.top) * size) / rect.height
  return {
    x: clampRange(worldCoord(u), -MAP_HALF, MAP_HALF),
    z: clampRange(worldCoord(v), -MAP_HALF, MAP_HALF)
  }
}

export function minimapToWorld(clientX, clientY, rect, player, cropSize = MINIMAP_CROP) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return { x: player?.x || 0, z: player?.z || 0 }
  const { sx, sy } = minimapWindow(player || { x: 0, z: 0 }, cropSize)
  const u = sx + ((clientX - rect.left) / rect.width) * cropSize
  const v = sy + ((clientY - rect.top) / rect.height) * cropSize
  return {
    x: clampRange(worldCoord(u), -MAP_HALF, MAP_HALF),
    z: clampRange(worldCoord(v), -MAP_HALF, MAP_HALF)
  }
}
const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => max(0, min(t, 1))
const clampRange = (v, lo, hi) => max(lo, min(hi, v))
const sea = '#153942',
  paper = '#f1dda3',
  brass = '#d2af69',
  ink = '#203f3e'

function polygon(c, points, fill, stroke, width = 1) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  if (fill) {
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function circle(c, x, y, r, fill, stroke, width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, 2 * PI)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}

// Map the exact play surface. A two-pass distance field gives the sea its
// concentric sounding lines without relying on the depth of the seabed.
function topography(c, height) {
  const image = c.createImageData(size, size),
    data = image.data
  const field = new Float32Array(size * size),
    distance = new Float32Array(size * size)
  for (let i = 0; i < field.length; i++) {
    const h = height(((i % size) - half) / scale, (Math.floor(i / size) - half) / scale)
    field[i] = h
    if (h <= 0)
      distance[i] = min(
        200,
        1 + distance[i - size] || 200,
        1 + distance[i - 1] || 200,
        Math.SQRT2 + distance[i - size - 1] || 200,
        Math.SQRT2 + distance[i - size + 1] || 200
      )
  }
  for (let i = field.length - 1; i >= 0; i--) {
    if (distance[i])
      distance[i] = min(
        distance[i],
        1 + distance[i + size] || 200,
        1 + distance[i + 1] || 200,
        Math.SQRT2 + distance[i + size - 1] || 200,
        Math.SQRT2 + distance[i + size + 1] || 200
      )
  }

  let seed = 27
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const grain = 15 * (seed / 4294967296 - 0.5)
    const x = i % size,
      y = Math.floor(i / size),
      h = field[i],
      d = distance[i]
    const edge = 1 - (0.16 * ((x - half) ** 2 + (y - half) ** 2)) / half ** 2
    let r, g, b
    if (d) {
      const shallows = Math.exp(-d * 0.059)
      const rings = d < 2 ? 86 : abs(d - 7) < 0.68 ? 46 : abs(d - 14) < 0.63 ? 26 : abs(d - 24) < 0.6 ? 15 : 0
      const grid = x % 75 === 60 || y % 75 === 60 ? 9 : 0
      const light = grid + rings + grain * 0.42 + 2 * sin(y * 0.35 + 2 * sin(x * 0.04))
      r = (24 + 55 * shallows + light) * edge
      g = (71 + 88 * shallows + light) * edge
      b = (81 + 68 * shallows + light) * edge
    } else {
      const dx = field[i + 1] - field[i - 1],
        dy = field[i + size] - field[i - size]
      const grad = Math.hypot(dx, dy)
      const shore = clamp((2.6 - h) * 0.76)
      const slope = (dx + dy) / (0.56 + grad)
      const elevation = clamp(h / 21)
      const contour = clamp(1.15 - abs(h - Math.round(h / 3) * 3) / (0.008 + 0.72 * grad))
      const tint = sin(x * 0.06 + sin(y * 0.05)) * 4 + cos(x * 0.17 - y * 0.14) * 2
      const light = 42 * slope - 28 * contour + grain + tint
      r = mix(197 - 94 * elevation, 243, shore) + light
      g = mix(204 - 56 * elevation, 217, shore) + light
      b = mix(149 - 39 * elevation, 154, shore) + light
      if (h < 0.07 + 0.45 * grad) {
        r = 253 + grain
        g = 231 + grain
        b = 177 + grain
      }
    }
    data[4 * i] = r
    data[4 * i + 1] = g
    data[4 * i + 2] = b
    data[4 * i + 3] = 255
  }
  c.putImageData(image, 0, 0)
}

function compass(c, x, y) {
  c.save()
  c.translate(x, y)
  circle(c, 0, 0, 37, null, brass, 1.1)
  circle(c, 0, 0, 32, null, brass, 0.85)
  c.fillStyle = paper
  c.textAlign = 'center'
  c.font = '19px Georgia, serif'
  c.fillText('N', 0, -55)
  for (let i = 0; i < 32; i++) {
    polygon(
      c,
      [
        [0, 37],
        [0, i % 2 ? 40 : 43]
      ],
      null,
      brass,
      1.1
    )
    c.rotate(PI / 16)
  }
  for (let i = 0; i < 8; i++) {
    const reach = i % 2 ? 48 : 29
    polygon(
      c,
      [
        [0, reach],
        [-7, 7],
        [0, 0]
      ],
      paper
    )
    polygon(
      c,
      [
        [0, reach],
        [7, 7],
        [0, 0]
      ],
      sea,
      paper
    )
    c.rotate(PI / 4)
  }
  circle(c, 0, 0, 7, sea, paper)
  circle(c, 0, 0, 3, paper)
  c.restore()
}

function frame(c) {
  c.strokeStyle = brass
  c.lineWidth = 1.25
  c.strokeRect(9, 9, size - 18, size - 18)
  c.lineWidth = 0.75
  c.strokeRect(15, 15, size - 30, size - 30)
  c.save()
  for (let i = 0; i < 4; i++) {
    polygon(
      c,
      [
        [15, 15],
        [37, 15],
        [15, 37]
      ],
      brass
    )
    for (let x = 60; x < size; x += 25) {
      polygon(
        c,
        [
          [x, 15],
          [x, x % 75 === 60 ? 24 : 19]
        ],
        null,
        brass
      )
    }
    c.translate(size, 0)
    c.rotate(PI / 2)
  }
  c.restore()
  compass(c, 614, 108)
  // Fifty metres on the ground, five divisions of ten metres.
  const barW = 50 * scale
  const stepW = barW / 5
  c.fillStyle = paper
  c.textAlign = 'center'
  c.font = '18px Georgia, serif'
  c.fillText('50 m', 55 + barW / 2, 630)
  for (let j = 0; j < 5; j++) {
    c.fillStyle = j % 2 ? sea : paper
    c.fillRect(55 + j * stepW, 640, stepW, 6)
  }
  c.strokeStyle = paper
  c.strokeRect(55, 640, barW, 6)
}

function structures(c) {
  c.save()
  c.lineCap = 'round'
  // Highland freshwater ponds
  for (const pond of [BLOSSOM_POND, ORCHARD_POND]) {
    c.beginPath()
    c.ellipse(pixel(pond.x), pixel(pond.z), pond.rx * scale, pond.rz * scale, 0, 0, PI * 2)
    c.fillStyle = '#3898a1'
    c.fill()
    c.lineWidth = 1.4
    c.strokeStyle = '#ffecbc'
    c.stroke()
  }
  // Seaside boardwalk & Lantern Islet pavilion
  c.fillStyle = '#99603b'
  c.fillRect(pixel(84), pixel(66.5), (128 - 84) * scale, 4 * scale)
  circle(c, pixel(LANTERN_ISLET_SITE.x), pixel(LANTERN_ISLET_SITE.z), 5.6, '#d95b38', '#223d42', 1.8)
  // Wooden piers
  for (const p of PIER_SPECS) {
    c.strokeStyle = '#6f422d'
    c.lineWidth = 6
    c.beginPath()
    c.moveTo(pixel(p.x), pixel(p.z))
    c.lineTo(pixel(p.x + p.dx * p.length), pixel(p.z + p.dz * p.length))
    c.stroke()
    c.strokeStyle = '#e8c48b'
    c.lineWidth = 3
    c.stroke()
  }
  // Arched stone bridges
  for (const b of [...BRIDGE_SPECS, ...STAIRS.map(s => ({ax:s.x, az:s.z, bx:s.endX, bz:s.endZ}))]) {
    c.strokeStyle = '#243e42'
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(pixel(b.ax), pixel(b.az))
    c.lineTo(pixel(b.bx), pixel(b.bz))
    c.stroke()
    c.strokeStyle = '#f3dfba'
    c.lineWidth = 2.7
    c.stroke()
  }
  // Campfire hearths
  for (const camp of CAMPFIRE_SITES) {
    circle(c, pixel(camp.x), pixel(camp.z), 4.2, '#ffb648', '#52291f', 1.5)
  }
  // Windmill markers at Windmill Ridge & High Windmill Plateau
  for (const [wx, wz] of [
    ...VALLEY_MILLS,
    [-43, -51.5],
    [HIGH_WINDMILL_SITE.x, HIGH_WINDMILL_SITE.z]
  ]) {
    c.save()
    c.translate(pixel(wx), pixel(wz))
    circle(c, 0, 0, 6, '#f6e7c6', sea, 2.2)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.45
      polygon(
        c,
        [
          [0, 0],
          [cos(a) * 9, sin(a) * 9]
        ],
        null,
        sea,
        2
      )
    }
    c.restore()
  }
  // Cottage roof markers
  for (const site of [...COTTAGE_SITES, ...VILLAGE]) {
    c.save()
    c.translate(pixel(site.x), pixel(site.z))
    polygon(
      c,
      [
        [-5, -4],
        [5, -4],
        [5, 4],
        [-5, 4]
      ],
      '#e25a34',
      '#243d44',
      1.6
    )
    c.restore()
  }
  c.restore()
}

function trailLines(c) {
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  for (const route of trails) {
    const curve = new CatmullRomCurve3(route.map(([x, z]) => new Vector3(x, 0, z)))
    c.moveTo(pixel(route[0][0]), pixel(route[0][1]))
    for (const p of curve.getPoints(route.length * 8)) c.lineTo(pixel(p.x), pixel(p.z))
  }
  c.lineWidth = 3.8
  c.strokeStyle = 'rgba(255,237,187,.66)'
  c.stroke()
  c.lineWidth = 1.6
  c.setLineDash([2, 6])
  c.strokeStyle = '#865138'
  c.stroke()
  c.restore()
}

function lighthouse(c,x=26,z=-19) {
  c.save()
  c.translate(pixel(x), pixel(z))
  c.scale(0.48, 0.48)
  c.lineJoin = 'round'
  c.strokeStyle = sea
  c.lineWidth = 2.7
  polygon(
    c,
    [
      [-20, -24],
      [-4, -19],
      [4, -19],
      [20, -24],
      [20, -14],
      [4, -18],
      [-4, -18],
      [-20, -14]
    ],
    '#ffefae'
  )
  polygon(
    c,
    [
      [-10, 5],
      [-5, -16],
      [5, -16],
      [10, 5]
    ],
    '#ffefd0',
    sea,
    3
  )
  polygon(
    c,
    [
      [-6, -10],
      [6, -10],
      [7, -4],
      [-7, -4]
    ],
    '#bb4e34'
  )
  polygon(
    c,
    [
      [-6, -24],
      [6, -24],
      [6, -15],
      [-6, -15]
    ],
    '#ffbe2a',
    sea,
    2.5
  )
  polygon(
    c,
    [
      [-9, -24],
      [0, -31],
      [9, -24]
    ],
    '#bb4e34',
    sea,
    2.5
  )
  polygon(
    c,
    [
      [-11, 5],
      [11, 5]
    ],
    null,
    sea,
    3
  )
  c.restore()
}

// Atlas lettering and live 3D badges share measured, collision-free slots.
// At close zoom an offscreen landmark never leaves an orphaned label.
export function placeLabel(used, x, y, w, h, width, height, margin=6) {
  if (x<0 || y<0 || x>width || y>height) return null
  for (const shift of [0,-1,1,-2,2,-3,3]) {
    for (const side of [0,1,-1]) {
      const cx = x + side * (w*.5+9), cy=y + shift*(h+3)
      const box={left:cx-w*.5,right:cx+w*.5,top:cy-h*.5,bottom:cy+h*.5}
      if (box.left<margin || box.top<margin || box.right>width-margin || box.bottom>height-margin) continue
      if (used.some(b=>box.left<b.right+3 && box.right>b.left-3 && box.top<b.bottom+3 && box.bottom>b.top-3)) continue
      used.push(box)
      return [cx,cy]
    }
  }
  return null
}

export function regionAt(x,z) {
  let nearest, d=Infinity
  for (const r of REGIONS) {
    const distance = (r.x-x)**2 + (r.z-z)**2
    if (distance < d) { nearest=r; d=distance }
  }
  return nearest.name
}

function labels(c, shards, player) {
  const used=[{left:555,right:675,top:30,bottom:160},{left:40,right:130,top:602,bottom:660}]
  for (const p of [...shards,player,{x:26,z:-19},{x:-108,z:259}]) {
    const x=pixel(p.x), y=pixel(p.z)
    used.push({left:x-13,right:x+13,top:y-16,bottom:y+16})
  }
  c.save()
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='bold italic 15px Georgia, serif'
  c.lineJoin='round'
  for (const region of REGIONS) {
    const x=pixel(region.x), y=pixel(region.z)
    const p=placeLabel(used,x,y-16,c.measureText(region.name).width+10,18,size,size,24)
    if (!p) continue
    if (Math.hypot(x-p[0],y-p[1])>32) polygon(c,[[x,y],p],null,ink,1.4)
    c.fillStyle=region.water ? paper : ink
    c.strokeStyle=region.water ? 'rgba(20,53,62,.94)' : 'rgba(250,237,201,.92)'
    c.lineWidth=4
    c.strokeText(region.name,...p)
    c.fillText(region.name,...p)
  }
  c.restore()
}

function sanctuaryIcons(c) {
  for(const [x,z] of [[-57,0],[154,-40],[-45,-258],[106,98]]) {
    c.save()
    c.translate(pixel(x),pixel(z))
    circle(c,0,0,5.5,sea,brass,1)
    polygon(c,[[-4,-1],[0,-4],[4,-1]],paper)
    for(const dx of [-2,2]) polygon(c,[[dx,-1],[dx,3]],null,paper,1.4)
    c.restore()
  }
}

function pin(c, x, z, found) {
  c.save()
  c.translate(pixel(x), pixel(z))
  c.scale(0.84, 0.84)
  c.lineJoin = 'round'
  if (found) {
    circle(c, 0, 0, 10, ink, paper, 2)
    polygon(
      c,
      [
        [-5, 0],
        [-1, 4],
        [6, -4]
      ],
      null,
      paper,
      2.4
    )
  } else {
    polygon(
      c,
      [
        [0, -18],
        [12, 0],
        [0, 18],
        [-12, 0]
      ],
      '#fff2bc',
      '#4e3624',
      3
    )
    polygon(
      c,
      [
        [0, -12],
        [8, 0],
        [0, 12],
        [-8, 0]
      ],
      '#ffa803'
    )
    polygon(
      c,
      [
        [0, -12],
        [-8, 0],
        [0, 0]
      ],
      '#ffd349'
    )
    polygon(
      c,
      [
        [0, 0],
        [8, 0],
        [0, 12]
      ],
      '#aa5313'
    )
  }
  c.restore()
}

let worldPlate, atlasPlate, terrain
function ensurePlates(doc, height) {
  if (!worldPlate || terrain !== height) {
    worldPlate = doc.createElement('canvas')
    worldPlate.width = worldPlate.height = size
    const base = worldPlate.getContext('2d')
    topography(base, height)
    trailLines(base)
    structures(base)
    sanctuaryIcons(base)
    lighthouse(base)
    lighthouse(base,-108,259)

    atlasPlate = doc.createElement('canvas')
    atlasPlate.width = atlasPlate.height = size
    const full = atlasPlate.getContext('2d')
    full.drawImage(worldPlate, 0, 0)
    frame(full)
    terrain = height
  }
}

export function minimapWindow(player, cropSize = MINIMAP_CROP) {
  const cx = clampRange(pixel(player.x), cropSize * 0.5, size - cropSize * 0.5)
  const cy = clampRange(pixel(player.z), cropSize * 0.5, size - cropSize * 0.5)
  return { sx: cx - cropSize * 0.5, sy: cy - cropSize * 0.5, cropSize }
}

export function projectMinimap(wx, wz, player, miniSize = 220, cropSize = MINIMAP_CROP) {
  const { sx, sy } = minimapWindow(player, cropSize)
  return [((pixel(wx) - sx) / cropSize) * miniSize, ((pixel(wz) - sy) / cropSize) * miniSize]
}

export function drawMap(canvas, height, shards, player, yaw, tracked = null, target = null) {
  const c = canvas.getContext('2d')
  ensurePlates(canvas.ownerDocument, height)
  c.drawImage(atlasPlate, 0, 0)
  labels(c,shards,player)
  if (tracked) {
    c.save()
    c.setLineDash([6, 7])
    c.strokeStyle = '#fff8cc'
    c.shadowColor = '#234739'
    c.shadowBlur = 3
    c.lineWidth = 2.6
    c.beginPath()
    c.moveTo(pixel(player.x), pixel(player.z))
    c.lineTo(pixel(tracked.x), pixel(tracked.z))
    c.stroke()
    c.setLineDash([])
    circle(c, pixel(tracked.x), pixel(tracked.z), 20, null, '#fffae1', 2.8)
    c.restore()
  } else if (target) {
    c.save()
    c.shadowColor = '#234739'
    c.shadowBlur = 3
    circle(c, pixel(target.x), pixel(target.z), 20, null, '#fffae1', 2.8)
    c.restore()
  }
  for (const shard of shards) pin(c, shard.x, shard.z, shard.found)
  c.save()
  c.translate(min(690, max(30, pixel(player.x))), min(690, max(30, pixel(player.z))))
  c.rotate(yaw)
  c.scale(0.84, 0.84)
  c.lineJoin = 'round'
  c.shadowColor = 'rgba(0,28,43,.48)'
  c.shadowBlur = 6
  polygon(
    c,
    [
      [0, -17],
      [12, 13],
      [0, 8],
      [-12, 13]
    ],
    '#fffdf2',
    '#133344',
    3.5
  )
  c.restore()
}

export function drawMinimap(canvas, height, shards, player, yaw, tracked = null, target = null) {
  const c = canvas.getContext('2d')
  const miniSize = canvas.width
  ensurePlates(canvas.ownerDocument, height)
  const { sx, sy, cropSize } = minimapWindow(player)
  const ratio = miniSize / cropSize
  c.clearRect(0, 0, miniSize, miniSize)
  c.drawImage(worldPlate, sx, sy, cropSize, cropSize, 0, 0, miniSize, miniSize)

  const [px, py] = projectMinimap(player.x, player.z, player, miniSize, cropSize)
  const activeGoal = tracked || target
  if (activeGoal) {
    const [gx, gy] = projectMinimap(activeGoal.x, activeGoal.z, player, miniSize, cropSize)
    if (tracked) {
      c.save()
      c.setLineDash([4, 5])
      c.strokeStyle = 'rgba(255, 248, 204, 0.85)'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(px, py)
      c.lineTo(gx, gy)
      c.stroke()
      c.restore()
    }
    if (gx >= -16 && gx <= miniSize + 16 && gy >= -16 && gy <= miniSize + 16) {
      circle(c, gx, gy, 13, null, '#fffae1', 2.2)
    }
  }

  for (const shard of shards) {
    const [ux, uy] = projectMinimap(shard.x, shard.z, player, miniSize, cropSize)
    if (ux < -14 || ux > miniSize + 14 || uy < -14 || uy > miniSize + 14) continue
    c.save()
    c.translate(ux, uy)
    c.scale(shard.found ? 0.56 : 0.62, shard.found ? 0.56 : 0.62)
    c.lineJoin = 'round'
    if (shard.found) {
      circle(c, 0, 0, 9, ink, paper, 2.2)
      polygon(c, [[-4, 0], [-1, 3], [5, -4]], null, paper, 2.4)
    } else {
      polygon(c, [[0, -14], [10, 0], [0, 14], [-10, 0]], '#ffefad', '#4e3624', 2.6)
      polygon(c, [[0, -9], [6, 0], [0, 9], [-6, 0]], '#ffa803')
    }
    c.restore()
  }

  // Soft golden camera view cone + crisp traveler dot/arrow synced live to player & yaw
  c.save()
  c.translate(px, py)
  c.rotate(yaw)
  const coneRadius = 46 * (ratio / (220 / MINIMAP_CROP))
  const grad = c.createRadialGradient(0, 0, 3, 0, 0, coneRadius)
  grad.addColorStop(0, 'rgba(255, 232, 152, 0.48)')
  grad.addColorStop(1, 'rgba(255, 224, 130, 0.0)')
  c.fillStyle = grad
  c.beginPath()
  c.moveTo(0, 0)
  c.arc(0, 0, coneRadius, -PI * 0.5 - 0.52, -PI * 0.5 + 0.52)
  c.closePath()
  c.fill()
  c.lineJoin = 'round'
  polygon(
    c,
    [
      [0, -11],
      [7, 7],
      [0, 4],
      [-7, 7]
    ],
    '#fffdf2',
    '#133344',
    2.6
  )
  c.restore()
}

export function shardAt(canvas, clientX, clientY, shards) {
  const rect = canvas.getBoundingClientRect()
  const u = ((clientX - rect.left) * size) / rect.width
  const v = ((clientY - rect.top) * size) / rect.height
  return shards.find((s) => !s.found && Math.hypot(pixel(s.x) - u, pixel(s.z) - v) < 36)
}
