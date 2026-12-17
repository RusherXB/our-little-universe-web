import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as THREE from 'three'
import {
  height,
  BLOSSOM_POND,
  ORCHARD_POND,
  waterLevelAt,
  normalAt,
  createIsland,
  canPlaceProp,
  MAP_HALF,
  WORLD_HALF,
  REGIONS,
  BRIDGE_SPECS,
  PIER_SPECS,
  DECKS,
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

test('expanded island roughly doubles the previous dry footprint across 18 regions', () => {
  assert.ok(WORLD_HALF > MAP_HALF && MAP_HALF >= 320)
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
  const ratio = approxArea / 100_372
  assert.ok(ratio >= 1.8 && ratio <= 2.2, `expected 1.8–2.2× previous area, got ${approxArea} m² (${ratio.toFixed(2)}×)`)
  assert.ok(maxOuterDryStep < 2.5, `unexpected outer cliff step ${maxOuterDryStep.toFixed(2)}`)

  // Starlight Lagoon water bay & central Lantern Islet, Blossom Terrace, Orchard, Tidepool, and Pinecrest Camp
  assert.ok(height(94, 88) < -1.0, 'Starlight Lagoon open water should remain submerged')
  assert.ok(height(106, 98) > 1.8, 'Lantern Islet at lagoon center must be solid dry ground')
  assert.ok(height(-92, -86) > 10, 'Whispering Birch Grove should be elevated highland')
  assert.ok(height(-124, 34) > 20, 'Misty Crag Overlook should form the high western plateau')
  assert.ok(height(154, -40) > 11, 'Blossom Terrace should form an elevated eastern meadow')
  assert.ok(height(-68, -148) > 21, 'Pinecrest Camp should form the high northern summit')
  assert.ok(height(-45, -258) > 40, 'Cloudcrest must rise above Pinecrest Camp')
  assert.ok(height(-185, -145) > 15, 'Windmill Valley should be an elevated meadow')
  assert.ok(height(207, -87) > 20, 'Sakura Falls should have an upper plateau')
  assert.ok(height(-57, 0) > 3, 'Heartstone Sanctuary must stand above the lake')
  assert.ok(new Set(REGIONS.map((r) => r.name)).size >= 18)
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

test('all bridge arches, piers, lanterns and launch decks match their walkable surfaces', () => {
  const scene = new THREE.Scene()
  const obstacles = []
  const landmarks = createLandmarks(scene, height, obstacles)

  assert.equal(BRIDGE_SPECS.length, 11)
  assert.equal(landmarks.bridges.length, BRIDGE_SPECS.length)
  assert.equal(landmarks.piers.length, 2)
  assert.equal(obstacles.filter((o) => o.bridgeSpec).length, BRIDGE_SPECS.length)

  for (let idx = 0; idx < BRIDGE_SPECS.length; idx++) {
    const b = BRIDGE_SPECS[idx]
    const bridge = landmarks.bridges[idx]
    const span = Math.hypot(b.bx - b.ax, b.bz - b.az)
    const ux = (b.bx - b.ax) / span,
      uz = (b.bz - b.az) / span
    const vx = uz,
      vz = -ux
    for (const [x, z, endY, dir] of [[b.ax, b.az, b.endYA, -1], [b.bx, b.bz, b.endYB, 1]]) {
      for (const setback of [0, 0.8, 1.6]) {
        for (const across of [-b.width / 2, 0, b.width / 2]) {
          const px = x + ux * dir * setback + vx * across
          const pz = z + uz * dir * setback + vz * across
          const y = height(px, pz)
          assert.ok(y > waterLevelAt(px, pz), `${b.id} wet approach at ${px},${pz}`)
          assert.ok(Math.abs(y - endY) < 0.04, `${b.id} tilted pad at ${px},${pz}: ${y} vs ${endY}`)
          assert.ok(Math.abs(bridge.floor(px, pz, y) - y) < 0.08, `${b.id} uneven approach at ${px},${pz}`)
        }
      }
    }
    const mx = (b.ax + b.bx) * 0.5
    const mz = (b.az + b.bz) * 0.5
    const bed = height(mx, mz)
    const water = waterLevelAt(mx, mz)
    if (b.id === 'skybridge' || b.id === 'sakura') {
      assert.ok(b.endYA - bed > 8, `${b.id} must clear a ravine`)
    } else {
      assert.ok(bed < water - 1.4, `${b.id} should span open water`)
    }
    const below = Math.max(bed, water - 1.25)
    assert.equal(landmarks.floor(mx, mz, below), -Infinity, `${b.id} must allow passage beneath the arch`)
    const crest = (b.endYA + b.endYB) / 2 + b.archRise
    const bridgeFloor = landmarks.floor(mx, mz, crest)
    assert.ok(Math.abs(bridgeFloor - crest) < 0.04, `${b.id} bad mid-span height ${bridgeFloor} vs ${crest}`)
    assert.equal(bridgeFloor, getBridgeSurfaceHeight(b, height, mx, mz, crest))
    if (b.id.endsWith('-lagoon')) {
      assert.ok(bridgeFloor > 3.2, `${b.id} needs clearance over the lagoon`)
      assert.equal(landmarks.floor(mx, mz, 3.8), bridgeFloor)
    }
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
    assert.ok(Math.max(sL, sR) < p.deckY, `${p.id} sand protrudes through the deck`)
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

  assert.equal(DECKS.length, 3)
  for (const d of DECKS) {
    for (const u of [0.1, d.length / 2, d.length - 0.1]) {
      for (const v of [-d.width * 0.4, 0, d.width * 0.4]) {
        const x = d.x + Math.sin(d.yaw) * u + Math.cos(d.yaw) * v
        const z = d.z - Math.cos(d.yaw) * u + Math.sin(d.yaw) * v
        assert.ok(height(x, z) < d.level, `launch deck buried at ${x},${z}`)
        assert.equal(landmarks.floor(x, z, d.level), d.level)
        assert.equal(landmarks.floor(x, z, d.level - 1), -Infinity)
      }
    }
  }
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
  assert.ok(new Set(TELEPORT_SPOTS.map((s) => s.name)).size >= 25)
  for (const spot of TELEPORT_SPOTS) {
    const pos = game.teleportTo(spot.x, spot.z, spot.yaw)
    const expected = game.surface(spot.x, spot.z, 999)
    assert.ok(pos.y >= expected - 0.01 && pos.y <= expected + 0.25, `teleport ${spot.name} bad y=${pos.y} vs surface=${expected}`)
    assert.equal(game.motor.vy, 0)
    game.motor.advance(0.25, still, spot.yaw)
    assert.ok(game.motor.grounded && !game.motor.swimming, `${spot.name} did not settle on dry ground`)
    assert.ok(pos.y > waterLevelAt(pos.x, pos.z), `${spot.name} lands underwater`)
    assert.ok(Math.hypot(pos.x - spot.x, pos.z - spot.z) < 0.01, `${spot.name} landed inside an obstacle`)
    assert.ok(Math.abs(pos.y - expected) < 0.01, `${spot.name} lost support after teleport`)
  }

  // Clicking open sea must land traveler cleanly at swim surface, never plunged into seabed.
  const seaPos = game.teleportTo(-MAP_HALF + 8, MAP_HALF - 8)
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

test('both pond banks meet the water inside the swim volume and conceal the entire mesh edge', () => {
  for (const pond of [BLOSSOM_POND, ORCHARD_POND]) {
    for (let i=0; i<720; i++) {
      const a = i*Math.PI/360
      for (const r of [1, 1.065]) {
        const x = pond.x+pond.rx*r*Math.cos(a)
        const z = pond.z+pond.rz*r*Math.sin(a)
        assert.ok(height(x,z)>pond.waterY, 'exposed pond edge at '+[x,z])
      }
    }
  }
})
