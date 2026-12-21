"""Regenerate the twelve Spirit Trail species: python blender/pass3/workers/wildlife/animals.py
All coordinates in metres, right handed, Y up and +Z facing. Each skin is one draw.
"""
from math import sin, cos, tau, exp
from pathlib import Path
import json, struct
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
OUT = ROOT/'public/models/pass3/wildlife'
OUT.mkdir(parents=True,exist_ok=True)
catalog = []
ink, cream, milk, honey, ochre, rose, teal = '352133','ffedc6','fffdf4','ffb231','b5542e','fa8a85','169f9a'
sides = (-1,1)


def tone(h):
    rgb = np.array(list(bytes.fromhex(h)))/255
    return np.where(rgb < .04045,rgb/12.92,((rgb+.055)/1.055)**2.4)


def unit(v):
    return v/np.linalg.norm(v)


def quat(x,y,z):
    a,b,c = np.cos(np.array((x,y,z))/2)
    i,j,k = np.sin(np.array((x,y,z))/2)
    return [i*b*c+a*j*k,a*j*c-i*b*k,a*b*k+i*j*c,a*b*c-i*j*k]


def pulse(x):
    return exp(7*(cos(x)-1))


class Skin:
    def __init__(self,name,biome):
        self.name,self.biome = name,biome
        self.v,self.t,self.col,self.joints,self.blend = [],[],[],[],[]
        self.parts,self.pivot,self.tracks = [],[],[]
        self.root = self.bone('Motion',(0,0,0))

    def bone(self,name,pivot,parent=None,*,rot=None,pos=None,size=None):
        i = len(self.parts)
        self.parts.append(dict(name=name+str(i)))
        self.pivot.append(np.array(pivot,dtype=float))
        if parent is not None:
            self.parts[parent].setdefault('children',[]).append(i)
        self.parts[i]['translation'] = (self.pivot[i] if parent is None else self.pivot[i]-self.pivot[parent]).tolist()
        for path,f in [('rotation',rot),('translation',pos),('scale',size)]:
            if f:
                self.tracks.append((i,path,f))
        return i

    def form(self,j,color,centers,n=8):
        """Closed tapered parallel sections along a curved centreline.
        End sections are poles. Interior sections carry two radii or explicit axes.
        """
        points = np.array([s[:3] for s in centers],float)
        origin = len(self.v)
        last = None
        for k,s in enumerate(centers):
            axis = unit(points[min(k+1,len(points)-1)]-points[max(k-1,0)])
            if last is None:
                last = np.eye(3)[np.argmin(abs(axis))]
            u = unit(last-axis*np.dot(last,axis))
            w = np.cross(axis,u)
            last = u
            pole = k==0 or k==len(points)-1
            base = len(self.v)
            for a in range(1 if pole else n):
                ang = tau*a/n
                v = points[k].copy()
                if not pole:
                    if len(s)==5 and isinstance(s[3],tuple):
                        v += np.array(s[3])*cos(ang)+np.array(s[4])*sin(ang)
                    else:
                        v += u*s[3]*cos(ang)+w*s[-1]*sin(ang)
                self.v.append(v)
                c = color if isinstance(color,str) else color[k]
                self.col.append(tone(c))
                b = j(v) if callable(j) else (j,j,0)
                self.joints.append([b[0],b[1],0,0])
                self.blend.append([1-b[2],b[2],0,0])
                if not pole:
                    l,r = base+a,base+(a+1)%n
                    if k==1:
                        self.t.append((origin,r,l))
                    else:
                        self.t.extend([(l-n,r-n,l),(r-n,r,l)])
                elif k:
                    self.t.extend([(base-n+a,base-n+(a+1)%n,base) for a in range(n)])

    def egg(self,j,c,x,y,z,rx,ry,rz,n=8,m=5,*,lean=0,bend=0,taper=0):
        sections = []
        for k in range(m+1):
            h,r = -cos(tau*.5*k/m), sin(tau*.5*k/m)
            r *= 1-taper*h
            sections.append((x+h*lean,y+h*ry,z+h*bend,(rx*r,0,0),(0,0,-rz*r)))
        self.form(j,c,sections,n)

    def limb(self,j,c,a,b,r,q=None,n=6):
        a,b = np.array(a),np.array(b)
        self.form(j,c,[a,(*(.82*a+.18*b),r),(*(.18*a+.82*b),q or r),b],n)

    def eyes(self,head,w,y,z,r,ring=None,cx=0):
        b = self.bone('Blink',(0,y,z),head,size=lambda t,m:(1,1-.94*exp(155*(cos(t-3.3)-1)),1))
        for s in sides:
            x=cx+s*w
            if ring:
                self.egg(b,ring,x,y,z,r*1.37,r*1.5,r*.94,9,4)
            self.egg(b,ink,x,y,z+.34*r,r,r*1.19,r,8,5)
            self.egg(b,milk,x-r*.19,y+r*.44,z+1.19*r,r*.34,r*.35,r*.31,5,3)

    def wing(self,j,color,s,profile,n=8):
        # Wing-shaped sections parallel to YZ, with a narrow vertical profile.
        self.form(j,color,[(s*x,y,z,(0,thickness,0),(0,0,width*s))
                              for x,y,z,thickness,width in profile],n)

    def floor(self,j,angle,lift):
        # Move each sole to actual ground contact, or the intended apex of its swing.
        # Only for direct children of Motion that rotate about their X axis.
        cloud = np.array(self.v)[np.array(self.joints)[:,0]==j] - self.pivot[j]
        def contact(t,m):
            rx = angle(t,m)[0]
            bottom = (cloud[:,1]*cos(rx)-cloud[:,2]*sin(rx)).min()
            return (0,lift(t,m)-bottom-self.pivot[j][1],0)
        self.tracks.append((j,'translation',contact))

    def export(self,speed,scale=1):
        vertices = np.array(self.v)*scale
        low,high = vertices.min(0),vertices.max(0)
        shift = (low+high)/2
        shift[1] = low[1]
        vertices -= shift
        self.parts[0]['translation'] = (-shift).tolist()
        for node in self.parts[1:]:
            node['translation'] = (np.array(node['translation'])*scale).tolist()
        normals = np.zeros_like(vertices)
        tri = np.array(self.t)
        a,b,c = vertices[tri].transpose((1,0,2))
        n = np.cross(b-a,c-a)
        assert np.linalg.norm(n,axis=1).min()>1e-11
        for i in range(3):
            np.add.at(normals,tri[:,i],n)
        normals /= np.linalg.norm(normals,axis=1)[:,None]
        assert np.all(np.isfinite(normals))
        colors = np.array(self.col)*(.85+.15*normals[:,1:2])
        buf,views,acc = bytearray(),[],[]
        def data(v,integer=False):
            arr = np.asarray(v,dtype='<u2' if integer else '<f4')
            assert np.all(np.isfinite(arr))
            while len(buf)%4: buf.append(0)
            views.append(dict(buffer=0,byteOffset=len(buf),byteLength=arr.nbytes))
            buf.extend(arr.tobytes())
            mat = arr.reshape(len(arr),-1)
            dim = mat.shape[1]
            rec = dict(bufferView=len(views)-1,componentType=5123 if integer else 5126,
                       count=len(arr),type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[dim])
            if dim!=16:
                rec.update(min=mat.min(0).tolist(),max=mat.max(0).tolist())
            acc.append(rec)
            return len(acc)-1
        ids = np.arange(len(vertices))
        if hasattr(self,'unwrap'):
            ids,tri,uv = self.unwrap(vertices,tri)
        attributes = dict(POSITION=data(vertices[ids]),NORMAL=data(normals[ids]),COLOR_0=data(colors[ids]),
                          JOINTS_0=data(np.array(self.joints)[ids],True),WEIGHTS_0=data(np.array(self.blend)[ids]))
        if hasattr(self,'unwrap'):
            attributes['TEXCOORD_0'] = data(uv)
        mesh = dict(name=self.name,primitives=[dict(attributes=attributes,indices=data(tri.flatten(),True),material=0)])
        binds = np.tile(np.eye(4),(len(self.parts),1,1))
        binds[:,3,:3] = shift-np.array(self.pivot)*scale
        skin = dict(inverseBindMatrices=data(binds),joints=list(range(len(self.parts))),skeleton=0)
        animations = []
        takes = [('Idle',3.95,0),('Move',speed,1)] + getattr(self,'takes',[])
        for label,duration,move in takes:
            samples,channels = [],[]
            times = data(np.linspace(0,duration,65))
            for index,path,fn in self.tracks:
                keys=[]
                for i in range(64):
                    t = tau*i/64
                    v = fn(t,move)
                    if hasattr(self,'pose'):
                        v = self.pose(label,self.parts[index]['name'],path,t,v)
                    if path=='rotation':
                        v = quat(*v)
                    if path=='translation':
                        v = np.array(v)*scale+self.parts[index]['translation']
                    keys.append(v)
                keys.append(keys[0])
                if path=='rotation':
                    assert (np.sum(np.array(keys[1:])*keys[:-1],axis=1)>0).all()
                channels.append(dict(sampler=len(samples),target=dict(node=index,path=path)))
                samples.append(dict(input=times,output=data(keys)))
            animations.append(dict(name=label,samplers=samples,channels=channels))
        doc = dict(asset={'version':'2.0','generator':'OLU Spirit Trail'},scene=0,
                   scenes=[dict(nodes=[0,len(self.parts)])],nodes=self.parts+[dict(mesh=0,skin=0,name=self.name)],
                   meshes=[mesh],skins=[skin],animations=animations,
                   materials=[dict(name='Fauna',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.74))],
                   accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
        if hasattr(self,'finish'):
            self.finish(doc,buf)
        raw = json.dumps(doc,separators=(',',':')).encode()
        raw += b' '*(-len(raw)%4)
        buf += b'\x00'*(-len(buf)%4)
        filename = self.name+'.glb'
        (OUT/filename).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(raw)+len(buf),len(raw),b'JSON')+raw+
                                   struct.pack('<I4s',len(buf),b'BIN\x00')+buf)
        catalog.append(dict(filename=filename,worker='wildlife',biome=self.biome,category='fauna',
                            tris=len(self.t),dimensions=(high-low).round(4).tolist(),pivot='bottom center',
                            animation='armature',clips=[a[0] for a in takes],joints=len(self.parts),
                            material='Fauna',vfx=None,light=None))
        print(filename,len(self.t),catalog[-1]['dimensions'])


