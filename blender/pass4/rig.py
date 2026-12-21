"""Bind the supplied static Sarah GLB. Blender 5.2 -b -P blender/pass4/rig.py -- source.glb"""
import json,sys,struct
import numpy as np
from pathlib import Path
from mathutils import Euler
from math import sin,cos,pi
sys.argv=sys.argv[sys.argv.index("--"):]
raw=Path(sys.argv[1]).read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:20+n])
buf=bytearray(raw[28+n:])
def data(i):
    a=g['accessors'][i]; b=g['bufferViews'][a['bufferView']]
    dim={'VEC3':3,'VEC4':4,'SCALAR':1,'VEC2':2}[a['type']]
    return np.ndarray((a['count'],dim),{5126:'f',5123:'H',5125:'I'}[a['componentType']],buffer=buf,offset=b.get('byteOffset',0)+a.get('byteOffset',0),strides=(b.get('byteStride',dim*4),4)) if a['componentType']==5126 else np.frombuffer(buf,dtype='H' if a['componentType']==5123 else 'I',count=a['count'],offset=b.get('byteOffset',0)+a.get('byteOffset',0))
ps=[m['primitives'][0] for m in g['meshes']]
def world(a):
    return a[:,[0,2,1]]*[1,-1,1]
vs=[world(data(p['attributes']['POSITION'])) for p in ps]

# Preserve the original compressed texture payloads and UV seams byte-for-byte.
def push(arr,kind,ushort=False):
    arr=np.asarray(arr,dtype='<u2' if ushort else '<f4')
    assert np.isfinite(arr).all()
    b=dict(buffer=0,byteOffset=len(buf),byteLength=arr.nbytes)
    buf.extend(arr.tobytes())
    a=dict(bufferView=len(g['bufferViews']),componentType=5123 if ushort else 5126,count=len(arr),type=kind)
    if kind=='SCALAR': a.update(min=[float(arr.min())],max=[float(arr.max())])
    g['bufferViews'].append(b)
    g['accessors'].append(a)
    return len(g['accessors'])-1

S=1.69/(1.85043681+.00065322)
def scaled(x): return (np.array(x)+[0,.00065322,0])*S
nodes=g['nodes']=[]
roots=[]
g['scenes']=[dict(nodes=roots)]
g['scene']=0
index={}; coords={}
def bone(name,parent,pos):
    index[name]=len(nodes)
    coords[name]=scaled(pos)
    local=coords[name]-(coords[parent] if parent else 0)
    (nodes[index[parent]].setdefault('children',[]) if parent else roots).append(len(nodes))
    nodes.append(dict(name=name,translation=local.tolist()))
bone('Hips',None,[0,.97,0])
bone('Spine','Hips',[0,1.13,0])
bone('Chest','Spine',[0,1.29,0])
bone('Head','Chest',[0,1.54,0])
bone('Hair','Head',[0,1.55,-.09])
bone('Skirt','Hips',[0,.97,0])
sides=[('L',1),('R',-1)]
digits=['index','middle','ring','pinky','thumb']
for side,s in sides:
    def limb(name,parent,x,y,z):
        bone(name+'_'+side,parent if parent in index else parent+'_'+side,[x*s,y,z])
    limb('Blink','Head',.033,1.701,.096)
    limb('Thigh','Hips',.086,.955,0)
    limb('Calf','Thigh',.08,.516,.018)
    limb('Foot','Calf',.08,.103,-.008)
    limb('UpperArm','Chest',.165,1.43,-.018)
    limb('LowerArm','UpperArm',.219,1.18,-.031)
    limb('Hand','LowerArm',.269,.941,.047 if s==1 else -.049)
    for d,digit in enumerate(digits):
        parent='Hand'
        for j in range(3):
            name=digit+'_0'+str(j+1)
            limb(name,parent,.315+.014*j if d<4 else .285+.012*j,.855-.028*j if d<4 else .9-.021*j,
                 ([.095,.078,.052,.031,.109+j*.014] if s==1 else [-.009,-.043,-.079,-.102,-.003+j*.007])[d])
            parent=name
    bone('LanternSocket' if s==1 else 'StaffSocket','Hand_'+side,[s*(.305 if s==1 else .297),.839,.067 if s==1 else -.051])
