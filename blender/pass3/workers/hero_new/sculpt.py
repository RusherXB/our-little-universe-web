"""Zael, a metre-scale skinned, dyeable GLB built in glTF Y-up space.
Run with Python 3 + NumPy from any directory. No template meshes or actions.
The same script also works with Blender --background --python sculpt.py.
"""
from pathlib import Path
import numpy as np
from math import sin, cos, tau, pi, sqrt, exp, radians
from collections import defaultdict
import struct, json

ROOT = Path(__file__).resolve().parents[4]
OUT = ROOT/'public/models/pass3/hero_new/hero_zael_chibi.glb'
OUT.parent.mkdir(parents=True, exist_ok=True)
V = lambda *a: np.array(a, dtype=float)
unit = lambda a: a / np.linalg.norm(a)
blobs = bytearray()
G = dict(asset=dict(version='2.0',generator='Zael / starling sundries'),scene=0,
         scenes=[dict(nodes=[0])],nodes=[],skins=[],meshes=[],materials=[],
         animations=[],bufferViews=[],accessors=[])
def buf(data, kind, dtype='<f4'):
    a=np.asarray(data,dtype=dtype)
    assert np.isfinite(a).all()
    view=dict(buffer=0,byteOffset=len(blobs),byteLength=a.nbytes)
    G['bufferViews'].append(view)
    blobs.extend(a.tobytes())
    blobs.extend(b'\0'*(-len(blobs)%4))
    row=dict(bufferView=len(G['bufferViews'])-1,componentType={'<f4':5126,'<u2':5123,'u1':5121}[dtype],type=kind,count=len(a))
    if kind in ('VEC3','SCALAR'):
        row.update(min=a.reshape(len(a),-1).min(axis=0).tolist(),max=a.reshape(len(a),-1).max(axis=0).tolist())
    G['accessors'].append(row)
    return len(G['accessors'])-1
def rgb(code):
    c=np.array(list(bytes.fromhex(code)))/255
    return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)

# Separate dye channels match the look editor, vertex RGB holds stitching and AO.
materials={}
def mat(name,rough,metal=0,color='ffffff',emission=None):
    materials[name]=len(materials)
    spec=dict(baseColorFactor=[*rgb(color),1],roughnessFactor=rough,metallicFactor=metal)
    obj=dict(name=name,pbrMetallicRoughness=spec)
    if emission:obj.update(emissiveFactor=emission)
    G['materials'].append(obj)
mat('Skin',.7,color='e2a579')
mat('Hair',.49,color='553037')
mat('Coat',.88,color='278a89')
mat('Scarf',.86,color='eda245')
mat('Cloth',.9)
mat('Ink',.45)
mat('Leather',.64)
mat('Gold',.32,.42)
mat('Spark',.25,.13,emission=[.065,.53,.52])
mat('Glass',.35,.08,emission=[.86,.43,.12])
gold='ffbf58'; trim='ffdc83'; cream='fff0cf'; ink='291b30'; navy='24324a'
boot='713739'; tan='ac5d39'; brass='bc6335'; teal='164454'
parts=defaultdict(lambda: defaultdict(lambda:[[],[],[],[],[],[]]))
joints={}; coords={}
def joint(name,p,*xyz):
    i=joints[name]=len(joints)
    pos=coords[name]=V(*xyz)
    G['nodes'].append(dict(name=name,translation=(pos-coords.get(p,0)).tolist()))
    if p:G['nodes'][joints[p]].setdefault('children',[]).append(i)

def mix(a,b,t):return {a:1-t,b:t}
def weight(b):
    if isinstance(b,str):b={b:1}
    ids,w=zip(*[(joints[k],v) for k,v in b.items()])
    w=np.array(w)
    assert len(w)<=4 and w.sum()>0 and w.min()>=0
    return list(ids)+[0]*(4-len(w)),list(w/w.sum())+[0]*(4-len(w))

def loft(b,m,c,rings,n=8):
    """Closed loft through elliptical sections. Recompute winding by signed volume."""
    if isinstance(m,tuple):m,c=m
    pos,nor,col,ids,ws,idx=parts[part][m]
    start=len(pos)
    for i,(o,u,v,tint,bone) in enumerate(rings):
        for j in range(n):
            a=tau*j/n
            p=o+u*cos(a)+v*sin(a)
            # Crown volume follows a spherical cap rather than a transverse seam.
            if m=='Hair' and b!='Hair_Tuft':
                x,y,z=p
                radial=min(1,(x*x+z*z)/.0784)
                p[1]+=max(0,min(1,(y-1.553)/.167))*(.038-.089*radial)
            pos.append(p)
            nor.append(V(0,0,0))
            col.append(np.minimum(1,rgb(c)*tint)*(.74+.26*min(1,p[1]/.30)))
            ji,we=weight(bone or b)
            ids.append(ji);ws.append(we)
    fs=[]
    for i in range(len(rings)-1):
        for j in range(n):
            a=start+i*n+j; b2=start+i*n+(j+1)%n
            fs.extend([(a,b2,a+n),(b2,b2+n,a+n)])
    end=len(pos)-n
    for j in range(1,n-1):
        fs.extend([(start,start+j+1,start+j),(end,end+j,end+j+1)])
    tri=np.asarray(fs); p=np.array(pos[start:])[tri-start]
    norms=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
    assert np.linalg.norm(norms,axis=1).min()>1e-11
    if np.sum(p[:,0]*norms)<0:
        tri=tri[:,::-1]; norms=-norms
    for face,normal in zip(tri,norms):
        for a in face:nor[a]+=normal
        idx.extend(face)
    for a in range(start,len(pos)):nor[a]=unit(nor[a])

