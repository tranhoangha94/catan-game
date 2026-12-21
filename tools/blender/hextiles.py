# Hextide — procedural hex terrain tiles built in Blender, exported as .glb for the Three.js game.
# Run inside Blender:  exec(open(r"D:/GameProjects/Catan/tools/blender/hextiles.py").read()); build_all(); export_all()
# Units: 1 = hex radius (centre-to-corner spacing in the game). Corners point along ±Y (Blender) = ±Z (three.js).
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise

TOP = 0.26          # top surface height (game expects tokens/pieces to sit here)
R_SLAB = 0.95
R_TOP = 0.925
OUT = r"D:/GameProjects/Catan/public/models"
TYPES = ['wood', 'brick', 'wool', 'grain', 'ore', 'desert']

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def mix(a, b, t):
    t = max(0.0, min(1.0, t)); return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))

def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)

def hexd(x, y):
    """1.0 on the edge of a unit pointy-top hex (corners on ±Y)."""
    s = math.sqrt(3) / 2
    return max(abs(x), abs(x * .5 + y * s), abs(-x * .5 + y * s)) / s

# ---------------------------------------------------------------- materials
def material(name, hexcol=None, rough=.85, metal=0.0, vcol=False, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    if hexcol: b.inputs['Base Color'].default_value = (*lin(hexcol), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if vcol:
        a = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit), 1)
        b.inputs['Emission Strength'].default_value = 1.0
    return m

def mats():
    return dict(
        ground=material('ground_vc', rough=.95, vcol=True), props=material('props_vc', rough=.8, vcol=True),
        metal=material('ore_gold', '#e6b84a', rough=.3, metal=.8), water=material('pond', '#4aa9c9', rough=.08),
        glow=material('window_glow', '#ffcf7a', rough=.5, emit='#ffb54a'),
    )

# ---------------------------------------------------------------- mesh accumulator (one mesh, per-face colours)
class Acc:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new('Col')
    def paint(self, faces, rgb, jitter=0.0, rnd=None):
        for f in faces:
            c = rgb
            if jitter and rnd: k = 1 + (rnd.random() - .5) * jitter; c = tuple(min(1, x * k) for x in rgb)
            for l in f.loops: l[self.col] = (*c, 1)
    def _faces(self, verts):
        fs = set()
        for v in verts: fs.update(v.link_faces)
        return list(fs)
    def cone(self, rgb, loc, r1, r2, h, seg=7, rot=0.0, jit=0.0, rnd=None, tilt=(0, 0)):
        m = Matrix.Translation(Vector(loc) + Vector((0, 0, h / 2))) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y')
        r = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h, matrix=m)
        if jit and rnd:
            for v in r['verts']:
                if v.co.z < loc[2] + h * .98: v.co.x += (rnd.random() - .5) * jit; v.co.y += (rnd.random() - .5) * jit
        self.paint(self._faces(r['verts']), rgb, .12 if rnd else 0, rnd); return r['verts']
    def ico(self, rgb, loc, r, sub=1, scale=(1, 1, 1), rot=0.0, jit=0.0, rnd=None):
        m = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Diagonal((*scale, 1))
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r, matrix=m)
        if jit and rnd:
            for v in res['verts']: v.co += Vector(((rnd.random() - .5) * jit, (rnd.random() - .5) * jit, (rnd.random() - .5) * jit))
        self.paint(self._faces(res['verts']), rgb, .15 if rnd else 0, rnd); return res['verts']
    def box(self, rgb, loc, size, rot=0.0, rx=0.0, ry=0.0):
        m = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((*size, 1))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)
        self.paint(self._faces(res['verts']), rgb); return res['verts']
    def to_object(self, name, mat, parent, smooth_shade=False):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update(); self.bm.to_mesh(me); self.bm.free()
        for p in me.polygons: p.use_smooth = smooth_shade
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me); parent.users_collection[0].objects.link(ob); ob.parent = parent
        return ob

