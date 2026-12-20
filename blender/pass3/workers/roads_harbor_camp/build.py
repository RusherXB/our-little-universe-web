"""Salt and saffron. Camp furniture and ironwork of the shore road."""
from lib_cozy import *

cedar, honey, teak, dark = 'aa5b39','e29a50','c97840','713c32'
rope, ivory, brass, gold = 'ecc379','ffeabc','c68437','ffca51'
coral, ruby, teal, sea, ink = 'ee6945','b73941','137d81','47c5b8','294557'
iron, steel, moss, lime = '364451','739097','519855','a7d857'
sides = (-1,1)
grains = (honey,teak,cedar,'c56e37','e4995d')

def pin(x,y,z):
    beam((x,y,z-.026),(x,y,z+.014),.034,brass,'brass',6)

def lantern(x,y,z):
    lathe((x,y,z),[(-.22,.08),(-.17,.15),(-.13,.16),(.14,.16),(.18,.13),(.2,.05)],'ffbb4a','glow',8)
    lathe((x,y,z),[(.12,.19),(.155,.19),(.21,.1),(.239,.043)],teal,'iron',8)
    lathe((x,y,z),[(-.21,.1),(-.16,.171),(-.129,.17)],iron,'iron',8)
    ring((x,y+.273,z),.056,.015,brass,'brass','z',8)
    for i in range(4):
        a=i*pi/2+pi/4
        u=x+.15*cos(a);w=z+.15*sin(a)
        beam((u,y-.15,w),(u,y+.14,w),.018,brass,'brass',5)

def grass(x,z,y=0):
    for i in range(5):
        a=2.4*i
        leaf((x,y,z),(x+.22*cos(a),y+.21+.12*sin(i*8),z+.22*sin(a)),.14,.09,lime if i%2 else moss,n=4)

def post(x,z,h,r=.09):
    lathe((x,0,z),[(0,r*1.25),(.18,r*1.2),(.2,r),(h-.12,r*.91),(h,r*.65)],cedar,'wood',8)
    for y in (.16,h-.19):
        beam((x,y-.046,z),(x,y+.046,z),r*1.22,iron,'iron',8)
    beam((x,h-.02,z),(x,h+.008,z),r*.69,honey,'wood',8)

def sign():
    post(0,0,2.94,.137)
    for i,d in enumerate((1,-1,1)):
        y=2.35-i*.409
        slope=(.07,-.048,-.08)[i]
        def pt(x,h=0,z=.143):return (d*x,y+slope*x+h,z)
        def blade(width,depth,col,z,scale):
            rows=[]
            for t,w in ((-.45,.82),(-.39,1),(.71,1),(.95,.06)):
                p=q=width*w
                rows.append([pt(t*scale,h,z+f) for h,f in [(-p,-depth),(p,-depth),(p,depth),(-p,depth)]])
            loft(rows,col,'wood')
        blade(.16,.054,grains[i],.151,1)
        blade(.125,.012,(teal,ruby,ink)[i],.211,.937)
        for j in range(2):
            a=.51+j*.132
            tube([pt(a,.078,.231),pt(a+.098,0,.231),pt(a,-.078,.231)],.021,ivory,'wax',5)
        pin(0,y,.239)
        for s in sides:
            beam(pt(.17,.04*s,.227),pt(.43,.04*s,.227),.012,gold,'brass',5)
            pin(*pt(.035,s*.066,.092))
    tube([(0,2.64,0),(-.19,2.78,0),(-.75,2.93,0),(-.97,2.85,0),(-1,2.69,0),(-.941,2.66,0)],.037,iron,'iron')
    lantern(-.97,2.39,0)
    for y in [.44,.49,.54]:ring((0,y,0),.136,.028,rope,'rope',n=8)
    grass(.2,.06)
    ball((-.22,.097,-.02),(.236,.106,.146),steel)