def lathe(b,m,c,rows,n=8):
    r=[]
    for x,y,z,w,d,*extra in rows:
        tint=extra[0] if extra else 1
        bone=extra[1] if len(extra)>1 else None
        r.append((V(x,y,z),V(w,0,0),V(0,0,d),tint,bone))
    loft(b,m,c,r,n)

def bead(b,m,c,p,r,n=7,h=4):
    x,y,z=p; w,d,l=r
    rows=[]
    for a in np.linspace(-1.39,1.39,h):
        rows.append((x,y+sin(a)*d,z,w*cos(a),l*cos(a),.9+.10*sin(a)))
    lathe(b,m,c,rows,n)

def sweep(b,m,c,path,r,n=6,axis=None,flat=1,tints=None,bones=None):
    path=np.array(path)
    rings=[]
    if np.isscalar(r):r=[r]*len(path)
    for i,o in enumerate(path):
        d=unit(path[min(len(path)-1,i+1)]-path[max(0,i-1)])
        if i==0:
            guide=V(*axis) if axis else np.eye(3)[np.argmin(abs(d))]
        v=unit(np.cross(d,guide)); guide=np.cross(v,d)
        rings.append((o,guide*r[i],v*r[i]*flat,tints[i] if tints is not None else .82+.18*i/(len(path)-1),bones[i] if bones else None))
    loft(b,m,c,rings,n)
def rod(b,m,c,a,d,r,n=6):
    sweep(b,m,c,[a,d],r,n)

part='Body'
joint('Root',None,0,0,0)
joint('Hips','Root',0,.68,0)
joint('Spine','Hips',0,.824,0)
joint('Chest','Spine',0,.98,0)
joint('Neck','Chest',0,1.18,0)
joint('Head','Neck',0,1.255,.012)
joint('Hair_F','Head',0,1.716,.188)
joint('Hair_Tuft','Head',0,1.739,-.01)
joint('Scarf_1','Chest',.105,1.173,-.079)
joint('Scarf_2','Scarf_1',.27,1.012,-.25)
joint('BackpackSocket','Chest',0,1,-.142)
sides=[(-1,'_R'),(1,'_L')]
for s,l in sides:
    joint('Blink'+l,'Head',s*.101,1.451,.223)
    joint('Lash'+l,'Head',s*.101,1.451,.223)
    joint('Hair'+l,'Head',s*.197,1.622,.084)
    joint('Clavicle'+l,'Chest',0,1.112,0)
    joint('UpperArm'+l,'Clavicle'+l,s*.184,1.112,0)
    joint('LowerArm'+l,'UpperArm'+l,s*.294,.928,.014)
    joint('Hand'+l,'LowerArm'+l,s*.368,.816,.14)
    joint('Thigh'+l,'Hips',s*.107,.68,0)
    joint('Calf'+l,'Thigh'+l,s*.115,.405,.018)
    joint('Foot'+l,'Calf'+l,s*.119,.118,0)
    joint('Toe'+l,'Foot'+l,s*.119,.06,.121)


# A gently squared cranium with a separate heart-shaped jaw line.
head='Head'
lathe(head,'Skin','ffffff',[
 (0,1.225,.052,.041,.054,.71),(0,1.247,.046,.112,.118,.88),
 (0,1.303,.026,.191,.166,1),(0,1.375,.016,.235,.202,1),
 (0,1.455,.006,.246,.215,1),(0,1.54,0,.247,.218,1),
 (0,1.635,-.012,.224,.194,.92),(0,1.70,-.015,.16,.136,.84),
 (0,1.735,-.015,.072,.055,.71)],20)
