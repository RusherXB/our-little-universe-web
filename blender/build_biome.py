"""Storm-carved monuments, coral and island wildlife. Blender metres, facing -Y."""
from math import sin, cos, pi
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
from build_props import around, export, polar, V


def rune(k,p,s):
    x,y,z=p
    for col,r in [('brass',.069), ('sky',.033)]:
        k.tube(col,[(x+s*a,y-r*s,z+s*b) for a,b in
                    [(0,.62),(.22,0),(0,-.62),(-.22,0)]],s*r,6,True)
    lightning=[(-.15,-.7),(.33,.1),(.04,.1),(.22,.69),(-.29,-.08),(-.06,-.08)]
    k.part("LanternGlass")
    k.slab("wick",[(x+a*s,y-.16*s,z+b*s) for a,b in lightning],(0,.09*s,0))
    k.part("Woodwork")


def obelisk(k):
    for col, profile in [
        ('slate',[(0,.025),(.77,.605),(3.04,.48),(3.87,.03)]),
        ('jade',[(.52,.44),(.84,.68),(.97,.66)]),
        ('gold',[(.72,.587),(.81,.684),(.85,.693)]),
        ('gold',[(.98,.655),(1.04,.61)]),
        ('gold',[(2.91,.526),(3.0,.569),(3.08,.51)]),
        ('sky',[(3.06,.498),(3.18,.42),(3.96,.018)])]:
        k.turn(col,(0,0,0),profile,6,soft=False)
    for a in around(6):
        k.rod("gold",polar(a,.596,.95),polar(a,.475,2.95),.025)
    for s in [-1,1]:
        rune(k,(0,s*.5,1.96),1.13)
    k.hoop('brass',(0,0,3),.71,.025,(.24,0,.32),24)


def storm_arch(k):
    for s in (-1,1):
        x=s*3.5
        for col, profile in [
            ('slate',[(-.45,1.08),(.28,1.08),(.39,.95)]),
            ('stone',[(.37,.97),(.56,.97),(.73,.8),(1.01,.78)]),
            ('gold',[(.89,.86),(1.06,.85)]),
            ('plaster',[(1.04,.81),(3.87,.65),(4.01,.8)]),
            ('teal',[(3.96,.85),(4.28,.98),(4.54,1.02)]),
            ('gold',[(4.28,1.015),(4.36,1.044)]),
            ('slate',[(4.51,1.1),(4.66,1.07),(4.94,.77)])]:
            k.turn(col,(x,0,0),profile,10,soft=False)
        for a in around(10):
            k.rod('stone',V((x,0,0))+polar(a,.787,1.03),
                  V((x,0,0))+polar(a,.655,4),.085,.052)
        for f in (-1,1):
            k.oval('ink',(x,f*.69,2.55),(.57,.19,1.19),detail=3)
            rune(k,(x,f*.87,2.55),1.15)
        for i in range(4):
            pts=[(s*(3.41+j*.14),0,5.9+i*.31-.012*(j-6)**2+.006*j*j)
                 for j in range(9+i)]
            k.tube('jade' if i%2 else 'gold',pts,.144)
            k.rod('gold',pts[-1],V(pts[-1])+V((.45*s,0,.33)),.146,.012)
    def bow(col,r,w,d,a,b):
        rows=[[(u*cos(t),f*d,4.66+u*sin(t))
               for u,f in [(r,-1),(r,1),(r+w,1),(r+w,-1)]]
              for t in [a+(b-a)*i/4 for i in range(5)]]
        k.loft(col,rows)
    for i in range(17):
        a,b=i*pi/17,(i+1)*pi/17
        bow('plaster' if i%2 else 'stone',2.92,1.14,.565,a+.002,b-.002)
        for col,r,w,d in [('gold',2.79,.14,.61),('teal',3.76,.42,.675),('gold',4.18,.095,.705)]:
            bow(col,r,w,d,a,b)
        for f in (-1,1):
            t=(a+b)*.5
            k.oval('gold',(3.94*cos(t),f*.675,4.66+3.94*sin(t)),(.12,.075,.12))
    k.turn('ink',(0,0,8.16),[(-.73,.88),(0,.96),(.73,.88)],10,(pi/2,0,0),False)
    for f in (-1,1):
        k.hoop('gold',(0,f*.748,8.16),.81,.069,(pi/2,0,0),28)
        rune(k,(0,f*.75,8.16),.98)


