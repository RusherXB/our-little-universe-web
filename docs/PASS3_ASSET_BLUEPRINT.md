# Pass 3 • Living coast
The inventory in blender/pass3/legacy.json records every original file, mesh triangle count, material, animation and joint graph. Keep these sources for saved worlds. Build with Python from the project root. The table below is generated from plan.py. Dimensions are metres (XYZ), pivot is ground centre, positive Z faces the viewer. Replace target envelopes with measured bounds after export.

## Findings
* The old 1.839 m Mender looks along +Z before the game turns the model by π. Preserve all 22 legacy actions, eight Gear_ groups and Axe visibility. Old WeaponSocket_R / OffhandSocket_L sit at ±.32, .725, .125 along +Y. Add palm sockets and move the emissive lamp target from the backpack to the handheld pane.
* propsLoader flattens nodes and loses animation channels. weather.walkers translates rigid deer, foxes, crabs and owls around fixed ellipses. haven bunnies and wildlife crabs also rely on whole-body transforms. Schools need a spine wave, gliding gulls need banking, resting animals need staggered ears, breath and attention. Use independent articulated actors near the player.
* adventure and frontier request broadleaf on Azure. Use arching palms there. Group the fish at a reef shelf and keep space for the sailing corridor. Use local haze adjustment. Place sign blades where foot and cart paths diverge.
* Haven needs activity at the mill and market, Sunlit needs an orchard edge, Emberleaf a strong silhouette above the canopy, Frostveil a warm resting place near the thermal basin and Tempest a visible source for its arc light. Keep pads, highway and bridge approaches clear.
* Shared materials must preserve vertex tints, unlike the legacy atlas conversion. Use the existing reference cache, six lights, clipmap and distance gates.

