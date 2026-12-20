"""Tideglass beach. All dimensions in metres, positive Z faces the water."""
from lib_cozy import *

ivory, sand, honey, teak, bark = '#fff0c8', '#f7cd83', '#d7914c', '#aa5c33', '#6e3830'
melon, red, aqua, teal, ink = '#ff8465', '#d64c46', '#56dcd1', '#168c92', '#254a63'
gold, brass, lime = '#ffbd46', '#bd7338', '#b4e954'
sides = (-1, 1)


def offset(p, x=0, y=0, z=0):
    return (p[0]+x, p[1]+y, p[2]+z)


def polar(p, a, r, h=0):
    return offset(p, r*cos(a), h, r*sin(a))


def bindings(p, r, count=2):
    for j in range(count):
        ring(offset(p, y=.041*j), r, .022, sand if j%2 else honey, 'rope', 'y', 9)


def palm(base, height, lean, yaw, small=False):
    # The crown straightens into the light. Broaden the last few leaf scars.
    def axis(t):
        arc = (1-cos(2.6*t))*.54 if lean<height*.5 else 1-(1-max(0,(t-.06)/.94))**2
        return polar(base, yaw+.18*sin(t*pi), lean*arc, height*t)

    def radius(t):
        return height*(.024+.013*(1-t)**3+.012*t**9)

    count = 10 if small else 15
    if lean>height*.5:
        ball(axis(.067),(.259,.294,.231),teak,8,5,'wood')
    for j in range(count):
        u, v = j/count, (j+1)/count
        beam(axis(u-.004), axis(v), radius(u)*.92,
             (teak, '#bd7140', '#ce8649', '#b7673c')[j%4], 'wood', 7, radius(v)*1.12)
        if not small:
            beam(axis(v-.014), axis(v+.002), radius(v)*1.13, '#8f4930', 'wood', 7, radius(v)*1.09)
    for k in range(5):
        a = yaw+1.257*k
        beam(axis(.072), polar(base, a, height*.084, .042), height*.021,
             '#a15934', 'wood', 5, height*.008)
    top = axis(1)
    for j in range(3 if small else 5):
        nut = polar(top, yaw+2.4*j, height*.048, -height*(.042+.028*(j%2)))
        ball(nut, (height*.032, height*.042, height*.032), (bark, '#9d512c', '#cc732d')[j%3], 7, 5, 'wood')
    # A low shady whorl, a sunward layer, and the upright emerging blades.
    layers = [
        (5 if small else 7, .48, -.166, .13, ('#198762','#309f52','#42b755')),
        (4 if small else 6, .413, -.023, .139, ('#7ad13e','#52be41','#89cb3b')),
        (3, .247, .128, .076, ('#a4de45','#c1e44b','#8cd53a'))]
    for layer, (qty, reach, drop, bow, palette) in enumerate(layers):
        for j in range(qty):
            a = yaw+2*pi*j/qty+.57*layer+.105*sin(j*6.73)
            span = height*reach*(.97+.092*sin(7.73*j+layer))
            bottom = height*(drop+.036*cos(9.73*j+layer))
            start = offset(top, y=height*.009*layer)
            hue = palette[j%3]
            leaf(start, polar(start, a, span, bottom), height*(.124 if layer<2 else .086),
                 height*bow, hue, 'leaf', 5 if small else 7)
            if layer>0:
                continue
            # Broad split lobes at the outer curve. Vary the gaps between pinnae.
            for d in sides:
                for k in ((.45,.67) if small else (.37,.58,.736)):
                    h = bottom*k+4*height*bow*k*(1-k)
                    p = polar(start, a, span*k, h)
                    q = polar(p, a+d*(.55+.12*k), span*(.375-.13*k), -height*(.037+.116*k))
                    leaf(p, q, height*(.104-.054*k), height*.027, palette[(j+1)%3], 'leaf', 4)