def tent():
    for z in (-1.33,1.33):
        for s in sides:
            beam((1.42*s,.04,z),(-.103*s,2.47,z+.04*s),.069,teak)
            beam((1.98*s,0,z),(2.06*s,.32,z),.052,cedar)
            tube([(s*.76,1.22,z),(s*1.45,.62,z+.03),(s*2.04,.23,z)],.019,rope,'rope',5)
    beam((0,2.29,-1.56),(0,2.29,1.72),.08,cedar)
    for s in sides:
        def section(t):
            return [(s*(1.474*t-.085*sin(pi*t)),2.382-2.237*t-.082*cos(pi*j/10)*sin(pi*t),j*.274) for j in range(-5,6)]
        for a,b,c in ((0,.085,coral),(.085,.12,ivory),(.12,.87,teal),(.87,.933,sea),(.933,1,ivory)):
            cloth(section(a),section(b),c)
        for j in (-4,-2,0,2,4):
            tube([section(i)[j+5] for i in (0,.085,.12,.87,.933,1)],.022,rope,'rope',5)
        cloth([(0,2.31,-1.35),(s*.695,1.22,-1.35),(s*1.434,.158,-1.35)],
              [(0,.07,-1.35),(s*.69,.066,-1.35),(s*1.434,.067,-1.35)],ink)
        left=[(.012,2.32),(.055,1.92),(.65,1.03),(1.03,.66),(.96,.17)]
        right=[(.07,2.32),(.29,1.92),(.84,1.03),(1.13,.66),(1.46,.17)]
        cloth([(s*x,y,1.411) for x,y in left],[(s*x,y,1.411+.05*sin(i)) for i,(x,y) in enumerate(right)],'efd49d')
        tube([(s*x,y,1.425) for x,y in left],.027,coral,'cloth',6)
        beam((s*.928,.817,1.29),(s*.966,.744,1.485),.108,coral,'cloth')
    for j in range(4):box((0,.036,-.865+j*.604),(2.6,.076,.6),grains[j])
    box((.02,.109,.12),(1.46,.075,2.04),ruby,mat='cloth')
    for z in [-.64,.842,.948]:box((.02,.149,z),(1.45,.014,.035),gold,mat='cloth')
    beam((-.61,.35,-.5),(.61,.35,-.5),.22,coral,'cloth',12)
    for x in (-.44,.44):ring((x,.35,-.5),.217,.035,dark,'wood','x',10)
    beam((0,2.32,1.609),(0,2.05,1.609),.022,iron,'iron')
    lantern(0,1.761,1.609)

def cook():
    for i in range(10):
        a=i*tau/10
        ball((.486*cos(a),.099,.486*sin(a)),(.17,.106,.144),(steel,'746775','746f76')[i%3],7,4)
    for i in range(3):
        a=i*tau/3+.56
        beam((.62*cos(a),.02,.62*sin(a)),(-.075*cos(a),1.57,-.075*sin(a)),.045,cedar)
        beam((.4*cos(a),.09,.4*sin(a)),(-.392*cos(a),.154,-.392*sin(a)),.086,dark)
    ball((0,.185,0),(.328,.11,.343),'ff7f22',9,4,'glow')
    for y in [1.37,1.415]:ring((0,y,0),.079,.025,rope,'rope',n=8)
    beam((0,1.35,0),(0,1.047,0),.024,iron,'iron')
    tube([(.328*cos(i*pi/8),.716+.36*sin(i*pi/8),0) for i in range(9)],.02,iron,'iron')
    lathe((0,0,0),[(.38,.19),(.47,.317),(.59,.361),(.71,.295),(.73,.328),(.76,.328)],iron,'iron',12)
    ring((0,.749,0),.307,.028,brass,'brass')
    beam((0,.754,0),(0,.767,0),.288,coral,'wax',12)
    for j in range(6):
        a=j*2.4
        ball((.193*cos(a),.766,.19*sin(a)),(.045,.027,.041),(lime,gold,ivory)[j%3],5,3,'wax')
    beam((-.13,.782,.11),(-.545,1,.213),.026,honey)
    ball((-.122,.786,.106),(.101,.044,.07),teak,7,4,'wood')
    log((.55,.2,-.664),(1.08,.2,.45),.201)

def fence():
    for i in (-1,0,1):
        post(i*1.56,0,1.21+.054*i,.12)
        if i:grass(i*1.48,.179)
    for s in sides:
        for i in (0,1):
            y=.374+.425*i
            plank((-.045*s,y,.131),(1.721*s,y+.057*s,.131),.109,.18,grains[i+1])
            pin(s*1.552,y+.043*s,.199)
            pin(.052*s,y,.194)
        plank((0,.347,-.091),(s*1.55,.82,-.091),.076,.107,honey)
        ring((1.56*s,.954+.05*s,0),.117,.025,rope,'rope',n=8)

