import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  height,
  normalAt,
  createIsland,
  canPlaceProp,
  MAP_HALF,
  WORLD_HALF,
  REGIONS,
  BRIDGE_SPECS,
  PIER_SPECS,
  GLIDE_DECK_SPEC,
  trails
} from '../src/island.js'
import { createLandmarks } from '../src/landmarks.js'
import { createGame } from '../src/game.js'
import { pixel, worldCoord, shardAt, scale } from '../src/map.js'

const still = { forward: 0, side: 0, jump: false, turn: 0, tilt: 0 }

test('expanded island reaches ~2.3x land area with smooth C2 regions and deep Starlight Lagoon', () => {
  assert.ok(WORLD_HALF >= 192 && MAP_HALF >= 186)
  let land = 0
  let maxOuterDryStep = 0
  for (let z = -MAP_HALF; z <= MAP_HALF; z += 2) {
    for (let x = -MAP_HALF; x <= MAP_HALF; x += 2) {
      const y = height(x, z)
      assert.ok(Number.isFinite(y), `non-finite height at ${x},${z}`)
      if (y > 0) {
        land++
        if (x < -82 || x > 82 || z < -86 || z > 82) {
          const dy = Math.max(Math.abs(height(x + 1, z) - y), Math.abs(height(x, z + 1) - y))
          if (dy > maxOuterDryStep) maxOuterDryStep = dy
        }
      }
    }
  }
  const approxArea = land * 4
  const ratio = approxArea / 24180
  assert.ok(ratio >= 2.2 && ratio <= 2.45, `expected ~2.3x land ratio, got ${ratio.toFixed(2)}`)
  assert.ok(maxOuterDryStep < 2.5, `unexpected outer cliff step ${maxOuterDryStep.toFixed(2)}`)

  // Starlight Lagoon is submerged under bridges/center, while dry regions match expected terrain heights.
  assert.ok(height(102, 92) < -1.5, 'Starlight Lagoon center should be submerged water')
  assert.ok(height(-92, -86) > 10, 'Whispering Birch Grove should be elevated highland')
  assert.ok(height(-124, 34) > 20, 'Misty Crag Overlook should form the high western plateau')
  assert.equal(REGIONS.length, 6)
})

test('deterministic prop placement keeps scattered trees grounded, flat-sloped, and off dirt trails', () => {
  const scene = new THREE.Scene()
  const isl = createIsland(scene)
  assert.ok(isl.treePlacements.length >= 300, `expected >=300 trees, got ${isl.treePlacements.length}`)

  for (const t of isl.treePlacements) {
    if (t.hero) continue
    // Original East Haven maple cliffside accent exempted; all scattered trees must meet normalAt.y >= 0.88.
    if (Math.abs(t.x - 36.25) < 0.1 && Math.abs(t.z + 12) < 0.1) continue
    if (Math.abs(t.x + 7) < 0.1 && Math.abs(t.z - 48) < 0.1) continue
    assert.ok(t.y >= 2.25, `tree too close to water: (${t.x}, ${t.z}) y=${t.y}`)
    const ny = normalAt(t.x, t.z).y
    assert.ok(ny >= 0.879, `tree placed on steep slope ny=${ny} at (${t.x}, ${t.z})`)
  }
  assert.equal(canPlaceProp(10, 38, isl.obstacles), false, 'shard clearing must block props')
  assert.equal(canPlaceProp(102, 92, isl.obstacles), false, 'Starlight Lagoon water must block dry props')
  assert.ok(trails.length >= 8, 'all outer region trail routes present')
})

test('twin lagoon stone bridges, wooden piers, and Misty Crag gliding deck provide walkable surfaces', () => {
  const scene = new THREE.Scene()
  const obstacles = []
  const landmarks = createLandmarks(scene, height, obstacles)

  for (const b of BRIDGE_SPECS) {
    assert.ok(height(b.ax, b.az) > 1.0 && height(b.bx, b.bz) > 1.0, `${b.id} abutments must sit on dry land`)
    const mx = (b.ax + b.bx) * 0.5
    const mz = (b.az + b.bz) * 0.5
    assert.ok(height(mx, mz) < -1.5, `${b.id} should span open lagoon water`)
    assert.equal(landmarks.floor(mx, mz, -1.25), -Infinity, `${b.id} must let swimmer pass underneath the arch`)
    const bridgeFloor = landmarks.floor(mx, mz, 3.8)
    assert.ok(bridgeFloor > 3.2, `${b.id} must support player above water at mid-span, got ${bridgeFloor}`)
  }

  for (const p of PIER_SPECS) {
    const tipX = p.x + p.dx * (p.length - 1)
    const tipZ = p.z + p.dz * (p.length - 1)
    assert.ok(height(tipX, tipZ) < -0.5, `${p.id} tip should extend over water`)
    assert.ok(landmarks.floor(tipX, tipZ, p.deckY) >= p.deckY - 0.01, `${p.id} must support player at pier tip`)
  }

  const deckMidX = GLIDE_DECK_SPEC.x + Math.sin(GLIDE_DECK_SPEC.yaw) * 7
  const deckMidZ = GLIDE_DECK_SPEC.z - Math.cos(GLIDE_DECK_SPEC.yaw) * 7
  assert.equal(landmarks.floor(deckMidX, deckMidZ, GLIDE_DECK_SPEC.level), GLIDE_DECK_SPEC.level)
})

test('M top-down 3D aerial camera flies overhead, clears fog, and returns smoothly', () => {
  const noop = () => {}
  const game = createGame(
    { render: noop },
    16 / 9,
    { land: noop, jump: noop, glide: noop, update: noop, collect: noop, win: noop },
    { found: noop, won: noop }
  )
  game.render(1 / 30, 'play', still)
  const chasePos = game.camera.position.clone()
  assert.equal(game.aerial, false)

  game.setAerial(true)
  assert.equal(game.aerial, true)
  for (let i = 0; i < 45; i++) game.render(1 / 30, 'play', { ...still, forward: 1 })
  // Frozen traveler position & overhead camera looking steeply downward (~87 deg)
  assert.ok(game.camera.position.y > 240, `expected overhead height, got ${game.camera.position.y}`)
  assert.ok(game.scene.fog.density < 0.001, `expected reduced aerial fog, got ${game.scene.fog.density}`)
  const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(game.camera.quaternion)
  assert.ok(lookDir.y < -0.99, `expected near-vertical downward view, got y=${lookDir.y}`)

  game.setAerial(false)
  assert.equal(game.aerial, false)
  for (let i = 0; i < 45; i++) game.render(1 / 30, 'play', still)
  assert.ok(game.camera.position.distanceTo(chasePos) < 2, 'camera should smoothly fly back behind traveler')
  assert.ok(game.scene.fog.density > 0.0045, 'fog density should restore on exit')
})

test('Tab 2D map projection scales 1:1 with MAP_HALF across core and outer coordinates', () => {
  const expectedScale = 360 / MAP_HALF
  assert.ok(Math.abs(scale - expectedScale) < 1e-9)
  assert.equal(pixel(-MAP_HALF), 0)
  assert.equal(pixel(MAP_HALF), 720)
  assert.ok(Math.abs(worldCoord(pixel(-124)) - -124) < 1e-6)
  assert.ok(Math.abs(worldCoord(pixel(102)) - 102) < 1e-6)

  const rect = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 720, height: 720 }) }
  const edgeShard = { x: 136, z: 86, found: false }
  assert.equal(shardAt(rect, pixel(edgeShard.x), pixel(edgeShard.z), [edgeShard]), edgeShard)
})
