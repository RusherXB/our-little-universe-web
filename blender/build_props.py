"""Our Little Universe prop workshop. Run in a fresh Blender instance.

blender --background --factory-startup --python blender/build_props.py
Append -- market_stall tea_pavilion to rebuild only selected models.
Blender coordinates are metres, +Z up, -Y towards the player.
"""
from math import sin, cos, pi, tau, radians
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector as V
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "blender" / "assets"
MODELS = ROOT / "public" / "models" / "props"

# Each 128px textile or timber tile covers up to two metres. Lower-frequency
# painted surfaces use small colour chips with a generous guard band for mips.
PATTERNS = {
    "oak": "a85d38", "cedar": "633435", "birch": "dfa964", "plaster": "ffedcc",
    "clay": "d95b38", "teal": "258583", "stone": "ae9988", "slate": "716976",
    "awn": "d95b38", "lagoon": "258583", "canvas": "ffe7b7", "rug": "b64333",
    "basket": "cb8748", "straw": "edbb50",
}
PAINT = dict(zip(
    "gold ink red milk leaf pine rose honey berry bread jade white moss peach sand iron "
    "umber coal sea petal ochre lime plum bark tea brass fish rust linen shadow sky wick".split(),
    "edb458 3f3341 c74631 ffedcc 75954c 22534c f57375 f19438 992e43 f5bd70 298b83 fff7e0 "
    "4f783f ffaf68 e0bc92 453f4a 944637 281f29 5fb4b6 ffafba ca843a bbca5e 653750 704336 "
    "7e4932 edb458 ffe6c0 be512d ebcb88 887672 93c8bf ffd268".split()
))
TILES = [*PATTERNS, *PAINT]


def rgb(hex_color):
    return np.array(list(bytes.fromhex(hex_color)), dtype=np.float32) / 255


