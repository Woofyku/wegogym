"""Les badges d'un muscle et d'un palier : un culturiste à tête de cheval sort d'un disque de fonte posé sur une barre.
Sa pose montre le muscle noté, seul à briller dans le métal du palier ; le reste du corps est sombre.
Trois divisions, III, II puis I : chacune garde ce que la précédente avait et ajoute quelque chose, et la corne pousse à chaque marche.

  badge.py <dossier> <muscle> <palier 0-5> model               -> <muscle>-<palier>.json et .bin : la géométrie que l'appli fait tourner
  badge.py <dossier> <muscle> <palier 0-5> image <côté> <éch.>  -> <muscle>-<marche>.png : l'image fixe, même cadrage (cycles)
  badge.py <dossier> <muscle> <palier 0-5> look <côté> <éch.> <marche> <angles…>  -> essai

Lancé par scripts/build-badges.mjs. Repère de Blender : x à droite, y vers le fond, z en haut ; le badge tourne autour de z.
"""
import bpy, json, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT, MUSCLE, TIER, MODE = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
ARGS = sys.argv[5:]
NAME = f'{MUSCLE}-{TIER}'
STEPS = [15] if TIER == 5 else [TIER * 3 + k for k in range(3)]
EYE = 10.5  # distance de l'œil à l'axe
SPAN = 2.4  # demi-côté du cube qui contient tout badge (positions sur 16 bits)
random.seed(4)
TAU = 2 * math.pi