def crate(x,y,z,r):
    def p(a,b,c):return (x+r*a,y+r*b,z+r*c)
    for j in range(5):
        box(p(0,.5,(j-2)*.19),(r*.933,r*.924,r*.183),grains[j])
    for s in sides:
        for i in sides:
            box(p(.455*i,.5,.454*s),(.113*r,r,.113*r),honey)
            for b in [.068,.938]:pin(*p(.45*i,b,.51*s))
        for h in (.065,.938):
            box(p(0,h,s*.471),(r,.13*r,.103*r),cedar)
            box(p(s*.474,h,0),(.115*r,.13*r,.995*r),teak)
        plank(p(-.378,.14,s*.47),p(.378,.86,s*.47),r*.104,r*.132,honey)
        box(p(.275*s,.5,0),(.062*r,1.009*r,1.03*r),ink,mat='iron')
    box(p(-.19,.66,.509),(.193*r,.19*r,.087*r),ruby,mat='wax')
    pin(*p(-.19,.66,.56))

def bollard():
    lathe((0,0,0),[(0,.354),(.089,.354),(.12,.194),(.65,.152),(.741,.276),(.86,.277),(.9,.19)],iron,'iron',12)
    for y in (.126,.786):ring((0,y,0),.19 if y<.2 else .27,.025,brass,'brass')
    for j in range(4):ring((0,.211+j*.089,0),.223-j*.007,.053,rope if j%2 else honey,'rope')
    for j in range(3):ring((.587,.041,.174),.181+j*.079,.042,rope,'rope')
    tube([(0,.47,.204),(.261,.376,.17),(.434,.075,.175),(.63,.054,.373),(.9,.041,.463)],.045,honey,'rope')
    for i in range(6):
        a=i*pi/3
        beam((.293*cos(a),.072,.293*sin(a)),(.293*cos(a),.114,.293*sin(a)),.034,brass,'brass',6)

def log(a,b,r):
    beam(a,b,r,cedar,'wood',9)
    d=unit(v(b)-a)
    for p,s in ((a,-1),(b,1)):
        beam(p,v(p)+s*d*.011,r*.8,honey,'wood',9)
        beam(v(p)+s*d*.01,v(p)+s*d*.014,r*.41,teak,'wood',7)

def wood():
    for s in sides:
        for t in sides:post(s*.667,t*.325,.89,.071)
        box((0,.101,s*.31),(1.462,.155,.179),teak)
    for j in range(3):
        for k in range(5-j):
            x=(k-2+j*.5)*.232
            log((x,.282+j*.191,-.47),(x,.282+j*.191,.51+.077*sin(k*7+j)),.117)
    lathe((1.23,0,.21),[(0,.391),(.166,.309),(.52,.29)],dark,'wood')
    beam((1.23,.517,.21),(1.23,.543,.21),.269,honey)
    beam((1.86,1.04,.21),(1.133,.64,.21),.043,teak)
    beam((1.88,1.05,.21),(1.716,.96,.21),.049,teal)
    plank((1.154,.672,.21),(1.25,.52,.21),.12,.296,steel,'iron')
    grass(-.783,.2)


def barrels():
    for s in sides:
        x=.455*s
        for j in range(12):
            a=tau*j/12
            def pt(h,r,d):return (x+r*cos(a+d),h+.19,r*sin(a+d))
            loft([[pt(y,r+o,d) for d,o in [(-.256,0),(.256,0),(.256,-.046),(-.256,-.046)]]
                  for y,r in ((0,.327),(.22,.37),(.48,.398),(.75,.37),(.96,.328))],grains[j%5],'wood')
        beam((x,1.09,0),(x,1.125,0),.313,honey,'wood',12)
        for y,r in ((.26,.375),(.66,.426),(1.066,.38)):
            beam((x,y-.034,0),(x,y+.034,0),r,iron,'iron',16)
            pin(x,y,r)
        for z in (-.238,.238):
            box((x,.094,z),(.913,.194,.172),cedar)
        beam((x,1.103,.078),(x,1.168,.078),.053,teak)

