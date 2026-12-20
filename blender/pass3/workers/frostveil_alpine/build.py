"""Frostveil • little winter shelters, woodland, ice and spa."""
from lib_cozy import *

pearl, snow, shade = '#fffef9', '#def6ff', '#a2d2f0'
iron, silver, ink = '#354563', '#b9deef', '#202f4b'
bark, cedar, honey, gold = '#553337', '#a35735', '#de9150', '#f8bd4f'
fir, teal, mint, ice = '#13616a', '#158994', '#72f8d2', '#62cefa'
red, rose, plum = '#ba3449', '#f55655', '#6a4680'
sides=(-1,1)


def shift(p,x=0,y=0,z=0):
    return (p[0]+x,p[1]+y,p[2]+z)


def radial(p,a,r,h=0):
    return shift(p,r*cos(a),h,r*sin(a))


def lash(p,r):
    for j in range(3):
        ring(shift(p,y=j*.032),r,.017,honey if j!=1 else gold,'rope','y',8)


def lamp(p,hue='#ffbc58'):
    lathe(p,[(-.197,.074),(-.167,.141),(-.116,.144),(-.094,.098)],iron,'iron',8)
    lathe(p,[(-.113,.104),(-.041,.128),(.092,.106),(.117,.077)],hue,'glow',8)
    lathe(p,[(.093,.166),(.114,.172),(.178,.08),(.207,.049)],iron,'iron',8)
    ring(shift(p,y=.234),.058,.012,gold,'brass','z',9)
    for j in range(4):
        a = j*pi/2+.785
        beam(radial(p,a,.143,-.151),radial(p,a,.111,.121),.012,gold,'brass',5)


def bough(p,a,reach,drop,w,h,c,sapling):
    # Rounded branch envelopes lofted along a sagging, slightly upturned spine.
    for cap in (False,True):
        rows=[]
        for t in ((0,.32,.68,.932,1) if sapling else (0,.202,.415,.641,.823,.952,1)):
            r=(.112+.882*t) if cap else t
            frac=sin(.453+2.64*t)**.56
            centre=radial(p,a,reach*r,-drop*(.48*r+.62*r*r)+h*(.86 if cap else 0)*frac)
            width=w*frac*(.876 if cap else 1)
            thick=h*frac*(.59 if cap else 1)
            rows.append([radial(centre,a+pi/2,width*cos(k*tau/7),thick*sin(k*tau/7)) for k in range(7)])
        loft(rows,snow if cap else c,'leaf')


def spruce(small):
    h=2.72 if small else 7.5
    lathe((0,0,0),[(0,.053*h),(.132*h,.038*h),(.76*h,.019*h),(.955*h,.008*h)],bark,'wood',8)
    for i in range(5):
        a=i*2.4
        beam((0,.109*h,0),radial((0,0,0),a,.091*h,.012*h),.026*h,cedar,'wood',6,.011*h)
    tiers=(6,5,4,3) if small else (8,7,7,6,5,4)
    for j,n in enumerate(tiers):
        t=j/(len(tiers)-1)
        for i in range(n):
            a=i*tau/n+2.414*j
            reach=h*(.333-.235*t)*(.976+.079*cos(3*i+5*j))
            p=(0,h*(.38+t*.564+.009*sin(i*7.8)),0)
            bough(p,a,reach,h*(.211-.159*t),reach*(.515+.132*t),h*(.061-.028*t),
                  (fir,'#167875',teal,'#29948e')[(i+2*j)%4],small)
    ball((0,h*.952,0),(.046*h,.053*h,.045*h),pearl,8,5,'leaf')