# ---------------------------------------------------------------- matières
def srgb(h):
    c = [int(h[k:k + 2], 16) / 255 for k in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


MATERIALS = {}


def material(name, color, metal=1.0, rough=.3, coat=0.0, irid=0, glow=0.0, bump=0.0, scale=30, bevel=.01):
    """`bump` et `bevel` n'existent que sur les images fixes."""
    MATERIALS[name] = dict(color=color, metal=metal, rough=rough, coat=coat, irid=irid, glow=glow)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    i = b.inputs
    rgb = (*srgb(color), 1)
    i['Base Color'].default_value = rgb
    i['Metallic'].default_value = metal
    i['Roughness'].default_value = rough
    if coat:
        i['Coat Weight'].default_value = coat
        i['Coat Roughness'].default_value = .06
    if irid:
        i['Thin Film Thickness'].default_value = irid
    if glow:
        i['Emission Color'].default_value = rgb
        i['Emission Strength'].default_value = glow
    n = nt.nodes.new('ShaderNodeBevel')
    n.samples = 4
    n.inputs['Radius'].default_value = bevel
    normal = n.outputs[0]
    if bump:
        t = nt.nodes.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = 6
        p = nt.nodes.new('ShaderNodeBump')
        p.inputs['Strength'].default_value = bump
        p.inputs['Distance'].default_value = .05
        nt.links.new(t.outputs[0], p.inputs['Height'])
        nt.links.new(normal, p.inputs['Normal'])
        normal = p.outputs[0]
        r = nt.nodes.new('ShaderNodeMapRange')
        r.inputs['To Min'].default_value = max(.05, rough - .12)
        r.inputs['To Max'].default_value = min(1, rough + .18)
        nt.links.new(t.outputs[0], r.inputs['Value'])
        nt.links.new(r.outputs[0], i['Roughness'])
    nt.links.new(normal, i['Normal'])
    return name


# ---------------------------------------------------------------- pièces
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
PARTS = []
# les pièces identiques d'un palier à l'autre : rangées une seule fois dans le fichier de l'appli
SHARED = {'plate', 'ring', 'knurl', 'bar', 'saddle', 'words', 'head', 'mane', 'body', 'muscle', 'grip', 'held', 'caps', 'console', *(f'{n}{k}' for n in ('weight', 'clip', 'numeral') for k in range(3))}


def add(name, verts, faces, mat, on=None, smooth=None, orbit=False, matrix=None):
    """`on` : les marches qui portent la pièce (toutes par défaut) ; `smooth` : angle sous lequel une arête est arrondie ; `matrix` : une pièce posée sur la tête."""
    if matrix is not None:
        verts = [matrix @ Vector(v) for v in verts]
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    me.materials.append(bpy.data.materials[mat])
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return keep(o, mat, on, smooth, orbit)


def keep(o, mat, on=None, smooth=None, orbit=False):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    if o.type == 'MESH' and not o.modifiers:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    PARTS.append(dict(o=o, name=o.name, mat=mat, on=on or STEPS, orbit=orbit, shared=o.name in SHARED))
    return o


def join(*shapes):
    verts, faces = [], []
    for v, f in shapes:
        n = len(verts)
        verts += [tuple(x) for x in v]
        faces += [tuple(i + n for i in q) for q in f]
    return verts, faces


def moved(shape, matrix):
    return [matrix @ Vector(v) for v in shape[0]], shape[1]


def lathe(profile, seg=72, closed=True):
    """Profil (rayon, y) tourné autour de l'axe du disque."""
    n = len(profile)
    v = [(r * math.cos(TAU * s / seg), y, r * math.sin(TAU * s / seg)) for s in range(seg) for r, y in profile]
    f = [(s * n + k, (s + 1) % seg * n + k, (s + 1) % seg * n + (k + 1) % n, s * n + (k + 1) % n) for s in range(seg) for k in range(n if closed else n - 1)]
    return v, f


def box(sx, sy, sz):
    v = [(x * sx / 2, y * sy / 2, z * sz / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    return v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def blade(length, w, th, belly=.42):
    """Lame à facettes, de l'origine vers +z."""
    v = [(0, 0, 0), (-w, 0, length * belly), (0, 0, length), (w, 0, length * belly), (0, -th, length * belly * .95), (0, th, length * belly * .95)]
    return v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]


def crystal(length, r, sides=6):
    """Prisme taillé en pointe, de l'origine vers +z."""
    v = [(0, 0, 0)] + [(r * k * math.cos(TAU * i / sides), r * k * math.sin(TAU * i / sides), length * z) for z, k in ((.0, .72), (.62, 1)) for i in range(sides)] + [(0, 0, length)]
    f = []
    for i in range(sides):
        j = (i + 1) % sides
        f += [(0, 1 + j, 1 + i), (1 + i, 1 + j, 1 + sides + j, 1 + sides + i), (1 + sides + i, 1 + sides + j, 1 + 2 * sides)]
    return v, f


def gem(r):
    """Brillant : table, couronne, culasse."""
    v = [(r * .55 * math.cos(TAU * i / 8), r * .55 * math.sin(TAU * i / 8), r * .45) for i in range(8)]
    v += [(r * math.cos(TAU * (i + .5) / 8), r * math.sin(TAU * (i + .5) / 8), r * .12) for i in range(8)] + [(0, 0, -r)]
    f = [tuple(range(8))]
    for i in range(8):
        j = (i + 1) % 8
        f += [(i, 8 + i, j), (j, 8 + i, 8 + j), (8 + i, 16, 8 + j)]
    return v, f


def star(r, th, points=5):
    v = [(math.sin(TAU * i / (2 * points)) * (r if i % 2 == 0 else r * .46), 0, math.cos(TAU * i / (2 * points)) * (r if i % 2 == 0 else r * .46)) for i in range(2 * points)] + [(0, -th, 0), (0, th, 0)]
    n = 2 * points
    return v, [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)]


def tube(path, r, sides=8, loop=False, flat=1.0):
    """Tube le long d'un chemin de points ; `flat` écrase la section."""
    n = len(path)
    p = [Vector(q) for q in path]
    v, f = [], []
    up = None
    for i in range(n):
        d = (p[(i + 1) % n] - p[i - 1]) if loop else (p[min(n - 1, i + 1)] - p[max(0, i - 1)])
        d.normalize()
        if up is None:
            up = d.orthogonal().normalized()
        up = (up - d * up.dot(d)).normalized()
        side = d.cross(up)
        k = r[i] if isinstance(r, list) else r
        v += [p[i] + up * math.cos(TAU * s / sides) * k * flat + side * math.sin(TAU * s / sides) * k for s in range(sides)]
    for i in range(n if loop else n - 1):
        f += [(i * sides + s, i * sides + (s + 1) % sides, (i + 1) % n * sides + (s + 1) % sides, (i + 1) % n * sides + s) for s in range(sides)]
    if not loop:
        f += [tuple(range(sides)), tuple(range((n - 1) * sides, n * sides))]
    return v, f


T, R = Matrix.Translation, Matrix.Rotation


def ray(a, r=0.0, y=0.0, back=0.0):
    """Repère posé sur le disque à l'angle `a` (0 à droite, sens inverse des aiguilles), +z vers l'extérieur, penché de `back` vers le fond."""
    return T((r * math.cos(a), y, r * math.sin(a))) @ R(math.pi / 2 - a, 4, 'Y') @ R(-back, 4, 'X')


# ---------------------------------------------------------------- lettres et chiffres du dos
STROKES = {
    'W': [[(-.5, .5), (-.25, -.5), (0, .2), (.25, -.5), (.5, .5)]],
    'E': [[(.35, .5), (-.35, .5), (-.35, -.5), (.35, -.5)], [(-.35, 0), (.22, 0)]],
    'G': [[(.38, .3), (.2, .5), (-.2, .5), (-.4, .28), (-.4, -.28), (-.2, -.5), (.2, -.5), (.4, -.28), (.4, 0), (.08, 0)]],
    'O': [[(-.2, .5), (.2, .5), (.4, .28), (.4, -.28), (.2, -.5), (-.2, -.5), (-.4, -.28), (-.4, .28), (-.2, .5)]],
    'Y': [[(-.4, .5), (0, .02), (.4, .5)], [(0, .02), (0, -.5)]],
    'M': [[(-.42, -.5), (-.42, .5), (0, -.12), (.42, .5), (.42, -.5)]],
    'I': [[(0, .5), (0, -.5)], [(-.2, .5), (.2, .5)], [(-.2, -.5), (.2, -.5)]],
}


def letter(ch, h, w, th):
    """Une lettre en relief, faite de traits d'épaisseur `w`."""
    out = []
    for line in STROKES[ch]:
        for (x0, z0), (x1, z1) in zip(line, line[1:]):
            th += .004  # jamais deux faces au même niveau
            a, b = Vector((x0 * h, 0, z0 * h)), Vector((x1 * h, 0, z1 * h))
            d = b - a
            out.append(moved(box(w, th, d.length + w * .9), T((a + b) / 2) @ R(math.atan2(d.x, d.z), 4, 'Y')))
    return join(*out)


# ---------------------------------------------------------------- le palier
C = [('B06234', '3a1c0e', .34), ('DDE2EC', '4a5168', .2), ('F0B73A', '6a3d06', .17), ('B9EFE9', '0f5560', .16), ('6DB6FF', '1239a0', .08), ('F4EEFF', '6a2be0', .14)][TIER]
metal = material('metal', C[0], 1 if TIER < 4 else .72 if TIER == 4 else .55, C[2], coat=.6 if TIER >= 4 else 0, irid=420 if TIER == 5 else 0, bump=.17 if TIER == 0 else 0, scale=9)
mane = material('mane', C[1], .75 if TIER < 5 else .45, .34 if TIER < 4 else .16, coat=.4)
iron = material('iron', '1a191b', .35, .5, bump=.25, scale=60, bevel=.02)
gold = material('gold', 'F2BE4A', 1, .16)
trim = metal if TIER < 5 else gold
bar = material('bar', 'D7DBE4', 1, .22) if TIER < 5 else gold

A, B, D = (STEPS * 3)[:3] if TIER == 5 else STEPS
second, third = [B, D], [D]  # ce que II ajoute, ce que I ajoute

# disque de fonte et son anneau, pareils devant et derrière
RIM = .16
add('plate', *lathe([(r, -.06) for r in (.001, .2, .4, .6, .8, .92)] + [(.95, -.1), (1.02, -.1), (1.02, .1), (.95, .1)] + [(r, .06) for r in (.92, .8, .6, .4, .2, .001)], closed=False), iron, smooth=35)
add('ring', *lathe([(1.0, -.12), (1.04, -RIM), (1.2, -RIM), (1.26, -.1), (1.26, .1), (1.2, RIM), (1.04, RIM), (1.0, .12)], 96), trim, smooth=35)
if TIER >= 1:  # moletage
    add('knurl', *join(*[moved(box(.045, .05, .1), ray(TAU * k / 60, 1.12, y)) for k in range(60) for y in (-RIM, RIM)]), mane)

# la barre, sous l'anneau, et ses disques
LOW = -1.32


def turned(profile, x, seg=36):
    """Pièce tournée autour de la barre : profil (rayon, décalage)."""
    n = len(profile)
    v = [(x + d, r * math.cos(TAU * s / seg), LOW + r * math.sin(TAU * s / seg)) for s in range(seg) for r, d in profile]
    f = [(s * n + k, (s + 1) % seg * n + k, (s + 1) % seg * n + k + 1, s * n + k + 1) for s in range(seg) for k in range(n - 1)]
    return v, f


def weight(x, r=.3, w=.12):
    h = w / 2
    return turned([(.04, -h + .015), (r - .08, -h + .015), (r - .06, -h), (r - .02, -h), (r, -h + .02), (r, h - .02), (r - .02, h), (r - .06, h), (r - .08, h - .015), (.04, h - .015)], x)


add('bar', *join(turned([(0, -1.24), (.04, -1.24), (.05, -1.22), (.05, 1.22), (.04, 1.24), (0, 1.24)], 0, 16), *[turned([(.05, -.03), (.095, -.03), (.095, .03), (.05, .03)], s * .64, 24) for s in (-1, 1)]), bar, smooth=35)
add('saddle', *join(moved(box(.42, .2, .13), T((0, 0, -1.27))), *[moved(box(.09, .26, .2), T((x, 0, -1.29))) for x in (-.21, .21)]), trim)
for k in range(3):  # un disque de plus par division, de chaque côté
    add(f'weight{k}', *join(*[weight(s * (.74 + k * .135)) for s in (-1, 1)]), metal if k % 2 == 0 else iron, on=STEPS[k:] if TIER < 5 else None, smooth=35)
for k, step in enumerate(STEPS):
    n = 2 if TIER == 5 else k
    add(f'clip{k}', *join(*[turned([(.05, -.03), (.085, -.03), (.085, .03), (.05, .03)], s * (.74 + n * .135 + .1), 20) for s in (-1, 1)]), bar, on=[step], smooth=35)

# le dos : WE GO GYM, une étoile par palier, et la division en gros
TURN = R(math.pi, 4, 'Z')
words = 'WE GO GYM'
relief = [moved(letter(ch, .2, .042, .05), TURN @ ray(math.pi / 2 - (i - 4) * .235, .74, -.07)) for i, ch in enumerate(words) if ch != ' ']
stars = [moved(star(.1, .05), TURN @ ray(-math.pi / 2 + (i - TIER / 2) * .27, .74, -.06) @ R(math.pi, 4, 'Y')) for i in range(TIER + 1)]
add('words', *join(*relief), trim)
add('stars', *join(*stars), trim)
if TIER < 5:
    for k, step in enumerate(STEPS):
        n = 3 - k
        add(f'numeral{k}', *join(*[moved(letter('I', .62, .13, .08), TURN @ T(((i - (n - 1) / 2) * .31, -.08, 0))) for i in range(n)]), trim, on=[step])
else:  # un fer à cheval pour la licorne
    shoe = [(.3 * math.cos(a) * (1 - .12 * max(0, -math.sin(a))), .08, .02 - .3 * math.sin(a) * 1.12) for a in [math.radians(-62 + 304 * i / 28) for i in range(29)]]
    add('shoe', *tube(shoe, .085, 8, flat=.62), trim, smooth=50)

# ---------------------------------------------------------------- le buste
# le mannequin de l'appli, dans la pose qui montre le muscle, avec la tête de cheval par-dessus
POSES = {
    #          échelle, place du sternum (la profondeur se calcule), corps tourné, coupe à la taille, tête : taille, tournée, penchée ; ce qu'il tient
    'chest': dict(k=2.2, at=(0, 0, -.12), turn=0, waist=1.02, size=.76, yaw=-38, pitch=4, hold=None),
    'back': dict(k=2.0, at=(0, 0, -.1), turn=180, waist=1.0, size=.74, yaw=-128, pitch=2, hold='rod'),
    'shoulders': dict(k=1.72, at=(0, 0, .17), turn=0, waist=1.0, size=.7, yaw=-38, pitch=4, hold='dumbbells', along=(0, 1, 0)),
    'arms': dict(k=1.82, at=(0, 0, -.12), turn=0, waist=1.02, size=.72, yaw=-38, pitch=4, hold='dumbbells'),
    'legs': dict(k=1.38, at=(0, 0, .25), turn=-12, waist=None, size=.57, yaw=-30, pitch=4, hold='bar'),
}
P = POSES[MUSCLE]
BODY = json.load(open(f'{OUT}/{MUSCLE}.json'))
BONES = np.array(BODY['points']).reshape(-1, 3)
REST = np.array(BODY['rest']).reshape(-1, 3)
FLIP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
near = lambda x, y, z: BONES[np.argmin(((REST - np.array((x, y, z))) ** 2).sum(1))]
CHEST = near(0, 1.36, .12)
NECK = near(0, 1.5, .06) * .5 + near(0, 1.52, -.08) * .5
PLACE = T(P['at']) @ R(math.radians(P['turn']), 4, 'Z') @ Matrix.Scale(P['k'], 4) @ FLIP @ T(-Vector(CHEST))
S = P['size']
HEAD = T(PLACE @ Vector(NECK)) @ R(math.radians(P['yaw']), 4, 'Z') @ R(math.radians(P['pitch']), 4, 'X') @ Matrix.Scale(S, 4) @ T((0, -.2, -.14))  # l'axe du cou sculpté (z = -.2) tombe sur le cou du corps
UP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # repère de sculpture (y en haut, z devant) -> Blender


def sculpt(name, mat, faces, on=None):
    bpy.ops.wm.obj_import(filepath=f'{OUT}/{name}.obj', up_axis='Y', forward_axis='NEGATIVE_Z')
    o = bpy.context.selected_objects[0]
    o.name = name
    o.data.materials.clear()
    o.data.materials.append(bpy.data.materials[mat])
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = faces / (len(o.data.polygons) * 2)
    d.use_symmetry = True
    d.symmetry_axis = 'X'
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='d')
    for p in o.data.polygons:
        p.use_smooth = False
    o.matrix_world = HEAD @ o.matrix_world
    bpy.ops.object.transform_apply()
    return keep(o, mat, on)


