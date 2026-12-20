"""Blender background authoring for the cedar crossing and lashed cargo float."""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
out = Path(__file__).resolve().parents[1]/'public/models/frontier'
out.mkdir(exist_ok=True)
rng=random.Random(583)
for raft in (False,True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats=[]
    for name,color in zip(['Honey','Cedar','Umber','Hemp','Verdigris','Rivet'],[(.55,.25,.092),(.39,.15,.052),(.17,.058,.021),(.82,.52,.23),(.036,.29,.27),(.12,.095,.074)]):
        mat=bpy.data.materials.new(name)
        mat.diffuse_color=(*color,1)
        mat.use_nodes=True
        mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(*color,1)
        mats.append(mat)
    verts,faces,tones=[],[],[]
    def timber(a,b,w,h,tone,warp=0,bow=0):
        # Octagonal chamfered section, tapered ends, irregular heartwood sweep.
        a,b=Vector(a),Vector(b)
        d=(b-a).normalized()
        u=d.cross(Vector((0,0,1) if abs(d.z)<.9 else (0,1,0))).normalized()
        v=d.cross(u)
        k=len(verts)
        for j in range(9):
            t=j/8
            o=a.lerp(b,t)+Vector((0,0,bow*math.sin(t*math.pi)))+warp*u*math.sin(t*7)
            for x,y in [(-.74,-1),(.74,-1),(1,-.65),(1,.65),(.74,1),(-.74,1),(-1,.65),(-1,-.65)]:
                verts.append(o+(u*x*w+v*y*h)*(.46 if j in (0,8) else .5+rng.random()*.016))
            if j:
                for i in range(8):
                    n=k+8*(j-1)
                    l=(i+1)%8
                    faces.append((n+i,n+l,n+l+8,n+i+8))
                    tones.append(tone)
        faces.extend([tuple(reversed(range(k,k+8))),tuple(range(k+64,k+72))])
        tones.extend([tone,tone])
    r=2 if raft else 12
    w=1.6 if raft else 2.18
    for i in range(10 if raft else 60):
        x=-r+.2+i*.4
        edge=w+rng.uniform(-.04,.07)
        timber((x,-edge,-.088),(x,edge,-.088),.393,.17,rng.choice([0,0,1]),.008)
        for s in (-1,1):
            y=s*(w-.46)
            timber((x,y,-.02),(x,y,.018),.05,.05,5)
    for s in (-1,1):
        y=s*(w-.17)
        timber((-r,y,-.29),(r,y,-.29),.43,.4,2,.02)
        for x in range(-r,r+1,2 if raft else 3):
            x*=.976
            timber((x,y,-.47 if raft else -6),(x,y,.43 if raft else 1.18),.29,.29,2)
            top=.42 if raft else 1.18
            timber((x,y,top-.13),(x,y,top+.035),.34,.34,4)
            for j in range(3):
                z=top-.34+j*.055
                timber((x,y,z),(x,y,z+.055),.34,.34,3)
        if not raft:
            for x in range(-12,12,3):
                for z in (.47,.94):
                    timber((x*.976,y,z),((x+3)*.976,y,z),.125,.14,1,.008,-.084)
                timber((x*.976,y,-1.8),((x+1.52)*.976,y,-.32),.19,.22,1)
                timber(((x+3)*.976,y,-1.8),((x+1.48)*.976,y,-.32),.19,.22,1)
        else:
            timber((-r,s*.5,-.32),(r,s*.5,-.32),.58,.55,1,.01)
    name='salvage_float' if raft else 'cedar_crossing'
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for m in mats:mesh.materials.append(m)
    for p,t in zip(mesh.polygons,tones):p.material_index=t
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_yup=True)
