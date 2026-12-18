"""Stormbound creatures. Run in a disposable Blender 5.2 scene."""
from pathlib import Path
from math import sin, cos, pi, tau
import bpy
import numpy as np
from mathutils import Vector as V

base = Path(__file__).resolve().parent
# The last row is reserved for the dye channel and luminous heartstones.
colors = dict(
    ink='1f1833', stone='557389', chalk='b5cecb', gold='efae49',
    shadow='284255', moss='7cb455', petals='f39582', linen='ffefba',
    bark='683947', iris='246377', brass='ba6336', ivory='fff8eb',
    bloom='ffb445', dew='dffcff', dye='c4ffed', glow='f9ffef')
materials = ['Parchment','Petals','Heartstone']
root, body, head = 'Root','Body','Head'
sides = [(-1,'R'),(1,'L')]


def paint(mesh):
    image=bpy.data.images.new('Glade',width=256,height=256)
    pixels=np.ones((256,256,4),dtype=np.float32)
    v,u=np.mgrid[:64,:64]/63
    for i,tint in enumerate(colors.values()):
        row,col=divmod(i,4)
        pigment=np.array(list(bytes.fromhex(tint)))/255
        brush=.79+.18*np.sin(2*v)+.024*np.cos(31*u+19*v)+.012*np.sin(76*v-46*u)
        pixels[row*64:row*64+64,col*64:col*64+64,:3]=pigment*brush[:,:,None]
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    for i,name in enumerate(materials):
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        bs=mat.node_tree.nodes.get('Principled BSDF')
        img=mat.node_tree.nodes.new('ShaderNodeTexImage')
        img.image=image
        img.location=(-460,190)
        mat.node_tree.links.new(img.outputs[0],bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value=(.65,.46,.21)[i]
        if i==2:
            bs.inputs['Emission Color'].default_value=(.32,.9,.64,1)
            bs.inputs['Emission Strength'].default_value=.9
        mesh.materials.append(mat)


def skin(b,c,rings,closed=False):
    n=len(rings[0])
    start=len(verts)
    for j,row in enumerate(rings):
        verts.extend(row)
        weights.extend([b]*n)
    row,col=divmod(list(colors).index(c),4)
    def uv(i,j):
        return ((col+.05+.9*i/n)/4,(row+.05+.90*j/(len(rings)-1))/4)
    def polygon(ix,coords):
        faces.append(tuple(start+k for k in ix))
        info.append((1 if c=='dye' else 2 if c=='glow' else 0,coords))
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i
            d=j*n+(i+1)%n
            polygon([a,d,d+n,a+n],[uv(i,j),uv(i+1,j),uv(i+1,j+1),uv(i,j+1)])
    if not closed:
        for j in [0,len(rings)-1]:
            loop=list(range(n))
            if j==0: loop.reverse()
            polygon([j*n+i for i in loop],[uv(.5*n,j) for i in loop])


def form(b,c,p,profile,n=12):
    x,y,z=p
    skin(b,c,[[(x+a*cos(t),y+r*sin(t),z+h) for t in angles(n)] for h,a,r in profile])


def oval(b,c,p,s,n=12,exp=1):
    def shape(t):
        return abs(t)**exp * (-1 if t<0 else 1)
    form(b,c,p,[(s[2]*shape(sin(a)),s[0]*cos(a)**exp,s[1]*cos(a)**exp)
                for a in np.linspace(-1.557,1.557,11)],n)


def tube(b,c,points,r,flat=1,loop=False,n=8):
    path=list(map(V,points))
    rings=[]
    prev=None
    for j,p in enumerate(path):
        t=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
        if loop and j in (0,len(path)-1): t=(path[1]-path[-2]).normalized()
        if prev is None: prev=V((0,1,0)) if abs(t.y)<.91 else V((0,0,1))
        w=t.cross(prev).normalized()
        prev=w.cross(t).normalized()
        size=r[j] if isinstance(r,list) else r
        rings.append([p+size*(w*sin(a)+flat*prev*cos(a)) for a in angles(n)])
    skin(b,c,rings,loop)


def angles(n):
    return [i*tau/n for i in range(n)]


def hoop(b,c,x,y,z,r,w,tilt=0,front=False):
    path=[(x+r*cos(a),y+(0 if front else r*sin(a)),z+(r*sin(a) if front else tilt*cos(a)))
          for a in np.linspace(0,tau,33)]
    tube(b,c,path,w,1,True,6)


def eyes(z,y,x,r,b=head,stern=False):
    for s,_ in sides:
        pt=s*x
        oval(b,'ink',(pt,y,z),(r,r*.59,r*1.31))
        oval(b,'glow' if stern else 'iris',(pt,y-.42*r,z-.14*r),(.71*r,.28*r,.94*r))
        if not stern:
            oval(b,'ink',(pt,y-.58*r,z+.12*r),(.51*r,.22*r,.84*r))
            oval(b,'ivory',(pt-.24*r,y-.78*r,z+.46*r),(.25*r,.11*r,.27*r),8)
            oval(b,'petals',(s*(x+r),y+.58*r,z-r*1.43),(.55*r,.28*r,.26*r),8)
        else:
            tube(b,'gold',[(pt-s*r,y-.6*r,z+.42*r),(pt,y-.61*r,z+r),
                           (pt+s*1.43*r,y-.22*r,z+r*2)],[.25*r,.35*r,.035*r])
    if not stern:
        tube(b,'ink',[(i*r,(-.406 if b==body else y-.24*r),z-1.34*r+r*i*i) for i in np.linspace(-.43,.43,7)],.082*r)


def gem(b,x,y,z,r):
    hoop(b,'brass',x,y,z,r,.18*r,front=True)
    hoop(b,'gold',x,y-.095*r,z,r*.87,.14*r,front=True)
    oval(b,'glow',(x,y-.12*r,z),(.82*r,.57*r,.82*r))


def sprite():
    form(body,'dye',(0,0,0),[(.012,.27,.22),(.055,.45,.36),(.17,.51,.41),(.34,.46,.4),
        (.52,.41,.35),(.65,.32,.29),(.735,.18,.17),(.76,.055,.048)],24)
    eyes(.47,-.348,.154,.082,body)
    gem(body,0,-.403,.189,.101)
    for s,d in sides:
        oval('Arm'+d,'dye',(s*.457,-.085,.262),(.133,.167,.138))
        oval(body,'dew',(s*.24,-.225,.639),(.054,.023,.032))
        tube(head,'moss' if s<0 else 'dye',[(0,0,.709),(s*.104,0,.837),
             (s*.223,0,.895),(s*.32,0,.9)],[.033,.089,.063,.003],.38)
    oval(head,'glow',(0,0,.973),(.076,.076,.094))
    hoop(head,'gold',0,0,.748,.114,.018)


def imp():
    oval(body,'bark',(0,0,.546),(.229,.187,.307),14)
    oval(body,'linen',(0,-.123,.52),(.157,.09,.222))
    for a in angles(9):
        tube(body,'dye',[(r*cos(a),r*sin(a),z) for r,z in [( .125,.788),(.21,.692),(.276,.553)]],
             [.048,.109,.004],.66)
    oval(head,'dye',(0,0,.986),(.355,.329,.32),20)
    oval(head,'linen',(0,-.214,.932),(.28,.148,.21),20)
    eyes(.956,-.339,.119,.064)
    for s,d in sides:
        arm='Arm'+d
        foot='Foot'+d
        tube(head,'dye',[(s*.224,-.03,1.04),(s*.392,-.06,1.12),(s*.507,0,1.231)],
             [.074,.085,.004],.48)
        tube(head,'bark',[(s*.139,0,1.218),(s*.208,0,1.335),(s*.198,0,1.475)],
             [.099,.053,.004])
        tube(arm,'bark',[(s*.144,0,.658),(s*.263,-.015,.528),(s*.31,-.092,.364)],
             [.074,.069,.051])
        oval(arm,'moss',(s*.312,-.078,.41),(.092,.094,.117))
        for j in range(3):
            tube(arm,'linen',[(s*.33,-.1+j*.044,.36),(s*.42,-.185+j*.047,.245)],[.036,.003])
        tube(foot,'bark',[(s*.104,0,.412),(s*.134,-.022,.237),(s*.16,.013,.076)],
             [.093,.074,.066])
        oval(foot,'shadow',(s*.152,-.04,.089),(.109,.169,.09))
    gem(head,0,-.272,1.193,.083)


def wisp():
    oval(body,'dye',(0,0,1.05),(.353,.319,.361),24)
    oval(body,'shadow',(0,-.205,1.065),(.309,.153,.24),20)
    eyes(1.087,-.324,.133,.062,body,True)
    gem(body,0,-.337,.92,.075)
    hoop(head,'gold',0,0,1.05,.399,.024,front=True)
    hoop(head,'glow',0,0,1.05,.487,.013,.198)
    for a in angles(8):
        x,z=.413*cos(a),1.05+.413*sin(a)
        oval(head,'gold',(x,0,z),(.037,.037,.037),8)
    for s,d in sides:
        arm='Arm'+d
        for i in range(3):
            tube(arm,'dye' if i!=1 else 'glow',[(s*.332,0,1.046),(s*(.51+i*.045),.06,1.22-i*.128),
                (s*(.666+i*.031),.14,1.431-i*.196)],[.025,.073,.006],.55)
    for s in range(-1,2):
        tube(body,'glow' if not s else 'dye',[(.095*s,0,.81),(.155*s,.04,.637),
            (.128*s,.207,.513),(.085*s,.251,.376+.09*abs(s))],[.041,.093,.061,.004])

def titan(king):
    oval(body,'stone',(0,0,.963),(.581,.389,.456),16,.65)
    oval(body,'shadow',(0,0,.681),(.445,.328,.256),16,.73)
    hoop(body,'gold' if king else 'bark',0,0,.741,.366,.048)
    gem(body,0,-.39,1.008,.19)
    oval(head,'chalk',(0,0,1.532),(.447,.382,.327),16,.54)
    oval(head,'shadow',(0,-.255,1.539),(.368,.176,.181),16,.58)
    eyes(1.538,-.431,.158,.081,head,True)
    oval(head,'dye',(0,0,1.829),(.448,.384,.132),16,.78)
    for s,d in sides:
        arm='Arm'+d
        foot='Foot'+d
        oval(foot,'shadow',(s*.286,0,.415),(.157,.187,.226))
        oval(foot,'stone',(s*.309,-.049,.191),(.249,.331,.192),14,.56)
        for j in range(3):
            oval(foot,'chalk',(s*.31+.107*(j-1),-.345,.14),(.065,.059,.094),8,.62)
        oval(arm,'shadow',(s*.67,.015,.983),(.193,.199,.291))
        oval(arm,'chalk',(s*.72,-.036,1.243),(.266,.312,.225),14,.65)
        oval(arm,'dye',(s*.72,-.036,1.395),(.281,.322,.148))
        oval(arm,'stone',(s*.84,-.087,.694),(.292,.337,.344),14,.57)
        hoop(arm,'gold' if king else 'dye',s*.84,-.087,.81,.316,.048)
        for j in range(3):
            oval(arm,'shadow',(s*.841+.144*(j-1),-.207,.399),(.08,.122,.125),8,.59)
        for i in range(3):
            x=s*(.583+.117*i)
            tube(arm,'gold' if king else 'moss',[(x,0,1.455),(x+s*.074,0,1.56),
                 (x+s*.155,0,1.744-i*.046)],[.063,.071,.005],.54)
        if king:
            gem(arm,s*.843,-.408,.658,.091)
            tube(body,'gold',[(s*.17,-.345,1.05),(s*.423,-.275,1.25),
                 (s*.51,-.093,1.42)],[.053,.077,.012],.73)
    if king:
        for h in [1.813,1.911]: hoop(head,'gold',0,0,h,.417,.045)
        for i,a in enumerate(angles(10)):
            a-=pi/2
            tube(head,'gold',[(cos(a)*r,sin(a)*r,z) for r,z in
                [(.403,1.87),(.449,2.025),(.496,2.321-.145*(i%2))]],
                [.133,.089,.007],1,n=12)
        gem(head,0,-.559,1.976,.106)
    else:
        for s in (-1,0,1):
            tube(head,'moss',[(0,0,1.872),(.142*s,.05,2.),(.276*s,.126,2.122-.093*abs(s))],
                 [.033,.088,.005],.38)


def animate(rig,typ):
    scene=bpy.context.scene
    scene.render.fps=24
    scene.frame_start=0
    anim=rig.animation_data_create()
    poses=rig.pose.bones
    heavy=typ in ('golem','guardian')
    for key,count in dict(Idle=48,Chase=21 if heavy else 14,Telegraph=22,Attack=12,Hurt=8,Defeat=19).items():
        anim.action=bpy.data.actions.new(key)
        anim.action.use_fake_user=True
        for i in range(count+1):
            u=i/count
            wave=sin(u*tau)
            breath=sin(u*pi)
            squash=.029*wave
            roll=.029*wave
            rise=.015*breath
            pitch=swivel=lift=step=0
            if typ=='wisp': rise=.078*wave
            if key=='Chase':
                step=wave
                pitch=.08
                rise=.028*abs(wave)
                if typ=='sprite':
                    rise=.271*breath**2
                    squash=-.14*cos(tau*u)
            if key=='Telegraph':
                pitch=-u*.225
                lift=u*2.52
                squash=-.14*u
                swivel=.21*u
            if key=='Attack':
                strike=min(1,u*3)
                pitch=-.21*(1-strike)+.51*breath
                lift=2.48*(1-strike)+.91*breath
                squash=.14*sin(tau*u)
                swivel=-.24*breath
            if key=='Hurt':
                pitch=-.333*breath
                lift=-.355*breath
                roll=.176*breath
                squash=-.144*breath
            if key=='Defeat':
                roll=u*.39
                rise=.204*breath
                squash=-.47*u*u
                pitch=.32*u
                lift=-.6*u
            def pose(name,rot,offset=(0,0,0),scale=(1,1,1)):
                p=poses[name]
                p.rotation_mode='XYZ'
                p.rotation_euler=rot
                p.scale=scale
                p.location=offset
                for field in ('location','scale','rotation_euler'):
                    p.keyframe_insert(field,frame=i)
            pose(root,(0,0,0),(0,rise,0),(1-squash*.5,1+squash,1-squash*.5))
            pose(body,(pitch,swivel,roll))
            pose(head,(-.4*pitch,.06*wave,.14*wave if typ=='wisp' else -.031*wave))
            for s,d in sides:
                pose('Arm'+d,(-lift+.79*s*step,.08*s*wave,s*(.09+.079*wave)))
                pose('Foot'+d,(0,0,0),(0,.143*max(0,s*step),.19*s*breath*wave))
    anim.action=bpy.data.actions['Idle']
    scene.frame_end=48
    scene.frame_set(0)


def build(typ):
    global verts,faces,weights,info
    verts,faces,weights,info=[],[],[],[]
    for collection in (bpy.data.objects,bpy.data.actions,bpy.data.materials):
        for obj in list(collection): collection.remove(obj,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
    scene=bpy.context.scene
    rig=bpy.data.objects.new('Spirit',bpy.data.armatures.new(typ))
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,parent,x,z):
        joint=rig.data.edit_bones.new(name)
        joint.head=(x,0,z)
        joint.tail=(x,0,z+.12)
        if parent: joint.parent=rig.data.edit_bones[parent]
    heavy=typ in ('golem','guardian')
    bone(root,None,0,0)
    bone(body,root,0,.746 if heavy else .42)
    bone(head,body,0,1.363 if heavy else .724)
    for s,d in sides:
        bone('Arm'+d,body,s*(.582 if heavy else .262),1.15 if heavy else dict(sprite=.31,imp=.642,wisp=1.02)[typ])
        bone('Foot'+d,root,s*(.311 if heavy else .121),.51 if heavy else .331)
    bpy.ops.object.mode_set(mode='OBJECT')
    if heavy: titan(typ=='guardian')
    else: dict(sprite=sprite,wisp=wisp,imp=imp)[typ]()
    mesh=bpy.data.meshes.new(typ)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    paint(mesh)
    uv=mesh.uv_layers.new()
    for f,(mat,coords) in zip(mesh.polygons,info):
        f.material_index=mat
        f.use_smooth=len(f.vertices)==4
        for i,p in zip(f.loop_indices,coords): uv.data[i].uv=p
    obj=bpy.data.objects.new(typ,mesh)
    scene.collection.objects.link(obj)
    obj.parent=rig
    for b in set(weights):
        vg=obj.vertex_groups.new(name=b)
        vg.add([i for i,k in enumerate(weights) if b==k],1.,'REPLACE')
    obj.modifiers.new('Spirit','ARMATURE').object=rig
    animate(rig,typ)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.wm.save_as_mainfile(filepath=str(base/'assets'/f'{typ}.blend'),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(base.parent/'public/models'/f'{typ}.glb'),export_format='GLB',
        export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,
        export_force_sampling=True,export_optimize_animation_size=True,export_rest_position_armature=True,export_yup=True)


if __name__=='__main__':
    for model in ('sprite','imp','wisp','golem','guardian'):
        build(model)
