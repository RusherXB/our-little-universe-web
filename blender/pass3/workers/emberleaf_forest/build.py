"""Foxwood shrine trail. Meters, +Y up, +Z towards visitor."""
from lib_cozy import *

wood,umber,cedar,bark='a45530','583333','d78746','794037'
red,cinnabar,saffron,sun='b12237','fa4b25','ff9130','ffc443'
leaf_colors=[red,cinnabar,saffron,sun,'ef6531','ef352b']
berry,clover,moss,fern='813345','8db345','41684c','628b45'
iron,bronze,gold,wheat,ivory='263744','b7622e','f7af32','edb86e','fff0bd'
slate,rock,ash,jade,mint='434e63','7a7c80','b8aca1','166962','42b99b'
sides=(-1,1)


def offset(p,x=0,y=0,z=0):
    return (p[0]+x,p[1]+y,p[2]+z)


def radial(p,a,r,y=0):
    return offset(p,r*cos(a),y,r*sin(a))


def maple(p,r,a,col):
    # Five broad points, two small serrations at the heel.
    rows=[]
    for h,f in ((0,.79),(.096,1),(.206,.37)):
        row=[]
        for j in range(14):
            b=j*tau/14
            d=(.36 if j%2 else 1)*(.72+.28*cos(b))*r*f
            row.append(radial(p,a+b,d,r*(h+.074*sin(3*b))))
        rows.append(row)
    loft(rows,col,'leaf')


def foliage(p,r,k):
    ball(p,(r,.43*r,.83*r),leaf_colors[k%6],8,5,'leaf')
    for j in range(5):
        a=j*tau/5+k
        ball(radial(p,a,.633*r,.158*r*sin(3*a)),(.61*r,.35*r,.49*r),
             leaf_colors[(k+j%3)%6],7,4,'leaf')


def fern_fan(base,a,h,col):
    def p(t):return radial(base,a,h*.73*t,h*(1.45*t-.88*t*t))
    tube([p(i/5) for i in range(6)],[.018,.016,.014,.013,.009,.006],col,'leaf',5)
    for j in range(1,5):
        t=j*.19
        for s in sides:
            leaf(p(t),radial(p(t),a+s*.98,h*(.26-.123*t),h*(.126-t*.094)),.109*h,.044*h,col,'leaf',2)
    leaf(p(.925),radial(p(1),a,h*.117,-h*.04),.098*h,.016*h,col,'leaf',2)


def fronds():
    for j in range(8):
        a=j*2.4
        fern_fan(radial((0,0,0),a,.044),a,.634+.42*sin(j)**2,[cinnabar,sun,clover,fern][j%4])
    for j in range(4):
        a=j*2.4;x,y,z=radial((0,.686+j*.057,0),a,.142)
        beam((0,0,0),(x,y,z),.013,fern,'leaf',5)
        for i in range(3):
            ball(radial((x,y,z),i*tau/3,.042),(.044,.052,.043),red if i%2 else saffron,5,3,'wax')


def shroom(x,y,z,h,i,rich=False):
    lean=.251*sin(i*3.5)
    u=x+h*lean
    tube([(x,y,z),(x+h*lean*.65,y+h*.32,z),(u,y+h*.79,z)],
         [h*.181,h*.105,h*.127],ivory,'wax',6)
    lathe((u,y,z),[(h*b,h*r) for b,r in ((.647,.226),(.7,.515),(.8,.476),(.974,.289),(1,.095))],
          [red,saffron,'f35644',berry][i%4], 'wax',9)
    beam((u,y+h*.67,z),(u,y+h*.712,z),h*.456,wheat,'wax',9)
    for j in range(3 if not rich else 5):
        a=j*2.4+i
        ball(radial((u,y+h*.922,z),a,.322*h),(.083*h,.046*h,.076*h),ivory,5,3,'wax')