bead(head,'Skin','fff2e9',(0,1.36,.216),(.012,.014,.011),6,4)
sweep(head,'Ink','773438',[(-.048,1.334,.197),(-.024,1.325,.198),(0,1.322,.199),(.024,1.325,.198),(.047,1.335,.198)],[.0018,.004,.004,.004,.0018],5)
for s,l in sides:
    bead(head,'Skin','ffefe4',(s*.231,1.393,.004),(.032,.057,.037))
    bead(head,'Skin','f5b5a6',(s*.241,1.394,.03),(.018,.034,.011),6,3)
    blink='Blink'+l
    def eye(x,y,z):
        return V(s*x,y,.227-.47*(x-.101)-2*(x-.101)**2+z)
    def iris(x,y,z,w,h,c,k=10,tint=1):
        r=[]
        for depth,wid in [(-.005,.90),(0,1),(.003,.6)]:
            r.append((eye(x,y,z+depth),V(s*w*wid,0,-.47*w*wid),V(0,h*wid,0),tint,None))
        loft(blink,'Ink',c,r,k)
    iris(.10,1.443,-.02,.063,.061,'fff7e9',14)
    iris(.092,1.446,-.016,.047,.059,'132438',14)
    iris(.092,1.441,-.012,.039,.049,'0c878a',12)
    iris(.092,1.424,-.008,.035,.029,'38e9c8')
    iris(.092,1.451,-.004,.026,.041,'0b2439')
    iris(.092-s*.016,1.473,.002,.013,.014,'ffffff',8)
    iris(.092+s*.015,1.421,.002,.006,.006,'dffffd',6)
    sweep('Lash'+l,'Ink',ink,[eye(x,y,-.011) for x,y in [(.039,1.474),(.056,1.496),(.098,1.507),(.143,1.499),(.161,1.474),(.177,1.488)]],[.003,.007,.009,.011,.008,.001],5)
    sweep(head,'Ink','47202e',[(s*.048,1.531,.217),(s*.091,1.548,.204),(s*.139,1.542,.185),(s*.156,1.537,.17)],[.002,.007,.006,.001],5)
    for i in range(2):
        x=.134+.016*i
        rod(head,'Skin','ffaea2',(s*x,1.356,.213-.77*(x-.105)),(s*(x+.009),1.371,.207-.77*(x-.105)),.004,5)

# Back locks wrap into a scalloped nape, with two independent layers over the crown.
def lock(b,path,r,axis,n=7):
    sweep(b,'Hair','ffffff',path,r,n,axis,.55,np.interp(np.linspace(0,1,len(r)),[0,.38,.74,1],[.69,1.42,1.06,.74]))
for i in range(11):
    a=(i-5)*.337
    path=[(sin(a+t)*d+dx,y,-cos(a+t)*d) for t,d,dx,y in [
        (0,.036,.026,1.737),(0,.164,.014,1.706),(.03,.24,0,1.595),
        (.06,.258,0,1.464),(.14,.246,0,1.357+.026*cos(i*4)),(.252,.264,0,1.29+.041*cos(i*4))]]
    lock(head,path,[.039,.093,.089,.076,.053,.004],(cos(a),0,sin(a)),6)
for i in range(7):
    a=(i-3)*.5
    lock(head,[(sin(a+t)*d+dx,y,-cos(a+t)*d) for t,d,dx,y in [
        (0,.041,.025,1.754),(.04,.166,0,1.718),(.16,.257,0,1.623+.016*sin(i)),
        (.33,.301,0,1.507+.052*cos(i*3.4))]],[.025,.082,.073,.003],(cos(a),0,sin(a)),6)
for s,l in sides:
    for j in range(2):
        lock('Hair'+l,[(s*x,y,z-.08*j) for x,y,z in [(.106,1.728,.079),(.205,1.635,.132),(.222,1.545,.132),(.226,1.436,.121),(.207+.048*j,1.353-.03*j,.150)]],[.028,.075,.066,.043,.003],(.48*s,0,-1))
for i in range(4):
    s=(-1)**i
    lock(head,[(.018,1.754,0),(.152*s,1.731,.041-.033*i),(.259*s,1.615,.074-.049*i),(.302*s,1.487+.021*i,.112-.067*i)],[.025,.071,.057,.003],(.27*s,0,-1),6)
# Asymmetric side part; sweep the fringe free of the eyes.
for i,(x,z,y,side) in enumerate([(-.241,.096,1.48,-1),(-.189,.174,1.551,-1),(-.123,.222,1.594,-1),(-.041,.242,1.557,-1),(.032,.25,1.571,-1),(.159,.197,1.555,1),(.237,.12,1.474,1)]):
    lock('Hair_F',[(.034,1.749,-.033),(.056+x*.4,1.718+.014*cos(i*3),.127),(.038+x*.61-.019*side,1.677+.009*cos(i*3),.108+.538*z),(.81*x+.027,1.649+.012*cos(i*3),.059+.82*z),(x,y,z)],[.038,.094,.087,.059,.003],(1,0,0))
lock('Hair_Tuft',[(.01,1.739,0),(.033,1.798,0),(.072,1.8275,0),(.107,1.8235,.004),(.164,1.786,.019)],[.015,.024,.02188,.013,.001],(0,0,1),8)