def woodland(name,biome,extend=None):
    deer, hare, snow = 'deer' in name,'hare' in name,'winter' in name
    fur = 'c87943' if deer else 'eefaff' if hare else 'd5f3ff' if snow else 'eb6222'
    cheeks = 'fff6df' if deer else 'fffcf5'
    sock = '6a4c50' if deer else '6795b3' if snow or hare else '52303c'
    a = Skin(name,biome)
    egg,limb = a.egg,a.limb
    y = .68 if deer else .29 if hare else .39
    def hop(t):
        return max(0,sin(t))**2
    def rise(t,m):
        return (.16*hop(t) if hare else .045*sin(t)**2) if m else .007*(1+sin(2*t))
    spine = a.bone('Spine',(0,y,0),0,pos=lambda t,m:(0,rise(t,m),0),
                   rot=lambda t,m:(.11*sin(t-.5)*m if hare else .025*sin(2*t),.04*sin(t),.028*cos(t)),
                   size=lambda t,m:(1,1+.03*sin(2*t)-.095*m*hare*cos(2*t),1))
    bodylen = .265 if hare else .435
    egg(spine,fur,0,y,0,.203,.237,bodylen,12,8)
    egg(spine,cheeks,0,y-.069,.035,.171,.194,bodylen*.9,10,6)
    h = y+(.375 if deer else .187)
    z = bodylen*.88
    graze = (1.32 if deer else .77)
    head = a.bone('Neck',(0,y,z*.56),spine,
                  pos=lambda t,m:(0,-.096*(1-m)*pulse(t-4.6),.111*(1-m)*pulse(t-4.6)),
                  rot=lambda t,m:(
        .10*sin(2*t-.48)*m+(1-m)*(graze*pulse(t-4.6)-.11*pulse(t-1.2)),
        (.14 if m else .49)*(sin(t+.42)+.25*sin(3*t)),.105*cos(t-.8)))
    limb(head,fur,(0,y-.08,z*.44),(0,h+.05,z),.193,.153,10)
    egg(head,cheeks,0,y+.034,z,.141,.188,.112,8,5,bend=.069)
    w = .215 if deer else .25
    egg(head,fur,0,h,z,w,.224,.206,12,8,taper=-.03 if hare else .17)
    egg(head,cheeks,0,h-.076,z+.092,w*.93,.13,.141,10,6)
    if not deer and not hare:
        for s in sides:
            for i in range(2):
                limb(head,cheeks,(.09*s,h-.07,z+.112),((.301-.03*i)*s,h-.018-i*.087,z+.065),.104,.023,7)
    if snow:
        # A double ruff and pale glacier stripes distinguish the winter coat.
        for s in sides:
            for k in range(3):
                x = s*(.065+.053*k)
                limb(spine,cheeks,(x,y+.14,.26),(x*1.18,y-.17+k*.043,.32),
                     .077-.012*k,.029)
            limb(head,cheeks,(.087*s,h+.08,z+.161),(.164*s,h+.067,z+.136),.018,.013)
    reach = .289 if deer else .226 if hare else .254
    egg(head,cheeks,0,h-.084,z+.174,.096,.072,reach-.14,8,5)
    egg(head,rose if hare else ink,0,h-.05,z+reach,.047,.032,.034,8,4,taper=-.23)
    a.eyes(head,w*.514,h+.002,z+.164,.034 if deer else .039)
    for s in sides:
        ear = a.bone('Ear',(s*.128,h+.124,z),head,rot=lambda t,m,s=s:(
            -.32*m+.15*sin(2*t+s),.17*s*(1-m),s*(.28*pulse(4*t+s)-.047)))
        u = .493 if hare else .339 if deer else .368
        egg(ear,sock if not hare else fur,s*.168,h+(u+.082)*.5,z,.093,(u-.082)*.5,.064,8,6,lean=.058*s,taper=.41)
        egg(ear,rose,s*.174,h+(u+.082)*.5,z+.043,.066,(u-.154)*.5,.026,7,5,lean=.049*s,taper=.34)
        if deer:
            limb(head,sock,(s*.088,h+.136,z-.057),(s*.116,h+.476,z-.127),.035,.022)
            limb(head,sock,(s*.108,h+.321,z-.104),(s*.229,h+.444,z-.093),.032,.014)
            for i in range(5):
                egg(spine,cream,s*(.145+.017*(i%2)),y+.097-.042*(i%2),-.23+.061*i,.041,.026,.026,5,3)
        for f in sides:
            phase = (0 if s*f==1 else tau/2) if not hare else f*.58
            x,lz = s*.111,f*bodylen*.55
            def stride(t,m,phase=phase):
                return (-(.31 if deer else .48)*m*sin(t+phase),0,0)
            def lift(t,m,phase=phase):
                if hare:
                    return m*(.152*hop(t)+.049*hop(t+phase))
                return m*.105*max(0,cos(t+phase))**2
            leg = a.bone('Paw',(x,y,lz),0,rot=stride)
            limb(leg,fur,(x,y+.092,lz),(x,.064,lz),.074 if deer else .113,.046 if deer else .063,8)
            limb(leg,sock if not hare else cheeks,(x,y*.51,lz),(x,.009,lz),.059 if deer else .073,.045 if deer else .06,7)
            egg(leg,sock if not hare else cheeks,x,.054,lz+.023,.066,.054,.107 if hare else .085,8,5)
            a.floor(leg,stride,lift)
    tail = a.bone('Brush',(0,y+.043,-bodylen*.74),spine,rot=lambda t,m:(.14*sin(t*2),.45*sin(t*(2 if m else 3)-.6),.13*cos(t)))
    if hare or deer:
        egg(tail,cheeks,0,y+.063,-bodylen,.103,.137,.118,8,6,bend=-.065)
    else:
        a.form(tail,[fur]*5+[cheeks]*3,[(0,y,-.23),(0,y,-.366,.092),(0,y+.01,-.495,.127),
             (0,y+.045,-.613,.148),(0,y+.12,-.729,.141),(0,y+.22,-.84,.121),
             (0,y+.3,-.964,.075),(0,y+.398,-1.027)],10)
    if extend: extend(a)
    a.export(.65 if hare else .84,.69 if hare else 1.17 if deer else .92)


