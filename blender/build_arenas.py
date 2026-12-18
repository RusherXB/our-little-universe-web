"""The Companions' vaults. All meshes in metres facing -Y."""
from math import sin, cos, pi, tau
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import build_props as workshop
from build_props import polar, around, lantern


def export(name, build):
    old=workshop.MODELS
    if name=="dungeon_portal":
        workshop.MODELS=old.parent
    try:
        workshop.export(name,build)
    finally:
        workshop.MODELS=old


def gem(k,p,r,stone='sky'):
    axis=(pi/2,0,0)
    k.turn('gold',p,[(-.05,r),(.05,r*.92)],8,axis,False)
    k.turn(stone,p,[(.051,r*.8),(.12,r*.62),(.18,.14*r)],8,axis,False)


def dungeon_portal(k):
    # Voussoirs alternate around a continuous lapis crown.
    axis=(pi/2,0,0)
    def arc(col,a,b,r,s,w):
        rings=[]
        for i in range(5):
            u=a+(b-a)*i/4
            rings.append([(cos(u)*t,y,1.62+sin(u)*t) for t,y in
                          [(r,-w+.04),(r+.04,-w),(s-.04,-w),(s,-w+.04),(s,w),(r,w)]])
        k.loft(col,rings)
    for i in range(18):
        a=tau*i/18
        arc('slate',a-.17454,a+.17454,1.65,2.02,.3)
        arc('stone',a-.166,a+.166,1.93,2.18+.033*cos(a*9),.35)
        arc('teal',a-.17,a+.17,1.68,1.93,.34)
        for s in (-1,1):
            k.oval('gold',(2.065*cos(a),s*.37,1.62+2.065*sin(a)),(.051,.032,.051))
        k.part('LanternGlass')
        for s in (-1,1):
            pts=[(cos(a+u)*r,s*.358,1.62+sin(a+u)*r) for u,r in
                 [(-.08,1.813),(-.047,1.88),(0,1.735),(.047,1.88),(.08,1.813)]]
            k.tube('milk',pts,.018)
        k.part('Arch')
    for y in (-.36,.36):
        for r in [1.685,1.932]:
            k.hoop('gold',(0,y,1.62),r,.03,axis,64)
    for s in [-1,1]:
        x=s*2.04
        for col,profile in [
          ('slate',[(-.64,.7),(.2,.7),(.29,.61)]),
          ('gold',[(.29,.61),(.36,.58)]),
          ('stone',[(.36,.55),(.56,.54),(.68,.45),(1.92,.39),(2.18,.54),(2.25,.5)]),
          ('gold',[(2.22,.52),(2.3,.58),(2.37,.48)]),
          ('slate',[(2.37,.43),(2.53,.36),(2.56,.23)])]:
            k.turn(col,(x,0,0),profile,8,soft=False,phase=pi/8)
        gem(k,(x,-.44,1.45),.26)
        lantern(k,(x,0,2.83),.19,.56)
        k.turn('teal',(x,0,3.11),[(-.02,.255),(.07,.158),(.21,.024)])
        # Wings of the heraldic seal
        for i in range(3):
            z=3.68-i*.16
            k.slab('gold' if i==0 else 'birch',[(s*.12,-.4,z),(s*.93,-.4,z+.28),
                  (s*.75,-.4,z+.04),(s*.16,-.4,z-.13)],(0,.2,0))
    gem(k,(0,-.47,3.64),.44,'jade')
    k.part('LanternGlass')
    k.slab('milk',[(r*sin(a),-.67,3.64+r*cos(a)) for a,r in
           zip(around(8),[.235,.06,.158,.06,.235,.06,.158,.06])],(0,.03,0))


