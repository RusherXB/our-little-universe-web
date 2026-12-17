import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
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
  TELEPORT_SPOTS,
  trails,
  inStructureFootprint
} from '../src/island.js'
import { createLandmarks, getBridgeSurfaceHeight } from '../src/landmarks.js'
import { createGame } from '../src/game.js'
import {
  pixel,
  worldCoord,
  shardAt,
  scale,
  projectMinimap,
  minimapWindow,
  MINIMAP_CROP,
  mapToWorld,
  minimapToWorld
} from '../src/map.js'

const still = { forward: 0, side: 0, jump: false, turn: 0, tilt: 0 }

test('expanded island reaches ~1.8x previous footprint (~4x base) with flat pads across all 11 regions', () => {
  assert.ok(WORLD_HALF >= 256 && MAP_HALF >= 248)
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
  assert.ok(ratio >= 3.6 && ratio <= 4.6, `expected ~4.1x base land ratio (~1.7x prev), got ${ratio.toFixed(2)}`)
  assert.ok(maxOuterDryStep < 2.5, `unexpected outer cliff step ${maxOuterDryStep.toFixed(2)}`)

  // Starlight Lagoon water bay & central Lantern Islet, Blossom Terrace, Orchard, Tidepool, and Pinecrest Camp
  assert.ok(height(94, 88) < -1.0, 'Starlight Lagoon open water should remain submerged')
  assert.ok(height(106, 98) > 1.8, 'Lantern Islet at lagoon center must be solid dry ground')
  assert.ok(height(-92, -86) > 10, 'Whispering Birch Grove should be elevated highland')
  assert.ok(height(-124, 34) > 20, 'Misty Crag Overlook should form the high western plateau')
  assert.ok(height(154, -40) > 11, 'Blossom Terrace should form an elevated eastern meadow')
  assert.ok(height(-68, -148) > 21, 'Pinecrest Camp should form the high northern summit')
  assert.ok(REGIONS.length >= 11)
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

test('twin lagoon stone bridges, wooden piers, local lanterns, and Misty Crag deck match strict geometry & floor checks', () => {
  const scene = new THREE.Scene()
  const obstacles = []
  const landmarks = createLandmarks(scene, height, obstacles)

  assert.equal(landmarks.bridges.length, 3)
  assert.equal(landmarks.piers.length, 2)
  assert.equal(obstacles.filter((o) => o.bridgeSpec).length, 3)

  for (let idx = 0; idx < BRIDGE_SPECS.length; idx++) {
    const b = BRIDGE_SPECS[idx]
    const bridge = landmarks.bridges[idx]
    const span = Math.hypot(b.bx - b.ax, b.bz - b.az)
    const ux = (b.bx - b.ax) / span,
      uz = (b.bz - b.az) / span
    const vx = uz,
      vz = -ux
    // Verify leveled flat approach pads across both sides (zero diagonal terrain cuts across decks!)
    const padL = height(b.ax + vx * 1.5, b.az + vz * 1.5)
    const padR = height(b.ax - vx * 1.5, b.az - vz * 1.5)
    assert.ok(Math.abs(padL - padR) < 0.08, `${b.id} entry pad tilted sideways: L=${padL}, R=${padR}`)
    assert.ok(height(b.ax, b.az) > 1.0 && height(b.bx, b.bz) > 1.0, `${b.id} abutments must sit on dry land`)
    const mx = (b.ax + b.bx) * 0.5
    const mz = (b.az + b.bz) * 0.5
    assert.ok(height(mx, mz) < -1.4, `${b.id} should span open lagoon water`)
    assert.equal(landmarks.floor(mx, mz, -1.25), -Infinity, `${b.id} must let swimmer pass underneath the arch`)
    const bridgeFloor = landmarks.floor(mx, mz, 3.8)
    assert.ok(bridgeFloor > 3.2, `${b.id} must support player above water at mid-span, got ${bridgeFloor}`)
    assert.equal(bridgeFloor, getBridgeSurfaceHeight(b, height, mx, mz, 3.8))
    // 4 matching corner lantern pillars parented inside bridge THREE.Group with halo Sprites
    assert.equal(bridge.lanterns.length, 4, `${b.id} must have 4 corner lanterns`)
    assert.equal(bridge.sprites.length, 4)
    for (const sp of bridge.sprites) assert.equal(sp.parent, bridge.group)
    assert.ok(inStructureFootprint(mx, mz), `${b.id} midpoint inside structure exclusion footprint`)
  }

  for (let idx = 0; idx < PIER_SPECS.length; idx++) {
    const p = PIER_SPECS[idx]
    const pier = landmarks.piers[idx]
    const plen = Math.hypot(p.dx, p.dz)
    const vx = p.dz / plen,
      vz = -p.dx / plen
    const sL = height(p.x + vx * 1.2, p.z + vz * 1.2)
    const sR = height(p.x - vx * 1.2, p.z - vz * 1.2)
    assert.ok(Math.abs(sL - sR) < 0.08, `${p.id} shore landing pad tilted: L=${sL}, R=${sR}`)
    const tipX = p.x + p.dx * (p.length - 1)
    const tipZ = p.z + p.dz * (p.length - 1)
    assert.ok(height(tipX, tipZ) < -0.5, `${p.id} tip should extend over water`)
    assert.ok(landmarks.floor(tipX, tipZ, p.deckY) >= p.deckY - 0.01, `${p.id} must support player at pier tip`)
    // Zero protruding structural under-deck pilings
    assert.ok(pier.pilings.length >= 6)
    for (const pl of pier.pilings) {
      assert.ok(pl.topY <= pier.deckY - 0.14, `${p.id} piling protrudes above deck: ${pl.topY} > ${pier.deckY - 0.14}`)
    }
    // Every lantern is parented directly inside pierGroup and centered identically on its corner bollard
    assert.equal(pier.lanterns.length, 2, `${p.id} should have 2 end-corner lanterns`)
    assert.equal(pier.sprites.length, 2)
    const lanternBollards = pier.bollards.filter((b) => b.hasLantern)
    assert.equal(lanternBollards.length, 2)
    for (let j = 0; j < 2; j++) {
      assert.equal(pier.sprites[j].parent, pier.group)
      assert.ok(Math.hypot(pier.lanterns[j].x - lanternBollards[j].x, pier.lanterns[j].z - lanternBollards[j].z) < 1e-6)
      assert.ok(Math.hypot(pier.sprites[j].position.x - lanternBollards[j].x, pier.sprites[j].position.z - lanternBollards[j].z) < 1e-6)
    }
  }

  const deckMidX = GLIDE_DECK_SPEC.x + Math.sin(GLIDE_DECK_SPEC.yaw) * 7
  const deckMidZ = GLIDE_DECK_SPEC.z - Math.cos(GLIDE_DECK_SPEC.yaw) * 7
  assert.equal(landmarks.floor(deckMidX, deckMidZ, GLIDE_DECK_SPEC.level), GLIDE_DECK_SPEC.level)
})

test('render distance camera far, fog density, and M overhead aerial mode match full-world specs', () => {
  const noop = () => {}
  const game = createGame(
    { render: noop },
    16 / 9,
    { land: noop, jump: noop, glide: noop, update: noop, collect: noop, win: noop },
    { found: noop, won: noop }
  )
  assert.ok(game.camera.near >= 0.4 && game.camera.far >= 3200)
  game.render(1 / 30, 'play', still)
  assert.ok(game.scene.fog.density <= 0.0016, `expected low gameplay fog density, got ${game.scene.fog.density}`)
  const chasePos = game.camera.position.clone()
  assert.equal(game.aerial, false)

  game.setAerial(true)
  assert.equal(game.aerial, true)
  for (let i = 0; i < 45; i++) game.render(1 / 30, 'play', { ...still, forward: 1 })
  assert.ok(game.camera.position.y > 240, `expected overhead height, got ${game.camera.position.y}`)
  assert.ok(game.scene.fog.density < 0.0005, `expected near-zero aerial fog, got ${game.scene.fog.density}`)
  const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(game.camera.quaternion)
  assert.ok(lookDir.y < -0.99, `expected near-vertical downward view, got y=${lookDir.y}`)

  game.setAerial(false)
  assert.equal(game.aerial, false)
  for (let i = 0; i < 45; i++) game.render(1 / 30, 'play', still)
  assert.ok(game.camera.position.distanceTo(chasePos) < 2, 'camera should smoothly fly back behind traveler')
  assert.ok(game.scene.fog.density > 0.00105 && game.scene.fog.density <= 0.00135, 'fog density should restore on exit')
})

test('Tab 2D map and live desktop minimap project 1:1 with MAP_HALF across core and outer coordinates', () => {
  const expectedScale = 360 / MAP_HALF
  assert.ok(Math.abs(scale - expectedScale) < 1e-9)
  assert.equal(pixel(-MAP_HALF), 0)
  assert.equal(pixel(MAP_HALF), 720)
  assert.ok(Math.abs(worldCoord(pixel(-124)) - -124) < 1e-6)
  assert.ok(Math.abs(worldCoord(pixel(102)) - 102) < 1e-6)

  const rect = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 720, height: 720 }) }
  const edgeShard = { x: 136, z: 86, found: false }
  assert.equal(shardAt(rect, pixel(edgeShard.x), pixel(edgeShard.z), [edgeShard]), edgeShard)

  // Live minimap viewport centers on player and maps relative coordinates identically to pixel().
  const player = { x: 102, z: 92 }
  const win = minimapWindow(player)
  const [mx, my] = projectMinimap(102, 92, player, 220)
  assert.ok(Math.abs(mx - 110) < 1e-6 && Math.abs(my - 110) < 1e-6)
  const [bx, by] = projectMinimap(70, 98, player, 220)
  const expectedBx = ((pixel(70) - win.sx) / MINIMAP_CROP) * 220
  const expectedBy = ((pixel(98) - win.sy) / MINIMAP_CROP) * 220
  assert.ok(Math.abs(bx - expectedBx) < 1e-6 && Math.abs(by - expectedBy) < 1e-6)
})