def statue():
    """Le corps coupé à la taille, devant le disque ; le muscle noté à part, dans le métal du palier."""
    import bmesh
    limb = np.array(BODY['limb'])
    tri = np.array(BODY['tri']).reshape(-1, 3)
    mid, arm = REST[tri].mean(1), limb[tri].mean(1)
    group = np.array(BODY['group'])
    want = {'chest': [1], 'back': [1, 4]}.get(MUSCLE)  # numéros des muscles dans le fichier du mouvement
    if want:
        lit = np.isin(group, want) & (mid[:, 1] < 1.45)
    elif MUSCLE == 'shoulders':
        lit = (arm > .08) & (mid[:, 1] > 1.3) & (np.abs(mid[:, 0]) > .15)
    elif MUSCLE == 'arms':
        lit = (arm > .5) & (mid[:, 1] < 1.36)
    else:
        lit = (mid[:, 1] < 1.02) & (arm < .5)
    keep_ = mid[:, 1] < 1.57
    if P['waist']:  # assis, les cuisses remontent au-dessus de la taille
        keep_ &= (mid[:, 1] > P['waist'] - .05) | (arm > .5)
    bm = bmesh.new()
    vs = [bm.verts.new(PLACE @ Vector(p)) for p in BONES.tolist()]
    tag, reach = bm.faces.layers.int.new('lit'), bm.faces.layers.int.new('arm')
    for t, k, g, a in zip(tri.tolist(), keep_, lit, arm > .5):
        if k and len(set(t)) == 3:
            try:
                f = bm.faces.new([vs[i] for i in t])
                f[tag], f[reach] = int(g), int(a)
            except ValueError:
                pass
    def slice_(co, no, faces):
        geom = list(dict.fromkeys(x for f in faces for x in (*f.verts, *f.edges))) + faces  # toujours dans le même ordre : la pièce est la même à chaque palier
        r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_outer=True)
        edges = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        bmesh.ops.holes_fill(bm, edges=edges)
    if P['waist']:
        slice_(PLACE @ Vector(near(0, P['waist'], .1)), (0, 0, -1), [f for f in bm.faces if not f[reach]])  # le buste ; les bras restent entiers
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # les bouts de doigts restés seuls après la coupe
    left = set(bm.faces)
    while left:
        island, queue = set(), [left.pop()]
        while queue:
            f = queue.pop()
            island.add(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g in left:
                        left.discard(g)
                        queue.append(g)
        if len(island) < 400:
            bmesh.ops.delete(bm, geom=list(island), context='FACES')
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])  # le haut du cou, sous l'encolure
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('body')
    bm.to_mesh(me)
    marks = np.empty(len(me.polygons), np.int32)
    me.attributes['lit'].data.foreach_get('value', marks)
    me.materials.append(bpy.data.materials[mane])
    me.materials.append(bpy.data.materials[metal])
    me.polygons.foreach_set('material_index', marks)
    o = bpy.data.objects.new('body', me)
    scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = min(1, P.get('faces', 2600) / len(me.polygons))
    d.delimit = {'MATERIAL'}
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier='d')
    for k, (name, mat) in enumerate((('body', mane), ('muscle', metal))):
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index != k], context='FACES')
        m2 = bpy.data.meshes.new(name)
        b.to_mesh(m2)
        m2.materials.clear()
        m2.materials.append(bpy.data.materials[mat])
        for p in m2.polygons:
            p.use_smooth = False
            p.material_index = 0
        o2 = bpy.data.objects.new(name, m2)
        scene.collection.objects.link(o2)
        PARTS.append(dict(o=o2, name=name, mat=mat, on=STEPS, orbit=False, shared=True))
    bpy.data.objects.remove(o)