## Visual references
[Chibi proportions](https://tips.clip-studio.com/en-us/articles/4958) informed the large eyes and readable masses. [Meadows](https://80.lv/articles/meadows-creating-stylized-nature-in-ue4) and [foliage groups](https://80.lv/articles/stylized-vegetation-animation-shaders) informed wrapping normals. [Principles of animation](https://www.adobe.com/creativecloud/animation/discover/principles-of-animation.html) informed anticipation, follow-through and staggered body movement.

## Production list
An asterisk marks additional designs. The final catalog records individual measured sizes.

File | Worker | Region | Category | Triangle ceiling | Height target | Mode | FX | Light | Material
---|---|---|---|---:|---|---|---|---|---
hero_zael_chibi.glb|hero_new|All|lights|8500|1.839|skin|-|hero_lantern|Traveler
seagull_coastal.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
meadow_fox.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
woodland_deer.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
reef_fish_school.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
sea_turtle.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
arctic_hare.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
snow_owl.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
meadow_butterfly_set.glb|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
shore_crab.glb *|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
pond_koi_trio.glb *|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
songbird_perch.glb *|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
snow_fox_winter.glb *|wildlife|Mixed|props|3200|.1-2|rig|-|-|Fauna
palm_tall.glb|azure_tropical|Azure|trees|8500|4-11|shader|-|-|Cozy
palm_curved.glb|azure_tropical|Azure|trees|8500|4-11|shader|-|-|Cozy
palm_cluster.glb|azure_tropical|Azure|trees|8500|4-11|shader|-|-|Cozy
beach_cabana.glb|azure_tropical|Azure|props|8500|.1-9|shader|-|-|Cozy
beach_chair_deck.glb|azure_tropical|Azure|props|8500|.1-9|shader|-|-|Cozy
coral_fan_set.glb|azure_tropical|Azure|flora|3200|.1-9|shader|-|-|Cozy
giant_clam_shell.glb|azure_tropical|Azure|props|8500|.1-9|shader|-|-|Cozy
driftwood_arch.glb|azure_tropical|Azure|props|8500|.1-9|shader|-|-|Cozy
tiki_lantern_post.glb|azure_tropical|Azure|lights|8500|.1-9|shader|-|lantern|Cozy
anemone_glow_cluster.glb *|azure_tropical|Azure|flora|3200|.1-9|shader|spores|arcane|Cozy
starfish_shell_bed.glb *|azure_tropical|Azure|props|8500|.1-9|shader|-|-|Cozy
surfboard_rack.glb *|azure_tropical|Azure|props|8500|.1-9|shader|-|-|Cozy
road_signpost.glb|roads_harbor_camp|Routes|lights|8500|.1-9|shader|-|lantern|Cozy
wayfarer_tent.glb|roads_harbor_camp|Routes|lights|8500|.1-9|shader|-|lantern|Cozy
camp_cooking_kit.glb|roads_harbor_camp|Routes|lights|8500|.1-9|shader|soup|campfire|Cozy
timber_fence_set.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
cargo_crate_cluster.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
dock_bollard_rope.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
firewood_rack.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
wooden_barrel_rack.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
harbor_crane_davit.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
fishing_drying_rack.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
telescope_overlook.glb|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
stone_cairn_marker.glb *|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
explorer_map_table.glb *|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
anchor_mossy_prop.glb *|roads_harbor_camp|Routes|props|8500|.1-9|shader|-|-|Cozy
waterwheel_mill.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|transform|spray|-|Cozy
stone_fountain.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|jets|-|Cozy
flower_cart.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
market_bunting_line.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
apiary_beehive.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|bees|-|Cozy
garden_arch_wisteria.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
jar_lantern_cluster.glb|haven_sunlit_village|Haven/Sunlit|lights|8500|.1-9|shader|motes|lantern|Cozy
scarecrow_cozy.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
sunlit_flower_patch.glb|haven_sunlit_village|Haven/Sunlit|flora|3200|.1-9|shader|-|-|Cozy
berry_bush_lush.glb|haven_sunlit_village|Haven/Sunlit|flora|3200|.1-9|shader|-|-|Cozy
picnic_tea_blanket.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
birdhouse_garden_post.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
orchard_basket_ladder.glb|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
hanging_sky_lanterns.glb *|haven_sunlit_village|Haven/Sunlit|lights|8500|.1-9|shader|motes|lantern|Cozy
bread_oven_outdoor.glb *|haven_sunlit_village|Haven/Sunlit|lights|8500|.1-9|shader|-|campfire|Cozy
mailbox_cottage_cute.glb *|haven_sunlit_village|Haven/Sunlit|props|8500|.1-9|shader|-|-|Cozy
hollow_moss_log.glb|emberleaf_forest|Emberleaf|props|8500|.1-9|shader|spores|-|Cozy
ranger_watchtower.glb|emberleaf_forest|Emberleaf|lights|8500|.1-9|shader|-|lantern|Cozy
tall_shrine_lantern.glb|emberleaf_forest|Emberleaf|lights|8500|.1-9|shader|-|lantern|Cozy
lantern_torii_gate.glb|emberleaf_forest|Emberleaf|lights|8500|.1-9|shader|-|lantern|Cozy
autumn_fern_cluster.glb|emberleaf_forest|Emberleaf|flora|3200|.1-9|shader|-|-|Cozy
moss_stepping_stones.glb|emberleaf_forest|Emberleaf|props|8500|.1-9|shader|-|-|Cozy
fairy_ring_mushrooms.glb|emberleaf_forest|Emberleaf|flora|3200|.1-9|shader|spores|-|Cozy
ancient_tree_shrine.glb|emberleaf_forest|Emberleaf|trees|8500|4-11|shader|-|lantern|Cozy
fallen_maple_bench.glb *|emberleaf_forest|Emberleaf|props|8500|.1-9|shader|-|-|Cozy
herbalist_drying_stand.glb *|emberleaf_forest|Emberleaf|props|8500|.1-9|shader|-|-|Cozy
maple_leaf_pile.glb *|emberleaf_forest|Emberleaf|flora|3200|.1-9|shader|-|-|Cozy
snow_spruce_lush.glb|frostveil_alpine|Frostveil|trees|8500|4-11|shader|-|-|Cozy
frost_pine_sapling.glb|frostveil_alpine|Frostveil|trees|8500|4-11|shader|-|-|Cozy
hotspring_rock_rim.glb|frostveil_alpine|Frostveil|props|8500|.1-9|shader|steam|-|Cozy
aurora_chime_stand.glb|frostveil_alpine|Frostveil|lights|8500|.1-9|shader|motes|arcane|Cozy
snow_sled_camp.glb|frostveil_alpine|Frostveil|lights|8500|.1-9|shader|-|lantern|Cozy
ice_crystal_cluster.glb|frostveil_alpine|Frostveil|props|8500|.1-9|shader|-|-|Cozy
cozy_snowman.glb|frostveil_alpine|Frostveil|props|8500|.1-9|shader|-|-|Cozy
alpine_log_shelter.glb|frostveil_alpine|Frostveil|props|8500|.1-9|shader|-|-|Cozy
frozen_pond_reed.glb *|frostveil_alpine|Frostveil|flora|3200|.1-9|shader|-|-|Cozy
lantern_ice_arch.glb *|frostveil_alpine|Frostveil|lights|8500|.1-9|shader|-|arcane|Cozy
thermal_towel_rack.glb *|frostveil_alpine|Frostveil|props|8500|.1-9|shader|-|-|Cozy
tempest_rune_obelisk.glb|tempest_ancient|Tempest|lights|8500|.1-9|transform|arcs|arcane|Cozy
iron_brazier_beacon.glb|tempest_ancient|Tempest|lights|8500|.1-9|shader|fire|campfire|Cozy
storm_banner_standard.glb|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
mossy_ruin_arch.glb|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
broken_column_cluster.glb|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
rune_stone_circle.glb|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
ancient_sundial_pedestal.glb|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
guardian_owl_statue.glb|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
lightning_rod_spire.glb *|tempest_ancient|Tempest|props|8500|.1-9|shader|-|-|Cozy
glowing_geode_outcrop.glb *|tempest_ancient|Tempest|lights|8500|.1-9|shader|spores|arcane|Cozy
floating_relic_pedestal.glb *|tempest_ancient|Tempest|lights|8500|.1-9|transform|arcs|arcane|Cozy

## Artisan additions

These sixteen independent designs extend the three waves. Measured dimensions and the final animation modes are in [the export ledger](PASS3_CATALOG.md).

File | Region | Triangles | Effect
---|---|---:|---
honey_press.glb|Haven|1854|-
berry_preserves.glb|Haven|1972|-
millers_flour_scales.glb|Haven|848|-
spinning_pinwheel.glb|Sunlit|640|-
sunpetal_harp.glb|Sunlit|830|-
seed_library.glb|Sunlit|1492|-
conch_gramophone.glb|Azure|880|-
reef_kite.glb|Azure|684|-
outrigger_sail_cart.glb|Azure|844|-
moth_kiln.glb|Emberleaf|1476|-
acorn_tea_house.glb|Emberleaf|1734|-
fox_offering_bowl.glb|Emberleaf|1296|-
polar_yarn_basket.glb|Frostveil|2720|-
moon_mittens.glb|Frostveil|1762|-
orbit_astrolabe.glb|Tempest|1740|-
thunder_drum.glb|Tempest|2208|-