def spring():
    # Sheltered mineral pool with submerged lip and a polished bamboo aqueduct.
    lathe((0,0,0),[(0,2.22),(.206,2.287),(.241,2.166)],'#526e80','stone',32)
    lathe((0,0,0),[(.22,2.144),(.32,2.116)],'#4dded2','wax',32)
    for j in range(17):
        a=j*tau/17
        h=.305+.063*cos(j*3.4)+.143*max(0,-sin(a))
        p=radial((0,.227,0),a,2.137+.083*cos(j*15.76))
        ball(p,(.485,h,.527),('#5b7792','#688393','#455570','#71829b')[j%4],8,5)
        if j%3!=1:
            ball(shift(p,y=h*.792),(.434,.139,.467),pearl,8,5)
        if j%2:
            ball(radial(p,a+pi,.328,.146),(.262,.102,.206),'#51826b',7,4,'leaf')
    for j in range(6):
        p=radial((0,.313,0),j*2.4,1.318)
        ball(p,(.116,.013,.071),('#f7998d','#fff5c5')[j%2],7,3,'wax')
    x=-.887
    for d in sides:
        p=(x+d*.133,0,-2.053)
        beam(p,shift(p,y=1.524),.094,'#86a052')
        for y in (.784,1.093,1.33):
            ring(shift(p,y=y),.096,.015,'#c8c673','wood','y',7)
        lash(shift(p,y=1.199),.105)
    a,b=(x,1.443,-2.49),(x,1.081,-1.153)
    beam(a,b,.113,'#b7b95f')
    beam(b,shift(b,y=-.004,z=.012),.082,bark)
    tube([shift(b,z=.014),shift(b,y=-.047,z=.13),shift(b,y=-.202,z=.241),
          shift(b,y=-.51,z=.33),shift(b,y=-.779,z=.35)],[.048,.046,.038,.047,.061],'#9ffff1','wax',8)
    for r in (.175,.282):
        ring((x,.321,-.801),r,.012,snow,'wax','y',15)


def chimes():
    for d in sides:
        x=d*1.113
        beam((x,0,0),(x,2.661,0),.094,bark)
        lathe((x,0,0),[(0,.222),(.141,.204),(.148,.161),(.384,.137)],iron,'stone',7)
        beam((x,1.989,0),(x-d*.436,2.414,0),.061,honey)
        lash((x,2.16,0),.104)
        ball((x,2.655,0),(.142,.074,.141),snow,7,4)
        # Long silk streamers anchored at the pole caps.
        for j in range(2):
            pts=[(x+d*(.067+k*.065+.129*sin(k*.7+j)),2.43-k*(.23-.039*j),.073+.117*cos(k+j)) for k in range(7)]
            cloth([shift(p,x=-.076) for p in pts],[shift(p,x=.076) for p in pts],(teal,mint)[j])
    rail=[(j*.364,2.433+.015*j*j,0) for j in range(-4,5)]
    tube(rail,.097,cedar,'wood',8)
    tube([shift(p,y=.081) for p in rail],.078,snow,'stone',7)
    for j in (-3,-2,-1,1,2,3):
        p=(j*.279,2.412,0)
        a=shift(p,y=-.162-.042*abs(j))
        b=shift(a,y=-.864+.149*abs(j))
        beam(p,a,.011,gold,'rope',5)
        beam(a,b,.043,silver,'iron',8)
        ball(a,(.058,.045,.058),gold,6,4,'brass')
        lathe(b,[(-.071,.089),(-.045,.078),(.052,.046)],silver,'iron',8)
        beam(b,shift(b,y=-.139),.01,gold,'rope',5)
        cloth([shift(b,-.055,-.126),shift(b,.055,-.126)],
              [shift(b,-.041,-.377,.073),shift(b,.072,-.414,.073)],(rose,mint,ice)[j%3])
    lamp((0,2.12,0),mint)
    tube([(0,1.94,0),(0,1.419,0)],.012,gold,'rope',5)
    ball((0,1.408,0),(.084,.139,.084),mint,7,5,'wax')


