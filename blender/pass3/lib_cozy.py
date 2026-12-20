"""Y-up mesh lofts. Geometry is built directly in glTF space, in metres."""
from math import *
from collections import defaultdict
import numpy as np
import struct,json,importlib.util,sys
from plan import base,models,plan

parts=defaultdict(list)
pivot={}
group='Base'
v=lambda x:np.asarray(x,dtype=float)
def unit(x):return x/max(1e-12,np.linalg.norm(x))
def moving(name='Base',center=(0,0,0)):
 global group
 group=name
 pivot[name]=v(center)

def loft(rows,color,mat,loop=False):
 # Each sweep is a separate closed shell. Orient by its signed volume.
 rows=np.array(rows)
 h,n,_=rows.shape
 faces=[]
 for i in range(h-1+int(loop)):
  for j in range(n):
   a=i*n+j;b=i*n+(j+1)%n;c=(b+n)%(n*h);d=(a+n)%(n*h)
   faces.extend([(a,b,c),(a,c,d)])
 if not loop:
  k=(h-1)*n
  for j in range(1,n-1):faces.extend([(0,j+1,j),(k,k+j,k+j+1)])
 p=rows.reshape(-1,3)
 f=np.array(faces)
 a,b,c=p[f].transpose(1,0,2)
 cross=np.cross(b-a,c-a)
 if (cross*(a-p[0])).sum()<0:f=f[:,::-1];cross=-cross
 lengths=np.linalg.norm(cross,axis=1)
 if lengths.min()<1e-12:raise ValueError(('collapsed loft',color,p[0]))
 normal=np.zeros_like(p)
 for idx in f.T:np.add.at(normal,idx,cross/lengths[:,None]**.68)
 normal/=np.maximum(1e-10,np.linalg.norm(normal,axis=1)[:,None])
 if mat=='leaf':
  dome=p-p.mean(0)
  dome[:,1]+=max(.05,np.ptp(p[:,1])*.5)
  dome/=np.maximum(1e-10,np.linalg.norm(dome,axis=1)[:,None])
  normal=normal*.38+dome*.62
  normal/=np.maximum(1e-10,np.linalg.norm(normal,axis=1)[:,None])
 rgb=(np.array(list(bytes.fromhex(color.strip('#'))))/255.)**2.2
 shade=(p[:,1]-p[:,1].min())/max(.01,np.ptp(p[:,1]))
 parts[group,mat].append((p,normal,rgb*(.74+.3*shade[:,None]),f))

def lathe(center,profile,color,mat='stone',n=10):
 loft([[v(center)+[r*cos(t*tau/n),y,r*sin(t*tau/n)] for t in range(n)] for y,r in profile],color,mat)
def ball(center,radii,color,n=8,m=5,mat='stone'):
 loft([[v(center)+v(radii)*[cos(a)*sin(t),cos(t),sin(a)*sin(t)] for a in np.arange(n)*tau/n] for t in np.linspace(.14,pi-.14,m)],color,mat)
def tube(points,radii,color,mat='wood',n=7):
 p=v(points); rows=[]; side=None
 for i,q in enumerate(p):
  d=unit(p[min(i+1,len(p)-1)]-p[max(i-1,0)])
  if side is None:side=np.eye(3)[np.argmin(abs(d))]
  side=unit(side-d*side.dot(d));up=np.cross(side,d)
  r=max(.0004,float(radii if np.isscalar(radii) else radii[i]))
  rows.append([q+r*(side*cos(a)+up*sin(a)) for a in np.arange(n)*tau/n])
 loft(rows,color,mat)
def beam(a,b,r,color,mat='wood',n=8,r2=None):tube([a,b],[r,r if r2 is None else r2],color,mat,n)
def ring(center,radius,thickness,color,mat='iron',axis='y',n=12):
 rows=[]
 for a in np.arange(n)*tau/n:
  rows.append([v(center)+np.roll([(radius+thickness*cos(t))*cos(a),thickness*sin(t),(radius+thickness*cos(t))*sin(a)],'xyz'.index(axis)-1) for t in np.arange(5)*tau/5])
 loft(rows,color,mat,True)
def bevelbeam(a,b,x,y,w,h,c,m,r):
 w/=2;h/=2;r=max(.0001,min(w*.38,h*.38,r))
 shape=[(-w+r,-h),(w-r,-h),(w,-h+r),(w,h-r),(w-r,h),(-w+r,h),(-w,h-r),(-w,-h+r)]
 loft([[v(p)+x*u+y*t for u,t in shape] for p in [a,b]],c,m)
def box(center,size,color,angle=0,mat='wood',bevel=.06):
 x=v([cos(angle),0,-sin(angle)]);z=v([sin(angle),0,cos(angle)])*size[2]/2
 bevelbeam(v(center)-z,v(center)+z,x,v([0,1,0]),*size[:2],color,mat,bevel)
def plank(a,b,width,thickness,color,mat='wood',roll=0):
 d=unit(v(b)-a)
 s=unit(np.cross([0,1,0] if abs(d[1])<.999 else [0,0,1],d))
 u=np.cross(d,s)
 bevelbeam(a,b,s*cos(roll)+u*sin(roll),u*cos(roll)-s*sin(roll),width,thickness,color,mat,.045)