def neck(o, low):
    """Le cou s'arrête dans la poitrine, à plat, caché par les épaules."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=HEAD @ UP @ Vector((0, low, -.2)), plane_no=(HEAD @ UP).to_3x3() @ Vector((0, -1, 0)), clear_outer=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    # sous les épaules, il suit l'inclinaison du torse et s'affine : aucun bord ne ressort sur la poitrine
    root = PLACE @ Vector(NECK)
    lean = root - PLACE @ Vector((near(0, 1.25, .12) + near(0, 1.25, -.12)) / 2)
    for v in bm.verts:
        down = root.z - v.co.z
        if down > 0:
            thin = 1 - .65 * min(1, max(0, down - .06 * S) / (.3 * S))
            v.co.x = root.x + (v.co.x - root.x) * thin - lean.x / lean.z * down
            v.co.y = root.y + (v.co.y - root.y) * thin - lean.y / lean.z * down
    bm.to_mesh(o.data)
    bm.free()


def held():
    """La barre ou les haltères, dans l'axe des deux mains."""
    kind = P['hold']
    if not kind:
        return
    a, b = (PLACE @ Vector(g) for g in BODY['grips'])
    mid, axis = (a + b) / 2, Vector(P.get('along', b - a)).normalized()
    turn = axis.to_track_quat('X', 'Z').to_matrix().to_4x4()
    k, half = P['k'], (b - a).length / 2
    def disc(x, r, w):
        v, f = turned([(0, -w / 2), (r - .02, -w / 2), (r, -w / 2 + .02), (r, w / 2 - .02), (r - .02, w / 2), (0, w / 2)], 0, 28)
        return [turn @ (Vector((p[0] + x, p[1], p[2] - LOW))) for p in v], f
    put = lambda s, at: ([p + at for p in s[0]], s[1])
    if kind == 'dumbbells':
        add('grip', *join(*[put(disc(0, .016 * k, .2 * k), h) for h in (a, b)]), bar, smooth=35)
        add('held', *join(*[put(disc(s * .1 * k, .052 * k, .07 * k), h) for h in (a, b) for s in (-1, 1)]), iron, smooth=35)
        add('caps', *join(*[put(disc(s * .137 * k, .035 * k, .008 * k), h) for h in (a, b) for s in (-1, 1)]), metal, smooth=35)
    else:
        reach = half + (.1 if kind == 'rod' else .3) * k
        add('grip', *put(disc(0, .013 * k, reach * 2), mid), bar, smooth=35)
        if kind == 'bar':
            add('held', *join(*[put(disc(s * (half + .15 * k), .15 * k, .035 * k), mid) for s in (-1, 1)]), iron, smooth=35)
            add('caps', *join(*[put(disc(s * (half + .195 * k), .115 * k, .03 * k), mid) for s in (-1, 1)]), metal, smooth=35)


