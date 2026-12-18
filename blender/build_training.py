"""The straw sparring family. Coordinates in metres, facing Blender -Y."""
from pathlib import Path
from math import sin, cos, pi
import sys
sys.path.insert(0, str(Path(__file__).parent))
from build_props import export, around


def training_dummy(k):
    # Footed, turned oak standard with splayed feet.
    k.turn("cedar", (0,0,0), [(-.1,.145),(.16,.12),(.2,.09),(.82,.085),(.9,.067)])
    for i,a in enumerate(around(4)):
        k.rod("oak", (.35*cos(a), .35*sin(a),.034), (0,0,.29),.073,.047)
    for z in [.17,.26,.48]:
        k.hoop("brass",(0,0,z),.105,.02)
    # Jute bale torso and a bullseye stitched on the front.
    k.turn("straw",(0,0,0),[(.57,.21),(.61,.23),(.74,.224),(1.06,.32),(1.22,.3),(1.28,.19)],24)
    for a in around(38):
        k.rod("honey" if sin(a*13)>.17 else "straw",(.266*cos(a),.266*sin(a),.51+.04*cos(a*19)),
              (.21*cos(a),.21*sin(a),.69),.012,.021)
    for i in range(4):
        k.hoop("bark" if i==1 else "basket",(0,0,.661+i*.019),.224,.014)
    for j,c in enumerate(["hide","milk","red","milk","red"]):
        k.turn("cedar" if j==0 else c,(0,-.3-j*.012,.96),[(-.021,.225-.044*j),(.012,.225-.044*j)],24,(pi/2+.22,0,0))
    for s in [-1,1]:
        k.rod("oak",(.12*s,0,1.12),(.73*s,0,1.26),.084,.063)
        k.rod("teal",(.19*s,0,1.139),(.46*s,0,1.194),.14,.102,16)
        k.rod("gold",(.43*s,0,1.189),(.464*s,0,1.197),.11,.11,16)
        k.oval("milk",(.689*s,0,1.255),(.114,.115,.124),detail=3)
        k.oval("milk",(.657*s,-.062,1.33),(.058,.058,.077))
        for i in range(3):
            k.hoop("basket",((.58+i*.022)*s,0,1.234),.083,.015,(0,pi/2,0))
    k.oval("sand",(0,0,1.55),(.308,.269,.301),detail=3)
    for s in [-1,1]:
        k.oval("coal",(.119*s,-.246,1.565),(.031,.021,.046))
        k.oval("milk",(.114*s,-.262,1.58),(.012,.01,.014))
        k.oval("rose",(.174*s,-.222,1.49),(.037,.012,.022),(0,0,.53*s))
    k.tube("bark",[(i*.017,-.259+.00033*i*i,1.457+.0013*i*i) for i in range(-6,7)],.009)
    for i in [-3,0,3]:
        k.rod("bark",(i*.017,-.262,1.441+i*i*.0013),(i*.017,-.262,1.473+i*i*.0013),.006)
    k.hoop("teal",(0,0,1.303),.212,.079)
    k.oval("gold",(.19,-.185,1.323),(.074,.047,.071))
    k.oval("teal",(.33,-.09,1.262),(.19,.055,.055),(0,.32,.34))
    for i,a in enumerate(around(24)):
        k.oval("honey",(.255*cos(a),.255*sin(a),1.714),(.038,.036,.098+.04*sin(a*5)),(0,0,a))
    k.turn("straw",(0,0,0),[(1.69,.423),(1.715,.442),(1.772,.289),(1.932,.2),(1.96,.16)],28)
    k.hoop("basket",(0,0,1.7),.424,.017,n=36)
    k.turn("red",(0,0,0),[(1.755,.296),(1.81,.277)],28)
    for i in range(6):
        a=i*pi/3
        k.oval("milk",(.16+.052*cos(a),-.252,1.802+.052*sin(a)),(.025,.018,.052),(0,pi/2-a,0))
    k.oval("gold",(.16,-.277,1.802),(.045,.032,.045))


if __name__ == '__main__':
    export("training_dummy",training_dummy)
