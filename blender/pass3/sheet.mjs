import {chromium} from 'playwright-core'
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const worker=process.argv[2], rows=JSON.parse(readFileSync('blender/pass3/manifests/'+worker+'.json'))
const dir=process.env.SHEETS||'.work/pass3-sheets'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage()
 p.on('pageerror',console.error)
 await p.route('http://studio/**',r=>{
  const url=new URL(r.request().url()).pathname
  if(url==='/')return r.fulfill({contentType:'text/html',body:'<script type=importmap>{"imports":{"three":"/build/three.module.js"}}</script>'})
  const glb=url.endsWith('.glb')
  return r.fulfill({contentType:glb?'model/gltf-binary':'text/javascript',path:glb?resolve('public/models/pass3'+url):resolve(require.resolve('three'),'../..','.'+url)})
 })
 await p.goto('http://studio/')
 const output=await p.evaluate(async({worker,rows})=>{
  const T=await import('three'),{GLTFLoader}=await import('/examples/jsm/loaders/GLTFLoader.js')
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene(), key=new T.DirectionalLight(0xfff2d9,2.05),rim=new T.DirectionalLight(0xddefff,1.55)
  scene.background=new T.Color(0xdbe8e9)
  key.position.set(3,6,4);rim.position.set(-3,3,-4)
  scene.add(new T.HemisphereLight(0xfffafa,0xffdfcd,1.55),key,rim)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.001,150),assets=[],out={}
  for(const row of rows){
   const asset=await new GLTFLoader().loadAsync('/'+worker+'/'+row.id+'.glb')
   assets.push({...asset,row,mixer:new T.AnimationMixer(asset.scene)})
  }
  const hero=worker==='hero_new'
  function sheet(name,views,cols,w=350,h=322){
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   canvas.width=cols*w;canvas.height=Math.ceil(views.length/cols)*(h+34)
   renderer.setSize(w,h)
   for(let i=0;i<views.length;i++){
    const {index=0,angle=.55,elev=.29,clip=hero?'Idle_Calm':'Idle',t=.1,label,face,hand,hide=false}=views[i]
    const {scene:model,animations,mixer,row}=assets[index]
    scene.add(model);mixer.stopAllAction()
    const action=animations.find(a=>a.name===clip)
    if(action){mixer.clipAction(action).play();mixer.setTime(t*action.duration)}
    if(hero){
     for(const n of ['Gear_weapon','Gear_secondary','Axe']){
      const obj=model.getObjectByName(n)
      if(obj)obj.visible=n==='Axe'?clip==='Chop_Tree':!hide&&(n!=='Gear_weapon'||clip!=='Chop_Tree')
     }
    }
    model.updateMatrixWorld(true)
    model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()})
    const b=new T.Box3().setFromObject(model,true),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3())
    let span=1.13*Math.max(size.y+.22*size.z,Math.hypot(size.x,size.z)*h/w)
    if(hero)span=2.24
    if(face){for(const n of ['Gear_weapon','Gear_secondary'])model.getObjectByName(n).visible=false;center.set(0,1.49,.015);span=.77}
    if(hand){model.getObjectByName(hand).getWorldPosition(center);span=.275}
    camera.position.set(Math.sin(angle)*Math.cos(elev),Math.sin(elev),Math.cos(angle)*Math.cos(elev)).multiplyScalar(40).add(center)
    camera.lookAt(center);camera.zoom=2/span;camera.left=-w/h;camera.right=w/h;camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    const x=i%cols*w,y=Math.floor(i/cols)*(h+34)
    ctx.drawImage(renderer.domElement,x,y)
    ctx.fillStyle='#193447';ctx.fillRect(x,y+h,w,34)
    ctx.font='bold '+(w<260?12:15)+'px Arial';ctx.fillStyle='#fff4d6'
    ctx.fillText(label||row.id+'.glb   /   '+row.tris+' tri',x+10,y+h+22,w-18)
    scene.remove(model)
   }
   out[name]=canvas.toDataURL().split(',')[1]
  }
  for(const [key,a] of [['front',.56],['back',3.75]])sheet(key,rows.map((_,index)=>({index,angle:a})),hero?1:4,hero?640:350,hero?660:324)
  if(hero){
   const arc=Math.PI/2
   sheet('turnaround',[0,arc,-arc,Math.PI,.66].map((angle,i)=>({angle,elev:i===4?.68:.03,label:['Front','Left','Right','Back','High'][i]})),5,350,456)
   const idle=assets[0].animations.find(c=>c.name==='Idle_Calm').duration
   sheet('face_hair_macro',[0,.63,arc,0,0,0].map((angle,i)=>({face:true,angle,elev:i===3?1.56:0,t:i<4?0:(i===4?1.95:2)/idle,label:['Front','Three quarter','Side','Crown','Half','Blink'][i]})),3,444,425)
   sheet('hands_fingers_macro',['Open_Palm','Closed_Fist','Idle_Calm','Idle_Calm'].flatMap((clip,i)=>['StaffSocket','LanternSocket'].map((hand,j)=>({hand,clip,hide:i<2,t:i<2?.5:0,angle:(j?1:-1)*(i===3?2.08:i===0?1.43:-.45),elev:i===3?-.4:i===0?.58:.19,label:hand+' / '+['Spread','Fist','Equipped','Reverse'][i]}))),2,480,350)
   sheet('anims_filmstrip',assets[0].animations.map(a=>a.name).filter(n=>!['Open_Palm','Closed_Fist'].includes(n)).flatMap(clip=>Array.from({length:6},(_,i)=>({clip,t:i/6,label:clip+' '+i+'/6',angle:-.64,elev:.1}))),6,170,170)
  }
  return out
 },{worker,rows})
 for(const [k,b] of Object.entries(output))writeFileSync(dir+'/'+worker+'_'+k+'.png',Buffer.from(b,'base64'))
}finally{await browser.close()}

