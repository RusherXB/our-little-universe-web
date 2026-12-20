"""Haven's honey festival and the hill orchards. Metres, Y-up, +Z front."""
from lib_cozy import *

dark,oak,cedar,wheat,cream='663633','a45b35','d18443','efba66','fff0c5'
iron,gold,mint,teal,peach='364353','ffb334','67d9bd','167e83','ff9866'
ruby,rose,lilac,blue='d23347','fc718b','c97eff','7652b7'
fern,lime,moss='518c49','a0d44d','346e51'
slate,sand,stone,water='667481','e0c897','a9aca2','5cded8'
sides=(-1,1)
def polar(x,y,z,r,a):
    return x+r*cos(a),y,z+r*sin(a)


def wheel(x,y,z,r,large=False):
    count=12 if large else 8
    # Solid lap-jointed rims and iron tyres flank the mill buckets.
    for dz in ([-.255,.255] if large else [0]):
        depth=z+dz
        ring((x,y,depth),.91*r,.065*r,oak,'wood','z',2*count)
        ring((x,y,depth),.965*r,.024*r,iron,'iron','z',2*count)
        for i in range(count):
            a=i*tau/count
            rim=(x+.91*r*cos(a),y+.91*r*sin(a),depth)
            beam((x,y,depth),rim,r*.047,cedar if i%2==0 else wheat,n=6,r2=.032*r)
            if large:
                beam((rim[0],rim[1],depth-.102),(rim[0],rim[1],depth+.102),.045,gold,'brass',6)
    if large:
        for i in range(count*2):
            a=(i+.5)*tau/(count*2)
            u,w=x+r*.932*cos(a),y+r*.932*sin(a)
            plank((u,w,z-.35),(u,w,z+.35),r*.16,.077,[cedar,oak,wheat][i%3],roll=a)
    width=.44 if large else .081
    beam((x,y,z-width),(x,y,z+width),r*.16,dark,n=10)
    for k in sides:
        beam((x,y,z+k*width*.82),(x,y,z+k*width*1.1),r*.13,iron,'iron',10)
        ball((x,y,z+k*width*1.1),(.08*r,.08*r,.046*r),gold,8,4,'brass')


def mill():
    # A raised tailrace, shingled mill house and open sluice.
    for i in range(10):
        a=tau*i/10
        ball((1.72*cos(a),.19,.55+.67*sin(a)),(.47,.19,.28),[slate,stone,sand][i%3],7,4)
    lathe((0,0,.55),[(.01,1),(.17,1)],water,'wax',14)
    for k in range(3):
        for i in range(6):
            box(((i-2.5)*.615,.178+.349*k,-.815),(.615,.36,1.69),[slate,stone,sand,stone][(k+i)%4],.015*sin(i+k),'stone')
    for i in range(9):
        box((0,1.18+i*.256,-.815),(3.39,.26,1.61),[oak,cedar,cedar][i%3])
    for s in sides:
        for z in (-1.62,-.015):
            box((s*1.605,2.235,z),(.18,2.57,.18),dark)
        for i in range(3):
            box((s*1.724,2.16,-.81+(i-1)*.295),(.06,1,.26),wheat,mat='wax')
        for h in (1.64,2.15,2.68):
            box((s*1.751,h,-.815),(.1,.082,1.02),dark)
        for z in (-1.67,.038):
            plank((s*1.91,3.32,z),(0,4.58,z),.176,.19,dark)
        for j in range(5):
            u=j*.40
            for i in range(7):
                z=(i-3)*.332-.82
                plank((s*u,4.657-.62*u,z),(s*(u+.47),4.362-.62*u,z),.335,.102,[teal,'409987','257675'][(j+2*i)%3])
    for j in range(5):
        box((0,3.56+j*.202,-.81),(2.95-.635*j,.209,1.61),wheat)
    beam((0,4.65,-2.13),(0,4.65,.46),.125,cedar)
    for z in (-1.636,.005):
        ring((0,3.85,z),.28,.055,dark,'wood','z')
        beam((0,3.85,z-.025),(0,3.85,z+.025),.255,mint,'wax',12)
        box((0,3.85,z),(.058,.52,.084),dark)
    for z in (.19,.91):
        box((-1.64,3.055,z),(1.71,.23,.085),oak)
    box((-1.64,2.979,.55),(1.71,.11,.72),cedar)
    box((-1.64,3.055,.55),(1.71,.052,.654),water,mat='wax')
    for z in (.25,.85):
        beam((-2.27,0,z),(-2.27,3.03,z),.10,oak)
        for y in (.3,2.7):ring((-2.27,y,z),.1,.021,iron)
    beam((0,1.6,-.07),(0,1.6,.55),.16,dark)
    for i in range(9):
        a=i*.95
        ball((1.75*cos(a),.336,.57+.66*sin(a)),(.26,.108,.235),fern if i%2 else lime,7,4,'leaf')
    moving('Wheel',(0,1.6,.55))
    wheel(0,1.6,.55,1.46,True)
    moving()


