# Sarah and the village gardens

The runtime GLB is based on [Sarah](https://sketchfab.com/3d-models/sarah-493d091b49c64ec196f08ea74f6f6771) by [Casttelan2](https://sketchfab.com/Casttelan2), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original credit is also distributed alongside the model. Changes include coordinate normalization, cutout hair, revised material response, skin weights, a skeleton, and motion clips. The supplied model has its own realistic face and clothing.

Run these from the repository root. Use a separate copy of the static Sketchfab GLB as input. The output path is fixed to `public/models/hero/sarah/sarah.glb`.

```powershell
blender -b --factory-startup --python-exit-code 1 -P blender/pass4/rig.py -- path/to/static-sarah.glb
node blender/pass4/compose.mjs
npm test
npm run build
```

The binding script uses Blender's Python, NumPy and mathutils to write glTF data directly. It assumes the supplied six-mesh vertex layout and is specific to Sarah. It preserves the compressed PNG payloads and original UV attributes. The generated skeleton contains 50 weighted joints and two unweighted attachment sockets. Idle, boat and sitting poses animate eyelid bones. Locomotion adds runtime blinking and damped secondary motion. The seated floor and bench poses are separate takes.

In game, use E near the tea blanket in Haven or the fallen maple bench in Emberleaf. Press E again or move to stand. Talk to the eight seed keepers with E. F8 toggles photo focus and the HUD. The Performance preset bypasses the postprocessing stack. Balanced and Cinematic support the lens controls.

F9 → Photo accepts a local binary glTF with embedded images and a humanoid skeleton. Dropping a file replaces the live model and the equipment preview for this session. Restore Sarah returns to the packaged model. GLB takes with matching names take priority, then a rest-relative rotation fallback uses named limbs or VRM 0/1 humanoid metadata. Other rigs can require pose, socket and material adjustments. Native VRM spring, MToon and expression extensions are not simulated by this loader.

The eight planting centers are in `src/world/hubs.js`. The generator places additional pieces only where the oriented ground footprint passes validation. Unplaced requests are reported as "No fit". The field budget is measured on eligible existing seeds within 24 m of each center and along verges at 2.8–5.2 m, before distance culling. Extra companion tufts and flowers are recorded separately.
