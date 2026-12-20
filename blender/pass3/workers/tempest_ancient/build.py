"""The storm observatory. Indigo slate, milk quartz and a double-kite insignia."""
from lib_cozy import *

blue, slate, shade, grey = '536793','596485','363956','8189a6'
pearl, quartz, jade, moss = 'd6e6dc','afbed0','4cac87','89bc55'
gold, brass, bronze, iron = 'f5c461','ce8842','985236','333756'
mint, ice, amethyst, iris = '55ffed','70dcff','c776ff','8064ce'
silk, lake, denim = '273caf','216bb6','224d89'
sides=(-1,1)

def radial(o,a,r,y=0):
    return v(o)+[r*cos(a),y,r*sin(a)]

def gem(origin,h,r,col=mint,mat='glow',n=5,lean=(0,0)):
    # Concave light well, carved shoulders and two differently pitched facets.
    profile=[(0,.12),(.27,.94),(.68,1),(.77,.84),(1,.067)]
    loft([[radial(origin,i*tau/n+.29*t,r*w,h*t)+[lean[0]*t,0,lean[1]*t] for i in range(n)] for t,w in profile],col,mat)

def kite(p,s,col=gold,mat='brass',a=pi*.5):
    x=v([-sin(a),0,cos(a)])
    y=v([0,1,0])
    z=v([cos(a),0,sin(a)])
    loft([[v(p)+s*(y*w+z*d+x*q) for q,d in ((-r,0),(0,-.16),(r,0),(0,.295))]
          for w,r in [(-1,.039),(-.08,.586),(1,.033)]],col,mat)

def wheel(p,r,n=8,mat='brass',c=gold):
    ring(p,r,.035*r+.006,c,mat,n=24)
    for j in range(n):
        a=tau*j/n
        kite(radial(p,a,r),r*.148,c,mat,a)

def foot(p,r=1,h=1,n=8):
    # Contoured plinth on two steps.
    lathe(p,[(y*h,s*r) for y,s in ((0,.92),(.046,1),(.153,1),(.223,.84),(.292,.83),(.39,.697))],slate,'stone',n)
    lathe(p,[(.18*h,.95*r),(.219*h,.878*r)],brass,'brass',n)
    lathe(p,[(.306*h,.81*r),(.356*h,.756*r)],quartz,'stone',n)

def sigil(p,a,size,c=mint,mat='glow'):
    def pt(x,y):
        return v(p)+size*v([-x*sin(a),y,x*cos(a)])
    # Broken diamond rune with a lightning tail.
    tube([pt(x,y) for x,y in ((-.29,.8),(.23,.48),(-.27,.14),(.214,-.11),(-.15,-.75))],
         .078*size,c,mat,5)
    for k in sides:
        tube([pt(k*.368,.44),pt(k*.63,.113),pt(k*.36,-.233)],.062*size,c,mat,5)

def sprig(p,s=1):
    for i in range(4):
        leaf(p,radial(p,i*2.4,s*.31,s*(.162+.1*cos(i*4))),s*.12,.104*s,jade if i%2 else moss,n=4)

def rubble(p,s=1):
    for i in range(4):
        a=i*2.31
        ball(radial(p,a,s*.19,s*.109),v([.26,.113,.166])*s,(grey,moss,slate,jade)[i],6,3)

def obelisk():
    foot((0,0,0),1.19,1.7)
    lathe((0,0,0),[(.57,.83),(.71,.827),(.92,.62),(2.6,.438),(2.76,.614),(2.871,.604)],shade,'stone',8)
    for i in range(8):
        a=tau*i/8
        def pt(r,y):return radial((0,0,0),a,r,y)
        tube([pt(r,y) for r,y in [(.794,.512),(.685,.923),(.465,2.567),(.554,2.82)]],[.135,.097,.063,.074],blue,'stone')
        gem(pt(.744,.545),.966,.136,brass,'brass',5,(-.128*cos(a),-.128*sin(a)))
        b=a+pi/8
        if not i%2:
            sigil(radial((0,1.73,0),b,.516),b,.38)
        else:
            kite(radial((0,1.772,0),b,.492),.35,gold,'brass',b)
        if i%2==0:
            tube([pt(r,y) for r,y in [(.444,2.789),(.689,3.138),(.72,3.71),(.54,4.17)]],[.126,.147,.089,.012],slate,'stone')
            gem(pt(.706,3.286),.33,.114,gold,'brass')
    for y,r,c,m in ((.759,.8,gold,'brass'),(.935,.626,mint,'glow'),(2.44,.493,ice,'glow'),(2.75,.61,gold,'brass')):
        ring((0,y,0),r,.039,c,m,n=8)
    wheel((0,2.86,0),.529,8,'glow',ice)
    moving('Core',(0,3.762,0))
    gem((0,3.081,0),1.362,.354,mint)
    wheel((0,3.654,0),.464,8,'glow',amethyst)
    wheel((0,3.789,0),.417,6,'brass',gold)
    moving()
    for s in sides:
        rubble((s*.87,0,.556))
        sprig((s*.936,0,.654))

