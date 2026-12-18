"""Storm Mender, a skinned paper-doll wardrobe built in metres.
Run with Blender 5.2 from an empty scene. Local +X is the wearer's left.
"""
from pathlib import Path
from math import pi, sin, cos, tau
import sys
import bpy
import numpy as np
from mathutils import Vector as V

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
for old in list(bpy.data.objects):
    bpy.data.objects.remove(old,do_unlink=True)
scene = bpy.context.scene
scene.render.fps = 30
bpy.context.preferences.filepaths.save_version = 0
rig = bpy.data.objects.new("StormMender", bpy.data.armatures.new("Wayfarer"))
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='EDIT')


def joint(name, parent, a, b):
    bone = rig.data.edit_bones.new(name)
    bone.head, bone.tail = a, b
    if parent:
        bone.parent = rig.data.edit_bones[parent]


joint('Root', None, (0,0,0), (0,0,.18))
joint('Hips', 'Root', (0,0,.73), (0,0,.84))
joint('Spine', 'Hips', (0,0,.84), (0,0,1.06))
joint('Chest', 'Spine', (0,0,1.06), (0,0,1.26))
joint('Neck', 'Chest', (0,0,1.26), (0,0,1.34))
joint('Head', 'Neck', (0,0,1.34), (0,0,1.68))
joint('BackpackSocket', 'Chest', (0,.126,1.18), (0,.24,1.18))
joint('Lantern', 'BackpackSocket', (-.194,.222,1.04), (-.194,.222,.92))
joint('Hair_F', 'Head', (0,-.12,1.73), (0,-.192,1.6))
joint('Scarf_1', 'Chest', (.12,.09,1.25), (.28,.27,1.16))
joint('Scarf_2', 'Scarf_1', (.28,.27,1.16), (.48,.42,1.04))
for s,d in ((-1,'_R'), (1,'_L')):
    joint('Clavicle'+d,'Chest',(0,0,1.19),(s*.196,0,1.19))
    joint('UpperArm'+d,'Clavicle'+d,(s*.196,0,1.19),(s*.267,0,.954))
    joint('LowerArm'+d,'UpperArm'+d,(s*.267,0,.954),(s*.314,-.093,.769))
    joint('Hand'+d,'LowerArm'+d,(s*.314,-.093,.769),(s*.32,-.13,.66))
    socket = 'WeaponSocket_R' if s<0 else 'OffhandSocket_L'
    joint(socket,'Hand'+d,(s*.32,-.125,.725),(s*.32,-.125,.825))
    joint('Hair'+d,'Head',(s*.16,0,1.68),(s*.21,0,1.45))
    joint('Blink'+d,'Head',(s*.08,-.18,1.515),(s*.08,-.18,1.57))
    joint('Thigh'+d,'Hips',(s*.103,0,.75),(s*.115,-.018,.425))
    joint('Calf'+d,'Thigh'+d,(s*.115,-.018,.425),(s*.118,0,.108))
    joint('Foot'+d,'Calf'+d,(s*.118,0,.108),(s*.118,-.114,.05))
    joint('Toe'+d,'Foot'+d,(s*.118,-.114,.05),(s*.118,-.181,.042))
joint('Crystal','WeaponSocket_R',(-.32,-.19,1.43),(-.32,-.19,1.55))
bpy.ops.object.mode_set(mode='OBJECT')

# Patches in the packed dye atlas. Recolourable fabrics and skin use white
# patches with pigment in the PBR baseColor factor for run-time dyeing.
inks = dict(Skin='ffffff', Hair='ffffff', Coat='ffffff', Scarf='ffffff',
            Gold='efad47', Spark='71ecfa', brass='bf7131', ink='281929',
            cord='583639', linen='ffebbf', chocolate='824938', leather='a95b38',
            boot='653339', trouser='29394c', navy='152744', bronze='a56136',
            honey='fbd36c', jade='329892', ivory='fff7e6', ear='c36c53',
            iris='ffffff', ember='ed8854', lace='f2d59e', ocean='235465')