# Outerwear, underlayers, collar, brass and leather.
lathe('Chest','Skin','ffffff',[(0,1.119,0,.094,.077,.68),(0,1.271,0,.081,.073,.71)])
lathe('Spine','Cloth',cream,[(0,.696,0,.193,.14,.72,'Hips'),(0,.849,0,.166,.124),(0,.991,0,.175,.137,1,'Chest'),(0,1.112,0,.195,.119,1,'Chest'),(0,1.168,0,.094,.092,1,'Chest')],12)
bead('Hips','Cloth','314363',(0,.695,0),(.214,.126,.163),10)
part='Gear_upper'
lathe('Spine','Coat','ffffff',[(0,.689,0,.239,.184,.86,'Hips'),(0,.757,0,.223,.172,.95,'Hips'),(0,.855,0,.18,.141),(0,1,0,.196,.156,1,'Chest'),(0,1.108,0,.215,.134,1,'Chest'),(0,1.155,0,.123,.107,1,'Chest')],12)
lathe('Hips','Cloth',cream,[(0,.671,0,.241,.185),(0,.694,0,.242,.186)],12)
for s,l in sides:
    sweep('Chest','Cloth',cream,[(s*.115,1.144,.074),(s*.071,1.059,.14),(s*.019,.954,.156)],[.052,.034,.013],5,(1,0,0),.34)
    rod('Chest','Gold',gold,(s*.043,1.1,.156),(s*.016,.882,.144),.006,5)
    for y in [.991,.928]:
        bead('Chest','Gold',gold,(s*.048,y,.156-(.991-y)*.2),(.013,.013,.009),5,3)
part='Gear_lower'
lathe('Spine','Leather',boot,[(0,.788,0,.226,.177),(0,.861,0,.195,.16)],12)
bead('Spine','Gold',gold,(0,.834,.161),(.052,.044,.023),8)
bead('Spine','Leather',boot,(0,.834,.176),(.032,.026,.016),6,3)
bead('Hips','Leather',tan,(.154,.752,.146),(.084,.089,.046),7)
bead('Hips','Leather',boot,(.154,.791,.156),(.087,.052,.051),7,3)
bead('Hips','Gold',gold,(.154,.765,.204),(.016,.018,.01),6,3)
part='Gear_backpack'
bead('Chest','Leather',boot,(0,.963,-.163),(.178,.162,.09),9,5)
bead('Chest','Leather',tan,(0,1.02,-.19),(.184,.098,.09),9)
rod('Chest','Gold',gold,(0,1.015,-.274),(0,.956,-.266),.023)
part='Body'
lathe('Chest','Scarf','ffffff',[(0,1.099,0,.156,.135,.71),(0,1.144,0,.186,.166),(0,1.201,0,.147,.138),(0,1.21,0,.089,.085)],12)
bead('Chest','Scarf','ffffff',(.109,1.159,.122),(.061,.051,.048))
sweep('Scarf_1','Scarf','ffffff',[(.087,1.185,-.08),(.216,1.107,-.165),(.27,1.012,-.25),(.333,.936,-.305),(.426,.894,-.355)],[.058,.087,.079,.065,.017],6,(1,-1,0),.16,bones=['Chest','Scarf_1',mix('Scarf_1','Scarf_2',.5),'Scarf_2','Scarf_2'])
# Slot charm sits on the collar, avoiding the scalp and bangs on every take.
part='Gear_helm'
bead('Chest','Gold',gold,(.11,1.157,.163),(.037,.036,.015))
bead('Chest','Spark','56ffee',(.11,1.157,.174),(.022,.024,.01),6,3)


