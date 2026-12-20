"""Working hands of the coast. Hand-set profiles for sixteen local trades."""
from lib_cozy import *
wood,tea,oak,honey='9b4b36','68332e','cd8143','f5b23a'
cream,blue,red,leafy='fff2c9','267e9d','de4251','71b748'
dark,iron,gold,sea='302c4b','495074','f3c555','3ecebd'
pair=(-1,1)

def deck(y,w,d):
    for i in range(3):box((0,y,(i-1)*d/3),(w,.086,d*.32),[wood,oak,wood][i])
    for a in pair:
        for b in pair:beam((a*w*.39,0,b*d*.34),(a*w*.37,y,b*d*.33),.065,tea)
def pot(x,y,z,h,r,c):
    lathe((x,y,z),[(h*k,r*s) for k,s in [(0,.7),(.13,.82),(.56,1),(.79,.96),(.88,.66),(1,.68)]],c,'wax')
    ring((x,y+h*.91,z),r*.73,r*.08,cream,'rope')
def foot(r):
    lathe((0,0,0),[(0,r),(.09,r),(.15,r*.78),(.25,r*.62)],iron)
    ring((0,.146,0),r*.79,.024,gold,'brass')
def press():
    deck(.42,1.38,.8)
    for i in pair:
        beam((i*.51,.4,0),(i*.51,1.52,0),.096,tea)
        ring((i*.51,1.32,0),.099,.024,gold,'brass')
    box((0,1.43,0),(1.39,.17,.24),oak)
    for i in range(12):
        a=tau*i/12
        box((.32*sin(a),.705,.32*cos(a)),(.156,.48,.068),oak if i%2 else wood,a)
    for y in [.54,.874]:ring((0,y,0),.36,.028,iron)
    beam((0,.86,0),(0,1.74,0),.057,iron,'iron')
    beam((-.31,1.73,0),(.31,1.73,0),.05,honey)
    for i in range(5):ring((0,1+.071*i,0),.061,.013,gold,'brass',n=8)
    beam((0,.94,0),(0,1.02,0),.305,honey)
    tube([(0,.61,.34),(0,.61,.53),(0,.52,.55)],.041,gold,'brass')
    pot(0,.01,.55,.365,.192,honey)
def preserves():
    deck(.51,1.64,.8)
    for i in range(4):
        x=(i-1.5)*.38
        h=[.43,.49,.42,.32][i]
        pot(x,.56,0,h,.195,[red,'902857',honey,'aa407d'][i])
        lathe((x,.56+h,0),[(-.067,.203),(0,.165),(.035,.14)],cream if i%2 else sea,'cloth')
        ball((x,.56+h*.5,.179),(.088,.071,.019),cream)
        ball((x,.56+h*.5,.198),(.04,.045,.014),red)
def scales():
    foot(.29)
    beam((0,.18,0),(0,1.54,0),.067,tea)
    ball((0,1.47,0),(.115,.14,.109),gold,mat='brass')
    beam((-.72,1.24,0),(.72,1.35,0),.044,oak)
    for k in pair:
        x=k*.59;y=.55+k*.045
        lathe((x,y,0),[(0,.11),(.09,.26),(.16,.31)],gold,'brass')
        for i in range(3):
            a=i*tau/3
            beam((x,y+.744,0),(x+.29*cos(a),y+.15,.29*sin(a)),.013,cream,'rope',5)
        if k>0:ball((x,y+.16,0),(.24,.13,.24),cream)
        else:pot(x,y+.085,0,.28,.13,blue)
def windmill():
    foot(.23)
    beam((0,.14,0),(0,1.67,0),.055,wood)
    beam((0,1.61,0),(0,1.61,.24),.044,iron,'iron')
    moving('Wheel',(0,1.61,.19))
    for i in range(6):
        a=tau*i/6
        def p(t,r,z):return (r*cos(a+t),1.61+r*sin(a+t),.19+z)
        cloth([p(.7*j/6,.04+.66*j/6,.09*sin(j*.54)) for j in range(7)],
              [p(.08,.07+.52*j/6,-.087*sin(j*.54)) for j in range(7)],[red,honey,blue,leafy,sea,'e45fa0'][i])
    ball((0,1.61,.21),(.125,.125,.1),gold,mat='brass')
def harp():
    foot(.41)
    tube([(-.11,.15,0),(-.5,.58,0),(-.59,1.21,0),(-.45,1.73,0),(-.16,1.65,0),(.46,1.35,0),(.07,.13,0)],
         [.18,.14,.1,.104,.099,.088,.16],honey)
    for i in range(7):
        x=(i-3)*.117
        beam((x,1.58-x*.41,0),(x,.19+(max(0,x-.06)*3.11 if x>=0 else max(0,-x-.08)*1.19),0),.014,gold,'brass',5)
    for i in range(8):
        a=i*pi/4
        ball((-.47+.157*sin(a),1.73+.153*cos(a),.061),(.086,.088,.049),cream,6,4)
    ball((-.47,1.73,.103),(.12,.12,.06),red)