def hollow():
    # The inner growth layer forms a continuous tunnel through the trunk.
    # Outer and inner loops run down the same axis, joined through the cut ends.
    def section(x,r):
        return [(x+.047*sin(i*3.7),.436+r*cos(i*tau/15),r*sin(i*tau/15)) for i in range(15)]
    loft([section(x,r) for x,r in [(-1.39,.429),(-.754,.447),(.562,.445),(1.39,.428),
                                   (1.397,.291),(.669,.287),(-.868,.291),(-1.394,.297)]],bark,'wood',True)
    for s in sides:
        for k,r in enumerate((.399,.343,.304)):
            ring((s*1.398,.436,0),r,.032 if k!=2 else .023,[wheat,cedar,wood][k],'wood','x',15)
    for i in range(13):
        a=tau*i/13
        y,z=.436+.441*cos(a),.441*sin(a)
        tube([(-1.33,y,z),(-.614,y+.019,z),(.61,y,z+.031),(1.35,y,z)],.031,wood if i%2 else umber,'wood',5)
    tube([(-.72,.69,-.055),(-.86,1.1,-.187),(-1.197,1.218,-.156)],[.176,.141,.081],bark)
    beam((-1.195,1.218,-.156),(-1.211,1.224,-.154),.07,wheat)
    for j in range(12):
        p=(j*.216-1.226,.822-.093*abs(sin(4*j)),.189*cos(j))
        ball(p,(.268,.15,.247),[moss,fern,clover][j%3],8,4,'leaf')
    for j in range(6):
        x=.339+.084*j
        ball((x,.32+j*.095,.465-j*j*.004),(.221,.066,.162),[ivory,cedar,wheat][j%3],7,4,'wax')
    for j in range(3):
        shroom(-.402+.247*j,.878,-.02,.234+.081*j,j,True)
        fern_fan((-.756,.049,.471),j*1.363,.652,clover if j%2 else fern)


def stones():
    for i in range(5):
        p=(.284*sin(i*4),0,(i-2)*.669)
        h=.139+.031*sin(i*3)
        # Stagger the slate perimeter without rounding away the flat top.
        loft([[radial(p,j*tau/8,(.361+.082*sin(j*4+i))*r,y) for j in range(8)]
              for r,y in ((.865,0),(1,.062),(.871,h))],[slate,rock,ash][i%3],'stone')
        for j in range(3):
            ball(radial(p,j*.57+i,.313,.064),(.124,.077,.102),fern if j%2 else moss,6,4,'leaf')
        maple(offset(p,0,h-.001),.171,i*2.5,leaf_colors[i])


def fairy():
    for j in range(10):
        a=j*tau/10
        x,y,z=radial((0,0,0),a,.817+.08*sin(j*5))
        shroom(x,y,z,.22+.24*sin(j*4)**2,j)
        for s in sides:
            leaf((x,0,z),radial((x,0,z),a+.96*s,.177,.091),.081,.095,clover,'leaf',2)
        if j%2==1:
            ball(radial((x,0,z),a+.7,.166,.03),(.102,.055,.084),moss,6,3,'leaf')


def lantern(x,y,z,s,paper=False):
    p=x,y,z
    def q(a):return offset(p,y=a*s)
    lathe(p,[(a*s,r*s) for a,r in [(-.34,.218),(-.19,.273),(.126,.276),(.328,.216)]],
          'ffbc62' if paper else 'ffd474','glow',10)
    for k in sides:
        beam(q(k*.293),q(k*.384),.248*s,iron,'iron',10)
        ring(q(k*.318),.244*s,.026*s,gold,'brass',n=10)
    if paper:
        for j in range(3):
            ring(q((j-1)*.136),.273*s,.013*s,cinnabar,'rope',n=10)
        beam(q(-.375),q(-.57),.028*s,gold,'rope',5,.054*s)
        ball(q(-.579),(.054*s,.125*s,.054*s),red,6,4,'cloth')
    else:
        for i in range(6):
            a=i*tau/6+.524
            beam(radial(q(-.31),a,.25*s),radial(q(.31),a,.25*s),.031*s,bronze,'brass',6)


def curved_roof(h,r):
    for j in range(3):
        f=1-j*.232
        # Flared courses, ridges lifted over the four corners.
        rows=[]
        for t,k in ((0,.018),(.105,0),(.312,.157),(.722,.398)):
            row=[]
            for i in range(16):
                a=tau*i/16
                d=1/max(abs(sin(a)),abs(cos(a)))
                row.append(radial((0,h,0),a,r*f*d*(1-t*.611),r*(j*.279+k+.39*(d-1)*f)))
            rows.append(row)
        loft(rows,[iron,jade,'268671'][j],'wood')
    lathe((0,h,0),[(.874*r,.211*r),(.984*r,.176*r),(1.065*r,.089*r)],bronze,'brass')
    ball((0,h+1.105*r,0),(.142*r,.159*r,.142*r),gold,8,4,'brass')