def fountain():
    lathe((0,0,0),[(0,1.27),(.1,1.32),(.17,1.24),(.36,1.3),(.44,1.35),(.49,1.29),(.49,1.19),(.39,1.172)],stone,n=24)
    for i in range(16):
        a=i*tau/16
        box(polar(0,.418,0,1.27,a),(.24,.154,.475),[sand,stone,'cac2ae'][i%3],-a,'stone')
        if i%4==1:ball(polar(0,.16,0,1.31,a),(.215,.126,.219),fern,7,4,'leaf')
    lathe((0,0,0),[(.362,1.18),(.399,1.18)],water,'wax',24)
    lathe((0,0,0),[(.38,.42),(.54,.31),(.61,.206),(.79,.156),(.91,.36),(1,.62),(1.09,.675),(1.11,.61),(1.06,.56)],sand,n=16)
    for y,r in ((.55,.304),(.816,.222),(1.047,.655),(1.25,.106)):
        ring((0,y,0),r,.032,gold,'brass',n=16)
    beam((0,1.04,0),(0,1.09,0),.578,water,'wax',16)
    lathe((0,0,0),[(1,.218),(1.17,.21),(1.26,.089),(1.44,.142)],teal,'wax')
    for i in range(7):
        a=i*tau/7
        leaf(polar(0,1.32,0,.081,a),polar(0,1.47,0,.255,a),.167,.031,gold,'brass',3)
    ball((0,1.46,0),(.13,.081,.13),water,8,4,'wax')


def bloom(x,y,z,h,i):
    top=(x+.099*sin(i*5),y+h,z+.078*cos(i*3))
    beam((x,y,z),top,.015,fern,'leaf',5)
    a=i*2.375
    leaf((x,y+.3*h,z),polar(x,y+.54*h,z,.18,a),.087,.044,lime,'leaf',3)
    u,w,d=top
    if i%4==3:
        for j in range(4):
            ball((u,w+.047*j,d),(.063-.009*j,.056,.063-.009*j),[blue,lilac][j%2],5,3,'leaf')
    elif i%4==1:
        lathe(top,[(-.08,.025),(-.04,.07),(.074,.077),(.11,.065)],rose,'leaf',7)
        for j in range(3):
            ball(polar(u,w+.075,d,.043,j*tau/3),(.036,.05,.038),ruby,5,3,'leaf')
    else:
        sunflower=i%4==0
        r=.117 if sunflower else .071
        for j in range(8 if sunflower else 6):
            t=j*tau/(8 if sunflower else 6)
            ball((u+r*cos(t),w+.81*r*sin(t),d-.57*r*sin(t)),(r*.52,r*.51,r*.44),gold if sunflower else cream,5,3,'leaf')
        ball((u,w+.013,d+.032),(r*.84,r*.74,r*.68),dark if sunflower else gold,6,4,'leaf')


