import test, { describe, before } from 'node:test'
import assert from 'node:assert/strict'
import { BRIDGE_SPECS, VILLAGE, STAIRS, THERMALS, gradePad, height } from '../src/island.js'
import { createGame } from '../src/game.js'
import { createMotor, thermalLift } from '../src/motion.js'

test('gradePad levels an oriented rectangle and blends smoothly around edges and corners', () => {
  // Rotate a 10 m by 4 m pad off the terrain grid.
  const sample = (u, v, weight) =>
    gradePad(2, 10 + 0.6 * u + 0.8 * v, 5 + 0.8 * u - 0.6 * v, 10, 5, 0.6, 0.8, 2, 5, 10, 4, weight)
  for (const sign of [-1, 1]) {
    assert.equal(sample(5 * sign, -2), 10)
    assert.equal(sample(4 * sign, 1, 0.25), 4)
    assert.ok(Math.abs(sample(7 * sign, 0) - 6) < 1e-8)
    assert.ok(Math.abs(sample(0, 4 * sign) - 6) < 1e-8)
    assert.equal(sample(8 * sign, 5), 2)
    assert.ok(10 - sample(5.01 * sign, 0) < 1e-5)
    assert.ok(sample(8.99 * sign, 0) - 2 < 1e-5)
  }
})

function route(ax, az, bx, bz) {
  const length = Math.hypot(bx - ax, bz - az)
  const ux = (bx - ax) / length,
    uz = (bz - az) / length
  return {
    length,
    yaw: Math.atan2(ux, -uz),
    point: (u, v = 0) => [ax + ux * u - uz * v, az + uz * u + ux * v],
    along: ({ x, z }) => (x - ax) * ux + (z - az) * uz,
    across: ({ x, z }) => (z - az) * ux - (x - ax) * uz
  }
}

// Use the production motor with terrain, landmarks and every generated obstacle.
describe('walkable crossings', () => {
  let motor, surface
  before(() => {
    const noop = () => {}
    const game = createGame(
      { render: noop },
      16 / 9,
      { land: noop, jump: noop, glide: noop, update: noop, collect: noop, win: noop },
      { found: noop, won: noop }
    )
    motor = game.motor
    surface = game.surface
  })

  function walkBothWays(path, label, pad, level) {
    for (const dir of [-1, 1]) {
      const start = dir === 1 ? -pad : path.length + pad
      const end = path.length - start
      motor.reset(...path.point(start), Infinity)
      // A walking pace of 5.2 m/s leaves a little time for acceleration.
      const timeout = (path.length + 2 * pad) / 5 + 1
      for (let frame = 0; frame < 30 * timeout; frame++) {
        motor.advance(1 / 30, { forward: dir, side: 0 }, path.yaw)
        const u = path.along(motor.position)
        const at = `${label} at ${u.toFixed(2)} m, direction ${dir}`
        assert.ok(Math.abs(path.across(motor.position)) < 0.05, `deflected from center on ${at}`)
        if (dir * (end - u) <= 0) break
        assert.ok(motor.grounded && !motor.swimming, `lost footing on ${at}`)
        if (u >= 0 && u <= path.length) {
          assert.ok(Math.abs(motor.position.y - level(u / path.length)) < 0.05, `uneven floor on ${at}`)
        }
      }
      assert.ok(dir * (path.along(motor.position) - end) >= 0, `blocked on ${label}, direction ${dir}`)
    }
  }

  test('every bridge is traversable in both directions from approach to approach', () => {
    for (const b of BRIDGE_SPECS) {
      const path = route(b.ax, b.az, b.bx, b.bz)
      walkBothWays(path, b.id, 2, (t) => b.endYA + (b.endYB - b.endYA) * t + 4 * b.archRise * t * (1 - t))
    }
  })

  test('the lighthouse gallery and the three village doorway steps support landings', () => {
    const y = height(-108, 259)
    motor.reset(-106.3, 259, Infinity)
    assert.ok(Math.abs(motor.position.y - y - 9.98) < 0.01)
    motor.advance(0.4, { forward: 0, side: 1, fast: true }, 0)
    assert.ok(motor.position.x <= -106.19 && motor.grounded)
    for (const { x, y, z, yaw } of VILLAGE)
      for (let i = 0; i < 3; i++) {
        const d = 2.655 + 0.26 * i
        const step = surface(x + d * Math.sin(yaw), z + d * Math.cos(yaw), Infinity)
        assert.ok(Math.abs(step - y - 0.337 + 0.11 * i) < 0.01)
      }
  })

  test('both parapets stop sideways sprints along every span', () => {
    for (const b of BRIDGE_SPECS) {
      const path = route(b.ax, b.az, b.bx, b.bz)
      for (const t of [0.1, 0.5, 0.9]) {
        for (const side of [-1, 1]) {
          motor.reset(...path.point(t * path.length), Infinity)
          const startY = motor.position.y
          motor.advance(0.6, { forward: 0, side, fast: true }, path.yaw)
          const offset = side * path.across(motor.position)
          const gap = b.width / 2 - offset
          const label = `${b.id} t=${t} side=${side}`
          assert.ok(gap >= 0.5 && gap <= 0.7, `${label} stopped ${gap} m from deck edge`)
          assert.ok(motor.grounded && Math.abs(motor.position.y - startY) < 0.01, `${label} left the deck`)
        }
      }
    }
  })

  test('stairs stay above the terrain and support uninterrupted ascent and descent', () => {
    assert.equal(STAIRS.length, 3)
    for (const s of STAIRS) {
      const path = route(s.x, s.z, s.endX, s.endZ)
      const level = (t) => s.base + (s.top - s.base) * t
      for (let i = 1; i < 100; i++) {
        const t = i / 100
        for (const v of [-s.width * 0.4, 0, s.width * 0.4]) {
          const [x, z] = path.point(t * path.length, v)
          assert.ok(height(x, z) <= level(t) + 0.03, `buried stair at ${x},${z}`)
          assert.ok(Math.abs(surface(x, z, level(t)) - level(t)) < 0.04, `stair floor missing at ${x},${z}`)
        }
      }
      walkBothWays(path, `stairs from ${s.x},${s.z}`, 0, level)
    }
  })
})

test('thermals taper at their edges and ceilings and lift only an open glider', () => {
  assert.ok(THERMALS.length >= 6)
  const motor = createMotor(height, [])
  for (const { x, z, base, top, r } of THERMALS) {
    const y = (base + top) / 2
    assert.equal(thermalLift(x, y, z), 1)
    assert.equal(thermalLift(x, base - 0.1, z), 0)
    assert.equal(thermalLift(x, top, z), 0)
    assert.equal(thermalLift(x, y, z + r), 0)
    for (const lift of [thermalLift(x + 0.75 * r, y, z), thermalLift(x, top - 3, z)]) {
      assert.ok(lift > 0 && lift < 1)
    }
    for (const glide of [false, true]) {
      motor.reset(x, z)
      motor.position.y = y
      motor.grounded = motor.swimming = false
      motor.vy = -1
      motor.advance(0.5, { glide, forward: 0, side: 0 }, 0)
      assert.equal(motor.gliding, glide)
      assert.ok(glide ? motor.position.y > y + 2 : motor.position.y < y - 2, `thermal at ${x},${z}, glide=${glide}`)
    }
  }
})