def leaf(a,b,width,arch,color,mat='leaf',n=6):
 d=v(b)-a
 s=unit(np.cross([0,1,0] if abs(d[0])+abs(d[2])>.0001 else [0,0,1],d))
 rows=[]
 for t in np.linspace(0,1,n+1):
  p=v(a)+d*t+[0,4*arch*t*(1-t),0]
  w=width*(.06+.94*sin(pi*(.08+.91*t))**.78)*.5
  ridge=unit(np.cross(d+[0,4*arch*(1-2*t),0],s))*w
  rows.append([p-s*w,p+ridge*.33,p+s*w,p-ridge*.085])
 loft(rows,color,mat)
def cloth(top,bottom,color,mat='cloth'):
 rows=[]
 for i,(a,b) in enumerate(zip(top,bottom)):
  a=v(a);b=v(b);d=v(top[min(i+1,len(top)-1)])-top[max(0,i-1)]
  if np.linalg.norm(b-a)<.0001:b=a+[0,-.002,0]
  side=unit(np.cross(d,b-a))*.006
  rows.append([a-side,b-side,b+side,a+side])
 loft(rows,color,mat)
def skin_weights(weights):
 pairs=sorted(weights.items(),key=lambda p:-p[1])[:4]
 total=sum(w for _,w in pairs)
 if not isfinite(total) or total<=0:raise ValueError('Invalid bind')
 return [(i,w/total) for i,w in pairs]
def ground_to_zero():
 return min(p[:,1].min() for meshes in parts.values() for p,*_ in meshes)
rough=dict(stone=.81,wood=.74,iron=.38,brass=.31,leaf=.67,cloth=.91,glow=.36,wax=.42,soil=.94,rope=.85)
def export(path):
 blob=bytearray()
 gl=dict(asset=dict(version='2.0',generator='Cozy loft'),buffers=[{}],bufferViews=[],accessors=[],meshes=[],materials=[],nodes=[],scene=0,scenes=[dict(nodes=[])])
 def add(k,obj):
  gl[k].append(obj);return len(gl[k])-1
 def attr(x,index=False):
  x=np.asarray(x,dtype='<u2' if index else '<f4')
  assert np.isfinite(x).all()
  buf=x.tobytes()
  view=add('bufferViews',dict(buffer=0,byteOffset=len(blob),byteLength=len(buf)))
  blob.extend(buf+b'\0'*(-len(buf)%4))
  return add('accessors',dict(bufferView=view,componentType=5123 if index else 5126,count=len(x),type='SCALAR' if index else 'VEC3',min=np.atleast_1d(x.min(0)).tolist(),max=np.atleast_1d(x.max(0)).tolist()))
 y0=ground_to_zero()
 for key in dict.fromkeys(g for g,m in parts):
  primitives=[]
  off=pivot.get(key,v([0,0,0]))
  for (g,m),pieces in parts.items():
   if key!=g:continue
   material=dict(name='Cozy_'+m,pbrMetallicRoughness=dict(roughnessFactor=rough[m],metallicFactor=.48 if m in ('iron','brass') else 0))
   pos,normals,colors,faces=zip(*pieces)
   p=np.vstack(pos);c=np.vstack(colors)
   if m=='glow':material['emissiveFactor']=(c.mean(0)*.65).tolist()
   else:c*=.68+.32*np.clip((p[:,1:2]-y0)/.35,0,1)
   indices=np.concatenate([f.ravel()+start for f,start in zip(faces,np.cumsum([0]+list(map(len,pos))))])
   assert len(p)<65536
   primitives.append(dict(material=add('materials',material),indices=attr(indices,True),attributes=dict(POSITION=attr(p-off),NORMAL=attr(np.vstack(normals)),COLOR_0=attr(c.clip(0,1)))))
  gl['scenes'][0]['nodes'].append(add('nodes',dict(name=key,translation=(off-[0,y0,0]).tolist(),mesh=add('meshes',dict(primitives=primitives)))))
 gl['buffers'][0]['byteLength']=len(blob)
 j=json.dumps(gl,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 path.parent.mkdir(parents=True,exist_ok=True)
 path.write_bytes(struct.pack('<4sIIi4s',b'glTF',2,28+len(j)+len(blob),len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
def checkpoint(name,status):
 path=base/'STATE.json';state=json.loads(path.read_text())
 state['assets'][name]=status
 path.with_suffix('.tmp').write_text(json.dumps(state,indent=2))
 path.with_suffix('.tmp').replace(path)
def generate(worker):
 spec=importlib.util.spec_from_file_location(worker,base/'workers'/worker/'build.py')
 module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
 for a in plan():
  if a['worker']!=worker:continue
  name=a['id']
  print(name,flush=True)
  parts.clear();pivot.clear();moving()
  module.build(name)
  export(models/'pass3'/worker/(name+'.glb'))
  checkpoint(name,'exported')
if __name__=='__main__':
 sys.modules['lib_cozy']=sys.modules[__name__]
 for worker in sys.argv[1:]:generate(worker)