inv=np.repeat(np.eye(4)[None,:,:],len(nodes),axis=0)
inv[:,3,:3]=-np.array(list(coords.values()))
g['skins']=[dict(joints=list(range(len(nodes))),inverseBindMatrices=push(inv,'MAT4'),skeleton=0)]
def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
for i,(p,P) in enumerate(zip(ps,vs)):
    a=p['attributes']
    for key in ['POSITION','NORMAL']:
        j=a[key]
        out=scaled(P) if key=='POSITION' else world(data(j))
        data(j)[:]=out
        g['accessors'][j].update(min=out.min(0).tolist(),max=out.max(0).tolist())
    x,y,z=P.T; u=abs(x)
    W=np.zeros((len(x),len(index)))
    def weight(name,v): W[:,index[name]]=v
    if i in (0,2,3,4):
        if i==4: weight('Hair',smooth((1.59-y)/.21))
        if i in (2,3):
            lid=smooth((.028-abs(y-1.704))/.017)*smooth((.032-abs(u-.033))/.012)*smooth((z-.071)/.019)
            for side,s in sides: weight('Blink_'+side,(x*s>0)*(lid if i==2 else 1))
        weight('Head',1-W.sum(1))
    else:
        # Separate the sleeves along the visible gap between each cuff and the dress.
        border=np.interp(y,[.74,.9,1,1.12,1.24,1.32,1.45],[.268,.223,.2,.155,.131,.136,.115])
        arm=(u>border)*(y>.74)*smooth((1.53-y)/.11)*smooth((u-border)/np.where(y>1.32,.069,.009))
        head=smooth((y-1.49)/.09)*(1-arm)
        chest=smooth((y-1.175)/.13)*(1-arm-head)
        spine=smooth((y-1.012)/.118)*(1-arm-head-chest)
        leg=smooth((1.015-y)/.15)*(1-arm)
        weight('Head',head);weight('Chest',chest);weight('Spine',spine)
        weight('Hips',1-arm-head-chest-spine-leg)
        skirt=(i==5)*smooth((y-.475)/.083)*leg
        weight('Skirt',skirt*.16)
        for side,s in sides:
            portion=np.where(skirt>0,smooth(.5+x*s/.145),(x*s>0).astype(float))
            foot=smooth((.157-y)/.11)
            lower=smooth((.589-y)/.15)
            l=(leg-.16*skirt)*portion
            weight('Thigh_'+side,l*(1-lower))
            weight('Calf_'+side,l*(lower-foot))
            weight('Foot_'+side,l*foot)
            r=arm*(x*s>0)
            elbow=smooth((1.256-y)/.146)
            hand=smooth((.986-y)/.077)
            weight('UpperArm_'+side,r*(1-elbow))
            weight('LowerArm_'+side,r*(elbow-hand))
            thumb=((z>.113)&(y>.838)) if s==1 else ((z>-.002)&(u<.319))
            bands=[.096,.076,.052,.031] if s==1 else [-.009,-.043,-.079,-.103]
            nearest=np.where(thumb,4,np.argmin(abs(z[:,None]-bands),axis=1))
            t=np.where(thumb,(.915-y)/.027,(.866-y)/.029)
            if s==1:
                nearest=np.where((y<.839)&(z>.084),0,nearest)
                t=np.where(thumb,(.908-y)/.023,t)
            weight('Hand_'+side,r*hand*(1-smooth(t)))
            for d,digit in enumerate(digits):
                for j in range(3):
                    weight(digit+'_0'+str(j+1)+'_'+side,r*hand*(nearest==d)*(smooth(t-j)-(smooth(t-j-1) if j<2 else 0)))
    J=np.argsort(-W)[:,:4]
    V=np.take_along_axis(W,J,axis=1)
    assert V.min()>-1e-6 and V.sum(1).min()>.85
    V=np.maximum(V,0)
    a.update(JOINTS_0=push(J,'VEC4',True),WEIGHTS_0=push(V/V.sum(1)[:,None],'VEC4'))
    roots.append(len(nodes))
    nodes.append(dict(mesh=i,skin=0,name=['Mouth','Skin','Face','Eyes','Locks','Outfit'][i]))
    mat=g['materials'][i]
    mat['doubleSided']=True
    if i==4: mat.update(alphaMode='MASK',alphaCutoff=.33)
    mat['pbrMetallicRoughness'].update(metallicFactor=.02,roughnessFactor=[.62,.78,.77,.33,.54,.78][i])
    if i==5: mat.get('extensions',{}).pop('KHR_materials_clearcoat',None)
    if i==3: mat['pbrMetallicRoughness']['baseColorFactor']=[.87,.87,.87,1]
    if i==4: mat['pbrMetallicRoughness']['baseColorFactor']=[.55,.55,.55,1]

# Author cyclic movement in Blender's quaternion library, sampled at 30 Hz.
takes=dict(Idle_Calm=4,Idle_CombatReady=2,Walk=1.04,Run=.68,Sprint=.54,Jump_Start=.26,Jump_Air=.74,Fall=.88,
    Land_Soft=.34,Glide=2,Swim_Idle=2.2,Swim_Move=1.3,Chop_Tree=.82,Interact=.7,Dodge_Dash=.4,Hit_React=.43,
    Victory_LevelUp=1.45,Sit=4,Bench=4,Boat=3,Open_Palm=.6,Closed_Fist=.6)
