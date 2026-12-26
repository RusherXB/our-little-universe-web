"""Pass 6 barnyard. UV unwrap and clip export use the Pass 5 character authoring utilities."""
import sys
from pathlib import Path
from math import sin, cos, pi, tau
import bpy
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'blender/pass3/workers/wildlife'))
import animals as art
from animals import Skin, cream, milk, ink, rose, honey, sides, pulse

def poses(label,bone,path,t,v):
    # All action tracks share the same rest frame and contact constraints.
    if path=='rotation':
        if bone.startswith('Neck'):
            if label.startswith('Graze'):return (1.46+.05*sin(t*3),.12*sin(t),.04*cos(t))
            if label=='Sniff_Ground':return (.86+.09*sin(4*t),.24*sin(t),.06*cos(t))
            if label in ('LookAround','HeadTurn','LookAtPlayer','Idle_Alert'):return (-.12+.05*sin(2*t),.65*sin(t),.07*cos(t))
            if label=='Chew':return (.37+.08*sin(t*5),.09*cos(t),0)
            if label=='Nibble':return (.53+.09*sin(5*t),.08*cos(t),0)
            if label in ('Sleep_Curl','Rest_LieDown'):return (.54,.88+.04*cos(t),.11)
        if label in ('Rest_LieDown','Sleep_Curl','Idle_Sit') and bone.startswith('Paw'):
            return (1.28 if int(bone[-1])%2 else -1.24,0,0)
        if bone.startswith('Brush') and label in ('Sleep_Curl','Idle_Sit'):return (.12,1.38+.18*sin(t),.1)
        if bone.startswith('Ear') and label=='EarPerch':return (-.3+.25*sin(t),.1,.02)
        if bone.startswith('Arm') and label=='Wave' and bone=='ArmR':return (-1.97,.3,.45+.25*sin(3*t))
        if bone.startswith('Arm') and label=='Tend':return (-.81+.22*sin(2*t),.41*sin(t),.15)
        if bone.startswith('Spine') and label=='Tend':return (.36+.06*sin(t),.2*sin(t),0)
    if path=='translation':
        if label in ('Flee_Bound','Pounce_Play','Trot_Hop') and bone.startswith(('Spine','Paw')):
            return (v[0],v[1]+.21*max(0,sin(t))**2,v[2])
        if label in ('Sleep_Curl','Rest_LieDown','Idle_Sit'):
            if bone.startswith('Spine'):return (0,-(.105 if label!='Rest_LieDown' else .227)+.007*sin(t),0)
            if bone.startswith('Paw'):return (0,-(.25 if label!='Rest_LieDown' else .36),0)
    return v

def unwrap(v,tri):
    import numpy as np
    mesh=bpy.data.meshes.new('Paint islands')
    mesh.from_pydata(v.tolist(),[],tri.tolist())
    obj=bpy.data.objects.new('Paint islands',mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.1,island_margin=.003,scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    coords=mesh.uv_layers.active.data
    keys={}
    faces=[]
    for i,loop in enumerate(mesh.loops):
        u,w=coords[i].uv
        key=(loop.vertex_index,u,1-w)
        faces.append(keys.setdefault(key,len(keys)))
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return np.array([k[0] for k in keys]),np.array(faces).reshape(-1,3),[k[1:] for k in keys]

def finish(doc,buf):
    # Neutral brush strokes modulate the hand-picked vertex colours.
    # glTF packs cavity, roughness and metallic into the RGB channels.
    import numpy as np,struct,zlib
    n=512
    v,u=np.mgrid[:n,:n]*(tau/n)
    wave=np.sin(43*u+8*v+2*np.sin(7*v+u))+.6*np.cos(76*u-14*v+.9*np.cos(17*v))
    soft=np.sin(9*u+4*v+np.sin(6*u))
    paint=244+4*wave+3*soft
    dy,dx=np.gradient(wave)
    maps=[(paint,paint,paint-2),(128+7*dx,128+7*dy,254+0*dx),(243+5*soft,203+11*wave,0*wave)]
    def chunk(tag,b):
        return struct.pack('>I',len(b))+tag+b+struct.pack('>I',zlib.crc32(tag+b))
    doc['textures']=[]
    doc['images']=[]
    for i,m in enumerate(maps):
        rgb=np.stack(m,axis=2).clip(0,255).astype('uint8')
        pixels=b''.join(bytes([0])+line.tobytes() for line in rgb)
        png=bytes.fromhex('89504e470d0a1a0a')+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(pixels))+chunk(b'IEND',b'')
        while len(buf)%4:buf.append(0)
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(png)))
        doc['images'].append(dict(bufferView=len(doc['bufferViews'])-1,mimeType='image/png'))
        doc['textures'].append(dict(source=i))
        buf.extend(png)
    doc['buffers'][0]['byteLength']=len(buf)
    mat=doc['materials'][0]
    mat.update(normalTexture=dict(index=1,scale=.6),occlusionTexture=dict(index=2))
    mat['pbrMetallicRoughness'].update(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),roughnessFactor=1)

