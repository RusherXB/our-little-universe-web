# Our Little Universe

A cozy, stylized 3D open-world exploration game built with Three.js and Web Audio. Wander a windswept twilight island, glide across coastal cliffs, swim through turquoise coves, and gather seven sun shards to rekindle the lighthouse.

![Our Little Universe](out/Title.png)

> **Self-contained production build:** Running `npm run build` outputs a single offline-ready `dist/index.html` bundle with all meshes, shaders, cartography, and synthesized audio generated entirely in code.

---

## World & Technical Features

- **Stylized Procedural Island:** Deterministic terrain height field with winding trails, coastal cliffs, meadows, wildflowers, pine groves, clinker sailboats, a cliffside windmill, and warm lanterns.
- **Dynamic Water & Atmosphere:** Custom GLSL sky dome with four time-of-day presets (*Golden hour*, *Moonlight*, *Dawn*, *Midday*), distant mountain mist, starlight, fireflies, camera-reflected ocean water, and shoreline depth foam.
- **Third-Person Traversal:** Responsive ground movement, sprint, jump grace/buffering, automatic swimming in deep water, and a deployable glider sail with banking, braking, and wingtip contrails.
- **Interactive Island Map & Compass:** Live compass strip with directional shard indicator and a procedurally rendered topographic/bathymetric chart featuring contour lines, coastal sounding rings, trails, and interactive shard pins.
- **Procedural Web Audio Soundscape:** Synthesized ambient score, spatialized wind/surf/sail physics layers, surface-aware footsteps, harmonic shard chimes, and beacon ignition audio—initialized cleanly on first user interaction.
- **Playable Anywhere:** Desktop keyboard/mouse (pointer lock or right-drag fallback), responsive touch controls (virtual thumbstick + jump/glide button), and a **Graphics · Cinematic / Performance** toggle with dynamic resolution scaling.

---

## Controls

| Action | Keyboard & Mouse |
| --- | --- |
| **Begin / Continue** | `Enter` or `Space` (title screen) |
| **Move** | `W A S D` or Arrow keys |
| **Sprint** | Hold `Shift` |
| **Jump** | Tap `Space` |
| **Glide** | Hold `Space` through a jump or while falling (release to fold sail) |
| **Steer in Flight** | Look toward your course, bank with `A` / `D`, brake with `S`, boost with `Shift` |
| **Look Around** | Hold **Right Mouse Button** and move mouse, or turn with `Q` / `E` |
| **Tilt & Recenter Camera** | `Z` / `X` to tilt, `R` to face traveler's heading |
| **Zoom** | Mouse scroll wheel |
| **Face Marked Shard** | `G` or click the compass label |
| **Island Map** | `Tab` to toggle · `←` / `→` or click diamond to select · `Enter` to face · `Backspace` to clear pin |
| **Cycle Time of Day** | `T` (*Golden hour* → *Moonlight* → *Dawn* → *Midday*) |
| **Toggle HUD / Mute / Fullscreen** | `P` / `M` / `F` |
| **Help / Pause** | `H` / `Esc` |

On touchscreens, use the left thumbstick to move (push to the outer edge to sprint), drag anywhere on the screen to look around, and tap or hold the jump arrow to leap and glide.

---

## Local Setup & Development

Requires **Node.js** and **npm**:

```sh
git clone https://github.com/RusherXB/our-little-universe-web.git
cd our-little-universe-web
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173/`) in any WebGL 2 browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the self-contained single-file production bundle (`dist/index.html`) |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run all 38 headless simulation tests (`node tests/run.mjs`) |

---

## Project Structure

```text
├── index.html          # Entry HTML, HUD/menu overlays & metadata
├── vite.config.js      # Vite + single-file production config
├── src/
│   ├── main.js         # Renderer, input loop, preferences & UI wiring
│   ├── game.js         # Core simulation & day/night/collectible loop
│   ├── island.js       # Procedural terrain, flora, trails & obstacles
│   ├── sky.js          # Sky dome shader, lighting & reflected ocean water
│   ├── beacon.js       # Sun shards, lighthouse tower & lookout deck
│   ├── traveler.js     # Character mesh, scarf & animation state machine
│   ├── glider.js       # Sail glider geometry & wingtip trail particles
│   ├── motion.js       # Movement, swimming, gliding & camera clearance
│   ├── look.js         # Mouse/pointer-lock/touch camera controller
│   ├── map.js          # Procedural canvas topographic & sea depth chart
│   ├── hud.js          # Compass, counters & contextual cues
│   ├── sound.js        # Procedural Web Audio synthesizer & soundscape
│   └── ...             # Coastline, landmarks, wildlife, effects, post-FX
├── tests/              # Headless Node test suite (look, motion, full routes)
├── docs/               # Architecture documentation
└── out/                # Runtime preview captures
```

---

## Preview Captures

- [Title Screen](out/Title.png) · [Sunset](out/Sunset.png) · [Moonlight](out/Moonlight.png) · [Gliding](out/Gliding.png) · [Lookout](out/Lookout.png)

---

## License

[MIT](LICENSE)
