// Authoring tool. Keep these offsets in art direction space. Resolve the closest
// valid patch on the shipping height field once, never search at game start.
import {writeFileSync} from 'node:fs'
import {adventureChart} from '../../src/world/charts.js'
import {HAVEN_PADS,havenHeight} from '../../src/world/haven.js'
import {layout,place} from '../../src/world/layout.js'
import {ZONES} from '../../src/rpg/config.js'
import {livingById} from '../../src/world/livingCatalog.js'
const chart=layout([{id:0,height:havenHeight,zones:[ZONES[0]],edges:[],sites:{}},...[1,2,3,4,5].map(adventureChart)].map(place))
const sites=[]
const {abs,hypot,sin,cos,max,min}=Math
const fixtures=[...chart.parts.flatMap(c=>(c.pads||HAVEN_PADS).map(c.point)),...chart.pads]
const offsets=[]
for(let x=-36;x<=36;x++)for(let z=-36;z<=36;z++)offsets.push([x*.4,z*.4])
offsets.sort(([x,z],[u,v])=>x*x+z*z-u*u-v*v)
const nearDeck=(x,z,b,r)=>{
 const u=b.bx-b.ax,v=b.bz-b.az
 const t=max(0,min(1,((x-b.ax)*u+(z-b.az)*v)/(u*u+v*v)))
 return hypot(x-b.ax-t*u,z-b.az-t*v)<r+5.75
}
function vignette(zone,cx,cz,list){
 for(const [id,dx,dz,yaw=0,want=1,medium='ground'] of list){
  const a=livingById.get(id)
  if(!a)throw Error(id)
  const aquatic=medium==='sea'||medium==='swim'
  let best
  for(const scale of [want,want*.9,want*.78]){
   const [w,d]=a.feet.map(n=>n*scale)
   const r=hypot(w,d), space=max(r,min(2,.32*hypot(a.size[0],a.size[2])*scale))
   for(const [u,v] of offsets){
    const distance=hypot(u,v)
    if(best&&distance>=best.cost)break
    const x=+(cx+dx+u).toFixed(3),z=+(cz+dz+v).toFixed(3)
    const y=chart.height(x,z)
    if(aquatic?y> -max(.65,a.size[1]*scale+.10):y<.2)continue
    if(chart.trail(x,z)<5.75+r||chart.bridges.some(b=>nearDeck(x,z,b,r)))continue
    if(fixtures.some(p=>abs(x-p.x)<p.w*.5+r+.8&&abs(z-p.z)<p.d*.5+r+1.7))continue
    if(sites.some(p=>hypot(p.x-x,p.z-z)<p.space+space+.32))continue
    let gap=0
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const h=chart.height(x+i*w*cos(yaw)+j*d*sin(yaw),z+j*d*cos(yaw)-i*w*sin(yaw))
      gap=max(gap,abs(y-h))
    }
    if(medium!=='swim'&&gap>.076||hypot(chart.height(x+.5,z)-chart.height(x-.5,z),chart.height(x,z+.5)-chart.height(x,z-.5))>.45)continue
    const cost=distance+gap*7+(want-scale)*8
    if(!best||cost<best.cost)best={id,zone,x,z,y:+y.toFixed(5),yaw,scale:+scale.toFixed(3),medium,space:+space.toFixed(3),cost}
    if(cost<.25)break
   }
   if(best?.cost<2)break
  }
  if(!best)throw Error('No site '+id+' near '+cx+','+cz)
  if(best.cost>3)console.log(id,best.x,best.z,'cost',best.cost.toFixed(1))
  delete best.cost
  sites.push(best)
 }
}
// Brook workshop, honey market, dusk tea garden and village visitors.
vignette(0,-34,-16,[
 ['waterwheel_mill',-3,-2,.25],['stone_fountain',2,1],['apiary_beehive',-1,2,.2],
 ['flower_cart',5,0,-.48],['market_bunting_line',3,-3,.08],['jar_lantern_cluster',.3,.1],
 ['hanging_sky_lanterns',-3,4,.12],['bread_oven_outdoor',7,-3,-.48],
 ['picnic_tea_blanket',4,4,-.55],['timber_fence_set',-6,-1,.63],
 ['sunlit_flower_patch',-4,1],['berry_bush_lush',-6,3],['mailbox_cottage_cute',8,2,-.85],
 ['songbird_perch',2,-1],['meadow_butterfly_set',1,4,0,1,'air']])
vignette(0,-11,-4,[['pond_koi_trio',0,0,0,.64,'swim']])
vignette(0,54,3,[
 ['woodland_deer',0,0,.27,1.14],['meadow_fox',1.6,1,-.24,1.1],['arctic_hare',-1,1.6,.65],
 ['woodland_deer',-2,-1,.83,.9],['meadow_butterfly_set',-.7,-.45,0,1,'air'],
 ['berry_bush_lush',-3,1],['sunlit_flower_patch',2,-.7],['timber_fence_set',2,-3,-.52]])
vignette(1,-764,-466,[
 ['garden_arch_wisteria',0,0],['orchard_basket_ladder',-3,0,.55],['scarecrow_cozy',3,-1,-.42],
 ['birdhouse_garden_post',2.5,2,-.7],['berry_bush_lush',-2,2],['flower_cart',4,1,-.54],
 ['apiary_beehive',-4,-2,.12],['hanging_sky_lanterns',0,-4],['meadow_fox',.9,2.4],
 ['meadow_butterfly_set',-2,3.3,0,1,'air'],['songbird_perch',3.3,2.6],
 ...[-5,-3.6,-2.2,1.9,3.3,5].map((x,i)=>['sunlit_flower_patch',x,3.4+.7*sin(i),i,1.25])])