def shrine_lamp():
    lathe((0,0,0),[(0,.45),(.12,.418),(.2,.337),(.243,.334),(.339,.246),(.97,.135),
                   (1.061,.299),(1.173,.374),(1.24,.372),(1.305,.247)],rock,n=8)
    for h,r in ((.261,.334),(.939,.169),(1.185,.374)):
        ring((0,h,0),r,.036,slate,'stone',n=8)
    for j in range(6):
        a=j*tau/6
        ball(radial((0,.153,0),a,.36),(.183,.15,.136),fern if j%2 else moss,7,4,'leaf')
    lantern(0,1.74,0,1.2)
    curved_roof(2.129,.482)


def torii():
    for s in sides:
        x=1.721*s
        lathe((x,0,0),[(0,.314),(.247,.293),(.351,.213),(.549,.199)],slate,n=8)
        beam((x,.408,0),(x,3.732,0),.185,cinnabar,n=10,r2=.147)
        for y in (.58,3.06,3.396,3.711):
            ring((x,y,0),.189 if y<1 else .156,.04,iron,n=10)
        beam((1.15*s,3.171,0),(1.15*s,2.868,0),.019,bronze,'brass')
        lantern(1.15*s,2.66,0,.721,True)
        for i in range(3):
            ring((x,1.01+i*.055,0),.189,.03,wheat,'rope',n=10)
        beam((x,.795,0),(2.253*s,0,0),.069,umber)
    box((0,3.249,0),(4.462,.192,.236),red)
    for k,h,w,col in [(0,3.786,.411,cinnabar),(1,3.964,.55,iron),(2,4.062,.534,jade)]:
        for i in range(-5,5):
            def p(j):return j*.521,h+.292*(j/5)**4,0
            plank(p(i),p(i+1),w,.18 if k<2 else .082,col)
    box((0,3.54,.128),(.512,.722,.167),gold,mat='brass')
    box((0,3.54,.205),(.432,.631,.06),iron)
    maple_center=(0,3.54,.247)
    for i in range(6):
        beam(maple_center,offset(maple_center,.114*cos(i*tau/6),.226*sin(i*tau/6)),.022,gold,'brass',6,.042)
    def cable(t):return 1.722*t,2.688+.412*t*t,.192
    tube([cable(i/10) for i in range(-10,11)],.053,wheat,'rope')
    for j in range(-2,3):
        x,y,z=cable(j*.234)
        cloth([(x-.068,y,z),(x+.068,y,z)],[(x-.076,y-.241,z+.038),(x+.064,y-.195,z+.042)],ivory)
        cloth([(x-.134,y-.196,z+.036),(x-.01,y-.156,z+.029)],[(x-.084,y-.38,z+.097),(x+.021,y-.403,z+.097)],ivory)