for skill in ['VoltArc','StaticSurge','MendingPulse','TempestPillar','StormAegis','Ultimate']:
    takes['Cast_'+skill]=.88
g['animations']=[]
for name,dur in takes.items():
    tracks={}
    times=np.linspace(0,dur,round(30*dur)+1)
    for t in times:
        def key(b,v,path='rotation'):
            if path=='rotation':
                q=Euler(v,'XYZ').to_quaternion()
                v=[q.x,q.y,q.z,q.w]
            tracks.setdefault((b,path),[]).append(v)
        phase=2*pi*t/dur
        swing=sin(phase); ease=sin(phase*.5)**2
        stride={'Walk':.39,'Run':.64,'Sprint':.79}.get(name,0)
        swim=name.startswith('Swim')
        sit=name in ('Sit','Bench')
        air=name in ('Jump_Air','Fall','Glide')
        cast=ease if name.startswith('Cast') or name in ('Chop_Tree','Victory_LevelUp','Interact') else 0
        lean={'Dodge_Dash':.58*ease,'Hit_React':-.34*ease,'Land_Soft':.43*ease,'Idle_CombatReady':.12}.get(name,0)
        dip=.13*ease if name in ('Land_Soft','Jump_Start','Dodge_Dash') else 0
        height=-.786 if sit else -.11 if swim else -.07 if air else -.026*stride-.16*stride*swing**2-dip
        key('Hips',coords['Hips']+S*np.array([.011*swing,height,0]),'translation')
        key('Hips',[0,.16*stride*swing,.016*swing])
        # Bring the front panel forward with both thighs when seated.
        key('Skirt',[-1.64 if sit else -.15*stride,0,0])
        key('Spine',[.19*stride+lean+.019*swing+(.44 if swim else 0),-.23*stride*swing,.016*cos(phase)])
        key('Chest',[.022*swing,-.32*cast-.14*stride*swing,0])
        key('Head',[-.12*stride-.033*swing-.52*lean,.082*swing+.21*cast,-.034*cos(phase)])
        for side,s in sides:
            gait=s*swing
            knee=stride*max(0,s*cos(phase))**2*1.36
            thigh=-stride*gait-.46*knee-dip*2.7
            if air: thigh=-.34-.22*s+.07*swing
            if swim: thigh=.18+.36*gait
            if sit: thigh=-1.49
            key('Thigh_'+side,[thigh,0,s*(.12 if sit else .012)])
            bend=1.52 if name=="Bench" else .17 if sit else .39 if air else knee+dip*5.4
            key('Calf_'+side,[bend,0,0])
            key('Foot_'+side,[-.54*(thigh+bend) if not sit else .01,0,0])
            lift=(1.48 if name=='Glide' else .07 if sit else .018)
            reach=cast*(1.34 if s<0 else .28)
            if name=='Chop_Tree' and s<0: reach=1.55*ease+.69*swing
            if swim: lift=.71+.44*gait
            arm=.48*stride*gait-reach-(.68 if sit else .03)
            fore=-.49-.55*stride-.13*gait*stride-(.23 if s<0 else 0)-.35*cast
            key('UpperArm_'+side,[arm,0,s*lift])
            key('LowerArm_'+side,[fore,0,s*.035])
            wrist=-1.48-arm-fore-.19*stride-lean-reach*.65
            key('Hand_'+side,[wrist,0,-s*.25])
            for d,digit in enumerate(digits):
                for j in range(3):
                    curl=(.44 if d==4 else ([1.44,1.26,.99] if s==1 else [1.29,1.17,.89])[j])*(1-ease if name=='Open_Palm' else .21 if sit else 1)
                    key(digit+'_0'+str(j+1)+'_'+side,[0,0,-s*curl])
            blink=max(0,1-abs(t-2)/.098) if dur>=3 else 0
            key('Blink_'+side,[1,1-.969*blink,1],'scale')
    anim=dict(name=name,samplers=[],channels=[])
    time=push(times,'SCALAR')
    for (b,path),keys in tracks.items():
        if path=='rotation':
            for j in range(1,len(keys)):
                if np.dot(keys[j],keys[j-1])<0: keys[j]=[-x for x in keys[j]]
        anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=index[b],path=path)))
        anim['samplers'].append(dict(input=time,output=push(keys,'VEC4' if path=='rotation' else 'VEC3'),interpolation='LINEAR'))
    g['animations'].append(anim)
g['buffers']=[dict(byteLength=len(buf))]
g['asset']['generator']='OLU / Sarah binding in Blender'
js=json.dumps(g,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
f=struct.pack('<4s4I',b'glTF',2,len(js)+len(buf)+28,len(js),0x4e4f534a)+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf
Path('public/models/hero/sarah/sarah.glb').write_bytes(f)
print(len(index),'joints',len(f),'bytes')
