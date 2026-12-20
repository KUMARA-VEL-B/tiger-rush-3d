# Tiger Rush 3D assets, built with Blender (bpy). 1 game tile = 1 m. Models face +X. Exported to one GLB.
import bpy, math, sys
OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else '/home/claude/blender/assets.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

MATS = {}
def mat(name, hexcol, rough=.85, emit=0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; col = (*lin(hexcol), 1)
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = col; b.inputs['Emission Strength'].default_value = emit
    MATS[name] = m; return m

def root(name):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o); return o

def part(kind, name, parent, loc, scale, m, rot=(0, 0, 0)):
    if kind == 'cube': bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'sphere': bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=9, radius=.5)
    elif kind == 'cyl': bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=.5, depth=1)
    elif kind == 'cone': bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=.5, radius2=0, depth=1)
    elif kind == 'ico': bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.5)
    o = bpy.context.object; o.name = name; o.parent = parent
    o.location = loc; o.scale = scale; o.rotation_euler = rot; o.data.materials.append(m)
    return o

def pivot(name, parent, loc):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); e.parent = parent; e.location = loc; return e

ORANGE, DARK, CREAM = mat('tiger_orange', '#e8822a'), mat('stripe', '#1c130c'), mat('cream', '#f6ead6')

# ---- Tiger: legs, tail and head are pivots so the game can animate walking ----
T = root('Tiger')
part('sphere', 'body', T, (0, 0, .40), (.86, .36, .34), ORANGE)
part('sphere', 'belly', T, (0, 0, .34), (.66, .30, .22), CREAM)
for i, x in enumerate([-.26, -.12, .02, .16]):
    part('cube', f'stripe{i}', T, (x, 0, .52), (.045, .38, .14), DARK, (0, .25, 0))
H = pivot('head', T, (.42, 0, .52))
part('sphere', 'skull', H, (.05, 0, 0), (.36, .34, .30), ORANGE)
part('sphere', 'muzzle', H, (.20, 0, -.05), (.16, .2, .13), CREAM)
part('sphere', 'nose', H, (.28, 0, -.02), (.05, .07, .045), DARK)
for s in (-1, 1):
    part('cone', f'ear{s}', H, (0, .11 * s, .15), (.1, .1, .1), ORANGE)
    part('sphere', f'eye{s}', H, (.17, .085 * s, .05), (.05, .05, .05), DARK)
    part('cube', f'hstripe{s}', H, (.02, .1 * s, .1), (.04, .06, .08), DARK)
for nm, x, y in [('leg_FL', .26, .13), ('leg_FR', .26, -.13), ('leg_BL', -.26, .13), ('leg_BR', -.26, -.13)]:
    L = pivot(nm, T, (x, y, .34))
    part('cube', nm + '_m', L, (0, 0, -.16), (.12, .11, .34), ORANGE)
    part('cube', nm + '_paw', L, (.02, 0, -.32), (.15, .12, .05), CREAM)
TL = pivot('tail', T, (-.40, 0, .46))
part('cyl', 'tail_m', TL, (-.2, 0, .06), (.06, .06, .42), ORANGE, (0, math.radians(-70), 0))
part('cyl', 'tail_tip', TL, (-.39, 0, .13), (.065, .065, .08), DARK, (0, math.radians(-70), 0))

# ---- Drone: rotors are separate so they can spin ----
D = root('Drone'); BODY = mat('drone_body', '#1d2125', .4)
part('cube', 'hull', D, (0, 0, 0), (.26, .26, .09), BODY)
for i, a in enumerate((45, 135)):
    part('cube', f'arm{i}', D, (0, 0, 0), (.78, .05, .03), BODY, (0, 0, math.radians(a)))
for i, (x, y) in enumerate([(.27, .27), (-.27, .27), (.27, -.27), (-.27, -.27)]):
    R = pivot(f'rotor{i}', D, (x, y, .05))
    part('cyl', f'rotor{i}_m', R, (0, 0, 0), (.3, .3, .01), mat('rotor', '#f4ecdc', .6))
part('sphere', 'led', D, (0, 0, -.06), (.08, .08, .08), mat('led', '#3aa6a0', .3, 3))
part('cube', 'cam', D, (.12, 0, -.06), (.06, .08, .06), BODY)

