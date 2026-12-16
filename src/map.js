import { CatmullRomCurve3, Vector3 } from 'three'
import { trails, MAP_HALF, BRIDGE_SPECS, PIER_SPECS, HIGH_WINDMILL_SITE } from './island.js'

const { max, min, abs, sin, cos, PI } = Math
const size = 720,
  half = size / 2
export const scale = half / MAP_HALF
export const pixel = (x) => half + x * scale
export const worldCoord = (u) => (u - half) / scale
const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => max(0, min(t, 1))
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
  // Twin stone bridges
  for (const b of BRIDGE_SPECS) {
    c.strokeStyle = '#243e42'
    c.lineWidth = 8.5
    c.beginPath()
    c.moveTo(pixel(b.ax), pixel(b.az))
    c.lineTo(pixel(b.bx), pixel(b.bz))
    c.stroke()
    c.strokeStyle = '#f3dfba'
    c.lineWidth = 4.5
    c.stroke()
  }
  // Windmill markers at Windmill Ridge & High Windmill Plateau
  for (const [wx, wz] of [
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
  c.lineWidth = 6
  c.strokeStyle = 'rgba(255,237,187,.66)'
  c.stroke()
  c.lineWidth = 2.6
  c.setLineDash([2, 6])
  c.strokeStyle = '#865138'
  c.stroke()
  c.restore()
}

function lighthouse(c) {
  c.save()
  c.translate(pixel(26), pixel(-19))
  c.scale(0.84, 0.84)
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

function labels(c) {
  c.save()
  c.textAlign = 'center'
  c.lineJoin = 'round'
  c.lineWidth = 4.5
  const names = [
    ['Sunward Hill', 11, 66, false, true],
    ['Shell Beach', -56, 72, true, false],
    ['North Pass', -15, -63, false, false],
    ['Dawn Peak', 49, -62, false, false],
    ['East Haven', 96, 17, true, true],
    ['Foxglove', 43, 45, false, false],
    ['Gull Point', -10, 0, true, false],
    ['Lighthouse', 52, -18, false, true],
    ['Windmill Ridge', -48, -68, false, true],
    ['Whispering Birch Grove', -94, -108, false, true],
    ['Starlight Lagoon', 105, 139, true, true],
    ['Misty Crag Overlook', -126, 56, false, true]
  ]
  for (const [text, wx, wz, water, major] of names) {
    c.font = major ? 'italic bold 16px Georgia, serif' : 'italic 14px Georgia, serif'
    const px = pixel(wx),
      py = pixel(wz)
    c.fillStyle = water ? '#ffeecc' : ink
    c.strokeStyle = water ? 'rgba(19,59,68,.84)' : 'rgba(239,228,181,.78)'
    c.strokeText(text, px, py)
    c.fillText(text, px, py)
  }
  c.restore()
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

let plate, terrain
export function drawMap(canvas, height, shards, player, yaw, tracked = null, target = null) {
  const c = canvas.getContext('2d')
  if (!plate || terrain !== height) {
    plate = canvas.ownerDocument.createElement('canvas')
    plate.width = plate.height = size
    const map = plate.getContext('2d')
    topography(map, height)
    trailLines(map)
    structures(map)
    frame(map)
    labels(map)
    lighthouse(map)
    terrain = height
  }
  c.drawImage(plate, 0, 0)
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

export function shardAt(canvas, clientX, clientY, shards) {
  const rect = canvas.getBoundingClientRect()
  const u = ((clientX - rect.left) * size) / rect.width
  const v = ((clientY - rect.top) * size) / rect.height
  return shards.find((s) => !s.found && Math.hypot(pixel(s.x) - u, pixel(s.z) - v) < 36)
}