def cabana():
    # Driftwood frame, raised cedar planks and rolled canvas cushions.
    for d in sides:
        beam((-1.47,.15,d*1.04),(1.47,.15,d*1.04), .145, bark)
        beam((-1.71,2.42,d*1.06),(1.71,2.42,d*1.06), .092, honey)
        beam((d*1.36,2.32,-1.38),(d*1.36,2.32,1.38), .084, teak)
        for f in sides:
            x,z = d*1.36,f*1.06
            beam((x,0,z),(x,2.64,z),.104,teak,'wood',8,.084)
            beam((x,.002,z),(x,.39,z),.149,bark,'wood',8,.14)
            beam((x,1.94,z),(x-d*.46,2.41,z),.057,honey)
            for y in (.4,2.206):
                bindings((x,y,z), .102)
    for j in range(12):
        x = (j-5.5)*.248
        box((x,.284,0),(.244,.103,2.51+.024*cos(j)),(honey,'#e8a365','#d4874c')[j%3],bevel=.017)
    box((0,.432,-.35),(2.41,.209,1.14),ivory,mat='cloth',bevel=.092)
    box((0,.55,-.375),(1.88,.052,1.1),teal,mat='cloth',bevel=.02)
    for d in sides:
        ball((d*.855,.671,-.68),(.294,.169,.239),melon,9,5,'cloth')
        # Swags gathered at the tie, trailing toward the breeze at the hem.
        for f in sides:
            prev = None
            for level,(y,width,inset,sweep) in enumerate(((2.32,.83,.426,0),(1.78,.533,.216,.114),
                                                         (1.19,.135,.066,.072),(.425,.553,.142,.251))):
                pts = [(d*(1.33-inset+width*(i/8-.5)), y+.035*sin(i*1.18) if level==3 else y,
                        f*(1.118+sweep+.035*cos(2.97*i))) for i in range(9)]
                if prev:
                    cloth(prev,pts,('#b9fff0','#73e0d0','#52c7be')[level-1])
                prev = pts
            bindings((d*1.264,1.17,f*1.19),.088)
    # Fringed, overlapping hipped eaves. Each rush stripe hangs a little differently.
    for d in sides:
        for swap in (False, True):
            def roof(u, t, y):
                x = .414+1.435*t
                z = 1.493*t
                return (x*d,y,z*u) if swap else (x*u,y,z*d)
            for j in range(3):
                start,end = .009+.30*j,.432+.30*j
                colors = ('#f1ae47','#ffc55e','#e7993e','#f7b54e')
                for i in range(10):
                    us = [-1+(i+k)*.2 for k in (0,.5,1)]
                    crown = [roof(u,start,3.606-1.061*start-.091*j) for u in us]
                    edge = [roof(u,end,3.606-1.061*end-.091*j-.049*(k==1)-.022*sin(13*u))
                            for k,u in enumerate(us)]
                    cloth(crown,edge,colors[(i+3*j)%4],'wood')
    beam((-.555,3.566,0),(.555,3.566,0),.131,teak)
    for d in sides:
        beam((d*.396,3.52,0),(d*.648,3.812,0),.11,honey,'wood',7,.064)
    # Nautical bunting on the sea-facing lintel.
    points = [(x*.289,2.236+.0148*x*x,1.226) for x in range(-4,5)]
    tube([(-1.36,2.46,1.06),*points,(1.36,2.46,1.06)],.016,sand,'rope',5)
    for j in range(8):
        p,q = points[j:j+2]
        m = ((p[0]+q[0])*.5,(p[1]+q[1])*.5-.244,1.286)
        cloth([p,q],[offset(m,-.013),offset(m,.013)],(red,ivory,aqua,gold)[j%4])


