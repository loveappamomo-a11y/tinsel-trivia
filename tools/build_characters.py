"""Builds and renders the 10 Tinsel Trivia characters in Blender.

Usage:  blender -b --factory-startup -P tools/build_characters.py -- <out_dir> [ids...]
Each character is modelled from primitives with glossy PBR materials and
rendered with EEVEE to a transparent 512x512 PNG.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'assets/characters')
ONLY = set(argv[1:])
SIZE = 640
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
D = math.radians

# ---------------------------------------------------------------- materials
MATS = {}

def mat(name, col, rough=0.4, metal=0.0, sss=0.0, coat=0.0, emit=None, estr=0.0, bump=0.0, bscale=30.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.3)
        b.inputs['Subsurface Scale'].default_value = 0.08
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.05
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = estr
    if bump:
        tex = nt.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = bscale
        tex.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        nt.links.new(tex.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    MATS[name] = m
    return m

WHITE_EYE = mat('eye_white', (0.95, 0.95, 0.95), 0.08, coat=1)
BLACK = mat('black_gloss', (0.005, 0.005, 0.008), 0.12, coat=1)
HIGHLIGHT = mat('highlight', (1, 1, 1), 0.5, emit=(1, 1, 1), estr=6)
SKIN = mat('skin', (1.0, 0.62, 0.45), 0.42, sss=0.35)
SKIN_LIGHT = mat('skin_light', (1.0, 0.7, 0.55), 0.42, sss=0.35)
ROSY = mat('rosy', (0.95, 0.3, 0.27), 0.3, sss=0.3, coat=0.4)
CHEEK = mat('cheek', (1.0, 0.38, 0.4), 0.55, sss=0.4)
MOUTH = mat('mouth', (0.22, 0.01, 0.03), 0.45)
TONGUE = mat('tongue', (0.95, 0.28, 0.32), 0.35, sss=0.3)
TEETH = mat('teeth', (0.97, 0.96, 0.93), 0.2, coat=0.5)
RED = mat('red_velvet', (0.62, 0.01, 0.025), 0.5, sss=0.1, bump=0.15, bscale=80)
RED_GLOSS = mat('red_gloss', (0.7, 0.01, 0.02), 0.18, coat=1)
FUR_WHITE = mat('fur_white', (0.92, 0.92, 0.95), 0.85, sss=0.2, bump=0.4, bscale=60)
GOLD = mat('gold', (1.0, 0.7, 0.22), 0.22, metal=1)
GREEN = mat('elf_green', (0.03, 0.38, 0.08), 0.5, bump=0.15, bscale=80)
BROWN_HAIR = mat('auburn', (0.3, 0.09, 0.03), 0.45, bump=0.3, bscale=40)


def iris_mat(col):
    return mat('iris_%.2f_%.2f_%.2f' % col, col, 0.1, coat=1)

# ---------------------------------------------------------------- shapes

def finish(o, m, smooth=True, sub=0, disp=0.0, dsize=0.25):
    if m is not None:
        o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons:
            p.use_smooth = True
    if sub:
        md = o.modifiers.new('sub', 'SUBSURF')
        md.levels = md.render_levels = sub
    if disp:
        tex = bpy.data.textures.new('n', 'CLOUDS')
        tex.noise_scale = dsize
        tex.noise_depth = 2
        md = o.modifiers.new('disp', 'DISPLACE')
        md.texture = tex
        md.strength = disp
        md.mid_level = 0.5
    return o


def sph(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0), seg=48, **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    return finish(o, m, **kw)


def cyl(loc, r, depth, m, rot=(0, 0, 0), scale=(1, 1, 1), verts=64, bevel=0.0, **kw):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        b = o.modifiers.new('bev', 'BEVEL')
        b.width = bevel
        b.segments = 5
        b.limit_method = 'ANGLE'
    o = finish(o, m, **kw)
    return o


def cone(loc, r1, r2, depth, m, rot=(0, 0, 0), scale=(1, 1, 1), verts=64, **kw):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    return finish(o, m, **kw)


def tor(loc, R, r, m, rot=(0, 0, 0), scale=(1, 1, 1), **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=24, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    return finish(o, m, **kw)


def box(loc, size, m, bevel=0.05, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        b = o.modifiers.new('bev', 'BEVEL')
        b.width = bevel
        b.segments = 6
    kw.setdefault('smooth', True)
    o = finish(o, m, **kw)
    return o


def tube(points, m, radius=0.05, radii=None, cyclic=False, res=6):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    cu.resolution_u = 24
    sp = cu.splines.new('NURBS')
    sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (*p, 1)
        sp.points[i].radius = radii[i] if radii else 1.0
    sp.use_endpoint_u = not cyclic
    sp.use_cyclic_u = cyclic
    sp.order_u = min(4, len(points))
    o = bpy.data.objects.new('tube', cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def half_sph(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0), keep='lower'):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(0, 0, 1),
                           clear_outer=(keep == 'lower'), clear_inner=(keep == 'upper'))
    edges = [e for e in bm.edges if e.is_boundary]
    bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    me = bpy.data.meshes.new('half')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('half', me)
    bpy.context.collection.objects.link(o)
    o.location, o.scale, o.rotation_euler = loc, scale, rot
    return finish(o, m)


def star(loc, r_out, r_in, depth, m, rot=(0, 0, 0)):
    bm = bmesh.new()
    vs = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = r_out if i % 2 == 0 else r_in
        vs.append(bm.verts.new((rr * math.cos(a), 0, rr * math.sin(a))))
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('star')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('star', me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    b = o.modifiers.new('bev', 'BEVEL')
    b.width = 0.04
    b.segments = 4
    o.data.materials.append(m)
    return o


def on_ell(c, radii, x, z, push=0.0):
    """Point on the camera-facing (-Y) surface of an ellipsoid."""
    a, b, cc = radii
    dx, dz = (x - c[0]) / a, (z - c[2]) / cc
    t = max(0.0, 1 - dx * dx - dz * dz)
    return Vector((x, c[1] - b * math.sqrt(t) - push, z))


def eye(p, r, iris=(0.25, 0.12, 0.05), look=(0.0, 0.0), sclera=True, lid=None):
    """Glossy cartoon eye whose front sits at surface point p."""
    c = Vector(p) + Vector((0, r * 0.55, 0))
    if sclera:
        sph(c, r, WHITE_EYE, scale=(1, 1, 1.12))
        f = c + Vector((look[0] * r * 0.25, -r * 0.82, look[1] * r * 0.25 + r * 0.02))
        sph(f, r * 0.66, iris_mat(iris), scale=(1, 0.45, 1.05))
        sph(f + Vector((0, -r * 0.12, 0)), r * 0.38, BLACK, scale=(1, 0.4, 1.05))
        hl = f + Vector((-r * 0.22, -r * 0.3, r * 0.24))
        if lid is not None:
            half_sph(c + Vector((0, r * 0.05, r * 0.82)), r * 1.06, lid, keep='upper', rot=(D(-6), 0, 0))
    else:
        sph(c, r, BLACK, scale=(1, 0.8, 1.15))
        hl = c + Vector((-r * 0.35, -r * 0.82, r * 0.4))
    sph(hl, r * 0.17, HIGHLIGHT)
    sph(hl + Vector((r * 0.42, 0.02, -r * 0.4)), r * 0.08, HIGHLIGHT)


def open_mouth(loc, r, scale=(1.2, 0.55, 0.85), rot=(0, 0, 0), teeth=True, tongue=True, smile_teeth=False):
    loc = Vector(loc)
    half_sph(loc, r, MOUTH, scale=scale, rot=rot)
    if smile_teeth:
        half_sph(loc + Vector((0, 0, 0.005)), r * 0.97, TEETH, scale=(scale[0], scale[1] * 1.12, scale[2] * 0.42), rot=rot)
        if tongue:
            sph(loc + Vector((0, -r * scale[1] * 0.55, -r * scale[2] * 0.65)), r * 0.45, TONGUE, scale=(1.3, 0.6, 0.6), rot=rot)
        return
    if teeth:
        box(loc + Vector((0, -r * scale[1] * 0.75, -r * 0.1)), (r * scale[0] * 1.3, r * 0.2, r * 0.22), TEETH, bevel=r * 0.06, rot=rot)
    if tongue:
        sph(loc + Vector((0, -r * scale[1] * 0.55, -r * scale[2] * 0.6)), r * 0.5, TONGUE, scale=(1.3, 0.6, 0.7), rot=rot)


def arc(c, w, depth, z0, radii, n=7, curve=1.0):
    pts = []
    for i in range(n):
        t = -1 + 2 * i / (n - 1)
        x = t * w
        z = z0 + depth * (t * t) * curve
        pts.append(tuple(on_ell(c, radii, x, z, 0.02)))
    return pts

def add_fur(o, length, m=None, count=1500, children=25, rough=0.04, clump=0.25, thick=0.009, down=0.0, rand=0.15):
    """Particle-hair fur on a mesh object (rendered by EEVEE)."""
    if m is not None and m.name not in [x.name for x in o.data.materials if x]:
        o.data.materials.append(m)
    md = o.modifiers.new('fur', 'PARTICLE_SYSTEM')
    ps = md.particle_system.settings
    ps.type = 'HAIR'
    ps.count = count
    ps.hair_length = length
    ps.child_type = 'INTERPOLATED'
    ps.rendered_child_count = children
    ps.roughness_1 = rough
    ps.roughness_2 = rough * 1.5
    ps.roughness_endpoint = rough
    ps.clump_factor = clump
    ps.root_radius = 1.0
    ps.tip_radius = 0.0
    ps.radius_scale = thick
    ps.render_step = 5
    ps.kink = 'CURL' if False else 'NO'
    ps.use_close_tip = False if hasattr(ps, 'use_close_tip') else None
    if m is not None:
        try:
            ps.material = [x.name for x in o.data.materials].index(m.name) + 1
        except Exception:
            pass
    return o


def arm(sh, el, hand, m, hand_m, r=0.2, hr=0.24, thumb=None, hand_scale=(1, 0.8, 1.05)):
    tube([sh, el, hand], m, radius=r, radii=[1.0, 0.9, 0.8])
    sph(hand, hr, hand_m, scale=hand_scale)
    if thumb:
        sph(Vector(hand) + Vector(thumb), hr * 0.3, hand_m, scale=(1, 1, 2.3))

# ---------------------------------------------------------------- per-character builders
CHARS = {}

def character(cid, dist=7.4, tz=1.3, tx=0.0):
    def deco(fn):
        CHARS[cid] = (fn, dist, tz, tx)
        return fn
    return deco


def santa_hat(base, R, tilt, pts, radii, pom, trim=FUR_WHITE):
    add_fur(tor(base, R, R * 0.27, trim, rot=tilt, sub=1), 0.08, trim, count=3000, rand=0.4)
    tube(pts, RED, radius=1.0, radii=radii)
    add_fur(sph(pom, 0.27, FUR_WHITE), 0.1, FUR_WHITE, count=900, rand=0.6)


@character('santa', dist=6.3, tz=1.5)
def build_santa():
    beard = mat('beard', (0.93, 0.93, 0.95), 0.8, sss=0.25, bump=0.5, bscale=50)
    sph((0, 0.25, -0.95), 1.0, RED, scale=(1.6, 1.1, 1.25))
    hc, R = (0, 0, 1.25), (1, 1, 1)
    sph(hc, 1.0, SKIN)
    for s in (-1, 1):
        sph((s * 0.98, 0.05, 1.22), 0.22, SKIN, scale=(0.5, 0.8, 1.0))
    for x, y, z, r in [(0, -0.6, 0.3, 0.5), (-0.42, -0.5, 0.5, 0.5), (0.42, -0.5, 0.5, 0.5), (-0.75, -0.3, 0.8, 0.42),
                       (0.75, -0.3, 0.8, 0.42), (-0.93, -0.1, 1.12, 0.3), (0.93, -0.1, 1.12, 0.3), (-0.22, -0.55, 0.05, 0.42),
                       (0.22, -0.55, 0.05, 0.42), (0, -0.4, -0.2, 0.4)]:
        add_fur(sph((x, y, z), r, beard, sub=1, disp=0.05, dsize=0.12), 0.16, beard, count=900, down=0.6, clump=0.35)
    for s in (-1, 1):
        sph((s * 0.27, -0.97, 0.99), 0.3, beard, scale=(1.25, 0.55, 0.6), rot=(0, D(-22 * s), 0), sub=1, disp=0.04, dsize=0.08)
        sph((s * 0.37, -0.86, 1.84), 0.17, beard, scale=(1.4, 0.5, 0.38), rot=(0, D(-12 * s), 0), sub=1, disp=0.03, dsize=0.08)
        eye(on_ell(hc, R, s * 0.34, 1.46), 0.2, iris=(0.12, 0.35, 0.75), lid=SKIN)
        sph(on_ell(hc, R, s * 0.56, 1.13, -0.02), 0.2, CHEEK, scale=(1, 0.35, 0.75))
    sph((0, -1.06, 1.2), 0.2, ROSY)
    open_mouth((0, -0.93, 0.84), 0.21, scale=(1.35, 0.6, 1.0))
    glove = mat('glove', (0.015, 0.012, 0.012), 0.25, coat=0.6)
    arm((1.2, 0.1, -0.35), (1.65, -0.25, -0.1), (1.55, -0.75, 0.55), RED, glove, r=0.28, hr=0.3, thumb=(0.02, -0.1, 0.3), hand_scale=(1, 0.85, 0.85))
    add_fur(tor((1.58, -0.6, 0.35), 0.27, 0.1, FUR_WHITE, rot=(D(37), 0, 0)), 0.06, FUR_WHITE, count=500, rand=0.4)
    santa_hat((0, 0.02, 1.95), 0.92, (D(-12), 0, 0),
              [(0, 0.05, 1.95), (0, 0.15, 2.55), (0.45, 0.25, 3.0), (1.0, 0.3, 2.95), (1.35, 0.3, 2.55)],
              [0.9, 0.72, 0.45, 0.22, 0.1], (1.4, 0.3, 2.45))


@character('elf', dist=6.4, tz=1.5)
def build_elf():
    sph((0, 0.2, -0.9), 0.95, GREEN, scale=(1.4, 1.0, 1.3))
    for i in range(8):
        a = i / 8 * 2 * math.pi
        cone((0.62 * math.sin(a), 0.62 * -math.cos(a) + 0.1, 0.25), 0.26, 0, 0.45, RED_GLOSS if i % 2 else WHITE_EYE,
             rot=(D(100) * math.cos(a), D(100) * math.sin(a), 0), scale=(1, 0.45, 1))
    for z in (-0.15, -0.55):
        sph((0, -0.98, z), 0.09, GOLD)
    hc, R = (0, 0, 1.2), (0.95, 0.95, 0.95)
    sph(hc, 0.95, SKIN_LIGHT)
    for s in (-1, 1):
        th = D(63 * s)
        d = Vector((math.sin(th), 0, math.cos(th)))
        cone(Vector((s * 0.85, 0.05, 1.25)) + d * 0.35, 0.24, 0.0, 0.75, SKIN_LIGHT, rot=(0, th, 0), scale=(1, 0.45, 1))
        eye(on_ell(hc, R, s * 0.33, 1.3), 0.21, iris=(0.28, 0.14, 0.04), lid=SKIN_LIGHT)
        sph(on_ell(hc, R, s * 0.55, 1.0, -0.02), 0.19, CHEEK, scale=(1, 0.35, 0.75))
        for fx, fz in ((0.48, 1.08), (0.6, 1.12), (0.53, 0.98)):
            sph(on_ell(hc, R, s * fx, fz, 0.0), 0.022, BROWN_HAIR)
        tube([tuple(on_ell(hc, R, s * x, z, 0.03)) for x, z in ((0.18, 1.6), (0.33, 1.66), (0.48, 1.62))], BROWN_HAIR, 0.035)
    for x, y, z, r in [(0, -0.62, 1.82, 0.3), (-0.42, -0.5, 1.8, 0.3), (0.42, -0.5, 1.8, 0.3), (-0.75, -0.25, 1.62, 0.27), (0.75, -0.25, 1.62, 0.27)]:
        add_fur(sph((x, y, z), r, BROWN_HAIR, scale=(1, 0.8, 0.85)), 0.09, BROWN_HAIR, count=450, clump=0.55, down=0.3)
    sph((0, -0.98, 1.08), 0.13, SKIN_LIGHT)
    open_mouth((0, -0.86, 0.86), 0.28, scale=(1.25, 0.5, 0.8))
    tor((0, 0.02, 1.85), 0.86, 0.17, RED, rot=(D(-14), 0, 0))
    tube([(0, 0.05, 1.88), (-0.1, 0.15, 2.5), (-0.5, 0.2, 3.0), (-1.05, 0.2, 3.05), (-1.4, 0.2, 2.75)], GREEN, 1.0,
         [0.86, 0.6, 0.32, 0.15, 0.07])
    sph((-1.45, 0.2, 2.62), 0.17, GOLD)
    arm((0.9, 0.15, -0.3), (1.45, 0.0, 0.1), (1.55, -0.35, 0.95), GREEN, SKIN_LIGHT, r=0.22, hr=0.23, thumb=(-0.2, -0.05, 0.05), hand_scale=(1, 0.5, 1.15))


@character('rudolph', dist=6.6, tz=1.6)
def build_rudolph():
    brown = mat('deer_brown', (0.42, 0.2, 0.08), 0.6, sss=0.15, bump=0.35, bscale=70)
    tan = mat('deer_tan', (0.85, 0.58, 0.34), 0.55, sss=0.2, bump=0.25, bscale=70)
    antler = mat('antler', (0.36, 0.2, 0.09), 0.5)
    nose = mat('rudolph_nose', (0.9, 0.02, 0.02), 0.08, coat=1, emit=(1, 0.05, 0.02), estr=2.5)
    pink = mat('pink_inner', (0.95, 0.5, 0.5), 0.5, sss=0.3)
    sph((0, 0.2, -0.85), 0.9, brown, scale=(1.4, 1.0, 1.3))
    sph((0, -0.55, -0.45), 0.55, tan, scale=(1.0, 0.5, 1.1))
    tor((0, 0.05, 0.3), 0.62, 0.2, RED, scale=(1.05, 1, 1))
    box((0.35, -0.72, -0.15), (0.3, 0.12, 0.75), RED, bevel=0.05, rot=(0, D(12), 0))
    for s in (-1, 1):
        tube([(s * 0.38, 0.1, 2.0), (s * 0.7, 0.15, 2.6), (s * 0.85, 0.1, 3.1), (s * 1.1, 0.1, 3.3)], antler, 0.1, [1, 0.9, 0.75, 0.55])
        tube([(s * 0.72, 0.15, 2.62), (s * 1.15, 0.15, 2.72), (s * 1.32, 0.1, 3.0)], antler, 0.085, [1, 0.8, 0.6])
        tube([(s * 0.83, 0.1, 2.95), (s * 0.62, 0.05, 3.32)], antler, 0.075, [1, 0.7])
        sph((s * 0.98, 0.1, 1.72), 0.32, brown, scale=(1.25, 0.35, 0.55), rot=(0, D(-30 * s), 0))
        sph((s * 0.98, 0.0, 1.72), 0.2, pink, scale=(1.25, 0.3, 0.5), rot=(0, D(-30 * s), 0))
    hc, R = (0, 0, 1.25), (0.95, 0.9, 1.0)
    sph(hc, 1.0, brown, scale=R)
    sph((0, -0.65, 0.95), 0.55, tan, scale=(1.05, 0.8, 0.75))
    for s in (-1, 1):
        eye(on_ell(hc, R, s * 0.36, 1.48), 0.21, iris=(0.3, 0.14, 0.04), lid=brown)
        tube([tuple(on_ell(hc, R, s * x, z, 0.03)) for x, z in ((0.2, 1.76), (0.36, 1.82), (0.52, 1.76))], mat('deer_dark', (0.12, 0.05, 0.02), 0.5), 0.035)
        sph(on_ell(hc, R, s * 0.62, 1.12, -0.02), 0.17, CHEEK, scale=(1, 0.35, 0.75))
    add_fur(sph((0, -0.15, 2.18), 0.25, brown), 0.13, brown, count=500, clump=0.5)
    sph((0, -1.18, 1.1), 0.27, nose)
    open_mouth((0, -1.04, 0.78), 0.22, scale=(1.15, 0.55, 0.75))
    L = bpy.data.lights.new('noseglow', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 40, (1, 0.15, 0.1), 0.3
    o = bpy.data.objects.new('noseglow', L)
    bpy.context.collection.objects.link(o)
    o.location = (0, -1.7, 1.1)


@character('snowman', dist=6.6, tz=1.45)
def build_snowman():
    snow = mat('snow', (0.93, 0.96, 1.0), 0.55, sss=0.3, bump=0.25, bscale=40)
    coal = mat('coal', (0.02, 0.02, 0.025), 0.35, coat=0.6, bump=0.4, bscale=25)
    carrot = mat('carrot', (1.0, 0.28, 0.02), 0.4, sss=0.2, bump=0.3, bscale=20)
    twig = mat('twig', (0.18, 0.09, 0.04), 0.7)
    hatm = mat('tophat', (0.02, 0.02, 0.03), 0.35, coat=0.4)
    leaf = mat('holly', (0.02, 0.3, 0.05), 0.25, coat=0.6)
    sph((0, 0.15, -0.95), 1.35, snow)
    for s in (-1, 1):
        tube([(s * 1.2, 0.1, -0.15), (s * 1.75, 0.1, 0.35), (s * 2.1, 0.1, 0.8)], twig, 0.06, [1, 0.8, 0.5])
        tube([(s * 1.78, 0.1, 0.38), (s * 2.1, 0.1, 0.35)], twig, 0.045, [1, 0.5])
    for z in (-0.05, -0.5):
        sph(on_ell((0, 0.15, -0.95), (1.35, 1.35, 1.35), 0, z, -0.02), 0.11, coal)
    hc, R = (0, 0, 1.2), (0.95, 0.95, 0.95)
    sph(hc, 0.95, snow)
    tor((0, 0.03, 0.32), 0.74, 0.22, RED)
    box((0.38, -0.78, -0.12), (0.32, 0.12, 0.8), RED, bevel=0.05, rot=(0, D(12), 0))
    for s in (-1, 1):
        eye(on_ell(hc, R, s * 0.32, 1.42), 0.16, sclera=False)
        sph(on_ell(hc, R, s * 0.55, 1.05, -0.02), 0.18, CHEEK, scale=(1, 0.35, 0.75))
    cone((0.22, -1.12, 1.1), 0.14, 0.01, 0.75, carrot, rot=(D(98), 0, D(-38)))
    for i in range(5):
        t = -1 + i / 2
        sph(on_ell(hc, R, t * 0.3, 0.84 + 0.1 * t * t, -0.01), 0.055, coal)
    cyl((0, 0, 1.98), 0.95, 0.07, hatm, rot=(D(-6), D(8), 0))
    cyl((0.06, 0.04, 2.45), 0.6, 0.9, hatm, rot=(D(-6), D(8), 0))
    cyl((0.025, 0.01, 2.12), 0.61, 0.18, RED_GLOSS, rot=(D(-6), D(8), 0))
    for dx, rz in ((-0.62, 20), (-0.36, -25)):
        sph((dx, -0.48, 2.17), 0.18, leaf, scale=(1, 0.3, 0.5), rot=(0, D(rz), 0))
    for dx, dz in ((-0.48, 2.12), (-0.52, 2.24), (-0.4, 2.22)):
        sph((dx, -0.58, dz), 0.07, RED_GLOSS)


@character('gingerbread', dist=6.2, tz=1.1)
def build_gingerbread():
    cookie = mat('cookie', (0.5, 0.21, 0.06), 0.6, sss=0.1, bump=0.6, bscale=35)
    icing = mat('icing', (1, 1, 1), 0.3, sss=0.3, coat=0.4)
    choc = mat('choc', (0.06, 0.02, 0.01), 0.12, coat=1)
    gum_r = mat('gum_red', (0.8, 0.02, 0.03), 0.1, sss=0.4, coat=1)
    gum_g = mat('gum_green', (0.05, 0.6, 0.1), 0.1, sss=0.4, coat=1)
    bc, br = (0, 0, -0.35), (1.05, 0.5, 1.15)
    sph(bc, 1.0, cookie, scale=br)
    sph((-1.05, 0, 0.15), 0.42, cookie, scale=(1.45, 0.48, 0.52), rot=(0, D(28), 0))
    sph((1.0, 0, 0.55), 0.42, cookie, scale=(1.45, 0.48, 0.52), rot=(0, D(-50), 0))
    for s, pts in ((-1, [(-1.55, -0.24, 0.0), (-1.48, -0.25, 0.12), (-1.6, -0.24, 0.2), (-1.52, -0.25, 0.32)]),
                   (1, [(1.35, -0.24, 0.95), (1.42, -0.25, 0.82), (1.5, -0.24, 0.95), (1.58, -0.24, 0.82)])):
        tube(pts, icing, 0.035)
    hc, R = (0, 0, 1.3), (0.92, 0.48, 0.92)
    sph(hc, 1.0, cookie, scale=R)
    ring = []
    for i in range(24):
        a = i / 24 * 2 * math.pi
        x, z = 0.8 * math.cos(a), 1.3 + 0.8 * math.sin(a)
        ring.append(tuple(on_ell(hc, R, x, z, 0.03)))
    tube(ring, icing, 0.035, cyclic=True)
    for s in (-1, 1):
        eye(on_ell(hc, R, s * 0.3, 1.45), 0.15, sclera=False)
        tube([tuple(on_ell(hc, R, s * x, z, 0.03)) for x, z in ((0.16, 1.7), (0.3, 1.75), (0.44, 1.7))], icing, 0.035)
        sph(on_ell(hc, R, s * 0.52, 1.14, -0.01), 0.13, mat('icing_pink', (1, 0.45, 0.55), 0.3, sss=0.3), scale=(1, 0.3, 1))
    open_mouth(on_ell(hc, R, 0, 1.07, -0.02) + Vector((0, 0.08, 0)), 0.24, scale=(1.3, 0.5, 0.8))
    tube(arc(hc, 0.4, 0.12, 1.1, R), icing, 0.03)
    for z, m in ((0.15, gum_r), (-0.3, gum_g), (-0.75, gum_r)):
        sph(on_ell(bc, br, 0, z, -0.03), 0.14, m, scale=(1, 0.6, 1))
    for s in (-1, 1):
        cone((s * 0.17, -0.52, 0.62), 0.16, 0.03, 0.3, RED_GLOSS, rot=(0, D(-90 * s), 0), scale=(1, 0.5, 1))
    sph((0, -0.56, 0.62), 0.07, RED_GLOSS)


@character('grumble', dist=6.6, tz=1.55)
def build_grumble():
    fur = mat('grumble_fur', (0.18, 0.45, 0.03), 0.8, sss=0.15, bump=0.7, bscale=90)
    fur_l = mat('grumble_fur_l', (0.38, 0.62, 0.08), 0.8, sss=0.15, bump=0.6, bscale=90)
    dark = mat('grumble_dark', (0.03, 0.1, 0.01), 0.5)
    add_fur(sph((0, 0.2, -0.9), 0.9, fur, scale=(1.35, 1.0, 1.3), sub=1), 0.11, fur, count=3500, rand=0.35, clump=0.3)
    for sx, cz, rz in ((-1, -0.32, 22), (1, -0.15, -22)):
        add_fur(sph((sx * 0.22, -0.88 - 0.05 * sx, cz), 0.27, fur, scale=(2.7, 1, 1), rot=(0, 0, D(rz))), 0.08, fur, count=1500, rand=0.35)
    tor((0, 0.03, 0.3), 0.62, 0.2, RED)
    for i in range(6):
        x = -0.55 + i * 0.22
        cyl((x, -0.82, 0.3), 0.04, 0.42, WHITE_EYE, rot=(D(10), D(20), 0))
    hc, R = (0, 0, 1.25), (0.9, 0.85, 1.05)
    add_fur(sph(hc, 1.0, fur, scale=R, sub=1), 0.07, fur, count=4000, rand=0.35, clump=0.3)
    add_fur(sph((0, -0.52, 0.95), 0.52, fur_l, scale=(1.2, 0.7, 0.7)), 0.035, fur_l, count=1500, rand=0.3)
    for s in (-1, 1):
        cone((s * 0.88, 0.05, 1.55), 0.18, 0, 0.5, fur, rot=(0, D(70 * s), 0), scale=(1, 0.4, 1), sub=1, disp=0.04, dsize=0.06)
        p = on_ell(hc, R, s * 0.32, 1.42)
        r = 0.19
        c = Vector(p) + Vector((0, r * 0.55, 0))
        sph(c, r, mat('grumble_sclera', (0.95, 0.88, 0.25), 0.1, coat=1), scale=(1, 1, 1.05))
        f = c + Vector((s * -0.05, -r * 0.82, -r * 0.12))
        sph(f, r * 0.58, iris_mat((0.6, 0.05, 0.03)), scale=(1, 0.45, 1))
        sph(f + Vector((0, -r * 0.1, 0)), r * 0.3, BLACK, scale=(1, 0.4, 1))
        sph(f + Vector((-r * 0.18, -r * 0.3, r * 0.15)), r * 0.13, HIGHLIGHT)
        half_sph(c, r * 1.1, fur, keep='upper', rot=(D(-18), D(18 * s), 0))
        tube([(s * 0.12, -0.92, 1.58), (s * 0.33, -0.98, 1.72), (s * 0.55, -0.88, 1.8)], dark, 0.06, [1, 1, 0.6])
    sph((0, -1.02, 1.18), 0.13, dark, scale=(1.3, 0.8, 0.8))
    open_mouth((0.06, -0.95, 0.8), 0.28, scale=(1.45, 0.5, 0.5), rot=(0, D(-10), 0), tongue=False)
    tube([(-0.42, -0.92, 0.82), (0.0, -1.0, 0.72), (0.45, -0.92, 0.88), (0.6, -0.82, 1.05)], dark, 0.035)
    santa_hat((0.22, 0.02, 2.15), 0.75, (D(-10), D(22), 0),
              [(0.25, 0.05, 2.2), (0.45, 0.1, 2.75), (0.2, 0.15, 3.15), (-0.3, 0.15, 3.15), (-0.55, 0.15, 2.85)],
              [0.72, 0.5, 0.3, 0.14, 0.07], (-0.58, 0.15, 2.72))


@character('penguin', dist=6.4, tz=1.45)
def build_penguin():
    navy = mat('penguin_navy', (0.015, 0.025, 0.06), 0.3, coat=0.6)
    feather = mat('feather', (0.95, 0.95, 0.93), 0.55, sss=0.2, bump=0.2, bscale=50)
    beak = mat('beak', (1.0, 0.42, 0.02), 0.2, coat=0.8, sss=0.2)
    knit = mat('knit_red', (0.65, 0.02, 0.03), 0.8, bump=0.8, bscale=45)
    gknit = mat('knit_green', (0.03, 0.35, 0.08), 0.8, bump=0.8, bscale=45)
    sph((0, 0.15, -0.65), 1.0, navy, scale=(1.25, 1.0, 1.35))
    sph((0, -0.42, -0.6), 0.85, feather, scale=(1.0, 0.6, 1.15))
    sph((-1.2, 0.1, -0.35), 0.5, navy, scale=(0.35, 0.6, 1.2), rot=(0, D(25), 0))
    sph((1.35, 0.05, 0.45), 0.5, navy, scale=(0.35, 0.6, 1.2), rot=(0, D(-35), 0))
    hc = (0, 0, 1.35)
    sph(hc, 0.95, navy)
    for s in (-1, 1):
        mc, mr = (s * 0.3, -0.5, 1.28), (0.55, 0.36, 0.6)
        sph(mc, 1.0, feather, scale=mr)
        eye(on_ell(mc, mr, s * 0.3, 1.42), 0.17, iris=(0.15, 0.08, 0.04))
        sph(on_ell(mc, mr, s * 0.56, 1.12, -0.02), 0.15, CHEEK, scale=(1, 0.35, 0.75))
    sph((0, -0.99, 1.13), 0.23, beak, scale=(1.25, 1.1, 0.45))
    sph((0, -0.93, 1.0), 0.19, beak, scale=(1.1, 0.95, 0.35))
    sph((0, -0.92, 1.06), 0.15, MOUTH, scale=(1.2, 0.8, 0.3))
    half_sph((0, 0.0, 1.72), 0.92, knit, scale=(1.04, 1.04, 0.9), keep='upper', rot=(D(-8), 0, 0))
    add_fur(tor((0, 0.0, 1.76), 0.9, 0.17, FUR_WHITE, rot=(D(-8), 0, 0)), 0.06, FUR_WHITE, count=2500, rand=0.4)
    add_fur(sph((0, 0.12, 2.58), 0.26, FUR_WHITE), 0.11, FUR_WHITE, count=900, rand=0.6)
    tor((0, 0.05, 0.45), 0.74, 0.2, gknit)
    box((-0.38, -0.78, -0.02), (0.3, 0.12, 0.8), gknit, bevel=0.05, rot=(0, D(-12), 0))


@character('polarbear', dist=6.3, tz=1.4)
def build_polarbear():
    bear = mat('bear_fur', (0.9, 0.88, 0.82), 0.85, sss=0.25, bump=0.6, bscale=70)
    muzzle = mat('bear_muzzle', (0.97, 0.95, 0.9), 0.75, sss=0.25, bump=0.3, bscale=70)
    pink = mat('pink_inner', (0.95, 0.5, 0.5), 0.5, sss=0.3)
    add_fur(sph((0, 0.15, -0.9), 1.0, bear, scale=(1.45, 1.0, 1.3), sub=1), 0.07, bear, count=4000, rand=0.3)
    add_fur(sph((1.15, -0.05, -0.15), 0.33, bear, scale=(1, 1, 1.8), rot=(0, D(-25), 0)), 0.06, bear, count=1200, rand=0.3)
    add_fur(sph((1.35, -0.2, 0.4), 0.34, bear, scale=(1, 0.8, 1.15)), 0.05, bear, count=800, rand=0.3)
    for dx, dz, r in ((0, 0.32, 0.12), (-0.12, 0.48, 0.06), (0.03, 0.52, 0.06), (0.16, 0.45, 0.06)):
        sph((1.35 + dx, -0.47, dz), r, pink, scale=(1, 0.4, 1))
    tor((0, 0.05, 0.3), 0.72, 0.22, RED)
    box((0.4, -0.78, -0.12), (0.32, 0.12, 0.8), RED, bevel=0.05, rot=(0, D(12), 0))
    hc, R = (0, 0, 1.25), (1.05, 0.95, 0.95)
    for s in (-1, 1):
        add_fur(sph((s * 0.75, 0.05, 2.0), 0.3, bear, scale=(1, 0.6, 1)), 0.04, bear, count=500)
        sph((s * 0.75, -0.1, 2.0), 0.17, pink, scale=(1, 0.4, 1))
    add_fur(sph(hc, 1.0, bear, scale=R, sub=1), 0.045, bear, count=4500, rand=0.3)
    sph((0, -0.7, 0.98), 0.48, muzzle, scale=(1.15, 0.75, 0.8))
    sph((0, -1.1, 1.12), 0.2, BLACK, scale=(1.35, 0.8, 0.9))
    for s in (-1, 1):
        eye(on_ell(hc, R, s * 0.38, 1.47, 0.05), 0.17, iris=(0.12, 0.07, 0.04))
        tube([tuple(on_ell(hc, R, s * x, z, 0.03)) for x, z in ((0.28, 1.68), (0.42, 1.73), (0.56, 1.68))], mat('bear_brow', (0.55, 0.5, 0.45), 0.6), 0.03)
        sph(on_ell(hc, R, s * 0.66, 1.1, -0.02), 0.17, CHEEK, scale=(1, 0.35, 0.75))
    open_mouth((0, -1.04, 0.8), 0.22, scale=(1.15, 0.55, 0.8))


@character('tree', dist=7.0, tz=0.75)
def build_tree():
    needle = mat('needles', (0.02, 0.26, 0.05), 0.7, sss=0.1, bump=1.0, bscale=60)
    potm = mat('pot', (0.6, 0.02, 0.03), 0.2, coat=0.8)
    trunk = mat('trunk', (0.2, 0.09, 0.03), 0.7)
    starm = mat('star', (1.0, 0.75, 0.15), 0.2, metal=0.6, emit=(1, 0.6, 0.1), estr=0.6)
    cyl((0, 0, -1.55), 0.6, 0.65, potm, bevel=0.06)
    cyl((0, 0, -1.25), 0.68, 0.14, GOLD)
    cyl((0, 0, -1.1), 0.22, 0.4, trunk)
    tiers = [((0, 0, -0.25), 1.6, 1.6), ((0, 0, 0.85), 1.25, 1.35), ((0, 0, 1.85), 0.9, 1.25)]
    for c, r1, d in tiers:
        add_fur(cone(c, r1, 0.0, d, needle, sub=2, disp=0.1, dsize=0.08, verts=48), 0.13, needle, count=3500, children=10, down=0.6, clump=0.15, thick=0.012, rand=0.25)

    def tier_r(z):
        best = 0
        for c, r1, d in tiers:
            lo = c[2] - d / 2
            if lo <= z <= lo + d:
                best = max(best, r1 * (1 - (z - lo) / d))
        return best

    def on_tree(a, z, push=0.02):
        r = tier_r(z) + push
        return Vector((r * math.sin(a), -r * math.cos(a), z))

    for s in (-1, 1):
        eye(on_tree(s * 0.33, 0.6, 0.06), 0.19, iris=(0.3, 0.14, 0.04))
        sph(on_tree(s * 0.62, 0.32, 0.09), 0.15, CHEEK, scale=(1, 0.5, 0.75))
    open_mouth(on_tree(0, 0.3, 0.07), 0.26, scale=(1.3, 0.7, 0.9))
    cols = [RED_GLOSS, GOLD, mat('orn_blue', (0.05, 0.25, 0.9), 0.15, metal=0.7), mat('orn_purple', (0.5, 0.1, 0.7), 0.15, metal=0.7)]
    spots = [(-0.9, -0.55), (0.75, -0.75), (0.15, -0.85), (-0.35, -0.2), (1.0, -0.2), (-1.0, 0.65), (0.9, 0.7), (0.5, 1.5), (-0.55, 1.6), (0.0, 2.05), (-1.2, -0.85), (1.25, -0.6)]
    for i, (a, z) in enumerate(spots):
        sph(on_tree(a, z, 0.14), 0.13, cols[i % 4])
    lcols = [(1, 0.8, 0.3), (1, 0.2, 0.2), (0.3, 0.6, 1), (0.3, 1, 0.4)]
    for i in range(26):
        a = -1.3 + (i % 13) * 0.21
        z = -0.85 + (i // 13) * 1.45 + 0.6 * ((i % 13) / 13)
        c = lcols[i % 4]
        sph(on_tree(a, z, 0.15), 0.05, mat('bulb%d' % (i % 4), c, 0.3, emit=c, estr=8))
    garl = [tuple(on_tree(-1.4 + i * 0.25, 1.05 + 0.25 * i / 11, 0.14)) for i in range(12)]
    tube(garl, GOLD, 0.03)
    star((0, -0.05, 2.62), 0.38, 0.16, 0.12, starm)
    L = bpy.data.lights.new('starglow', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 60, (1, 0.8, 0.4), 0.3
    o = bpy.data.objects.new('starglow', L)
    bpy.context.collection.objects.link(o)
    o.location = (0, -0.8, 2.6)


@character('nutcracker', dist=7.4, tz=1.55)
def build_nutcracker():
    paint = mat('paint_skin', (1.0, 0.72, 0.55), 0.22, coat=0.6, sss=0.1)
    shako = mat('shako', (0.02, 0.02, 0.04), 0.2, coat=0.8)
    jacket = mat('jacket', (0.6, 0.01, 0.03), 0.25, coat=0.6)
    hair = mat('nut_hair', (0.95, 0.94, 0.9), 0.7, bump=0.5, bscale=40)
    cyl((0, 0.1, -0.55), 1.0, 1.9, jacket, scale=(1.25, 0.85, 1), bevel=0.2)
    for s in (-1, 1):
        sph((s * 1.1, 0.1, 0.25), 0.38, jacket)
        cyl((s * 1.12, 0.05, 0.55), 0.38, 0.1, GOLD, rot=(0, D(15 * s), 0))
        for k in range(7):
            a = -math.pi / 2 + (k - 3) * 0.28
            cyl((s * 1.12 + 0.36 * math.sin(a) * 0.5 + s * 0.05 * (k - 3), -0.2 + 0.36 * math.cos(a) * -0.3, 0.38), 0.03, 0.3, GOLD)
        box((s * 0.38, -0.86, -0.4), (0.12, 0.06, 1.6), FUR_WHITE, bevel=0.03, rot=(0, D(-22 * s), 0))
    for z in (0.15, -0.25, -0.65):
        sph((0, -0.86, z), 0.08, GOLD)
    cyl((0, 0.05, 0.42), 0.62, 0.22, shako)
    box((0, 0, 1.2), (1.5, 1.3, 1.45), paint, bevel=0.38)
    for s in (-1, 1):
        for z in (1.45, 1.1, 0.75):
            add_fur(sph((s * 0.82, 0.12, z), 0.24, hair), 0.1, hair, count=500, down=0.5, clump=0.4)
        eye((s * 0.3, -0.8, 1.4), 0.16, iris=(0.1, 0.3, 0.7), lid=paint)
        tube([(s * 0.14, -0.7, 1.64), (s * 0.3, -0.72, 1.7), (s * 0.48, -0.69, 1.65)], BLACK, 0.045)
        sph((s * 0.52, -0.65, 1.05), 0.12, RED_GLOSS, scale=(1, 0.2, 1))
        add_fur(sph((s * 0.22, -0.74, 0.99), 0.22, hair, scale=(1.3, 0.5, 0.5), rot=(0, D(-18 * s), 0)), 0.07, hair, count=400, down=0.3, clump=0.4)
    sph((0, -0.78, 1.18), 0.15, paint, scale=(0.9, 1, 1.1))
    box((0, -0.62, 0.68), (0.72, 0.1, 0.32), MOUTH, bevel=0.04)
    for i in range(5):
        box((-0.24 + i * 0.12, -0.67, 0.75), (0.1, 0.06, 0.14), TEETH, bevel=0.015)
    add_fur(sph((0, -0.4, 0.42), 0.3, hair, scale=(1.3, 0.8, 0.8)), 0.12, hair, count=600, down=0.7, clump=0.4)
    cyl((0, 0, 2.45), 0.8, 1.35, shako, scale=(1, 0.95, 1))
    cyl((0, 0, 3.12), 0.82, 0.08, GOLD, scale=(1, 0.95, 1))
    cyl((0, 0, 1.87), 0.84, 0.16, GOLD, scale=(1, 0.95, 1))
    box((0, -0.62, 1.84), (1.1, 0.4, 0.06), shako, bevel=0.02, rot=(D(-15), 0, 0))
    star((0, -0.8, 2.45), 0.3, 0.13, 0.08, GOLD)
    add_fur(sph((0, 0, 3.35), 0.24, RED, scale=(1, 1, 1.4)), 0.12, RED, count=700, rand=0.6)

# ---------------------------------------------------------------- the party guests (stylised likenesses)

def node_mat(name, build):
    """Material whose Base Color is driven by a small node graph: build(nodes, links) -> color socket."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    out, rough = build(nt.nodes, nt.links)
    nt.links.new(out, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    MATS[name] = m
    return m


def ramp_colors(ramp, stops, constant=False):
    els = ramp.color_ramp.elements
    if constant:
        ramp.color_ramp.interpolation = 'CONSTANT'
    while len(els) < len(stops):
        els.new(0.5)
    for el, (pos, col) in zip(els, stops):
        el.position = pos
        el.color = (*col, 1)


def dots_mat(name, base, dot, scale=9.0, size=0.13, rough=0.7):
    def build(n, l):
        v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = scale
        lt = n.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = size
        mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        mix.inputs['A'].default_value = (*base, 1); mix.inputs['B'].default_value = (*dot, 1)
        l.new(v.outputs['Distance'], lt.inputs[0]); l.new(lt.outputs[0], mix.inputs['Factor'])
        return mix.outputs['Result'], rough
    return node_mat(name, build)


def camo_mat():
    def build(n, l):
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3.5; t.inputs['Detail'].default_value = 8; t.inputs['Distortion'].default_value = 1.5
        r = n.new('ShaderNodeValToRGB')
        ramp_colors(r, [(0.0, (0.06, 0.07, 0.05)), (0.38, (0.2, 0.22, 0.15)), (0.5, (0.42, 0.4, 0.3)), (0.62, (0.62, 0.58, 0.46))], constant=True)
        l.new(t.outputs['Fac'], r.inputs['Fac'])
        return r.outputs['Color'], 0.85
    return node_mat('camo', build)


def balayage_mat():
    def build(n, l):
        g = n.new('ShaderNodeNewGeometry')
        sep = n.new('ShaderNodeSeparateXYZ')
        mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.6; mr.inputs['From Max'].default_value = 1.9
        r = n.new('ShaderNodeValToRGB')
        ramp_colors(r, [(0.0, (0.72, 0.6, 0.42)), (0.55, (0.42, 0.32, 0.2)), (0.85, (0.06, 0.04, 0.03))])
        l.new(g.outputs['Position'], sep.inputs[0]); l.new(sep.outputs['Z'], mr.inputs['Value']); l.new(mr.outputs['Result'], r.inputs['Fac'])
        return r.outputs['Color'], 0.45
    return node_mat('balayage', build)


SKIN_TAN = mat('skin_tan', (0.56, 0.3, 0.17), 0.42, sss=0.35)
SKIN_BABY = mat('skin_baby', (0.86, 0.55, 0.4), 0.45, sss=0.4)
HAIR_BLACK = mat('hair_black', (0.012, 0.01, 0.009), 0.4, coat=0.2, bump=0.4, bscale=60)
IRIS_DARK = (0.06, 0.03, 0.015)


def human_head(hc, R, skin, ear=True, nose=0.085):
    sph(hc, 1.0, skin, scale=R)
    if ear:
        for s in (-1, 1):
            sph((hc[0] + s * R[0] * 0.98, hc[1] + 0.05, hc[2] - 0.05), 0.2, skin, scale=(0.45, 0.8, 1.1))
    sph(on_ell(hc, R, 0, hc[2] - 0.1, -0.03), nose, skin, scale=(1.25, 0.8, 0.85))


def hair_cap(hc, R, m, hairline=37, grow=1.05, fur=0.0, fur_count=2500, clump=0.3):
    o = half_sph(Vector(hc) + Vector((0, 0.03, 0.02)), 1.0, m, scale=(R[0] * grow, R[1] * grow, R[2] * grow), keep='upper', rot=(D(-hairline), 0, 0))
    if fur:
        add_fur(o, fur, m, count=fur_count, clump=clump, rand=0.25)
    return o


def happy_eye(p, r, lid_m, squint=0.0):
    eye(p, r, iris=IRIS_DARK)
    if squint:
        c = Vector(p) + Vector((0, r * 0.55, 0))
        half_sph(c - Vector((0, r * 0.05, r * (1.0 - squint))), r * 1.06, lid_m, keep='lower', rot=(D(6), 0, 0))


@character('baby', dist=5.4, tz=1.25)
def build_baby():
    onesie = dots_mat('onesie', (0.6, 0.015, 0.02), (0.95, 0.92, 0.9), scale=11, size=0.09)
    blanket = dots_mat('blanket', (0.95, 0.62, 0.62), (0.85, 0.2, 0.3), scale=7, size=0.16, rough=0.85)
    sph((0, 0.2, -0.95), 1.0, onesie, scale=(1.35, 1.0, 1.2))
    hc, R = (0, 0, 1.15), (1.08, 1.0, 1.05)
    human_head(hc, R, SKIN_BABY, nose=0.1)
    for s in (-1, 1):  # chubby cheeks + double chin
        sph((s * 0.45, -0.42, 0.8), 0.42, SKIN_BABY)
    sph((0, -0.42, 0.42), 0.42, SKIN_BABY, scale=(1.3, 0.9, 0.6))
    hair_cap(hc, R, HAIR_BLACK, hairline=40, fur=0.06, fur_count=3000, clump=0.5)
    for i, (x, z, rz) in enumerate(((-0.35, 1.92, 30), (-0.05, 1.98, 25), (0.25, 1.95, 15), (0.55, 1.85, 5))):
        add_fur(sph((x, -0.72 + abs(x) * 0.25, z - 0.12), 0.24, HAIR_BLACK, scale=(1.6, 0.6, 0.55), rot=(0, D(rz), 0)), 0.05, HAIR_BLACK, count=300, clump=0.6)
    for s in (-1, 1):
        eye(on_ell(hc, R, s * 0.4, 1.2, -0.02), 0.25, iris=IRIS_DARK, look=(-0.35, 0.05))
        tube([tuple(on_ell(hc, R, s * x, z, 0.02)) for x, z in ((0.24, 1.52), (0.4, 1.56), (0.56, 1.52))], HAIR_BLACK, 0.022)
        sph(on_ell(hc, R, s * 0.62, 0.9, -0.02), 0.2, CHEEK, scale=(1, 0.35, 0.75))
    lips = mat('baby_lips', (0.85, 0.35, 0.35), 0.35, sss=0.3)
    sph((0, -1.0, 0.68), 0.12, lips, scale=(1.5, 0.5, 0.55))
    sph((0, -0.95, 0.6), 0.1, lips, scale=(1.2, 0.5, 0.5))
    sph((0, -0.9, -0.5), 0.6, blanket, scale=(1.2, 0.45, 0.75), sub=1, disp=0.12, dsize=0.25)
    for s in (-1, 1):
        tube([(s * 1.0, 0.0, -0.3), (s * 0.9, -0.6, -0.5), (s * 0.45, -1.05, -0.35)], onesie, 0.22, [1, 0.9, 0.8])
        sph((s * 0.4, -1.12, -0.32), 0.21, SKIN_BABY, scale=(1, 0.85, 1))


@character('fishqueen', dist=5.8, tz=1.3)
def build_fishqueen():
    tank = mat('tank_rose', (0.4, 0.12, 0.16), 0.75, bump=0.2, bscale=80)
    shirt = mat('shirt_white', (0.9, 0.9, 0.88), 0.7, bump=0.25, bscale=40)
    hairm = balayage_mat()
    sph((0, 0.15, -0.95), 0.9, tank, scale=(1.3, 0.9, 1.3))
    for s in (-1, 1):
        sph((s * 0.82, 0.1, -0.9), 0.62, shirt, scale=(0.85, 1.15, 1.6))
        tube([(s * 0.35, -0.6, 0.15), (s * 0.5, -0.8, -0.5), (s * 0.55, -0.82, -1.3)], shirt, 0.08)
    for s in (-1, 1):  # sunglasses hooked on the top
        sph((s * 0.15, -0.86, -0.35), 0.13, BLACK, scale=(1, 0.3, 1.2))
    tube([(-0.05, -0.9, -0.25), (0, -0.92, -0.22), (0.05, -0.9, -0.25)], BLACK, 0.02)
    sph((0, 0.45, 0.4), 0.9, hairm, scale=(1.15, 0.55, 1.5))
    hc, R = (0, 0, 1.3), (0.92, 0.92, 1.0)
    human_head(hc, R, SKIN_TAN, ear=False)
    hair_cap(hc, R, hairm, hairline=32, grow=1.06)
    for s in (-1, 1):
        tube([(s * 0.25, -0.75, 2.05), (s * 0.78, -0.45, 1.6), (s * 0.9, -0.3, 0.8), (s * 0.85, -0.35, -0.2)], hairm, 0.24, [0.6, 1, 1, 0.7])
        tube([(s * 0.1, -0.85, 2.1), (s * 0.55, -0.72, 1.85), (s * 0.7, -0.6, 1.35)], hairm, 0.12, [0.6, 1, 0.6])
        happy_eye(on_ell(hc, R, s * 0.33, 1.38, -0.02), 0.18, SKIN_TAN)
        tube([tuple(on_ell(hc, R, s * x, z, 0.02)) for x, z in ((0.17, 1.66), (0.33, 1.71), (0.5, 1.68))], mat('brow_dark', (0.03, 0.02, 0.015), 0.5), 0.028)
        sph(on_ell(hc, R, s * 0.55, 1.05, -0.02), 0.18, CHEEK, scale=(1, 0.35, 0.75))
    open_mouth(on_ell(hc, R, 0, 0.92, -0.02) + Vector((0, 0.08, 0)), 0.28, scale=(1.4, 0.5, 0.6), smile_teeth=True)
    arm((1.0, 0.15, -0.35), (1.4, 0.05, 0.25), (1.25, -0.35, 1.05), shirt, SKIN_TAN, r=0.22, hr=0.22)
    fish = mat('bass', (0.18, 0.22, 0.05), 0.35, coat=0.6, bump=0.4, bscale=30)
    belly = mat('bass_belly', (0.5, 0.46, 0.18), 0.35, coat=0.6)
    tube([(1.25, -0.4, 0.95), (1.28, -0.45, 0.62)], mat('line', (0.8, 0.8, 0.8), 0.3), 0.012)
    sph((1.3, -0.5, 0.0), 0.4, fish, scale=(0.75, 0.55, 1.75), rot=(0, D(-8), 0))
    sph((1.27, -0.66, -0.05), 0.32, belly, scale=(0.7, 0.4, 1.6), rot=(0, D(-8), 0))
    cone((1.4, -0.5, -0.82), 0.3, 0.02, 0.45, fish, rot=(D(180), 0, 0), scale=(0.25, 1, 1))
    sph((1.25, -0.72, 0.45), 0.07, BLACK)
    cone((1.52, -0.42, 0.05), 0.35, 0.02, 0.3, fish, rot=(0, D(90), 0), scale=(1, 0.2, 1.6))
    tube([(1.22, -0.68, 0.3), (1.25, -0.72, -0.2), (1.32, -0.62, -0.6)], mat('bass_stripe', (0.04, 0.05, 0.01), 0.4), 0.035)
    sph((1.27, -0.6, 0.62), 0.14, MOUTH, scale=(1, 0.6, 0.5))


@character('shades', dist=5.8, tz=1.1)
def build_shades():
    tee = mat('tee_black', (0.018, 0.018, 0.02), 0.75, bump=0.25, bscale=80)
    lens = mat('lens', (0.01, 0.012, 0.015), 0.04, coat=1)
    frame = mat('frame_clear', (0.45, 0.46, 0.5), 0.15, metal=0.5, coat=0.8)
    sph((0, 0.15, -0.95), 1.0, tee, scale=(1.45, 1.0, 1.3))
    for s in (-1, 1):
        sph((s * 1.05, 0.12, -0.3), 0.42, tee, scale=(1, 1, 1.25))
    for sx, cz, rz in ((-1, -0.4, 18), (1, -0.22, -18)):
        sph((sx * 0.2, -0.95 - 0.05 * sx, cz), 0.27, SKIN_TAN, scale=(2.9, 1, 1), rot=(0, 0, D(rz)))
    hc, R = (0, 0, 1.35), (0.9, 0.92, 1.0)
    human_head(hc, R, SKIN_TAN)
    hair_cap(hc, R, HAIR_BLACK, hairline=28, grow=1.05, fur=0.05, fur_count=3000, clump=0.5)
    for s in (-1, 1):
        add_fur(sph((s * 0.3, -0.62, 1.93), 0.3, HAIR_BLACK, scale=(1.3, 0.7, 0.45), rot=(0, D(-14 * s), 0)), 0.05, HAIR_BLACK, count=500, clump=0.6)
        p = on_ell(hc, R, s * 0.33, 1.45, 0.06)
        box(p - Vector((0, 0.02, 0)), (0.46, 0.07, 0.33), frame, bevel=0.1)
        box(p - Vector((0, 0.06, 0)), (0.4, 0.04, 0.27), lens, bevel=0.09)
        tube([tuple(p + Vector((s * 0.25, 0.05, 0.08))), (s * 0.88, 0.0, 1.5)], frame, 0.025)
        sph(on_ell(hc, R, s * 0.55, 1.08, -0.02), 0.17, CHEEK, scale=(1, 0.35, 0.75))
    tube([tuple(on_ell(hc, R, -0.1, 1.5, 0.12)), tuple(on_ell(hc, R, 0.1, 1.5, 0.12))], frame, 0.03)
    sph(on_ell(hc, R, 0, 1.0, -0.02) + Vector((0, 0.1, -0.12)), 0.1, SKIN_TAN)
    open_mouth(on_ell(hc, R, 0, 0.97, -0.02) + Vector((0, 0.08, 0)), 0.3, scale=(1.4, 0.5, 0.58), smile_teeth=True, tongue=False)


@character('shaka', dist=5.6, tz=1.35)
def build_shaka():
    camo = camo_mat()
    sph((0, 0.2, -0.95), 1.1, camo, scale=(1.5, 1.1, 1.3))
    hc, R = (0, 0, 1.3), (1.05, 0.98, 1.0)
    human_head(hc, R, SKIN_TAN, nose=0.14)
    for s in (-1, 1):
        sph((s * 0.48, -0.42, 0.97), 0.4, SKIN_TAN)
    hair_cap(hc, R, HAIR_BLACK, hairline=42, grow=1.03, fur=0.13, fur_count=2500, clump=0.85)
    for s in (-1, 1):
        happy_eye(on_ell(hc, R, s * 0.36, 1.42, -0.02), 0.15, SKIN_TAN)
        tube([tuple(on_ell(hc, R, s * x, z, 0.02)) for x, z in ((0.2, 1.66), (0.38, 1.69), (0.55, 1.64))], HAIR_BLACK, 0.035)
        sph(on_ell(hc, R, s * 0.6, 1.08, -0.02), 0.18, CHEEK, scale=(1, 0.35, 0.75))
    open_mouth(on_ell(hc, R, 0.04, 0.97, -0.02) + Vector((0, 0.08, 0)), 0.24, scale=(1.35, 0.45, 0.42), rot=(0, D(-6), 0), smile_teeth=True, tongue=False)
    tube([(1.25, 0.1, -0.35), (1.55, -0.3, -0.1), (1.2, -0.8, 0.35)], camo, 0.3, [1, 0.85, 0.6])
    tube([(1.43, -0.42, -0.05), (1.2, -0.8, 0.35)], SKIN_TAN, 0.2, [1, 0.9])
    hp = Vector((1.1, -0.9, 0.45))
    sph(hp, 0.22, SKIN_TAN, scale=(0.9, 0.6, 1.0))
    sph(hp + Vector((-0.24, -0.02, 0.24)), 0.085, SKIN_TAN, scale=(1, 1, 2.6), rot=(0, D(-48), 0))   # thumb out
    sph(hp + Vector((0.26, -0.02, -0.2)), 0.075, SKIN_TAN, scale=(1, 1, 2.6), rot=(0, D(-48), 0))   # pinky out
    for k in range(3):
        sph(hp + Vector((0.06 * k - 0.02, -0.14, 0.02 - 0.07 * k)), 0.07, SKIN_TAN)


# ---------------------------------------------------------------- scene setup

def setup_world():
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = -0.75
    try:
        scene.view_settings.look = 'Medium High Contrast'
    except Exception:
        pass
    ee = scene.eevee
    ee.taa_render_samples = 64
    for attr, val in (('use_raytracing', True), ('use_shadows', True), ('fast_gi_method', 'GLOBAL_ILLUMINATION')):
        if hasattr(ee, attr):
            try:
                setattr(ee, attr, val)
            except Exception:
                pass
    w = bpy.data.worlds.new('w')
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.09, 0.08, 0.1, 1)
    bg.inputs['Strength'].default_value = 1.0


