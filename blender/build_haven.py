"""Haven's ferry, lighthouse beacon, and woodland miniatures.
Run in an isolated Blender session with the East Haven atlas present.
"""
from math import cos, sin, pi
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_props import V, around, export, lantern, polar


def compass(k, x, y, z, size):
    axis = (pi/2, 0, 0)
    k.turn("cedar", (x, y, z), [(-.2*size, size), (0, size), (.09*size, .94*size)], 24, axis)
    k.turn("teal", (x, y, z), [(.08*size, .9*size), (.12*size, .9*size)], 24, axis)
    k.hoop("brass", (x, y-.12*size, z), .89*size, .052*size, axis, 28)
    for j, a in enumerate(around(8)):
        length = size*(.58 if j%2 else .82)
        diamond = [(x+u*cos(a)-v*sin(a), y-.12*size, z+u*sin(a)+v*cos(a))
                   for u, v in [(0, 0), (size*.29, -size*.12), (length, 0), (size*.29, size*.12)]]
        k.slab("gold" if j%2 else "milk", diamond, (0, -size*.065, 0))
    k.oval("honey", (x, y-.2*size, z), (.23*size, .12*size, .23*size))
    k.part("LanternGlass")
    k.oval("wick", (x, y-.26*size, z), (.16*size, .105*size, .16*size))
    k.part("Woodwork")


def ferry(k):
    # The sailing house's arch is built of individually keyed stones around a
    # laminated inner bow. Keep the walking lane free below the two lanterns.
    def arch(a, r, depth):
        return (r*cos(a), depth, 2.49+r*.97*sin(a))

    def sweep(color, first, last, inner, outer, depth):
        rings = [[arch(first+(last-first)*i/4, r, y)
                  for r, y in [(inner,-depth), (outer,-depth), (outer,depth), (inner,depth)]]
                 for i in range(5)]
        k.loft(color, rings)

    for s in (-1, 1):
        x = 2.6*s
        for color, profile in [
            ("slate", [(-.34,.8),(.16,.8),(.22,.75)]),
            ("stone", [(.21,.74),(.32,.77),(.41,.69),(.55,.66)]),
            ("cedar", [(.51,.61),(.64,.64),(2.32,.54)]),

            ("oak", [(2.19,.58),(2.32,.71),(2.46,.7)]),
            ("slate", [(2.45,.74),(2.57,.74),(2.68,.56)])]:
            k.turn(color, (x,0,0), profile, 8, soft=False, phase=pi/8)
        for h, r in [(.58,.66),(.75,.63),(2.09,.58),(2.44,.73)]:
            k.turn("gold", (x,0,h), [(-.032,r),(.032,r)], 8, soft=False, phase=pi/8)
        for a in around(8,pi/8):
            k.rod("birch", (V((x,0,0))+polar(a,.603,.77)),
                  (V((x,0,0))+polar(a,.535,2.09)), .036)
        compass(k,x,-.58,1.42,.32)
        # Curving carved figureheads at the two ends of the gateway.
        for y in (-.27,.27):
            pts=[(s*(2.23+i*.077),y,3.07+.008*(i-7)**2) for i in range(16)]
            k.tube("teal",pts,.133)
            k.tube("gold",[(u,v,w+.125) for u,v,w in pts],.032)
            k.oval("gold",pts[-1],(.1,.115,.18),(0,.52*s,0))
        lx = 1.64*s
        k.rod("cedar",(lx,-.16,3.78),(lx,-.16,2.8),.022)
        lantern(k,(lx,-.16,2.58),.185,.48)
        k.turn("jade",(lx,-.16,2.81),[(0,.25),(.06,.20),(.135,.08)])
        k.turn("brass",(lx,-.16,2.35),[(-.18,.025),(-.06,.07),(0,.15)])
        for i in range(9):
            u=i/8
            k.oval("leaf" if i%2 else "moss",(x+.704*cos(i*1.7),.704*sin(i*1.7),.315),
                   (.18,.105,.058),(.3,-.5-u,i*1.7),detail=2)
    for i in range(15):
        a,b=i*pi/15,(i+1)*pi/15
        sweep(("plaster","stone","plaster")[i%3],a+.002,b-.002,2.22,2.63,.34)
        if i in (2,4,10,12):
            k.oval("gold",arch((a+b)/2,2.42,-.35),(.09,.053,.09))
    for r, width, depth, color in [(2.08,.15,.415,"cedar"),(2.17,.06,.456,"brass"),
                                    (2.60,.18,.46,"teal"),(2.75,.04,.475,"gold")]:
        for i in range(8):
            sweep(color,i*pi/8,(i+1)*pi/8,r,r+width,depth)
    compass(k,0,-.51,4.76,.67)
    for s in (-1,1):
        for i in range(3):
            wing=[(s*(.46+j*.11),-.5,4.64-.15*i-.069*j+.004*j*j) for j in range(10-2*i)]
            k.tube("gold",wing,.05)
            k.oval("gold",wing[-1],(.095,.042,.052))