dyes = dict(Skin='d2916c', Hair='542d2c', Coat='26898e', Scarf='ed9c40')
atlas = bpy.data.images.new('Mender dyes',width=512,height=768)
pixels=np.ones((768,512,4),dtype=np.float32)
v,u=np.mgrid[:128,:128]/127
for index,(color,hexcode) in enumerate(inks.items()):
    base=np.array(list(bytes.fromhex(hexcode)))/255
    brush=.79+.21*np.sin(v*2.05)+.016*np.cos(33*u+v*4)+.014*np.sin(81*v+u*33)
    if color=='Skin': brush=.89+.11*np.sin(v*2.65)
    if color=='Hair': brush+=.054*np.sin(61*u+v*4)+.055*np.sin(103*u+v*8)
    rgb=base*brush[:,:,None]
    if color=='iris':
        x,y=(u-.5)*2,(v-.5)*2
        r=np.hypot(x*1.1,y)
        rgb=np.where((r<.96)[:,:,None],np.array([.12,.46,.47])*(1-y*.9)[:,:,None],[.092,.075,.11])
        rgb[(np.hypot(x,y-.12)<.55)]=(.065,.085,.13)
        rgb[np.hypot(x+.27,y-.4)<.205]=1.
        rgb[np.hypot(x-.24,y+.54)<.115]=(.92,1.,.95)
    a,b=divmod(index,4)
    pixels[a*128:a*128+128,b*128:b*128+128,:3]=np.clip(rgb,0.,1.)