statue()
neck(sculpt('head', metal, 700), -.22)
sculpt('mane', mane, 600)
held()

# la corne grandit à chaque marche
horn = material('horn', C[0] if TIER < 5 else 'FFC94F', 1 if TIER != 4 else .72, .14)
LENGTH = [0, .035, .07, .11, .15, .19, .23, .28, .33, .38, .43, .48, .54, .6, .66, .78]
for step in STEPS:
    L = LENGTH[step]
    if L:
        base, d, r0 = Vector((0, .9, .2)), Vector((0, .83, .56)).normalized(), .062 + .02 * min(1, L * 1.4)
        N, S = max(8, round(62 * L)), 20
        ux = Vector((1, 0, 0))
        uy = d.cross(ux)
        v = []
        for i in range(N + 1):
            t = i / N
            for s in range(S):
                a = TAU * s / S
                v.append(base + d * (t * L) + (ux * math.cos(a) + uy * math.sin(a)) * (r0 * (1 - t) ** .8 + .003) * (1 - .26 * abs(math.sin((a + t * L * 20) / 2)) ** 6))
        add(f'horn{step}', v, [(i * S + s, i * S + (s + 1) % S, (i + 1) * S + (s + 1) % S, (i + 1) * S + s) for i in range(N) for s in range(S)] + [tuple(N * S + s for s in range(S))], horn, on=[step], smooth=60, matrix=HEAD @ UP)


def wings(rows, mat2, on=None, back=.28):
    for s in (-1, 1):
        for j, (n, first, gap, r1, w, y) in enumerate(rows):
            shapes = []
            for k in range(n):
                a = math.radians(first + k * gap)
                a = a if s > 0 else math.pi - a
                shapes.append(moved(blade(r1 - .055 * abs(k - (n - 1) / 2) ** 1.4 - .98, w, .05, .55), ray(a, .98, y, back)))
            add(f'wing{s}{j}{on}', *join(*shapes), mat2[j % len(mat2)], on=on)


def halo_of_crystals(on=None):
    light = material('light', '8CC8FF' if TIER == 4 else 'A06BFF', .25, .05, coat=1)
    dark = material('dark', '2F62E8' if TIER == 4 else '5B21D6', .45, .08, coat=1)
    shapes = ([], [])
    for k in range(30):
        a = math.radians(-28 + 236 * k / 29)
        up = .5 + .5 * math.sin(a)
        end = 1.36 + .62 * up ** 1.5 * (.55 + .45 * abs(math.sin(k * 2.4))) + random.uniform(-.03, .06)
        shapes[k % 2].append(moved(crystal(end - 1.0, .075 + .035 * random.random(), 5), ray(a, 1.0, .02, random.uniform(-.16, .3)) @ R(k, 4, 'Z')))
    add('crystals0', *join(*shapes[0]), dark, on=on)
    add('crystals1', *join(*shapes[1]), light, on=on)
    return light, dark


def crown(on, band, jewel):
    seat = HEAD @ UP @ T((0, 1.0, .035)) @ R(math.radians(-8), 4, 'X')
    n, r = 8, .155
    v, f = [], []
    for i in range(2 * n):
        a = TAU * i / (2 * n)
        tip = i % 2 == 0
        for rr, y in ((r, 0), (r * 1.22, .2) if tip else (r * 1.08, .09), (r * 1.22 - .03, .2) if tip else (r * 1.08 - .03, .09), (r - .03, 0)):
            v.append((rr * math.cos(a), y, rr * math.sin(a)))
    m = 2 * n
    f = [(i * 4 + k, (i + 1) % m * 4 + k, (i + 1) % m * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4) for i in range(m) for k in range(4)]
    add('crown', v, f, band, on=on, matrix=seat)
    ball = [moved(gem(.026), T((r * 1.24 * math.cos(TAU * i / n), .215, r * 1.24 * math.sin(TAU * i / n))) @ R(-math.pi / 2, 4, 'X')) for i in range(n)]
    stones = [moved(gem(.034), T(((r * 1.05) * math.cos(TAU * i / n), .045, (r * 1.05) * math.sin(TAU * i / n))) @ R(math.pi / 2 - TAU * i / n, 4, 'Y')) for i in range(n)]
    add('stones', *join(*ball, *stones), jewel, on=on, matrix=seat)