def bird(name,biome):
    owl,gull = 'owl' in name,'gull' in name
    feather = 'd7e8f5' if owl else 'faf9f4' if gull else '277999'
    tip = '7383a0' if owl else '334365' if gull else '213c67'
    wing = 'a0b8ce' if owl else 'aebed5' if gull else '1eb6b7'
    a = Skin(name,biome)
    egg,limb = a.egg,a.limb
    y = .306 if owl else .239
    h,z = (y+.211,.112) if owl else (y+.177,.293) if gull else (y+.139,.163)
    span = .93 if gull else .715
    def beat(t,m):
        return sin(2*t+.23)*(.82 if m else .06)+.11*m*sin(4*t)
    body = a.bone('Breast',(0,y,0),0,
                  rot=lambda t,m:(.095*sin(t+.34),.076*cos(t+.42),.167*m*sin(t)),
                  pos=lambda t,m:(0,.043*m*sin(2*t-.88)+.006*(1-m)*cos(2*t),0),
                  size=lambda t,m:(1,1+.037*sin(t*2),1))
    head = a.bone('Head',(0,h-.098,z-.051),body,rot=lambda t,m:(
        .162*cos(t+.69)-.153*pulse(t-3),(.83 if owl else .52)*sin(t-.2)*(1-.77*m),
        .197*sin(2*t-.5)))
    egg(body,feather,0,y,0,.215,.253 if owl else .174,.333 if gull else .236,12,7,bend=.045)
    egg(body,cream if owl else milk if gull else 'ff982c',0,y-.031,.079,.189,.211 if owl else .161,.273 if gull else .198,11,6,bend=.037)
    tail = a.bone('Fan',(0,y-.039,-.168),body,rot=lambda t,m:(.21*sin(2*t+.84),.194*cos(t),0))
    for i in range(-2,3):
        limb(tail,tip if i%2 else wing,(0,y-.051,-.124),(i*.075,y+.021,-(.554-.035*abs(i))),.029,.055,6)
    if owl:
        egg(head,feather,0,h,z,.285,.245,.222,13,8)
        for s in sides:
            egg(head,tip,.107*s,h,z+.097,.161,.168,.101,10,6,lean=.021*s)
            egg(head,milk,.107*s,h,z+.117,.149,.153,.109,10,6,lean=.019*s)
            limb(head,wing,(s*.132,h+.116,z),(s*.259,h+.255,z-.096),.074,.022,7)
            for i in range(3):
                for j in (-1,1):
                    x = s*(.052+i*.018)
                    limb(body,tip,(x,y-.119+.064*i,.217+.022*i),
                         (x+j*.026,y-.096+.064*i,.224+.021*i),.009,.009,5)
        a.eyes(head,.112,h+.002,z+.206,.056,honey)
    else:
        egg(head,feather,0,h,z,.156,.151,.164,12,7)
        if not gull:
            for s in sides:
                egg(head,cream,s*.087,h-.023,z+.073,.069,.074,.065,8,5,lean=.012*s)
                limb(head,wing,(s*.022,h+.106,z-.014),(s*.049,h+.22,z-.159),.042,.022)
        a.eyes(head,.087,h+.021,z+.116,.028)
    a.form(head,[honey,honey,honey,ochre,ochre],
          [(0,h-.032,z+.102),(0,h-.031,z+.166,.058,.045),(0,h-.04,z+(.288 if gull else .22),.044,.043),
           (0,h-.061,z+(.366 if gull else .266),.026,.024),(0,h-.106,z+(.391 if gull else .268))],8)
    for s in sides:
        # Swept outer fingers and a layered leading edge, each side banks at a different phase.
        base = a.bone('Wing',(s*.156,y+.038,0),body,rot=lambda t,m,s=s:(
            -.087*cos(2*t),s*(1.172*(1-m)+.033*sin(t)),s*(beat(t,m)-.074*(1-m)+.043*sin(t+s))))
        outer = a.bone('Wrist',(s*span*.53,y+.092,-.041),base,rot=lambda t,m,s=s:(
            .08*sin(t),s*(.321*(1-m)+.119*cos(t)),s*(-.073+.37*beat(t-.45,m))))
        a.wing(base,wing,s,[(.067,y+.037,-.012,0,0),(.176,y+.044,-.023,.063,.134),
                    (span*.38,y+.075,-.008,.059,.172),(span*.54,y+.095,-.028,.043,.132),
                    (span*.61,y+.097,-.046,0,0)],10)
        # Staggered primary coverts grow from the wrist into a swept fan.
        for k in range(7):
            f = k/6
            arm = outer if k>2 else base
            c = tip if k>=5 else wing if k%2 else feather
            ax = .103+.26*f
            bx = span*(.35+.65*f)
            bz = -.336+.253*f*f
            a.wing(arm,c,s,[(ax,y+.041+.038*f,-.029,0,0),
                   (ax+(bx-ax)*.36,y+.065+.037*f,-.051+bz*.25,.031,.074),
                   (ax+(bx-ax)*.71,y+.058+.013*f,bz*.76,.023,.063),
                   (ax+(bx-ax)*.917,y+.047-.018*f,bz*.954,.014,.042),
                   (bx,y+.031-.034*f,bz,0,0)],8)
        leg = a.bone('Talons',(s*.082,.142,0),0,rot=lambda t,m:(1.04*m,0,0),
                     pos=lambda t,m:(0,.041*m*sin(2*t-.88),0))
        limb(leg,honey,(s*.082,.19,0),(s*.082,.018,.024),.026,.022,6)
        for j in range(-1,2):
            limb(leg,honey,(s*.082,.029,.01),(s*.082+.051*j,.025,.122-abs(j)*.026),.022,.016,5)
    a.export(1.33 if gull else 1.06 if owl else .59,1 if owl or gull else .48)


