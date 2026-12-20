# Pass 3 verification

The [catalog](PASS3_CATALOG.md) records geometry, motion, lighting and sheet review for all 104 files. Run npm test and npm run build from the project root. Machine logs and renders live outside Git under .work/pass3-qa and .work/pass3-sheets. Open .work/review.html for the gallery.

## Geometry and animation

Blender 5.2.2 reimported 104 GLBs with no flagged meshes. The 66 core and 22 bonus files from the three waves plus 16 original artisan props total 276,822 source triangles. The hero measures 1.838877 m against the 1.838871 m baseline. Its 69 joints include 30 finger joints and support up to two active influences per vertex. The staff and lantern attach to the right and left hands. The blink closes at 2 s in the 4 s calm idle. There are 27 hero clips and two clips for each of 12 wildlife rigs.

15 animation tests passed within 169 passing tests. Coverage includes normalized weights, quaternions, finger chains, grip sockets, selected loop seams, blink, independent animal clocks and Studio registration. Macro review covered sampled poses. It cannot rule out all intersections between gear and fingers in motion. A few wrist transitions are visibly faceted up close. Editor previews flatten the models. Live gameplay drives the rigs and moving prop parts.

## World and assets

The production audit counted 36,194 objects with zero violations. This includes 141 curated placements across all six regions covering 103 distinct non-player designs. Maximum height mismatch was 0.07593 m against the 0.08 m threshold. The steepest tree was 25.619 degrees against the 26 degree limit. All 16 dungeon returns matched XYZ and yaw exactly. Six boats and the six-light pool were present. The boat reached 23.88 m/s during the route sample.

Production build JS sizes in kB were 2490.42 entry (589.43 gzip) and 151.08 Studio (32.30 gzip). lazyChunkNotLoadedOnBoot was true. No page errors, console errors, warnings or failed requests were recorded during the final screenshot runs or benchmarks. The 23 captures include the actual gameplay rigs with an inspection camera, paused poses, Studio and a Performance check. The reef inspection camera sits under the surface, where the sand appears bright. Local warm particles suggest heat without refraction.

## RTX 3060 results

Uncapped headless Chrome and D3D11 ANGLE, 1440 x 900 viewport. Two three-second requestAnimationFrame windows after 2.5 s settling. Means are arithmetic means of the two FPS results. P99 and maximum report the larger value from either window. GPU load and total used memory are mid-window samples. Program counts are renderer cache sizes. The baseline was measured at the same starting location on 0eaf29d.

Run | Scenario | Buffer | Mean FPS | P99 ms | Max ms | GPU % | MiB | Programs
---|---|---|---:|---:|---:|---|---|---
bench-final | performance | 1094 × 684 | 421.60 | 3.7 | 5.9 | 98 / 98 | 1211 / 1211 | 100 / 100
bench-final | balanced | 1296 × 810 | 333.42 | 9.3 | 14.1 | 99 / 99 | 1241 / 1241 | 100 / 100
bench-final | cinematic | 1440 × 900 | 277.46 | 11.9 | 15.5 | 99 / 99 | 1391 / 1391 | 100 / 100
bench-route-final | day | 1440 × 900 | 274.85 | 11.8 | 16.4 | 99 / 99 | 1469 / 1397 | 57 / 57
bench-route-final | golden | 1440 × 900 | 291.49 | 13.5 | 16.2 | 100 / 100 | 1416 / 1416 | 61 / 61
bench-route-final | night | 1440 × 900 | 209.56 | 22.3 | 23.8 | 100 / 100 | 1421 / 1421 | 65 / 65
bench-route-final | sea | 1440 × 900 | 717.60 | 6.1 | 122.6 | 99 / 94 | 1430 / 1419 | 67 / 70
bench-route-final | dungeon | 1440 × 900 | 751.89 | 6.9 | 71.8 | 100 / 100 | 1573 / 1491 | 109 / 110
bench-route-final | balanced | 1296 × 810 | 339.02 | 8.9 | 12.8 | 99 / 99 | 1349 / 1299 | 85 / 85
bench-route-final | performance | 1094 × 684 | 383.70 | 4.9 | 5.9 | 97 / 91 | 1249 / 1331 | 127 / 127
bench-baseline | performance | n/a | 428.18 | 8.4 | 18.9 | 99 / 99 | 1768 / 1725 | 98 / 98
bench-baseline | balanced | n/a | 349.24 | 9.3 | 11.8 | 99 / 99 | 1754 / 1749 | 98 / 98
bench-baseline | cinematic | n/a | 274.97 | 11.6 | 16.9 | 99 / 99 | 1896 / 1897 | 98 / 98

The original 39.94 FPS Performance result did not recur. At the end of the full route, Performance averaged 383.70 FPS even with 127 cached programs. This does not establish contention in the earlier run or a causal shader regression. At spawn, Performance and Balanced were about 1.5% and 4.5% below the same-session baseline. Cinematic was about 0.9% higher. Two short windows cannot isolate a small regression. The largest isolated frames were 122.6 ms at sea and 71.8 ms inside a dungeon. Their cause is unresolved.

Before and after each window, nvidia-smi sampled global load, memory, clock, power and per-process SM activity. WDDM returned N/A or zero for per-process framebuffer memory and the Windows counters were unavailable. The untracked gallery includes the snapshots and raw log links.