def sled():
    for d in sides:
        x=d*.354
        runners=[(x,.115,-1.019),(x,.048,-.772),(x,.048,.528),(x,.131,.889),
                 (x,.286,1.079),(x,.477,1.114),(x,.565,.973),(x,.51,.883)]
        tube(runners,.046,iron,'iron',7)
        tube([shift(p,y=.069) for p in runners],.051,cedar,'wood',7)
        for z in (-.641,.551):
            beam((x,.107,z),(x,.406,z),.049,bark)
        tube([(x,.375,-.659),(x,.75,-.785),(x,.986,-.852)],.043,honey)
        beam((x,.462,-.663),(x,.454,.736),.039,honey)
    for j in range(7):
        box(((j-3)*.117,.409,-.079),(.11,.071,1.624),honey if j%2 else cedar,bevel=.014)
    beam((-.387,.976,-.852),(.387,.976,-.852),.061,cedar)
    for j in range(3):
        box((0,.526+j*.137,-.278),(.656,.154,.672),(teal,pearl,red)[j],mat='cloth',bevel=.077)
    for d in sides:
        x=d*.169
        tube([(x,.407,-.631),(x,.894,-.616),(x,.894,.064),(x,.416,.075)],.021,bark,'rope',6)
    beam((0,.424,-.79),(0,1.288,-.79),.049,bark)
    lamp((0,1.48,-.79))
    # Creel, coiled rope and arcing fishing rod.
    lathe((0,.442,.365),[(0,.211),(.276,.249),(.292,.205)],'#bd7c42','wood',11)
    for y in (.485,.556,.623,.705):
        ring((0,y,.365),.208+(y-.45)*.146,.024,sandcolor(y),'rope','y',10)
    tube([(.211,.487,.325),(.354,.752,.401),(.574,1.037,.528),(.811,1.221,.622),(1.121,1.304,.781)],
         [.033,.024,.018,.015,.011],honey)
    beam((1.121,1.304,.781),(1.121,.889,.781),.006,silver,'iron',4)
    ball((1.121,.887,.781),(.046,.072,.046),red,7,5,'wax')
    tube([(-.354,.489,.902),(0,.301,1.426),(.354,.489,.902)],.025,gold,'rope',6)


def sandcolor(y):
    return gold if y<.5 or y>.7 else honey


def crystal(p,r,h,c,angle):
    rows=[]
    for t,w in ((0,.88),(.173,1),(.76,.91),(.966,.285),(1,.09)):
        q=radial(p,angle,.332*h*t,t*h)
        rows.append([radial(q,j*pi/3,r*w) for j in range(6)])
    loft(rows,c,'wax')


def gems():
    ball((0,.125,0),(.747,.186,.596),shade,10,5)
    for i in range(9):
        a=i*2.4
        p=radial((0,.155,0),a,.069*i)
        crystal(p,.178-.009*i,1.586-.131*i,(ice,'#8d96f7',mint,'#29a7dc')[i%4],a)
        if i>3:
            ball(shift(p,y=.058),(.202,.136,.199),snow,7,4)
    for i in range(6):
        p=radial((0,.209,0),pi*i/3,.357)
        crystal(p,.067,.483,pearl,i*1.048)