def shoal(koi):
    a = Skin('pond_koi_trio' if koi else 'reef_fish_school','Haven' if koi else 'Azure')
    sites = [(-.32,-.09,.12),(.023,.121,-.214),(.327,.014,.024)]
    for index,(x,y,z) in enumerate(sites):
        p = index*tau/3
        base = milk if koi else [teal,'ff7a2b','4f86ee'][index]
        pale = 'fffbdc' if koi else 'c0f9fd'
        fin = ['ec3f1b','ff972d','dd4820'][index] if koi else ['ffd32f','ed492e','47ebe4'][index]
        swim = a.bone('Swim',(x,y,z),0,rot=lambda t,m,p=p:(.082*sin(t+p),.13*cos(2*t+p),.162*cos(t+p)),
                      pos=lambda t,m,p=p:(.06*sin(t+p),.051*cos(t+p),.026*sin(2*t-p)))
        middle = a.bone('Middle',(x,y,z+.046),swim,rot=lambda t,m,p=p:(0,(.11+.16*m)*sin(2*t+p),0))
        rear = a.bone('Spine',(x,y,z-.107),middle,rot=lambda t,m,p=p:(0,(.153+.26*m)*sin(2*t+p-1.23),0))
        tail = a.bone('Fin',(x,y,z-.208),rear,rot=lambda t,m,p=p:(0,(.266+.37*m)*sin(2*t+p-2.31),0))
        def blend(v):
            dist = z-v[2]
            if dist<-.03:
                return swim,middle,np.clip((dist+.164)/.134,0,1)
            return middle,rear,np.clip((dist+.03)/.198,0,1)
        h = .077 if koi else .126
        a.form(blend,[base,base,ink if not koi else base,base,pale,base,base,base],
               [(x,y,z-.263),(x,y,z-.209,.028,.033),(x,y,z-.109,.059,h*.69),
                (x,y,z-.042,.083,h*.98),(x,y,z+.018,.087,h),(x,y,z+.128,.074,h*.87),
                (x,y,z+.215,.042,h*.47),(x,y-.009,z+.25)],10)
        if koi:
            for i in range(3):
                a.egg(swim if i==0 else middle if i==1 else rear,fin,x+.023*sin(i+index),
                      y+.041-.011*i,z+.14-.122*i,.054,.043,.051,7,4)
        a.egg(middle,fin,x,y+h*.89,z-.023,.017,h*.6,.092,7,4,bend=-.065)
        a.eyes(swim,.051,y+.019,z+.162,.018,honey,x)
        for s in sides:
            a.egg(tail,fin,x,y+s*.043,z-.276,.019,.064,.049,7,5,bend=-.05*s)
            gill = a.bone('Gill',(x+s*.059,y,z+.071),swim,
                          rot=lambda t,m,s=s,p=p:(0,s*.414*sin(3*t+p),0))
            a.egg(gill,fin,x+s*.087,y-.036,z+.014,.014,.043,.052,6,4,lean=-.026*s,bend=.041)
        if koi:
            for s in sides:
                a.limb(swim,honey,(x+s*.016,y-.02,z+.21),(x+s*.053,y-.043,z+.274),.006,.003,5)
    a.export(.88 if koi else .63,.96 if koi else .79)