def extend(a):
    a.unwrap=unwrap
    a.finish=finish
    a.pose=poses
    if 'hare' in a.name:idle,move=['Idle_Twitch','EarPerch','Nibble'],['Hop']
    elif 'fox' in a.name:idle,move=['Idle_Sit','Sniff_Ground','Sleep_Curl','LookAtPlayer'],['Trot','Pounce_Play']
    elif 'deer' in a.name:idle,move=['Idle_Alert','Graze','HeadTurn'],['Walk','Prance_Trot','Flee_Bound']
    elif 'villager' in a.name:idle,move=['Tend','Wave'],['Walk']
    else:idle,move=['Idle_Breathe','Graze_LowerHead','Chew','Rest_LieDown','LookAround'],['Walk','Trot_Hop']
    a.takes=[(n,2.9+i*.27,0) for i,n in enumerate(idle)]+[(n,.87-.15*i,1) for i,n in enumerate(move)]

out=root/"public/models/pass6"
art.OUT=out

def cattle():
    a=Skin('cow',0)
    coat,patch,nose='f8e4bc','7c3d29','e2a28c'
    b=a.bone('Ribs',(0,.88,0),0,pos=lambda t,m:(0,.015*sin(t*2)*m,0))
    a.form(b,[patch,patch,coat,coat,patch,patch,coat,coat,coat],
        [(0,.91,-.93),(0,.91,-.84,.32,.31),(0,.9,-.65,.42,.41),(0,.88,-.33,.46,.47),
        (0,.87,.05,.48,.46),(0,.9,.27,.42,.43),(0,.93,.51,.39,.4),(0,.93,.65,.27,.31),(0,.96,.79)],20)
    h=a.bone('Neck',(0,.89,.47),b,rot=lambda t,m:(.06*sin(t*2),.15*sin(t),0))
    a.limb(h,coat,(0,.89,.44),(0,1.14,.78),.31,.25,14)
    a.form(h,[patch,patch,patch,coat,coat,nose,nose,nose],[(0,1.21,.5),(0,1.23,.63,.21,.24),
        (0,1.2,.79,.3,.29),(0,1.12,.94,.24,.25),(0,1.04,1,.219,.21),
        (0,.982,1.1,.252,.184),(0,.963,1.22,.203,.123),(0,.953,1.277)],18)
    a.eyes(h,.221,1.22,.962,.047,cream)
    for s in sides:
        a.egg(h,ink,.116*s,.99,1.238,.035,.03,.021)
        a.form(h,cream,[(s*.152,1.3,.748),(s*.204,1.433,.77,.068),(s*.29,1.485,.78,.045),(s*.346,1.586,.787)],10)
        e=a.bone('Ear',(s*.191,1.327,.74),h,rot=lambda t,m,s=s:(0,.17*s*sin(t),.148*cos(3*t+s)))
        a.limb(e,patch,(s*.184,1.352,.74),(s*.505,1.222,.69),.113,.055,10)
        for f in sides:
            x,z=s*.244,f*.527
            phase=(s+1)*pi/2+(f+1)*pi/4
            def step(t,m,p=phase):return (-.28*m*sin(t+p),0,0)
            leg=a.bone('Hoof',(x,.823,z),0,rot=step)
            a.form(leg,[patch,patch,coat,coat,coat,ink,ink],[(x,.996,z),(x,.798,z,.172),(x,.54,z,.133),
                (x,.363,z-.04*f,.088),(x,.133,z,.073),(x,.047,z+.028,.106),(x,0,z+.045)],12)
            a.egg(leg,ink,x,.065,z+.034,.108,.065,.127)
            a.floor(leg,step,lambda t,m,p=phase:.116*m*max(0,cos(t+p))**2)
    tail=a.bone('Tail',(0,1.123,-.793),b,rot=lambda t,m:(0,0,.46*sin(t)))
    a.limb(tail,coat,(0,1.145,-.79),(0,.495,-1.016),.046,.028)
    a.egg(tail,patch,0,.45,-1.03,.064,.11,.081)
    extend(a)
    a.takes=[('Graze',3,0),('LookAround',2.4,0),('Walk',1.12,1)]
    a.export(1.1)