def lounger():
    # Hardwood folding deck chair. Hinges intersect the crossed scissor rails.
    for d in sides:
        x = .302*d
        for k in sides:
            plank((x,.025,k*.527),(x,.503,-k*.421),.065,.056,honey)
        beam((x,.433,.72),(x,.433,-.286),.033,teak)
        beam((x,.433,-.286),(x,1.067,-.741),.035,honey)
        beam((x,.263,0),(x+d*.06,.263,0),.031,brass,'brass')
    for y,z in ((.433,.72),(.433,-.286),(1.067,-.741)):
        beam((-.342,y,z),(.342,y,z),.033,teak)
    for j in range(9):
        xs = [-.28+.062*k for k in (j,j+1)]
        path = [(.428,.716),(.385,.103),(.407,-.286),(.719,-.563),(1.067,-.741)]
        for (y,z),(h,w) in zip(path,path[1:]):
            cloth([(x,h,w) for x in xs],[(x,y,z) for x in xs],ivory if j%2 else melon)
    box((0,.933,-.594),(.487,.176,.091),ivory,mat='cloth',bevel=.041)

    # Alternating scalloped parasol gores, under-ribs and a brass cap.
    for y0,y1,r,c in ((0,2.49,.042,honey),(0,.13,.111,teak),(2.39,2.58,.071,gold)):
        beam((-.595,y0,-.508),(-.595,y1,-.508),r,c)
    hub = (-.595,2.476,-.508)
    for j in range(12):
        hue = (ivory,teal)[j%2]
        def row(r,y,scallop=0):
            return [polar(hub,(j+k)*pi/6,r,y-scallop*sin(k*pi)) for k in (0,.5,1)]
        inner,mid,outer = row(.036,0),row(.623,-.135),row(1.069,-.397)
        cloth(inner,mid,hue)
        cloth(mid,outer,hue)
        cloth(outer,row(1.094,-.466,.079),hue)
        beam(offset(hub,y=-.142),offset(outer[0],y=-.011),.012,sand,'wood',5)
    table = (.72,.617,.081)
    lathe((.72,0,.081),[(0,.229),(.057,.221),(.121,.069),(.495,.048),(.555,.178),(.562,.263),(.617,.264)],teak)
    ring(table,.251,.015,honey,'wood')
    # Mango drink with straw and cut lime.
    lathe(table,[(0,.057),(.022,.066),(.152,.082),(.179,.076)],gold,'wax')
    tube([offset(table,y=.155),offset(table,y=.25),offset(table,-.068,.279)],.009,red,'wax',6)
    ball(offset(table,.061,.182,.032),(.052,.051,.015),lime,8,4,'leaf')


def reef_foot(size):
    ball((0,.109*size,0),(.601*size,.156*size,.424*size),'#635061',9,6)
    for j in range(6):
        a = j*2.4
        ball((.438*size*cos(a),.118*size,.298*size*sin(a)),(.216*size,.134*size,.163*size),
             ('#876b8c','#a87b83','#648383')[j%3],7,5)


def coral():
    reef_foot(1.16)
    # Lace-like branching. Secondary fans follow their parent growth direction.
    for side in sides:
        for j in range(3):
            x = side*(.185+.301*j)
            h = 1.532-.177*j+.086*side
            z = .212*sin(j*4.7+side)
            def stem(t):
                return (x*(1-(1-t)**2),.164+h*t,z*t+.049*sin(7*t+j))
            tube([stem(k/5) for k in range(6)],[.098,.074,.065,.041,.033,.016],
                 ('#f35659','#ee6c64','#c93557')[j],'wax',6)
            for k in range(3):
                t = .344+.221*k
                f = side*(-1 if k%2 else 1)
                p = stem(t)
                q = offset(p,.146*f,.119,.056*side)
                r = offset(q,.054*f,.17+.051*sin(k+side),.05)
                tube([p,q,r],[.044,.039,.028],melon,'wax',5)
                ball(r,(.032,.049,.032),'#ffbf86',5,4,'wax')
            ball(stem(1),(.031,.047,.031),sand,5,4,'wax')
    for j in range(4):
        a = j*1.6
        p = (.49*cos(a),.163,.325*sin(a))
        h = .246+.067*cos(5*j)
        lathe(p,[(0,.047),(h*.67,.103),(h,.085)],('#af77cf','#e8924e')[j%2],'wax',7)
        ring(offset(p,y=h),.074,.017,ivory,'wax','y',7)
    for j in range(5):
        p = (.13*(j-2),.145,.176)
        leaf(p,polar(p,.33+.574*j,.425,.152),.146,.154,(teal,aqua)[j%2],'leaf',4)