# ---------------------------------------------------------------- terrain surface
def hex_disc(bm, r, cuts):
    res = bmesh.ops.create_circle(bm, cap_ends=True, cap_tris=True, segments=6, radius=r)
    # rotate so a corner points to +Y
    v0 = res['verts'][0].co; a = math.atan2(v0.y, v0.x)
    bmesh.ops.rotate(bm, verts=bm.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2 - a, 3, 'Z'))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])

HEIGHT = {}
def height_fn(kind, seed):
    off = Vector((seed * 3.17, seed * 1.91, 0))
    def n(x, y, f): return noise.noise(Vector((x * f, y * f, 0)) + off)
    def base(x, y):
        r = math.hypot(x, y); e = smooth(1.0, .78, hexd(x, y) / R_TOP); c = smooth(.30, .46, r)
        return r, e, c
    if kind == 'wood':
        def h(x, y): r, e, c = base(x, y); return (.03 * n(x, y, 3) + .02) * e * c
    elif kind == 'brick':
        def h(x, y):
            r, e, c = base(x, y)
            hills = max(0, n(x, y, 2.0) + .35) ** 1.4 * .32 + .015 * n(x, y, 8)
            return hills * e * c
    elif kind == 'wool':
        def h(x, y): r, e, c = base(x, y); return (.035 * (n(x, y, 2.6) + .5) + .008 * n(x, y, 9)) * e * c
    elif kind == 'grain':
        def h(x, y): r, e, c = base(x, y); return (.012 * (n(x, y, 2) + .5)) * e * c
    elif kind == 'ore':
        rnd = random.Random(seed)
        peaks = []
        for i in range(3):
            a = rnd.random() * 6.28 if i == 0 else peaks[0][3] + (2.1 if i == 1 else -2.1) + (rnd.random() - .5) * .6
            d = .55 + rnd.random() * .1
            peaks.append((math.cos(a) * d, math.sin(a) * d, (.75 if i == 0 else .5) + rnd.random() * .15, a))
        def h(x, y):
            r, e, c = base(x, y)
            v = 0
            for px, py, ph, _ in peaks:
                d2 = (x - px) ** 2 + (y - py) ** 2
                v = max(v, ph * math.exp(-d2 / .032) * (1 + .3 * (1 - abs(n(x, y, 7)))))
            v += .05 * (1 - abs(n(x, y, 5)))            # ridged rubble
            t = math.floor(v * 14) / 14                    # rock ledges / strata
            v = t + (v - t) * .35
            return v * e * smooth(.28, .44, r)
    else:  # desert
        def h(x, y):
            r, e, c = base(x, y)
            return (.035 * (math.sin(x * 6 + 2 * n(x, y, 2)) + 1) + .02 * n(x, y, 5)) * e * c
    return h

GROUND = {
    'wood': ['#5e9c45', '#4f8f3c', '#72b154'], 'brick': ['#d4864f', '#c77845', '#e09a65'], 'wool': ['#8ec153', '#7db246', '#9fd063'],
    'grain': ['#dcb045', '#c99a35', '#e6c25c'], 'ore': ['#a39c92', '#958e84', '#b5aea3'], 'desert': ['#e6cb8c', '#d9b979', '#efd9a2'],
}
SIDE = {'wood': '#6a5034', 'brick': '#7a4325', 'wool': '#5c6e32', 'grain': '#7a5d28', 'ore': '#625c55', 'desert': '#9a8050'}

def ground_color(kind, x, y, z, rnd, seed):
    pal = [lin(c) for c in GROUND[kind]]
    t = noise.noise(Vector((x * 3.3 + seed, y * 3.3, 0))) * .5 + .5
    c = mix(pal[1], pal[2], t)
    if kind == 'grain':  # patchwork fields
        cell = (math.floor(x * 2.3 + .5 * math.floor(y * 2.3)) + math.floor(y * 2.3) * 3) % 3
        c = [lin('#e3bb52'), lin('#c9a23a'), lin('#a9b14a')][int(cell)]
    if kind == 'ore':
        band = math.floor(z * 14) % 3                               # stratified rock bands
        c = mix(c, [lin('#857e75'), lin('#aaa398'), lin('#9a9388')][band], .5)
        c = mix(c, lin('#b3aa8c'), smooth(.05, .0, z) * .45)        # dusty scrub at the base
        c = mix(c, lin('#eef0f2'), smooth(.66, .74, z))            # only the tallest tip
    if kind == 'brick': c = mix(mix(c, lin('#a85a33'), smooth(.02, .0, z) * .5), lin('#e8a370'), smooth(.08, .2, z) * .7)
    if kind == 'wool': c = mix(c, lin('#a8d46c'), smooth(.03, .06, z) * .5)
    if math.hypot(x, y) < .42 and kind not in ('grain',): c = mix(c, pal[0], .35)
    k = 1 + (rnd.random() - .5) * .07
    return tuple(min(1, v * k) for v in c)

