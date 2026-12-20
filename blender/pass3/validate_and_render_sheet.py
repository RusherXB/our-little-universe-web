"""Run from the project root, passing one or more worker names. Requires numpy and Chrome."""
import sys,struct,json,subprocess
import numpy as np
from plan import plan,base,root,models
from lib_cozy import checkpoint

def inspect(path,a):
 b=path.read_bytes()
 assert b[:4]==b'glTF' and len(b)==struct.unpack_from('<I',b,8)[0]
 n=struct.unpack_from('<I',b,12)[0]
 g=json.loads(b[20:20+n])
 def data(i):
  ac=g['accessors'][i];bv=g['bufferViews'][ac['bufferView']]
  t=ac['componentType'];dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[t]
  size=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)[ac['type']]
  x=np.frombuffer(b,dtype,count=ac['count']*size,offset=n+28+bv.get('byteOffset',0)+ac.get('byteOffset',0)).reshape(-1,size)
  assert np.isfinite(x).all()
  return x.astype(float)/(np.iinfo(dtype).max if ac.get('normalized') else 1)
 for i in range(len(g['accessors'])):data(i)
 tris=0;colors=[];points=[]
 for node in g['nodes']:
  assert min(node.get('scale',[1]))>0
  if 'mesh' not in node:continue
  for pr in g['meshes'][node['mesh']]['primitives']:
   at=pr['attributes'];p=data(at['POSITION']);normal=data(at['NORMAL'])
   assert np.allclose(np.linalg.norm(normal,axis=1),1,atol=.01),a['id']
   points.append(p+node.get('translation',[0,0,0]))
   material=g['materials'][pr.get('material',0)]
   tint=material.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1])[:3]
   assert not np.allclose(tint,.8)
   colors.append((data(at['COLOR_0'])[:,:3] if 'COLOR_0' in at else np.ones((1,3)))*tint)
   if 'skin' in node:
    w=data(at['WEIGHTS_0']);assert 'JOINTS_1' not in at and np.allclose(w.sum(1),1,atol=.001) and w.min()>=0
    assert data(at['JOINTS_0']).max()<len(g['skins'][node['skin']]['joints'])
   f=data(pr['indices']).astype(int).reshape(-1,3)
   tris+=len(f)
   u,v,w=p[f].transpose(1,0,2)
   cross=np.cross(v-u,w-u)
   assert np.linalg.norm(cross,axis=1).min()>1e-13,(a['id'],'zero area')
   # Weld seams by position for topology. Solids may touch but every edge must be paired.
   _,ids=np.unique(p,axis=0,return_inverse=True)
   idx=ids.reshape(-1)[f]
   edges=np.concatenate([idx[:,[0,1]],idx[:,[1,2]],idx[:,[2,0]]])
   counts=np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)[1]
   assert (counts%2==0).all(),(a['id'],'open edges',len(counts[counts%2!=0]))
   assert (cross*u).sum()>0,(a['id'],'inward')
 p=np.vstack(points);c=np.vstack(colors)
 assert np.ptp(c,axis=0).max()>.025 and np.ptp(c.mean(1))>.012,(a['id'],'flat')
 assert np.ptp(p,axis=0).min()>.005 and abs(p[:,1].min())<=.04,(a['id'],p.min(0))
 assert 0<tris<=a['budget'],(a['id'],tris)
 for clip in g.get('animations',[]):
  for ch in clip['channels']:
   s=clip['samplers'][ch['sampler']];t=data(s['input']).ravel();x=data(s['output'])
   assert t[-1]>0 and (np.diff(t)>0).all()
   if ch['target']['path']=='scale':assert x.min()>0
   if ch['target']['path']=='rotation':
    assert np.allclose(np.linalg.norm(x,axis=1),1,atol=.001) and ((x[:-1]*x[1:]).sum(1)>=0).all()
   if clip['name'] in ['Idle','Move','Idle_Calm','Walk','Sprint','Run','Swim_Idle','Swim_Move','Glide','Boat','Sit','Fall']:
    assert np.allclose(x[0],x[-1],atol=.001),(a['id'],clip['name'])
 a.update(tris=tris,size=np.ptp(p,axis=0).round(4).tolist(),bounds=[p.min(0).round(4).tolist(),p.max(0).round(4).tolist()],clips=[c['name'] for c in g.get('animations',[])])
 return a
if __name__=='__main__':
 for worker in sys.argv[1:]:
  rows=[]
  for a in plan():
   if a['worker']!=worker:continue
   name=a['id'];rows.append(inspect(models/'pass3'/worker/(name+'.glb'),a))
   checkpoint(name,'geometry checked')
   print(name,a['tris'])
  assert rows
  (base/'manifests'/(worker+'.json')).write_text(json.dumps(rows,indent=2))
  subprocess.run(['node',base/'sheet.mjs',worker],check=True)
