# Our Little Universe — Architecture Overview

**Our Little Universe** combines deterministic Three.js terrain, hand-authored Blender geometry, instanced foliage, GLSL water and synthesized Web Audio. The production server must serve the full contents of `dist/` at the same base path.

## Module Breakdown (`src/`)

- **`main.js`** — Application entry point, WebGL 2 renderer setup, dynamic resolution scaling, keyboard/mouse/touch input loop, HUD/menu/map orchestration, and persistent localStorage preferences.
- **`game.js`** — Core simulation coordinator linking terrain height fields, day/night cycle presets, collectibles, beacon state, camera rig, and cinematic finale.
- **`island.js`** — Deterministic island height field, vertex coloring, ambient occlusion baking, footpaths, grass, wildflowers, trees, rocks, and obstacles.
- **`sky.js`** — Atmospheric sky dome shader, sun/moon/star cycle, mountain mist, directional lighting, camera-reflected water surface, and shoreline depth foam texture.
- **`coast.js`, `landmarks.js`, `joinery.js`, `sanctuaries.js` and `hinterland.js`** build boats, buildings, crossings and regional props. Walkable surfaces register height functions with the game. Rails use the local frame of each segment.
- **`propsLoader.js` and `foliage.js`** load Blender props and tree models, share the painted atlas and batch procedural flowers and leaf cards.
- **`waterscape.js`, `wildlife.js`, `aquatic.js` and `animals.js`** handle cascades, pond banks, habitat sampling and animal animation.
- **`traveler.js` & `glider.js` & `effects.js`** — Articulated explorer character, scarf physics, deployable sail glider with wingtip trails, footsteps, splash particles, and fireflies.
- **`beacon.js` & `finale.js`** — Seven collectible sun shards, lighthouse tower with stairs and lookout deck, beacon ignition, and post-victory camera framing.
- **`motion.js` & `look.js` & `navigation.js` & `visibility.js`** — Frame-rate-independent movement, jump grace/buffering, gliding/swimming physics, terrain-aware camera clearance, pointer-lock/drag look, shard waypoint tracking, and camera-to-player occlusion fading.
- **`map.js` & `hud.js` & `game.css`** — Offscreen topographic & bathymetric canvas map, live compass strip, sighting diamond, responsive menus, and touch controls.
- **`film.js`** — Post-processing bloom/color pass with automatic fallback and performance mode toggle.
- **`sound.js`** — Generative Web Audio engine producing the multi-bar ambient score, dynamic wind/surf/sail layers, footsteps, shard chimes, and beacon horn.

## Automated Tests (`tests/`)

Run `npm test` for the movement, camera, seven-shard journey, world, crossings, wildlife, audio, map projection and GLB tests. The area estimate counts samples above sea level on a 2 m grid. It measures land footprint and includes the raised pond beds.

After `npm run build`, run `npm run test:browser` with Chrome installed. The test starts fresh Vite development and preview servers. It checks model delivery, audio startup, Ctrl, X, aerial labels and player movement after real clicks on all three maps. Test-only instrumentation observes the game through a Playwright response hook. No global test API ships in the game.
