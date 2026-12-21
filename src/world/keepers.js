import {creatures} from './creatures.js'
import {districts} from './districts.js'
import {hubs} from './hubs.js'
import {livingSites} from './livingSites.js'

const tales=[
  ['Pip','The mill wheel never sleeps. I count its turns until the lanterns wake.'],
  ['Rue','Stand still for a moment. The deer will come closer.'],
  ['Mint','The pavilion serves its first pot at sunrise.'],
  ['Peach','My best apples grow under the wisteria.'],
  ['Sorrel','There’s a quiet bench beside the shrine.'],
  ['Shell','Look past the palms for the reef fish.'],
  ['Eira','Follow the steam to the warm spring.'],
  ['Echo','The drum remembers every storm that passed through here.']
]
export function keeperSites(chart){
  const sites=[]
  for(const [i,[u,v]] of hubs.entries()){
    for(let j=0;j<240;j++){
      const a=j*2.4+i,r=2.4+j*.029,x=u+r*Math.sin(a),z=v+r*Math.cos(a)
      const h=chart.height,y=h(x,z)
      if(y<.32||chart.trail(x,z)<3.6||Math.hypot(h(x+.5,z)-h(x-.5,z),h(x,z+.5)-h(x,z-.5))>.42)continue
      if(livingSites.some(s=>Math.hypot(s.x-x,s.z-z)<s.space+.53))continue
      const [name,line]=tales[i]
      sites.push({name,line,x,z,y})
      break
    }
  }
  return sites
}

export function keepers(root,chart,obstacles){
  const sites=keeperSites(chart)
  const names='Anise Finn Robin Sora Oren Iris Lilac Kai Mara Cora Dawn Ash Lark Bea Reed Rowan Glen Flint Arlo Jade Mira Sol Jun Coral Marin Fern Aspen Hazel Nia Lune Alba Aster Gale Nova Vale June'.split(' ')
  for(const [i,c] of districts.entries()){
    for(let j=0;j<100;j++){
      const r=9+.13*j,x=c.x+r*Math.sin(j*2.4),z=c.z+r*Math.cos(j*2.4)
      const y=chart.height(x,z)
      if(y<.5||chart.trail(x,z)<3.6||Math.abs(y-chart.height(x+1,z))>.23)continue
      if(sites.some(k=>(k.x-x)**2+(k.z-z)**2<64))continue
      if(obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+2)**2))continue
      sites.push({x,z,y,name:names[i],line:c.name+' is my favorite place at '+['sunrise','dusk','noon'][i%3]+'. '+tales[i%8][1]})
      break
    }
  }
  const update=creatures(root,'villager',sites,chart.height,null,obstacles)
  return {sites,update}
}