atlas.pixels.foreach_set(pixels.ravel())
atlas.pack()
materials={}
for name in ['Cloth',*dyes,'Gold','Spark','Glass']:
    m=materials[name]=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    img=m.node_tree.nodes.new('ShaderNodeTexImage')
    img.image=atlas
    img.location=(-650,200)
    output=img.outputs[0]
    if name in dyes:
        tint=m.node_tree.nodes.new('ShaderNodeMixRGB')
        tint.location=(-410,220)
        tint.blend_type='MULTIPLY'
        tint.inputs[0].default_value=1
        tint.inputs[2].default_value=[(a/255)**2.2 for a in bytes.fromhex(dyes[name])]+[1]
        m.node_tree.links.new(output,tint.inputs[1])
        output=tint.outputs[0]
    m.node_tree.links.new(output,bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=dict(Glass=.23,Gold=.32,Spark=.17,Hair=.63).get(name,.81)
    if name=='Gold': bs.inputs['Metallic'].default_value=.43
    if name=='Spark':
        bs.inputs['Emission Color'].default_value=(.09,.79,.92,1)
        bs.inputs['Emission Strength'].default_value=.54

parts={}
def part(name):
    global points, faces, groups, info
    points,faces,groups,info=parts[name]=([],[],[],[])


def skin(loop,b,c,n,closed=False):
    start=len(points)
    for row in loop:
        for point in row:
            points.append(point)
            groups.append(b(point) if callable(b) else {b:1})
    length=len(loop)-1
    a,d=divmod(list(inks).index(c),4)
    def uv(i,j):
        return ((d+.04+.92*i/n)/4,(a+.04+.92*j/length)/6)
    def poly(ix,coords):
        faces.append(tuple(start+i for i in ix))
        material='Glass' if c in ('iris','ivory') else c if c in materials else 'Cloth'
        info.append((material,coords))
    for j in range(length):
        for i in range(n):
            ix=i+j*n
            k=ix+1 if i<n-1 else j*n
            poly((ix,k,k+n,ix+n),(uv(i,j),uv(i+1,j),uv(i+1,j+1),uv(i,j+1)))
    if not closed:
        for j in [0,length]:
            indices=list(range(n))
            if j==0: indices.reverse()
            poly([j*n+i for i in indices],[uv(n*(.5+.49*cos(i*tau/n)),length*(.5+.49*sin(i*tau/n))) for i in indices])


def lathe(b,c,profile,n=16):
    # Rows from bottom to top, with elliptical cross section.
    skin([[(x+rx*cos(i*tau/n),y+ry*sin(i*tau/n),z) for i in range(n)]
          for z,x,y,rx,ry in profile],b,c,n)


def oval(b,c,pos,scale,n=12,r=8):
    x,y,z=pos
    a,f,h=scale
    lathe(b,c,[(z+h*sin(t),x,y,a*cos(t),f*cos(t)) for t in np.linspace(-1.555,1.555,r+1)],n)


def tube(b,c,path,radius,n=8,flat=1,closed=False):
    path=list(map(V,path))
    rings=[]
    last=None
    for j,p in enumerate(path):
        t=(path[min(j+1,len(path)-1)]-path[max(0,j-1)]).normalized()
        if closed and j in (0,len(path)-1): t=(path[1]-path[-2]).normalized()
        if last is None:
            last=V((0,1,0)) if abs(t.y)<.89 else V((0,0,1))
        w=t.cross(last).normalized()
        last=w.cross(t).normalized()
        size=radius if isinstance(radius,(float,int)) else radius[j]
        rings.append([p+size*(last*flat*cos(tau*i/n)+w*sin(tau*i/n)) for i in range(n)])
    skin(rings,b,c,n,closed)


def hoop(b,c,x,y,z,rx,ry,w,tilt=0):
    tube(b,c,[(x+rx*cos(a),y+ry*sin(a),z+tilt*cos(a)) for a in np.linspace(0,tau,29)],w,6,1,True)


def blend(lo,hi,z,h):
    def weights(p):
        a=min(1,max(0,(p[2]-z)/h+.5))
        return {lo:1-a,hi:a}
    return weights


part('Body')
head='Head'
lathe(head,'Skin',[(z,0,y,w,d) for z,y,w,d in [
    (1.335,-.07,.038,.042),(1.346,-.046,.082,.086),(1.377,-.023,.136,.137),
    (1.416,-.015,.178,.159),(1.46,-.008,.195,.177),(1.515,0,.205,.19),
    (1.56,.003,.205,.192),(1.635,.01,.199,.179),(1.71,.015,.138,.14),
    (1.75,.018,.082,.081),(1.759,.018,.03,.03)]],32)
oval(head,'Skin',(0,-.184,1.462),(.019,.02,.015))
tube(head,'cord',[(x,-.175+x*x*2.6,1.410+x*x*4.8) for x in np.linspace(-.039,.039,11)],
     [.001,.002,.003,.003,.0035,.0035,.0035,.003,.003,.002,.001],7)
for s,d in ((-1,'_R'),(1,'_L')):
    oval(head,'Skin',(s*.199,-.008,1.47),(.044,.03,.053))
    oval(head,'ear',(s*.214,-.033,1.473),(.022,.009,.03))
    oval(head,'Gold',(s*.215,-.031,1.428),(.01,.009,.012))
    eye='Blink'+d
    x=s*.081
    oval(eye,'ivory',(x,-.167,1.515),(.043,.024,.044),24,14)
    rows=[]
    for j in range(13):
        t=-1+j/6
        row=[]
        for i in range(21):
            a=-1+i/10
            u=a*.028
            v=t*.038
            px=x*.945+u
            py=-.169-.025*(max(.004,1-((px-x)/.043)**2-(v/.044)**2)**.5)
            row.append((px,py,1.515+v))
        row.append((px,py+.013,1.515+v))
        row.append((row[0][0],row[0][1]+.013,1.515+v))
        rows.append(row)
    skin(rows,eye,'iris',23)
    tube(eye,'ink',[(s*(.081+.048*cos(a)),-.17+.019*cos(a)-.007*sin(a),1.514+.043*sin(a)) for a in np.linspace(-.29,2.68,11)],
         [.001,.005,.007,.007,.006,.006,.005,.005,.004,.003,.001])
    tube(head,'Hair',[(s*(.036+i*.01),-.192+i*i*.00046,1.575+.015*sin(i*.35)-.005*i/10) for i in range(11)],
         [.005,.008,.008,.008,.007,.007,.006,.006,.005,.003,.001])
    for j in range(3):
        u=.107+.014*j
        oval(head,'ear',(s*u,-.186+2.55*u*u,1.457+.006*sin(4*j)),(.003,.003,.003),6,4)

# Swept, overlapping locks. Inner cap stops above the brows.
oval(head,'Hair',(0,.048,1.594),(.225,.196,.203),24,14)
for j in range(19):
    a=j*tau/19
    if sin(a)<-.52: continue
    x,y=cos(a),sin(a)
    b=head if abs(x)<.76 else 'Hair'+('_L' if x>0 else '_R')
    tube(b,'Hair',[(.08*x,.08*y,1.735),(.163*x,.15*y+.024,1.696),
        (.207*x,.197*y+.028,1.62),(.208*x,.19*y+.034,1.553),
        (.224*x,.187*y+.056,1.462+.034*cos(3*j)),(.246*x,.186*y+.073,1.414+.038*cos(3*j))],
        [.033,.069,.067,.064,.034,.002],10)
for j in range(9):
    u=j/4-1
    x=.192*u
    length=1.605-.058*abs(u)**5+.022*sin(5*j)
    tube('Hair_F','Hair',[(x*.44+.042,-.04,1.74),(x*.71+.021,-.096,1.735),
        (x*.92,-.153+.072*u*u,1.7),(x,-.17+.07*u*u,1.65),
        (x-.012,-.184+.062*u*u,(length+1.65)*.5),(x-.045,-.192+.05*u*u,length)],
        [.035,.063,.066,.056,.034,.001],12,.8)
for i in range(3):
    x=.041+i*.028
    tube('Hair_F','Hair',[(x,0,1.723),(x-.02,-.03,1.789),
        (x-.037,-.045,1.817-i*.01),(x-.089,-.053,1.81-i*.022)],[.042,.034,.024,.001],10)

body=blend('Spine','Chest',1.06,.14)
oval('Neck','Skin',(0,0,1.29),(.086,.083,.12))
lathe(body,'linen',[(z,0,0,x,y) for z,x,y in [
    (.758,.152,.103),(.803,.175,.115),(.916,.146,.111),(1.09,.195,.127),
    (1.176,.213,.12),(1.238,.168,.095),(1.259,.079,.083)]],24)
oval('Hips','trouser',(0,.003,.772),(.174,.116,.12),18)
for s,d in ((-1,'_R'),(1,'_L')):
    thigh='Thigh'+d
    calf='Calf'+d
    leg=blend(calf,thigh,.425,.108)
    lathe(leg,'trouser',[(z,s*x,y,r,r) for z,x,y,r in [
        (.079,.118,0,.045),(.16,.118,0,.053),(.285,.118,-.006,.065),
        (.392,.116,-.015,.062),(.425,.115,-.018,.071),(.46,.114,-.017,.074),
        (.51,.112,-.014,.086),(.67,.104,0,.094),(.732,.098,0,.098),(.789,.092,0,.081)]])
    foot='Foot'+d
    oval(foot,'boot',(.118*s,-.045,.074),(.076,.14,.073))
    arm=blend('LowerArm'+d,'UpperArm'+d,.954,.12)
    lathe(arm,'linen',[(z,s*x,y,r,r) for z,x,y,r in [
        (.753,.314,-.091,.045),(.82,.303,-.067,.054),(.922,.274,-.015,.059),
        (.953,.267,0,.061),(.984,.26,0,.061),(1.128,.22,0,.082),
        (1.18,.185,0,.086),(1.232,.172,0,.059),(1.246,.158,0,.027)]])
    hand='Hand'+d
    oval(hand,'Skin',(s*.32,-.111,.731),(.043,.057,.061),14)
    for j in range(4):
        x=.314+.003*j
        y=-.153+.022*j
        z=.681+.009*abs(j-1)
        tube(hand,'Skin',[(s*x,y,.73),(s*(x+.033),y,.711),
            (s*(x+.031),y,z+.009),(s*(x+.011),y,z-.003),(s*(x+.004),y,z+.001)],
            [.012,.013,.012,.011,.006],8)
    tube(hand,'Skin',[(s*.303,-.114,.749),(s*.299,-.145,.737),(s*.298,-.163,.704),
        (s*.315,-.164,.698)], [.023,.021,.017,.009],10)


part('Gear_helm')
hoop(head,'brass',0,0,1.649,.243,.225,.017,-.018)
hoop(head,'Gold',0,0,1.65,.256,.235,.008,-.018)
for s in (-1,1):
    tube(head,'Gold',[(0,-.228,1.63),(.057*s,-.232,1.662),
        (.103*s,-.21,1.683),(.135*s,-.19,1.715)],[.008,.016,.013,.001],9,.5)
oval(head,'Gold',(0,-.235,1.645),(.033,.017,.049),10,4)
oval(head,'Spark',(0,-.249,1.646),(.021,.01,.032),10,4)

part('Gear_upper')
lathe(body,'Coat',[(z,0,0,x,y) for z,x,y in [
    (.713,.206,.144),(.727,.221,.159),(.748,.218,.158),(.882,.184,.138),(.921,.158,.129),
    (1.047,.183,.142),(1.145,.217,.147),(1.21,.229,.135),(1.245,.161,.118)]],28)
for z,w in [(.735,.006),(.749,.003)]:
    hoop(body,'Gold',0,0,z,.22,.158,w)
for s,d in ((-1,'_R'),(1,'_L')):
    sleeve='UpperArm'+d
    lathe(sleeve,'Coat',[(z,x*s,0,r,r) for z,x,r in [
        (1.036,.246,.073),(1.049,.246,.085),(1.144,.215,.093),(1.2,.198,.087),
        (1.237,.17,.068),(1.248,.159,.04)]])
    hoop(sleeve,'lace',s*.245,0,1.053,.083,.083,.008,s*.018)
    tube(body,'ocean',[(s*.113,-.084,1.23),(s*.108,-.136,1.174),
         (s*.074,-.147,1.108),(s*.008,-.148,.98)], [.021,.052,.04,.003],10,.37)
    tube(body,'honey',[(s*.139,-.13,1.196),(s*.124,-.145,1.15),
        (s*.086,-.157,1.097),(.009*s,-.15,.989)],.005)
for j in range(4):
    oval(body,'Gold',(0,-.144,1.096-.048*j),(.011,.009,.012))
for i in range(3):
    hoop('Chest','Scarf',0,-.002,1.222+.031*i,.157-.012*i,.144-.012*i,.036,.024*(-1)**i)
oval('Chest','brass',(0,-.179,1.222),(.041,.017,.04))
oval('Chest','Spark',(0,-.196,1.222),(.022,.011,.023))
tube(blend('Scarf_2','Scarf_1',1.16,.08),'Scarf',
     [(.11,.08,1.26),(.187,.163,1.239),(.253,.235,1.184),(.32,.314,1.124),
      (.396,.382,1.103),(.475,.419,1.064),(.52,.44,1.017)],
     [.045,.044,.036,.047,.044,.04,.01],12,.31)

part('Gear_lower')
hoop('Spine','leather',0,0,.859,.185,.137,.031)
hoop('Spine','Gold',0,0,.88,.2,.151,.005)
oval('Spine','Gold',(0,-.171,.861),(.055,.012,.041),12,4)
oval('Spine','ocean',(0,-.183,.861),(.041,.009,.03),10,4)
oval('Spine','Gold',(0,-.19,.861),(.017,.008,.017))
oval('Hips','boot',(.147,-.123,.798),(.062,.039,.074))
oval('Hips','leather',(.147,-.144,.825),(.063,.031,.044))
oval('Hips','Gold',(.147,-.176,.811),(.009,.006,.01))
for s,d in ((-1,'_R'),(1,'_L')):
    hoop('Thigh'+d,'navy',s*.112,-.012,.513,.085,.085,.016)
    hoop('Thigh'+d,'lace',s*.112,-.012,.502,.088,.088,.004)

part('Gear_gloves')
for s,d in ((-1,'_R'),(1,'_L')):
    wrist='LowerArm'+d
    for i in range(5):
        z=.77+i*.017
        hoop(wrist,['Gold','chocolate','leather','chocolate','Gold'][i],
             s*(.314-i*.004),-.09+i*.008,z,.051+.002*i,.055+.002*i,.014,.006*s)
    for i in (-1,0,1):
        oval(wrist,'Gold',(s*(.31+i*.021),-.151+.005*abs(i),.805),(.008,.006,.008),8,5)

part('Gear_shoes')
for s,d in ((-1,'_R'),(1,'_L')):
    calf='Calf'+d
    foot=blend('Toe'+d,'Foot'+d,.05,.072)
    lathe(calf,'leather',[(z,s*.118,y,r,r) for z,y,r in [
        (.062,0,.068),(.141,0,.071),(.2,0,.072),(.289,-.008,.087),(.303,-.008,.072)]])
    hoop(calf,'chocolate',s*.118,-.008,.295,.085,.085,.019)
    hoop(calf,'Gold',s*.118,-.008,.276,.089,.089,.006)
    hoop(calf,'cord',s*.118,0,.173,.076,.076,.012)
    oval(calf,'Gold',(s*.118,-.082,.172),(.016,.009,.016))
    lathe('Foot'+d,'leather',[(z,s*.118,y,w,r) for z,y,w,r in [
        (.021,-.053,.083,.144),(.052,-.054,.088,.148),(.082,-.054,.088,.144),
        (.106,-.045,.084,.131),(.13,-.024,.078,.102),(.151,-.009,.058,.074)]])
    lathe('Foot'+d,'cord',[(z,s*.118,-.054,w,r) for z,w,r in [
        (.001,.083,.144),(.008,.089,.149),(.029,.089,.149),(.037,.086,.146)]])
    for i in range(3):
        tube('Foot'+d,'lace',[(u,-.099-.025*i,.149-.011*i-.012*(u/.046)**2)
             for u in np.linspace(-.046,.046,5)],.004)
    # Shift boot laces from their local section plane onto each instep.
    for i in range(len(points)-120,len(points)):
        x,y,z=points[i]
        points[i]=(x+s*.118,y,z)

part('Gear_backpack')
pack='BackpackSocket'
lathe(pack,'chocolate',[(z,0,.202,w,d) for z,w,d in [
    (.849,.109,.053),(.865,.141,.083),(.905,.161,.099),(1.09,.165,.112),
    (1.154,.148,.09),(1.182,.123,.067)]],20)
oval(pack,'leather',(0,.269,1.067),(.164,.059,.095),18,10)
oval(pack,'Gold',(0,.318,1.022),(.029,.01,.029))
oval(pack,'Spark',(0,.328,1.022),(.016,.008,.016))
tube(pack,'jade',[(-.181,.221,1.182),(-.174,.221,1.182),(.174,.221,1.182),(.181,.221,1.182)],
     [.048,.06,.06,.048],18)
for s in (-1,1):
    tube(pack,'leather',[(s*.118,-.114,.875),(s*.149,-.128,1.105),
        (s*.156,-.098,1.216),(s*.15,0,1.249),(s*.121,.124,1.222),
        (s*.104,.228,1.249),(s*.104,.278,1.212),(s*.104,.316,1.07),
        (s*.104,.314,.993),(s*.096,.285,.88)],.019,9,.62)
    oval(pack,'Gold',(s*.104,.315,1.012),(.015,.012,.015))
tube('Lantern','Gold',[(-.136,.212,1.06),(-.195,.21,1.05),(-.195,.21,.935)],.007)
oval('Lantern','Spark',(-.195,.21,.973),(.034,.034,.048))
for z in (1.012,.935):
    hoop('Lantern','Gold',-.195,.21,z,.028,.028,.008)

part('Gear_weapon')
w='WeaponSocket_R'
def stalk(z):
    return (-.32-.026*sin(3*(z-.725)), -.125-.095*(z-.725),z)


tube(w,'chocolate',[stalk(z) for z in np.linspace(.135,1.305,20)],.019,12)
for z in (.162,.601,.636,.806,1.132,1.196,1.227,1.259):
    x,y,h=stalk(z)
    hoop(w,'Gold',x,y,z,.021,.021,.007)
oval(w,'Gold',stalk(.133),(.029,.029,.046))
for j in range(3):
    a=j*tau/3+.56
    tube(w,'Gold' if j==0 else 'brass',
         [(-.345+r*cos(a+.93*i/6),-.186+r*sin(a+.93*i/6),z)
          for i,(r,z) in enumerate([(.014,1.24),(.021,1.315),(.083,1.361),(.109,1.421),
                                     (.106,1.496),(.078,1.536),(.051,1.566)])],
         [.014,.025,.022,.018,.015,.01,.001],10)
hoop(w,'Gold',-.345,-.186,1.429,.112,.112,.006,.037)
oval('Crystal','Spark',(-.345,-.186,1.443),(.055,.055,.112),9,4)
oval('Crystal','ivory',(-.345,-.186,1.58),(.014,.014,.023),8)

part('Gear_secondary')
o='OffhandSocket_L'
tube(o,'Gold',[(.32,-.125,.608),(.32,-.125,.766)],.013)
oval(o,'Spark',(.32,-.125,.559),(.064,.064,.072))
for z,r in [(.606,.052),(.626,.029),(.512,.05),(.489,.023)]:
    hoop(o,'Gold',.32,-.125,z,r,r,.009)
for j in range(6):
    a=tau*j/6
    tube(o,'brass',[(.32+r*cos(a),-.125+r*sin(a),z)
         for r,z in [(.029,.627),(.074,.566),(.054,.512),(.025,.49)]],.006)
oval(o,'honey',(.32,-.125,.462),(.013,.013,.026))

part('Axe')
tube(w,'leather',[(-.32,y,.725) for y in (.053,-.57)],.02,12)
oval(w,'brass',(-.32,-.484,.727),(.037,.072,.043))
tube(w,'ocean',[(-.32,-.494,z) for z in (.744,.711,.67,.641,.631)],
     [.049,.056,.076,.091,.094],12,.99)
tube(w,'Gold',[(-.32,-.494,z) for z in (.642,.619)],[.095,.099],12)

for name,(points,faces,groups,info) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent=rig
    used=sorted(set(key for key,uv in info))
    for key in used:
        mesh.materials.append(materials[key])
    uv_layer=mesh.uv_layers.new()
    for f,(key,uvs) in zip(mesh.polygons,info):
        f.material_index=used.index(key)
        f.use_smooth=len(f.vertices)==4
        for i,uv in zip(f.loop_indices,uvs):
            uv_layer.data[i].uv=uv
    for i,weights in enumerate(groups):
        for bone,weight in weights.items():
            if weight<.000001: continue
            assert bone in rig.data.bones
            group=obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
            group.add([i],weight,'REPLACE')
    obj.modifiers.new('Rig','ARMATURE').object=rig

from hero_clips import export
export(rig,here/'assets/hero_male.blend',here.parent/'public/models/hero_male.glb')
