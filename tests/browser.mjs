import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import { REGIONS, TELEPORT_SPOTS } from '../src/island.js'
import { minimapToWorld } from '../src/map.js'

const files = readdirSync('public/models', { recursive: true })
  .filter((file) => file.endsWith('.glb'))
  .map((file) => file.replaceAll('\\', '/'))
for (const file of files) {
  assert.ok(readFileSync('dist/models/' + file).equals(readFileSync('public/models/' + file)), file)
}

async function check(browser, url, dev) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const issues = []
  const loaded = new Set()
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) issues.push(m.text())
  })
  page.on('requestfailed', (r) => issues.push(r.url()))
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.url())
    if (r.ok() && r.url().endsWith('.glb')) loaded.add(r.url().split('/models/').pop())
  })
  await page.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor(...args) {
        super(...args)
        window.audio = this
      }
    }
  })
  // Observe the real game instance in this test browser only. No debug globals in shipping code.
  await page.route(dev ? '**/src/main.js*' : url, async (route) => {
    const response = await route.fetch()
    const code = await response.text()
    const hook = '\nwindow.qa = {game, renderer}\n'
    const body = dev
      ? code + hook
      : code.replace(/(requestAnimationFrame\(loop\);?\s*)(<\/script>)/, '$1' + hook + '$2')
    assert.ok(body.includes(hook))
    await route.fulfill({ response, body })
  })
  try {
    await page.goto(url, { timeout: 90000 })
    await page.waitForFunction(() => window.qa?.game.ready)
    const key = (k) => page.keyboard.press(k)
    const pos = () =>
      page.evaluate(() => {
        const { x, z } = qa.game.motor.position
        return { x, z }
      })
    async function near({ x, z }, margin = 0.1) {
      const p = await pos()
      assert.ok(Math.hypot(p.x - x, p.z - z) < margin, JSON.stringify({ p, x, z }))
    }
    await key('Enter')
    await page.waitForFunction(() => window.audio?.state === 'running')
    await page.waitForTimeout(2000)
    console.log(
      dev ? 'Development' : 'Preview',
      await page.evaluate(() => {
        const gl = qa.renderer.getContext()
        return [
          gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          qa.game.film.enabled,
          audio.state
        ]
      })
    )
    assert.deepEqual([...loaded].sort(), files.filter((f) => f !== 'trees/Bushes.glb').sort())
    async function benchmark(location) {
      const fps = await page.evaluate(async () => {
        const start = performance.now()
        let frames = 0
        do {
          await new Promise(requestAnimationFrame)
          frames++
        } while (performance.now() - start < 3000)
        return (frames * 1000) / (performance.now() - start)
      })
      assert.deepEqual(
        await page.evaluate(() => {
          const gl = qa.renderer.getContext()
          return [gl.drawingBufferWidth, gl.drawingBufferHeight, qa.game.scene.userData.contacts.quality.title]
        }),
        [1440, 900, 'Cinematic']
      )
      console.log(location, fps.toFixed(1), 'FPS')
      assert.ok(fps >= Number(process.env.MIN_FPS || 0))
    }
    await benchmark('Spawn')
    for (const cursor of ['free', 'locked', 'free']) {
      await key('Control')
      assert.equal(await page.getAttribute('body', 'data-cursor'), cursor)
    }
    await key('x')
    assert.equal(await page.locator('.tpBtn').count(), TELEPORT_SPOTS.length)
    assert.equal(await page.locator('.tpCategory').count(), 4)
    await page.click('#cheatClickTeleport')
    for (const id of ['cheat', 'atlas', 'aerial']) {
      assert.equal(await page.getAttribute('#' + id + 'ClickTeleport', 'aria-pressed'), 'true')
    }
    for (const name of [
      'Boardwalk & Market',
      'Heartstone Sanctuary',
      'Blossom Terrace Shrine',
      'Sunlit Windmill Valley'
    ]) {
      const target = TELEPORT_SPOTS.find((t) => t.name === name)
      await page.getByRole('button', { name, exact: true }).click()
      await near(target)
      await page.waitForTimeout(1300)
      await benchmark(name)
      if (name !== 'Sunlit Windmill Valley') await key('x')
    }
    const mini = await page.locator('#minimap').boundingBox()
    const x = Math.floor(mini.x + mini.width * 0.67),
      y = Math.floor(mini.y + mini.height * 0.62)
    const target = minimapToWorld(x, y, { ...mini, left: mini.x, top: mini.y }, await pos())
    await page.mouse.click(x, y)
    await near(target, 1)
    await key('Tab')
    await page.locator('#map').click()
    await near({ x: 0, z: 0 }, 2)
    await key('m')
    await page.waitForFunction(() => qa.game.view.aerial.blend > 0.999)
    const badges = await page
      .locator('.aerialRegion:visible')
      .evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().toJSON()))
    assert.equal(badges.length, REGIONS.length)
    for (const [i, a] of badges.entries()) {
      assert.ok(a.left >= 0 && a.top >= 0 && a.right <= 1440 && a.bottom <= 900)
      for (const b of badges.slice(i + 1))
        assert.ok(a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top)
    }
    const point = await page.evaluate(() => qa.game.raycastGroundAndWater(0.25, 0))
    await page.mouse.click(900, 450)
    await near(point, 1)
    assert.equal(await page.getAttribute('body', 'data-aerial'), null)
    assert.equal(await page.getAttribute('body', 'data-cursor'), 'free')
    // Visit every menu entry with the same click path as a player. The
    // header should fit even when the nearest region has a long name.
    for (const destination of TELEPORT_SPOTS) {
      await key('x')
      await page.getByRole('button', { name: destination.name, exact: true }).click()
      await page.waitForFunction(() => !document.querySelector('#minimapWrap').hidden)
      await near(destination)
      const fits = await page
        .locator('#minimapTitle')
        .evaluate((title) => title.textContent.length > 0 && title.scrollWidth <= title.clientWidth + 1)
      assert.ok(fits, 'Clipped minimap header at ' + destination.name)
    }
    await key('Escape')
    for (const [name, pixels, film] of [
      ['Balanced', 2048, true],
      ['Performance', 1024, false],
      ['Cinematic', 4096, true]
    ]) {
      await page.click('#quality')
      assert.equal(await page.textContent('#quality'), 'Graphics · ' + name)
      await page.waitForFunction(
        ([resolution, enabled]) => {
          const game = qa.game
          const sun = game.scene.children.find((node) => node.isDirectionalLight && node.castShadow)
          return game.film.enabled === enabled && sun.shadow.map?.width === resolution
        },
        [pixels, film]
      )
    }
    await page.click('#resume')
    assert.equal(await page.evaluate(() => audio.state), 'running')
    assert.deepEqual(issues, [])
    console.log(loaded.size, 'models loaded, controls and labels passed, no browser issues')
  } finally {
    if (issues.length) console.error(issues)
    await page.close()
  }
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-gpu-vsync',
    '--disable-frame-rate-limit',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])
  ]
})
try {
  for (const dev of [true, false]) {
    const config = { configLoader: 'native', server: { port: 5192 }, preview: { port: 4192 } }
    const server = dev ? await createServer(config) : await preview(config)
    try {
      if (dev) await server.listen()
      await check(browser, server.resolvedUrls.local[0], dev)
    } finally {
      await server.close()
    }
  }
} finally {
  await browser.close()
}