def brazier():
    for i in range(3):
        a=tau*i/3+.56
        def pt(r,y):return radial((0,0,0),a,r,y)
        tube([pt(r,y) for r,y in [(.562,.022),(.43,.189),(.182,.711),(.36,1.132),(.61,1.356),(.64,1.671)]],[.085,.086,.072,.082,.057,.024],iron,'iron',7)
        lathe(pt(.54,0),[(0,.106),(.11,.091)],bronze,'brass',7)
        gem(pt(.631,1.386),.397,.07,brass,'brass')
    for y,r in [(.375,.349),(.659,.24),(.732,.243),(.929,.291)]:
        ring((0,y,0),r,.036,brass,'brass')
    lathe((0,0,0),[(.931,.155),(1.067,.413),(1.29,.555),(1.386,.611),(1.443,.604)],iron,'iron',12)
    for y,r in [(1.121,.46),(1.4,.602)]:ring((0,y,0),r,.045,brass,'brass')
    for i in range(12):
        a=tau*(i+.5)/12
        kite(radial((0,1.256,0),a,.531),.12,gold,'brass',a)
    beam((0,1.432,0),(0,1.455,0),.542,'fe793d','glow',12)
    for i in range(10):
        a=tau*i/10
        ball(radial((0,1.482,0),a,.394),(.137,.095+.033*sin(i*9),.121),('ba422e','ff9a32','82383e')[i%3],6,4,'glow')

def banner():
    foot((0,0,0),.53,1.1)
    lathe((0,0,0),[(.315,.204),(.587,.186),(.761,.092),(4.39,.073)],iron,'iron',8)
    for y in (.43,.69,1.22,2.262,3.82,4.17,4.318):
        ring((0,y,0),.184 if y<.67 else .091,.032,brass,'brass',n=8)
    gem((0,4.332,0),.549,.13,gold,'brass')
    beam((-.425,4.038,.04),(1.719,4.038,.04),.067,brass,'brass')
    for x in (-.427,1.719):
        ball((x,4.038,.04),(.11,.105,.115),gold,7,4,'brass')
    for x in (.249,.653,1.09,1.474):
        ring((x,4.02,.04),.101,.026,bronze,'brass','x',9)
    def pt(t,w):
        return (.19+t*1.372+.248*w*w,3.954-2.516*w-.077*sin(pi*t),.037+.149*sin(t*7+w*4)*(.286+w))
    def section(y):return [pt(j/12,y) for j in range(13)]
    for a,b,c in [(0,.047,gold),(.047,.147,lake),(.147,.231,denim),(.231,.48,silk),(.48,.724,silk),(.724,.77,brass)]:
        cloth(section(a),section(b),c)
    for i in range(12):
        a=i/12;b=(i+1)/12
        cloth([pt(a,.77),pt(b,.77)],[pt(a,.871+.217*sin(i*7)**2),pt(b,.798+.163*cos(i*2)**2)],denim if i%3 else silk)
    for t in (0,1):
        tube([pt(t,w) for w in (0,.047,.147,.231,.48,.724,.77)],.028,gold,'cloth',5)
    for s in sides:
        tube([v(pt(t,w))+[0,0,s*.029] for t,w in ((.5,.209),(.81,.431),(.5,.656),(.19,.431),(.5,.209))],.042,gold,'cloth',5)
        kite(v(pt(.5,.437))+[0,0,s*.027],.294,pearl,'cloth',pi*.5*s)
    sprig((.357,0,.247))