def orbit(on, shape, mat, n, r, tilt=.27, z=-.12):
    out = []
    for k in range(n):
        a = TAU * (k + .5) / n
        p = Vector((r * math.cos(a), r * math.sin(a), z + r * math.sin(a) * tilt + .05 * math.sin(k * 2.3)))
        out.append(moved(shape(k), T(p) @ R(a + k, 4, 'Z')))
    add('orbit', *join(*out), mat, on=on, orbit=True)


if TIER == 0:
    leather = material('leather', '231a16', .1, .42, coat=.3)
    brass = material('brass', 'E9B25A', 1, .2)
    sculpt('bridle', leather, 900, on=second)
    knots = [((x, y, z), a) for x, y, z, a in json.load(open(f'{OUT}/rings.json'))]
    add('buckles', *join(*[moved(tube([(.04 * math.cos(TAU * i / 12), .04 * math.sin(TAU * i / 12), 0) for i in range(12)], .013, 6, loop=True), T(p) @ R(a, 4, 'Y')) for p, a in knots]), brass, on=second, smooth=60, matrix=HEAD @ UP)
    steel = material('chain', 'C9CEDB', 1, .25)
    links = []
    n = 46
    for k in range(n):
        oval = [(.034 * math.cos(TAU * i / 12), 0, (.034 * math.sin(TAU * i / 12)) + (.045 if i < 6 else -.045 if i > 6 else 0) * (0 if i in (0, 6) else 1)) for i in range(12)]
        a = TAU * k / n
        links.append(moved(tube(oval, .019, 6, loop=True), ray(a, 1.3, 0) @ R(math.pi / 2, 4, 'Y') @ R((k % 2) * math.pi / 2 + .5, 4, 'Z')))
    add('chain', *join(*links), steel, on=third, smooth=60)

if TIER == 1:
    leaves, stems = [], []
    for s in (-1, 1):
        side = lambda a: a if s > 0 else math.pi - a
        for y in (-.12, .12):
            stems.append(tube([ray(side(math.radians(-58 + 98 * i / 16)), 1.36 + .05 * math.sin(i / 16 * math.pi), y).translation for i in range(17)], [.02 * (1 - i / 22) for i in range(17)], 5))
            for k in range(11):
                a = side(math.radians(-54 + 9.4 * k))
                for out in (-1, 1):
                    size = .3 - .008 * k
                    leaves.append(moved(blade(size, .062, .03, .5), ray(a, 1.36 + .05 * math.sin(k / 10 * math.pi), y) @ R(-s * (math.pi / 2 - out * .62), 4, 'Y') @ R(.3 * (1 if y > 0 else -1) * out, 4, 'X')))
    add('laurel', *join(*stems, *leaves), metal, on=second)

    def dumbbell(a):
        """Un haltère glissé dans le disque, dont une tête dépasse en haut."""
        frame = ray(a, 0, 0)
        def turn(profile, seg=6):
            m = len(profile)
            v = [(r * math.cos(TAU * (i + .5) / seg), r * math.sin(TAU * (i + .5) / seg), z) for i in range(seg) for r, z in profile]
            return moved((v, [(i * m + k, (i + 1) % seg * m + k, (i + 1) % seg * m + k + 1, i * m + k + 1) for i in range(seg) for k in range(m - 1)]), frame)
        return turn([(0, 1.44), (.2, 1.44), (.26, 1.5), (.26, 1.72), (.2, 1.78), (0, 1.78)]), turn([(.055, 1.1), (.055, 1.4), (.09, 1.4), (.09, 1.45)], 12)
    both = [dumbbell(math.radians(a)) for a in (52, 128)]
    add('dumbbells', *join(*[b[0] for b in both]), iron, on=third)
    add('handles', *join(*[b[1] for b in both]), bar, on=third, smooth=40)

if TIER == 2:
    add('spikes', *join(*[moved(blade(.47 if k % 2 else .35, .1, .08), ray(TAU * k / 28, 1.05)) for k in range(28)]), metal)
    plate = material('armor', '1d1c20', .9, .2, coat=.5)
    sculpt('armor', plate, 420, on=second)
    ruby = material('jewel', 'E0561C', .3, .06, coat=1)
    crown(third, gold, ruby)

if TIER == 3:
    wings([(5, -8, 12, 1.62, .13, .03)], [metal])
    wings([(8, -26, 12.5, 2.1, .16, .07), (7, -22, 12.5, 1.84, .14, -.02)], [metal, mane], on=second)
    shine = material('halo', 'FFC83D', .3, .2, glow=.75)
    c = HEAD @ UP @ Vector((0, 1.34, -.02))
    add('halo', *tube([c + Vector((.36 * math.cos(TAU * i / 40), .36 * math.sin(TAU * i / 40), -.09 * math.cos(TAU * i / 40))) for i in range(40)], .035, 10, loop=True), shine, on=third, smooth=60)

if TIER == 4:
    light, dark = halo_of_crystals()
    shapes = ([], [])
    for k in range(13):  # une géode sous la barre
        c = (k - 6) / 6
        shapes[k % 2].append(moved(crystal(.66 - .3 * abs(c) + .08 * (k % 3), .1 - .03 * abs(c), 5), T((c * .46, 0, LOW + .06)) @ R(math.pi - c * .95, 4, 'Y') @ R((-.34, .3, -.02)[k % 3], 4, 'X')))
    add('base0', *join(*shapes[0]), dark, on=second)
    add('base1', *join(*shapes[1]), light, on=second)
    orbit(third, lambda k: gem(.11 if k % 2 else .075), light, 12, 1.72)

if TIER == 5:
    wings([(8, -30, 11, 2.08, .15, .07), (6, -24, 11, 1.8, .13, -.02)], [metal, gold])
    light, dark = halo_of_crystals()
    crown(None, gold, dark)
    orbit(None, lambda k: star(.13 if k % 2 else .085, .04), gold, 12, 1.78)


