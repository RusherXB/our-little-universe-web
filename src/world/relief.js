import {livingSites} from './livingSites.js'
import {watersheds} from './springs.js'
import {noise,sstep} from '../mineral.js'
import {CatmullRomCurve3,Vector3} from 'three'
import {highway} from './routes.js'
import {HAVEN_PADS,brookZ} from './haven.js'

const {min,max,abs,hypot,floor,ceil,sin,cos,sqrt}=Math
const fade=(x,a,b)=>sstep((x-a)/(b-a))
const mix=(a,b,t)=>a+(b-a)*t
// Capes described clockwise. Concave stretches define the western sound,
// north fjords, east-facing storm cove and the recurved southern sand spit.
const cape=[
 [-1450,-498],[-1280,-632],[-1070,-716],[-875,-668],[-850,-868],[-1090,-1110],
 [-961,-1085],[-710,-990],[-670,-1302],[-502,-1465],[-431,-1270],[-264,-1376],
 [-81,-1507],[72,-1460],[12,-1206],[126,-1044],[245,-1133],[416,-1306],
 [473,-1164],[403,-938],[583,-852],[857,-1051],[1035,-1211],[1236,-1168],
 [1486,-1306],[1594,-1259],[1431,-1082],[1588,-968],[1498,-826],[1302,-726],
 [1110,-734],[917,-543],[1120,-461],[1228,-333],[994,-341],[763,-175],
 [888,-67],[754,59],[893,177],[1077,281],[1055,408],[914,312],[748,302],
 [684,373],[840,412],[997,497],[1140,694],[1021,819],[748,949],[657,908],
 [902,761],[872,667],[604,703],[421,584],[470,369],[358,187],[237,92],
 [178,203],[15,264],[-175,338],[-425,295],[-655,114],[-427,74],[-363,-51],
 [-658,-118],[-878,24],[-1098,-1],[-1011,-177],[-1252,-208],[-1394,-300]
]
// Stretch the outer watersheds while preserving the inner delta and Haven inlet.
export const islands=[
  ['Beacon Lighthouse Isle',215,752,148,104,'lighthouse'],
  ['Blossom Hermit Atoll',-1120,661,213,165,'tea_pavilion'],
  ['Windmill Quarry Cay',-1785,227,138,106,'windmill'],
  ['Sunken Ruin Ring',1970,408,195,170,'ruin']
]
const coast=new CatmullRomCurve3(cape.map(([x,z])=>new Vector3(
  x*(1+.39*fade(abs(x),330,1200)),0,
  z*(1+.44*fade(abs(z),360,950)))),true).getPoints(480)
