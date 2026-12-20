"""Blender --background --factory-startup --python-exit-code 1 --python blender/pass3/blender_audit.py
Import the exported bytes in an independent implementation. No .blend file is written.
"""
from pathlib import Path
import bpy,bmesh
from math import isfinite
from collections import Counter
import sys

def verify(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False)
    result=Counter()
    for obj in bpy.context.scene.objects:
        if obj.type=='ARMATURE':
            result['bones']+=len(obj.data.bones)
            assert all(isfinite(x) for b in obj.data.bones for row in b.matrix_local for x in row)
        if obj.type!='MESH' or obj.name.startswith('Icosphere') or obj.hide_render:continue
        mesh=obj.data
        assert not mesh.validate(verbose=True),path
        bm=bmesh.new()
        bm.from_mesh(mesh)
        result['triangles']+=len(bm.calc_loop_triangles())
        result['open']+=sum(not e.is_manifold for e in bm.edges)
        result['winding']+=sum(not e.is_contiguous for e in bm.edges if e.is_manifold)
        result['degenerate']+=sum(f.calc_area()<1e-14 for f in bm.faces)
        # Separate loft shells intentionally intersect. Check each closed component.
        for f in bm.faces:f.tag=False
        for f in bm.faces:
            if f.tag:continue
            todo=[f];f.tag=True
            volume=0
            center=f.verts[0].co.copy()
            while todo:
                cur=todo.pop()
                volume+=(cur.verts[0].co-center).dot(cur.normal)*cur.calc_area()
                for edge in cur.edges:
                    for other in edge.link_faces:
                        if not other.tag:other.tag=True;todo.append(other)
            result['inverted']+=volume<=0
            result['shells']+=1
        bm.free()
    print('CHECK',path.name,dict(result),flush=True)
    return result['triangles']>0 and not any(result[k] for k in ['open','winding','degenerate','inverted'])

workers=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
paths=[p for p in Path('public/models/pass3').glob('*/*.glb') if not workers or p.parent.name in workers]
assert paths
failed=[p.name for p in paths if not verify(p.resolve())]
print('Checked',len(paths),'failed',failed)
if failed:raise ValueError(failed)

