import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_BLEND_DIR = r"D:\Our Little Universe\blender\assets"
OUT_GLB_DIR = r"D:\Our Little Universe\public\models\props"
ATLAS_PATH = os.path.join(OUT_BLEND_DIR, "stylized_atlas.jpg")

os.makedirs(OUT_BLEND_DIR, exist_ok=True)
os.makedirs(OUT_GLB_DIR, exist_ok=True)

TAU = 2.0 * math.pi


def hash2(x, y):
    n = (x * 1597334677 ^ y * 3812015801) & 0xFFFFFFFF
    n = ((n ^ (n >> 16)) * 2246822519) & 0xFFFFFFFF
    return ((n ^ (n >> 13)) & 0xFFFFFFFF) / 4294967295.0


def clamp01(v):
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)


def mix_rgb(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def build_stylized_atlas():
    """Paint a crisp 512x512 stylized albedo tile atlas (4x4 grid of 128px swatches)."""
    size = 512
    tile = 128
    img = bpy.data.images.new("StylizedAtlas", width=size, height=size, alpha=False)
    buf = [0.0] * (size * size * 4)

    def set_px(px, py, r, g, b):
        idx = (py * size + px) * 4
        buf[idx] = clamp01(r)
        buf[idx + 1] = clamp01(g)
        buf[idx + 2] = clamp01(b)
        buf[idx + 3] = 1.0

    # Swatch layout (col 0..3, row 0..3 in Blender UV space, y bottom-to-top):
    # (0,3) Warm Oak Wood      (1,3) Dark Cedar Timber    (2,3) Bleached Driftwood   (3,3) Honey Birch Wood
    # (0,2) Terracotta Shingle (1,2) Teal Shingle/Paint   (2,2) Cream Stucco Stone   (3,2) Weathered Flagstone
    # (0,1) Coral/Cream Awning (1,1) Teal/Cream Awning    (2,1) Indigo/Gold Sail     (3,1) Woven Rug Pattern
    # (0,0) Wicker Basket Weave(1,0) Golden Straw Hay     (2,0) Twisted Hemp Rope    (3,0) Solid Foliage / Accent
    swatches = {
        (0, 3): ("wood", (0.64, 0.36, 0.21), (0.49, 0.26, 0.14)),
        (1, 3): ("wood", (0.37, 0.19, 0.14), (0.24, 0.12, 0.10)),
        (2, 3): ("wood", (0.76, 0.62, 0.45), (0.58, 0.45, 0.32)),
        (3, 3): ("wood", (0.85, 0.66, 0.42), (0.68, 0.49, 0.29)),
        (0, 2): ("shingle", (0.82, 0.30, 0.16), (0.58, 0.19, 0.10)),
        (1, 2): ("shingle", (0.13, 0.49, 0.54), (0.08, 0.34, 0.39)),
        (2, 2): ("stone", (0.86, 0.80, 0.72), (0.72, 0.65, 0.58)),
        (3, 2): ("masonry", (0.68, 0.62, 0.59), (0.46, 0.41, 0.40)),
        (0, 1): ("stripe", (0.94, 0.44, 0.24), (0.99, 0.93, 0.81)),
        (1, 1): ("stripe", (0.15, 0.51, 0.56), (0.99, 0.93, 0.81)),
        (2, 1): ("canvas", (0.98, 0.91, 0.77), (0.90, 0.79, 0.62)),
        (3, 1): ("rug", (0.78, 0.29, 0.20), (0.94, 0.78, 0.44)),
        (0, 0): ("wicker", (0.78, 0.54, 0.29), (0.56, 0.35, 0.17)),
        (1, 0): ("straw", (0.91, 0.73, 0.27), (0.72, 0.52, 0.15)),
        (2, 0): ("rope", (0.77, 0.60, 0.39), (0.55, 0.40, 0.24)),
        (3, 0): ("soft", (0.95, 0.95, 0.95), (0.86, 0.86, 0.86)),
    }

    for row in range(4):
        for col in range(4):
            kind, c1, c2 = swatches[(col, row)]
            x0, y0 = col * tile, row * tile
            for dy in range(tile):
                for dx in range(tile):
                    u, v = dx / tile, dy / tile
                    n = hash2(dx + col * 131, dy + row * 197) - 0.5
                    rgb = c1
                    if kind == "wood":
                        plank = (dx // 32) % 2
                        seam = 0.78 if (dx % 32 == 0 or dx % 32 == 31) else 1.0
                        grain = 0.5 + 0.5 * math.sin(v * 22.0 + math.sin(u * 40.0) * 1.4 + plank * 1.7)
                        rgb = mix_rgb(c1, c2, clamp01(grain * 0.55 + n * 0.18))
                        rgb = (rgb[0] * seam, rgb[1] * seam, rgb[2] * seam)
                    elif kind == "shingle":
                        r_idx = dy // 24
                        su = (u * 5.0 + (r_idx % 2) * 0.5) % 1.0
                        sv = (dy % 24) / 24.0
                        seam = 0.72 if (sv < 0.1 or su < 0.06 or su > 0.94) else 1.0
                        vary = hash2(r_idx * 17, int(u * 5.0 + r_idx * 0.5)) * 0.55 + sv * 0.35
                        rgb = mix_rgb(c1, c2, clamp01(vary + n * 0.1))
                        rgb = (rgb[0] * seam, rgb[1] * seam, rgb[2] * seam)
                    elif kind == "stone":
                        wave = 0.5 + 0.5 * math.sin(u * 18.0 + math.cos(v * 14.0))
                        rgb = mix_rgb(c1, c2, clamp01(wave * 0.38 + n * 0.25))
                    elif kind == "masonry":
                        r_idx = dy // 26
                        su = (u * 4.0 + (r_idx % 2) * 0.5) % 1.0
                        sv = (dy % 26) / 26.0
                        mortar = sv < 0.11 or su < 0.08 or su > 0.92
                        vary = hash2(r_idx * 29, int(u * 4.0 + r_idx * 0.5))
                        rgb = mix_rgb(c1, c2, clamp01(vary * 0.6 + n * 0.2)) if not mortar else mix_rgb(c2, (0.34, 0.31, 0.32), 0.45)
                    elif kind == "stripe":
                        band = int(u * 6.0) % 2
                        weave = 0.96 + 0.04 * math.sin(v * 90.0) + n * 0.04
                        base = c1 if band == 0 else c2
                        rgb = (base[0] * weave, base[1] * weave, base[2] * weave)
                    elif kind == "canvas":
                        weave = 0.5 + 0.5 * math.sin(u * 64.0) * math.cos(v * 64.0)
                        rgb = mix_rgb(c1, c2, clamp01(weave * 0.35 + n * 0.18))
                    elif kind == "rug":
                        border = u < 0.12 or u > 0.88 or v < 0.12 or v > 0.88
                        diamond = abs(((u * 4.0) % 1.0) - 0.5) + abs(((v * 4.0) % 1.0) - 0.5) < 0.48
                        rgb = (0.14, 0.43, 0.47) if border else (c2 if diamond else c1)
                        rgb = (rgb[0] * (0.94 + n * 0.1), rgb[1] * (0.94 + n * 0.1), rgb[2] * (0.94 + n * 0.1))
                    elif kind == "wicker":
                        gx, gy = int(u * 12.0), int(v * 12.0)
                        phase = (gx + gy) % 2
                        loc = ((u * 12.0) % 1.0) if phase == 0 else ((v * 12.0) % 1.0)
                        rgb = mix_rgb(c2, c1, clamp01(math.sin(loc * math.pi) * 0.9 + n * 0.12))
                    elif kind == "straw":
                        streak = 0.5 + 0.5 * math.sin(v * 48.0 + hash2(dx // 3, dy // 16) * 5.0)
                        rgb = mix_rgb(c2, c1, clamp01(streak * 0.72 + n * 0.28))
                    elif kind == "rope":
                        twist = 0.5 + 0.5 * math.sin((u * 16.0 + v * 16.0) * math.pi)
                        rgb = mix_rgb(c2, c1, clamp01(twist * 0.8 + n * 0.15))
                    else:
                        rgb = mix_rgb(c1, c2, clamp01(0.5 + n * 0.12))
                    set_px(x0 + dx, y0 + dy, *rgb)

    img.pixels.foreach_set(buf)
    img.filepath_raw = ATLAS_PATH
    img.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = 92
    img.save()
    return img


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def reset_mats():
    img = bpy.data.images.load(ATLAS_PATH, check_existing=True)
    return make_materials(img)


def make_materials(atlas_img):
    mats = {}

    def make_atlas_mat(name, base_col=(1.0, 1.0, 1.0), rough=0.82):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Specular IOR Level"].default_value = 0.15
        if atlas_img is not None:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = atlas_img
            tex.interpolation = 'Linear'
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs["B"].default_value = (*base_col, 1.0)
            nt.links.new(tex.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            bsdf.inputs["Base Color"].default_value = (*base_col, 1.0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return m

    mats["atlas"] = make_atlas_mat("CozyAtlas", (1.0, 1.0, 1.0), 0.85)
    # Keep non-atlas materials independent so non-atlas GLBs stay compact (~3-15 KB)
    saved_atlas = atlas_img
    atlas_img = None
    mats["brass"] = make_atlas_mat("BrassTrim", (0.93, 0.72, 0.34), 0.42)
    mats["iron"] = make_atlas_mat("IronDark", (0.20, 0.17, 0.21), 0.65)
    mats["coral"] = make_atlas_mat("CrabCoral", (0.92, 0.39, 0.22), 0.65)
    mats["cliff"] = make_atlas_mat("CliffLimestone", (0.47, 0.44, 0.48), 0.90)
    mats["lotus"] = make_atlas_mat("LotusPink", (0.99, 0.69, 0.80), 0.72)
    mats["pad"] = make_atlas_mat("LilyGreen", (0.27, 0.62, 0.30), 0.78)
    mats["pondwater"] = make_atlas_mat("WellWater", (0.12, 0.46, 0.54), 0.25)
    atlas_img = saved_atlas

    # Frosted paper/lantern glass & campfire embers tagged specifically so Three.js drives day/night emissive tint!
    glass = bpy.data.materials.new("LanternGlass")
    glass.use_nodes = True
    nt = glass.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.88, 0.55, 1.0)
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.85, 0.45, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 0.8
    bsdf.inputs["Roughness"].default_value = 0.9
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["glass"] = glass
    return mats


def map_bm_swatch(bm, col, row, scale_uv=1.0, margin=0.03):
    """Assign clean box-projected UVs onto [col, row] tile of the 4x4 StylizedAtlas."""
    uv_layer = bm.loops.layers.uv.verify()
    u0 = (col + margin) * 0.25
    v0 = (row + margin) * 0.25
    span = (1.0 - 2.0 * margin) * 0.25
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            p = loop.vert.co
            if ay >= ax and ay >= az:
                lu, lv = p.x * scale_uv, p.z * scale_uv
            elif ax >= az:
                lu, lv = p.z * scale_uv, p.y * scale_uv
            else:
                lu, lv = p.x * scale_uv, p.y * scale_uv
            lu = (lu % 1.0)
            lv = (lv % 1.0)
            loop[uv_layer].uv = (u0 + lu * span, v0 + lv * span)


def finalize_mesh(bm, name, mat, swatch=None, uv_scale=0.5, bevel_w=0.0, bevel_segs=2, smooth=True, weld_dist=1e-4):
    if weld_dist > 0:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld_dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_w > 0 and len(bm.edges) > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel_w, segments=bevel_segs, affect='EDGES', clamp_overlap=True, profile=0.5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if swatch is not None:
        map_bm_swatch(bm, swatch[0], swatch[1], uv_scale)
    if smooth:
        for f in bm.faces:
            f.smooth = True
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def add_cylinder(bm, r_bot, r_top, height, segs=12, center=(0, 0, 0), rot=(0, 0, 0), cap_ends=True):
    ret = bmesh.ops.create_cone(
        bm, cap_ends=cap_ends, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=height
    )
    verts = ret["verts"]
    mat = Matrix.Translation(center) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    return verts


def add_box(bm, sx, sy, sz, center=(0, 0, 0), rot=(0, 0, 0)):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    mat = Matrix.Translation(center) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    return verts


def add_loft(bm, rings, close_loop=False, cap_ends=True):
    """Build smooth closed or open lofted rings of equal vertex counts."""
    ring_verts = []
    for ring in rings:
        ring_verts.append([bm.verts.new(pt) for pt in ring])
    n = len(rings[0])
    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        for i in range(n):
            ni = (i + 1) % n if close_loop else (i + 1 if i + 1 < n else -1)
            if ni < 0:
                continue
            try:
                bm.faces.new([a[i], a[ni], b[ni], b[i]])
            except ValueError:
                pass
    if cap_ends and close_loop and len(ring_verts) >= 2:
        try:
            bm.faces.new(list(reversed(ring_verts[0])))
            bm.faces.new(ring_verts[-1])
        except ValueError:
            pass
    return ring_verts


def export_asset(objs, name, blend_only=False):
    bpy.ops.object.select_all(action='DESELECT')
    root = bpy.data.objects.new(name + "_Root", None)
    bpy.context.collection.objects.link(root)
    for o in objs:
        o.parent = root
        o.select_set(True)
    root.select_set(True)
    bpy.context.view_layer.objects.active = root

    blend_path = os.path.join(OUT_BLEND_DIR, f"{name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    if not blend_only:
        glb_path = os.path.join(OUT_GLB_DIR, f"{name}.glb")
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            export_format='GLB',
            use_selection=True,
            export_apply=True,
            export_normals=True,
            export_texcoords=True,
            export_materials='EXPORT',
            export_image_format='AUTO',
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_draco_position_quantization=14,
            export_draco_normal_quantization=10,
            export_draco_texcoord_quantization=12,
        )
    print(f"Exported {name}.glb cleanly ({len(objs)} meshes)")


# ==============================================================================
# 1. LANTERN ISLET COASTAL TEA PAVILION (`tea_pavilion.glb`)
# ==============================================================================
def build_tea_pavilion(mats):
    clear_scene()
    objs = []

    # Octagonal stone masonry foundation skirt + raised chamfered timber floor (`deckTop = 0.36m`)
    bm = bmesh.new()
    add_cylinder(bm, 5.45, 5.25, 0.72, segs=8, center=(0, 0, -0.04))
    objs.append(finalize_mesh(bm, "PavilionStonePlinth", mats["atlas"], (3, 2), 0.35, bevel_w=0.04))

    bm = bmesh.new()
    add_cylinder(bm, 4.92, 4.88, 0.14, segs=8, center=(0, 0, 0.35))
    objs.append(finalize_mesh(bm, "PavilionTimberDeck", mats["atlas"], (0, 3), 0.4, bevel_w=0.025))

    # 4 wide stone & timber entrance stairs aligned accurately to N, S, E, W approaches (`rotZ = k * 90°`)
    for k in range(4):
        ang = k * math.pi * 0.5
        bm = bmesh.new()
        for step in range(3):
            dist = 5.18 + step * 0.42
            h = 0.24 - step * 0.10
            cx, cy = math.cos(ang) * dist, math.sin(ang) * dist
            add_box(bm, 0.50, 2.35, h + 0.36, center=(cx, cy, h * 0.5 - 0.08), rot=(0, 0, ang))
        objs.append(finalize_mesh(bm, f"PavilionStairs_{k}", mats["atlas"], (3, 2), 0.45, bevel_w=0.03))

    # Carved low wooden balustrade opening at the 4 cardinal stairs (`k = 0,2,4,6` open; `1,3,5,7` closed rail bays)
    col_r = 4.35
    col_pts = []
    for i in range(8):
        a = i * (TAU / 8.0) + math.pi / 8.0
        col_pts.append((math.cos(a) * col_r, math.sin(a) * col_r, a))

    # Columns, stone plinth pads & curved braces
    bm_cols = bmesh.new()
    bm_stones = bmesh.new()
    for px, py, a in col_pts:
        add_cylinder(bm_stones, 0.30, 0.26, 0.32, segs=8, center=(px, py, 0.52))
        add_cylinder(bm_cols, 0.16, 0.135, 2.95, segs=12, center=(px, py, 2.02))
        # Curved inner & side knee braces
        for b_ang in (a + math.pi, a + math.pi * 0.5, a - math.pi * 0.5):
            dx, dy = math.cos(b_ang), math.sin(b_ang)
            add_box(bm_cols, 0.72, 0.11, 0.12, center=(px + dx * 0.34, py + dy * 0.34, 3.16), rot=(0, -0.58, b_ang))
    objs.append(finalize_mesh(bm_stones, "PavilionColBases", mats["atlas"], (2, 2), 0.5, bevel_w=0.02))
    objs.append(finalize_mesh(bm_cols, "PavilionColumns", mats["atlas"], (1, 3), 0.5, bevel_w=0.02))

    # Railing slats across the 4 diagonal bays ONLY (`0,2,4,6` diagonal; `1,3,5,7` cardinal stairs open!)
    bm_rail = bmesh.new()
    for bay in (0, 2, 4, 6):
        x0, y0, _ = col_pts[bay]
        x1, y1, _ = col_pts[(bay + 1) % 8]
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        ang = math.atan2(y1 - y0, x1 - x0)
        span = math.hypot(x1 - x0, y1 - y0) - 0.25
        add_box(bm_rail, span, 0.14, 0.10, center=(mx, my, 1.02), rot=(0, 0, ang))
        add_box(bm_rail, span, 0.10, 0.08, center=(mx, my, 0.54), rot=(0, 0, ang))
        for b in range(-2, 3):
            f = b / 3.0
            add_cylinder(bm_rail, 0.04, 0.04, 0.48, segs=8, center=(mx + math.cos(ang) * f * span * 0.45, my + math.sin(ang) * f * span * 0.45, 0.78))
    objs.append(finalize_mesh(bm_rail, "PavilionRailings", mats["atlas"], (0, 3), 0.5, bevel_w=0.015))

    # Tiered Sweeping Curved-Eave Roof (two graceful tiers + flush curved hip ribs + bronze lotus finial!)
    bm_roof = bmesh.new()
    bm_eave = bmesh.new()
    for tier_idx, (r_outer, r_top, z_base, z_top, curve_up) in enumerate([
        (5.85, 2.35, 3.35, 4.95, 0.42),
        (3.45, 0.38, 4.82, 6.28, 0.32),
    ]):
        steps = 8
        def roof_pt(ang_k, tt):
            rr = r_outer * (1.0 - tt) + r_top * tt
            sag = -math.sin(tt * math.pi) * 0.34
            flare = curve_up * ((1.0 - tt) ** 2.6)
            tip = 0.18 * ((1.0 - tt) ** 2)
            zz = z_base + (z_top - z_base) * tt + sag + flare + tip
            return Vector((math.cos(ang_k) * rr, math.sin(ang_k) * rr, zz))

        rings = []
        for s in range(steps + 1):
            t = s / steps
            ring = []
            for k in range(8):
                a = k * (TAU / 8.0) + math.pi / 8.0
                ring.append(roof_pt(a, t))
            rings.append(ring)
        add_loft(bm_roof, rings, close_loop=True, cap_ends=False)

        # Fascia eave beams & flush segmented hip ridge beams tracing roof_pt(a0, t)
        for k in range(8):
            a0 = k * (TAU / 8.0) + math.pi / 8.0
            a1 = (k + 1) * (TAU / 8.0) + math.pi / 8.0
            c0 = roof_pt(a0, 0.0)
            c1 = roof_pt(a1, 0.0)
            eave_v = c1 - c0
            eave_q = eave_v.normalized().to_track_quat('X', 'Z').to_matrix().to_4x4()
            ret = bmesh.ops.create_cube(bm_eave, size=1.0)
            bmesh.ops.transform(
                bm_eave,
                matrix=Matrix.Translation((c0 + c1) * 0.5 + Vector((0, 0, -0.05))) @ eave_q @ Matrix.Diagonal((eave_v.length + 0.12, 0.15, 0.15, 1.0)),
                verts=ret["verts"],
            )
            for s in range(steps):
                p0 = roof_pt(a0, s / steps)
                p1 = roof_pt(a0, (s + 1) / steps)
                seg_v = p1 - p0
                seg_q = seg_v.normalized().to_track_quat('X', 'Z').to_matrix().to_4x4()
                ret_r = bmesh.ops.create_cube(bm_eave, size=1.0)
                bmesh.ops.transform(
                    bm_eave,
                    matrix=Matrix.Translation((p0 + p1) * 0.5 + Vector((0, 0, 0.02))) @ seg_q @ Matrix.Diagonal((seg_v.length + 0.06, 0.12, 0.13, 1.0)),
                    verts=ret_r["verts"],
                )
    objs.append(finalize_mesh(bm_roof, "PavilionRoofShingles", mats["atlas"], (0, 2), 0.32, bevel_w=0.0, smooth=True))
    objs.append(finalize_mesh(bm_eave, "PavilionRoofRibs", mats["atlas"], (1, 3), 0.5, bevel_w=0.02))

    # Decorative Tiered Brass Lotus Finial at Peak
    bm_fin = bmesh.new()
    add_cylinder(bm_fin, 0.44, 0.36, 0.18, segs=12, center=(0, 0, 6.26))
    add_cylinder(bm_fin, 0.30, 0.12, 0.32, segs=12, center=(0, 0, 6.46))
    bmesh.ops.create_icosphere(bm_fin, subdivisions=2, radius=0.18, matrix=Matrix.Translation((0, 0, 6.68)))
    add_cylinder(bm_fin, 0.10, 0.015, 0.42, segs=10, center=(0, 0, 6.95))
    objs.append(finalize_mesh(bm_fin, "PavilionFinial", mats["brass"], None, bevel_w=0.0))

    # 8 Wood-Framed Hanging Paper Lanterns cleanly under Eaves
    bm_lframe = bmesh.new()
    bm_lglass = bmesh.new()
    for i in range(8):
        a = i * (TAU / 8.0) + math.pi / 8.0
        lx, ly = math.cos(a) * 5.05, math.sin(a) * 5.05
        lz = 3.22
        add_cylinder(bm_lframe, 0.018, 0.018, 0.42, segs=6, center=(lx, ly, lz + 0.35))
        add_cylinder(bm_lframe, 0.24, 0.18, 0.06, segs=8, center=(lx, ly, lz + 0.18))
        add_cylinder(bm_lframe, 0.18, 0.24, 0.06, segs=8, center=(lx, ly, lz - 0.18))
        add_cylinder(bm_lglass, 0.18, 0.18, 0.32, segs=10, center=(lx, ly, lz))
    objs.append(finalize_mesh(bm_lframe, "PavilionLanternFrames", mats["atlas"], (1, 3), 0.6, bevel_w=0.01))
    objs.append(finalize_mesh(bm_lglass, "LanternGlass", mats["glass"], None, smooth=True))

    # Centered Interior Tea Table, Ceramic Teapot/Cups & 4 Plump Cushions (centered inside 0..1.55m!)
    bm_tab = bmesh.new()
    add_cylinder(bm_tab, 0.92, 0.94, 0.09, segs=14, center=(0, 0, 0.72))
    add_cylinder(bm_tab, 0.44, 0.36, 0.30, segs=10, center=(0, 0, 0.54))
    objs.append(finalize_mesh(bm_tab, "PavilionTeaTable", mats["atlas"], (1, 3), 0.5, bevel_w=0.02))

    bm_cush = bmesh.new()
    for c in range(4):
        ca = c * math.pi * 0.5 + math.pi * 0.25
        cx, cy = math.cos(ca) * 1.48, math.sin(ca) * 1.48
        bmesh.ops.create_icosphere(
            bm_cush,
            subdivisions=2,
            radius=0.36,
            matrix=Matrix.Translation((cx, cy, 0.48)) @ Matrix.Diagonal((1.1, 1.1, 0.38, 1.0)),
        )
    objs.append(finalize_mesh(bm_cush, "PavilionCushions", mats["atlas"], (0, 1), 0.45, smooth=True))

    bm_pot = bmesh.new()
    bmesh.ops.create_icosphere(bm_pot, subdivisions=2, radius=0.14, matrix=Matrix.Translation((0.05, 0.05, 0.85)) @ Matrix.Diagonal((1.15, 1.15, 0.85, 1.0)))
    for t in range(3):
        ta = t * (TAU / 3.0)
        add_cylinder(bm_pot, 0.055, 0.04, 0.07, segs=8, center=(math.cos(ta) * 0.38, math.sin(ta) * 0.38, 0.80))
    objs.append(finalize_mesh(bm_pot, "PavilionTeaSet", mats["brass"], None, smooth=True))

    export_asset(objs, "tea_pavilion")


# ==============================================================================
# 2. COASTAL MARKET STALL (`market_stall.glb`)
# ==============================================================================
def build_market_stall(mats):
    clear_scene()
    objs = []

    # Timber counter base, slatted apron, uprights & knee braces
    bm_wood = bmesh.new()
    add_box(bm_wood, 3.25, 1.25, 0.88, center=(0, 0, 0.44))
    add_box(bm_wood, 3.45, 1.42, 0.11, center=(0, 0, 0.92))
    for px in (-1.56, 1.56):
        for py in (-0.58, 0.58):
            add_cylinder(bm_wood, 0.068, 0.076, 2.38, segs=8, center=(px, py, 1.19))
        # Side brace struts
        add_box(bm_wood, 0.08, 1.16, 0.09, center=(px, 0, 2.28))
    add_box(bm_wood, 3.48, 0.10, 0.10, center=(0, -0.58, 2.02))
    add_box(bm_wood, 3.48, 0.10, 0.10, center=(0, 0.58, 2.34))
    objs.append(finalize_mesh(bm_wood, "MarketFrame", mats["atlas"], (0, 3), 0.45, bevel_w=0.018))

    # Smooth Draped Scalloped Canvas Awning sloping toward customer front (-Y in Blender -> +Z in Three.js)
    bm_awn = bmesh.new()
    nx, ny = 18, 9
    grid_verts = []
    for j in range(ny + 1):
        v = j / ny  # 0 at rear (+0.82), 1 at front eave (-1.03)
        y = 0.82 - v * 1.85
        z = 2.48 - v * 0.44 - math.sin(v * math.pi) * 0.06
        if j == ny:
            z -= 0.18
        row = []
        for i in range(nx + 1):
            u = i / nx
            x = -1.82 + u * 3.64
            scallop = -abs(math.sin(u * math.pi * 6.0)) * 0.09 if j == ny else 0.0
            row.append(bm_awn.verts.new((x, y, z + scallop)))
        grid_verts.append(row)
    uv_l = bm_awn.loops.layers.uv.verify()
    for j in range(ny):
        for i in range(nx):
            f = bm_awn.faces.new([grid_verts[j][i], grid_verts[j + 1][i], grid_verts[j + 1][i + 1], grid_verts[j][i + 1]])
            for idx_l, loop in enumerate(f.loops):
                uu = ((i + (1 if idx_l in (2, 3) else 0)) / nx)
                vv = ((j + (1 if idx_l in (1, 2) else 0)) / ny)
                loop[uv_l].uv = (0.01 + uu * 0.23, 0.26 + vv * 0.23)
    bmesh.ops.solidify(bm_awn, geom=bm_awn.faces[:], thickness=0.035)
    objs.append(finalize_mesh(bm_awn, "MarketAwning", mats["atlas"], None, smooth=True))

    # Wicker Baskets + Stylized Fruit/Bread + Produce Crates on Counter
    bm_wick = bmesh.new()
    add_cylinder(bm_wick, 0.26, 0.36, 0.26, segs=12, center=(-0.95, -0.08, 1.10))
    add_cylinder(bm_wick, 0.22, 0.30, 0.22, segs=12, center=(-0.22, -0.02, 1.08))
    objs.append(finalize_mesh(bm_wick, "MarketWicker", mats["atlas"], (0, 0), 0.7, bevel_w=0.015))

    bm_fruit = bmesh.new()
    for fx, fy, fz, rad in [(-0.98, -0.05, 1.24, 0.11), (-0.85, -0.12, 1.24, 0.10), (-0.94, -0.16, 1.26, 0.10), (-0.24, 0.0, 1.22, 0.13), (-0.16, -0.08, 1.21, 0.11)]:
        bmesh.ops.create_icosphere(bm_fruit, subdivisions=2, radius=rad, matrix=Matrix.Translation((fx, fy, fz)))
    objs.append(finalize_mesh(bm_fruit, "MarketFruit", mats["coral"], None, smooth=True))

    bm_jar = bmesh.new()
    add_cylinder(bm_jar, 0.11, 0.10, 0.22, segs=10, center=(0.45, -0.15, 1.09))
    add_cylinder(bm_jar, 0.09, 0.08, 0.18, segs=10, center=(0.74, -0.05, 1.07))
    objs.append(finalize_mesh(bm_jar, "LanternGlass", mats["glass"], None, smooth=True))

    bm_crate = bmesh.new()
    add_box(bm_crate, 0.62, 0.44, 0.32, center=(1.12, -0.04, 1.14), rot=(0, 0, -0.18))
    add_box(bm_crate, 0.56, 0.36, 0.28, center=(1.42, -0.92, 0.14), rot=(0, 0, 0.24))
    objs.append(finalize_mesh(bm_crate, "MarketCrates", mats["atlas"], (3, 3), 0.5, bevel_w=0.02))

    export_asset(objs, "market_stall")


# ==============================================================================
# 3. CAFE BISTRO SET (`bistro_set.glb`)
# ==============================================================================
def build_bistro_set(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    # Turned centerpiece leg + tripod foot + beveled round plank table top
    add_cylinder(bm, 0.52, 0.50, 0.065, segs=16, center=(0, 0, 0.74))
    add_cylinder(bm, 0.075, 0.055, 0.70, segs=10, center=(0, 0, 0.37))
    for k in range(3):
        a = k * (TAU / 3.0)
        add_box(bm, 0.34, 0.06, 0.07, center=(math.cos(a) * 0.18, math.sin(a) * 0.18, 0.05), rot=(0, 0.14, a))
    # Two curved wooden chairs rotated outward on ±X
    for side in (-1, 1):
        cx = side * 0.76
        yaw = math.pi if side > 0 else 0.0
        add_cylinder(bm, 0.24, 0.23, 0.055, segs=12, center=(cx, 0, 0.44))
        for lx in (-0.13, 0.13):
            for ly in (-0.13, 0.13):
                add_cylinder(bm, 0.026, 0.020, 0.43, segs=6, center=(cx + lx, ly, 0.22))
        back_x = cx + side * 0.19
        for ly in (-0.15, 0.15):
            add_cylinder(bm, 0.028, 0.024, 0.48, segs=6, center=(back_x, ly, 0.68))
        add_box(bm, 0.045, 0.38, 0.13, center=(back_x, 0, 0.86), rot=(0, 0, yaw))
    objs.append(finalize_mesh(bm, "BistroFurniture", mats["atlas"], (0, 3), 0.5, bevel_w=0.015))

    bm_g = bmesh.new()
    add_cylinder(bm_g, 0.075, 0.065, 0.15, segs=8, center=(0, 0, 0.86))
    objs.append(finalize_mesh(bm_g, "LanternGlass", mats["glass"], None, smooth=True))

    bm_c = bmesh.new()
    add_cylinder(bm_c, 0.09, 0.08, 0.045, segs=8, center=(0, 0, 0.95))
    add_cylinder(bm_c, 0.045, 0.04, 0.075, segs=8, center=(-0.22, 0.14, 0.81))
    add_cylinder(bm_c, 0.045, 0.04, 0.075, center=(0.20, -0.15, 0.81))
    objs.append(finalize_mesh(bm_c, "BistroTrimmings", mats["iron"], None, bevel_w=0.008))

    export_asset(objs, "bistro_set")


# ==============================================================================
# 4. BEACH LOUNGER & PARASOL (`beach_lounger.glb`)
# ==============================================================================
def build_beach_lounger(mats):
    clear_scene()
    objs = []

    # Timber slat frame lounger
    bm = bmesh.new()
    add_box(bm, 0.72, 1.32, 0.08, center=(0, -0.22, 0.24))
    add_box(bm, 0.72, 0.68, 0.08, center=(0, 0.72, 0.44), rot=(0.48, 0, 0))
    for lx in (-0.30, 0.30):
        for ly in (-0.75, 0.15, 0.82):
            add_cylinder(bm, 0.04, 0.035, 0.24, segs=8, center=(lx, ly, 0.12))
    # Parasol pole beside lounger
    add_cylinder(bm, 0.042, 0.038, 2.35, segs=8, center=(0.78, 0.25, 1.18))
    objs.append(finalize_mesh(bm, "LoungerTimber", mats["atlas"], (2, 3), 0.5, bevel_w=0.015))

    # Striped cushion + tilted octagonal curved parasol canopy
    bm_cloth = bmesh.new()
    add_box(bm_cloth, 0.62, 1.24, 0.07, center=(0, -0.22, 0.31))
    add_box(bm_cloth, 0.62, 0.62, 0.07, center=(0, 0.70, 0.49), rot=(0.48, 0, 0))
    bmesh.ops.create_icosphere(bm_cloth, subdivisions=2, radius=0.14, matrix=Matrix.Translation((0, 0.84, 0.64)) @ Matrix.Diagonal((1.8, 0.7, 0.6, 1.0)))
    # Smooth concave octagonal parasol dome
    px, py, pz = 0.78, 0.25, 2.18
    rings = []
    for s in range(6):
        t = s / 5.0
        r = 1.22 * (1.0 - t) + 0.04 * t
        z = pz - 0.12 + 0.38 * math.sin(t * math.pi * 0.55)
        rings.append([(px + math.cos(k * TAU / 8.0) * r, py + math.sin(k * TAU / 8.0) * r, z) for k in range(8)])
    add_loft(bm_cloth, rings, close_loop=True, cap_ends=False)
    bmesh.ops.solidify(bm_cloth, geom=bm_cloth.faces[:], thickness=0.025)
    objs.append(finalize_mesh(bm_cloth, "LoungerCloth", mats["atlas"], (1, 1), 0.45, smooth=True))

    export_asset(objs, "beach_lounger")


# ==============================================================================
# 5. CLINKER WOODEN ROWBOAT (`wooden_rowboat.glb`)
# ==============================================================================
def build_wooden_rowboat(mats):
    clear_scene()
    objs = []

    # True curved clinker hull loft from transom (-1.35) to bow (+1.58)
    sections = [
        (-1.35, 0.52, -0.10, 0.36),
        (-0.92, 0.74, -0.16, 0.37),
        (-0.20, 0.82, -0.18, 0.36),
        (0.55, 0.70, -0.15, 0.38),
        (1.12, 0.42, -0.09, 0.42),
        (1.56, 0.05, 0.04, 0.49),
    ]
    bm_hull = bmesh.new()
    rings = []
    for y_pos, hw, keel_z, top_z in sections:
        pts = [
            (0.0, y_pos, keel_z),
            (hw * 0.55, y_pos, keel_z + 0.09),
            (hw * 0.92, y_pos, (keel_z + top_z) * 0.52),
            (hw, y_pos, top_z),
            (-hw, y_pos, top_z),
            (-hw * 0.92, y_pos, (keel_z + top_z) * 0.52),
            (-hw * 0.55, y_pos, keel_z + 0.09),
        ]
        rings.append(pts)
    add_loft(bm_hull, rings, close_loop=True, cap_ends=True)
    bmesh.ops.solidify(bm_hull, geom=bm_hull.faces[:], thickness=0.05)
    objs.append(finalize_mesh(bm_hull, "RowboatHull", mats["atlas"], (1, 2), 0.35, bevel_w=0.0, smooth=True))

    # Gunwale trim, curved thwart seats & stowed spoon-blade oars
    bm_trim = bmesh.new()
    for seat_y, w in [(-0.98, 1.18), (-0.18, 1.48), (0.65, 1.18)]:
        add_box(bm_trim, w, 0.28, 0.055, center=(0, seat_y, 0.22))
    for side in (-1, 1):
        add_cylinder(bm_trim, 0.025, 0.022, 2.05, segs=8, center=(side * 0.54, 0.0, 0.34), rot=(math.pi * 0.5 - 0.06, 0, side * 0.14))
        add_box(bm_trim, 0.14, 0.42, 0.024, center=(side * 0.42, -0.95, 0.29), rot=(0.06, 0, side * 0.14))
    objs.append(finalize_mesh(bm_trim, "RowboatTrim", mats["atlas"], (0, 3), 0.5, bevel_w=0.012))

    # Brass mooring bow ring
    bm_ring = bmesh.new()
    add_cylinder(bm_ring, 0.05, 0.05, 0.04, segs=10, center=(0, 1.56, 0.44), rot=(math.pi * 0.5, 0, 0))
    objs.append(finalize_mesh(bm_ring, "RowboatRing", mats["brass"], None, smooth=True))

    export_asset(objs, "wooden_rowboat")


# ==============================================================================
# 6. TIMBER MOORING POST (`mooring_post.glb`)
# ==============================================================================
def build_mooring_post(mats):
    clear_scene()
    objs = []
    bm = bmesh.new()
    add_cylinder(bm, 0.15, 0.13, 1.35, segs=12, center=(0, 0, 0.38))
    add_box(bm, 0.46, 0.11, 0.09, center=(0, 0, 0.86))
    objs.append(finalize_mesh(bm, "MooringPostWood", mats["atlas"], (1, 3), 0.5, bevel_w=0.02))

    bm_r = bmesh.new()
    for ring in range(3):
        add_cylinder(bm_r, 0.145, 0.145, 0.045, segs=12, center=(0, 0, 0.65 + ring * 0.048))
    objs.append(finalize_mesh(bm_r, "MooringPostRope", mats["atlas"], (2, 0), 0.6, bevel_w=0.008))

    bm_b = bmesh.new()
    add_cylinder(bm_b, 0.142, 0.10, 0.07, segs=12, center=(0, 0, 1.08))
    objs.append(finalize_mesh(bm_b, "MooringPostCap", mats["brass"], None, smooth=True))
    export_asset(objs, "mooring_post")


# ==============================================================================
# 7. FLOATING LOTUS WATER LANTERN (`water_lantern.glb`)
# ==============================================================================
def build_water_lantern(mats):
    clear_scene()
    objs = []

    bm_base = bmesh.new()
    add_cylinder(bm_base, 0.28, 0.24, 0.055, segs=8, center=(0, 0, 0.025))
    objs.append(finalize_mesh(bm_base, "WaterLanternBase", mats["atlas"], (1, 3), 0.6, bevel_w=0.01))

    bm_petals = bmesh.new()
    for k in range(8):
        a = k * (TAU / 8.0)
        cx, cy = math.cos(a) * 0.18, math.sin(a) * 0.18
        bmesh.ops.create_icosphere(
            bm_petals,
            subdivisions=2,
            radius=0.11,
            matrix=Matrix.Translation((cx, cy, 0.11)) @ Euler((0, -0.45, a), 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((1.4, 0.8, 0.35, 1.0)),
        )
    objs.append(finalize_mesh(bm_petals, "WaterLanternPetals", mats["lotus"], None, smooth=True))

    bm_g = bmesh.new()
    add_cylinder(bm_g, 0.11, 0.125, 0.22, segs=8, center=(0, 0, 0.16))
    objs.append(finalize_mesh(bm_g, "LanternGlass", mats["glass"], None, smooth=True))
    export_asset(objs, "water_lantern")


# ==============================================================================
# 8. ORCHARD MASONRY WISHING WELL (`wishing_well.glb`)
# ==============================================================================
def build_wishing_well(mats):
    clear_scene()
    objs = []

    # Stacked beveled cobblestone courses around circular wall (no bare cylinder!)
    bm_stone = bmesh.new()
    for course in range(4):
        z = 0.09 + course * 0.21
        n_stones = 12
        for k in range(n_stones):
            a = k * (TAU / n_stones) + (course % 2) * (math.pi / n_stones)
            sx = math.cos(a) * 0.86
            sy = math.sin(a) * 0.86
            add_box(bm_stone, 0.28, 0.43, 0.195, center=(sx, sy, z), rot=(0, 0, a))
    # Cap rim coping ring
    for k in range(12):
        a = k * (TAU / 12.0)
        add_box(bm_stone, 0.33, 0.47, 0.10, center=(math.cos(a) * 0.86, math.sin(a) * 0.86, 0.90), rot=(0, 0, a))
    objs.append(finalize_mesh(bm_stone, "WellCobblestones", mats["atlas"], (3, 2), 0.55, bevel_w=0.028))

    # Recessed water mirror + base stone floor inside well
    bm_w = bmesh.new()
    add_cylinder(bm_w, 0.72, 0.72, 0.06, segs=16, center=(0, 0, 0.62))
    objs.append(finalize_mesh(bm_w, "WellWaterSurface", mats["pondwater"], None, smooth=True))

    # Chamfered oak uprights + knee braces + windlass + hanging bucket
    bm_wood = bmesh.new()
    for s in (-1, 1):
        add_box(bm_wood, 0.15, 0.15, 1.92, center=(s * 0.86, 0, 1.62))
        add_box(bm_wood, 0.56, 0.11, 0.11, center=(s * 0.68, 0, 2.34), rot=(0, -s * 0.62, 0))
    add_cylinder(bm_wood, 0.11, 0.11, 1.56, segs=10, center=(0, 0, 1.74), rot=(0, math.pi * 0.5, 0))
    # Iron crank arm & bucket stave cylinder
    add_cylinder(bm_wood, 0.17, 0.14, 0.28, segs=10, center=(0, 0, 1.08))
    objs.append(finalize_mesh(bm_wood, "WellTimber", mats["atlas"], (1, 3), 0.5, bevel_w=0.015))

    bm_rope = bmesh.new()
    for coil in range(6):
        add_cylinder(bm_rope, 0.128, 0.128, 0.04, segs=10, center=(-0.1 + coil * 0.042, 0, 1.74), rot=(0, math.pi * 0.5, 0))
    add_cylinder(bm_rope, 0.022, 0.022, 0.58, segs=8, center=(0, 0, 1.45))
    objs.append(finalize_mesh(bm_rope, "WellRope", mats["atlas"], (2, 0), 0.6, bevel_w=0.004))

    # Clean Gabled Shingle Roof with Ridge Beam Cap (ZERO intersecting boxes!)
    bm_roof = bmesh.new()
    for s in (-1, 1):
        # Sloped clean roof board meeting neatly AT x=0 at z=2.92 without crossing center!
        # Slope angle = 34° -> dx = 1.15m horizontally out from x=0
        ang = s * math.radians(35)
        w = 1.32
        cx = s * (math.cos(math.radians(35)) * w * 0.5)
        cz = 2.94 - math.sin(math.radians(35)) * w * 0.5
        add_box(bm_roof, w, 1.78, 0.11, center=(cx, 0, cz), rot=(0, ang, 0))
    objs.append(finalize_mesh(bm_roof, "WellRoofShingles", mats["atlas"], (0, 2), 0.45, bevel_w=0.02))

    bm_cap = bmesh.new()
    add_box(bm_cap, 0.22, 1.84, 0.16, center=(0, 0, 2.98))
    add_box(bm_cap, 0.10, 0.08, 0.22, center=(1.04, 0, 1.74))
    objs.append(finalize_mesh(bm_cap, "WellRidgeTrim", mats["atlas"], (0, 3), 0.5, bevel_w=0.015))

    export_asset(objs, "wishing_well")


# ==============================================================================
# 8B. IRON-BANDED HARBOR BARREL (`harbor_barrel.glb`)
# ==============================================================================
def build_harbor_barrel(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    segs = 14
    rings = []
    for k in range(7):
        t = k / 6.0
        z = t * 0.72
        bulge = 0.26 + 0.065 * math.sin(t * math.pi)
        rings.append([(math.cos(i * TAU / segs) * bulge, math.sin(i * TAU / segs) * bulge, z) for i in range(segs)])
    add_loft(bm, rings, close_loop=True, cap_ends=True)
    objs.append(finalize_mesh(bm, "BarrelStaves", mats["atlas"], (0, 3), 0.65, bevel_w=0.01, smooth=True))

    bm_iron = bmesh.new()
    for hz, rad in [(0.14, 0.30), (0.58, 0.30)]:
        add_cylinder(bm_iron, rad, rad, 0.048, segs=14, center=(0, 0, hz), cap_ends=False)
    objs.append(finalize_mesh(bm_iron, "BarrelHoops", mats["iron"], None, smooth=True))

    export_asset(objs, "harbor_barrel")


# ==============================================================================
# 8C. CURVED EAVE SHRINE TORII GATE & STONE LANTERN (`torii_gate.glb`, `stone_lantern.glb`)
# ==============================================================================
def build_torii_gate(mats):
    clear_scene()
    objs = []

    bm_col = bmesh.new()
    for s in (-1, 1):
        add_cylinder(bm_col, 0.24, 0.20, 4.15, segs=12, center=(s * 1.95, 0, 2.08))
    add_box(bm_col, 4.55, 0.28, 0.24, center=(0, 0, 3.30))
    add_box(bm_col, 0.22, 0.22, 0.72, center=(0, 0, 3.72))
    objs.append(finalize_mesh(bm_col, "ToriiPillars", mats["coral"], None, bevel_w=0.018))

    bm_top = bmesh.new()
    # Gently upturned curved kasagi top beam
    steps = 12
    rings = []
    for i in range(steps + 1):
        u = (i / steps) * 2.0 - 1.0  # -1..1
        x = u * 2.85
        curve = 0.24 * (u * u)
        rings.append([
            (x, -0.22, 3.92 + curve),
            (x, 0.22, 3.92 + curve),
            (x, 0.28, 4.18 + curve),
            (x, -0.28, 4.18 + curve),
        ])
    add_loft(bm_top, rings, close_loop=True, cap_ends=True)
    objs.append(finalize_mesh(bm_top, "ToriiKasagiRoof", mats["iron"], None, bevel_w=0.015, smooth=True))

    bm_base = bmesh.new()
    for s in (-1, 1):
        add_cylinder(bm_base, 0.30, 0.27, 0.42, segs=10, center=(s * 1.95, 0, 0.20))
    objs.append(finalize_mesh(bm_base, "ToriiStoneBases", mats["iron"], None, bevel_w=0.02))

    export_asset(objs, "torii_gate")


def build_stone_lantern(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    add_box(bm, 0.62, 0.62, 0.24, center=(0, 0, 0.12))
    add_cylinder(bm, 0.22, 0.17, 0.68, segs=8, center=(0, 0, 0.56))
    add_cylinder(bm, 0.30, 0.26, 0.14, segs=6, center=(0, 0, 0.96))
    # Flared carved roof cap
    add_cylinder(bm, 0.42, 0.08, 0.28, segs=6, center=(0, 0, 1.48))
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.08, matrix=Matrix.Translation((0, 0, 1.66)))
    objs.append(finalize_mesh(bm, "StoneLanternBody", mats["atlas"], (3, 2), 0.55, bevel_w=0.02))

    bm_g = bmesh.new()
    add_cylinder(bm_g, 0.14, 0.14, 0.28, segs=6, center=(0, 0, 1.18))
    objs.append(finalize_mesh(bm_g, "LanternGlass", mats["glass"], None, smooth=True))

    export_asset(objs, "stone_lantern")


# ==============================================================================
# 9. SCULPTED GOLDEN STRAW HAY BALE (`hay_bale.glb`)
# ==============================================================================
def build_hay_bale(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    # Barrel-curved straw cylinder rotated horizontally along X axis
    segs = 18
    rings = []
    for k in range(7):
        t = k / 6.0
        x = -0.52 + t * 1.04
        bulge = 1.0 + 0.12 * math.sin(t * math.pi) - (0.08 if k in (0, 6) else 0.0)
        r = 0.46 * bulge
        ring = []
        for i in range(segs):
            a = i * (TAU / segs)
            jitter = 1.0 + 0.035 * math.sin(i * 3.1 + k * 2.3)
            ring.append((x, math.cos(a) * r * jitter, 0.45 + math.sin(a) * r * jitter))
        rings.append(ring)
    add_loft(bm, rings, close_loop=True, cap_ends=True)
    objs.append(finalize_mesh(bm, "HayBaleStraw", mats["atlas"], (1, 0), 0.65, bevel_w=0.03, smooth=True))

    bm_twine = bmesh.new()
    for tx in (-0.28, 0.28):
        add_cylinder(bm_twine, 0.515, 0.515, 0.045, segs=18, center=(tx, 0, 0.45), rot=(0, math.pi * 0.5, 0))
    objs.append(finalize_mesh(bm_twine, "HayBaleTwine", mats["atlas"], (2, 0), 0.8, bevel_w=0.008))

    export_asset(objs, "hay_bale")


# ==============================================================================
# 10. EXPLORER DRAPED CANVAS TENT (`explorer_tent.glb`)
# ==============================================================================
def build_explorer_tent(mats):
    clear_scene()
    objs = []

    # Sagging organic A-frame cloth shell with OPEN rolled front door flaps!
    bm_canvas = bmesh.new()
    ny = 12
    nu = 12
    # Cross-section goes from ground left (-1.25, 0) up slightly curved to ridge (0, 1.72) and down to (+1.25, 0)
    verts_grid = []
    for j in range(ny + 1):
        v = j / ny  # j=ny opens at -Y in Blender -> +Z in Three.js!
        y = 1.45 - v * 2.90
        row = []
        for i in range(nu + 1):
            u = i / nu
            side = (u - 0.5) * 2.0  # -1..+1
            ax = abs(side)
            # Soft bell-A sag curve
            x = side * (1.28 + 0.06 * math.sin(ax * math.pi))
            z = (1.0 - ax) * 1.68 - math.sin(ax * math.pi) * 0.14 - math.sin(v * math.pi) * 0.05
            if j == ny and ax < 0.48:
                x *= 1.52
                y -= 0.18 * (1.0 - ax)
            row.append(bm_canvas.verts.new((x, y, max(0.0, z))))
        verts_grid.append(row)
    uv_l = bm_canvas.loops.layers.uv.verify()
    for j in range(ny):
        for i in range(nu):
            f = bm_canvas.faces.new([verts_grid[j][i], verts_grid[j + 1][i], verts_grid[j + 1][i + 1], verts_grid[j][i + 1]])
            for idx_l, loop in enumerate(f.loops):
                loop[uv_l].uv = (0.51 + ((i + (1 if idx_l in (2, 3) else 0)) / nu) * 0.22, 0.26 + ((j + (1 if idx_l in (1, 2) else 0)) / ny) * 0.22)
    # Close rear gable triangle back wall cleanly (j == 0)
    back_row = verts_grid[0]
    back_mid = bm_canvas.verts.new((0, 1.45, 0.0))
    for i in range(nu):
        bm_canvas.faces.new([back_mid, back_row[i], back_row[i + 1]])
    bmesh.ops.solidify(bm_canvas, geom=bm_canvas.faces[:], thickness=0.035)
    objs.append(finalize_mesh(bm_canvas, "ExplorerTentCanvas", mats["atlas"], None, smooth=True))

    # Wooden ridge pole, front/back upright poles, wooden stakes & woven interior rug + rolled bedroll!
    bm_wood = bmesh.new()
    add_cylinder(bm_wood, 0.04, 0.04, 3.16, segs=8, center=(0, 0, 1.67), rot=(math.pi * 0.5, 0, 0))
    for py in (-1.42, 1.42):
        add_cylinder(bm_wood, 0.042, 0.035, 1.72, segs=8, center=(0, py, 0.86))
    for sx in (-1.52, 1.52):
        for sy in (-1.2, 0.0, 1.2):
            add_cylinder(bm_wood, 0.025, 0.012, 0.26, segs=6, center=(sx, sy, 0.08), rot=(0, -0.35 if sx > 0 else 0.35, 0))
    objs.append(finalize_mesh(bm_wood, "ExplorerTentPoles", mats["atlas"], (1, 3), 0.5, bevel_w=0.008))

    bm_rug = bmesh.new()
    add_box(bm_rug, 1.62, 2.25, 0.04, center=(0, 0.02, 0.03))
    objs.append(finalize_mesh(bm_rug, "ExplorerTentRug", mats["atlas"], (3, 1), 0.45, bevel_w=0.015))

    bm_bed = bmesh.new()
    add_cylinder(bm_bed, 0.26, 0.26, 1.35, segs=10, center=(-0.38, -0.15, 0.14), rot=(math.pi * 0.5, 0, 0.06))
    bmesh.ops.create_icosphere(bm_bed, subdivisions=2, radius=0.16, matrix=Matrix.Translation((-0.38, -0.78, 0.16)) @ Matrix.Diagonal((1.4, 0.9, 0.5, 1.0)))
    objs.append(finalize_mesh(bm_bed, "ExplorerBedroll", mats["atlas"], (1, 1), 0.55, smooth=True))

    bm_lamp = bmesh.new()
    add_cylinder(bm_lamp, 0.10, 0.10, 0.19, segs=8, center=(0.45, 0.28, 0.16))
    objs.append(finalize_mesh(bm_lamp, "LanternGlass", mats["glass"], None, smooth=True))

    export_asset(objs, "explorer_tent")


# ==============================================================================
# 11. RUSTIC SPLIT-LOG BENCH (`split_log_bench.glb`)
# ==============================================================================
def build_split_log_bench(mats):
    clear_scene()
    objs = []

    # Half-cylinder bark outer shell + sawn wood top seat + pegged log legs
    bm_bark = bmesh.new()
    segs = 12
    rings = []
    for k in range(5):
        x = -0.74 + (k / 4.0) * 1.48
        ring = []
        for i in range(segs + 1):
            a = math.pi + (i / segs) * math.pi  # bottom semicircular belly
            ring.append((x, math.cos(a) * 0.22, 0.38 + math.sin(a) * 0.16))
        rings.append(ring)
    add_loft(bm_bark, rings, close_loop=True, cap_ends=True)
    for lx in (-0.52, 0.52):
        add_cylinder(bm_bark, 0.085, 0.095, 0.28, segs=9, center=(lx, 0, 0.14))
    objs.append(finalize_mesh(bm_bark, "BenchBarkBody", mats["atlas"], (1, 3), 0.5, bevel_w=0.015, smooth=True))

    bm_top = bmesh.new()
    add_box(bm_top, 1.49, 0.42, 0.045, center=(0, 0, 0.395))
    objs.append(finalize_mesh(bm_top, "BenchSawnTop", mats["atlas"], (3, 3), 0.5, bevel_w=0.015))
    export_asset(objs, "split_log_bench")


# ==============================================================================
# 12. RIVER-STONE CAMPFIRE HEARTH & TRIPOD KETTLE (`campfire_hearth.glb`)
# ==============================================================================
def build_campfire_hearth(mats):
    clear_scene()
    objs = []

    bm_stones = bmesh.new()
    for i in range(13):
        a = i * (TAU / 13.0)
        r = 0.88 + 0.05 * math.sin(i * 2.3)
        sx, sy = math.cos(a) * r, math.sin(a) * r
        rad = 0.22 + 0.04 * (i % 3)
        bmesh.ops.create_icosphere(
            bm_stones,
            subdivisions=2,
            radius=rad,
            matrix=Matrix.Translation((sx, sy, 0.10)) @ Matrix.Diagonal((1.2, 0.92, 0.68, 1.0)) @ Euler((0, 0, a), 'XYZ').to_matrix().to_4x4(),
        )
    objs.append(finalize_mesh(bm_stones, "CampfireRocks", mats["atlas"], (3, 2), 0.6, smooth=True))

    bm_logs = bmesh.new()
    for i in range(5):
        a = i * (TAU / 5.0) + 0.3
        add_cylinder(bm_logs, 0.09, 0.08, 0.98, segs=8, center=(math.cos(a) * 0.22, math.sin(a) * 0.22, 0.19), rot=(math.pi * 0.5 - 0.26, 0, a))
    objs.append(finalize_mesh(bm_logs, "CampfireLogs", mats["atlas"], (1, 3), 0.5, bevel_w=0.01))

    bm_coals = bmesh.new()
    add_cylinder(bm_coals, 0.45, 0.36, 0.08, segs=12, center=(0, 0, 0.04))
    objs.append(finalize_mesh(bm_coals, "LanternGlass", mats["glass"], None, smooth=True))

    bm_iron = bmesh.new()
    # Tall iron tripod legs & hanging cast-iron stew kettle
    for k in range(3):
        a = k * (TAU / 3.0) + 0.4
        add_cylinder(bm_iron, 0.025, 0.018, 1.72, segs=6, center=(math.cos(a) * 0.42, math.sin(a) * 0.42, 0.78), rot=(0.34, 0, a + math.pi * 0.5))
    add_cylinder(bm_iron, 0.012, 0.012, 0.68, segs=6, center=(0, 0, 1.18))
    bmesh.ops.create_icosphere(bm_iron, subdivisions=2, radius=0.22, matrix=Matrix.Translation((0, 0, 0.72)) @ Matrix.Diagonal((1.05, 1.05, 0.85, 1.0)))
    objs.append(finalize_mesh(bm_iron, "CampfireTripodKettle", mats["iron"], None, smooth=True))

    export_asset(objs, "campfire_hearth")


# ==============================================================================
# 13. BRASS OBSERVATORY TELESCOPE (`observatory_telescope.glb`)
# ==============================================================================
def build_observatory_telescope(mats):
    clear_scene()
    objs = []

    bm_wood = bmesh.new()
    for k in range(3):
        a = k * (TAU / 3.0)
        add_cylinder(bm_wood, 0.036, 0.046, 1.32, segs=8, center=(math.cos(a) * 0.24, math.sin(a) * 0.24, 0.62), rot=(0.24, 0, a + math.pi * 0.5))
    objs.append(finalize_mesh(bm_wood, "TelescopeTripod", mats["atlas"], (1, 3), 0.5, bevel_w=0.008))

    bm_brass = bmesh.new()
    add_cylinder(bm_brass, 0.09, 0.11, 0.16, segs=12, center=(0, 0, 1.24))
    # Tilted brass telescope barrel (+Y forward direction)
    tilt = math.radians(16)
    add_cylinder(bm_brass, 0.055, 0.088, 1.18, segs=14, center=(0, 0.12, 1.44), rot=(math.pi * 0.5 - tilt, 0, 0))
    add_cylinder(bm_brass, 0.105, 0.105, 0.18, segs=14, center=(0, 0.68, 1.60), rot=(math.pi * 0.5 - tilt, 0, 0))
    add_cylinder(bm_brass, 0.032, 0.042, 0.18, segs=10, center=(0, -0.52, 1.25), rot=(math.pi * 0.5 - tilt, 0, 0))
    # Finder scope perched above main barrel
    add_cylinder(bm_brass, 0.025, 0.032, 0.36, segs=10, center=(0.07, 0.06, 1.56), rot=(math.pi * 0.5 - tilt, 0, 0))
    objs.append(finalize_mesh(bm_brass, "TelescopeBrass", mats["brass"], None, smooth=True))

    export_asset(objs, "observatory_telescope")


# ==============================================================================
# 14. CLUSTERED NOTCHED LILY PAD & LOTUS (`lily_pad.glb`)
# ==============================================================================
def build_lily_pad(mats):
    clear_scene()
    objs = []

    bm_pad = bmesh.new()
    segs = 20
    center_v = bm_pad.verts.new((0, 0, 0.015))
    rim_verts = []
    # Leave a classic ~32° notched wedge open on one side
    for i in range(segs):
        a = 0.28 + (i / (segs - 1)) * (TAU - 0.56)
        r = 0.42 + 0.02 * math.sin(a * 5.0)
        rim_verts.append(bm_pad.verts.new((math.cos(a) * r, math.sin(a) * r, 0.01 + 0.012 * math.sin(a * 3.0))))
    for i in range(segs - 1):
        bm_pad.faces.new([center_v, rim_verts[i], rim_verts[i + 1]])
    bmesh.ops.solidify(bm_pad, geom=bm_pad.faces[:], thickness=0.022)
    objs.append(finalize_mesh(bm_pad, "LilyPadLeaf", mats["pad"], None, smooth=True))

    bm_lotus = bmesh.new()
    for ring_i, (count, r_out, pitch, z_off, rad) in enumerate([
        (7, 0.11, 0.65, 0.04, 0.08),
        (5, 0.065, 1.05, 0.06, 0.065),
    ]):
        for k in range(count):
            a = k * (TAU / count) + ring_i * 0.4
            bmesh.ops.create_icosphere(
                bm_lotus,
                subdivisions=1,
                radius=rad,
                matrix=Matrix.Translation((math.cos(a) * r_out, math.sin(a) * r_out, z_off)) @ Euler((0, -pitch, a), 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((1.4, 0.85, 0.35, 1.0)),
            )
    objs.append(finalize_mesh(bm_lotus, "LotusPetals", mats["lotus"], None, smooth=True))

    export_asset(objs, "lily_pad")


# ==============================================================================
# 15. SMOOTH COASTAL CRAB (`coastal_crab.glb`)
# ==============================================================================
def build_coastal_crab(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    # Domed shell carapace + eyestalks + curved pincer claws + 6 bent side legs
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.14, matrix=Matrix.Translation((0, 0, 0.09)) @ Matrix.Diagonal((1.25, 0.96, 0.52, 1.0)))
    for s in (-1, 1):
        # Eyes
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.024, matrix=Matrix.Translation((s * 0.055, 0.125, 0.14)))
        # Pincer arms & curved claws held up cleanly
        add_box(bm, 0.11, 0.075, 0.065, center=(s * 0.16, 0.14, 0.11), rot=(0, 0, s * 0.45))
        for leg in (-1, 0, 1):
            ly = -0.05 + leg * 0.055
            add_cylinder(bm, 0.016, 0.012, 0.13, segs=6, center=(s * 0.21, ly, 0.045), rot=(0, s * 1.12, leg * 0.22))
    objs.append(finalize_mesh(bm, "CoastalCrabMesh", mats["coral"], None, smooth=True))
    export_asset(objs, "coastal_crab")


# ==============================================================================
# 16. STYLIZED KOI / LAGOON FISH (`fish_school.glb`)
# ==============================================================================
def build_fish_school(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    # Sculpted streamlined fish aligned along +Y swimming direction
    spine = [(-0.22, 0.01, 0.02), (-0.12, 0.04, 0.06), (0.0, 0.075, 0.09), (0.11, 0.065, 0.08), (0.20, 0.03, 0.04)]
    rings = []
    for y, rx, rz in spine:
        rings.append([
            (0, y, rz),
            (rx, y, 0),
            (0, y, -rz),
            (-rx, y, 0),
        ])
    add_loft(bm, rings, close_loop=True, cap_ends=True)
    # Tapered forked tail & soft low dorsal/side fins
    add_box(bm, 0.016, 0.14, 0.13, center=(0, -0.26, 0.0), rot=(0.25, 0, 0))
    add_box(bm, 0.015, 0.11, 0.045, center=(0, -0.02, 0.085))
    objs.append(finalize_mesh(bm, "CozyFishBody", mats["coral"], None, smooth=True))
    export_asset(objs, "fish_school")


# ==============================================================================
# 17. ORGANIC WEATHERED LIMESTONE SEA ARCH (`sea_arch.glb`)
# ==============================================================================
def build_sea_arch(mats):
    clear_scene()
    objs = []

    bm = bmesh.new()
    # Sculpt crisp stylized craggy cliff-stone arch (matching island coastal cliff boulders, zero smooth rubber tube!)
    steps = 18
    rings = []
    n_ring = 8
    for s in range(steps + 1):
        t = s / steps
        ang = t * math.pi
        if t < 0.14:
            x = -12.2 + (t / 0.14) * 0.6
            z = -3.8 + (t / 0.14) * 4.2
        elif t > 0.86:
            x = 11.6 + ((t - 0.86) / 0.14) * 0.6
            z = 0.4 - ((t - 0.86) / 0.14) * 4.2
        else:
            ft = (t - 0.14) / 0.72
            fang = ft * math.pi
            x = -math.cos(fang) * 11.6
            z = 0.4 + math.sin(fang) * 10.6
        flare = 1.0 + 0.82 * (1.0 - math.sin(min(math.pi, max(0.0, ang))))
        ledge = 1.0 + 0.18 * math.cos(t * 15.0)
        rx_s = (1.68 + 0.34 * math.sin(t * 19.0)) * flare * ledge
        ry_s = (2.10 + 0.38 * math.cos(t * 14.0)) * flare * ledge
        tangent = Vector((math.sin(ang), 0.0, math.cos(ang))).normalized()
        up = Vector((0, 1, 0))
        b1 = tangent.cross(up).normalized()
        b2 = tangent.cross(b1).normalized()
        ring = []
        for i in range(n_ring):
            ra = i * (TAU / n_ring) + (0.18 if (s % 2) else 0.0)
            craggy = 1.0 + 0.22 * math.sin(ra * 3.0 + t * 13.0) + 0.14 * math.cos(ra * 5.0 - t * 9.0)
            pt = Vector((x, 0, z)) + b1 * (math.cos(ra) * rx_s * craggy) + b2 * (math.sin(ra) * ry_s * craggy)
            ring.append(pt)
        rings.append(ring)
    add_loft(bm, rings, close_loop=True, cap_ends=True)
    # Add rocky buttress outcrop slabs around both flooded footings
    for bx, bz_ang in [(-11.8, 0.3), (11.8, -0.4)]:
        for k in range(3):
            ox = bx + math.cos(k * 2.1 + bz_ang) * 2.0
            oy = math.sin(k * 2.1 + bz_ang) * 2.1
            ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.9 + 0.4 * (k % 2))
            bmesh.ops.transform(
                bm,
                matrix=Matrix.Translation((ox, oy, -0.6 - 0.5 * k)) @ Euler((k * 0.4, k * 0.7, bz_ang), 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((1.15, 0.95, 1.45, 1.0)),
                verts=ret["verts"],
            )
    objs.append(finalize_mesh(bm, "SeaArchStone", mats["cliff"], None, bevel_w=0.0, smooth=False))
    export_asset(objs, "sea_arch")


def main():
    clear_scene()
    build_stylized_atlas()

    builders = [
        build_tea_pavilion,
        build_market_stall,
        build_bistro_set,
        build_beach_lounger,
        build_wooden_rowboat,
        build_mooring_post,
        build_water_lantern,
        build_wishing_well,
        build_harbor_barrel,
        build_torii_gate,
        build_stone_lantern,
        build_hay_bale,
        build_explorer_tent,
        build_split_log_bench,
        build_campfire_hearth,
        build_observatory_telescope,
        build_lily_pad,
        build_coastal_crab,
        build_fish_school,
        build_sea_arch,
    ]
    # Reset per builder inside build_*, wait: override clear_scene -> re-create mats via helper right in build or wrap!
    def run_builder(fn):
        clear_scene()
        img = bpy.data.images.load(ATLAS_PATH, check_existing=True)
        # Temporarily bypass nested clear_scene inside builder so mats stay valid!
        orig_clear = globals()["clear_scene"]
        globals()["clear_scene"] = lambda: None
        try:
            fn(make_materials(img))
        finally:
            globals()["clear_scene"] = orig_clear

    for fn in builders:
        run_builder(fn)
    print("ALL_BLENDER_PROPS_EXPORTED_OK")


if __name__ == "__main__":
    main()