def turtle():
    a = Skin('sea_turtle','Azure')
    egg = a.egg
    jade,olive,shell = '5db891','377d65','7c502d'
    y = .184
    body = a.bone('Shell',(0,y,0),0,rot=lambda t,m:(.105*sin(t),.093*cos(t),.12*sin(t+.54)),
                  pos=lambda t,m:(0,.043*cos(t-.52),0))
    egg(body,'efbf65',0,y-.012,0,.408,.115,.488,16,6)
    egg(body,shell,0,y+.026,0,.383,.204,.461,16,8)
    for k in range(-1,2):
        egg(body,'ba7d38',0,y+.196-.047*abs(k),.216*k,.145,.052,.139,6,4,bend=-.031*k)
    for s in sides:
        for i in range(4):
            f = i-1.5
            egg(body,'aa6934' if i%2 else 'd18f38',s*(.248-.051*abs(f)),y+.141-.028*abs(f),.177*f,
                .117,.062,.122,7,4,lean=-.05*s,bend=-.024*f)
            egg(body,shell,s*(.376-.04*f*f),y+.026,.187*f,.042,.034,.073,6,4)
        for j in sides:
            fore = j==1
            fin = a.bone('Paddle',(s*.228,y,.262*j),body,rot=lambda t,m,s=s,j=j:(
               .24*sin(t+.6*j),s*.36*cos(t+.72*j),s*(.269+.54*m)*sin(t+.26*j)))
            span = .682 if fore else .463
            a.wing(fin,jade,s,[(.137,y,.265*j,0,0),(.283,y-.005,.279*j,.052,.084),
              (.37,y-.024,.266*j,.051,.131),(span*.74+.072,y-.054,.197*j,.037,.106),
              (span,y-.086,.148*j-.031,.022,.061),(span+.061,y-.115,.146*j-.13,0,0)],10)
            for i in range(3 if fore else 1):
                egg(fin,olive,s*(.359+.071*i),y+.026-.018*i,(.27-.037*i)*j,.029,.009,.038,6,3)
    neck = a.bone('Neck',(0,y,.33),body,rot=lambda t,m:(-.116+.183*sin(t-.8),.34*sin(t-.47),.049*cos(t)))
    a.limb(neck,jade,(0,y,.231),(0,y+.011,.583),.125,.099)
    egg(neck,jade,0,y+.022,.56,.157,.145,.179,12,7)
    egg(neck,cream,0,y-.041,.592,.145,.089,.154,11,6)
    for i in range(-1,2):
        egg(neck,olive,i*.062,y+.157-abs(i)*.018,.554,.029,.014,.034,6,3)
    a.eyes(neck,.105,y+.052,.665,.036,honey)
    a.limb(body,jade,(0,y,-.31),(0,y-.05,-.604),.059,.022)
    a.export(1.74)


