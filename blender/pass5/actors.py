"""Build rigged actors, verify exports in Blender 5.2 background mode.
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/pass5/actors.py
"""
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
    n=256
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

def ewe(name):
    a=Skin(name,0)
    dark='67463b'
    wool='fce7be' if name=='sheep' else 'bd8057'
    back=a.bone('Spine',(0,.58,0),0,pos=lambda t,m:(0,.013*sin(2*t)*m,0),size=lambda t,m:(1,1+.022*cos(t),1))
    # Scalloped fleece: continuous wavy longitudinal sections and a tapered rump.
    a.form(back,wool,[(0,.64,-.56),(0,.62,-.51,.18,.21),(0,.58,-.39,.299,.31),(0,.59,-.19,.32,.33),
                      (0,.59,.06,.305,.325),(0,.59,.29,.285,.32),(0,.59,.42,.215,.24),(0,.6,.52)],24)
    for i,p in enumerate(a.v):p[0]*=1+.043*sin(i*2.1+p[2]*6);p[1]+=.014*cos(i*1.67)
    neck=a.bone('Neck',(0,.535,.31),back,rot=lambda t,m:(.06*sin(2*t)+1.33*(1-m)*pulse(t-4.4),.29*sin(t),.043*cos(t)))
    a.limb(neck,wool,(0,.51,.24),(0,.83,.56),.21,.16,12)
    a.form(neck,dark,[(0,.79,.39),(0,.81,.48,.155,.177),(0,.8,.59,.177,.16),(0,.74,.71,.132,.128),(0,.69,.81,.103,.076),(0,.68,.85)],14)
    a.egg(neck,ink,0,.721,.827,.062,.032,.024)
    a.egg(neck,wool,0,.928,.544,.186,.091,.158,14,7,taper=.14)
    a.eyes(neck,.124,.811,.696,.028,cream)
    for s in sides:
        ear=a.bone('Ear',(s*.11,.87,.49),neck,rot=lambda t,m,s=s:(.08*sin(t),s*.18,s*.32*pulse(t*3+s)))
        a.limb(ear,dark,(s*.11,.89,.53),(s*.351,.793,.48),.069,.041)
        a.limb(ear,rose,(s*.161,.883,.57),(s*.315,.814,.52),.031,.02)
        if name=='goat':
            a.form(neck,cream,[(s*.085,.86,.52),(s*.11,.984,.51,.052),(s*.15,1.12,.4,.036),(s*.16,1.15,.25)])
            a.limb(neck,cream,(0,.64,.745),(.02,.48,.71),.041,.009)
        for f in sides:
            off=(s+1)*pi/2+(f+1)*pi/4
            x,z=s*.154,f*.285
            def swing(t,m,off=off):return (-.34*m*sin(t+off),0,0)
            leg=a.bone('Paw',(x,.53,z),0,rot=swing)
            a.form(leg,[wool,wool,wool,dark,dark,ink,ink],[(x,.71,z),(x,.52,z,.119),(x,.34,z,.085),
                 (x,.245,z-.03*f,.058),(x,.104,z,.043),(x,.045,z+.02,.056),(x,.002,z+.05)],10)
            a.egg(leg,ink,x,.047,z+.039,.058,.047,.078)
            a.floor(leg,swing,lambda t,m,off=off:m*.10*max(0,cos(t+off))**2)
    tail=a.bone('Brush',(0,.7,-.43),back,rot=lambda t,m:(.18*cos(t),.38*sin(t*2),0))
    a.limb(tail,cream,(0,.71,-.4),(0,.55,-.65),.073,.057)
    extend(a);a.export(.86)

def villager():
    a=Skin('villager',0)
    skin,hair,coat,boot='efb68d','633830','59886a','6a3d32'
    torso=a.bone('Spine',(0,.86,0),0,rot=lambda t,m:(.04+.024*sin(t),.09*m*sin(t),.03*sin(t)))
    a.form(torso,[coat,coat,coat,coat,boot,coat,coat,cream,cream],[(0,.52,0),(0,.55,0,.258,.19),(0,.58,0,.265,.194),
        (0,.81,0,.177,.134),(0,.85,0,.171,.125),(0,1,0,.169,.128),(0,1.12,0,.202,.123),(0,1.17,0,.105,.08),(0,1.2,0)],20)
    a.limb(torso,skin,(0,1.05,0),(0,1.34,0),.079,.065,12)
    a.egg(torso,'f0d59f',0,.724,.142,.142,.189,.04,14,8,bend=-.039,taper=.28)
    a.egg(torso,'b4432b',0,1.126,.015,.172,.061,.134,16,6)
    head=a.bone('Neck',(0,1.19,0),torso,rot=lambda t,m:(.044*cos(t),.18*sin(t),.053*cos(t)))
    a.egg(head,skin,0,1.36,0,.171,.204,.169,22,13,taper=-.18)
    a.egg(head,hair,0,1.411,-.057,.19,.197,.177,20,10)
    a.eyes(head,.066,1.35,.146,.025)
    a.limb(head,'ae5542',(-.027,1.267,.138),(.027,1.267,.138),.005)
    a.egg(head,'dca455',0,1.555,0,.332,.04,.289,24,6)
    a.egg(head,'eec577',0,1.612,-.019,.192,.127,.181,20,8)
    a.egg(head,'923e2c',0,1.59,-.019,.202,.048,.183,20,6)
    for s in sides:
        a.egg(head,hair,s*.136,1.407,.094,.043,.14,.053,10,7,lean=-s*.036)
        a.egg(head,hair,s*.059,1.507,.124,.059,.101,.067,10,6,lean=s*.055)
        a.egg(head,'f38b77',s*.102,1.31,.12,.03,.013,.008)
        a.egg(head,honey,s*.155,1.245,.035,.016,.03,.017)
        arm=a.bone('Arm',(s*.174,1.092,0),torso,rot=lambda t,m,s=s:(.38*s*m*sin(t),0,s*.15))
        a.parts[arm]['name']='ArmR' if s==1 else 'ArmL'
        a.limb(arm,cream,(s*.171,1.14,0),(s*.191,.815,0),.094,.067,10)
        a.limb(arm,skin,(s*.19,.91,0),(s*.19,.61,.055),.055,.039,10)
        a.egg(arm,skin,s*.19,.62,.05,.048,.079,.044)
        x=s*.097
        def step(t,m,s=s):return (-s*.46*m*sin(t),0,0)
        leg=a.bone('Paw',(x,.752,0),0,rot=step)
        a.limb(leg,'513e46',(x,.89,0),(x,.13,0),.103,.063,10)
        a.limb(leg,boot,(x,.365,0),(x,.02,0),.081,.067,10)
        a.egg(leg,boot,x,.067,.038,.075,.067,.129,12,6)
        a.floor(leg,step,lambda t,m,s=s:.095*m*max(0,s*cos(t))**2)
    extend(a);a.export(1.04)

for name in ('meadow_fox','snow_fox_winter','woodland_deer','arctic_hare'):
    art.woodland(name,0,extend)
art.OUT=root/'public/models/pass5'
art.OUT.mkdir(exist_ok=True,parents=True)
ewe('sheep');ewe('goat');villager()
for file in art.OUT.glob('*.glb'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(file))
    mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
    assert not mesh.data.validate()
    assert mesh.find_armature() and len(bpy.data.actions)>=2
    print('Verified',file,len(mesh.data.polygons),len(bpy.data.actions))