def snowman():
    ball((0,.464,0),(.567,.529,.54),snow,16,10)
    ball((0,1.015,0),(.432,.424,.431),pearl,14,9)
    for j in range(3):
        ball((.019*sin(3*j),.742-j*.174,.451+.053*j),(.039,.039,.04),ink,7,4)
    for d in sides:
        ball((d*.157,1.067,.399),(.041,.061,.031),ink,9,5)
        ball((d*.157+.01,1.087,.424),(.013,.017,.01),pearl,6,4,'wax')
        ball((d*.241,.963,.356),(.048,.024,.021),'#ff9581',8,4,'wax')
        tube([(d*.348,.618,0),(d*.731,.847,.066),(d*.812,1.011,.059),(d*.931,1.091,.121)],
             [.053,.036,.023,.018],cedar)
        beam((d*.727,.837,.066),(d*.947,.866,.034),.032,bark,'wood',6,.014)
        ball((d*.816,.981,.058),(.099,.127,.098),red,7,5,'cloth')
        ring((d*.761,.902,.061),.093,.024,snow,'cloth','y',8)
    tube([(-.127,.958,.407),(-.064,.923,.419),(0,.914,.425),(.073,.93,.415),(.126,.961,.405)],.011,bark,'wood',6)
    tube([(0,1.015,.403),(.065,1.021,.548),(.17,1.047,.661)],[.071,.042,.011],'#ff811a','wax',8)
    for j in range(3):
        ring((0,.786+.054*j,0),.389-.014*j,.055,(red,gold,rose)[j],'cloth','y',20)
    tube([(.182,.831,.328),(.203,.667,.485),(.251,.431,.521),(.392,.345,.568)],
         [.089,.095,.089,.073],red,'cloth',8)
    for j in range(5):
        p=(.36+.017*j,.322,.556+.014*j)
        beam(p,shift(p,.065,-.114,.036),.017,gold,'cloth',5)
    lathe((0,1.217,0),[(0,.393),(.132,.361),(.237,.24),(.268,.096)],teal,'cloth',14)
    for j in range(2):
        ring((0,1.217+j*.066,0),.393-.016*j,.051,(fir,mint)[j],'cloth','y',18)
    for j in range(14):
        a=j*tau/14
        tube([radial((0,1.28,0),a,.365),radial((0,1.355,0),a,.356),
              radial((0,1.47,0),a,.147)],.017,fir,'cloth',5)
    ball((0,1.548,0),(.119,.127,.12),pearl,10,6,'cloth')


def shelter():
    # Log lean-to with full-depth stacked shingle roof, open hearth-side bunk.
    for d in sides:
        x=1.474*d
        for z in (-.936,.936):
            beam((x,0,z),(x,2.034,z),.127,bark)
            lash((x,1.564,z),.129)
            beam((x,1.45,z),(x-.453*d,1.935,z),.073,honey)
            ball((x,.091,z),(.283,.191,.239),shade)
        for j in range(7):
            y=.245+.22*j
            beam((x,y,-1.133),(x,y,1.117),.119,(cedar,honey)[j%2])
            beam((x,y,1.102),(x,y,1.133),.094,'#efb76b')
        beam((x,1.867,-1.293),(x,1.867,1.29),.114,cedar)
        for z in (-1.286,1.286):
            tube([(0,2.984,z),(d*.798,2.38,z),(d*1.372,1.998,z),(d*1.936,1.781,z)],
                 .132,bark,'wood',8)
        for j in range(12):
            z=(j-5.5)*.226
            s=.041*sin(3.2*j)
            plank((0,3.003,z),(d*1.293,2.083,z),.226,.154,(teal,fir)[j%2])
            plank((d*1.184,2.123,z),(d*(1.991+s),1.793,z),.226,.159,(teal,fir)[j%2])
            tube([(0,3.081,z),(d*1.221,2.236,z),(d*1.945,1.936,z),(d*2.011,1.917,z)],
                 [.168,.153,.163,.076],pearl,'stone',7)
        for i in range(4):
            p=(d*(1.123+.207*i),2.11-i*.083,1.351)
            beam(p,shift(p,y=-.19-.134*cos(i+1)),.044,ice,'wax',6,.007)
    for j in range(10):
        w=min(1.604,(2.856-.219*j)*1.471)
        beam((-w,.247+j*.219,-.957),(w,.247+j*.219,-.957),.118,cedar if j%3 else honey)
    for j in range(12):
        box(((j-5.5)*.248,.114,0),(.242,.182,2.278),(cedar,honey)[j%2])
    box((0,.294,-.352),(2.565,.196,.963),snow,mat='cloth',bevel=.096)
    box((-.671,.411,-.353),(.822,.069,.906),red,mat='cloth')
    for x in (-.979,-.859,-.493,-.366):
        box((x,.443,-.353),(.039,.018,.908),gold,mat='cloth')
    ball((.869,.503,-.483),(.321,.189,.338),teal,10,5,'cloth')
    beam((-1.642,1.927,1.019),(1.642,1.927,1.019),.12,cedar)
    ring((0,2.178,1.154),.264,.079,fir,'leaf','z',16)
    for j in range(11):
        a=tau*j/11
        ball((.26*cos(a),2.178+.26*sin(a),1.212),(.056,.055,.053),red if j%3 else gold,6,4,'wax')