def tower():
    for sx in sides:
        for sz in sides:
            p=(sx*1.245,0,sz*1.245)
            lathe(p,[(0,.299),(.293,.264),(.417,.214)],rock,n=8)
            beam(offset(p,y=.307),(sx*.979,4.152,sz*.979),.178,wood if sx==sz else bark,n=8,r2=.128)
            for j in (0,1):
                ring((sx*1.216,.611+.078*j,sz*1.216),.181,.046,wheat,'rope',n=9)
            beam((1.252*sx,4.01,1.252*sz),(1.252*sx,5.98,1.252*sz),.097,umber)
            for y in (4.119,4.927,5.879):
                ring((1.252*sx,y,1.252*sz),.114,.035,gold,'brass',n=8)
            beam((sx*1.096,2.911,sz*1.096),(sx*1.544,3.869,sz*1.351),.097,wood)
            beam((sx*1.096,2.911,sz*1.096),(sx*1.351,3.869,sz*1.544),.097,wood)
        for u in sides:
            beam((sx*1.227,.737,u*1.227),(sx*1.029,3.576,-u*1.029),.077,cedar,n=6)
            beam((u*1.227,.737,sx*1.227),(-u*1.029,3.576,sx*1.029),.077,wood,n=6)
        for h in (3.809,4.552,4.861,5.812):
            span=1.662 if h<4 else 1.335
            pos=1.116 if h<4 else 1.248
            w=.164 if h<4 else .087
            box((pos*sx,h,0),(w,w,span*2),wood)
            if h==4.861 and sx>0:
                for s in sides:box((s*.918,h,pos*sx),(.781,w,w),cedar)
            else:
                box((0,h,pos*sx),(span*2,w,w),cedar)
    for j in range(13):
        box((0,3.964,(j-6)*.248),(3.344,.153,.244),[wood,cedar,'bb6935'][j%3])
    # Inclined access ladder with alternating bound rungs.
    def front(y):return 2.245-.17*y
    for s in sides:
        beam((s*.386,0,front(0)),(s*.386,4.433,front(4.433)),.058,cedar)
    for j in range(11):
        y=.263+.351*j
        beam((-.417,y,front(y)),(.417,y,front(y)),.045,wheat,n=7)
        if j%2==0:
            for s in sides:
                ring((s*.386,y,front(y)),.066,.018,umber,'rope',n=6)
    lantern(0,5.16,0,1.726)
    beam((0,4.02,0),(0,4.536,0),.301,iron,'iron')
    beam((0,5.793,0),(0,6.151,0),.157,bronze,'brass')
    curved_roof(5.891,1.747)
    beam((-2.194,4.844,1.256),(-.893,4.844,1.256),.044,umber)
    for j in range(3):
        def edge(i):return [(-2.102+.167*k+.072*sin(i),4.84-i*.688-.052*cos(k),1.26+.051*sin(i*2+k)) for k in range(5)]
        cloth(edge(j),edge(j+1),[cinnabar,red,berry][j])
    for i in range(3):
        p=(-1.742,4.483-.29*i,1.347)
        beam(offset(p,y=-.133),offset(p,y=.134),.083-.013*i,gold,'cloth',5,.011)