# ---------------------------------------------------------------- cadrage
def world(o):
    me = o.data
    n = len(me.vertices)
    a = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', a)
    m = np.array(o.matrix_world)
    return a.reshape(n, 3) @ m[:3, :3].T + m[:3, 3]


# le buste avance juste assez pour ne rien toucher du disque, puis se pose sur un socle fixé au disque
FACE, RIM_FACE, EDGE = -.06, -RIM, 1.26  # le fond du disque, le devant de l'anneau, son bord
PERSON = ('body', 'muscle', 'head', 'mane', 'grip', 'held', 'caps')
person = [q for q in PARTS if q['name'] in PERSON or q['name'] in ('bridle', 'buckles', 'armor', 'crown', 'stones', 'halo') or q['name'].startswith('horn')]


def slide(parts, dy):
    for q in parts:
        q['o'].data.transform(T((0, dy, 0)))


def console(half, front, top, profile):
    """Un socle en demi-lune qui sort du disque : profil (taille, hauteur)."""
    n = 28
    shape = [(-1, 0)] + [(-math.cos(math.pi * i / n) if 0 < i < n else (-1 if i == 0 else 1), .45 + .55 * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(1, 0)]
    v = [(x * half * k, FACE + .02 - y * k * (FACE - front), top + z) for k, z in profile for x, y in shape]
    m = len(shape)
    f = [(a * m + i, a * m + (i + 1) % m, (a + 1) * m + (i + 1) % m, (a + 1) * m + i) for a in range(len(profile) - 1) for i in range(m)]
    return v, f + [tuple(range(m)), tuple((len(profile) - 1) * m + i for i in range(m))]


solid = np.concatenate([world(q['o']) for q in person if q['name'] in PERSON])
inside = np.hypot(solid[:, 0], solid[:, 2]) < .93
STEP = float(min((FACE - .05 - solid[inside, 1]).min(), (RIM_FACE - .07 - solid[~inside, 1]).min()))
slide(person, STEP)
if P['waist']:
    belt = (np.abs(REST[:, 1] - P['waist']) < .03) & (np.array(BODY['limb']) < .5)
    foot = np.array([PLACE @ Vector(p) for p in BONES[belt].tolist()]) + (0, STEP, 0)
    add('console', *console(np.abs(foot[:, 0]).max() + .07, foot[:, 1].min() - .07, float((PLACE @ Vector(near(0, P['waist'], .1))).z) + .012, [(.96, 0), (1, -.025), (1, -.09), (.93, -.115), (.86, -.15), (.5, -.27), (.16, -.33)]), trim, smooth=30)
else:  # les pieds sur une marche
    foot = np.concatenate([world(q['o']) for q in PARTS if q['name'] == 'muscle'])
    foot = foot[foot[:, 2] < foot[:, 2].min() + .05]
    add('console', *console(np.abs(foot[:, 0]).max() + .12, foot[:, 1].min() - .08, float(foot[:, 2].min()) + .012, [(.97, 0), (1, -.025), (1, -.09), (.94, -.115), (.9, -.15), (.55, -.24)]), trim, smooth=30)
# le badge tourne autour de son milieu, pas autour du disque
MIDDLE = -(min(world(q['o'])[:, 1].min() for q in PARTS if q['name'] in PERSON) + RIM) / 2 * .8
slide([q for q in PARTS if not q['orbit']], MIDDLE)


def frame(step):
    """Carré qui tient le badge de face, et ce qu'il balaie en tournant ; en tangentes vues de l'œil."""
    p = np.concatenate([world(q['o']) for q in PARTS if step in q['on']])
    u, w = p[:, 0] / (EYE + p[:, 1]), p[:, 2] / (EYE + p[:, 1])
    half = max(np.ptp(u), np.ptp(w)) / 2 * 1.02
    r = np.hypot(p[:, 0], p[:, 1])
    reach = float((r / np.sqrt(EYE ** 2 - r ** 2)).max())
    tall = np.abs(p[:, 2]) / (EYE - r)
    return dict(u=float((u.max() + u.min()) / 2), w=float((w.max() + w.min()) / 2), half=float(half), reach=reach, top=float(tall[p[:, 2] > 0].max()), bottom=float(tall[p[:, 2] < 0].max()))


FRAMES = {s: frame(s) for s in STEPS}


# ---------------------------------------------------------------- géométrie pour l'appli
def shade(points, normals, tree, rays=40, far=.9):
    """Lumière qui arrive à chaque point (1 = dégagé), pour les creux."""
    out = np.empty(len(points))
    golden = math.pi * (3 - math.sqrt(5))
    local = [(math.sqrt((i + .5) / rays), i * golden) for i in range(rays)]
    for k, (p, n) in enumerate(zip(points, normals)):
        n = Vector(n)
        t = n.orthogonal().normalized()
        b = n.cross(t)
        o = Vector(p) + n * .006
        dark = 0
        for r, a in local:
            d = t * (r * math.cos(a)) + b * (r * math.sin(a)) + n * math.sqrt(max(0, 1 - r * r))
            hit = tree.ray_cast(o, d, far)
            if hit[0] is not None:
                dark += 1 - (hit[3] / far) ** 1.5
        out[k] = 1 - dark / rays
    return out


def corners(o):
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loops)
    normal = np.empty(n * 3, np.float32)
    me.corner_normals.foreach_get('vector', normal)
    vertex = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vertex)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tri)
    return world(o)[vertex], normal.reshape(n, 3), tri