def clam():
    # Scallops with a deep bowl, narrow hinge and corrugated rose mantle.
    for upper in (False, True):
        def row(t, lip=False):
            pts = []
            for j in range(19):
                a = (j-9)*.138
                wave = (.049 if j%2 else -.015)*t
                length = (.061+1.131*t+.044*(j%2)*t)*cos(a)
                x = .894*sin(a)*(.061+t)
                if upper:
                    y = .285+length
                    z = -.542-.371*length-.187*sin(pi*t)*cos(a)-wave
                else:
                    y = .333-.302*sin(pi*t)*cos(a)-wave
                    z = -.542+length
                pts.append((x,y+(.049 if lip else 0),z+(.047 if lip and upper else 0)))
            return pts
        for j,hue in enumerate(('#ce6599','#ee94a1','#ffb09d','#ffe6c6')):
            cloth(row(j*.25),row((j+1)*.25),hue,'wax')
        tube(row(1,True),.04,'#ffefc7','wax',5)
        for j in range(1,19,2):
            tube([row(t)[j] for t in (.13,.25,.5,.75,1)], [.009,.016,.022,.026,.031],
                 '#f47982' if upper else '#fa9396','wax',5)
    ball((0,.307,-.542),(.361,.133,.153),'#ce6599',10,4,'wax')
    ball((0,.227,-.068),(.458,.153,.348),'#b3689e',10,5,'wax')
    ball((0,.527,-.068),(.302,.302,.302),'#d0fff9',14,9,'wax')
    ball((-.111,.641,.191),(.056,.061,.024),'#fffde8',7,4,'glow')
    ball((-.029,.711,.174),(.025,.026,.013),'#fffde8',6,4,'glow')


def driftwood():
    # Silvered, wind-twisted flotsam tied together with a salvaged float line.
    for d in sides:
        def q(x,y,z):
            return (d*x,y+(d*.071*y),d*z)
        grain = '#c99266' if d==1 else '#dcaa77'
        stem = [q(1.629,0,.164),q(1.629,.147,.164),q(1.543,.594,-.097),q(1.66,1.410,-.13),
                q(1.391,2.213,.04),q(1.461,2.743,.09),q(.975,3.058,.158),q(.469,3.141,.098)]
        tube(stem,[.318,.289,.204,.219,.137,.2,.161,.087],grain,'wood',9)
        for k in (-1,0,1):
            tube([stem[2],q(1.691,.249,k*.298),q(1.811+.251*cos(k*2.71),.068,k*.568)],
                 [.157,.141,.036],teak,'wood',6)
        tube([stem[4],q(1.972,2.618,.023),q(2.201,2.691,-.204),q(2.521,3.015,-.184)],
             [.149,.111,.085,.041],grain,'wood',7)
        tube([stem[5],q(1.541,3.397,.169),q(1.864,3.703,.222)], [.14,.091,.036],grain,'wood',7)
        tube([q(1.597,3.349,.169),q(1.379,3.604,.121),q(1.401,3.892,.038)],
             [.073,.046,.021],sand,'wood',6)
        bindings(q(1.505,3.097,.137),.164,3)
        for j in range(6):
            a = .47+j*1.257
            p = q(1.599,.138,.093)
            leaf(p,polar(p,a,.71+.186*sin(7.9*j),.278),.236,.358,(teal,'#60b54d',lime)[j%3],'leaf',5)
    tube([(-1.872,2.868,.268),(-1.153,3.002,.175),(-.071,3.177,.127),
          (.429,3.157,.046),(1.461,3.381,.203),(2.122,3.396,.225)],
         [.068,.146,.102,.127,.087,.033],'#e9bc85','wood',8)
    points = [(j*.26,2.412+.029*j*j+.035*j,.174+.057*cos(j)) for j in range(-5,6)]
    tube([(-1.461,2.627,-.09),*points,(1.461,3.213,.09)],.031,sand,'rope',6)
    for i in range(1,10):
        p = points[i]
        if i%2:
            ball(p,(.115,.124,.115),(aqua,red,gold)[i%3],7,4,'wax')
            ring(p,.113,.016,ivory,'rope','y',7)
        else:
            q = offset(p,y=-.229-.082*sin(4*i))
            beam(p,q,.013,honey,'rope',5)
            lathe(q,[(-.132,.026),(-.073,.056),(0,.033),(.022,.017)],ivory,'wax',7)