def add_light(name, loc, energy, color, size, target):
    L = bpy.data.lights.new(name, 'AREA')
    L.energy, L.color, L.size = energy, color, size
    o = bpy.data.objects.new(name, L)
    scene.collection.objects.link(o)
    o.location = loc
    c = o.constraints.new('TRACK_TO')
    c.target = target
    return o


setup_world()
target = bpy.data.objects.new('target', None)
scene.collection.objects.link(target)
target.location = (0, 0, 1.2)
add_light('key', (-3.5, -5, 5.5), 1600, (1, 0.94, 0.86), 4, target)
add_light('fill', (4.5, -4.5, 1.5), 650, (0.82, 0.9, 1), 5, target)
add_light('rimL', (-3.5, 3.5, 3), 1400, (1, 0.85, 0.7), 3, target)
add_light('rimR', (3.5, 3.5, 3), 1400, (0.8, 0.9, 1), 3, target)
add_light('top', (0, 1, 7), 500, (1, 1, 1), 4, target)

cam_data = bpy.data.cameras.new('cam')
cam_data.lens = 50
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
ct = cam.constraints.new('TRACK_TO')
ct.target = target

cols = {}
for cid, (fn, dist, tz, tx) in CHARS.items():
    if ONLY and cid not in ONLY:
        continue
    col = bpy.data.collections.new(cid)
    scene.collection.children.link(col)
    layer = bpy.context.view_layer.layer_collection.children[cid]
    bpy.context.view_layer.active_layer_collection = layer
    fn()
    piv = bpy.data.objects.new(cid + '_pivot', None)
    col.objects.link(piv)
    for o in list(col.objects):
        if o is not piv and o.parent is None:
            o.parent = piv
    piv.rotation_euler = (0, 0, D(-12))
    cols[cid] = (col, dist, tz, tx)

for cid, (col, dist, tz, tx) in cols.items():
    for other, (oc, *_rest) in cols.items():
        oc.hide_render = other != cid
    target.location = (tx, 0, tz)
    cam.location = (tx, -dist, tz + 0.35)
    scene.render.filepath = os.path.join(OUT, cid + '.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED', cid, flush=True)

print("DONE")