def ancient():
    trunk=[(0,0,0),(.17,.57,-.04),(.11,1.62,.012),(-.285,2.71,-.136),(-.112,3.442,-.082),(.576,4.313,-.166),(.342,5.22,.119)]
    tube(trunk,[.824,.629,.476,.451,.323,.251,.134],bark,n=12)
    for j in range(9):
        a=tau*j/9
        root=radial((0,0,0),a,1.323+.164*sin(j*4),.079)
        tube([trunk[1],radial((0,0,0),a,.762,.278),root],[.351,.275,.063],wood if j%2 else bark)
        ball(radial((0,0,0),a,.936,.144),(.379,.177,.302),fern if j%2 else moss,7,4,'leaf')
    # Wind-trained tiers. Fork high on the windward side and drop the east branch.
    for i,(a,r,h) in enumerate([(0,2.35,3.235),(2.85,2.544,3.621),(4.82,2.03,4.188),
                               (1.29,1.707,4.142),(3.54,1.704,4.742),(.225,1.887,4.64),(.35,.318,5.361)]):
        p=radial((0,0,0),a,r,h)
        elbow=radial((0,0,0),a+.217,r*.632,h-.647)
        tube([trunk[2+i//2],elbow,p],[.266,.201,.107],bark,n=8)
        q=radial(elbow,a-1.07,.786,.575)
        beam(elbow,q,.147,wood,n=6,r2=.074)
        foliage(p,1.253 if i<6 else 1.492,[0,1,3,5,2,1,2][i])
        ball(q,(.918,.412,.792),leaf_colors[(i+1)%6],7,5,'leaf')
    # The sacred rope follows the taper rather than piercing the centre.
    for i in range(3):
        ring((.14,1.213+i*.078,-.013),.569,.058,[wheat,cedar,wheat][i],'rope',n=14)
    for i in range(9):
        a=tau*i/9
        p=radial((.14,1.221,-.013),a,.61)
        q=radial(p,a,.146,-.336)
        cloth([radial(p,a+s*pi/2,.074) for s in sides],[radial(q,a+s*pi/2,.061) for s in sides],ivory)
        beam(p,radial(p,a,.043,-.063),.044,red,'rope',5)
    for s in sides:
        box((s*.362,.244,1.09),(.091,.432,.329),umber)
        ball((s*.463,.546,1.1),(.094,.084,.086),cinnabar,7,4,'wax')
    box((0,.426,1.09),(1.175,.106,.498),red)
    lantern(0,.78,1.09,.824,True)
    for i in range(7):
        maple(radial((0,.017,0),i*2.41,1.53),.212,i*2.71,leaf_colors[i%6])


def bench():
    for s in sides:
        x=.821*s
        beam((x,.151,-.302),(x,.151,.309),.153,bark,n=9)
        beam((x,.151,.303),(x,.151,.326),.129,wheat,n=9)
        ring((x,.151,.336),.072,.013,wood,'wood','z',9)
        beam((x,.148,-.177),(x,1.122,-.356),.067,umber)
        beam((x,.113,.184),(x,.711,.182),.061,wood)
        plank((x,.716,.299),(x,.704,-.291),.144,.079,cedar)
    for i in range(4):
        box((0,.363,(i-1.5)*.154),(2.212,.134,.148),[cedar,wood][i%2],.008*sin(i))
    for j in range(2):
        box((0,.766+j*.211,-.263-.041*j),(2.113,.196,.081),[wood,cedar][j])
        for s in sides:
            ball((s*.818,.772+j*.211,-.212-.041*j),(.034,.032,.021),gold,6,3,'brass')
    for j in range(6):
        maple((.492+.285*sin(j*4),.435+.003*j,.135*cos(j*3)),.132,j*2.4,leaf_colors[j])
    for j in range(3):
        shroom(-1.12+.093*j,.011,.417+.138*j,.174+.043*j,j)
        fern_fan((-1.138,.011,.064),j*1.085+1.51,.562,clover if j%2 else fern)


def herbs():
    for s in sides:
        for k in sides:
            beam((1.095*s,0,.568*k),(1.095*s,2.151,-.081*k),.069,wood)
        for j in range(3):
            ring((1.095*s,1.877+j*.055,0),.102,.033,wheat,'rope',n=8)
        beam((1.095*s,.627,-.397),(1.095*s,.627,.397),.043,cedar)
    beam((-1.343,1.981,0),(1.343,1.981,0),.083,cedar,n=9)
    for j in range(5):
        box((0,.726,(j-2)*.14),(2.335,.085,.137),[wood,cedar][j%2])
    for j in range(5):
        x=(j-2)*.407
        h=1.731+.054*sin(j*2)
        beam((x,1.987,0),(x,h,0),.019,wheat,'rope',5)
        for i in range(6):
            a=tau*i/6
            p=radial((x,h,0),a,.121,-.417-.137*sin(i*3+j)**2)
            tube([(x,h+.097,0),(x,h-.112,.013),p],.012,fern,'leaf',5)
            leaf((x,h-.079,0),offset(p,y=.09),.072,.061,clover if i%2 else moss,'leaf',3)
            for k in range(3):
                ball(offset(p,y=-.05*k),(.047-k*.009,.062,.051-k*.009),
                     [saffron,'b982b8',red,ivory,cinnabar][j],5,3,'leaf')
        ring((x,h,0),.055,.024,red,'rope',n=8)
    for j in range(4):
        p=(.411*j-.602,.763,.061)
        lathe(p,[(0,.085),(.17,.117),(.199,.077),(.225,.071)],[jade,mint,bronze,berry][j],'wax',9)
        beam(offset(p,y=.222),offset(p,y=.257),.069,wheat)
        ring(offset(p,y=.119),.118,.02,gold,'brass',n=9)


def pile():
    ball((0,.081,0),(.629,.078,.511),berry,8,4,'leaf')
    for i in range(24):
        a=i*2.39996
        r=sqrt(1-i/24)*.672
        maple((r*cos(a),.014+.158*(1-r/.672),r*.781*sin(a)),.301+.029*cos(i),a+.59,leaf_colors[(i*5)%6])
    for i in range(3):
        p=(.21-.134*i,.184-.016*i,.087*i)
        ball(p,(.048,.055,.043),wood,6,4,'wax')
        beam(offset(p,y=.031),offset(p,y=.057),.05,umber,n=7,r2=.035)


def build(name):
    return dict(hollow_moss_log=hollow,ranger_watchtower=tower,tall_shrine_lantern=shrine_lamp,
                lantern_torii_gate=torii,autumn_fern_cluster=fronds,moss_stepping_stones=stones,
                fairy_ring_mushrooms=fairy,ancient_tree_shrine=ancient,fallen_maple_bench=bench,
                herbalist_drying_stand=herbs,maple_leaf_pile=pile)[name]()


