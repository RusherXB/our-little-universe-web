# Our Little Universe

A cozy, stylized 3D open-world exploration game built with Three.js and Web Audio. Wander a windswept twilight island, glide across coastal cliffs, swim through turquoise coves, and gather seven sun shards to rekindle the lighthouse.

![Our Little Universe](out/Title.png)

> **Deployment** — Serve the whole `dist/` directory over HTTP. Vite inlines JavaScript and CSS into `index.html`. The game loads its models and Draco decoder from `models/` and `draco/` beside that file.

---

## World & Technical Features

- **18 mapped regions and 25 destinations** — Follow the waterfalls to Heartstone Lake, cross the Cloudcrest Skybridge, climb Whispering Sakura Falls or follow the harvest road through Sunlit Windmill Valley. The southern causeways connect Coral Haven, Lighthouse Atoll and Driftwood Key. The seven original sun shards still light the beacon.
- **Wildlife and movement** — Look for grazing sheep, gliding ducks, butterflies, bees, gulls, crabs, koi and reef fish. Open the glider in a spiral of wind to climb. Eleven bridges share crossing geometry with the movement system.
- **Water and atmosphere** — Watch koi through the bridge shadows, follow the cascades into Heartstone Lake, and look for the aurora above Cloudcrest. The ocean and raised ponds share depth-aware foam, caustics, refraction and reflected scenery across Golden Hour, Moonlight, Dawn and Midday.
- **Dual Map Views (`M` 3D Aerial Map, `Tab` 2D Chart & Live Desktop Minimap):** Desktop replaces cluttering bottom-left corner icons with a cached real-time 2D minimap (showing traveler direction cone, trails, structures, and shards); press `Tab` for the full 1:1 chart or `M` for an interactive overhead 3D aerial view, with an optional **Click Map to Teleport** toggle synced across the 2D Map, 3D Aerial Map, Minimap, and Cheat Menu.
- **Third-Person Traversal, `Ctrl` Cursor Toggle & Explorer Cheat Menu (`X`):** Spike-guarded 360° free-look camera with automatic Pointer Lock, standalone **`Ctrl`** tap to toggle OS cursor & camera lock cleanly, solid bridge parapet colliders, plus an interactive **`X` Cheat Menu** (Teleport destinations, Click-to-Teleport toggle, Speed multiplier `1×–5×`, Fly Mode, and Time-of-Day presets).
- **Studio-Grade Procedural Web Audio:** 6-channel pause-menu mixer (`Master`, `Music`, `Ocean Waves`, `Water & Splashes`, `Wind & Ambience`, `SFX & Footsteps`) with asymmetric coastal wave envelopes, resonant bubble water synthesis, anti-masking EQ, and dynamic music ducking.
- **Playable Anywhere:** Desktop keyboard/mouse, responsive touch controls (virtual thumbstick + jump/glide button), and a **Graphics · Cinematic / Balanced / Performance** selector with dynamic resolution scaling.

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
| **Look Around (360° Free-Look)** | Move mouse freely (click canvas for Pointer Lock) or `Q` / `E`; tap `Ctrl` to toggle OS cursor & camera lock |
| **Explorer / Cheat Menu** | `X` (Teleport, Click-to-Teleport, Speed Multiplier `1×–5×`, Fly Mode `Space`/`Shift`/`C`, Time Presets) |
| **Tilt & Recenter Camera** | `Z` / Mouse to tilt, `R` to face traveler's heading |
| **Zoom** | Mouse scroll wheel |
| **Face Marked Shard** | `G` or click the compass label |
| **3D Aerial Map** | `M` to toggle overhead 3D view · Drag to pan · Scroll to zoom · Click to teleport (when enabled) · `M` or `Esc` to return |
| **2D Island Map** | `Tab` to toggle · `←` / `→` or click diamond to select · Click anywhere to teleport (when enabled) · `Enter` to face · `Backspace` to clear pin |
| **Cycle Time of Day** | `T` (*Golden hour* → *Moonlight* → *Dawn* → *Midday*) |
| **Toggle HUD / Fullscreen** | `P` / `F` (audio mute button is in the top-right HUD) |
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
| `npm run build` | Build `dist/` with inline code and local model and decoder files |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the Node simulation, cartography, audio and asset suites |
| `npm run test:browser` | After a build, test dev and preview in installed Chrome at 1440 × 900. Set `MIN_FPS` to enforce an optional performance floor. |

---

## Project Structure

```text
├── index.html          # Entry HTML, HUD/menu overlays & metadata
├── vite.config.js      # Vite + single-file production config
├── src/
│   ├── main.js         # Renderer, input loop, preferences & UI wiring
│   ├── game.js         # Core simulation & day/night/collectible loop
│   ├── island.js       # Procedural terrain, flora, trails & obstacles
│   ├── sky.js          # Sky dome, sun and moon, snapped shadow camera
│   ├── water.js        # Bathymetry, pond and ocean mirrors, waves and foam
│   ├── optics.js       # Depth reconstruction, caustics, lamp pools and grading
│   ├── atmosphere.js   # Contact shadows, light shafts, particles and vista details
│   ├── quality.js      # Graphics tiers and actor position buffers
│   ├── beacon.js       # Sun shards, lighthouse tower & lookout deck
│   ├── traveler.js     # Character mesh, scarf & animation state machine
│   ├── glider.js       # Sail glider geometry & wingtip trail particles
│   ├── motion.js       # Movement, swimming, gliding & camera clearance
│   ├── look.js         # Mouse/pointer-lock/touch camera controller
│   ├── map.js          # Procedural canvas topographic & sea depth chart
│   ├── hud.js          # Compass, counters & contextual cues
│   ├── sound.js        # Procedural Web Audio synthesizer & soundscape
│   └── ...             # Coastline, landmarks, wildlife, effects, post-FX
├── blender/            # Prop generator, editable .blend sources and atlas
├── public/             # Runtime GLBs and local Draco decoder
├── tests/              # Headless Node test suite (look, motion, full routes)
├── docs/               # Architecture documentation
└── out/                # Runtime preview captures
```

---

See the [art direction and research notes](docs/ART_DIRECTION.md) and [architecture overview](docs/ARCHITECTURE.md).

## Preview Captures

- [Title Screen](out/Title.png) · [Sunset](out/Sunset.png) · [Moonlight](out/Moonlight.png) · [Gliding](out/Gliding.png) · [Lookout](out/Lookout.png)

---

## License

[MIT](LICENSE)