# Legs with blended knee rings, gaiters and stitched turned cuffs.
for s,l in sides:
    arm='UpperArm'+l;fore='LowerArm'+l;hand='Hand'+l
    thigh='Thigh'+l;shin='Calf'+l;foot='Foot'+l
    x=s*.119
    part='Body'
    lathe(shin,'Cloth',navy,[(x,.09,0,.076,.08),(x,.316,0,.082,.078),(x,.408,.018,.083,.086,1,mix(shin,thigh,.52)),(x,.49,.01,.091,.092,1,thigh),(x,.673,0,.093,.12,.84,thigh)])
    lathe(foot,'Leather',boot,[(x,0,.05,.093,.156),(x,.066,.05,.099,.16),(x,.134,0,.088,.09)],9)
    part='Gear_lower'
    lathe(thigh,'Cloth','314363',[(x,.463,.015,.096,.104,.8),(x,.525,.012,.113,.12),(x,.632,0,.11,.136),(s*.091,.712,0,.093,.094,.77,'Hips')])
    lathe(thigh,'Cloth',teal,[(x,.449,.015,.103,.108),(x,.487,.015,.11,.12)])
    part='Gear_shoes'
    lathe(foot,'Leather',tan,[(x,.047,.05,.112,.173),(x,.089,.045,.113,.175),(x,.131,.024,.11,.14),(x,.166,0,.095,.101),(x,.26,0,.093,.091,.92,shin)],10)
    lathe(foot,'Leather','462b35',[(x,.001,.052,.109,.168),(x,.044,.052,.116,.182),(x,.06,.05,.114,.18)],10)
    lathe(shin,'Leather',boot,[(x,.213,0,.105,.106),(x,.274,0,.113,.109)])
    lathe(shin,'Cloth',cream,[(x,.272,0,.114,.106),(x,.302,0,.107,.1)])
    for i in [-1,1]:
        rod(foot,'Cloth',cream,(x+.044*i,.12,.169),(x-.045*i,.165,.099),.008,5)
    bead(shin,'Gold',gold,(x+s*.106,.247,.023),(.013,.022,.022),5,3)
    part='Body'
    sweep(arm,'Skin','ffffff',[(s*.16,1.112,0),(s*.277,.968,.012),(s*.294,.928,.014),(s*.318,.883,.064),(s*.368,.816,.151)],[.074,.067,.062,.064,.044],8,bones=[arm,arm,mix(arm,fore,.48),fore,mix(fore,hand,.27)])
    sweep(arm,'Cloth',cream,[(s*.143,1.137,0),(s*.219,1.08,0),(s*.257,1.026,.006),(s*.275,.978,.011)],[.058,.112,.107,.078],8)
    rod(arm,'Cloth',cream,(s*.25,1.003,.008),(s*.283,.953,.012),.093,8)
    part='Gear_upper'
    sweep(arm,'Coat','ffffff',[(s*.13,1.14,0),(s*.187,1.095,0),(s*.219,1.064,0)],[.086,.12,.121],8)
    rod(arm,'Gold',gold,(s*.211,1.071,0),(s*.221,1.058,0),.124,8)
    part='Gear_gloves'
    rod(fore,'Leather',boot,(s*.322,.883,.063),(s*.348,.84,.114),.073,8)
    rod(fore,'Gold',gold,(s*.337,.857,.091),(s*.344,.849,.102),.078,8)
    part='Body'
    # Common palm frame. Left rotates 90 degrees to carry a transverse bail.
    def palm(x,y,z):
        if s<0:return V(-x,.814+y,.196+z)
        return V(x,.814-z,.196+y)
    center=palm(.35,0,0)
    legacy='WeaponSocket_R' if s<0 else 'OffhandSocket_L'
    joint(legacy,hand,*center)
    joint('StaffSocket' if s<0 else 'LanternSocket',legacy,*center)
    sweep(hand,'Skin','ffffff',[palm(.373,0,-.068),palm(.389,0,-.032),palm(.391,0,.001),palm(.385,0,.024)],[.054,.064,.062,.054],9,(0,1,0) if s<0 else (0,0,1),.42,bones=[mix(fore,hand,.28),mix(fore,hand,.84),hand,hand])
    # Thenar pad spans the palm, wrist and opposed thumb root.
    bead(hand,'Skin','ffffff',palm(.376,.038,-.028),(.025,.026,.029),8,5)
    bead(hand,'Skin','ffffff',(s*.368,.82,.14),(.044,.045,.044),8,4)
    digits=['index','middle','ring','pinky','thumb']
    for i,digit in enumerate(digits):
        y=(1.5-i)*.029
        dx=[.001,.003,.0,-.004,.0][i]
        if i<4:
            path=[palm(.388,y,.01),palm(.376,y,.032+dx),palm(.345,y,.041+dx),palm(.32,y,.027),palm(.312,y,.002)]
        else:
            path=[palm(.378,.037,-.028),palm(.356,.052,-.042),palm(.32,.047,-.034),palm(.30,.036,-.019),palm(.296,.026,-.002)]
        names=[digit+'_%02d'%j+l for j in range(1,4)]
        for j,p in enumerate((path[0],path[2],path[3])):
            joint(names[j],names[j-1] if j else hand,*p)
        a,b,d=names
        path.append(path[-1]+unit(path[-1]-path[-2])*.007)
        size=[.0136,.0139,.0135,.012,.016][i]
        sweep(hand,'Skin','ffffff',path,[size*u for u in (1,1,.99,.93,.79,.38)],6,(0,1,0) if s<0 else (0,0,1),bones=[mix(hand,a,.67),a,mix(a,b,.5),mix(b,d,.5),d,d])

part='Gear_secondary'
joint('Lantern','LanternSocket',.35,.593,.196)
b='LanternSocket'
sweep(b,'Gold',brass,[(.35,y,z) for y,z in [(.674,.124),(.787,.124),(.814,.138),(.814,.254),(.787,.268),(.674,.268)]],.012,7)
rod(b,'Leather',tan,(.35,.814,.14),(.35,.814,.252),.024,8)
lathe('Lantern','Glass','fff9ac',[(.35,.52,.196,.059,.059),(.35,.601,.196,.078,.078),(.35,.662,.196,.064,.064)])
for i in range(4):
    a=tau*i/4+pi/4
    rod('Lantern','Gold',brass,(.35+.075*sin(a),.496,.196+.075*cos(a)),(.35+.075*sin(a),.672,.196+.075*cos(a)),.009,5)
