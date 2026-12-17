# Our Little Universe | Archipelago field guide

## Scale and colour

One Three.js unit represents one metre. The East Haven cottage, lighthouse, windmill, existing leaf-card trees and mountain sky set the scale. Check new additions beside the traveler in midday light, against a low sun and under the moon.

| Surface | sRGB | Use |
| --- | --- | --- |
| Limewash | `#ffedcc` | Warm facades and canvas highlights |
| Glazed teal | `#258583` | Shutters, harbor trim and tea ware |
| Terracotta | `#d95b38` | Roofs, festival canvas and pottery |
| Cedar | `#633435` | Recesses, posts and rafters |
| Brass | `#edb458` | Small fittings, lamps and the sun motif |
| Limestone and slate | `#ae9988`, `#716976` | Footings, worn steps and wet rock |
| Leaf and moss | `#75954c`, `#4f783f` | Midtones under the flowering tips |

The 512 × 512 atlas reserves 128 px squares for patterned materials. Aim for about 64 texels/m on visible timber and textiles. Use smaller inset colour swatches for fittings. The rug and roof courses use full motifs. Keep broad planes calm so the highlights at a beveled edge and the shadows under the eaves are legible. Use [Blender bevels](https://docs.blender.org/manual/en/4.5/modeling/meshes/editing/vertex/bevel_vertices.html) and [normal weighting](https://docs.blender.org/manual/de/3.0/modeling/modifiers/modify/weighted_normal.html) to keep large faces visually flat beside narrow fillets.

## Building the view

- **Routes** — Adapt the compact exploration of [A Short Hike](https://www.gdcvault.com/play/1026613/) and the distinct zones of [Palia](https://support.palia.com/hc/en-us/articles/7474497215892-The-World). Frame the next landmark through the current one. The Torii opens onto the red bridge, with the waterfall and climbing path beyond. Use a ridge to reveal the next vista in stages, drawing on [Breath of the Wild landscape analysis](https://www.zachsimms.com/game-dev/design/open-world/). Aim for a small discovery every 15–25 m on walking routes.
- **Joinery** — Follow the context-sensitive detailing discussed by the [Tiny Glade developers](https://80.lv/articles/exclusive-tiny-glade-developers-discuss-bevy-proceduralism-publishers-cozy-games). Carry the roof load through rafters, braces and chamfered posts to a footing. Let canvas drop between anchors. Tie cords to outside posts and keep the walking lane open. Reject box stalls, rigid fabric, posts through decks and wires through canvas.
- **Planting** — For a Ghibli-inspired coastal garden, vary the outline with individual sprigs. Bend leaf normals around the mass, paint the tips lighter and tuck dimensional flower cups between the leaves. The [stylized foliage workflow](https://80.lv/articles/how-to-sculpt-and-texture-props-and-foliage-for-a-stylized-3d-scene) informs this lighting treatment. Avoid bright spherical clumps, flower dots and bare pointed rocks.
- **Water** — Use the readable shoreline shapes in [Wind Waker water analysis](https://www.zeldadungeon.net/watch-this-detailed-technical-analysis-of-wind-wakers-water/) alongside [depth, foam and caustic controls](https://alexander-ameye.gitbook.io/stylized-water/features/shader-properties). Break up foam with moving noise, darken submerged stone, and vary the water colour with depth. Test the whole perimeter after any grading change.
- **Rendering** — Keep the directional cues of [Eastshade’s paths](https://eastshade.com/devblog/) visible when reducing vegetation. Batch repeated parts with [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html), share one GPU atlas, and use matching cutout and wind code for the leaf shadow pass. Switch detailed trees in at 68 m and out at 76 m to limit popping.

## Regeneration and review

Run `blender --background --python blender/build_props.py` from the repository root. Append `-- market_stall tea_pavilion` to select individual models. Each model is saved in `blender/assets/` and exported to `public/models/props/`. Rebuild the entire set when the atlas changes. The game uses diffuse shading with painted detail, a separate lantern material and world-space weathering on coastal stone.

Run `npm test`, `npm run build` and `npm run test:browser`. Review the seven-shard route, the aerial badges and the minimap at gameplay size. Check each approach from both directions and verify that the visible floor, walk height, waterline and barriers agree.