test('cheat menu teleportTo lands cleanly atop every regional landmark surface', () => {
  const noop = () => {}
  const game = createGame(
    { render: noop },
    16 / 9,
    { land: noop, jump: noop, glide: noop, update: noop, collect: noop, win: noop },
    { found: noop, won: noop }
  )
  assert.ok(TELEPORT_SPOTS.length >= 12)
  for (const spot of TELEPORT_SPOTS) {
    const pos = game.teleportTo(spot.x, spot.z, spot.yaw)
    const expected = game.surface(spot.x, spot.z, 999)
    assert.ok(pos.y >= expected - 0.01 && pos.y <= expected + 0.25, `teleport ${spot.name} bad y=${pos.y} vs surface=${expected}`)
    assert.equal(game.motor.vy, 0)
  }

  // Clicking open sea must land traveler cleanly at swim surface, never plunged into seabed.
  const seaPos = game.teleportTo(-190, 175)
  assert.ok(seaPos.y >= -1.26 && seaPos.y <= -1.2, `sea teleport y=${seaPos.y} out of range`)
  assert.equal(game.motor.swimming, true)
})

test('mapToWorld and minimapToWorld inverse projections round-trip cleanly and all 20 Blender GLB props exist', () => {
  const mapRect = { left: 10, top: 20, width: 720, height: 720 }
  const round = mapToWorld(10 + pixel(-124), 20 + pixel(102), mapRect)
  assert.ok(Math.abs(round.x - -124) < 1e-6 && Math.abs(round.z - 102) < 1e-6)

  const player = { x: 102, z: 92 }
  const miniRect = { left: 16, top: 500, width: 220, height: 220 }
  const [mx, my] = projectMinimap(70, 98, player, 220)
  const miniRound = minimapToWorld(16 + mx, 500 + my, miniRect, player)
  assert.ok(Math.abs(miniRound.x - 70) < 1e-6 && Math.abs(miniRound.z - 98) < 1e-6)

  const expectedGlbs = [
    'tea_pavilion.glb',
    'market_stall.glb',
    'bistro_set.glb',
    'beach_lounger.glb',
    'wooden_rowboat.glb',
    'mooring_post.glb',
    'water_lantern.glb',
    'wishing_well.glb',
    'harbor_barrel.glb',
    'torii_gate.glb',
    'stone_lantern.glb',
    'hay_bale.glb',
    'explorer_tent.glb',
    'split_log_bench.glb',
    'campfire_hearth.glb',
    'observatory_telescope.glb',
    'lily_pad.glb',
    'coastal_crab.glb',
    'fish_school.glb',
    'sea_arch.glb'
  ]
  for (const file of expectedGlbs) {
    assert.ok(fs.existsSync(`public/models/props/${file}`), `missing GLB prop: ${file}`)
  }

  const mainSrc = fs.readFileSync('src/main.js', 'utf8')
  assert.ok(mainSrc.includes("k === 'KeyX'"), 'Cheat Menu must be bound to KeyX')
  assert.ok(!mainSrc.includes("'F1'") && !mainSrc.includes("'Backquote'"), 'F1 and Backquote cheat keys must be removed')
})