def ruin(k):
    for s in (-1,1):
        x=1.9*s
        for col,profile in [
            ('stone',[(-.45,.91),(.12,.91),(.2,.8)]),
            ('plaster',[(.18,.84),(.29,.84),(.45,.666),(.54,.67)]),
            ('jade',[(.49,.68),(.55,.674)]),
            ('plaster',[(.55,.60),(4.14,.48),(4.31,.54)]),
            ('stone',[(4.28,.58),(4.51,.81)]),
            ('plaster',[(4.46,.86),(4.56,.91),(4.66,.9)])]:
            k.turn(col,(x,0,0),profile,16)
        for a in around(14):
            k.rod('milk',V((x,0,0))+polar(a,.576,.53),
                  V((x,0,0))+polar(a,.465,4.3),.082,.066)
            k.oval('sky',V((x,0,0))+polar(a,.6,4.31),(.098,.095,.174))
        border=[(2.74,4.64),(2.77,5.14),(1.01,5.2),(.64,5.1),(.81,4.94),(.42,4.83),(.6,4.64)]
        k.slab('plaster',[(s*u,-.56,z-.07*s*(u-1.9)) for u,z in border],(0,1.12,0))
        for i in range(15):
            z=5.195-i*.087
            x=s*(2.43+.165*sin(i*.62))
            k.oval('moss' if i%3 else 'leaf',(x,-.58,z),(.162,.068,.1),(0,.4*sin(i*7),0))
        for i,a in enumerate(around(9)):
            k.oval('moss',(1.9*s+.71*cos(a),.71*sin(a),.24),(.25,.19,.09))


def coral(k):
    k.oval("slate",(0,0,.034),(.67,.405,.153))
    for n in range(5):
        col=['rose','honey','berry','petal','rust'][n]
        x=-.4+n*.206
        y=.155*cos(n*3)
        h=.56+.14*sin(n*17)
        stalk=[(x+.05*sin(i*.85+n),y+.025*sin(i),.114+i*(h-.114)/7) for i in range(8)]
        k.tube(col,stalk,.047)
        for j in range(5):
            s=1 if j%2 else -1
            pts=[V(stalk[j+1])+V((s*.155*sin(i*.36),.033*cos(i*1.14),i*i*.008)) for i in range(5)]
            k.tube(col,pts,.033)
            k.oval('peach',pts[-1],(.034,.037,.046),detail=1)
    for a in around(12):
        x,y=.48*cos(a),.25*sin(a)
        k.turn("sea",(x,y,.08),[(0,.053),(.203,.057),(.24,.074),(.26,.059),(.25,.041),(.21,.022)],8,(.26,.32,a))
    for i in range(9):
        k.oval('lime' if i%2 else 'jade',(.53*cos(i),.33*sin(i),.184),(.072,.028,.245),(.27,.63,i))


def eyes(k,width,y,z,r):
    for s in [-1,1]:
        x=s*width
        k.oval("coal",(x,y,z),(r,r*.69,r*1.24))
        k.oval("white",(x-.28*r,y-.58*r,z+.44*r),(.32*r,.24*r,.32*r))


def fox(k,snow=False):
    fur='linen' if snow else 'honey'
    dark='plum' if snow else 'bark'
    k.oval(fur,(0,.02,.332),(.159,.35,.177),detail=3)
    k.oval("milk",(0,-.199,.35),(.15,.154,.172))
    # One swept fur silhouette. Taper the last few rings into a cream brush.
    rings=[]
    for i in range(16):
        u=i/15
        r=.042*(1-u)+.112*sin(pi*u)**.62+.004
        rings.append([(.205*sin(1.9*u)+r*cos(a),.24+.57*u-r*.8*u*sin(a),
                       .317+.31*u*u+r*sin(a)) for a in around(12)])
    k.loft(fur,rings[:12],soft=True)
    k.loft("white",rings[11:],soft=True)
    for s in (-1,1):
        for f in (-1,1):
            x,y=.092*s,.187*f+.03*s*f
            k.oval(fur,(x,y,.237),(.065,.077,.138))
            k.rod(dark,(x,y,.195),(x,y,.045),.051,.031)
            k.oval(dark,(x,y-.014,.034),(.042,.053,.039))
    k.oval(fur,(0,-.257,.517),(.19,.16,.145),detail=3)
    for s in (-1,1):
        k.oval("milk",(.098*s,-.336,.465),(.124,.09,.077),(0,-.24*s,0))
        p=(s*.115,-.239,.57)
        k.turn(fur,p,[(0,.079),(.078,.07),(.17,.017)],9,(.23,.3*s,0))
        k.oval('petal',(s*.138,-.311,.655),(.042,.015,.061),(.145,s*.3,0))
    eyes(k,.082,-.402,.539,.026)
    k.oval("milk",(0,-.41,.471),(.089,.076,.068))
    k.oval("ink",(0,-.48,.492),(.038,.027,.022))