def cart():
    for s in sides:
        wheel(0,.459,s*.63,.46)
        for j in range(3):
            box((0,.79+.122*j,s*.473),(1.62,.12,.077),teal if j%2 else mint)
        for i in sides:
            box((i*.766,.934,s*.481),(.088,.506,.098),oak)
            ball((i*.766,1.044,s*.535),(.032,.032,.019),gold,6,3,'brass')
        for j in range(3):
            box((s*.772,.79+.122*j,0),(.084,.12,.921),cedar)
        beam((-.58,.684,s*.312),(1.63,.475,s*.312),.052,oak)
        beam((1.52,.49,s*.312),(1.72,.465,s*.312),.061,dark)
        beam((.662,0,s*.289),(.595,.648,s*.289),.044,oak)
    box((0,.677,0),(1.64,.115,1.02),cedar)
    for s in sides:beam((0,.45,.399*s),(0,.677,.399*s),.084,dark)
    beam((0,.46,-.63),(0,.46,.63),.072,iron,'iron')
    box((0,1.054,0),(1.48,.149,.91),moss,mat='soil')
    for i in range(18):
        bloom((i%6-2.5)*.238,1.095,(i//6-1)*.26,.24+.15*sin(i)**2,i)


def posts(span,h):
    for s in sides:
        x=s*span
        lathe((x,0,0),[(0,.176),(.19,.16),(.27,.112)],stone)
        beam((x,.19,0),(x,h+.06,0),.092,oak,r2=.073)
        for y in (.31,h-.25,h):
            ring((x,y,0),.085,.02,wheat,'rope',n=8)
        ball((x,h+.114,0),(.115,.13,.115),gold,8,4,'brass')


def garland(sky=False):
    span,h=(2,3.27) if sky else (2.66,3.07)
    posts(span,h)
    def point(t):return t*span,h-.49*(1-t*t),.048*cos(t*4)
    tube([point(i/12) for i in range(-12,13)],.021,dark,'rope',6)
    for i in range(-2 if sky else -6,3 if sky else 7):
        t=i*(.387 if sky else .148)
        x,y,z=point(t)
        if sky:
            y-=.32+.083*cos(3*i)
            beam((x,y,z),point(t),.012,oak,'rope',5)
            lathe((x,y,z),[(-.213,.136),(-.149,.188),(.103,.192),(.194,.145)],[peach,'ffdb87','fa9278'][i%3],'glow')
            for j in (-.205,.193):
                ring((x,y+j,z),.141,.023,teal,'wood',n=10)
            beam((x,y-.21,z),(x,y-.363,z),.012,gold,'rope',6,.039)
            ball((x,y-.388,z),(.046,.067,.046),ruby,6,4,'cloth')
        else:
            edge=[point(t+q*.063) for q in sides]
            cloth(edge,[(x+.053+.016*q,y-.423+.06*sin(i),z+.083) for q in sides],
                  [rose,gold,teal,cream,blue][i%5])
            ball((x,y-.108,z+.026),(.046,.046,.017),wheat,5,3,'cloth')

def apiary():
    for i in range(4):
        box((0,.632,(i-1.5)*.212),(2.15,.098,.209),[oak,cedar][i%2])
    for s in sides:
        x=s*.486
        for k in sides:
            beam((s*.89,0,k*.33),(s*.812,.633,k*.299),.062,oak)
        beam((s*.882,.123,.323),(s*.156,.625,.323),.046,dark)
        lathe((x,.676,0),[(0,.34),(.12,.354),(.44,.31),(.62,.239),(.74,.116),(.76,.04)],wheat,'rope',12)
        for i,r in enumerate((.342,.351,.348,.339,.32,.29,.245,.182,.094)):
            ring((x,.705+.088*i,0),r,.042,[wheat,'eb9b32','f9c858'][i%3],'rope',n=12)
        ball((x,.821,.388),(.074,.08,.043),dark,8,4,'wood')
        box((x,.748,.424),(.23,.043,.13),teal)
        ring((x,1.504,0),.073,.023,oak,'rope','z',9)



def wisteria():
    posts(1.28,2.72)
    for s in sides:
        for z in (-.29,.29):
            beam((s*1.28,0,z),(s*1.28,2.5,z),.089,oak)
            beam((s*1.28,1.88,z),(s*.65,2.735,z),.062,cedar)
            tube([(s*1.55,2.445,z),(s*1.25,2.509,z),(s*.662,2.733,z),(0,2.816,z)],.097,dark)
        for j in range(6):
            y=.222+j*.341
            beam((s*1.28,y,-.29),(s*1.28,y,.29),.037,cedar)
        tube([(s*1.28+.119*sin(j),.056+j*.192,.287+.113*cos(j)) for j in range(14)],.042,moss,'leaf',5)
        for j in range(9):
            x=s*1.28;y=.314+j*.241
            leaf((x,y,.343),(x+.221*sin(4*j+1),y+.125,.61),.162,.07,fern if j%2 else lime,'leaf',3)
    for j in range(-5,6):
        x=j*.272;y=2.89-.215*x*x
        beam((x,y,-.548),(x,y,.548),.059,cedar)
        for s in sides:
            z=s*.381
            ball((x,y,z),(.268,.139,.354),[moss,fern,lime][j%3],7,4,'leaf')
            if (j+s)%4==0:continue
            for i in range(4+int(abs(x)*2)):
                r=.123-i*.014
                ball((x+.053*sin(i+2*j),y-i*.101,z+.137*s),(r,r*1.16,r),[blue,'a260db',lilac,'f29ad8'][min(3,i)],6,4,'leaf')


def jars():
    for j,(x,h,z) in enumerate([(-.386,1.52,-.18),(.08,1.85,-.19),(.41,1.26,.23)]):
        beam((x,0,z),(x,h,z),.048,oak,n=7)
        tube([(x-.18,h-.19,z),(x-.156,h-.052,z),(x,h,z),(x+.20,h-.05,z)],.026,iron,'iron',6)
        x-=.18;y=h-.376
        lathe((x,y,z),[(-.152,.11),(-.128,.142),(.083,.14),(.138,.099),(.177,.103)],['ffae50','ffe093','ffbb73'][j],'glow')
        ring((x,y+.159,z),.103,.024,dark,'wood',n=9)
        ring((x,y-.135,z),.122,.021,teal,'wood',n=9)
        for k in range(8):
            ball(polar(x,y-.071+.018*k,z,.143,.777*k),(.022,.022,.022),cream,5,3,'glow')
    for i in range(8):
        leaf((0,.011,0),polar(0,.135,0,.64,i*tau/8),.196,.181,lime if i%2 else fern,'leaf',4)


def scarecrow():
    beam((0,0,0),(0,1.719,0),.072,dark)
    beam((-.949,1.33,0),(.904,1.433,0),.052,cedar)
    lathe((0,0,0),[(.695,.32),(.842,.264),(1.215,.298),(1.364,.241),(1.429,.105)],teal,'cloth')
    for s in sides:
        tube([(0,1.336,0),(.28*s,1.339,0),(.504*s,1.303,0),(.706*s,1.296+.063*s,0)],[.163,.168,.139,.154],teal,'cloth')
        beam((.61*s,1.3+.042*s,0),(.719*s,1.295+.063*s,0),.159,cream,'cloth')
        for j in range(8):
            beam((s*.71,1.29+.063*s,0),(s*(.925+.043*sin(j)),1.161+.063*s+j*.044,.09*sin(2*j)),.023,wheat,'rope',5,.013)
    for i in range(14):
        a=i*tau/14
        beam(polar(0,.82,0,.24,a),polar(0,.522+.031*sin(i*7),0,.363,a),.039,wheat,'rope',5,.014)
    for y in (.916,.956):ring((0,y,0),.281,.018,wheat,'rope')
    for y in (1.045,1.161,1.277):ball((0,y,.29),(.038,.038,.017),gold,7,4,'brass')
    ball((0,1.665,0),(.314,.303,.299),cream,12,8,'cloth')
    ring((0,1.439,0),.211,.08,ruby,'cloth')
    leaf((.143,1.44,.134),(.623,1.07,.27),.195,.057,rose,'cloth')
    for s in sides:
        ball((.105*s,1.693,.277),(.035,.041,.022),iron,7,4,'wax')
        ball((.144*s,1.625,.259),(.042,.021,.015),rose,6,4,'cloth')
    beam((0,1.647,.283),(0,1.622,.39),.039,peach,n=7,r2=.006)
    tube([(.113*i,1.574+.042*i*i,.282-.021*i*i) for i in (-1,-.5,0,.5,1)],.011,dark,'rope',5)
    lathe((0,1.841,0),[(-.05,.484),(0,.48),(.025,.249),(.184,.234),(.23,.143)],wheat,'rope',16)
    ring((0,1.913,0),.237,.04,ruby,'cloth')
    for j in range(6):
        ball((.212+.066*cos(j*tau/6),1.937+.066*sin(j*tau/6),.183),(.045,.05,.03),gold,6,3,'cloth')
    ball((.212,1.937,.203),(.054,.056,.029),dark,6,4,'cloth')


def berries():
    for j in range(7):
        a=j*2.4
        x,y,z=polar(0,.369+.037*j,0,.413 if j<6 else 0,a)
        ball((x,y,z),(.445,.377,.396),[moss,fern,'75ae48',lime][j%4],8,5,'leaf')
        for i in range(3):
            leaf((x,y+.185,z),polar(x,y+.277,z,.409,a+2*i),.18,.128,lime,'leaf',3)
        for k in range(4):
            b=a+.23*sin(k*3)
            p=polar(x,y+.205+.047*sin(k*2),z,.34+.042*cos(k*2),b+.294*k)
            ball(p,(.083,.084,.078),[ruby,rose,'a92a55'][k%3],6,4,'wax')


def basket(x,y,z,r):
    lathe((x,y,z),[(0,.72*r),(.57*r,.949*r),(.791*r,r)],oak,'rope',12)
    for j in range(5):
        ring((x,y+r*(.086+.166*j),z),r*(.77+.052*j),r*.076,wheat if j%2 else cedar,'rope',n=8)
    tube([(x+.941*r*cos(a*pi/10),y+.734*r+.92*r*sin(a*pi/10),z) for a in range(11)],r*.068,oak,'rope',6)


def picnic():
    for j in range(9):
        x=(j-4)*.236
        box((x,.022,0),(.239,.041,1.61),[rose,cream,ruby][j%3],mat='cloth')
        for s in sides:
            beam((x,.023,s*.786),(x+.015,.023,s*.892),.014,wheat,'rope',5)
    for z in (-.679,-.636,.636,.679):
        box((0,.045,z),(2.119,.009,.027),gold,mat='cloth')
    basket(-.628,.041,-.361,.314)
    for s in sides:
        ball((s*.683,.136,.371),(.311,.128,.291),[mint,peach][s==1],10,6,'cloth')
        ball((s*.683,.263,.371),(.04,.022,.04),cream,6,3,'cloth')
        x=s*.251
        lathe((x,.041,.31),[(0,.047),(.028,.078),(.143,.084)],cream,'wax')
        ring((x,.175,.31),.082,.011,teal,'wax',n=9)
        beam((x,.173,.31),(x,.181,.31),.074,oak,'wax')
        ring((x+s*.094,.121,.31),.042,.014,teal,'wax','z',8)
    lathe((0,.041,-.135),[(0,.123),(.146,.215),(.253,.151),(.267,.124)],teal,'wax',12)
    ring((0,.305,-.135),.129,.017,gold,'brass')
    ring((-.212,.175,-.135),.122,.027,teal,'wax','z')
    tube([(.139,.167,-.135),(.275,.218,-.135),(.319,.324,-.135),(.375,.345,-.135)],[.082,.054,.029,.04],teal,'wax')
    ball((0,.318,-.135),(.14,.051,.14),mint,8,4,'wax')
    ball((0,.388,-.135),(.047,.04,.047),gold,7,4,'brass')


def birdhouse():
    beam((0,0,0),(0,1.787,0),.085,oak,n=8)
    for s in sides:
        beam((0,1.316,0),(.293*s,1.612,0),.049,cedar)
        for j in range(3):
            u=j*.152
            plank((s*u,2.432-u*.839,0),(s*(u+.168),2.334-u*.839,0),.731,.093,[teal,mint,teal][j])
    for i in range(-2,3):
        h=.743-.107*abs(i)
        box((.131*i,1.61+h/2,0),(.131,h,.513),[wheat,cedar][i%2])
    box((0,1.602,0),(.811,.089,.702),oak)
    beam((0,1.986,.256),(0,1.986,.275),.106,dark,n=14)
    ring((0,1.986,.28),.113,.026,cream,'wood','z')
    beam((0,1.771,.226),(0,1.771,.473),.031,ruby)
    for i in range(3):
        ring((0,1.216+.037*i,0),.09,.022,wheat,'rope',n=8)
    for i in range(6):
        leaf((0,.027,0),polar(0,.145,0,.411,i*2.4),.142,.148,fern if i%2 else lime,'leaf',4)


def orchard():
    for s in sides:
        beam((.361*s,0,.161),(.293*s,2.583,-.627),.053,cedar)
        beam((.361*s,0,-1.137),(.293*s,2.421,-.571),.042,oak)
        for i in range(6):
            y=.313+i*.361
            if s==1:beam((-.342,y,.161-.305*y),(.342,y,.161-.305*y),.042,wheat)
            ring((s*(.361-.026*y),y,.161-.305*y),.06,.019,dark,'rope',n=7)
    for x,r,z in [(-.563,.382,.466),(.464,.256,.496)]:
        basket(x,0,z,r)
        for j in range(8):
            a=j*tau/7
            p=polar(x,r*(.907 if j==7 else .778),z,r*.637 if j<7 else 0,a)
            ball(p,(r*.32,r*.31,r*.32),[ruby,peach,'e94a32'][j%3],6,3,'wax')
            leaf(v(p)+[0,r*.246,0],v(p)+[r*.279,r*.419,.01],.071,.016,lime,'leaf',2)


def oven():
    for j in range(4):
        for i in range(10):
            a=(i+.5*(j%2))*tau/10
            box(polar(0,.104+j*.202,0,.57,a),(.269,.201,.349),[slate,sand,stone][(j+i)%3],-a,'stone')
    lathe((0,.788,0),[(0,.707),(.092,.806),(.181,.754),(.384,.682),(.635,.421),(.721,.205)],'d96840','stone',16)
    lathe((0,1.316,-.234),[(0,.18),(.425,.18),(.459,.225),(.544,.215),(.566,.14)],teal,'wax')
    for j in range(2):
        ring((0,1.727+.055*j,-.234),.194,.034,wheat,'stone')
    beam((0,.974,.526),(0,.974,.774),.31,dark,'stone',16)
    for j in range(9):
        a=j*pi/8
        start=(.303*cos(a),.973+.303*sin(a),.753)
        end=(.423*cos(a),.973+.423*sin(a),.755)
        plank(start,end,.23,.143,[wheat,sand,'f7b075'][j%3],'stone')
    box((0,.886,.717),(1.045,.106,.548),slate,mat='stone')
    for j in range(-2,3):
        ball((j*.079,.981,.784),(.055,.095+.045*cos(2*j),.044),gold if j%2 else peach,7,4,'glow')
    for i in range(2):
        ball((.426,.995,.673+i*.16),(.085,.092,.105),wheat,7,4,'wax')
    for k in sides:
        beam((k*.445,.403,.453),(k*.445,.879,.904),.047,dark)


def mailbox():
    beam((0,0,0),(0,1.014,0),.071,oak)
    for s in sides:
        beam((0,.802,0),(0,1.018,.28*s),.038,cedar)
    box((0,1.024,0),(.516,.07,.641),teal)
    box((0,1.146,0),(.45,.223,.589),ruby,mat='iron')
    beam((0,1.243,-.296),(0,1.243,.296),.226,ruby,'iron',16)
    ring((0,1.243,.299),.216,.017,wheat,'brass','z',16)
    box((0,1.301,.303),(.253,.043,.026),dark)
    box((0,1.166,.315),(.199,.114,.027),cream,mat='cloth')
    for s in sides:
        beam((0,1.146,.334),(.099*s,1.217,.334),.007,oak,n=5)
    ball((.244,1.177,.078),(.038,.053,.053),gold,6,4,'brass')
    beam((.246,1.177,.078),(.246,1.567,.078),.022,iron,'iron')
    cloth([(.246,1.567,.078),(.246,1.562,-.116),(.269,1.536,-.206)],
          [(.246,1.429,.078),(.25,1.423,-.116),(.267,1.374,-.206)],gold)
    for i in range(6):
        a=tau*i/6
        leaf((0,.04,0),polar(0,.13,0,.301,a),.094,.123,fern,'leaf',3)
        bloom(.18*cos(a),0,.18*sin(a),.22+.054*cos(i),i)


def flowers():
    for i in range(11):
        a=i*2.397;r=.21*sqrt(i)
        x,z=r*cos(a),r*sin(a)
        bloom(x,0,z,.324+.104*cos(3*i)+(.27 if i%4==0 else 0),i)
        leaf((x,0,z),polar(x,.147,z,.198,a),.099,.099,lime if i%2 else fern,'leaf',3)


def build(name):
    return {
        'waterwheel_mill':mill, 'stone_fountain':fountain, 'flower_cart':cart,
        'market_bunting_line':garland, 'apiary_beehive':apiary,
        'garden_arch_wisteria':wisteria, 'jar_lantern_cluster':jars,
        'scarecrow_cozy':scarecrow, 'sunlit_flower_patch':flowers,
        'berry_bush_lush':berries, 'picnic_tea_blanket':picnic,
        'birdhouse_garden_post':birdhouse, 'orchard_basket_ladder':orchard,
        'hanging_sky_lanterns':lambda:garland(True),
        'bread_oven_outdoor':oven, 'mailbox_cottage_cute':mailbox
    }[name]()