def hen():
    a=Skin('chicken',0)
    plumage,rust,comb,beak='f2b65e','9c4b25','b53028','ed9423'
    b=a.bone('Breast',(0,.26,0),0,pos=lambda t,m:(0,.02*m*cos(2*t),0))
    a.form(b,plumage,[(0,.38,-.32),(0,.315,-.21,.115,.1),(0,.27,-.084,.176,.168),
        (0,.27,.078,.174,.16),(0,.3,.176,.11,.137),(0,.33,.242)],16)
    for j in range(3):
        a.limb(b,rust,(0,.3,-.166),((j-1)*.09,.43+j*.031,-.365),.067,.014)
    h=a.bone('Crop',(0,.264,.105),b,rot=lambda t,m:(.12*m*sin(t*2),.18*sin(t),.089*cos(t)))
    a.limb(h,cream,(0,.267,.096),(0,.461,.164),.131,.091,14)
    a.egg(h,cream,0,.457,.179,.113,.113,.122,14,8)
    for i in range(3):a.egg(h,comb,0,.558,.106+.05*i,.033,.048+.01*i,.047)
    a.limb(h,beak,(0,.437,.26),(0,.426,.366),.055,.002,10)
    a.egg(h,comb,0,.38,.269,.038,.054,.029)
    a.eyes(h,.079,.477,.258,.024)
    for s in sides:
        wing=a.bone('Wing',(s*.124,.326,.06),b,rot=lambda t,m,s=s:(.12*sin(t),s*.12,s*.11*sin(4*t)))
        a.egg(wing,rust,s*.15,.278,-.043,.062,.095,.153,12,6,taper=.35)
        def step(t,m,s=s):return (s*.48*m*sin(t),0,0)
        l=a.bone('Foot',(s*.072,.23,0),0,rot=step)
        a.limb(l,beak,(s*.072,.21,0),(s*.072,.023,0),.021,.014)
        for i in (-1,0,1):a.limb(l,beak,(s*.072,.024,0),(s*.072+.042*i,.009,.081),.014,.009)
        a.floor(l,step,lambda t,m,s=s:.048*m*max(0,s*cos(t))**2)
    extend(a)
    a.pose=lambda name,bone,path,t,v:(1.62*max(0,sin(2*t))**2,.07*sin(t),0) if name=='Peck' and bone.startswith('Crop') and path=='rotation' else v
    a.takes=[('Peck',1.64,0),('Walk',.61,1)]
    a.export(.61)
cattle()
hen()
for species in ['cow','chicken']:
    bpy.ops.import_scene.gltf(filepath=str(out/(species+'.glb')))
    mesh=bpy.data.objects[species]
    assert mesh.find_armature() and not mesh.data.validate()
    print('Validated',species,len(mesh.data.polygons))