def crane():
    lathe((0,0,0),[(0,.56),(.234,.51),(.315,.406),(.44,.394)],steel,'stone')
    post(0,0,3.47,.205)
    for s in sides:
        plank((0,2.74,.173*s),(2.565,3.604,.173*s),.163,.224,teak)
        plank((0,1.558,.178*s),(1.471,3.21,.178*s),.126,.173,honey)
        beam((0,3.279,.138*s),(2.431,3.593,.137*s),.032,rope,'rope')
        for x,y in [(0,2.785),(0,1.693),(1.435,3.2),(2.376,3.529)]:
            pin(x,y,.244*s)
    beam((0,.99,-.437),(0,.99,.512),.071,iron,'iron')
    for x,y,r in [(0,.99,.355),(2.378,3.505,.185)]:
        z=.305 if x==0 else 0
        ring((x,y,z),r,.054,brass,'brass','z')
        for j in range(3):
            u,w=r*cos(pi*j/3),r*sin(pi*j/3)
            beam((x-u,y-w,z),(x+u,y+w,z),.039,teak)
    tube([(-.34,.99,.305),(-.352,2.926,.305),(0,3.509,0),(2.396,3.72,0),(2.568,3.553,0),(2.568,1.738,0)],.032,honey,'rope')
    tube([(2.568,1.82,0),(2.568,1.622,0),(2.671,1.5,0),(2.627,1.389,0),(2.507,1.389,0),(2.461,1.465,0)],[.056,.06,.049,.049,.034,.009],iron,'iron')
    ring((2.567,1.798,0),.067,.028,brass,'brass')
    for j in range(3):
        y=2.241+j*.061
        ring((0,y,0),.206,.033,rope,'rope',n=9)

def fish():
    for s in sides:
        post(1.25*s,0,1.89)
        beam((1.254*s,.026,-.527),(1.25*s,1.196,0),.059,honey)
        beam((1.254*s,.026,.527),(1.25*s,1.196,0),.059,honey)
    beam((-1.454,1.56,0),(1.454,1.56,0),.068,honey)
    beam((-1.426,.553,0),(1.425,.553,0),.051,teak)
    for j in range(6):
        x=(j-2.5)*.38
        y=1.28+.086*cos(j*8)
        c=(coral,sea,steel)[j%3]
        beam((x,y,0),(x,1.589,0),.022,rope,'rope',5)
        lathe((x,y,0),[(-.58,.023),(-.457,.103),(-.33,.136),(-.171,.083),(-.106,.035),(.015,.117)],c,'wax',8)
        for s in sides:
            ball((x,y-.444,.099*s),(.033,.033,.014),ink,5,3,'wax')
        beam((x,y-.32,0),(x,y-.274,0),.137,ivory,'wax')
        ring((x,y-.064,0),.073,.019,rope,'rope',n=7)

def telescope():
    for i in range(3):
        a=tau*i/3
        x=.754*cos(a);z=.754*sin(a)
        beam((x,.016,z),(0,1.32,0),.057,teak)
        beam((x,.025,z),(.87*x,.206,.87*z),.064,iron,'iron')
        beam((x*.54,.632,z*.54),(0,.647,0),.029,brass,'brass')
    lathe((0,1.163,0),[(0,.109),(.096,.176),(.19,.126),(.31,.123)],brass,'brass')
    def pt(t):return (t,1.57+.386*t,.317*t)
    for a,b,r,c in [(-.764,-.575,.075,dark),(-.6,-.29,.102,brass),(-.32,.25,.159,ink),(.235,.792,.202,teal),(.737,.937,.244,brass),(.925,.946,.209,sea)]:
        beam(pt(a),pt(b),r,c,'brass' if c==brass else 'wax',12)
    for t,r in [(-.762,.102),(-.289,.181),(.143,.169),(.27,.216),(.834,.256)]:
        beam(pt(t),pt(t+.05),r,gold,'brass',12)
    pin(.009,1.57,.155)