lathe('Lantern','Gold',gold,[(.35,.481,.196,.052,.052),(.35,.505,.196,.096,.096),(.35,.526,.196,.088,.088)])
lathe('Lantern','Gold',gold,[(.35,.647,.196,.098,.098),(.35,.662,.196,.096,.096),(.35,.696,.196,.05,.05)])
part='Gear_weapon'
joint('Crystal','StaffSocket',-.35,1.423,.196)
b='StaffSocket'
lathe(b,'Leather',tan,[(-.35,.162,.196,.019,.019),(-.35,.73,.196,.023,.023),(-.35,.91,.196,.023,.023),(-.35,1.257,.196,.035,.035)])
rod(b,'Leather',boot,(-.35,.735,.196),(-.35,.893,.196),.025,8)
for y,r in [(.15,.03),(.71,.031),(.896,.031),(1.196,.041),(1.242,.055)]:
    rod(b,'Gold',gold,(-.35,y,.196),(-.35,y+.026,.196),r,8)
for s in [-1,1]:
    sweep(b,'Gold',gold,[(-.35+s*x,y,.196) for x,y in [(0,1.25),(.073,1.311),(.099,1.396),(.082,1.469),(.051,1.507)]],[.035,.029,.019,.014,.003],6)
lathe('Crystal','Spark','46ffe7',[(-.35,1.295,.196,.006,.006),(-.35,1.394,.196,.055,.049),(-.35,1.534,.196,.003,.003)],6)
part='Axe'
rod(b,'Leather',tan,(-.35,.694,.196),(-.35,1.252,.196),.024)
lathe(b,'Cloth','8aaabd',[(-.35,1.076,.271,.014,.101),(-.35,1.159,.243,.049,.124),(-.35,1.244,.257,.021,.128)])
rod(b,'Gold',gold,(-.35,1.21,.196),(-.35,1.252,.196),.04,7)

# Assemble indexed meshes and one common skin.
inverse=np.tile(np.eye(4),(len(joints),1,1))
inverse[:,3,:3]=-np.array(list(coords.values()))
G['skins'].append(dict(joints=list(joints.values()),skeleton=0,inverseBindMatrices=buf(inverse,'MAT4')))
total=0
for part,groups in parts.items():
    G['scenes'][0]['nodes'].append(len(G['nodes']))
    G['nodes'].append(dict(name=part,skin=0,mesh=len(G['meshes'])))
    prim=[]
    G['meshes'].append(dict(name=part,primitives=prim))
    for m,(pos,nor,col,ids,ws,idx) in groups.items():
        a=dict(POSITION=buf(pos,'VEC3'),NORMAL=buf(nor,'VEC3'),COLOR_0=buf(col,'VEC3'),
               JOINTS_0=buf(ids,'VEC4','u1'),WEIGHTS_0=buf(ws,'VEC4'))
        prim.append(dict(attributes=a,indices=buf(idx,'SCALAR','<u2'),material=materials[m]))
        total+=len(idx)//3
print(len(joints),'joints',total,'triangles')



# Wind-up elevation, release, elbow, blade angle, flare, offhand reach, lunge.
gestures={
    'Chop_Tree':(-73,17,-23,108,11,-8,.85),
    'Cast_MendingPulse':(-15,-39,-38,-2,5,-43,.19),
    'Cast_StaticSurge':(-41,-3,-19,73,19,17,.52),
    'Cast_StormAegis':(-33,-48,-14,9,22,-38,.52),
    'Cast_TempestPillar':(-74,0,-35,23,0,-12,.94),
    'Cast_Ultimate':(-57,-72,-24,0,19,-50,.24),
    'Cast_VoltArc':(-17,12,-12,85,1,15,.45),
}
# Keys in local XYZ degrees. Unkeyed bones inherit their parent with no offsets.
def quat(angles):
    x,y,z=[radians(a)*.5 for a in angles]
    sx,sy,sz=sin(x),sin(y),sin(z)
    cx,cy,cz=cos(x),cos(y),cos(z)
    return V(sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz)
def matrix(q):
    x,y,z,w=q
    return np.array([[1-2*y*y-2*z*z,2*x*y-2*w*z,2*x*z+2*w*y],
                     [2*x*y+2*w*z,1-2*x*x-2*z*z,2*y*z-2*w*x],
                     [2*x*z-2*w*y,2*y*z+2*w*x,1-2*x*x-2*y*y]])
