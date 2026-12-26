# Pass 6 · World assets

The eight town roles in public/models/pass6 use a shared human base from Casual Man Rigged, Grab3D, tagged CC0-1.0 in the source armature. The delivered GLBs contain role-specific clothing or accessories, 60 joints and seven clips. These assets are loaded by the resident system.

farm.py contains the Blender authoring script for cow.glb and chicken.glb. It uses the project's Pass 3 wildlife helpers, Pass 5 animation conventions, 512 px texture maps and a Blender import check. It only writes the two farm files under public/models/pass6.

Run npm test for world, motion and asset checks. After npm run build, run node tests/pass6-review.mjs full for the local Chrome screenshot and navigation suite. Run node tests/pass6-review.mjs bench to measure transitions without screenshots. Both use an isolated browser profile and the Vite production preview. The browser harness exposes test hooks in the intercepted response only. The full run uses the packaged Sarah. There is no external model dependency.