# ---------------------------------------------------------------- props
def scatter(rnd, n, rmin, rmax, mind, taken=()):
    pts = []
    for _ in range(900):
        if len(pts) >= n: break
        a = rnd.random() * math.tau; d = math.sqrt(rnd.random() * (rmax ** 2 - rmin ** 2) + rmin ** 2)
        p = (math.cos(a) * d, math.sin(a) * d)
        if hexd(*p) > .8: continue
        if all(math.hypot(p[0] - q[0], p[1] - q[1]) > mind for q in list(pts) + list(taken)): pts.append(p)
    return pts

def C(h): return lin(h)

def pine(A, rnd, x, y, z, s):
    A.cone(C('#5b3a1f'), (x, y, z), .028 * s, .02 * s, .1 * s, 6)
    g = C(rnd.choice(['#2f7d3a', '#3a8d40', '#48a04a']))
    for i, (rr, hh, zz) in enumerate([(.17, .22, .07), (.13, .19, .17), (.085, .16, .27)]):
        A.cone(tuple(v * (1 + i * .12) for v in g), (x, y, z + zz * s), rr * s, 0.0, hh * s, 8, rot=rnd.random() * 6, jit=.02 * s, rnd=rnd)

def broadleaf(A, rnd, x, y, z, s):
    A.cone(C('#5b3a1f'), (x, y, z), .03 * s, .022 * s, .14 * s, 6)
    g = C(rnd.choice(['#6aa83f', '#7bb848', '#8cc552']))
    A.ico(g, Vector((x, y, z + .2 * s)), .12 * s, 1, rnd=rnd, jit=.03 * s)
    A.ico(tuple(v * 1.1 for v in g), Vector((x + .05 * s, y - .03 * s, z + .26 * s)), .08 * s, 1, rnd=rnd, jit=.02 * s)

def rock(A, rnd, x, y, z, s, col='#7a7f8a'):
    A.ico(C(col), Vector((x, y, z + .01)), .045 * s, 1, scale=(1, .85, .7), rot=rnd.random() * 6, jit=.03 * s, rnd=rnd)

def hut(A, rnd, x, y, z, rot, wall='#c9a77a', roof='#8a3f28'):
    A.box(C(wall), Vector((x, y, z + .06)), (.16, .13, .12), rot)
    m = Matrix.Translation((x, y, z + .12)) @ Matrix.Rotation(rot, 4, 'Z')
    r = bmesh.ops.create_cone(A.bm, cap_ends=True, segments=4, radius1=.13, radius2=0, depth=.1, matrix=m @ Matrix.Translation((0, 0, .05)) @ Matrix.Rotation(math.pi / 4, 4, 'Z') @ Matrix.Diagonal((1.05, .85, 1, 1)))
    A.paint(A._faces(r['verts']), C(roof))
    d = Vector((math.cos(rot), math.sin(rot), 0))
    A.box(C('#3b2616'), Vector((x, y, z + .04)) + Matrix.Rotation(rot, 3, 'Z') @ Vector((0, -.066, 0)), (.035, .005, .07), rot)