const pitch=8,ox=-2432,oz=-2368,width=4865,height=4033
const nx=(width-1)/pitch+1,nz=(height-1)/pitch+1
const inside=(x,z)=>x>=ox&&x<ox+width-1&&z>=oz&&z<oz+height-1
const idx=(x,z)=>(z-oz)*width+x-ox
function distance(x,z){
  let side=false,d=Infinity
  for(let i=1;i<coast.length;i++){
    const a=coast[i-1],b=coast[i],u=b.x-a.x,v=b.z-a.z
    if((a.z>z)!==(b.z>z)&&x<(z-a.z)*u/v+a.x)side=!side
    const t=min(1,max(0,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v)))
    d=min(d,(x-a.x-t*u)**2+(z-a.z-t*v)**2)
  }
  return (side?1:-1)*sqrt(d)
}
export function river(z){
  return 256+fade(abs(z+300),20,95)*(30*sin(z*.018)+15*cos(z*.032))
}
function field(x,z,freedom){
  let shore=distance(x,z)
  for(const [,cx,cz,w,d] of islands){
    const a=x-cx,b=z-cz
    if(abs(a)>w+180||abs(b)>d+180)continue
    const r=hypot((a+16*sin(b*.029))/w,(b+9*sin(a*.034))/d)
    let edge=(1-r)*d
    if(cx===1970)edge=min(edge,(r-.42)*d)
    if(cx===-1120)edge=min(edge,hypot(a-110,b-44)-86)
    shore=max(shore,edge)
  }
  const bank=shore+11*noise(x*.013,z*.013)+4*noise(x*.038,z*.038)
  if(bank<=-118)return -24
  if(bank<0)return -3*fade(-bank,0,26)-5*fade(-bank,18,46)-8*fade(-bank,36,79)-8*fade(-bank,71,118)
  const a=.8*x+.6*z,b=.8*z-.6*x
  const roll=noise(.006*a,.006*b),hills=noise(.002*x+1,.002*z)
  const snow=fade(-z,620,1370)
  const high=fade(x,897,1490)*fade(-z,546,975)
  const ridge=1-abs(noise(.004*a+1,.004*b+roll*.33))
  let y=8.1+2.6*roll+3.8*hills+1.15*noise(x*.019,z*.019)
  // Broad folds and shallow drainage gullies before road and parcel grading.
  const fold=noise(.011*a+.46*roll,.016*b+.31*hills)
  y+=freedom*fade(hypot(x,z),78,196)*(1.72*fold-1.05*(1-fade(abs(fold),.02,.26)))
  y+=max(snow,high)*(.38+.62*ridge)*34+fade(-x,400,1370)*ridge*9
  const terrace=fade(-x,1200,1680)*fade(-z,70,380)
  y+=terrace*(6*fade(roll,-.4,.1)+7*fade(roll,.25,.72))
  y=min(54,y)*fade(bank,0,66+max(snow,high)*103)
  // A finger lake and its meandering outlet. The narrow crossing is
  // stamped below at metre resolution, independently of road grading.
  const lake=hypot((x-143+19*sin(z*.022))/106,(z+484)/104)+.1*noise(x*.027,z*.026)
  y=mix(y,-3.8+lake,1-fade(lake,.68,1.21))
  if(z>=-550&&z<205){
    const r=abs(x-river(z))
    const split=abs(x-river(z)+65*fade(z,-95,35))
    const k=max(1-fade(r,4,39),(1-fade(split,2,31))*fade(z,-25,28)*(1-fade(z,65,105)))
    y=mix(y,-1.8,k*fade(z,-550,-448))
  }
  // An alpine tarn with a long, low littoral zone, away from the village.
  const ice=hypot((x+287)/155,(z+1238+14*sin(x*.023))/74)+.055*noise(.02*x,.03*z)
  y=mix(y,-1.5+.5*ice,1-fade(ice,.52,1.95))
  return y
}
function sample(data,w,x,z){
  const i=floor(x),j=floor(z),k=i+j*w,u=x-i,v=z-j
  return mix(mix(data[k],data[k+1],u),mix(data[k+w],data[k+w+1],u),v)
}
// Two separable sweeps form the upper and lower slope envelopes of fixed
// foundations. Limit each axis so the diagonal never exceeds atan(.344*sqrt(2)).
function limit(data,sign){
  const step=.344
  for(let i=0;i<data.length;i+=width){
    const end=i+width-1
    for(let k=i+1;k<=end;k++)if(sign*(data[k]-data[k-1])>step)data[k]=data[k-1]+sign*step
    for(let k=end-1;k>=i;k--)if(sign*(data[k]-data[k+1])>step)data[k]=data[k+1]+sign*step
  }
  for(let k=width;k<data.length;k++)if(sign*(data[k]-data[k-width])>step)data[k]=data[k-width]+sign*step
  for(let k=data.length-width-1;k>=0;k--)if(sign*(data[k]-data[k+width])>step)data[k]=data[k+width]+sign*step
}
function shape(data,seeds){
  const bound=new Float32Array(data.length)
  for(const sign of [1,-1]){
    bound.fill(sign*200)
    for(const [k,v] of seeds)bound[k]=v
    limit(bound,sign)
    for(let k=0;k<data.length;k++)if(sign*(data[k]-bound[k])>0)data[k]=bound[k]
  }
  limit(data,1)
}
export function sculpt(parts){
  const data=new Float32Array(width*height),seeds=new Map()
  const coarse=new Float32Array(nx*nz)
  // Preserve surveyed footprints and the surrounding slope envelope.
  const freedom=new Float32Array(nx*nz).fill(1)
  for(const site of livingSites){
    const u=(site.x-ox)/pitch,v=(site.z-oz)/pitch
    for(let z=max(0,floor(v)-12);z<=min(nz-1,ceil(v)+12);z++)
      for(let x=max(0,floor(u)-12);x<=min(nx-1,ceil(u)+12);x++){
        const i=z*nx+x
        freedom[i]=min(freedom[i],fade(hypot(u-x,v-z)*pitch,56,96))
      }
  }
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)coarse[z*nx+x]=field(ox+x*pitch,oz+z*pitch,freedom[z*nx+x])
  for(let j=0;j<height-1;j++)for(let i=0;i<width-1;i++)
    data[j*width+i]=sample(coarse,nx,i/pitch,j/pitch)
  data.fill(-24,width*(height-1))
  for(let j=0;j<height;j++)data[(j+1)*width-1]=-24
  const read=(x,z)=>inside(x,z)?sample(data,width,x-ox,z-oz):-24
  function stamp(x,z,rx,rz,fn){
    for(let j=floor(z-rz);j<=ceil(z+rz);j++)for(let i=floor(x-rx);i<=ceil(x+rx);i++){
      const k=idx(i,j)
      data[k]=fn(data[k],i-x,j-z,k)
    }
  }
  function parcel(x,z,w,d,y,margin=8){
    stamp(x,z,w/2+margin,d/2+margin,(h,u,v,k)=>{
      const r=max(abs(u)-w/2,abs(v)-d/2)
      if(r<1)seeds.set(k,y)
      return mix(y,h,fade(r,1,margin))
    })
  }
  for(const c of parts){
    const {originX:x,originZ:z}=c
    if(!c.id){
      stamp(x,z,132,132,(h,u,v)=>{
        const r=hypot(u,v)
        const plain=2.26+.6*sin(.091*u+.05*v)+.31*cos(.08*v-.124*u)
        const brook=mix(plain,-.79,(1-fade(abs(v-brookZ(u)),.6,10))*fade(-u,13,19)*(1-fade(-u,77,88)))
        return mix(mix(brook,-1.21,1-fade(hypot(u+11,v+4),4,12)),h,fade(r,68,132))
      })
      for(const p of HAVEN_PADS)parcel(p.x,p.z,p.w,p.d,p.y,5)
      continue
    }
    for(const p of c.centers){
      const cx=x+p.x,cz=z+p.z
      stamp(cx,cz,166,155,(h,u,v)=>{
        const r=hypot(u,v*1.12)
        return mix(p.y+.37*sin(.13*u+.07*v)+.24*cos(.11*v),h,fade(r,39,165))
      })
      if(c.id===3)stamp(cx,cz-14,16,14,(h,u,v)=>mix(-1.8,h,fade(hypot(u,v),5,15)))
    }
    for(const p of c.sites.BROOKS)stamp(x+p.x,z+p.z,16,16,(h,u,v)=>mix(-1.35,h,fade(hypot(u,v),4,16)))
    for(const b of c.bridges){
      const cx=x+(b.ax+b.bx)/2,cz=z+(b.az+b.bz)/2
      stamp(cx,cz,32,60,(h,u,v)=>mix(-1.4,h,fade(abs(u+.19*v+sin(.1*v)),2,23)+(1-fade(abs(u+.19*v+sin(.1*v)),2,23))*fade(abs(v),15,60)))
    }
    for(const p of c.pads)parcel(x+p.x,z+p.z,p.w,p.d,p.y)
  }
  parcel(766,429,6,6,-1.1,4)
  stamp(256,-300,58,62,(h,u,v)=>{
    const level=mix(-1.6,2.7,fade(abs(u),1,12))
    return mix(level,h,max(fade(abs(u),20,58),fade(abs(v),6,62)))
  })
  for(const x of [242,270])parcel(x,-300,4,6,2.7,4)
  const docks=[]
  for(const [id,x,z,dx,dz] of [[0,0,135,0,1],[1,-1200,-470,-1,0],[2,960,-395,1,0],[3,974,503,1,0],[4,-540,-1250,0,-1],[5,1270,-1020,0,-1]]){
    let j=0
    while(j<1250&&read(x+dx*j,z+dz*j)>.05)j++
    const ax=x+dx*(j-2),az=z+dz*(j-2)
    stamp(ax,az,46,46,(h,a,b)=>{
      const u=a*dx+b*dz,v=abs(a*dz-b*dx)
      return mix(h,mix(1.25,-5,fade(u,0,25)),fade(u,-29,-4)*(1-fade(u,27,46))*(1-fade(v,4,22)))
    })
    parcel(ax,az,5,5,1.25,5)
    docks.push({id,ax,az,dx,dz,bx:ax+24*dx,bz:az+24*dz,width:4.36,y:1.25})
  }
  const pads=[]
  const prospects=[
    ['Sun-Spire Observatory',0,-102,-97,'observatory_telescope'],
    ['Sakura Pagoda',1,-1190,-538,'tea_pavilion'],
    ['Lantern Viaduct',2,786,-557,'torii_gate'],
    ['Turquoise Light',3,1288,548,'lighthouse'],
    ['Crystal Baths',4,-730,-1430,'tea_pavilion'],
    ['Storm Sanctuary',5,1535,-1310,'storm_arch'],
    ['Marigold Pasture',0,104,31,'windmill'],
    ['Willow Mill',0,-94,5,'orchard_barn'],
    ...islands.map(([name,x,z,w,d,build],i)=>[name,[0,1,1,3][i],i===3?x-132:x,z,build])
  ]
  const landmarks=[]
  for(const [name,zone,x,z,build] of prospects){
    const y=read(x,z)
    if(y<.5)throw Error('Submerged landmark '+name)
    parcel(x,z,build==="tea_pavilion"?66:22,build==="tea_pavilion"?66:22,y,16)
    landmarks.push({x,z,y,name,build,zone,w:24,d:24})
  }
  for(const line of highway.lines)for(let j=42;j<line.length-24;j+=79){
    const p=line[j],q=line[j+1],x=Math.round(p.x+(q.z-p.z)*11),z=Math.round(p.z-(q.x-p.x)*11)
    const y=read(x,z)
    if((z>-500&&z<220&&abs(x-river(z))<32)||y<2||highway(x,z)<19||parts.some(c=>c.distance(x,z)<5)||landmarks.some(p=>hypot(p.x-x,p.z-z)<34)||pads.some(p=>hypot(p.x-x,p.z-z)<32))continue
    pads.push({x,z,y,w:14,d:14})
    parcel(x,z,14,14,y,12)
  }
  // Recut the shipping lane at full resolution after grading the bridge
  // approaches. A coarse coastal sample alone can seal the channel.
  for(let z=-475;z<=193;z++){
    const center=river(z)
    for(let x=Math.floor(center)-22;x<=center+22;x++){
      const k=idx(x,z)
      if(seeds.has(k))continue
      const influence=(1-fade(abs(x-center),4,21))*fade(z,-475,-460)*(1-fade(z,170,193))
      data[k]=min(data[k],mix(data[k],-1.76,influence))
    }
  }
  watersheds(stamp,parts,seeds)
  shape(data,seeds)
  // Feather a local 8 m cross-section toward its mean. Immutable inputs
  // keep the amount of grading independent of spline sampling density.
  const raw=data.slice(),visited=new Uint8Array(raw.length)
  for(const line of highway.lines)for(let j=0;j<line.length;j+=6){
    const p=line[j]
    stamp(Math.round(p.x),Math.round(p.z),24,24,(y,u,v,k)=>{
      if(visited[k]||seeds.has(k)||y<1)return y
      visited[k]=1
      const d=highway(k%width+ox,floor(k/width)+oz)
      if(d>17)return y
      const a=k-width*4,b=k+width*4
      const delta=.48*((raw[k-4]+raw[k+4]+raw[a]+raw[b])*.25-y)
      return y+min(1.2,max(-1.2,delta))*(1-fade(d,1,17))
    })
  }
  shape(data,seeds)
  let cutFill=0
  for(let k=0;k<data.length;k++)cutFill=max(cutFill,abs(data[k]-raw[k]))
  return {height:read,docks,pads,cutFill,landmarks}
}
