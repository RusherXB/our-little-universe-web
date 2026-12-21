import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const SARAH='./models/hero/sarah/sarah.glb'
let primary
const anatomy={Hips:'hips',Spine:'spine',Chest:'chest',Head:'head',UpperArm:'upperArm',
  LowerArm:'lowerArm',Hand:'hand',Thigh:'upperLeg',Calf:'lowerLeg',Foot:'foot'}

// VRM 0/1 embeds a glTF humanoid table. Bind rest-relative rotations for
// local previews, without discarding a GLB's own named takes.
export async function loadHero(file){
  primary??=new GLTFLoader().loadAsync(SARAH)
  if(!file)return primary
  if(!/\.(vrm|glb)$/i.test(file.name))throw Error('Choose a binary GLB or VRM')
  const bytes=await file.arrayBuffer(),view=new DataView(bytes)
  if(view.getUint32(0,true)!==0x46546c67)throw Error('Invalid binary glTF')
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,view.getUint32(12,true))))
  for(const entry of [...json.images??[],...json.buffers??[]])
    if(entry.uri&&!entry.uri.startsWith('data:'))throw Error('Embed textures and buffers first')
  const asset=await new GLTFLoader().parseAsync(bytes,'')
  const ext=json.extensions,table=ext?.VRMC_vrm?.humanoid?.humanBones??
    Object.fromEntries((ext?.VRM?.humanoid?.humanBones??[]).map(b=>[b.bone,b]))
  const lookup=new Map(),scene=asset.scene
  scene.traverse(o=>{
    const id=asset.parser.associations.get(o)?.nodes
    if(id!=null)lookup.set(id,o)
    if(o.isBone)lookup.set(o.name.replace(/^mixamorig:?/i,'').toLowerCase(),o)
  })
  const bones={}
  for(const [key,humanoid] of Object.entries(anatomy)){
    for(const side of ['Hand','Foot','Calf','Thigh','UpperArm','LowerArm'].includes(key)?['L','R']:['']){
      const id=side?key+'_'+side:key
      const human=side?(side==='L'?'left':'right')+humanoid[0].toUpperCase()+humanoid.slice(1):humanoid
      const b=lookup.get(table[human]?.node)??lookup.get(human.toLowerCase())??lookup.get(id.toLowerCase())
      if(b)bones[id]=b
    }
  }
  if(!bones.Hips||!bones.Hand_R||!bones.Hand_L)throw Error('A humanoid skeleton with both hands is required')
  const box=new T.Box3().setFromObject(scene,true),height=box.max.y-box.min.y
  if(!Number.isFinite(height)||height<=0)throw Error('Invalid bounds')
  const wrap=new T.Group(),scale=1.69/height
  wrap.scale.setScalar(scale)
  wrap.position.y=-box.min.y*scale
  if(ext?.VRM)wrap.rotation.y=Math.PI
  wrap.add(scene)
  wrap.updateMatrixWorld(true)
  for(const [side,name] of [['L','LanternSocket'],['R','StaffSocket']]){
    if(scene.getObjectByName(name))continue
    const hand=bones['Hand_'+side],socket=new T.Group()
    socket.name=name
    socket.scale.setScalar(1/hand.getWorldScale(new T.Vector3()).y)
    hand.add(socket)
  }
  const animations=(await primary).animations.map(c=>{
    const own=asset.animations.find(a=>a.name===c.name)
    if(own)return own
    const tracks=[]
    for(const track of c.tracks){
      const [key,prop]=track.name.split('.'),b=bones[key]
      if(!b||prop!=='quaternion')continue
      const tr=track.clone(),q=new T.Quaternion(),rest=b.getWorldQuaternion(new T.Quaternion())
      tr.name=b.name+'.quaternion'
      for(let i=0;i<tr.values.length;i+=4){
        q.fromArray(tr.values,i).premultiply(rest.clone().invert()).multiply(rest).premultiply(b.quaternion).toArray(tr.values,i)
      }
      tracks.push(tr)
    }
    return new T.AnimationClip(c.name,c.duration,tracks)
  })
  return {scene:wrap,animations}
}

export function equipHands(model){
  const brass=new T.MeshStandardMaterial({color:0xd39143,metalness:.47,roughness:.38})
  const walnut=new T.MeshStandardMaterial({color:0x642f24})
  const light=new T.MeshStandardMaterial({color:0xffdc84,emissive:0xff9429,emissiveIntensity:2})
  function part(parent,geo,mat,y=0){
    const m=new T.Mesh(geo,mat)
    m.position.y=y
    parent.add(m)
    return m
  }
  for(const [name,slot] of [['StaffSocket','weapon'],['LanternSocket','secondary']]){
    const socket=model.getObjectByName(name)
    if(!socket||model.getObjectByName('Gear_'+slot))continue
    const g=new T.Group()
    g.name='Gear_'+slot
    socket.add(g)
    g.rotation.x=Math.PI/2
    if(slot==='weapon'){
      part(g,new T.CylinderGeometry(.017,.013,1.42,12),walnut,.04)
      for(const y of [-.66,-.093,.093,.66,.72])part(g,new T.CylinderGeometry(.022,.019,.033,12),brass,y)
      for(const a of [-.56,.56])part(g,new T.TorusGeometry(.086,.009,7,32),brass,.82).rotation.y=a
      part(g,new T.OctahedronGeometry(.057),light,.82).scale.y=1.55
      const axe=new T.Group()
      axe.name='Axe';socket.add(axe);axe.rotation.x=Math.PI/2
      part(axe,new T.CylinderGeometry(.016,.02,.74),walnut,.21)
      part(axe,new T.CylinderGeometry(.145,.105,.042,10,1,false,0,1.85),brass,.5).rotation.z=1.57
    }else{
      part(g,new T.TorusGeometry(.084,.007,8,36),brass,-.084).rotation.y=1.57
      part(g,new T.CylinderGeometry(.068,.061,.14,8),light,-.235).name='Lantern'
      for(const y of [-.16,-.309])part(g,new T.CylinderGeometry(.066,.084,.025,8),brass,y)
      for(let a=0;a<6;a++){
        const bar=part(g,new T.CylinderGeometry(.004,.004,.15,6),brass,-.235)
        bar.position.x=.067*Math.sin(a*1.047);bar.position.z=.067*Math.cos(a*1.047)
      }
    }
  }
}
