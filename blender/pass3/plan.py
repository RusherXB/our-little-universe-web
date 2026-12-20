from pathlib import Path
import json,struct
base=Path(__file__).resolve().parent
root=base.parents[1]
models=root/'public/models'
packs=[
('hero_new','All','hero_zael_chibi',''),
('wildlife','Mixed','seagull_coastal meadow_fox woodland_deer reef_fish_school sea_turtle arctic_hare snow_owl meadow_butterfly_set','shore_crab pond_koi_trio songbird_perch snow_fox_winter'),
('azure_tropical','Azure','palm_tall palm_curved palm_cluster beach_cabana beach_chair_deck coral_fan_set giant_clam_shell driftwood_arch tiki_lantern_post','anemone_glow_cluster starfish_shell_bed surfboard_rack'),
('roads_harbor_camp','Routes','road_signpost wayfarer_tent camp_cooking_kit timber_fence_set cargo_crate_cluster dock_bollard_rope firewood_rack wooden_barrel_rack harbor_crane_davit fishing_drying_rack telescope_overlook','stone_cairn_marker explorer_map_table anchor_mossy_prop'),
('haven_sunlit_village','Haven/Sunlit','waterwheel_mill stone_fountain flower_cart market_bunting_line apiary_beehive garden_arch_wisteria jar_lantern_cluster scarecrow_cozy sunlit_flower_patch berry_bush_lush picnic_tea_blanket birdhouse_garden_post orchard_basket_ladder','hanging_sky_lanterns bread_oven_outdoor mailbox_cottage_cute'),
('emberleaf_forest','Emberleaf','hollow_moss_log ranger_watchtower tall_shrine_lantern lantern_torii_gate autumn_fern_cluster moss_stepping_stones fairy_ring_mushrooms ancient_tree_shrine','fallen_maple_bench herbalist_drying_stand maple_leaf_pile'),
('frostveil_alpine','Frostveil','snow_spruce_lush frost_pine_sapling hotspring_rock_rim aurora_chime_stand snow_sled_camp ice_crystal_cluster cozy_snowman alpine_log_shelter','frozen_pond_reed lantern_ice_arch thermal_towel_rack'),
('tempest_ancient','Tempest','tempest_rune_obelisk iron_brazier_beacon storm_banner_standard mossy_ruin_arch broken_column_cluster rune_stone_circle ancient_sundial_pedestal guardian_owl_statue','lightning_rod_spire glowing_geode_outcrop floating_relic_pedestal')]
artisan_regions=['Haven']*3+['Sunlit']*3+['Azure']*3+['Emberleaf']*3+['Frostveil']*2+['Tempest']*2
artisan_ids='honey_press berry_preserves millers_flour_scales spinning_pinwheel sunpetal_harp seed_library conch_gramophone reef_kite outrigger_sail_cart moth_kiln acorn_tea_house fox_offering_bowl polar_yarn_basket moon_mittens orbit_astrolabe thunder_drum'.split()
packs.append(('artisans','Artisans','',' '.join(artisan_ids)))
effects=dict(waterwheel_mill='spray',stone_fountain='jets',apiary_beehive='bees',camp_cooking_kit='soup',hotspring_rock_rim='steam',hollow_moss_log='spores',fairy_ring_mushrooms='spores',glowing_geode_outcrop='spores',iron_brazier_beacon='fire',tempest_rune_obelisk='arcs',floating_relic_pedestal='arcs',jar_lantern_cluster='motes',hanging_sky_lanterns='motes',aurora_chime_stand='motes',anemone_glow_cluster='spores')
lights={n:k for k,s in [('lantern','road_signpost wayfarer_tent ranger_watchtower tall_shrine_lantern jar_lantern_cluster hanging_sky_lanterns tiki_lantern_post snow_sled_camp lantern_torii_gate ancient_tree_shrine'),('arcane','tempest_rune_obelisk glowing_geode_outcrop floating_relic_pedestal lantern_ice_arch aurora_chime_stand anemone_glow_cluster'),('campfire','camp_cooking_kit iron_brazier_beacon bread_oven_outdoor'),('hero_lantern','hero_zael_chibi')] for n in s.split()}
def plan():
 for i,(worker,region,core,extra) in enumerate(packs):
  for name in (core+' '+extra).split():
   kind='trees' if name.startswith(('palm','snow_spruce','frost_pine','ancient_tree')) else 'flora' if any(x in name for x in ('fern','flower_patch','bush','reed','leaf_pile','mushroom','anemone','coral')) else 'lights' if name in lights else 'props'
   if worker=='artisans':region=artisan_regions[artisan_ids.index(name)]
   yield dict(id=name,worker=worker,biome=region,category=kind,bonus=name in extra.split(),mode=['skin','rig'][i] if i<2 else 'transform' if name in ('waterwheel_mill','tempest_rune_obelisk','floating_relic_pedestal','spinning_pinwheel','orbit_astrolabe') else 'shader',fx=effects.get(name,'-'),light=lights.get(name,'-'),budget=8500 if i==0 else 3200 if i==1 else 8500 if kind!='flora' else 3200,materials=['Traveler','Fauna','Cozy'][min(i,2)])
def legacy():
 for p in sorted(models.rglob('*.glb')):
  if 'pass3' in p.parts:continue
  b=p.read_bytes()
  g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
  nodes=g['nodes']
  yield dict(file=p.relative_to(models).as_posix(),tris=sum(g['accessors'][a.get('indices',a['attributes']['POSITION'])]['count']//3 for m in g['meshes'] for a in m['primitives']),materials=[m.get('name','-') for m in g.get('materials',[])],clips=[a.get('name') for a in g.get('animations',[])],skeletons=[{nodes[j]['name']:[nodes[c].get('name') for c in nodes[j].get('children',[])] for j in skin['joints']} for skin in g.get('skins',[])])
if __name__=='__main__':
 (base/'legacy.json').write_text(json.dumps(list(legacy()),indent=1))
 if not (base/'STATE.json').exists():(base/'STATE.json').write_text(json.dumps(dict(base='0eaf29d',phase='blueprint',assets={a['id']:'planned' for a in plan()}),indent=2))
 print(len(list(plan())),sum(a['bonus'] for a in plan()))