def treasure_chest(k):
    for i in range(4):
        for s in [-1,1]:
            k.beam("oak",(-.69,.432*s,.14+i*.116),(.69,.432*s,.14+i*.116),.111,.065)
            k.beam("cedar",(.657*s,-.4,.14+i*.116),(.657*s,.4,.14+i*.116),.105,.072)
    for z in [.066,.585]:
        k.box('gold',(0,0,z),(1.42,.98,.08))
    for s in [-1,1]:
        for y in [-.44,.44]:
            k.box('brass',(.558*s,y,.329),(.11,.109,.54))
            for z in [.16,.455]:
                k.oval('ochre',(.558*s,y*1.15,z),(.033,.026,.033))
    # Treasure lies beneath the separate rolltop.
    for i in range(30):
        x=(i%6-2.5)*.18
        y=(i//6-2)*.148
        k.oval('honey' if i%2 else 'gold',(x,y,.63),(.13,.13,.05+.11*cos(i*2.4)**2))
    k.part('Rolltop')
    for j in range(11):
        a=j*pi/11
        k.loft("teal",[[ (x,-.474*cos(a+u),.627+.36*sin(a+u)) for x,u in
                [(-.7,.003),(.7,.003),(.7,.282),(-.7,.282)] ],
                [(x,-.44*cos(a+u),.627+.325*sin(a+u)) for x,u in
                [(-.7,.003),(.7,.003),(.7,.282),(-.7,.282)]]])
    for s in [-1,1]:
        k.slab('cedar',[(s*.686,-.45*cos(j*pi/14),.627+.34*sin(j*pi/14)) for j in range(15)],(-s*.058,0,0))
        k.loft("brass",[[(s*x,-r*cos(a),.627+(r-.11)*sin(a)) for x,r in
               [(.5,.51),(.61,.51),(.61,.45),(.5,.45)]] for a in [j*pi/14 for j in range(15)]])
    gem(k,(0,-.506,.58),.21,'sky')


def vault_bay(k):
    # One 15-degree wedge, wall and recessed brass star dial.
    def wedge(c,r,s,h,b,start,count):
        k.loft(c,[[(a*sin(t),16.5-a*cos(t),z) for a,z in
                   [(r,h),(s,h),(s,b),(r,b)]] for t in
                   [start+count*i/6 for i in range(7)]])
    q=pi/24
    for i in range(5):
        r=.01+i*3.31
        wedge('slate' if i%2 else 'stone',r,r+3.307,-.27,0,-q+.0002,2*q-.0004)
    for r in (3.32,9.945,13.255,15.94):
        wedge('gold',r-.047,r+.047,-.03,.012,-q,2*q)
    k.slab('gold',[(0,1.34,.014),(.32,2.25,.014),(0,3.1,.014),(-.32,2.25,.014)],(0,0,-.027))
    k.part('Cloister')
    wedge('slate',16.56,18.25,-1,5.15,-q,2*q)
    for j in range(6):
        for i in range(2):
            wedge('stone' if j%2 else 'slate',16.52,18.04,j*.79,j*.79+.766,-q+q*i+.001,q-.002)
    for r,h,y in [(16.34,.36,.06),(16.32,.34,4.68),(16.38,.18,1.04)]:
        wedge('teal',r,18,y,y+h,-q,2*q)
        wedge('gold',r-.012,18,y+h,y+h+.04,-q,2*q)


def prism_cluster(k):
    k.turn('slate',(0,0,0),[(-.2,.78),(.16,.83),(.3,.69)],8,soft=False)
    k.hoop('gold',(0,0,.24),.75,.05)
    for j in range(6):
        a=j*tau/5
        h=3.85 if j==5 else 1.3+.86*cos(j*7.06)**2
        dx=0 if j==5 else .38
        k.part('Facets')
        k.turn('white',(dx*cos(a),dx*sin(a),.22),
               [(0,h*.077),(.73*h,h*.105),(.85*h,h*.096),(h,.03)],
               6,(-dx*sin(a),dx*cos(a),0),False)
        k.part('Setting')
        k.turn('gold',(dx*cos(a),dx*sin(a),.22),
               [(.21*h,h*.1),(.24*h,h*.1)],6,(-dx*sin(a),dx*cos(a),0),False)


if __name__=="__main__":
    for model in [dungeon_portal,treasure_chest,vault_bay,prism_cluster]:
        export(model.__name__,model)