def crab():
    a = Skin('shore_crab','Azure')
    egg,limb = a.egg,a.limb
    red,apricot = 'd33032','ff9a52'
    body = a.bone('Carapace',(0,.129,0),0,rot=lambda t,m:(.053*cos(2*t),.12*sin(t),.081*sin(2*t)),
                  pos=lambda t,m:(.009*sin(2*t),.012*cos(2*t),0))
    egg(body,red,0,.139,0,.223,.121,.156,14,7)
    egg(body,cream,0,.105,.033,.195,.087,.133,12,5)
    for i in range(-2,3):
        egg(body,apricot,i*.054,.246-.012*abs(i),-.022,.023,.021,.03,6,3)
    for s in sides:
        limb(body,red,(s*.083,.177,.075),(s*.094,.326,.092),.025,.024)
        egg(body,apricot,s*.092,.293,.099,.052,.052,.051,7,5)
        claw = a.bone('Claw',(s*.148,.141,.105),body,rot=lambda t,m,s=s:(
            -.32*(1-m)*pulse(t+s)-.12*sin(2*t+s),.18*s*cos(t+s),.29*s*sin(2*t+s)))
        limb(claw,red,(s*.111,.134,.087),(s*.286,.185,.239),.045,.033)
        egg(claw,red,s*.263,.221,.278,.084,.095,.079,9,6,lean=.026*s)
        limb(claw,apricot,(s*.277,.242,.272),(s*.356,.367,.305),.055,.023)
        jaw = a.bone('Pincer',(s*.241,.245,.284),claw,rot=lambda t,m,s=s:(0,0,s*(.23+.21*sin(3*t+s))))
        limb(jaw,apricot,(s*.246,.24,.284),(s*.244,.361,.324),.042,.019)
        for i in range(4):
            z = .085-.057*i
            k = s+i*tau/4
            def gait(t,m,k=k):
                return (.24*m*sin(2*t+k),0,0)
            leg = a.bone('Leg',(s*.149,.136,z),0,rot=gait)
            knee = (s*(.367-.016*abs(i-1)),.138,z*2)
            limb(leg,red,(s*.125,.095,z),knee,.028,.024)
            limb(leg,apricot,(knee[0]-.021*s,.147,knee[2]*.88),(s*(.397-.016*abs(i-1)),0,z*2.35),.026,.01)
            egg(leg,red,*knee,.029,.028,.026,6,4)
            a.floor(leg,gait,lambda t,m,k=k:m*.046*max(0,cos(2*t+k)))
    a.eyes(body,.092,.298,.125,.036)
    a.export(.54,.86)


