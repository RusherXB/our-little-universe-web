// Stable IDs are the save contract. Edit names here without migrating gear.
export const SLOT_LABELS = {
  helm: 'Helm', upper: 'Upper', lower: 'Lower', gloves: 'Gloves',
  shoes: 'Shoes', backpack: 'Backpack', weapon: 'Weapon', secondary: 'Secondary'
}
export const SLOTS = Object.keys(SLOT_LABELS)
export const RARITIES = {
  common:'#a7b8b6', uncommon:'#6ed49c', rare:'#63b8f5', epic:'#b993f5', mythic:'#f7bd69'
}
export const MATERIALS = {
  wood_log:'Wood log', storm_shard:'Storm shard', moss_core:'Moss core', ember_sap:'Ember sap',
  coral_pearl:'Coral pearl', frost_crystal:'Frost crystal', astral_essence:'Astral essence'
}

const templates = {
  helm: ['Storm Circlet',{maxMp:4,critRate:.008}],
  upper: ['Linen Shawl',{maxHp:9,defense:1}],
  lower: ['Belted Trousers',{maxHp:5,defense:2}],
  gloves: ['Copper Wraps',{electricAtk:2,critMult:.025}],
  shoes: ['Trail Boots',{defense:1,moveSpeed:.12}],
  backpack: ['Explorer Satchel',{maxHp:6,maxMp:3}],
  weapon: ['Oak Staff',{electricAtk:5,critRate:.006}],
  secondary: ['Aether Lantern',{healPower:4,maxMp:4}]
}
const sets=['Apprentice','Meadow','Ember','Tide','Frost','Astral']
let serial=0
export function makeGear(slot,level=1,rarity='common'){
  if(!SLOTS.includes(slot)||!Object.hasOwn(RARITIES,rarity)) throw new RangeError('Invalid gear')
  const rank=Object.keys(RARITIES).indexOf(rarity)
  level=Math.max(1,Math.min(100,Math.floor(level)))
  const [type,base]=templates[slot]
  const name=sets[level===1&&rank===0?0:Math.ceil(level/20)]+' '+type
  const bonuses={}
  for(const [key,value] of Object.entries(base)){
    const boost=1+.32*rank
    bonuses[key]=value<1?Number((value*boost*(1+.009*level)).toFixed(4)):
      Math.round(value*boost*(1+.113*(level-1)))
  }
  const uid=globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+serial++
  return {uid,name,level,slot,rarity,bonuses}
}
export function starterGear(){return SLOTS.map(slot=>makeGear(slot))}

export const SKILLS=[
  {id:'VoltArc',name:'Volt Arc',key:'1',cooldown:2.5,mp:12,range:16,radius:7,attack:1.25,chains:3,description:'Send lightning through up to three enemies.'},
  {id:'StaticSurge',name:'Static Surge',key:'2',cooldown:6,mp:22,range:0,radius:6.5,attack:1.9,description:'Drive nearby foes back with a storm wave.'},
  {id:'MendingPulse',name:'Mending Pulse',key:'3',cooldown:8,mp:26,range:0,radius:8,heal:2.2,duration:4,regen:.26,description:'Mend allies and restore health for 4 seconds.'},
  {id:'TempestPillar',name:'Tempest Pillar',key:'4',cooldown:11,mp:32,range:16,radius:5.5,attack:.75,duration:4.5,interval:.75,description:'Call six bolts into a targeted storm field.'},
  {id:'StormAegis',name:'Storm Aegis',key:'5',cooldown:14,mp:28,range:0,radius:4,shield:2,duration:7,regen:.15,attack:.35,description:'Shield and heal nearby allies for 7 seconds. Zap attackers.'},
  {id:'Ultimate',name:'Celestial Storm',key:'Q',cooldown:32,mp:55,range:0,radius:11.5,attack:4.8,heal:3.5,description:'Unleash a thunderburst and a cascade of healing rain.'}
]

export const ISLANDS=[
  ['haven','Haven Heartlands','Haven',1,1],
  ['sunlit','Sunlit Reach','Sunlit',1,20],
  ['emberleaf','Emberleaf Valley','Emberleaf',20,40],
  ['azure','Azure Reef Lagoon','Azure Reef',40,60],
  ['frostveil','Frostveil Highlands','Frostveil',60,80],
  ['tempest','Tempest Headland','Tempest',80,100]
].map(([key,name,short,level,maxLevel],id)=>({id,key,name,short,level,maxLevel}))

const itinerary=[
  [1,1,'Sunward Meadow','Sunlit Mossy Grotto'],
  [1,5,'Starlight Harbor & Lantern Islet','Tidepool Hollow'],
  [1,10,'Heartstone Falls Sanctuary','Windmill Vault'],
  [1,15,'Blossom Sakura Terrace','Blossom Root Cave'],
  [2,20,'Ranger’s Clearing','Amber Root Cavern'],
  [2,26,'Copper Springs','Cinder Quarry'],
  [2,33,'Crimson Canyon','Ashen Canopy Hall'],
  [3,40,'Pearlstrand','Sunken Coral Sanctum'],
  [3,46,'Jade Lagoon','Pearl Abyssal Hall'],
  [3,53,'Marble Keys','Tideglass Vault'],
  [4,60,'Snowdrop Vale','Frosted Crystal Reliquary'],
  [4,66,'Mirror Lakes','Moonice Spire'],
  [4,73,'Glacier Pass','Glacier Sanctum'],
  [5,80,'Storm Gate','Astral Tempest Citadel'],
  [5,86,'Skyward Steps','Gale Sanctum'],
  [5,93,'Thunderhead','Crown of Thunder']
]
export const ZONES=[{id:'haven',island:0,name:'Haven Heartlands',level:1,maxLevel:1,requires:[]}]
export const DUNGEONS=[]
for(const [i,[island,level,name,dungeon]] of itinerary.entries()){
  const index=ZONES.filter(z=>z.island===island).length+1
  const id=ISLANDS[island].key+'-'+index
  const maxLevel=itinerary[i+1]?.[1]??100
  ZONES.push({id,island,name,level,maxLevel,requires:[ZONES.at(-1).id]})
  DUNGEONS.push({id,island,name:dungeon,level,maxLevel})
}