vignette(2,494,-451,[
 ['lantern_torii_gate',0,0],['ranger_watchtower',-6,-4,.42],['ancient_tree_shrine',5,-5,-.3],
 ['tall_shrine_lantern',2.9,1],['tall_shrine_lantern',-3,1],['hollow_moss_log',-3,3,.26],
 ['fairy_ring_mushrooms',4,3],['moss_stepping_stones',0,3],['fallen_maple_bench',5,0,-.75],
 ['herbalist_drying_stand',-5,0,.6],['maple_leaf_pile',-1.6,2],['autumn_fern_cluster',1.6,2],
 ['autumn_fern_cluster',-5,2.2],['woodland_deer',2,-2],['meadow_fox',-2,-2]])
vignette(3,766,428,[
 ['giant_clam_shell',0,0],['coral_fan_set',-2,-.4,.5],['anemone_glow_cluster',1.7,-.5,-.4],
 ['starfish_shell_bed',-.7,1.5],['sea_turtle',1,1.7,0,.70,'swim'],['reef_fish_school',0,-2,0,.84,'swim']
].map(([n,x,z,r,s,m])=>[n,x,z,r,s||.51,m||'sea']))
vignette(3,765,422,[
 ['beach_cabana',0,0,.08],['palm_curved',-4,-2,.1],['palm_tall',3,-1,-1.2],
 ['palm_cluster',6,-3,.7],['driftwood_arch',-6,2,.48],['tiki_lantern_post',2,2],
 ['tiki_lantern_post',-2,2],['beach_chair_deck',-3,4,.61],['surfboard_rack',4.5,2,-.55],
 ['shore_crab',1,4,.12],['seagull_coastal',3,4,-.5,1,'air'],['starfish_shell_bed',-1,5]])
vignette(4,-385,-1018,[
 ['hotspring_rock_rim',0,0],['snow_spruce_lush',-5,-3],['snow_spruce_lush',5,-4,1.2,.82],
 ['frost_pine_sapling',-5,0],['aurora_chime_stand',1,-4],['snow_sled_camp',4,1,-.6],
 ['ice_crystal_cluster',-3,3],['cozy_snowman',3,3,-.65],['alpine_log_shelter',-6,-6,.38],
 ['frozen_pond_reed',-3,1.7],['lantern_ice_arch',-1,-7],['thermal_towel_rack',-4,1,.53],
 ['arctic_hare',1,4],['snow_fox_winter',5,-1],['snow_owl',-3,-2,0,1,'air']])
vignette(5,1208,-866,[
 ['tempest_rune_obelisk',0,0],['iron_brazier_beacon',-2,2],['iron_brazier_beacon',2,2],
 ['storm_banner_standard',-3,0],['storm_banner_standard',3,0],['mossy_ruin_arch',0,-5],
 ['broken_column_cluster',-4,-3],['rune_stone_circle',6,-5],['ancient_sundial_pedestal',4,2],
 ['guardian_owl_statue',-4,2,.32],['lightning_rod_spire',-6,-4],['glowing_geode_outcrop',-3,4],
 ['floating_relic_pedestal',5,-1]])
vignette(0,-15,-115,[
 ['road_signpost',0,0],['wayfarer_tent',-3,-3,.51,.85],['camp_cooking_kit',-2,.8],
 ['firewood_rack',-5,0,.65],['explorer_map_table',2,-1,-.2],['stone_cairn_marker',2,1],
 ['telescope_overlook',3,-3,.18],['cargo_crate_cluster',-1,-4]])
vignette(0,10,248,[
 ['harbor_crane_davit',0,0,-1.2],['wooden_barrel_rack',3,1,-.4],['cargo_crate_cluster',-2,1],
 ['dock_bollard_rope',0,2],['fishing_drying_rack',1,-3],['anchor_mossy_prop',-2,-2,.2]])
for(const [x,z,zone] of [[237,-292,0],[277,-307,2],[-27,-114,0],[21,33,0],[408,-418,2],[-635,-432,1],[633,506,3],[-498,-987,4],[1098,-906,5]])
 vignette(zone,x,z,[['road_signpost',0,0,.23]])
// The mill trades flour for fruit, and the cove has a little regatta.
vignette(0,-34,-16,[['honey_press',-3,3.5,.41],['berry_preserves',6.9,-.5,-.4],['millers_flour_scales',-5,.7,.35]])
vignette(1,-764,-466,[['spinning_pinwheel',-3.1,2.9],['sunpetal_harp',-4.8,1.3,.55],['seed_library',3,-3,-.63]])
vignette(3,765,422,[['conch_gramophone',-8,1,.82],['reef_kite',5.4,.34,-.5],['outrigger_sail_cart',-4,1.7,.32,.79]])
vignette(2,494,-451,[['moth_kiln',-7,1,.35],['acorn_tea_house',6,2,-.38],['fox_offering_bowl',1.4,-1,.23]])
vignette(4,-385,-1018,[['polar_yarn_basket',4,2.3],['moon_mittens',-4,-1.6,.33]])
vignette(5,1208,-866,[['orbit_astrolabe',1,-3,.73],['thunder_drum',-4,-1,.73]])
for(const id of livingById.keys())if(!id.startsWith('hero_')&&!sites.some(p=>p.id===id))throw Error('Unplaced '+id)
writeFileSync('src/world/livingSites.js','// Curated in blender/pass3/compose.mjs, resolved against the continent raster.\nexport const livingSites = [\n'+sites.map(s=>'  '+JSON.stringify(s)).join(',\n')+'\n]\n')
console.log('placed',sites.length)