def build_tile(kind, seed=1, at=(0, 0)):
    rnd = random.Random(seed * 101 + TYPES.index(kind))
    M = mats()
    root = bpy.data.objects.new('tile_' + kind, None)
    col = bpy.data.collections.get('tile_' + kind) or bpy.data.collections.new('tile_' + kind)
    if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
    col.objects.link(root); root.location = (*at, 0)

    # slab
    S = Acc()
    res = bmesh.ops.create_cone(S.bm, cap_ends=True, segments=6, radius1=R_SLAB, radius2=R_SLAB, depth=TOP - .02, matrix=Matrix.Translation((0, 0, (TOP - .02) / 2)))
    v0 = res['verts'][0].co; a = math.atan2(v0.y, v0.x)
    bmesh.ops.rotate(S.bm, verts=S.bm.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2 - a, 3, 'Z'))
    bmesh.ops.bevel(S.bm, geom=[e for e in S.bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4], offset=.035, segments=2, affect='EDGES', profile=.5)
    S.paint(S.bm.faces[:], C(SIDE[kind]))
    S.to_object(kind + '_slab', M['ground'], root, smooth_shade=False)

    # terrain surface
    h = height_fn(kind, seed)
    T = Acc()
    hex_disc(T.bm, R_TOP, 26 if kind == 'ore' else 18)
    for v in T.bm.verts: v.co.z = TOP + h(v.co.x, v.co.y)
    for f in T.bm.faces:
        c = f.calc_center_median()
        T.paint([f], ground_color(kind, c.x, c.y, c.z - TOP, rnd, seed))
    T.to_object(kind + '_ground', M['ground'], root)

    gz = lambda x, y: TOP + h(x, y)
    P = Acc(); G = Acc(); W = Acc()   # props, gold/metal, water
    if kind == 'wood':
        hutp = scatter(rnd, 1, .5, .62, .1)
        hut(P, rnd, *hutp[0], gz(*hutp[0]), rnd.random() * 6, '#9b7b52', '#5d3b22')
        lx, ly = scatter(rnd, 1, .45, .6, .25, hutp)[0]
        for i in range(3):
            P.cone(C('#7a5230'), (lx, ly + (i - 1) * .035, gz(lx, ly) + .02 + (i % 2) * .03), .017, .017, .16, 8, tilt=(0, math.pi / 2))
        trees = scatter(rnd, 26, .4, .9, .12, hutp + [(lx, ly)])
        for (x, y) in trees:
            s = .75 + rnd.random() * .5
            (pine if rnd.random() < .75 else broadleaf)(P, rnd, x, y, gz(x, y), s)
        for (x, y) in scatter(rnd, 4, .35, .85, .1, trees): P.cone(C('#8a6a45'), (x, y, gz(x, y)), .03, .03, .035, 8)
        for (x, y) in scatter(rnd, 10, .3, .9, .06, trees): P.cone(C('#d84b3a' if rnd.random() < .5 else '#f1e2c6'), (x, y, gz(x, y)), .018, 0, .02, 6)
    elif kind == 'brick':
        kx, ky = scatter(rnd, 1, .5, .6, .1)[0]; z = gz(kx, ky)
        P.cone(C('#9c4a2a'), (kx, ky, z), .12, .1, .1, 12)
        P.ico(C('#8c3f22'), Vector((kx, ky, z + .1)), .1, 2, scale=(1, 1, .8))
        P.cone(C('#5e2c18'), (kx + .05, ky, z + .12), .025, .025, .14, 8)
        P.box(C('#2a160c'), Vector((kx, ky - .11, z + .04)), (.06, .02, .06))
        stacks = scatter(rnd, 3, .4, .75, .22, [(kx, ky)])
        for (x, y) in stacks:
            r = rnd.random() * 6; z = gz(x, y)
            for l in range(3):
                for c in range(3 - l):
                    off = Matrix.Rotation(r, 3, 'Z') @ Vector(((c - (2 - l) / 2) * .075, 0, 0))
                    for row in (-1, 1):
                        o2 = off + Matrix.Rotation(r, 3, 'Z') @ Vector((0, row * .022, 0))
                        P.box(C(rnd.choice(['#a33f20', '#b54a28', '#8f361b'])), Vector((x, y, z + .02 + l * .038)) + o2, (.07, .04, .034), r)
        px, py = scatter(rnd, 1, .38, .7, .2, stacks + [(kx, ky)])[0]
        P.cone(C('#6e2f15'), (px, py, gz(px, py) - .01), .14, .12, .02, 14)
        P.cone(C('#8a5a3a'), (px + .1, py + .1, gz(px, py)), .008, .008, .12, 5, tilt=(.5, .3))   # shovel handle
        for (x, y) in scatter(rnd, 8, .3, .9, .1, stacks): rock(P, rnd, x, y, gz(x, y), .9, '#8d5a3c')
        for (x, y) in scatter(rnd, 14, .3, .9, .07, stacks): P.cone(C('#6d8a34'), (x, y, gz(x, y)), .025, 0, .05, 5)
    elif kind == 'wool':
        px, py = scatter(rnd, 1, .5, .6, .1)[0]; z = gz(px, py)
        W.cone(C('#4aa9c9'), (px, py, z - .012), .14, .14, .02, 18)
        for i in range(10):
            a = i / 10 * math.tau; rock(P, rnd, px + math.cos(a) * .15, py + math.sin(a) * .13, z - .01, .45, '#9a9a8a')
        sheep = scatter(rnd, 6, .38, .8, .15, [(px, py)])
        for (x, y) in sheep:
            r = rnd.random() * 6; z = gz(x, y); fw = Matrix.Rotation(r, 3, 'Z')
            P.ico(C('#f7f5ec'), Vector((x, y, z + .085)), .075, 2, scale=(1.3, .95, .85), rot=r, jit=.018, rnd=rnd)
            P.ico(C('#2b2723'), Vector((x, y, z + .1)) + fw @ Vector((.1, 0, 0)), .035, 1, scale=(1.3, .9, 1), rot=r)
            for lx, ly in ((.05, .03), (.05, -.03), (-.05, .03), (-.05, -.03)):
                P.cone(C('#2b2723'), Vector((x, y, z)) + fw @ Vector((lx, ly, 0)), .01, .01, .05, 5)
        a0 = rnd.random() * 6
        for i in range(9):
            a = a0 + i * .2; r = .8
            P.box(C('#8a5b33'), Vector((math.cos(a) * r, math.sin(a) * r, gz(math.cos(a) * r, math.sin(a) * r) + .05)), (.02, .02, .1))
            if i < 8:
                a2 = a + .1
                for hh in (.04, .08): P.box(C('#9a6a3e'), Vector((math.cos(a2) * r, math.sin(a2) * r, gz(math.cos(a2) * r, math.sin(a2) * r) + hh)), (.012, .162, .013), a2)
        for (x, y) in scatter(rnd, 30, .3, .9, .05, sheep + [(px, py)]): P.cone(C('#5f9a38'), (x, y, gz(x, y)), .022, 0, .06, 4, rot=rnd.random() * 6)
        for (x, y) in scatter(rnd, 18, .3, .9, .04, sheep + [(px, py)]): P.ico(C(rnd.choice(['#ffd84a', '#ffffff', '#f08ab0', '#b08cff'])), Vector((x, y, gz(x, y) + .02)), .014, 1)
    elif kind == 'grain':
        mx, my = scatter(rnd, 1, .5, .58, .1)[0]; z = gz(mx, my)
        P.cone(C('#efe6d6'), (mx, my, z), .085, .065, .36, 12)
        P.cone(C('#a94a32'), (mx, my, z + .36), .085, 0, .13, 12)
        P.box(C('#4a2f18'), Vector((mx, my, z + .05)) + Vector((0, -.075, 0)), (.04, .01, .08))
        P.box(C('#ffcf7a'), Vector((mx, my, z + .22)) + Vector((0, -.07, 0)), (.025, .01, .03))
        stacks = []
        for (x, y) in scatter(rnd, 3, .4, .8, .2, [(mx, my)]):
            z = gz(x, y); P.cone(C('#e2b951'), (x, y, z), .065, .06, .07, 12); P.ico(C('#e8c060'), Vector((x, y, z + .07)), .062, 2, scale=(1, 1, .7)); stacks.append((x, y))
        for gy in [i * .07 - .84 for i in range(25)]:
            for gx in [i * .06 - .84 for i in range(29)]:
                x = gx + (rnd.random() - .5) * .02; y = gy + (rnd.random() - .5) * .02
                if math.hypot(x, y) < .42 or hexd(x, y) > .82: continue
                if math.hypot(x - mx, y - my) < .16 or any(math.hypot(x - a, y - b) < .1 for a, b in stacks): continue
                hh = .09 + rnd.random() * .05
                P.cone(C(rnd.choice(['#f0cc62', '#e8bf4f', '#d9ab3c'])), (x, y, gz(x, y)), .018, .006, hh, 4, rot=rnd.random() * 6)
        # windmill sails are a separate object so the game can spin them
        B = Acc()
        hub = Vector((mx, my - .095, gz(mx, my) + .3))
        for i in range(4):
            a = i * math.pi / 2
            arm = Matrix.Translation(hub) @ Matrix.Rotation(a, 4, 'Y')
            r = bmesh.ops.create_cube(B.bm, size=1, matrix=arm @ Matrix.Translation((0, 0, .14)) @ Matrix.Diagonal((.018, .012, .28, 1)))
            B.paint(B._faces(r['verts']), C('#6e4a2a'))
            r = bmesh.ops.create_cube(B.bm, size=1, matrix=arm @ Matrix.Translation((.04, 0, .17)) @ Matrix.Diagonal((.06, .004, .2, 1)))
            B.paint(B._faces(r['verts']), C('#f4ecd8'))
        ob = B.to_object('grain_sails', M['props'], root)
        # put the origin on the hub so it can rotate in place
        me = ob.data; me.transform(Matrix.Translation(-hub)); ob.location = hub
    elif kind == 'ore':
        cands = scatter(rnd, 40, .45, .62, .02)
        mx, my = min(cands, key=lambda p: h(*p))
        # mine entrance on the lowest nearby slope
        z = gz(mx, my); r = math.atan2(-my, -mx) + math.pi / 2
        fw = Matrix.Rotation(r, 3, 'Z')
        P.box(C('#1a1512'), Vector((mx, my, z + .05)), (.1, .04, .1), r)
        for sx in (-1, 1): P.box(C('#6e4a2a'), Vector((mx, my, z + .055)) + fw @ Vector((sx * .06, -.025, 0)), (.02, .02, .12), r)
        P.box(C('#6e4a2a'), Vector((mx, my, z + .12)) + fw @ Vector((0, -.025, 0)), (.15, .025, .02), r)
        for i in range(4): P.box(C('#7a7f8a'), Vector((mx, my, z + .004)) + fw @ Vector((0, -.06 - i * .045, 0)), (.08, .012, .006), r)
        cx, cy = (Vector((mx, my, 0)) + fw @ Vector((.08, -.15, 0)))[:2]
        P.box(C('#5a4a3a'), Vector((cx, cy, gz(cx, cy) + .04)), (.08, .06, .05), r)
        for gx, gy in ((-.02, .0), (.02, .01), (0, -.015)): G.ico(C('#e6b84a'), Vector((cx + gx, cy + gy, gz(cx, cy) + .075)), .018, 0)
        for (x, y) in [q for q in scatter(rnd, 14, .3, .92, .08, [(mx, my)]) if h(*q) < .25]: rock(P, rnd, x, y, gz(x, y), .7 + rnd.random() * .6, rnd.choice(['#6b707c', '#80858f']))
        for (x, y) in scatter(rnd, 7, .3, .9, .09, [(mx, my)]):
            if h(x, y) < .2: G.cone(C('#9fd7ff'), (x, y, gz(x, y)), .02, 0, .07, 5, tilt=(rnd.random() * .5, rnd.random() * .5))
        for (x, y) in scatter(rnd, 10, .32, .88, .1, [(mx, my)]):
            if h(x, y) > .06:
                s2 = .6 + rnd.random() * .7
                P.cone(C(rnd.choice(['#7a746c', '#8d877f', '#6a645d'])), (x, y, gz(x, y) - .02), .06 * s2, .0, .2 * s2, 5, rot=rnd.random() * 6, jit=.03 * s2, rnd=rnd)
        for (x, y) in scatter(rnd, 9, .3, .9, .08, [(mx, my)]):
            if h(x, y) < .08: rock(P, rnd, x, y, gz(x, y), 1.1 + rnd.random() * .6, rnd.choice(['#8d877f', '#a19a90']))
        for (x, y) in scatter(rnd, 6, .3, .9, .08, [(mx, my)]):
            if h(x, y) < .05: P.ico(C('#7d7a45'), Vector((x, y, gz(x, y) + .015)), .025, 1, jit=.015, rnd=rnd)
    elif kind == 'desert':
        cacti = scatter(rnd, 5, .4, .85, .18)
        for (x, y) in cacti:
            s = .8 + rnd.random() * .5; z = gz(x, y); g = C('#4c8a3c')
            P.cone(g, (x, y, z), .03 * s, .028 * s, .22 * s, 10); P.ico(g, Vector((x, y, z + .22 * s)), .028 * s, 1)
            for side in (-1, 1):
                if rnd.random() < .8:
                    hh = (.07 + rnd.random() * .05) * s
                    P.cone(g, (x + side * .03 * s, y, z + hh), .016 * s, .016 * s, .04 * s, 8, tilt=(0, side * math.pi / 2))
                    P.cone(g, (x + side * .05 * s, y, z + hh), .016 * s, .016 * s, .08 * s, 8)
                    P.ico(g, Vector((x + side * .05 * s, y, z + hh + .08 * s)), .016 * s, 1)
        rx, ry = scatter(rnd, 1, .5, .62, .25, cacti)[0]; z = gz(rx, ry)
        for i, (ox, oy, hh) in enumerate(((0, 0, .2), (.09, .03, .12), (-.02, .09, .07))):
            P.cone(C('#d9c3a0'), (rx + ox, ry + oy, z), .03, .028, hh, 10)
            P.box(C('#cdb38c'), Vector((rx + ox, ry + oy, z + hh + .01)), (.075, .075, .02))
        P.box(C('#cdb38c'), Vector((rx + .05, ry - .05, z + .015)), (.09, .03, .03), .7)
        for (x, y) in scatter(rnd, 10, .3, .9, .08, cacti): rock(P, rnd, x, y, gz(x, y), .8, rnd.choice(['#b38a5a', '#a07a50']))
        for (x, y) in scatter(rnd, 8, .3, .9, .08, cacti): P.ico(C('#8a7a3a'), Vector((x, y, gz(x, y) + .02)), .03, 1, jit=.02, rnd=rnd)
        bx, by = scatter(rnd, 1, .4, .8, .2, cacti + [(rx, ry)])[0]
        for i in range(4): P.cone(C('#f3eedf'), (bx + i * .02, by, gz(bx, by) + .005), .006, .004, .06, 5, tilt=(0, math.pi / 2 + .3 * (i - 1.5)))
    for acc, nm, mt in ((P, '_props', M['props']), (G, '_metal', M['metal']), (W, '_water', M['water'])):
        if len(acc.bm.verts): acc.to_object(kind + nm, mt, root)
        else: acc.bm.free()
    return root

def build_all():
    for o in list(bpy.data.objects):
        if o.name.startswith(tuple('tile_' + t for t in TYPES)) or any(o.name.startswith(t + '_') for t in TYPES): bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0: bpy.data.meshes.remove(m)
    roots = []
    for i, t in enumerate(TYPES):
        roots.append(build_tile(t, seed=7, at=((i % 3) * 2.2 - 2.2, -(i // 3) * 2.2 + 1.1)))
    return roots

def export_all(outdir=OUT):
    import os
    os.makedirs(outdir, exist_ok=True)
    report = []
    for t in TYPES:
        root = bpy.data.objects['tile_' + t]
        old = root.location.copy(); root.location = (0, 0, 0)
        bpy.ops.object.select_all(action='DESELECT')
        for o in [root] + list(root.children_recursive): o.select_set(True)
        bpy.context.view_layer.objects.active = root
        bpy.context.view_layer.update()
        path = os.path.join(outdir, f'tile_{t}.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
        root.location = old
        tris = sum(sum(len(p.vertices) - 2 for p in c.data.polygons) for c in root.children_recursive if c.type == 'MESH')
        report.append((t, tris, os.path.getsize(path)))
    return report