def butterflies():
    a = Skin('meadow_butterfly_set','Sunlit')
    for i,(x,y,z) in enumerate([(-.233,.07,.143),(.192,.205,.014),(-.149,.241,-.184)]):
        p = i*2.19
        petal = ['ff9a31','b775ec','36deda'][i]
        body = a.bone('Thorax',(x,y,z),0,rot=lambda t,m,p=p:(-.47+.152*sin(2*t+p),.311*cos(t+p),.41*sin(t+p)),
                      pos=lambda t,m,p=p:(.074*sin(t+p),.047*cos(2*t+p),.068*cos(t+p)))
        a.egg(body,ink,x,y,z,.014,.013,.073,7,4)
        for s in sides:
            a.limb(body,ink,(x,y,z+.051),(x+s*.029,y+.027,z+.097),.003,.002,4)
            wing = a.bone('Wing',(x,y,z),body,rot=lambda t,m,s=s,p=p:(0,0,s*(.412+.72*sin((3 if m else 7)*t+p))))
            for j in sides:
                size = 1 if j==1 else .73
                ax,az = x+s*.081*size,z+j*.045
                a.egg(wing,ink,ax,y,az,.087*size,.009,.056,10,4)
                for u in sides:
                    a.egg(wing,petal,ax-.009*s,y+.005*u,az,.069*size,.006,.043,9,3)
                    a.egg(wing,cream,ax+s*.051*size,y+.008*u,az,.011,.004,.011,6,3)
    a.export(.714)


if __name__=='__main__':
    bird('seagull_coastal','Azure')
    woodland('meadow_fox','Sunlit')
    woodland('woodland_deer','Emberleaf')
    shoal(False)
    turtle()
    woodland('arctic_hare','Frostveil')
    bird('snow_owl','Frostveil')
    butterflies()
    crab()
    shoal(True)
    bird('songbird_perch','Haven')
    woodland('snow_fox_winter','Frostveil')