def snow_fox(k):
    fox(k,True)


def owl(k):
    k.oval('sand',(0,0,.204),(.174,.159,.193),detail=3)
    k.oval('milk',(0,-.057,.204),(.149,.13,.164))
    for s in [-1,1]:
        for j in [-1,0,1]:
            k.oval("gold",(s*.074+j*.026,-.083,.026),(.02,.056,.028))
            k.oval("sky",(s*.162,.036+j*.034,.181),(.044,.045,.133),(.48,.05*s,0))
            k.oval("shadow",(s*(.069+.012*j),-.177+.01*j,.154+j*.029),(.028,.012,.012),(0,-s*.37,0))
    k.oval('white',(0,0,.341),(.195,.17,.156),detail=3)
    for s in [-1,1]:
        k.oval("linen",(s*.074,-.128,.365),(.097,.061,.097))
        k.oval("honey",(s*.074,-.175,.366),(.057,.031,.063))
        k.oval("milk",(s*.117,0,.451),(.047,.05,.089),(.2,.55*s,0))
    eyes(k,.074,-.198,.368,.036)
    k.turn('ochre',(0,-.184,.28),[(0,.004),(.048,.03),(.066,.017)],8)


def deer(k):
    k.oval("ochre",(0,.049,.735),(.209,.446,.252),detail=3)
    k.oval('linen',(0,-.094,.612),(.159,.233,.14))
    k.oval("milk",(0,.467,.859),(.065,.106,.079),(.78,0,0))
    k.oval("ochre",(0,-.306,.935),(.133,.144,.347),(.41,0,0))
    k.oval('linen',(0,-.398,.917),(.091,.088,.274),(.41,0,0))
    for s in [-1,1]:
        for i in range(8):
            y=i*.046-.048
            z=.838+.05*sin(i*12.1)
            x=.209*(1-((y-.049)/.446)**2-((z-.735)/.252)**2)**.5
            k.oval('milk',(s*x,y,z),(.029,.022,.028))
        for f in [-1,1]:
            x,y=.122*s,.242*f+.025+.026*s*f
            k.oval("ochre",(x,y,.604),(.075,.115,.207))
            knee=(x,y+.042*f,.32)
            k.rod("ochre",(x,y,.624),knee,.066,.044)
            k.rod("ochre",knee,(x,y,.041),.044,.031)
            k.oval("ink",(x,y-.012,.04),(.046,.057,.052))
    k.oval("ochre",(0,-.456,1.19),(.175,.17,.182),detail=3)
    k.oval('linen',(0,-.57,1.135),(.117,.128,.097))
    k.oval('coal',(0,-.681,1.156),(.067,.038,.04))
    eyes(k,.104,-.591,1.223,.028)
    for s in [-1,1]:
        k.oval("ochre",(.192*s,-.394,1.298),(.13,.048,.067),(0,-.5*s,0))
        k.oval("petal",(.207*s,-.428,1.307),(.095,.021,.042),(0,-.5*s,0))
        curve=[(.086*s,-.42,1.317),(.127*s,-.38,1.433),(.173*s,-.361,1.54),(.16*s,-.31,1.608)]
        k.tube('bark',curve,.024)
        for i in [1,2]:
            k.rod('bark',curve[i],V(curve[i])+V((s*.097,-.052,.089)),.025,.011)


if __name__=='__main__':
    for build in (storm_arch,obelisk,ruin,coral,fox,snow_fox,owl,deer):
        export(build.__name__,build)