def export():
    """Un fichier par palier ; scripts/build-badges.mjs les réunit. Repère de l'appli : y en haut, z vers l'œil."""
    groups = {}
    for q in PARTS:
        groups.setdefault((q['name'] if q['shared'] else '', q['mat'], tuple(q['on']), q['orbit']), []).append(q)

    def tree(chosen):
        verts, polys = [], []
        for q in chosen:
            p, _, tri = corners(q['o'])
            polys += (tri.reshape(-1, 3) + len(verts)).tolist()
            verts += p.tolist()
        return BVHTree.FromPolygons(verts, polys)
    common = tree([q for q in PARTS if q['name'] in ('plate', 'ring', 'head', 'mane', 'body', 'muscle', 'grip', 'held', 'bar', 'saddle', 'weight0')])
    trees = {s: tree([q for q in PARTS if s in q['on'] and not q['orbit']]) for s in STEPS}
    head, blob = dict(steps={str(s): FRAMES[s] for s in STEPS}, materials=MATERIALS, parts=[]), bytearray()
    for (shared, mat, on, orbiting), parts in groups.items():
        P, N, I = [], [], []
        for q in parts:
            p, n, t = corners(q['o'])
            I.append(t + sum(len(x) for x in P))
            P.append(p)
            N.append(n)
        P, N, I = np.concatenate(P), np.concatenate(N), np.concatenate(I)
        q = np.round(np.clip(P / SPAN, -1, 1) * 32767).astype(np.int16)
        m = np.round(N * 127).astype(np.int16)
        _, first, inverse = np.unique(np.concatenate([q, m], 1), axis=0, return_index=True, return_inverse=True)
        light = np.ones(len(first)) if orbiting else shade(P[first], N[first], common if shared else trees[on[0]])
        assert len(first) < 65536
        turn = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        place = np.concatenate([turn(q[first]), np.round(light * 32767).astype(np.int16)[:, None]], 1).astype('<i2')
        normal = np.concatenate([turn(m[first]), np.zeros((len(first), 1), np.int16)], 1).astype('i1')
        index = inverse.reshape(-1)[I].astype('<u2')
        data = place.tobytes() + normal.tobytes() + index.tobytes()
        data += b'\0' * (-len(data) % 4)
        head['parts'].append(dict(mat=mat, on=list(on), orbit=orbiting, at=len(blob), size=len(data), verts=len(first), index=len(index)))
        blob += data
    with open(f'{OUT}/{NAME}.json', 'w') as f:
        json.dump(head, f)
    with open(f'{OUT}/{NAME}.bin', 'wb') as f:
        f.write(blob)


# ---------------------------------------------------------------- image fixe
def studio(size, samples):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = max(1, (os.cpu_count() or 4) // 2)
    w = bpy.data.worlds.new('w')
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.4, .395, .43, 1), 1
    # les mêmes panneaux que src/badge
    for at, sx, sy, energy, color in (((-4, -5, 5), 2.2, 3.5, 780, (1, 1, 1)), ((5, -3.5, 1.5), 1, 5, 340, (.86, .88, 1)), ((0, -1, 6), 5, 1.2, 300, (1, 1, 1)), ((-3, 3, -3), 3, 3, 160, (.75, .7, 1)), ((3.5, -6, -3), 3, 1, 90, (1, 1, 1)), ((1.5, -9, 1.5), 6, 3, 135, (1, .98, .94))):
        l = bpy.data.lights.new('p', 'AREA')
        l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', sx, sy, energy, color
        o = bpy.data.objects.new('p', l)
        o.location = at
        o.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(o)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.location, cam.rotation_euler = (0, -EYE, 0), (math.pi / 2, 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def aim(cam, u, w, half):
    cam.data.lens = 18 / half
    cam.data.shift_x, cam.data.shift_y = u / (2 * half), w / (2 * half)


def show(step):
    for q in PARTS:
        q['o'].hide_render = step not in q['on']


def shoot(name):
    scene.render.filepath = f'{OUT}/{name}.png'
    bpy.ops.render.render(write_still=True)


def check():
    """Rien du personnage ne touche le disque ou l'anneau, ne passe derrière, ni ne dépasse du bord : ni de face, ni de dos."""
    tree = lambda q: BVHTree.FromPolygons([tuple(v) for v in world(q['o'])], [tuple(f.vertices) for f in q['o'].data.polygons])
    walls = [tree(q) for q in PARTS if q['name'] in ('plate', 'ring', 'knurl')]
    bad = []
    for q in person:
        p = world(q['o'])
        cross = sum(len(w.overlap(tree(q))) for w in walls)
        behind = int((p[:, 1] > MIDDLE + FACE).sum())
        r = np.hypot(p[:, 0], p[:, 2]) * EYE / (EYE + p[:, 1] - MIDDLE)
        over = 0 if q['name'].startswith('horn') or q['name'] in ('halo', 'crown', 'stones') else float(r.max()) - EDGE
        print(f"  {q['name']} : {r.max():.2f} du centre, {int(((r > EDGE)).sum())} points hors de l'anneau, haut {p[:, 2].max():.2f} bas {p[:, 2].min():.2f}")
        if cross or behind or over > 0:
            bad.append(f"{q['name']} : {cross} faces dans le disque, {behind} points derrière, dépasse de {max(0, over):.2f}")
    print('CHECK', NAME, len(person), 'pièces', '; '.join(bad) or 'ok')
    if bad:
        sys.exit(1)


if MODE == 'check':
    check()
elif MODE == 'model':
    export()
elif MODE == 'image':
    cam = studio(int(ARGS[0]), int(ARGS[1]))
    for step in STEPS:
        f = FRAMES[step]
        aim(cam, f['u'], f['w'], f['half'])
        show(step)
        shoot(f'{MUSCLE}-{step}')
else:
    cam = studio(int(ARGS[0]), int(ARGS[1]))
    axis = bpy.data.objects.new('axis', None)
    scene.collection.objects.link(axis)
    for q in PARTS:
        q['o'].parent = axis
    step = int(ARGS[2])
    f = FRAMES[step]
    aim(cam, 0, f['w'], max(f['half'], f['reach']))
    show(step)
    for angle in ARGS[3:]:
        axis.rotation_euler = (0, 0, math.radians(float(angle)))
        shoot(f'look-{MUSCLE}-{step}-{angle}')