# ---- Crate (recovery crate) ----
C = root('Crate'); WOOD, WOODD = mat('wood', '#9b7038'), mat('wood_dark', '#5b3f1c')
part('cube', 'box', C, (0, 0, .36), (.82, .82, .72), WOOD)
for f in (-1, 1):
    for o in (-.22, 0, .22):
        part('cube', f'barx{f}{o}', C, (.42 * f, o, .36), (.03, .06, .74), WOODD)
        part('cube', f'bary{f}{o}', C, (o, .42 * f, .36), (.06, .03, .74), WOODD)
part('cube', 'lid', C, (0, 0, .74), (.88, .88, .06), WOODD)

# ---- House (door faces +X) ----
Hs = root('House')
part('cube', 'walls', Hs, (0, 0, .36), (.82, .82, .72), mat('wall', '#d6a064'))
part('cube', 'roof', Hs, (0, 0, .72), (.66, .92, .66), mat('roof', '#a9573f'), (0, math.radians(45), 0))
part('cube', 'door', Hs, (.415, 0, .2), (.02, .22, .4), mat('door', '#3a2a1e'))
for s in (-1, 1):
    part('cube', f'win{s}', Hs, (.415, .27 * s, .45), (.02, .14, .14), mat('window', '#f3d27a', .5, 1.2))

# ---- Resident (shirt material is recoloured in game) ----
P = root('Person'); SKIN = mat('skin', '#b87a4b')
for s in (-1, 1):
    part('cube', f'pleg{s}', P, (0, .06 * s, .14), (.08, .07, .28), mat('trousers', '#2b3136'))
part('cyl', 'torso', P, (0, 0, .42), (.24, .24, .3), mat('shirt', '#24425f'))
part('sphere', 'phead', P, (0, 0, .66), (.2, .2, .2), SKIN)
part('sphere', 'hair', P, (-.02, 0, .71), (.2, .2, .12), mat('hair', '#1c130c'))

# ---- Barricade ----
B = root('Barricade'); Y, K = mat('bar_yellow', '#f2c230'), mat('bar_black', '#1c1c1c')
part('cube', 'bar', B, (0, 0, .42), (.1, .86, .16), Y)
for i, y in enumerate((-.3, -.1, .1, .3)):
    part('cube', f'bstripe{i}', B, (0, y, .42), (.105, .07, .17), K, (math.radians(30), 0, 0))
for s in (-1, 1):
    part('cube', f'bleg{s}a', B, (.1, .36 * s, .2), (.04, .05, .44), K, (0, math.radians(20), 0))
    part('cube', f'bleg{s}b', B, (-.1, .36 * s, .2), (.04, .05, .44), K, (0, math.radians(-20), 0))

# ---- Siren ----
S = root('Siren')
part('cyl', 'post', S, (0, 0, .4), (.06, .06, .8), mat('steel', '#6f7b84', .4))
part('sphere', 'siren_red', S, (0, .08, .86), (.16, .16, .16), mat('siren_red', '#d8452f', .3, 3))
part('sphere', 'siren_blue', S, (0, -.08, .86), (.16, .16, .16), mat('siren_blue', '#2f6ed8', .3, 3))

# ---- Street lamp ----
Lp = root('Lamp'); POLE = mat('pole', '#3b3a2e', .5)
part('cyl', 'pole', Lp, (0, 0, .9), (.05, .05, 1.8), POLE)
part('cube', 'arm', Lp, (.15, 0, 1.78), (.32, .04, .04), POLE)
part('cube', 'lampHead', Lp, (.3, 0, 1.72), (.16, .12, .08), mat('lamp_glow', '#f3d27a', .3, 4))

# ---- Tree ----
Tr = root('Tree')
part('cyl', 'trunk', Tr, (0, 0, .3), (.12, .12, .6), mat('trunk', '#6b4423'))
part('ico', 'leaves', Tr, (0, 0, .82), (.7, .7, .62), mat('leaves', '#55733d'))
part('ico', 'leaves2', Tr, (.12, .1, 1.08), (.42, .42, .38), mat('leaves2', '#6f8d50'))

for o in bpy.data.objects:
    if o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = False
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True)
print('EXPORTED', OUT, len(bpy.data.objects), 'objects')