def lantern():
    # A carved bamboo torch illuminating at 1.95 metres.
    lathe((0,0,0),[(0,.229),(.091,.226),(.128,.171),(.415,.128),(.458,.156),(.548,.148),
                   (.567,.109),(1.422,.09),(1.495,.144),(1.652,.186)],teak,'wood',10)
    for y,r in ((.139,.172),(.469,.158),(.581,.106),(1.381,.096),(1.563,.172)):
        bindings((0,y,0),r,2)
    lathe((0,1.87,0),[(-.281,.183),(-.239,.312),(-.166,.343),(-.095,.251)],ink,'iron',8)
    lathe((0,1.95,0),[(-.214,.189),(-.152,.245),(.162,.245),(.253,.183)],'#ffc571','glow',10)
    for j in range(6):
        a = pi*j/3
        tube([polar((0,h,0),a,r) for h,r in ((1.714,.234),(1.943,.281),(2.216,.235))],
             [.041,.026,.038],bark,'wood',6)
    for y in (1.803,2.104):
        ring((0,y,0),.251,.021,gold,'brass')
    lathe((0,2.171,0),[(0,.407),(.065,.392),(.219,.213),(.265,.208),(.397,.078)],ink,'wood')
    for j in range(12):
        a = j*pi/6
        leaf((0,2.56,0),polar((0,2.141,0),a,.479),.248,.058,(honey,gold,sand)[j%3],'wood',4)
    lathe((0,2.51,0),[(0,.109),(.072,.102),(.166,.046),(.199,.023)],brass,'brass')
    for d in sides:
        for j in range(3):
            p = (0,1.462,0)
            leaf(p,(d*(.602-j*.112),1.28+.173*j,.176*(j-1)),.19,.078,(teal,aqua,lime)[j],'leaf',4)
    # Painted sun medallion on the front binding.
    ball((0,1.425,.131),(.143,.143,.039),red,9,4,'wax')
    ball((0,1.425,.167),(.062,.062,.018),gold,7,4,'brass')


def anemone():
    reef_foot(1)
    for x,z,s,c1,c2 in ((.129,-.126,1,'#804bb4','#ff8bd3'),(-.321,.139,.71,teal,'#7df8de'),
                        (.322,.208,.532,red,'#ffbc73')):
        p = (x,.201,z)
        lathe(p,[(0,.156*s),(.125*s,.186*s),(.294*s,.149*s),(.352*s,.219*s)],
              c1,'wax',10)
        for j in range(9):
            a = j*2.39996
            r = (.097+.012*j)*s
            h = (.913+.068*sin(j*4.5)-.021*j)*s
            tip = polar(p,a,r*1.553,h)
            tube([polar(p,a,r*.811,.287*s),polar(p,a+.413,r*1.31,.468*s),
                  polar(p,a-.161,r*1.44,.851*h),tip],[.052*s,.041*s,.036*s,.031*s],c1,'wax',5)
            ball(tip,(.059*s,.075*s,.059*s),c2,5,5,'glow')
        ball(offset(p,y=.381*s),(.115*s,.064*s,.113*s),c2,7,4,'wax')


