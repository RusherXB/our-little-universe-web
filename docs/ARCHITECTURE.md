# Our Little Universe — Architecture Overview

**Our Little Universe** is a fully procedural 3D open-world exploration game built with Three.js, Vite, and Web Audio. All geometry, textures, shaders, terrain, vegetation, animations, cartography, and sound effects are synthesized in code with zero external asset files.

## Module Breakdown (`src/`)

- **`main.js`** — Application entry point, WebGL 2 renderer setup, dynamic resolution scaling, keyboard/mouse/touch input loop, HUD/menu/map orchestration, and persistent localStorage preferences.
- **`game.js`** — Core simulation coordinator linking terrain height fields, day/night cycle presets, collectibles, beacon state, camera rig, and cinematic finale.
- **`island.js`** — Deterministic island height field, vertex coloring, ambient occlusion baking, footpaths, grass, wildflowers, trees, rocks, and obstacles.
- **`sky.js`** — Atmospheric sky dome shader, sun/moon/star cycle, mountain mist, directional lighting, camera-reflected water surface, and shoreline depth foam texture.
- **`coast.js` & `landmarks.js` & `wildlife.js`** — Coastal rocks, clinker boats, windmill, signage, lanterns, and ambient island wildlife.
- **`traveler.js` & `glider.js` & `effects.js`** — Articulated explorer character, scarf physics, deployable sail glider with wingtip trails, footsteps, splash particles, and fireflies.
- **`beacon.js` & `finale.js`** — Seven collectible sun shards, lighthouse tower with stairs and lookout deck, beacon ignition, and post-victory camera framing.
- **`motion.js` & `look.js` & `navigation.js` & `visibility.js`** — Frame-rate-independent movement, jump grace/buffering, gliding/swimming physics, terrain-aware camera clearance, pointer-lock/drag look, shard waypoint tracking, and camera-to-player occlusion fading.
- **`map.js` & `hud.js` & `game.css`** — Offscreen topographic & bathymetric canvas map, live compass strip, sighting diamond, responsive menus, and touch controls.
- **`film.js`** — Post-processing bloom/color pass with automatic fallback and performance mode toggle.
- **`sound.js`** — Generative Web Audio engine producing the multi-bar ambient score, dynamic wind/surf/sail layers, footsteps, shard chimes, and beacon horn.

## Automated Tests (`tests/`)

- `tests/run.mjs` runs `node:test` suites across:
  - `tests/look.mjs` (look settings persistence, sensitivity scaling, Y-inversion, pointer-lock & fallback drag)
  - `tests/motion.mjs` (sprint damping, slope traversal, gliding/swimming physics, camera clearance, obstacle deflection)
  - `tests/journey.mjs` (continuous routes through all 7 sun shards, compass/map pins, day presets, lighthouse stairs & lookout)