def library():
    deck(.51,1.43,.61)
    for i in pair:
        box((i*.61,1.06,0),(.117,1.12,.55),wood)
        plank((i*.81,1.57,0),(0,2.04,0),.79,.14,blue)
    box((0,1.08,0),(1.22,.081,.55),oak)
    for i in range(2):
        for j in range(5):
            x=(j-2)*.221;y=.742+i*.56
            box((x,y,0),(.208,.35,.32),[cream,sea,honey,red,leafy][(i+j)%5],mat='cloth')
            ball((x,y,.164),(.053,.089,.024),tea,6,4)
            leaf((x,y+.055,.17),(x+.067,y+.12,.175),.063,.022,leafy,n=4)
    ball((0,1.757,0),(.18,.18,.155),honey)

def gramophone():
    deck(.49,1.16,.91)
    box((0,.67,0),(1.06,.269,.8),sea)
    beam((0,.8,0),(0,.84,0),.34,dark,'iron',16)
    beam((0,.84,0),(0,.853,0),.11,red,'wax')
    tube([(.39,.75,-.27),(.48,1.1,-.35),(.25,1.32,-.28),(.01,1.44,-.1),(-.23,1.61,.15)],
         [.075,.088,.163,.28,.516],honey,'brass',12)
    tip=v([-.23,1.61,.15])
    direction=unit(tip-[.01,1.44,-.1])
    side=unit(np.cross(direction,[0,1,0]))
    up=np.cross(side,direction)
    def edge(a,d=.043):return tip+d*direction+.495*(cos(a)*side+sin(a)*up)
    beam(tip+.007*direction,tip+.029*direction,.462,tea,'wood',12)
    beam(tip+.029*direction,tip+.036*direction,.281,dark,'iron',12)
    tube([edge(i*tau/12) for i in range(13)],.037,cream,'wax',6)
    for i in range(6):
        a=i*tau/6
        tube([edge(a,.025),edge(a,-.068),tip-.33*direction+.23*(cos(a)*side+sin(a)*up)],
             [.036,.042,.015],gold,'brass',5)
    beam((.45,.69,0),(.79,.69,0),.041,tea)
    beam((.76,.68,0),(.76,.46,0),.053,red)
def kite():
    foot(.3)
    beam((0,.21,0),(0,2.2,0),.046,oak)
    for k in pair:
        beam((0,1.9,.08),(k*.91,2.43,.08),.044,cream)
        for i in range(3):
            def at(q,b):return (k*(.017+.85*q),1.48+q*.66+b*(.99-.64*q),.091+sin(pi*q)*.138)
            cloth([at(q,1) for q in (i/3,(i+1)/3)],[at(q,0) for q in (i/3,(i+1)/3)],(red,cream,blue)[i])
        tube([(k*.76,2.1,.16),(k*.96,1.78,.18),(k*.79,1.37,0),(k*.94,1.05,.1)],[.036,.055,.037,.008],red,'cloth')
    ball((0,1.89,.136),(.11,.41,.109),sea)
    for k in pair:ball((.07*k,1.78,.222),(.039,.045,.03),dark)
def cart():
    for k in pair:
        tube([(-1.22,.51,k*.47),(-.92,.31,k*.47),(.86,.31,k*.47),(1.22,.44,k*.47)],[.05,.12,.115,.07],oak)
        for x in pair:
            ring((.64*x,.23,k*.47),.181,.048,dark,'iron','z')
            beam((x*.64,.23,0),(x*.64,.23,k*.55),.066,gold,'brass')
        box((k*.52,.41,0),(.23,.092,1.18),tea)
    beam((-.28,.23,0),(-.28,2.12,0),.056,wood)
    beam((-.28,.67,0),(.97,.67,0),.052,wood)
    for i in range(3):
        def pt(q,h):return (-.26+1.16*q,.73+(1.29-1.22*q)*h,.22*sin(pi*q))
        cloth([pt(q,1) for q in (i/3,(i+1)/3)],[pt(q,0) for q in (i/3,(i+1)/3)],[sea,cream,red][i])


def kiln():
    lathe((0,0,0),[(0,.7),(.23,.78),(.7,.72),(.91,.61),(1.17,.23),(1.56,.19),(1.62,.26)],'bd5337','stone',14)
    for h,r in ((.16,.77),(.78,.686),(1.49,.24)):ring((0,h,0),r,.034,tea)
    ball((0,.42,.686),(.312,.326,.086),dark)
    for i in range(9):
        a=i*pi/8
        ball((.32*cos(a),.389+.33*sin(a),.72),(.075,.105,.103),oak,7,4)
    for k in pair:
        for j in pair:
            ball((k*.155,.924+j*.091,.57),(.146,.097,.051),honey if j==1 else cream)
    ball((0,.944,.626),(.044,.176,.047),blue)