def arch():
    for s in sides:
        x=1.997*s
        foot((x,0,0),.886,1.509)
        for i in range(4):
            y=.568+.523*i
            lathe((x,y,0),[(0,.482),(.047,.558),(.478,.542),(.538,.483)],grey if i%2 else slate,'stone',8)
            if i<3:
                ring((x,y+.5,0),.525,.038,quartz,'stone',n=8)
            for side in sides:
                kite((x,y+.248,.548*side),.174,brass,'brass',side*pi/2)
        lathe((x,2.612,0),[(0,.524),(.137,.721),(.397,.736)],shade,'stone')
        ring((x,2.84,0),.735,.06,brass,'brass')
        rubble((x+.534*s,0,.512))
        sprig((x-.356*s,0,.648))
    for i in range(13):
        h=.187 if i==6 else 0
        def wedge(u,r,z):
            a=(i+u)*pi/13
            return (r*cos(a),2.924+r*sin(a),z)
        def row(u):
            return [wedge(u,r,z) for r,z in ((1.58-h,-.307),(1.644-h,-.419),(2.31+h,-.419),(2.4+h,-.344),
                                           (2.4+h,.344),(2.31+h,.419),(1.644-h,.419),(1.58-h,.307))]
        loft([row(.003),row(.997)],shade if i==6 else (grey,slate,blue)[i%3],'stone')
        if i==6:
            for s in sides:sigil((0,4.959,s*.424),pi*s/2,.53,gold,'brass')
        if i%3==1:
            for s in sides:kite(wedge(.5,1.993,s*.424),.164,pearl,'stone',s*pi/2)
        if (i-1)%4!=0 and i!=6:
            ball(wedge(.5,2.341,.055),(.356,.274,.486),moss if i%2 else jade,7,4)
            if i in (2,4,8,10):
                p=v(wedge(.5,2.34,.348))
                for j in range(2):
                    pts=[p+[.13*sin(k*1.4+j*2),-k*(.277+.072*j),.16*sin(k*.59)+.096] for k in range(6)]
                    tube(pts,[.036,.034,.033,.03,.02,.004],jade,'leaf',5)
                    for k in range(1,5):
                        leaf(pts[k],pts[k]+[.235*(-1)**k,-.227,.069],.176,.044,moss,n=3)

def columns():
    for j,(x,z,h,r) in enumerate(((-.988,.13,1.17,.66),(.081,-.497,2.689,.775),(1.093,.253,.842,.636))):
        p=(x,0,z)
        foot(p,r,.86)
        for i in range(8):
            a=tau*i/8
            beam(radial(p,a,r*.461,.301),radial(p,a,r*.461,h*.801),r*.093,quartz,'stone',6)
        def row(y,t,f):
            return [radial(p,tau*k/8,r*t,y+f*sin(k*2.7+j)) for k in range(8)]
        loft([row(.298,.568,0),row(.411,.512,0),row(h*.761,.505,0),row(h,.482,h*.126)],slate,'stone')
        ring((x,h*.716,z),r*.507,.04,brass,'brass',n=8)
        rubble((x+.162,0,z+.52))
        sprig((x-.312,0,z+.413),1.14)

def circle():
    for j in range(9):
        a=j*tau/9
        p=radial((0,0,0),a,2.607)
        h=1.241+.293*cos(j*4)
        def row(y,w,r):
            return [radial(p,a+k*tau/7,w,y*h)+v([r*cos(a),0,r*sin(a)]) for k in range(7)]
        loft([row(0,.476,0),row(.161,.435,0),row(.781,.373,.03),row(1,.253,.116)],(slate,blue,grey)[j%3],'stone')
        for s in sides:
            kite(radial(p,a,s*.371+.016,.524*h),.243,mint,'wax',a)
        if j%2:
            sprig(radial(p,a+.745,.347))
        else:rubble(radial(p,a+.77,.338))
    foot((0,0,0),1.031,.715)
    wheel((0,.285,0),.599,6,'brass',gold)
    gem((0,.269,0),.577,.209,ice,'wax')

def sundial():
    foot((0,0,0),.717)
    lathe((0,0,0),[(.347,.493),(.461,.321),(.827,.243),(1.119,.476),(1.209,.833),(1.297,.846)],shade,'stone',12)
    for y,r in [(.47,.311),(.937,.359),(1.249,.855)]:ring((0,y,0),r,.043,brass,'brass',n=12)
    for j in range(16):
        a=j*tau/16
        p=(0,1.298,0)
        beam(radial(p,a,.431 if j%4==0 else .606),radial(p,a,.792),.022,gold,'brass',5)
    ring((0,1.301,0),.39,.018,quartz,'stone',n=16)
    # A triangular brass gnomon aligned to the engraved noon line.
    loft([[(x,1.294,-.538),(x,1.924,-.285),(x,1.294,.417)] for x in [-.042,.042]],gold,'brass')
    for s in sides:
        kite((s*.31,.654,0),.201,ice,'wax',0)
        kite((0,.654,s*.31),.201,ice,'wax')
    sprig((-.399,0,.439))