def waystone(k):
    # A cut sea-glass flame between two brass scrolls.
    for color, profile in [
        ("slate",[(-.18,.61),(.11,.64),(.17,.59)]),
        ("stone",[(.14,.55),(.26,.59),(.34,.47),(.78,.38),(.86,.46)]),
        ("gold",[(.27,.56),(.3,.55)]),
        ("teal",[(.8,.43),(.89,.55),(.99,.54),(1.08,.34)]),
        ("brass",[(.96,.55),(1.01,.54)])]:
        k.turn(color,(0,0,0),profile,10,soft=False)
    compass(k,0,-.423,.56,.21)
    for s in (-1,1):
        pts=[(s*x,0,z) for x,z in [(.26,1.03),(.44,1.18),(.55,1.46),(.5,1.71),(.32,1.91),(.2,1.94)]]
        k.tube("cedar",pts,.072,8)
        k.tube("gold",[(x,-.058,z) for x,_,z in pts],.029)
        k.oval("gold",pts[-1],(.078,.078,.078))
    k.hoop("gold",(0,0,1.49),.402,.027,(1.21,.6,0),32)
    k.turn("sea",(0,0,1.47),[(-.39,.027),(-.08,.25),(.12,.22),(.62,.021)],6,soft=False)
    k.part("LanternGlass")
    for a in around(6):
        k.tube("wick",[polar(a,r,h) for r,h in [(.032,1.08),(.25,1.39),(.22,1.59),(.025,2.09)]],.013,4)
    k.turn("wick",(0,0,1.05),[(0,.26),(.056,.28),(.09,.205)])


def stump(k):
    profile = [(-.14,.39),(.075,.38),(.19,.32),(.39,.3),(.424,.286)]
    def rim(a,r,z):
        p = polar(a,r+.012*cos(a*5.0)+.008*sin(a*3.0),z)
        p.z += .084*p.x + .04*p.y
        return p
    k.loft("cedar",[[rim(a,r,z) for a in around(24)] for z,r in profile],soft=True,uv=True)
    for i,a in enumerate(around(12)):
        root = .46+.12*cos(i*2.62)
        k.loft("bark" if i%3 else "oak", [
            [polar(a,r,z)+polar(a+b,w) for b in around(7)] for r,z,w in
            [(root,-.082,.087),(.371,.091,.079),(.276,.21,.063),(.284,.363+.02*cos(i),.025)]
        ],soft=True)
    k.loft("birch",[[rim(a,r,z) for a in around(24)] for z,r in [(.408,.266),(.428,.266)]])
    for r in (.049,.126,.207):
        k.tube("ochre",[rim(a,r,.43) for a in around(24)],.005,4,True)
    for a in (1.68,3.4,5.76):
        k.tube("bark",[rim(a+j*.048,.259-.034*j,.43) for j in range(4)],.006,4)
    k.tube("oak",[(.11,.1,.17),(.3,.28,.27),(.34,.33,.365)],.063)
    for j in range(3):
        k.oval("leaf" if j else "lime",(.33+.045*j,.36,.36+j*.04),(.103,.057,.021),
               (0,-.31,j*2.49))


def woodlog(k):
    for i,(y,z) in enumerate([(-.111,.115),(.111,.115),(0,.302)]):
        length = (.34,.317,.371)[i]
        k.turn(("oak","cedar","bark")[i],(0,y,z),
               [(-length,.09),(-length+.025,.115),(length-.02,.108),(length,.102)],
               10,(0,pi/2,0),soft=False)
        for s in (-1,1):
            center = (s*length,y,z)
            k.turn("birch",center,[(-.004,.082),(.005,.082)],10,(0,pi/2,0))
            k.hoop("ochre",(s*(length+.005),y,z),.044,.005,(0,pi/2,0),10)
    for s in (-1,1):
        for j in range(2):
            pts=[]
            for a in around(24):
                y,z=max([(-.111,.115),(.111,.115),(0,.302)], key=lambda p:p[0]*cos(a)+p[1]*sin(a))
                pts.append((s*(.187+.024*j),y+.117*cos(a),z+.117*sin(a)))
            k.tube("straw",pts,.013,5,True)


def bunny(k):
    k.oval("sand",(0,.042,.144),(.113,.152,.139),(.34,0,0),3)
    k.oval("milk",(0,.192,.132),(.065,.069,.068))
    k.oval("milk",(0,-.051,.134),(.09,.083,.103))
    k.oval("sand",(0,-.111,.256),(.137,.113,.122),detail=3)
    for s in (-1,1):
        k.oval("sand",(.076*s,.071,.09),(.061,.096,.084))
        for y in (-.091,.034):
            k.oval("milk",(.069*s,y,.033),(.039,.065,.036))
        bend=.23*s
        k.oval("sand",(.069*s,-.08,.405),(.043,.034,.119),(-.23,bend,0),3)
        k.oval("petal",(.069*s,-.105,.409),(.027,.015,.092),(-.23,bend,0))
        k.oval("coal",(.064*s,-.208,.267),(.018,.013,.023))
        k.oval("white",(.064*s-.005,-.219,.276),(.006,.005,.006))
        k.oval("peach",(.084*s,-.193,.232),(.022,.008,.013),(0,0,s*.58))
        k.oval("milk",(.023*s,-.21,.234),(.039,.026,.029))
    k.oval("plum",(0,-.239,.244),(.014,.009,.01))


BUILDERS = dict(ferry=ferry,waystone=waystone,stump=stump,woodlog=woodlog,bunny=bunny)

if __name__ == "__main__":
    for name,build in BUILDERS.items():
        export(name,build)