def acorn():
    pot(0,0,0,1.11,.68,oak)
    lathe((0,1,0),[(0,.81),(.15,.79),(.39,.57),(.46,.24),(.5,.063)],tea,'wood',14)
    for i in range(14):
        a=tau*i/14
        ball((.729*cos(a),1.11,.729*sin(a)),(.144,.14,.146),wood,7,4,'wood')
    tube([(0,1.44,0),(0,1.69,0),(.25,1.88,.04)],[.086,.068,.047],tea)
    leaf((0,1.63,0),(-.66,1.59,.08),.39,.19,leafy)
    ball((0,.412,.619),(.287,.41,.106),tea)
    ball((.141,.403,.71),(.054,.055,.059),gold)
    for k in pair:
        ball((k*.424,.723,.491),(.117,.119,.09),cream)
        ring((k*.424,.723,.536),.109,.024,blue,'iron','z')
def fox():
    foot(.32)
    ball((0,.58,0),(.36,.47,.33),'e9642b')
    ball((0,1.01,0),(.44,.39,.385),'fb7e31')
    for k in pair:
        tube([(k*.25,1.14,0),(k*.3,1.32,0),(k*.36,1.59,0)],[.152,.124,.019],tea)
        ball((k*.142,.92,.317),(.199,.139,.104),cream)
        ball((k*.185,1.084,.334),(.049,.067,.033),dark)
        beam((k*.21,.69,.18),(k*.288,.59,.422),.09,cream)
    ball((0,.972,.431),(.067,.051,.04),tea)
    lathe((0,.412,.396),[(0,.16),(.135,.326),(.19,.337)],sea,'wax')
    for i in range(5):
        a=i*tau/5
        ball((.143*sin(a),.624,.411+.14*cos(a)),(.092,.089,.09),red if i%2 else honey)
def yarn():
    lathe((0,0,0),[(0,.46),(.36,.61),(.464,.64)],oak,'wood')
    for i in range(6):ring((0,.08+.071*i,0),.485+i*.029,.036,honey if i%2 else wood,'rope',n=14)
    for i,c in enumerate((red,sea,cream,blue)):
        x=.31*cos(i*pi/2);z=.31*sin(i*pi/2)
        ball((x,.57,z),(.257,.26,.26),c,9,6,'cloth')
        for j in range(3):ring((x,.57,z+.084*(j-1)),.247,.016,c,'cloth','z',10)
    for k in pair:
        beam((0,.44,0),(k*.33,1.24,.04),.023,tea)
        ball((k*.33,1.24,.04),(.051,.064,.052),gold)
def mittens():
    for k in pair:
        beam((k*.81,0,0),(k*.73,1.9,0),.074,wood)
        ball((k*.73,1.878,0),(.126,.139,.141),cream)
        ring((k*.74,1.68,0),.078,.024,honey,'rope')
    tube([(x,1.33+.64*x*x,0) for x in np.linspace(-.74,.74,13)],.023,tea,'rope')
    for i in range(4):
        x=(i-1.5)*.322;y=1.33+.64*x*x
        c=red if i<2 else blue
        box((x,y,.023),(.054,.176,.075),honey)
        ball((x,y-.27,0),(.137,.211,.08),c,mat='cloth')
        ball((x+.12*(-1)**i,y-.241,0),(.07,.101,.072),c,mat='cloth')
        box((x,y-.102,0),(.235,.107,.172),cream,mat='cloth')
        ball((x,y-.307,.072),(.055,.069,.016),gold)
def orbit():
    foot(.58)
    lathe((0,.21,0),[(0,.29),(.17,.251),(.55,.11),(.64,.264)],blue,'iron')
    ring((0,1.58,0),.81,.047,gold,'brass','z',24)
    moving('Core',(0,1.58,0))
    for ax,c,r in [('x',sea,.619),('y',honey,.56),('z',red,.45)]:
        ring((0,1.58,0),r,.032,c,'brass',ax,24)
    ball((0,1.58,0),(.29,.29,.29),gold,11,6,'brass')
    for i in range(5):
        a=i*tau/5
        ball((.56*sin(a),1.58,.56*cos(a)),(.073,.073,.073),[red,cream,sea,blue,leafy][i],mat='wax')
def drum():
    for k in pair:
        for j in pair:beam((k*.71,0,j*.29),(-k*.65,1.07,j*.29),.071,wood)
        beam((k*.647,0,-.38),(k*.647,0,.38),.071,gold)
    beam((0,1.09,-.44),(0,1.09,.44),.616,red,'wood',16)
    for k in pair:
        beam((0,1.09,k*.439),(0,1.09,k*.48),.61,cream,'cloth',18)
        ring((0,1.09,k*.47),.614,.049,iron,'iron','z',20)
        for i in range(14):
            a=tau*i/14
            ball((.559*cos(a),1.09+.559*sin(a),.487*k),(.032,.032,.024),gold,6,4,'brass')
    ring((0,1.09,.492),.33,.034,red,'cloth','z',16)
    tube([(.16,1.36,.502),(-.136,1.09,.502),(.136,1.09,.502),(-.136,.846,.502)],.042,blue,'wax')
def build(name):
    from plan import artisan_ids
    [press,preserves,scales,windmill,harp,library,gramophone,kite,cart,kiln,acorn,fox,yarn,mittens,orbit,drum][artisan_ids.index(name)]()