def owl():
    foot((0,0,0),.793,1.432)
    ball((0,1.267,0),(.669,.776,.567),slate,12,8)
    ball((0,1.211,.252),(.491,.623,.349),quartz,11,7)
    for j in range(3):
        for i in range(3-j):
            x=(i-(2-j)*.5)*.237
            y=1.284-.16*j
            z=.604-.69*(x*x+(y-1.22)**2)
            tube([(x-.088,y,z-.024),(x,y-.085,z),(x+.088,y,z-.024)],.029,brass,'brass',5)
    ball((0,2.015,0),(.816,.633,.676),blue,12,8)
    for s in sides:
        ball((s*.307,2.054,.424),(.431,.43,.266),pearl,10,6)
        ball((s*.304,2.061,.635),(.232,.239,.101),shade,9,5)
        ring((s*.304,2.061,.676),.206,.038,gold,'brass','z')
        ball((s*.309,2.057,.727),(.111,.141,.053),ice,8,4,'wax')
        ball((s*.309-.029,2.108,.767),(.04,.039,.021),pearl,6,3,'wax')
        tube([(0,2.287,.655),(s*.345,2.408,.591),(s*.57,2.48,.432),(s*.801,2.738,.156)],[.069,.111,.146,.016],slate,'stone',7)
        for j in range(3):
            x=s*(.56+.086*j)
            tube([(s*.487,1.677,.069),(x,1.479,.065-j*.124),(x*1.025,1.178,-.104-j*.106),(x*.951,.889,-.211-j*.178)],[.142,.169,.132,.023],(grey,blue,shade)[j],'stone',8)
            beam((s*(.148+.079*j),.652,.108),(s*(.15+.106*j),.592,.452-.047*j),.065,brass,'brass',7,.037)
    tube([(0,1.981,.601),(0,1.872,.788),(0,1.687,.773)],[.126,.1,.007],gold,'brass')
    kite((0,2.393,.546),.202,gold,'brass')
    for s in sides:
        rubble((s*.576,0,.453))
        sprig((s*.498,0,.524))
        ball((s*.406,2.414,.031),(.282,.141,.318),moss,7,4)

def lightning():
    foot((0,0,0),.927,1.16)
    lathe((0,0,0),[(.387,.603),(.643,.398),(2.575,.192),(3.134,.113),(4.97,.025)],iron,'iron')
    for i in range(6):
        a=tau*i/6
        p=(0,0,0)
        tube([radial(p,a,r,y) for r,y in [(.601,.329),(.441,.847),(.287,2.446)]],[.12,.076,.029],brass,'brass',6)
        tube([radial(p,a,r,y) for r,y in [(.141,2.63),(.566,2.948),(.373,3.697)]],[.082,.066,.014],gold,'brass',6)
    for j in range(7):
        ring((0,2.392+j*.096,0),.298-j*.012,.043,ice if j%2 else lake,'wax')
    wheel((0,3.631,0),.397,6)
    ball((0,4.032,0),(.177,.187,.177),gold,8,5,'brass')
    for s in sides:sprig((.625*s,0,.33))

def geode():
    for i in range(11):
        a=i*tau/11
        p=radial((0,0,0),a,.591,.187+.09*(1+cos(a+.941)))
        ball(p,(.36,.197+.09*(1+cos(a+.941)),.314),[shade,slate,blue][i%3],7,4)
        gem(radial(p,a,-.198,.053),.678+.228*cos(i*7),.157,[iris,mint,amethyst][i%3],'glow',5,(.348*cos(a),.313*sin(a)))
    ball((0,.278,0),(.64,.276,.571),shade,9,5)
    gem((0,.197,0),1.394,.326,ice)
    gem((.145,.212,-.184),1.121,.26,amethyst,'glow',6,(.316,-.11))

def relic():
    foot((0,0,0),.964)
    lathe((0,0,0),[(.343,.682),(.481,.513),(.586,.409),(.995,.378),(1.116,.68),(1.235,.692)],shade,'stone',10)
    for j in range(5):
        a=tau*j/5+pi*.5
        sigil(radial((0,.786,0),a,.396),a,.24,ice)
        gem(radial((0,1.186,0),a,.566),.356,.082,brass,'brass')
    ring((0,1.182,0),.688,.051,brass,'brass')
    wheel((0,1.251,0),.454,8,'glow',mint)
    moving('Core',(0,1.957,0))
    ball((0,1.957,0),(.221,.214,.221),amethyst,10,6,'glow')
    ring((0,1.957,0),.337,.025,mint,'glow','x',16)
    ring((0,1.957,0),.42,.024,gold,'brass','z',16)
    wheel((0,1.957,0),.502,6,'glow',mint)
    for s in sides:kite((0,1.957+s*.434,0),.111,gold,'brass')
    moving()
    sprig((-.575,0,.619))

def build(name):
    {'tempest_rune_obelisk':obelisk,'iron_brazier_beacon':brazier,
     'storm_banner_standard':banner,'mossy_ruin_arch':arch,
     'broken_column_cluster':columns,'rune_stone_circle':circle,
     'ancient_sundial_pedestal':sundial,'guardian_owl_statue':owl,
     'lightning_rod_spire':lightning,'glowing_geode_outcrop':geode,
     'floating_relic_pedestal':relic}[name]()