def make_atlas():
    """Synthesize in sRGB. Save matching lossless source and web JPEG."""
    pixels = np.ones((512, 512, 4), np.float32)
    y, x = np.mgrid[:128, :128] / 128
    noise = np.random.default_rng(274).normal(0, .014, x.shape)
    weave = .017 * np.sin(x*190) * np.cos(y*210)
    for index, (name, color) in enumerate(PATTERNS.items()):
        tile = np.ones((128, 128, 3)) * rgb(color)
        if name in ("cedar", "oak", "birch", "teal"):
            wave = y*65 + 2*np.sin(x*9 + y*11) + .7*np.sin(x*18 + y*39)
            grain = .06*np.cos(wave) + .025*np.sin(wave*3)
            knots = ((x-.37)*5)**2 + ((y-.58)*13)**2
            grain += np.exp(-knots)*np.sin(knots*10)*.21
            tile *= 1 + grain[..., None]
        elif name in ("awn", "lagoon"):
            # Six broad stripes registered to the six scallops.
            band = np.mod((x-.047)*6/.906, 2)
            tile[band > 1] = rgb("ffedcc" if name == "awn" else "edb458")
            tile[np.abs(band-1.07)<.025] = rgb(color)
            tile *= 1 + weave[..., None]
        elif name == "rug":
            a, b = np.abs(x-.5), np.abs(y-.5)
            d = a*5 + b*7
            tile[np.maximum(a,b) > .35] = rgb("258583")
            tile[(np.mod(d,1)<.12) | (np.abs(np.maximum(a,b)-.39)<.015)] = rgb("edb458")
            tile[np.abs(d-.54)<.19] = rgb("ffedcc")
            tile *= 1 + weave[..., None]
        elif name == "clay":
            row = np.floor(y*5)
            phase = np.mod(8*x+row*.5, 1)
            v = np.mod(y*5, 1)
            tile *= (1 + .10*np.sin(pi*phase)-.22*(v<.12) - .17*(phase<.065) - .08*v)[...,None]
        elif name == "basket":
            interleave = (np.floor(x*22)+np.floor(y*22)) % 2
            tile *= (.77+.3*np.abs(np.sin(np.where(interleave,x,y)*22*pi)))[...,None]
        elif name == "straw":
            tile *= (1+.12*np.sin(y*280 + np.sin(x*7+y*45)*1.3)+noise*3)[...,None]
        else:
            tile *= (1+.033*np.cos(x*16 + np.sin(y*23)) * np.cos(y*8))[...,None]
        ox, oy = (index%4)*128, (3-index//4)*128
        pixels[oy:oy+128,ox:ox+128,:3] = tile + noise[...,None]

    for i, color in enumerate(PAINT.values()):
        ox, oy = 256+(i%8)*32, (i//8)*32
        pixels[oy:oy+32,ox:ox+32,:3] = rgb(color) * np.linspace(.91,1.05,32)[None,:,None].transpose(1,0,2)
    img = bpy.data.images.new("East Haven palette", width=512, height=512, alpha=False)
    img.pixels.foreach_set(np.clip(pixels, 0, 1).ravel())
    bpy.context.scene.render.image_settings.quality = 90
    for ext, fmt in (("png", "PNG"), ("jpg", "JPEG")):
        img.filepath_raw = str(ASSETS / f"stylized_atlas.{ext}")
        img.file_format = fmt
        img.save()
    bpy.data.images.remove(img)


def polar(a, r, z=0):
    return V((cos(a)*r, sin(a)*r, z))


def around(n, start=0):
    return [start+tau*i/n for i in range(n)]


def aligned(a, b):
    return (V(b)-V(a)).to_track_quat('Z', 'Y').to_matrix()


def frame(rot):
    return rot if isinstance(rot, Matrix) else Euler(rot).to_matrix()


class Kit:
    """One draw per named batch. Keep independent parts unwelded and editable."""
    def __init__(self):
        self.parts = {}
        self.part("Woodwork")

    def part(self, name):
        if name not in self.parts:
            bm = bmesh.new()
            bm.faces.layers.int.new("swatch")
            bm.loops.layers.uv.new("UVMap")
            self.parts[name] = bm
        self.bm = self.parts[name]
        self.uv = self.bm.loops.layers.uv.active
        self.chip = self.bm.faces.layers.int.active

    def face(self, verts, color, uv=None, soft=False):
        f = self.bm.faces.new(verts)
        f[self.chip] = TILES.index(color)
        f.smooth = soft
        if uv:
            self.paint(f, uv)
        return f

    def paint(self, face, coords):
        chip = face[self.chip]
        if chip < len(PATTERNS):
            x, y, size = chip%4*128+6, (3-chip//4)*128+6, 116
        else:
            i = chip-len(PATTERNS)
            x, y, size = 256+i%8*32+7, i//8*32+7, 18
        for loop, (u,v) in zip(face.loops, coords):
            loop[self.uv].uv = ((x+size*u)/512, (y+size*v)/512)

    def loft(self, color, rings, soft=False, closed=False, uv=False):
        """Loft equal-length polygonal sections with caps, or close into a torus."""
        rows = [[self.bm.verts.new(p) for p in row] for row in rings]
        n = len(rows[0])
        m = len(rows) if closed else len(rows)-1
        for j in range(m):
            a, b = rows[j], rows[(j+1)%len(rows)]
            for i in range(n):
                k = (i+1)%n
                tc = [(i/n,j/m), ((i+1)/n,j/m), ((i+1)/n,(j+1)/m), (i/n,(j+1)/m)] if uv else None
                self.face([a[i],a[k],b[k],b[i]], color, tc, soft)
        if not closed:
            self.face(list(reversed(rows[0])), color)
            self.face(rows[-1], color)

    def slab(self, color, outline, delta):
        self.loft(color, [outline, [V(v)+V(delta) for v in outline]])

    def box(self, color, p, dims, rot=(0,0,0)):
        w, d, h = (v*.5 for v in dims)
        mat = frame(rot)
        corners = [(-w,-d), (w,-d), (w,d), (-w,d)]
        self.loft(color, [[V(p)+mat@V((x,y,z)) for x,y in corners] for z in (-h,h)])

    def beam(self, color, a, b, w, d=None):
        self.box(color, (V(a)+V(b))*.5, (w,d or w,(V(a)-V(b)).length), aligned(a,b))

    def turn(self, color, p, profile, n=12, rot=(0,0,0), soft=True, phase=0):
        mat = frame(rot)
        self.loft(color, [[V(p)+mat@polar(a,r,z) for a in around(n,phase)] for z,r in profile],
                  soft=soft, uv=True)

    def rod(self, color, a, b, r, end=None, n=8):
        self.turn(color, a, [(0,r), ((V(b)-V(a)).length,end or r)], n, aligned(a,b))

    def oval(self, color, p, radii, rot=(0,0,0), detail=2):
        transform = Matrix.Translation(p) @ frame(rot).to_4x4() @ Matrix.Diagonal((*radii,1))
        vs = bmesh.ops.create_icosphere(self.bm, subdivisions=detail, radius=1, matrix=transform)['verts']
        for v in vs:
            for f in v.link_faces:
                f[self.chip] = TILES.index(color)
                f.smooth = True

    def tube(self, color, pts, radius, n=6, closed=False):
        """Parallel-transport frame prevents twisted joints along the path."""
        pts = list(map(V,pts))
        rows = []
        for i,p in enumerate(pts):
            prev = pts[i-1] if closed or i else p
            nxt = pts[(i+1)%len(pts)] if closed or i+1<len(pts) else p
            tangent = (nxt-prev).normalized()
            if not i:
                axis = tangent.orthogonal()
            across = tangent.cross(axis).normalized()
            axis = across.cross(tangent)
            rows.append([p+radius*(axis*cos(a)+across*sin(a)) for a in around(n)])
        self.loft(color, rows, soft=True, closed=closed, uv=True)

    def hoop(self, color, p, r, thickness, rot=(0,0,0), n=14):
        self.tube(color,[V(p)+frame(rot)@polar(a,r) for a in around(n)],thickness,5,True)

    def project(self, f):
        # Use the longest edge as grain direction. A projection is scaled once
        # per island, never wrapped vertex by vertex across the atlas seam.
        edge = max(f.edges, key=lambda e:e.calc_length())
        u = (edge.verts[1].co-edge.verts[0].co).normalized()
        v = f.normal.cross(u).normalized()
        pavilion_roof = self.parts.get("PavilionRoofShingles") is self.bm
        if f[self.chip] == TILES.index("clay"):
            # The pavilion's diagonal facets need their own eave direction.
            if not pavilion_roof:
                u = V((0,1,0)) if abs(f.normal.x) > .5 else V((1,0,0))
            v = f.normal.cross(u).normalized()
            if v.z < 0:
                v = -v
        center = f.calc_center_median()
        coords = [((l.vert.co-center).dot(u), (l.vert.co-center).dot(v)) for l in f.loops]
        full = TILES[f[self.chip]] in ("rug","clay")
        spans = [max(abs(t[i]) for t in coords)*2 for i in (0,1)]
        def scale(i):
            return max(spans[i], .0001 if full else 1.8125 if f[self.chip]<14 else .28)
        sx, sy = scale(0), scale(1)
        if pavilion_roof and f[self.chip] == TILES.index("clay"):
            sy = max(sy,.66*sx)
        self.paint(f, [(.5+a/sx,.5+b/sy) for a,b in coords])

    def finish(self, name, bm, material):
        self.part(name)
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        # Limit bevels to actual corners. Avoid clamping every timber to the
        # thickness of the smallest screw in its batch.
        for width, segments in ((.018,1),(.008,1),(.003,1)):
            candidates = []
            for e in bm.edges:
                if not e.is_manifold or any(f.smooth for f in e.link_faces):
                    continue
                if e.calc_face_angle() < radians(56) or e.tag:
                    continue
                shortest = min(k.calc_length() for v in e.verts for k in v.link_edges)
                if shortest > width*3.4:
                    candidates.append(e)
                elif width == .003:
                    e.tag = True
            if candidates:
                result = bmesh.ops.bevel(bm, geom=candidates, offset=width, segments=segments,
                                         affect='EDGES', clamp_overlap=True, profile=.5)
                for f in result['faces']:
                    f.smooth = True
                    for e in f.edges:
                        e.tag = True
        bm.normal_update()
        for edge in bm.edges:
            edge.smooth = edge.is_manifold and edge.calc_face_angle() < radians(57)
        for f in bm.faces:
            f.smooth = True
            if not all(l[self.uv].uv.x for l in f.loops) or any(e.tag for e in f.edges):
                self.project(f)
        bm.faces.layers.int.remove(self.chip)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(material)
        weighted = obj.modifiers.new("Joinery normals", "WEIGHTED_NORMAL")
        weighted.mode = 'FACE_AREA_WITH_ANGLE'
        weighted.keep_sharp = True
        weighted.weight = 48
        return obj


def materials():
    atlas = bpy.data.images.load(str(ASSETS / "stylized_atlas.jpg"))
    atlas.filepath = "//stylized_atlas.jpg"
    wood = bpy.data.materials.new("CozyAtlas")
    if bpy.app.version < (5,0,0):
        wood.use_nodes = True
    graph = wood.node_tree
    tex = graph.nodes.new("ShaderNodeTexImage")
    tex.image = atlas
    tex.location = (-580,300)
    surface = graph.nodes.get("Principled BSDF")
    graph.links.new(tex.outputs["Color"], surface.inputs["Base Color"])
    surface.inputs["Roughness"].default_value = .81
    glass = bpy.data.materials.new("LanternGlass")
    if bpy.app.version < (5,0,0):
        glass.use_nodes = True
    lamp = glass.node_tree.nodes.get("Principled BSDF")
    lamp.inputs["Emission Color"].default_value = (1,.66,.24,1)
    lamp.inputs["Emission Strength"].default_value = .75
    lamp.inputs["Base Color"].default_value = (1,.76,.34,1)
    return wood, glass


def reset():
    # In an isolated session only. No factory reset, startup changes, or .blend1 writes.
    bpy.context.preferences.filepaths.save_version = 0
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)


def export(name, build):
    reset()
    kit = Kit()
    build(kit)
    atlas, glass = materials()
    root = bpy.data.objects.new(name + "_Root",None)
    bpy.context.collection.objects.link(root)
    for part, bm in kit.parts.items():
        if not bm.faces:
            bm.free()
            continue
        obj = kit.finish(part, bm, glass if "LanternGlass" in part else atlas)
        obj.parent = root
    bpy.context.view_layer.objects.active = root
    root.select_set(True)
    bpy.context.view_layer.update()
    # Save the front three-quarter view when the source opens.
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            corners = [V(c) for o in root.children for c in o.bound_box]
            view.region_3d.view_distance = max(p.length for p in corners)*2.25
            view.region_3d.view_location = (0,0,max(p.z for p in corners)*.44)
            view.region_3d.view_rotation = Euler((radians(69),0,radians(28))).to_quaternion()
            view.shading.color_type = 'TEXTURE'

    bpy.ops.wm.save_as_mainfile(filepath=str(ASSETS / f"{name}.blend"), relative_remap=False,
                                compress=True, check_existing=False)
    status = bpy.ops.export_scene.gltf(
        filepath=str(MODELS / f"{name}.glb"), export_format='GLB', export_apply=True,
        export_normals=True, export_texcoords=True, export_materials='EXPORT',
        export_image_format='AUTO', export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
        export_draco_normal_quantization=10, export_draco_texcoord_quantization=12)
    if 'FINISHED' not in status:
        raise RuntimeError(f"glTF export failed for {name}")
    print(f"Exported {name}, {len(root.children)} meshes")


def lantern(k, p, r=.12, h=.27):
    x,y,z = p
    for s in (-1,1):
        k.turn("cedar", (x,y,z+s*h*.5), [(-.12*r,1.09*r),(.12*r,1.1*r)],8)
    for a in around(4,pi/4):
        p0 = V(p)+polar(a,r)
        k.rod("gold",p0+V((0,0,-h*.52)),p0+V((0,0,h*.52)),r*.055,n=5)
    name = next(key for key,bm in k.parts.items() if bm is k.bm)
    k.part("LanternGlass")
    k.turn("milk",p,[(-.5*h,r*.7),(-h*.29,r),(h*.29,r),(.5*h,r*.7)],10)
    k.part(name)


def tea(k, p, s=1, cups=2):
    center = V(p)
    k.turn("jade",center,[(z*s,r*s) for z,r in [(0,.085),(.045,.14),(.14,.15),(.21,.085),(.22,.1)]])
    k.turn("gold",center,[(.22*s,.104*s),(.248*s,.066*s),(.26*s,.025*s),(.28*s,.027*s)])
    k.tube("jade",[center+V((x,0,z))*s for x,z in [(.11,.07),(.19,.11),(.23,.2),(.27,.22)]],.03*s)
    k.hoop("gold",center+V((-.15,0,.14))*s,.078*s,.017*s,(pi/2,0,0),10)
    for a in around(cups,-pi*.5):
        cup = center+polar(a,.34*s)
        k.turn("milk",cup,[(0,.035*s),(.09*s,.063*s)],9)
        k.turn("tea",cup,[(.09*s,.054*s),(.094*s,.054*s)],9)


def blooms(k, p, width=.6):
    x,y,z = p
    k.box("oak",p,(width,.22,.16))
    k.box("birch",(x,y-.106,z+.045),(width+.03,.035,.055))
    for i in range(7):
        q = V((x+width*(i-3)/8,y+.03*cos(i*4),z+.095))
        a = i*2.4
        k.oval("leaf" if i%2 else "moss",q,(.115,.065,.067),(0,-.4,a),1)
        k.oval(("rose","honey","milk")[i%3],q+V((0,-.025,.06+.045*sin(i*5))),(.067,.061,.057),detail=1)


def arch_board(k, color, center, width, spring, thickness):
    """Extrude a round-headed door or window with integral lower frame."""
    x,y,z = center
    r = width/2
    outline = [(x-r,y,z),(x+r,y,z)]
    outline.extend((x+r*cos(i*pi/12),y,z+spring+r*sin(i*pi/12)) for i in range(13))
    k.slab(color,outline,(0,thickness,0))


def market(k, teal=False):
    k.part("MarketFrame")
    for s in (-1,1):
        for r in (-1,1):
            top = 2.245+r*.16
            x, y = s*1.56, r*.59
            k.box("cedar",(x,y,top*.5),(.112,.112,top))
            k.beam("oak",(x,y,top-.45),(x-s*.4,y,top-.085),.09)
            k.beam("birch",(x,y,top-.4),(x,y-r*.34,top-.07*r-.06),.075)
        k.beam("cedar",(s*1.56,-.98,1.999),(s*1.56,.82,2.46),.084)
        k.box("oak",(s*1.54,0,.44),(.09,1.18,.8))
        k.box("birch",(0,s*.59,2.184+s*.16),(3.4,.1,.115))
    for i in range(13):
        k.box("birch" if i%3==2 else "oak",((i-6)*.225,-.588,.445),(.217,.074,.84))
    for z in (.09,.83):
        k.box("cedar",(0,-.645,z),(3.11,.07,.105))
    for i in range(6):
        k.box("oak",(0,(i-2.5)*.235,.923),(3.38,.23,.105))
    for z in (1.35,1.71):
        k.box("birch",(0,.45,z),(3.05,.3,.075))
    for s in (-1,1):
        k.rod("iron",(1.27*s,-.77,2.089),(1.27*s,-.77,1.85),.012)
        lantern(k,(1.27*s,-.77,1.73),.115,.23)

    # Two layers share one continuous UV chart with a bound perimeter.
    k.part("MarketAwning")
    nx,ny = 36,9
    layers = []
    for offset in (0,.026):
        grid = []
        for j in range(ny+1):
            v = min(1,j/(ny-1))
            row = []
            for i in range(nx+1):
                u = i/nx
                hem = (.128+.088*abs(sin(6*pi*u))) if j==ny else 0
                z = 2.61-.46*v-.095*sin(pi*v)-hem-.041*sin(pi*u)+.014*cos(12*pi*u)
                row.append(k.bm.verts.new(((u-.5)*3.64,.84-1.86*v+offset*.36,z+offset)))
            grid.append(row)
        for j in range(ny):
            for i in range(nx):
                corners = [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
                k.face([grid[b][a] for a,b in corners],"lagoon" if teal else "awn",
                       [(a/nx,b/ny) for a,b in corners],True)
        layers.append(grid)
    perimeter = ([(i,0) for i in range(nx)]+[(nx,j) for j in range(ny)]
                 +[(nx-i,ny) for i in range(nx)]+[(0,ny-j) for j in range(ny)])
    for (x,y),(u,v) in zip(perimeter,perimeter[1:]+perimeter[:1]):
        k.face([layers[t][b][a] for a,b,t in [(x,y,0),(u,v,0),(u,v,1),(x,y,1)]],"gold",soft=True)

    k.part("MarketWares")
    # Suspended painted orange / nautical shop sign with raised fruit and leaves.
    for x in (-.28,.28):
        k.rod("gold",(x,-.94,2.15),(x,-.94,1.86),.012)
    k.box("cedar",(0,-.94,1.78),(.87,.068,.305))
    k.box("jade" if teal else "red",(0,-.983,1.78),(.805,.036,.239))
    k.oval("gold",(0,-1.011,1.759),(.081,.032,.071))
    k.oval("lime",(.04,-1.013,1.84),(.059,.019,.025),(0,-.41,0),1)
    for s in (-1,1):
        k.box("milk",(.227*s,-1.007,1.786),(.19,.02,.018))
        k.box("milk",(.225*s,-1.007,1.74),(.12,.02,.014))

    for j in range(5):
        for i in range(2):
            center = ((j-2)*.315,.42,1.389+i*.36)
            k.turn(("berry","honey","red")[(i+j)%3],center,[(0,.072),(.13,.078),(.16,.055)],9)
            k.turn("linen",center,[(.16,.075),(.19,.064)],9)
            k.box("milk",(center[0],.344,center[2]+.074),(.076,.012,.053))
    k.box("rug",(.62,-.27,.985),(.633,.86,.02))
    k.box("rug",(.62,-.715,.806),(.633,.029,.38))
    for j,x in enumerate((-1.035,-.35,.585)):
        p = V((x,-.186,.996))
        k.turn("basket",p,[(0,.19),(.18,.297),(.175,.258),(.09,.217)],14)
        k.hoop("birch",p+V((0,0,.18)),.282,.02)
        if j==2:
            for s in (-1,0,1):
                q = p+V((s*.118,0,.23))
                k.oval("bread",q,(.083,.25,.09),(.4,0,s*.095))
                for dy in (-.085,.04):
                    k.box("linen",q+V((0,dy,.083+dy*.4)),(.115,.024,.016),(.4,0,-.31))
        else:
            for i,a in enumerate(around(7)):
                q = p+polar(a,.161 if i else .0,.21 if i else .287)
                k.oval(("honey","red","lime")[(i//4+j)%3],q,(.091,.088,.085))
                k.oval("leaf",q+V((.015,0,.085)),(.052,.025,.019),(0,.33,a),1)
    for x,y,z in [(1.26,-.18,.981),(1.39,-.951,.01)]:
        for s in (-1,1):
            for i in range(3):
                k.box("birch",(x,y+s*.191,z+.058+i*.1),(.455,.038,.081))
            k.box("oak",(x+s*.221,y,z+.158),(.04,.38,.32))
    blooms(k,(1.26,-.18,1.23),.4)
    blooms(k,(-1.07,-.772,.66),.86)
    blooms(k,(1.39,-.951,.307),.487)



def pavilion(k):
    k.part("PavilionDeck")
    k.turn("stone",(0,0,0),[(-.48,5.46),(.24,5.41),(.28,5.46)],8,phase=pi/8)
    k.turn("cedar",(0,0,0),[(.23,5.45),(.345,5.47)],8,phase=pi/8)
    # Lay staggered decking inside the octagonal perimeter.
    for i in range(-14,15):
        y = i*.347
        def plank(t,j):
            edge_y = y+.17*t
            end = min(5.03,5.03*2**.5-abs(edge_y))
            return ((j/5*2-1)*end,edge_y,.42)
        for j in range(5):
            k.slab("oak",[plank(-1,j),plank(-1,j+1),plank(1,j+1),plank(1,j)],(0,0,-.09))
    for a in around(4):
        for i in range(4):
            z = .36-i*.092
            k.box("stone",polar(a,5.18+.33*i,z-.21),(.353,2.65,.42),(0,0,a))
            k.box("birch",polar(a,5.18+.33*i,z-.008),(.37,2.68,.04),(0,0,a))

    k.part("PavilionJoinery")
    corners = around(8,pi/8)
    for i,a in enumerate(corners):
        base = polar(a,4.35)
        k.turn("stone",base,[(.41,.29),(.5,.3),(.72,.237)],8)
        k.turn("cedar",base,[(.66,.17),(3.58,.142)],12)
        for z in (.72,3.31,3.44):
            k.turn("gold",base,[(z,.177),(z+.05,.182)],10)
        k.box("oak",base+V((0,0,3.545)),(.456,.456,.177),(0,0,a))
        b = a+pi/4
        along = (polar(b,4.35)-base).normalized()
        for s in (1,-1):
            start = base if s==1 else polar(b,4.35)
            k.beam("cedar",start+V((0,0,2.97)),start+V((0,0,3.64))+along*.75*s,.135)
        k.beam("oak",polar(a,4.35,3.64),polar(b,4.35,3.64),.21)
        k.beam("cedar",polar(a,4.35,3.47),polar(a,5.83,3.944),.162)
        if i%2 == 0:
            for z,w in [(1.17,.14),(.61,.105)]:
                k.beam("oak",polar(a,4.35,z),polar(b,4.35,z),w)
            for j in range(5):
                mid = base+along*(.533+.565*j)+V((0,0,.88))
                for s in (-1,1):
                    for t in (-1,1):
                        k.beam("cedar",mid+along*s*.263,mid+V((0,0,t*.252)),.052)
                k.oval("gold",mid,(.065,.065,.065),detail=1)

    k.part("PavilionRoofShingles")
    for outer,inner,base_z,peak in [(5.85,1.95,3.96,5.15),(3.18,.32,4.995,6.41)]:
        def pt(a,t):
            return polar(a,outer+(inner-outer)*t,base_z+(peak-base_z)*t-.453*sin(pi*t))
        for i,a in enumerate(corners):
            b = a+pi/4
            # Lay eight courses on each facet. Lower edges lap over the fascia.
            for j in range(8):
                t,u = j/8,(j+1)/8
                k.slab("clay",[pt(a,t),pt(b,t),pt(b,u),pt(a,u)],(0,0,-.084))
            k.beam("cedar",pt(a,0)-V((0,0,.087)),pt(b,0)-V((0,0,.087)),.193)
            k.beam("gold",pt(a,0)-V((0,0,.171)),pt(b,0)-V((0,0,.171)),.055)
            k.tube("cedar",[pt(a,j/8) for j in range(9)],.103,8)
            k.oval("gold",pt(a,0),(.136,.136,.143),detail=1)
    k.turn("brass",(0,0,0),[(6.29,.397),(6.44,.367),(6.51,.14),(6.68,.211),(6.8,.096),(7.16,.018)],12)

    k.part("PavilionLighting")
    for a in corners:
        k.tube("ink",[polar(a+j*pi/32,5.05,3.71-.26*sin(pi*j/8)) for j in range(9)],.021)
        k.rod("gold",polar(a,5.05,3.742),polar(a,5.05,3.4),.021)
        lantern(k,polar(a,5.05,3.22),.222,.426)
        k.rod("red",polar(a,5.05,3),polar(a,5.05,2.84),.015,.041)
    k.part("PavilionTeaSet")
    k.turn("cedar",(0,0,0),[(.42,.524),(.5,.46),(.695,.34),(.72,.905),(.803,.91)],18)
    k.hoop("gold",(0,0,.795),.902,.015,n=18)
    tea(k,(0,-.16,.803),1.04,4)
    for a in around(4, pi/4):
        p = polar(a,1.44,.525)
        # Piped cushions, woven border and stitched corner tufts.
        outline = [(.29,.34),(-.29,.34),(-.34,.29),(-.34,-.29),(-.29,-.34),(.29,-.34),(.34,-.29),(.34,.29)]
        def layer(scale,z):
            return [p+Euler((0,0,a)).to_matrix()@V((x*scale,y*scale,z)) for x,y in outline]
        k.loft("rug",[layer(.9,-.1),layer(1.05,0),layer(.87,.106)],soft=True)
        k.tube("gold",layer(1.04,0),.016,closed=True)
    # Bonsai with a windswept trunk and clipped, staggered foliage pads.
    k.turn("jade",(.35,.422,.8),[(0,.147),(.128,.202),(.16,.202)],10)
    k.tube("bark",[(.36,.44,.93),(.32,.41,1.03),(.45,.4,1.15),(.414,.4,1.29)],.036)
    for i in range(3):
        x = (.219,.59,.396)[i]
        z = 1.12+.109*i
        k.rod("bark",(.39,.42,z-.11),(x,.41,z),.021)
        k.oval(("pine","moss","leaf")[i],(x,.41,z),(.19,.144,.085))


def torii(k):
    k.part("ToriiPillars")
    for s in (-1,1):
        x = s*1.95
        k.turn("stone",(x,0,0),[(-.18,.35),(.16,.34),(.195,.289),(.372,.244)],10)
        k.turn("ink",(x,0,0),[(.36,.265),(.56,.256),(.59,.231)],12)
        k.rod("red",(x,0,.53),(s*1.856,0,4.03),.23,.179,16)
        for z in (.56,3.792):
            k.turn("gold",(x-s*(z-.56)*.027,0,z),[(0,.238),(.057,.239)],12)
        k.box("oak",(s*1.52,0,3.49),(.308,.212,.104),(0,-s*.15,0))
    k.box("red",(0,0,3.3),(4.58,.288,.238))
    for z,h,w,d,color in [(3.866,.134,2.731,.38,"red"),(4,.224,2.86,.53,"slate"),(4.21,.071,2.895,.64,"ink")]:
        rings = []
        for i in range(17):
            u = i/8-1
            rings.append([(u*w,y,z+u*u*.214+t) for y,t in [(-d/2,0),(d/2,0),(d/2,h),(-d/2,h)]])
        k.loft(color,rings)
    k.box("gold",(0,-.179,3.628),(.529,.178,.693))
    k.box("ink",(0,-.279,3.628),(.436,.049,.6))
    k.hoop("gold",(0,-.317,3.628),.132,.02,(pi/2,0,0))
    k.box("gold",(0,-.32,3.628),(.115,.03,.115),(0,pi/4,0))
    k.part("Shimenawa")
    # Three strands of twisted rice straw and folded paper streamers.
    for a in around(3):
        k.tube("linen" if a else "ochre",[(u*1.921,.032*cos(u*46+a),2.74+.351*u*u+.032*sin(u*46+a))
                                       for u in (i/48-1 for i in range(97))],.037,5)
    for i in range(-2,3):
        x = i*.61
        z = 2.74+.351*(x/1.92)**2
        for j in range(3):
            k.box("white",(x+.039*j,-.026-.018*j,z-.072-.112*j),(.102,.017,.194),(.04,-.18 if j%2 else .56,0))



def house(k, style):
    """6 x 5 m East Haven buildings with their threshold facing south."""
    barn, bakery = style == "barn", style == "bakery"
    water = not (barn or bakery)
    ridge, eave = (6.27,3.53) if barn else (5.72,3.42) if bakery else (5.43,3.23)
    door = 1.13 if barn else .765 if bakery else 1.21
    wall = "plaster"
    k.part("EastHavenMasonry")
    k.box(wall,(0,0,eave/2),(6,5,eave))
    k.slab(wall,[(-3,-2.5,eave),(3,-2.5,eave),(0,-2.5,ridge)],(0,5,0))
    k.box("stone",(0,0,-.07),(6.08,5.08,.904))
    for s in (-1,1):
        k.box("cedar",(s*3.005,0,eave-.075),(.15,5.18,.212))
        for t in (-1,1):
            k.box("cedar",(s*2.903,t*2.442,eave/2),(.268,.25,eave))
            k.beam("oak",(s*2.91,t*2.542,eave-.83),(s*2.14,t*2.543,eave-.12),.127)
        k.box("cedar",(0,s*2.49,eave-.076),(6.24,.159,.18))
    for i in range(3):
        k.box("stone",(0,-2.655-.26*i,.03-.11*i),(2*door+.516+.162*i,.31,.614))
    if bakery:
        k.box("stone",(1.722,1.03,4.95),(.68,.65,2.79))
        for z in (5.945,6.314):
            k.box("cedar",(1.722,1.03,z),(.81,.744,.156))
        k.box("ink",(1.722,1.03,6.4),(.58,.46,.05))
    k.part("ClayTileRoof")
    for side in (-1,1):
        def roof(u,y):
            return V((side*3.384*u,y,ridge+.148-(ridge-eave+.27)*u-.125*sin(pi*u)))
        for i in range(9):
            for j in range(3):
                # Lapped terra-cotta tile courses. Each run has a drip edge.
                a,b = -2.87+j*1.914,-2.87+(j+1)*1.914
                u,v = i/9,(i+1)/9+.012
                k.slab("clay",[roof(u,a),roof(v,a),roof(v,b),roof(u,b)],(0,0,-.111))
        for y in (-2.873,2.873):
            k.tube("cedar",[roof(i/8,y)-V((0,0,.132)) for i in range(9)],.129,8)
        for i in range(9):
            y = (i-4)*.657
            k.beam("oak",roof(.84,y)-V((0,0,.136)),roof(1.019,y)-V((0,0,.136)),.145)
        k.beam("cedar",roof(.994,-2.91)-V((0,0,.113)),roof(.994,2.91)-V((0,0,.113)),.151)
    k.rod("rust",(0,-3,ridge+.136),(0,3,ridge+.136),.155,n=12)
    # Raised, segmented arch with timber doors, wrought straps and hinges.
    k.part("Porch")
    arch_board(k,"cedar",(0,-2.605,.335),door*2+.279,1.721,.157)
    arch_board(k,"teal" if not barn else "red",(0,-2.65,.337),door*2,1.722,.08)
    for i in range(-3,4):
        x = i*door/4
        top = 2.06+(door**2-x*x)**.5
        k.box("pine" if not barn else "umber",(x,-2.652,(top+.362)/2),(.019,.032,top-.362))
    for s in (-1,1):
        for z in (.579,1.967):
            k.box("cedar",(s*door*.545,-2.687,z),(.91*door,.077,.101))
            k.rod("gold",(s*door*.847,-2.695,z),(s*door*.847,-2.734,z),.034)
        if not bakery:
            k.beam("birch",(s*door*.917,-2.713,.65),(s*door*.077,-2.713,1.89),.097)
        k.hoop("gold",(s*.136,-2.771,1.26),.086,.021,(pi/2,0,0),10)
        k.rod("gold",(s*.136,-2.646,1.344),(s*.136,-2.79,1.344),.034)
    k.box("stone",(0,-2.622,2.095+door),(.204,.234,.223))
    # Distinct gable crests seen from the trail.
    z = eave+.612
    k.rod("cedar",(0,-2.57,z),(0,-2.517,z),.56,n=18)
    k.rod("jade",(0,-2.602,z),(0,-2.568,z),.47,n=18)
    k.hoop("gold",(0,-2.6,z),.474,.036,(pi/2,0,0),18)
    if barn:
        for s in (-1,1):
            k.oval("red",(s*.104,-2.643,z),(.187,.061,.233))
        k.oval("lime",(.103,-2.667,z+.244),(.134,.035,.064),(0,-.34,0))
        for s in (-1,1):
            for i in range(3):
                k.box("oak",(s*(.835+i*.357),-2.516,eave+.62-i*.154),(.078,.093,1.317-i*.307))
    if bakery:
        k.oval("bread",(0,-2.631,z),(.376,.085,.182),(0,-.231,0))
        for i in (-1,0,1):
            k.box("milk",(.127*i,-2.711,z+.034*i),(.042,.029,.179),(0,.213,0))
        for i in range(12):
            x = (i-5.5)*.225
            color = "milk" if i%2 else "red"
            k.box(color,(x,-2.85,3.022),(.226,.815,.074),(.278,0,0))
            k.oval(color,(x,-3.24,2.863),(.115,.036,.129))
        for s in (-1,1):
            k.beam("cedar",(s*1.223,-2.5,2.409),(s*1.223,-3.219,2.867),.095)
    if water:
        k.oval("milk",(0,-2.676,z),(.287,.069,.139))
        k.slab("gold",[(-.146,-2.706,z),(-.334,-2.706,z-.159),(-.334,-2.706,z+.159)],(0,.055,0))
        k.oval("ink",(.181,-2.741,z+.036),(.032,.024,.032),detail=1)
        for s in (-1,1):
            k.rod("birch",(s*.711,-2.62,eave+.169),(s*1.933,-2.62,eave+.353),.043)
            k.oval("teal",(s*1.825,-2.62,eave+.342),(.326,.061,.136),(0,-s*.146,0))
    # Front flower windows, lit side windows and matching rear trim.
    k.part("Shutters")
    for s in (-1,1):
        x = s*2.084
        k.box("cedar",(x,-2.547,1.646),(.911,.172,1.245))
        k.box("wick",(x,-2.643,1.646),(.774,.034,1.087))
        k.box("birch",(x,-2.678,1.646),(.071,.065,1.116))
        k.box("birch",(x,-2.678,1.691),(.775,.065,.07))
        for t in (-1,1):
            k.box("teal",(x+t*.591,-2.571,1.646),(.269,.115,1.201))
            for h in (1.24,1.974):
                k.box("jade",(x+t*.591,-2.64,h),(.267,.038,.093))
            k.box("cedar",(s*3.021,t*1.064,1.82),(.165,1.324,1.464))
            k.box("sky" if water else "wick",(s*3.105,t*1.064,1.82),(.058,1.173,1.298))
            k.box("oak",(s*3.133,t*1.064,1.82),(.071,1.22,.077))
            k.box("oak",(s*3.145,t*1.064,1.82),(.071,.068,1.33))
            k.box("teal",(s*3.056,t*1.064+.843,1.826),(.114,.307,1.406))
            k.box("teal",(s*3.056,t*1.064-.843,1.826),(.114,.307,1.406))
        blooms(k,(x,-2.73,1.046),1.026)
        k.box("cedar",(s*1.487,2.521,1.79),(1.723,.127,1.553))
        k.box("teal",(s*1.487,2.6,1.79),(1.591,.108,1.403))
        for h in (1.388,2.163):
            k.box("birch",(s*1.487,2.653,h),(1.622,.09,.114))
    k.beam("iron",(-1.312,-2.453,2.617),(-1.312,-2.896,2.617),.064)
    k.rod("gold",(-1.312,-2.856,2.617),(-1.312,-2.856,2.438),.021)
    lantern(k,(-1.312,-2.856,2.263),.136,.356)



def tent(k):
    k.part("ExplorerTentCanvas")
    # Tension between ropes, ground seams and ridge. Loft a hollow, hemmed
    # section along the ridge, keeping the opening clear of the support poles.
    def fabric(u,v):
        return V((u*1.267,1.45-2.9*v,
                  .032 + 1.648*(1-abs(u))-.118*sin(abs(u)*pi)
                  -.099*sin(pi*v)*(1-abs(u))+.023*cos(v*pi*8)*sin(pi*abs(u))))
    sections = []
    for j in range(17):
        row = [fabric(i/8-1,j/16) for i in range(17)]
        sections.append(row+[p-V((0,0,.026)) for p in reversed(row)])
    k.loft("canvas",sections,soft=True,uv=True)
    k.slab("canvas",[fabric(i/8-1,0) for i in range(17)],(0,-.021,0))
    for v in (0,1):
        k.tube("rust",[fabric(i/8-1,v) for i in range(17)],.032)
    for s in (-1,1):
        for u in (.76,.842):
            k.tube("jade",[fabric(s*u,j/16) for j in range(17)],.024)
        flap = [fabric(0,1),fabric(s*.33,1),fabric(s*.666,1),fabric(s,1),
                V((s*.703,-1.487,.06)), V((s*.688,-1.49,.483))]
        k.slab("canvas",flap,(0,-.029,0))
        k.tube("linen",[flap[-1],(.46*s,-1.509,1.056),(0,-1.512,1.677)],.059)
        k.tube("linen",[flap[-1],(.715*s,-1.514,.132)],.068)
        k.rod("teal",(.685*s,-1.505,.439),(.671*s,-1.505,.527),.078)
    k.part("ExplorerTentPoles")
    for y in (-1.397,1.397):
        for s in (-1,1):
            k.rod("cedar",(s*.983,y,-.057),(-s*.072,y,1.778),.034,.024)
    k.tube("oak",[fabric(0,j/16)-V((0,0,.049)) for j in range(17)],.039)
    for s in (-1,1):
        for y in (-1.25,0,1.25):
            k.rod("oak",(s*1.483,y,-.13),(s*1.563,y,.182),.028)
            k.rod("linen",(s*1.516,y,.122),fabric(.59*s,(1.45-y)/2.9),.011,n=5)
    k.part("ExplorerCamp")
    k.box("rug",(0,-.061,.037),(2.011,2.672,.049))
    k.box("jade",(-.35,.105,.103),(.707,1.994,.112))
    k.rod("teal",(-.714,-.771,.266),(.014,-.771,.266),.171,n=14)
    for x in (-.611,-.094):
        k.hoop("cedar",(x,-.773,.266),.166,.025,(0,pi/2,0))
    k.oval("milk",(-.367,.761,.205),(.293,.205,.093))
    k.box("oak",(.811,-1.515,.278),(.451,.29,.547))
    k.box("teal",(.811,-1.675,.246),(.3,.081,.241))
    k.box("birch",(.811,-1.559,.544),(.47,.367,.096))
    k.hoop("cedar",(.811,-1.544,.597),.072,.018,(pi/2,0,0))
    k.box("gold",(.811,-1.724,.367),(.071,.023,.089))
    k.turn("milk",(.414,-1.576,.043),[(0,.066),(.15,.087),(.151,.061),(.045,.05)],10)
    k.hoop("milk",(.502,-1.576,.124),.051,.013,(pi/2,0,0),9)
    k.hoop("gold",(.332,-.824,.4),.058,.011,(pi/2,0,0))
    k.turn("iron",(.332,-.824,.062),[(0,.122),(.08,.119)],10)
    lantern(k,(.332,-.824,.245),.111,.214)


def bench(k):
    k.part("SplitLog")
    # Half rounds cut along the grain, with a hewn plane and bark underneath.
    def section(x):
        return [(x,.221*cos(a),.409+.193*sin(a)) for a in (pi+j*pi/14 for j in range(15))]
    k.loft("bark",[section(-.749),section(.749)])
    for s in (-1,1):
        for r in (.068,.13,.181):
            k.tube("birch",[(s*.751,r*cos(a),.409+r*.86*sin(a)) for a in
                            (pi+.06+j*(pi-.12)/10 for j in range(11))],.005,4)
        for t in (-1,1):
            k.rod("cedar",(.597*s,.137*t,-.035),(.503*s,.047*t,.383),.068,.051,9)
        k.box("cedar",(.502*s,0,.409),(.069,.187,.035))
    k.box("birch",(0,0,.402),(1.484,.434,.039))
    k.beam("oak",(-.56,0,.124),(.56,0,.124),.074)


def hearth(k):
    k.part("CampfireRocks")
    for i,a in enumerate(around(13)):
        k.oval(("slate","stone","shadow")[i%3],polar(a,.894+.024*cos(i*2),.081),
               (.229,.233,.164+.034*sin(i*3)),(.14*cos(i),.264*sin(i),a))
    k.turn("coal",(0,0,0),[(.01,.657),(.082,.61)],14)
    for i,a in enumerate(around(6)):
        k.rod("cedar",polar(a,.685,.119),polar(a+.66,.087,.294),.106,.082)
        k.rod("ochre",polar(a,.701,.118),polar(a,.673,.122),.081)
    k.part("LanternGlass")
    for i,a in enumerate(around(13)):
        k.oval("wick",polar(a,.314+.09*sin(4*i),.115),(.091,.064,.046),detail=1)
    k.part("CampfireTripodKettle")
    for a in around(3,.476):
        k.rod("iron",polar(a,.836,-.038),polar(a,-.072,1.665),.039,.024)
    for z in (1.434,1.484,1.534):
        k.hoop("gold",(0,0,z),.079,.023)
    k.tube("iron",[(.065,0,1.548),(0,0,1.487),(0,0,1.132),(-.051,0,1.08),
                   (-.107,0,1.148),(-.087,0,1.178)],.015)
    k.turn("iron",(0,0,.483),[(0,.127),(.062,.22),(.191,.247),(.281,.194),(.306,.211)],16)
    k.turn("coal",(0,0,.796),[(0,.218),(.045,.116),(.066,.031)],14)
    k.oval("gold",(0,0,.868),(.042,.042,.034))
    k.tube("iron",[(.219*cos(a)-.036*sin(a),0,.743+.366*sin(a))
                   for a in (i*pi/14 for i in range(15))],.014)
    k.tube("iron",[(.199,0,.585),(.31,0,.706),(.36,0,.799)],.039)
    for s in (-1,1):
        k.rod("gold",(s*.181,0,.741),(s*.251,0,.741),.031)


def telescope(k):
    k.part("TelescopeTripod")
    for a in around(3,.321):
        k.beam("cedar",polar(a,.476,-.012),polar(a,.083,1.21),.079,.095)
        k.rod("gold",polar(a,.477,0),polar(a,.443,.105),.061)
        k.rod("brass",polar(a,.342,.402),polar(a,.325,.469),.066)
        k.rod("gold",polar(a,.342,.402),(0,0,.477),.013)
    k.turn("brass",(0,0,0),[(1.143,.152),(1.206,.16),(1.249,.078),(1.372,.089)])
    k.rod("iron",(-.171,0,1.393),(.171,0,1.393),.066)
    k.part("TelescopeBrass")
    # All tube sections share a single sight line, including the finder.
    tilt = radians(16)
    def axis(t,h=0):
        return V((0,cos(tilt)*t-sin(tilt)*h,1.394+sin(tilt)*t+cos(tilt)*h))
    for a,b,r,c in [(-.637,-.51,.054,"iron"),(-.517,-.263,.062,"gold"),(-.277,.219,.085,"cedar"),
                    (.19,.696,.102,"brass"),(.623,.753,.124,"gold"),(.748,.764,.11,"ink"),
                    (.764,.77,.087,"sea")]:
        k.rod(c,axis(a),axis(b),r,n=16)
    for t in (-.274,.031,.196,.583):
        k.rod("gold" if t < .1 else "cedar",axis(t),axis(t+.035),.111,n=16)
    for t in (-.116,.134):
        k.rod("gold",axis(t,.078),axis(t,.174),.018)
    k.rod("iron",axis(-.193,.161),axis(.226,.161),.032)
    k.rod("gold",axis(.176,.161),axis(.237,.161),.041)


def well(k):
    k.part("WellMasonry")
    for j in range(5):
        z = .21*j-.016
        r,R = (.678,1.061) if j==4 else (.711,1.019)
        for i,a in enumerate(around(12,j%2*pi/12)):
            outline = [polar(a+t,d,z) for t,d in [(-.253,r),(-.253,R),(.253,R),(.253,r)]]
            k.slab("stone" if (i+j*7)%4 else "shadow",outline,(0,0,.146 if j==4 else .203))
    k.part("WellWaterSurface")
    k.turn("sea",(0,0,.484),[(0,.743),(.061,.743)],20)
    k.part("WellTimber")
    for s in (-1,1):
        k.box("cedar",(s*.852,0,1.62),(.161,.174,1.534))
        k.beam("oak",(s*.853,0,1.983),(s*.45,0,2.636),.122)
        k.box("birch",(s*.571,0,2.565),(1.383,1.714,.119),(0,.594*s,0))
        k.box("clay",(s*.57,0,2.662),(1.385,1.843,.101),(0,.594*s,0))
        for y in (-.931,.931):
            k.beam("cedar",(0,y,3.084),(s*1.167,y,2.301),.102)
    k.rod("rust",(0,-1,3.058),(0,1,3.058),.092)
    k.rod("oak",(-1.015,0,1.769),(1.076,0,1.769),.089,n=14)
    k.beam("iron",(1.047,0,1.78),(1.047,-.175,1.508),.069)
    k.rod("gold",(1.019,-.175,1.508),(1.214,-.175,1.508),.034)
    k.tube("linen",[(t*.009-.22,.11*cos(t*pi/5),1.769+.11*sin(t*pi/5)) for t in range(51)],.025)
    k.rod("linen",(.218,.108,1.78),(.218,.108,1.42),.02)
    k.tube("iron",[(.218+.145*cos(t*pi/12),.108,1.243+.18*sin(t*pi/12)) for t in range(13)],.013)
    k.turn("oak",(.218,.108,.991),[(0,.122),(.263,.161),(.263,.126),(.064,.096)],10)
    for z,r in [(1.045,.134),(1.22,.161)]:
        k.hoop("iron",(.218,.108,z),r,.013,n=10)



def sea_arch(k):
    k.part("SeaArchStone")
    # Continuous opening with wind-eroded flanks, then separate ledges breaking
    # the silhouette and stratified stone masses at the flooded footings.
    rings = []
    for j in range(23):
        a = min(pi,max(0,(j-2)*pi/18))
        z = 10.33*sin(a)+.24 + min(0,j-2,20-j)*1.95
        x = -11.67*cos(a)
        r = 1.79+.37*cos(j*1.5)+.61*cos(a)**4
        rim = []
        for t in around(9,.106*sin(j*1.29)):
            d = r*(1+.17*cos(t*3+j*1.1)+.103*sin(t*5+j*.7))
            rim.append((x-cos(a)*d*cos(t),.418*sin(j*.84)+d*sin(t)*1.24,z+sin(a)*d*cos(t)))
        rings.append(rim)
    k.loft("stone",rings)
    def slab(color,x,y,z,w,d,h,seed):
        edges = []
        for i,(t,scale) in enumerate([(0,1),(.8,.979),(1,.759)]):
            rim = []
            for j,a in enumerate(around(8,seed*.42)):
                radius = 1+.17*cos(3*a+seed)+.1*sin(5*a+seed*3)
                rim.append((x+cos(a)*w*radius*scale + t*.17,
                            y+sin(a)*d*radius*scale, z+h*(t+.077*cos(a*2+seed))+.15*sin(a)))
            edges.append(rim)
        k.loft(color,edges)
    for s in (-1,1):
        for i in range(5):
            slab(("slate","shadow","stone")[i%3],s*(12.05-.276*i),.38*sin(i*4),
                 -2.72+1.793*i,3.6-.174*i,3.59-.248*i,2.487,i+s*3.1)
        for i,a in enumerate(around(6,.41*s)):
            slab("shadow" if i%2 else "stone",s*12.1+cos(a)*2.72,2.54*sin(a),
                 -2.51,1.69,1.71,3.421+1.03*sin(i+s),2*i+s)
        for i in range(3):
            slab("stone" if i!=1 else "shadow",s*(10.19-i*1.86),.16,5.25+i*1.69,
                 2.62,2.384-.108*i,2.70,i*s)
    for i in range(5):
        slab("stone",2.163*(i-2),.32*cos(i),10.52-.216*(2-i)**2,2.047,1.962,1.80+.274*sin(i),i+4)


def flower(k, floating=False):
    if floating:
        k.part("WaterLanternBase")
        k.turn("cedar",(0,0,0),[(-.012,.266),(.039,.27),(.06,.222)],10)
        k.hoop("gold",(0,0,.046),.245,.014,n=10)
        k.part("WaterLanternPetals")
    else:
        k.part("LilyPadLeaf")
        rim = [polar(a,.419+.017*sin(5*a),.011+.012*sin(3*a)) for a in
               (.237+i*(tau-.474)/26 for i in range(27))]
        k.slab("leaf",[V((0,0,.016)),*rim],(0,0,-.019))
        for a in around(8,pi/8):
            k.rod("lime",(0,0,.017),polar(a,.35,.018+.011*sin(a*3)),.006,.002,n=4)
        k.part("LotusPetals")
    for ring in range(1 if floating else 2):
        for i,a in enumerate(around(9-ring*3,ring*.44)):
            sections = []
            for j in range(5):
                u = j*.25
                span = .042*sin(pi*u)**.7+.004
                r = .103+.223*u if floating else .017+(.176-.08*ring)*u
                z = (.059 if floating else .025) + (.092+ring*.051)*u*u
                sections.append([polar(a,r,z+dz)+polar(a+pi/2,t*span) for t,dz in
                                 [(-1,.011),(0,-.008),(1,.011),(0,.006)]])
            k.loft("petal" if i%2 else "milk",sections,soft=True)
    if floating:
        lantern(k,(0,0,.171),.117,.214)
    else:
        k.oval("gold",(0,0,.099),(.05,.05,.054),detail=1)


def stone_lantern(k):
    k.part("StoneLanternBody")
    k.box("slate",(0,0,.106),(.596,.596,.264))
    k.turn("stone",(0,0,0),[(.223,.278),(.31,.257),(.341,.163),(.826,.132),(.902,.294),(.973,.313)],8)
    k.turn("slate",(0,0,0),[(.972,.311),(1.036,.247)],6)
    for a in around(6):
        k.rod("stone",polar(a,.191,1.025),polar(a,.191,1.342),.047,.051)
    k.turn("slate",(0,0,0),[(1.317,.247),(1.374,.404),(1.411,.419),(1.492,.23),(1.587,.094)],6)
    k.turn("gold",(0,0,0),[(1.577,.09),(1.635,.106),(1.749,.012)],8)
    k.part("LanternGlass")
    k.turn("milk",(0,0,1.18),[(-.151,.167),(.151,.167)],6)


def barrel(k):
    k.part("BarrelStaves")
    def radius(z):
        return .25+.069*sin(z/.72*pi)
    for i,a in enumerate(around(14)):
        k.loft("oak" if i%3 else "birch",[[polar(a+u,radius(z)+d,z) for u,d in
                                           [(-.219,-.032),(-.219,0),(.219,0),(.219,-.032)]]
                                        for z in [0,.184,.366,.542,.72]],soft=True)
    for z in (.018,.671):
        k.turn("oak",(0,0,z),[(-.017,.247),(.021,.247)],14)
    k.turn("cedar",(.117,-.093,.693),[(0,.042),(.019,.034)],8)
    k.part("BarrelHoops")
    for z in (.076,.213,.524,.652):
        r = radius(z)+.004
        k.loft("iron",[[polar(a,d,z+h) for a in around(14,pi/14)]
                       for h,d in [(-.021,r),(.021,r),(.021,r-.019),(-.021,r-.019)]],
               soft=True, closed=True, uv=True)
        for a in around(5):
            k.oval("gold",polar(a,r-.003,z),(.014,.014,.014),detail=1)


def hay(k):
    k.part("HayBaleStraw")
    k.turn("straw",(0,0,.468),[(-.516,.416),(-.456,.468),(0,.484),(.456,.468),(.516,.416)],
           20,(0,pi/2,0))
    for s in (-1,1):
        # Spiralling cut ends rather than a radial fan.
        k.tube("ochre",[(s*.519,r*cos(a),.468+r*sin(a)) for i in range(72)
                        for a,r in [(i*.418,.019+i*.00531)]],.009,4)
        k.hoop("cedar",(s*.278,0,.468),.476,.019,(0,pi/2,0),20)
        for i,a in enumerate(around(20)):
            angle = a+.103*sin(3*i)
            k.rod("linen" if i%2 else "honey",(s*.413,.435*cos(a),.468+.435*sin(a)),
                  (s*(.521+.035*cos(7*i)),.45*cos(angle),.468+.45*sin(angle)),.012,.003,n=4)
    k.tube("cedar",[(-.274,-.482,.47),(-.071,-.486,.431),(.28,-.482,.47)],.014)


def mooring(k):
    k.part("MooringPostWood")
    k.turn("cedar",(0,0,0),[(-.89,.153),(.866,.13),(1.056,.139)],12)
    k.box("oak",(0,0,.876),(.494,.119,.089))
    k.turn("brass",(0,0,0),[(1.013,.146),(1.086,.149),(1.116,.088)],12)
    k.tube("linen",[polar(i*pi/7,.147,.622+i*.00368) for i in range(46)],.026,6)
    k.hoop("iron",(0,0,.497),.138,.019,n=12)


def boat(k):
    k.part("RowboatHull")
    frames = [(-1.35,.514,-.124,.35),(-.936,.73,-.16,.377),(-.084,.814,-.19,.379),
              (.541,.712,-.15,.39),(1.116,.417,-.095,.421),(1.56,.066,.045,.487)]
    profiles = []
    for y,r,b,t in frames:
        cross = [(-1,1),(-.81,.378),(-.52,.128),(0,0),(.52,.128),(.81,.378),(1,1)]
        outer = [(x*r,y,b+(t-b)*z) for x,z in cross]
        inner = [(x*(r-.056),y,b+.048+(t-b-.059)*z) for x,z in reversed(cross)]
        profiles.append(outer+inner)
    k.loft("teal",profiles,soft=True)
    k.slab("cedar",profiles[0][:7],(0,.05,0))
    k.slab("cedar",profiles[-1][:7],(0,-.046,0))
    k.rod("birch",(-.512,-1.335,.356),(.512,-1.335,.356),.042)
    k.part("RowboatTimber")
    for s in (-1,1):
        k.tube("birch",[(r*s,y,t+.006) for y,r,b,t in frames],.042)
        k.tube("milk",[(r*s*.957,y,t-.081) for y,r,b,t in frames],.018)
        for i in range(2):
            k.box("oak",(s*(.109+i*.195),-.246,.065),(.179,1.95,.044))
        k.rod("oak",(s*.48,-.963,.328),(s*.564,.911,.354),.028,.021)
        k.oval("birch",(s*.48,-1.0,.327),(.096,.246,.028))
    for y,w in [(-.937,1.23),(-.178,1.472),(.68,1.134)]:
        k.box("oak",(0,y,.251),(w,.259,.058))
    k.hoop("brass",(0,1.56,.44),.061,.015,(0,pi/2,0),10)


def bistro(k):
    k.part("BistroFurniture")
    k.turn("pine",(0,0,0),[(.016,.15),(.084,.133),(.17,.07),(.565,.053),(.67,.159)],14)
    for a in around(4,pi/4):
        k.tube("pine",[polar(a,r,z) for r,z in [(.061,.147),(.14,.112),(.251,.096),
                                                (.301,.06),(.31,.002)]],.026)
        k.turn("brass",polar(a,.31),[(-.013,.043),(.021,.039)],8)
    k.turn("oak",(0,0,0),[(.659,.452),(.686,.5),(.752,.5),(.765,.48)],28)
    k.hoop("gold",(0,0,.728),.498,.009,n=28)
    k.turn("basket",(0,0,0),[(.764,.37),(.771,.367)],24)
    k.hoop("jade",(0,0,.771),.336,.009,n=24)
    for s in (-1,1):
        base = V((s*.739,0,0))
        k.turn("cedar",base,[(.378,.204),(.42,.229)],16)
        k.turn("teal",base,[(.418,.218),(.449,.218),(.469,.189)],16)
        k.hoop("gold",base+V((0,0,.442)),.219,.008,n=16)
        for a in around(4,pi/4):
            k.rod("oak",base+polar(a,.232,-.013),base+polar(a,.154,.4),.019,.03)
        k.hoop("oak",base+V((0,0,.19)),.198,.016,n=12)
        # Bentwood chair backs with a curved crest and a fan of tapered spindles.
        def back(u,v):
            a = u*(1.14-.09*v)
            r = .195+.071*v
            return base+V((s*r*cos(a),r*sin(a),.409+v*(.524-.08*u*u)))
        for i in range(-3,4):
            k.rod("oak",back(i/3,0),back(i/3,1),.019 if abs(i)==3 else .011,.017)
        k.tube("birch",[back(i/8,.31) for i in range(-8,9)],.017)
        k.tube("oak",[back(i/8,1) for i in range(-8,9)],.034,8)
        for t in (-1,1):
            k.oval("brass",back(t,1),(.034,.034,.034))

    k.part("BistroTrimmings")
    lantern(k,(0,.085,.898),.092,.213)
    k.hoop("brass",(0,.085,1.021),.049,.009,(pi/2,0,0),10)
    for s in (-1,1):
        p = V((s*.243,-.063,.771))
        k.turn("jade",p,[(0,.059),(.015,.118),(.023,.119),(.018,.061)],14)
        k.turn("milk",p,[(.017,.038),(.033,.059),(.097,.078),(.109,.077),(.108,.065),(.048,.045)])
        k.turn("tea",p,[(.084,.058),(.097,.064)])
        k.hoop("gold",p+V((0,0,.106)),.074,.005,n=12)
        k.hoop("milk",p+V((0,-.082,.067)),.03,.01,(0,pi/2,0),10)
    k.turn("milk",(0,-.222,.771),[(0,.075),(.014,.107),(.021,.107)],14)
    for s in (-1,1):
        p = V((.036*s,-.228,.791))
        k.turn("bread",p,[(0,.036),(.023,.041),(.029,.034)],9)
        for a in around(3):
            k.oval("tea",p+polar(a,.018,.029),(.005,.006,.003),detail=1)


def lounger(k):
    k.part("LoungerTimber")
    path = [(-.89,.355),(-.7,.369),(-.56,.372),(-.13,.322),(.163,.307),(.281,.349),
            (.498,.559),(.746,.842),(.944,1.01)]
    for s in (-1,1):
        x = s*.4
        k.tube("birch",[(x,y,z) for y,z in path],.044,8)
        k.beam("oak",(x,-.785,-.063),(x,-.049,.315),.066)
        k.beam("oak",(x,.827,-.063),(x,-.61,.372),.066)
        k.beam("oak",(x,.791,.008),(x,.656,.739),.062)
        for y,z in [(-.617,.37),(-.053,.321),(.657,.74)]:
            k.rod("gold",(x,y,z),(x+s*.056,y,z),.029)
    for y,z in [path[0],(.163,.248),path[-1],(.814,.033),(-.693,.027)]:
        k.rod("birch",(-.415,y,z),(.415,y,z),.037)
    pole = V((.777,.266,0))
    k.turn("birch",pole,[(-.164,.048),(2.298,.038)],10)
    k.turn("gold",pole,[(1.672,.068),(1.763,.067)],10)
    k.turn("gold",pole,[(2.329,.083),(2.384,.093),(2.448,.025)],10)
    k.part("LoungerCloth")
    for i in range(9):
        sections = []
        for y,z in path:
            sections.append([(x,y,z+dz-.031*(1-(x/.39)**2))
                             for j,dz in [(0,0),(1,0),(1,.034),(0,.034)]
                             for x in [((i+j)/9-.5)*.78]])
        k.loft("jade" if i%2==0 else "canvas",sections,soft=True)
    k.rod("canvas",(-.338,.688,.891),(.338,.688,.891),.104,n=14)
    for s in (-1,1):
        k.hoop("rose",(s*.249,.688,.891),.099,.014,(0,pi/2,0))
    # Each panel sweeps from the cap to the ribs with a scalloped valance.
    k.part("ParasolCanvas")
    for i,a in enumerate(around(10)):
        def panel(u,v):
            r = .023+1.193*v
            z = 2.349-.135*v-.332*v*v+.047*v*sin(u*pi)
            return pole+polar(a+u*tau/10,r,z)
        color = "red" if i%2==0 else "canvas"
        sections = []
        for j in range(7):
            row = [panel(t/6,j/6) for t in range(7)]
            sections.append(row+[p-V((0,0,.026)) for p in reversed(row)])
        k.loft(color,sections,soft=True)
        hem = []
        for j in range(9):
            u = j/8
            edge = panel(u,1)
            bottom = edge-V((0,0,.044+.175*sin(u*pi)))
            inset = polar(a+u*tau/10,-.018)
            hem.append([edge,bottom,bottom+inset,edge+inset])
        k.loft(color,hem,soft=True)
        k.tube("gold",[row[1] for row in hem],.009,5)
        k.tube("birch",[panel(0,t/6)-V((0,0,.029)) for t in range(7)],.013,5)
        k.rod("birch",pole+V((0,0,1.721)),panel(0,.61)-V((0,0,.034)),.014,n=5)


def crab(k):
    # The shore animation moves a single mesh sideways along local X.
    k.part("CoastalCrabMesh")
    k.oval("peach",(0,0,.069),(.133,.093,.044))
    k.turn("red",(0,0,.046),[(0,.106),(.047,.156),(.077,.135),(.098,.082)],12)
    for v in k.bm.verts:
        v.co.y *= .74
    for s in (-1,1):
        for i in range(4):
            a = -.619+.31*i
            p = V((s*.105,.102*sin(a),.069))
            knee = V((s*.203*cos(a),.15*sin(a),.083-.007*(i%2)))
            toe = V((s*.248*cos(a),.214*sin(a),-.009))
            k.rod("rust",p,knee,.018,.015,n=5)
            k.rod("honey",knee,toe,.016,.004,n=5)
        k.rod("rust",(s*.115,.04,.064),(s*.194,.126,.103),.025,.022)
        k.oval("red",(s*.206,.122,.108),(.061,.048,.047))
        for t in (-1,1):
            k.loft("red",[[(s*(.207+t*x)+r*cos(a),y,z+r*sin(a)) for a in around(7)]
                          for x,y,z,r in [(.027,.132,.116,.028),(.039,.163,.124,.023),
                                          (.034,.193,.143,.017),(.018,.217,.153,.005)]],soft=True)
        k.rod("honey",(s*.061,.071,.083),(s*.065,.095,.143),.017,.012)
        k.oval("coal",(s*.065,.097,.146),(.023,.021,.027))
        k.oval("white",(s*.063,.114,.157),(.008,.007,.008),detail=1)
        for i in range(3):
            k.oval("peach",(s*(.062+.016*(i%2)),.025*i-.029,.143),
                   (.012,.009,.005),detail=1)


def fish(k):
    # aquatic.js rotates the mesh through pi before tinting and bending its tail.
    # Keep the snout at Blender +Y and the forked caudal fin at -Y.
    k.part("CozyFishBody")
    body = [(-.206,.013,.019),(-.136,.033,.039),(-.048,.061,.075),(.041,.079,.092),
            (.106,.068,.082),(.163,.042,.049),(.199,.016,.015)]
    k.loft("white",[[(w*cos(a),y,h*sin(a)) for a in around(10)] for y,w,h in body],soft=True)
    k.slab("fish",[(-.007,y,z) for y,z in [(-.163,0),(-.257,.062),(-.343,.095),(-.297,.019),
                                           (-.281,0),(-.297,-.019),(-.343,-.095),(-.257,-.062)]],
           (.014,0,0))
    for s in (-1,1):
        k.oval("linen",(s*.069,.017,-.013),(.017,.076,.033),(.281,s*.12,-s*.409),detail=1)
        k.oval("ink",(s*.054,.13,.022),(.012,.017,.018),detail=1)
        k.oval("white",(s*.065,.132,.027),(.004,.006,.006),detail=1)
    k.slab("fish",[(-.006,.089,.067),(-.006,-.032,.115),(-.006,-.112,.08),
                   (-.006,-.09,.044)],(.012,0,0))
    k.oval("linen",(0,.19,-.003),(.021,.013,.011),detail=1)


BUILDERS = {
    "tea_pavilion": pavilion,
    "torii_gate": torii,
    "market_stall": market,
    "market_stall_teal": lambda k: market(k, teal=True),
    "coastal_bakery": lambda k: house(k, "bakery"),
    "orchard_barn": lambda k: house(k, "barn"),
    "boat_house": lambda k: house(k, "boat"),
    "explorer_tent": tent,
    "campfire_hearth": hearth,
    "split_log_bench": bench,
    "observatory_telescope": telescope,
    "wishing_well": well,
    "sea_arch": sea_arch,
    "lily_pad": flower,
    "water_lantern": lambda k: flower(k, floating=True),
    "stone_lantern": stone_lantern,
    "harbor_barrel": barrel,
    "hay_bale": hay,
    "mooring_post": mooring,
    "wooden_rowboat": boat,
    "bistro_set": bistro,
    "beach_lounger": lounger,
    "fish_school": fish,
    "coastal_crab": crab,
}


def main():
    names = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    unknown = set(names).difference(BUILDERS)
    if unknown:
        raise ValueError(f"Unknown prop names: {', '.join(sorted(unknown))}")
    ASSETS.mkdir(parents=True, exist_ok=True)
    MODELS.mkdir(parents=True, exist_ok=True)
    if not names or not (ASSETS / "stylized_atlas.jpg").exists():
        make_atlas()
    for name in names or BUILDERS:
        export(name, BUILDERS[name])


if __name__ == "__main__":
    main()