def cairn():
    for i,r in enumerate((.453,.36,.235,.148)):
        ball((.044*sin(i*3.7),(.132,.355,.547,.693)[i],0),(r,r*.204+.047,r*.792),('697477','9c8176','82979b','bdb391')[i],8,5)
    beam((.069,.657,0),(.17,1.539,0),.027,cedar)
    for i,col in enumerate([coral,ruby]):
        cloth([(.165,1.49-i*.13,0),(.364,1.451-i*.116,.08),(.674,1.41-i*.043,-.03)],
              [(.15,1.365-i*.13,0),(.364,1.337-i*.116,.08),(.674,1.364-i*.043,-.03)],col)
    grass(.32,.177)
    grass(-.327,-.1)

def table():
    for s in sides:
        for t in sides:
            plank((.694*s,.021,.411*t),(.529*s,.811,.312*t),.108,.098,cedar)
        plank((.572*s,.297,-.337),(.572*s,.291,.337),.086,.09,honey)
        box((0,.714,s*.366),(1.547,.154,.103),teak)
        for t in sides:pin(.537*t,.738,.418*s)
    for j in range(6):
        box((0,.821,(j-2.5)*.19),(1.756,.082,.182),grains[j%5])
    box((-.141,.871,.018),(1.09,.018,.831),ivory,mat='cloth')
    for s in sides:
        x=-.14+.53*s
        beam((x,.913,-.423),(x,.913,.45),.056,rope,'cloth')
    for j in range(5):
        ball((-.451+.133*j,.882,.165*sin(5*j)),(.115,.011,.076),sea if j%2 else moss,6,3,'wax')
    tube([(-.47,.903,.21),(-.31,.903,.06),(-.1,.903,.117),(.114,.903,-.197)],.015,coral,'wax',5)
    for s in sides:
        beam((.064,.9,-.24+.05*s),(.173,.9,-.24-.05*s),.017,ruby,'wax')
    ring((.611,.891,.199),.112,.029,brass,'brass')
    beam((.61,.879,.199),(.617,.902,.199),.108,ink,'iron')
    beam((.553,.917,.143),(.676,.917,.263),.023,coral,'wax',6,.005)
    lathe((.619,.86,-.255),[(0,.096),(.085,.113),(.13,.065),(.184,.054)],ink,'wax')
    beam((.613,1,-.24),(.754,1.324,-.367),.014,gold,'brass')
    leaf((.666,1.138,-.292),(.842,1.508,-.466),.156,.063,sea)

def anchor():
    ring((0,1.67,0),.209,.056,brass,'brass','z')
    beam((0,.047,0),(0,1.514,0),.109,iron,'iron',10,.075)
    beam((-.532,1.291,0),(.532,1.291,0),.093,teak)
    for s in sides:
        ball((s*.532,1.291,0),(.105,.101,.099),brass,7,4,'brass')
        tube([(0,.113,0),(.28*s,.162,0),(.525*s,.297,0),(.695*s,.518,0),(.741*s,.714,0)],[.112,.106,.095,.079,.037],iron,'iron',8)
        loft([[(x*s,y,z) for x,z in [(u-w,-r),(u+w,-r),(u+w,r),(u-w,r)]] for y,u,w,r in [(.47,.65,.176,.063),(.561,.698,.161,.048),(.821,.779,.009,.011)]],steel,'iron')
        for j in range(3):
            ball((s*(.295+j*.093),.082,.039*sin(j*7)),(.185,.11,.131),moss if j%2 else steel,7,4)
    for j in range(4):ring((0,.843+.078*j,0),.109,.042,rope if j%2 else honey,'rope',n=8)
    grass(.482,.155)

def build(name):
    if name=='cargo_crate_cluster':
        crate(-.48,0,0,.953)
        crate(.49,0,.056,.836)
        crate(-.383,.958,.002,.693)
        return
    {'road_signpost':sign,'wayfarer_tent':tent,'camp_cooking_kit':cook,
     'timber_fence_set':fence,'dock_bollard_rope':bollard,'firewood_rack':wood,
     'wooden_barrel_rack':barrels,'harbor_crane_davit':crane,
     'fishing_drying_rack':fish,'telescope_overlook':telescope,
     'stone_cairn_marker':cairn,'explorer_map_table':table,'anchor_mossy_prop':anchor}[name]()

