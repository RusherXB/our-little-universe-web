import * as T from 'three'
import {stoneBridge} from '../landmarks.js'
import {radialTexture} from '../beacon.js'
import {shore,woodland,meadow,prop} from './gardens.js'
import {weather} from './weather.js'
import {towns} from './towns.js'
import {updatePropLanternGlass} from '../propsLoader.js'

const palettes=[
  null,{},
  {light:0xeaba60,cool:0xa68a49,path:0xffd995,grassBase:0x966136,grassTip:0xf4bd46,petals:[0xe74a36,0xffc752,0xffe1ab]},
  {light:0xabdb7d,cool:0x58a87d,sand:0xffe6a9,path:0xf2c77e,grassTip:0x8ee285,petals:[0xf88396,0xffd355,0xff9968]},
  {light:0xfff8ec,cool:0xb5d8ee,sand:0xbfd7dc,path:0x9aa7be,grassTip:0xddecf5,grassBase:0x649eae,petals:[0x93c6ff,0xafa9ec,0xffb7ae]},
  {light:0xabb996,cool:0x606a90,path:0xd5b997,windswept:true,grassTip:0xc2a1f1,grassBase:0x556a71,petals:[0xdeafff,0xc39cf6,0xffd472]}
]
const species=[
  null,(x,z,u)=>x>104||u<.34?'sakura':u<.5?'birch':u<.75?'broadleaf':'pine',
  (x,z,u)=>u<.58?'maple':'birch',
  (x,z,u)=>u<.32?'palm':null,()=>'pine',(x,z,u)=>u<.72?'pine':'birch'
]

export function createAdventure(group,sky,obstacles,state,chart){
  const {id,centers,half,pads,bridges,trail}=chart
  const height=group.userData.ground??chart.height
  const layout={height:group.userData.ground??height,pads,trail:group.userData.trail??trail,radius:half,seed:109*id,palette:palettes[id]}
  const outer=id===1?298:246
  const steps=id===1?352:320
  if(!group.userData.ground)shore(group,height,outer,trail,palettes[id],steps)
  const halo=radialTexture(),lit={glass:new T.MeshBasicMaterial({color:0xffcd82})}
  for(const b of bridges)stoneBridge(group,height,obstacles,b,lit,halo)
  for(const f of chart.ferries){
    const y=height(f.x,f.z)
    prop(group,'ferry',f.x,y,f.z)
    for(const side of [-1,1])obstacles.push({x:f.x+2.6*side,z:f.z,r:.67,top:y+4.6})
  }
  for(const s of chart.stones){
    const y=height(s.x,s.z)
    prop(group,'waystone',s.x,y,s.z)
    group.userData.contacts.lamps.push({x:s.x,z:s.z,y:y+1.65,kind:'arcane'})
    obstacles.push({x:s.x,z:s.z,r:.52,top:y+2})
  }
  const village=towns(group,sky,obstacles,chart)
  const grove=woodland(group,sky,obstacles,state,{...layout,species:species[id],
    prefix:'isle'+id,density:id===2?.52:.30,treeSize:id===2?1.34:1,
    tint:id===4?{pine:0x79ded5}:undefined,
    exclude:(x,z)=>(id===1&&Math.abs(x-58)<10&&z<0&&z> -47)||centers.some(p=>Math.abs(x-p.x)<10&&Math.abs(z-p.z)<22)||
        chart.townPads.some(p=>/windmill|lighthouse|pavilion|cottage/.test(p.build)&&Math.abs(x-p.x)<7&&z>=p.z&&z<p.z+20)
  })
  const grass=meadow(group,sky,{...layout,count:id===1?128000:112000})
  const life=weather(group,sky,chart)
  return {...grove,obstacles,
    surface:(x,z,feet)=>Math.max(chart.surface(x,z,feet),chart.townSurface?.(x,z,feet)??-Infinity),
    update(t,dt,day,focus){
      village(t,dt,day,focus)
      life(t,dt,day,focus)
      grass(focus)
      grove.update(t,dt,focus)
      updatePropLanternGlass(day)
    }
  }
}