def reeds():
    ball((0,.063,0),(.535,.095,.369),shade,9,5)
    for j in range(8):
        a=j*2.4
        p=radial((0,.092,0),a,.107+.039*j)
        q=radial(p,a,.133,.659+.212*cos(j*8.36))
        beam(p,q,.013,honey,'wood',5)
        ball(q,(.051,.141,.051),cedar,7,5,'wood')
        ball(shift(q,y=.112),(.061,.052,.061),snow,6,4)
        for d in sides:
            leaf(p,radial(p,a+.614*d,.284,.254+d*.123),.094,.194,(fir,teal)[j%2],'leaf',4)


def arch():
    for d in sides:
        for j in range(6):
            t=j*pi/12
            x=d*1.563*cos(t)
            y=.315+2.951*sin(t)
            p=(x,y,0)
            q=(d*1.563*cos(t+pi/12),.315+2.951*sin(t+pi/12),0)
            beam(p,q,.309,(ice,shade,'#73aee6')[j%3],'wax',7,.337)
            ball(p,(.324,.369,.343),shade,8,5,'wax')
            if j>=2:
                ball(shift(p,y=.267),(.441,.188,.369),pearl,8,5)
                h=.244+.316*abs(cos(5*j))
                beam(shift(p,y=-.121,z=.27),shift(p,y=-h,z=.271),.069,shade,'wax',6,.007)
        for j in range(6):
            p=radial((d*1.573,.081,0),j*1.047,.306)
            crystal(p,.194,.546+.314*sin(5*j),mint if j%2 else ice,j*1.047)
        ball((d*1.613,.12,0),(.641,.206,.558),pearl,9,5)
    ball((0,3.54,0),(.579,.176,.401),pearl,10,5)
    beam((0,3.224,0),(0,2.914,0),.026,iron,'iron',6)
    lamp((0,2.712,0),mint)


def towels():
    for d in sides:
        x=.812*d
        beam((x,0,0),(x,1.541,0),.063,cedar)
        beam((x,.058,-.316),(x,.058,.316),.061,honey)
        lash((x,1.211,0),.066)
        ball((x,1.54,0),(.083,.061,.081),snow,6,4)
    beam((-.978,1.367,0),(.978,1.367,0),.056,honey)
    for j in range(3):
        x=(j-1)*.49
        prev=None
        for y,z in ((.717,-.114),(1.354,-.073),(1.442,0),(1.345,.082),(.751,.091),(.68,.11),(.579,.13)):
            row=[(x+.049*(k-4),y+j*.017 if y<1 else y,z+.017*cos(k*2.5)) for k in range(9)]
            if prev:
                cloth(prev,row,gold if y==.68 else (teal,pearl,rose)[j])
            prev=row
    for j in range(4):
        box((0,.263,.174*j-.244),(1.696,.069,.164),cedar)
    for j in range(4):
        a=(-.561+.331*j,.421,0)
        beam(shift(a,z=-.223),shift(a,z=.215),.129,(snow,red,mint,pearl)[j],'cloth',10)
        ring(shift(a,z=.213),.073,.014,shade if j%2 else teal,'cloth','z',8)


def build(name):
    if name in ('snow_spruce_lush','frost_pine_sapling'):
        spruce(name=='frost_pine_sapling')
    else:
        makers={'hotspring_rock_rim':spring,'aurora_chime_stand':chimes,'snow_sled_camp':sled,
                'ice_crystal_cluster':gems,'cozy_snowman':snowman,'alpine_log_shelter':shelter,
                'frozen_pond_reed':reeds,'lantern_ice_arch':arch,'thermal_towel_rack':towels}
        makers[name]()