def bell(u,peak,width):return exp(-((u-peak)/width)**2)
def pose(name,u,dur):
    # Blend one-shot releases back into a held pose to allow late crossfades.
    a=tau*u; cycle=sin(a); sw=cos(a); breath=sin(a+.42)
    gait={'Walk':1,'Run':1.54,'Sprint':1.87}.get(name,0)
    reach=sin(pi*u)**2
    seated=name in ('Sit','Boat')
    attack=name.startswith('Cast_') or name=='Chop_Tree'
    swim=name.startswith('Swim')
    idle=name=='Idle_Calm'
    combat=name=='Idle_CombatReady'
    air=name in ['Jump_Air','Fall','Glide']
    fall=name=='Fall'
    dash=name=='Dodge_Dash'
    kick=reach if dash else 0
    land=bell(u,.29,.20)*reach*1.9 if name=='Land_Soft' else 0
    leap=bell(u,.3,.20)*reach if name=='Jump_Start' else 0
    hit=bell(u,.27,.16)*reach*1.4 if name=='Hit_React' else 0
    bend=land+.81*leap+hit*.24+.60*kick+.27*combat
    if name=='Interact':bend+=reach*.74
    victory=reach if name=='Victory_LevelUp' else 0
    # Wind-up, casting sweep and decelerating recoil.
    pull=bell(u,.29,.15)*reach*1.57 if attack else 0
    strike=bell(u,.62,.19)*reach*1.16 if attack else 0
    pwr={'Cast_MendingPulse':.54,'Cast_StaticSurge':.96,'Cast_StormAegis':.66,
         'Cast_TempestPillar':1.22,'Cast_Ultimate':1.29,'Cast_VoltArc':1,'Chop_Tree':1.11}.get(name,0)
    up,down,curl,angle,outward,counter,lunge=gestures.get(name,(0,0,0,0,0,0,0))
    bend+=.31*pull+lunge*strike
    twist=pwr*(23*pull-25*strike)
    lean=(6.1*gait**2+1.6*breath+18*bend+7*strike-6*pull-14*hit+
          (12 if name=='Glide' else 0)+(24 if swim else 0)+11*kick+10*(name=='Interact')*reach)
    rotations={}
    scales={}
    offsets={}
    def rot(b,x=0,y=0,z=0):rotations[b]=quat((x,y,z))
    rot('Hips',0,-4*gait*cycle+.17*twist,.6*cycle)
    rot('Spine',.54*lean,3*gait*cycle+.28*twist,.65*sw+6*hit)
    rot('Chest',.46*lean,6*gait*cycle+.55*twist+2*breath,1.3*cycle-5*pull)
    rot('Neck',-.22*lean)
    rot('Head',-2-.34*lean+1.8*sw+6*hit-5*victory,(-7*sw if idle else -4*gait*cycle)-.6*twist,1.7*breath+2*idle)
    rot('Hair_F',2*breath+1.9*gait*cos(2*a),0,cycle)
    rot('Hair_Tuft',6*sw+3*gait*sin(2*a),0,7*cycle)
    rot('Scarf_1',9*cycle+12*gait+14*kick,7*sw,4*breath)
    rot('Scarf_2',8*breath+12*gait+4*sin(2*a),8*cycle,6*sw)
    heel=0
    for s,l in sides:
        rot('Hair'+l,2*cycle+2*gait*sw,0,s*(2*breath-1))
        lid=1
        if idle or seated:
            lid=1-.966*max(0,1-abs(u*dur-2)*10)
        elif name in ('Hit_React','Land_Soft'):lid=1-.966*bell(u,.29,.095)*reach
        scales['Blink'+l]=V(1,lid,1)
        closure=(1-lid)/.966
        offsets['Blink'+l]=coords['Blink'+l]-coords['Head']-V(0,0,.047*closure**9)
        scales['Lash'+l]=V(1,lid+.24*closure,1)
        offsets['Lash'+l]=coords['Lash'+l]-coords['Head']-V(0,.021*closure,-.002*closure)
        phase=s*cycle
        knee=5+gait*(10+28*max(0,s*sw))+34*bend
        thigh=-.50*knee-24*gait*phase
        if attack:
            thigh-=s*(13*pull-14*strike)
            knee+=7*(pull+strike)
        if seated:thigh=-87+s*3+2*cycle;knee=84+s*4
        if air:thigh=-28-17*s+4*sw+19*fall;knee=37+13*s
        if swim:thigh=23+18*phase;knee=21-13*phase
        if dash:thigh+=s*32*kick
        rot('Thigh'+l,thigh,0,s*(1+3*combat+3*bend))
        rot('Calf'+l,knee)
        ankle=-(thigh+knee)*.95-7*gait*phase
        if air or swim:ankle+=24
        rot('Foot'+l,ankle)
        rot('Toe'+l,-5*gait*phase)
        # Carry the staff ahead of the face throughout the stride.
        upper=gait*13*phase-.8*breath-2-11*combat-17*kick*s
        lower=-4-4*sw-6*gait-8*combat-5*bend
        flare=s*(3+2*sw+8*bend+7*hit)
        wrist=-upper-lower-lean
        if s<0:
            upper+=up*pull+down*strike-62*victory
            lower+=-12*pull+curl*strike-17*victory
            wrist+=28*pull+angle*strike+44*victory
            flare-=11*pull+outward*strike+16*victory
        else:
            upper+=13*pull+counter*strike-45*victory
            wrist+=-13*pull-counter*strike+45*victory
            if name=='Interact':upper-=42*reach;wrist+=42*reach
        if swim:upper-=18+16*phase;flare+=s*17
        if name=='Glide':flare=s*47;upper=-21
        if seated:upper=-19+cycle;lower=-9;wrist=(64 if s<0 else 27);flare=4*s
        rot('Clavicle'+l,0,0,s*(.7*breath))
        rot('UpperArm'+l,upper,0,flare)
        rot('LowerArm'+l,lower)
        rot('Hand'+l,np.clip(wrist,-79,84),0,-flare if name!='Glide' else -.75*flare)
        if s>0:rot('Lantern',2*cycle+3*gait*phase,0,2*sw)
        else:rot('Crystal',0,13*cycle)
        if name in ['Open_Palm','Closed_Fist']:
            for i,d in enumerate(digits):
                if name=='Open_Palm':
                    angles=[-37,-54,-47] if i<4 else [-14,-10,-10]
                    spread=9*(1.5-i) if i<4 else 0
                else:
                    angles=[20,31,22] if i<4 else [-10,-15,-3]
                    spread=0
                for j,val in enumerate(angles):
                    ang=-s*val*reach
                    rx,ry,rz=(-spread*reach if j==0 else 0, ang if s<0 else 0, ang if s>0 else 0)
                    if i==4 and j==0 and name=='Open_Palm':
                        if s<0:rz=43*reach
                        else:ry=52*reach
                    rot(d+'_%02d'% (j+1)+l,rx,ry,rz)
        # Ground the lowest point of both boot soles in the take.
        r=matrix(rotations['Hips'])
        q=coords['Hips'].copy()
        prev='Hips'
        for key in ['Thigh','Calf','Foot']:
            j=key+l
            q+=r@(coords[j]-coords[prev])
            r=r@matrix(rotations[j])
            prev=j
        bottom=q[1]+r[1]@V(0,-.118,.05)-np.hypot(.112*r[1,0],.18*r[1,2])
        heel=max(heel,-bottom) if s==1 else -bottom
    if air or swim:heel=.006*breath
    if seated:heel=-.248+.004*cycle
    move=V(.009*cycle,.68+heel+.001+.009*gait*max(0,-cos(2*a))**2,0)
    return {**{(b,'rotation'):v for b,v in rotations.items()},
            **{(b,'translation'):v for b,v in offsets.items()},**{(b,'scale'):v for b,v in scales.items()},('Hips','translation'):move}

