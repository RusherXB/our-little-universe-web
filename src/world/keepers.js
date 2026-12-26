import {jobs,free} from './steering.js'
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
  for(const [i,c] of [...districts,...districts].entries()){
    if(sites.length>=68)break
    for(let j=0;j<100;j++){
      const r=9+.13*j,x=c.x+r*Math.sin(j*2.4),z=c.z+r*Math.cos(j*2.4)
      const y=chart.height(x,z)
      if(y<.5||chart.trail(x,z)<3.6||Math.abs(y-chart.height(x+1,z))>.23)continue
      if(sites.some(k=>(k.x-x)**2+(k.z-z)**2<64))continue
      if(obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+2)**2))continue
      sites.push({x,z,y,name:names[i%names.length]+(i>=names.length?' '+jobs[i%8]:''),line:c.name+' is my favorite place at '+['sunrise','dusk','noon'][i%3]+'. '+tales[i%8][1]})
      break
    }
  }
  const groups=jobs.map(()=>[])
  sites.forEach((s,i)=>{
    s.job=jobs[i%jobs.length]
    // A person keeps a private doorstep, a workplace and a meeting point.
    const home={x:s.x,z:s.z,radius:.45,clip:'Idle'}
    let work={...home,clip:'Tend'}
    for(let j=0;j<28;j++){
      const yaw=i*1.84+j*2.4,d=5.2+.12*j,x=s.x+d*Math.sin(yaw),z=s.z+d*Math.cos(yaw)
      if(chart.height(x,z)<.5||Math.abs(s.y-chart.height(x,z))>1.4||!free(obstacles,x,z,.72))continue
      work={x,z,radius:.58,clip:'Tend'}
      break
    }
    s.stops=[home,work,home,work]
    s.scale=.87+.16*((i*.618)%1)
    groups[i%jobs.length].push(s)
  })
  const paired=new Set()
  for(const host of sites){
    if(paired.has(host))continue
    const guest=sites.find(g=>g!==host&&!paired.has(g)&&Math.hypot(g.x-host.x,g.z-host.z)<24)
    if(!guest)continue
    const x=(host.x+guest.x)*.5,z=(host.z+guest.z)*.5
    if(chart.height(x,z)<.5||!free(obstacles,x,z,1.65))continue
    host.stops[2]={x:x-.8,z,radius:.46,clip:'Talk'}
    guest.stops[2]={x:x+.8,z,radius:.46,clip:'Talk'}
    paired.add(host);paired.add(guest)
  }
  const ticks=groups.map((list,i)=>creatures(root,jobs[i],list,chart.height,null,obstacles))
  let previous=-1
  const update=(t,p,phase)=>{
    const period=Math.floor(((phase+t/480)%1)*8)
    if(period!==previous){
      previous=period
      for(const s of sites)s.stop=s.stops[[0,1,1,2,3,3,2,0][period]]
    }
    for(const tick of ticks)tick(t,p)
  }
  return {sites,update}
}