def shell_bed():
    ball((0,.033,0),(.707,.097,.517),'#f7cd96',10,5,'soil')
    for x,z,s,hue in ((-.25,.014,1,red),(.326,-.132,.733,'#e89524')):
        p = (x,.134,z)
        ball(p,(.117*s,.065*s,.118*s),hue,7,4,'wax')
        for j in range(5):
            a = j*pi*.4+s
            tube([polar(p,a,.064*s),polar(p,a,.153*s,-.013),polar(p,a+.089,.316*s,-.049)],
                 [.073*s,.051*s,.012*s],hue,'wax',5)
            for k in range(2):
                q = polar(p,a,(.117+.067*k)*s,(.061-.033*k)*s)
                ball(q,(.014*s,.013*s,.014*s),sand,5,3,'wax')
    for j in range(3):
        start = ((j-1)*.204+.137,.124,.196+.106*sin(j*4.71))
        for k in range(5):
            a = 1.829*j+.413*k
            tube([start,polar(start,a,.102,.044),polar(start,a,.156,.021)],
                 [.009,.029,.025],(ivory,'#ffcebe')[k%2],'wax',5)


def surfboard_rack():
    for x in (-1.079,1.079):
        beam((x,0,-.292),(x,1.422,-.292),.069,teak)
        beam((x,.034,.385),(x,.952,-.291),.058,honey)
        beam((x,.02,-.621),(x,.722,-.285),.046,teak)
        plank((x,.13,-.316),(x,.13,.353),.118,.132,honey)
        bindings((x,1.093,-.292),.074,3)
    for y,z in ((.149,.232),(.134,-.06),(1.116,-.253)):
        beam((-1.224,y,z),(1.224,y,z),.079,teak)
    for j,(tone,trim,s) in enumerate(((red,gold,1), (teal,aqua,1.122), ('#ff9a40',melon,.963))):
        # Tapered nose, pinstripe stringer, contrasting tail blocks and wave chevrons.
        x = (j-1)*.628
        def pos(u,v,d=0):
            return (x+u,.213+s*v,.108-.253*v*s+d)
        def span(v,w):
            return [pos(-w,v),pos(0,v,.036),pos(w,v)]
        rows = [span(0,.139),span(.166,.207),span(.217,.218),span(.384,.249),
                [pos(-.277,.732),pos(0,.986,.036),pos(.277,.732)],
                [pos(-.279,.904),pos(0,1.158,.036),pos(.279,.904)],
                [pos(-.269,1.011),pos(0,1.265,.036),pos(.269,1.011)],
                span(1.379,.218),span(1.674,.13),span(1.826,.035)]
        for lo,hi,color in zip(rows,rows[1:],(trim,ivory,trim,tone,ivory,trim,tone,tone,tone)):
            cloth(hi,lo,color,'wax')
        beam(pos(0,.011,.052),pos(0,1.813,.052),.01,ivory,'wax',5)
        ring(pos(0,1.442,.057),.088,.014,ivory,'wax','z',10)
        ball(pos(0,1.442,.052),(.059,.059,.019),gold,7,4,'wax')


def build(name):
    if name == 'palm_tall':
        palm((0,0,0),7.6,1.152,.472)
    elif name == 'palm_curved':
        palm((0,0,0),5.817,3.638,-.31)
    elif name == 'palm_cluster':
        for a,h,r in ((.421,5.514,1.628),(2.396,4.574,1.946),(4.403,3.572,1.496)):
            palm(polar((0,0,0),a,.413),h,r,a,True)
    else:
        makers = {
            'beach_cabana':cabana, 'beach_chair_deck':lounger,
            'coral_fan_set':coral, 'giant_clam_shell':clam, 'driftwood_arch':driftwood,
            'tiki_lantern_post':lantern, 'anemone_glow_cluster':anemone,
            'starfish_shell_bed':shell_bed, 'surfboard_rack':surfboard_rack,
        }
        makers[name]()