takes={'Idle_Calm':4,'Idle_CombatReady':2.4,'Walk':1,'Run':.74,'Sprint':.58,
       'Jump_Start':.27,'Jump_Air':1.4,'Fall':1.3,'Land_Soft':.35,'Glide':2,
       'Swim_Idle':2.5,'Swim_Move':1.15,'Chop_Tree':.86,'Interact':.73,
       'Dodge_Dash':.29,'Hit_React':.42,'Victory_LevelUp':1.44,
       'Cast_MendingPulse':.76,'Cast_StaticSurge':.69,'Cast_StormAegis':.73,
       'Cast_TempestPillar':.86,'Cast_Ultimate':1.1,'Cast_VoltArc':.54,
       'Sit':4,'Boat':4,'Open_Palm':1,'Closed_Fist':1}
for name,sec in takes.items():
    count=80 if sec==4 else 24
    times=np.linspace(0,sec,count+1)
    keys=buf(times,'SCALAR')
    frames=[pose(name,u,sec) for u in np.linspace(0,1,count,endpoint=False)]
    frames.append(frames[0])
    channels=[];samplers=[]
    for b,path in frames[0]:
        data=np.stack([fr[b,path] for fr in frames])
        if path=='rotation':
            assert (np.sum(data[:-1]*data[1:],axis=1)>0).all()
            assert np.allclose(np.linalg.norm(data,axis=1),1)
        if np.allclose(data,data[0]) and np.allclose(data[0],([0,0,0,1] if path=='rotation' else [1,1,1])):continue
        channels.append(dict(sampler=len(samplers),target=dict(node=joints[b],path=path)))
        samplers.append(dict(input=keys,output=buf(data,'VEC4' if path=='rotation' else 'VEC3'),interpolation='LINEAR'))
    G['animations'].append(dict(name=name,channels=channels,samplers=samplers))

G['buffers']=[dict(byteLength=len(blobs))]
doc=json.dumps(G,separators=(',',':')).encode()
doc+=b' '*(-len(doc)%4)
with OUT.open('wb') as f:
    f.write(struct.pack('<4sIII4s',b'glTF',2,28+len(doc)+len(blobs),len(doc),b'JSON'))
    f.write(doc)
    f.write(struct.pack('<I4s',len(blobs),b'BIN\0'))
    f.write(blobs)
allpts=np.vstack([p[0] for grp in parts.values() for p in grp.values()])
print('bounds',allpts.min(axis=0),allpts.max(axis=0))
record=dict(filename=OUT.name,worker='hero_new',biome='All',category='hero',tris=total,
            dimensions=np.ptp(allpts,axis=0).tolist(),pivot='sole',animation='armature',clips=list(takes),
            vfx='staff',light='hero_lantern',materials=list(materials),joints=len(joints))
(ROOT/'blender/pass3/manifests/hero_new.json').write_text(json.dumps([record],indent=2)+'\n')







