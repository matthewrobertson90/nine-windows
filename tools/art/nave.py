# Models a flooded gothic nave and bakes each light separately, so the game can mix them live.
# usage: python nave.py out_dir portrait|landscape pass samples scale
import bpy, sys, math, json, random
from mathutils import Vector
out, view, pas, spp, scale = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), float(sys.argv[5])
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; D = bpy.data
def link(o): sc.collection.objects.link(o); return o
def mat(name, col, rough=.85, metal=0, emit=None, noise=None, bump=0, scale_=1):
    m = D.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit[:3], 1); b.inputs['Emission Strength'].default_value = emit[3]
    if noise:
        tc = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = noise; t.inputs['Detail'].default_value = 8
        l.new(tc.outputs['Object'], t.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .75
        r.color_ramp.elements[0].color = (*[c * .45 for c in col], 1); r.color_ramp.elements[1].color = (*[min(1, c * 1.25) for c in col], 1)
        l.new(t.outputs['Fac'] if 'Fac' in t.outputs else t.outputs[0], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump:
            u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .06
            l.new(t.outputs[0], u.inputs['Height']); l.new(u.outputs['Normal'], b.inputs['Normal'])
    return m
stone = mat('stone', (.34, .32, .31), .82, noise=2.2, bump=.5); dark = mat('dark', (.2, .19, .2), .8, noise=3, bump=.5)
iron = mat('iron', (.05, .045, .04), .45, .8)
def arch(w, h, n=14):
    # Pointed arch outline centred on x=0, base at y=0.
    r = w * 1.0; s = h - math.sqrt(max(0, r * r - (r - w / 2) ** 2)); p = [(-w / 2, 0), (w / 2, 0), (w / 2, s)]
    a1 = math.acos((r - w / 2) / r)
    for i in range(1, n + 1): a = a1 * i / n; p.append((w / 2 - r + r * math.cos(a), s + r * math.sin(a)))
    for i in range(n - 1, -1, -1): a = a1 * i / n; p.append((-w / 2 + r - r * math.cos(a), s + r * math.sin(a)))
    return p
def plate(name, polys, depth, m, bevel=.03):
    c = D.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth / 2; c.bevel_depth = bevel; c.bevel_resolution = 1
    for p in polys:
        s = c.splines.new('POLY'); s.points.add(len(p) - 1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, p): q.co = (x, y, 0, 1)
    o = link(D.objects.new(name, c)); o.data.materials.append(m); return o
def tube(name, pts, r, m):
    c = D.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    o = link(D.objects.new(name, c)); o.data.materials.append(m); return o
def cyl(x, y, z0, z1, r, m, r2=None, v=20):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle(angle=.8); return o
W, BAY, N, H = 5.4, 4.6, 7, 11.5     # half width, bay length, bays, springing height of the vault
def column(x, y):
    cyl(x, y, -.3, .55, .62, stone, .52, 8); cyl(x, y, .55, 5.0, .34, stone)
    for a in range(8): cyl(x + .36 * math.cos(a * math.pi / 4), y + .36 * math.sin(a * math.pi / 4), .5, 5.0, .1, stone, v=10)
    cyl(x, y, 5.0, 5.5, .42, stone, .72, 8); cyl(x, y, 5.5, 5.7, .74, stone, v=8)
for side in (-1, 1):
    holes = []; L = N * BAY
    for i in range(N):
        cx = -L / 2 + BAY * (i + .5)
        holes.append([(cx + px, 5.6 + py) for px, py in arch(BAY - 1.0, 3.3)])
        for dx in (-.85, .85): holes.append([(cx + dx + px, 9.9 + py) for px, py in arch(1.05, 2.5, 8)])
    # Arcade wall: open below the springing, arches above
    outer = [(-L / 2, 5.6), (L / 2, 5.6), (L / 2, 14), (-L / 2, 14)]
    o = plate('wall', [outer] + holes, .7, stone); o.rotation_euler = (math.pi / 2, 0, math.pi / 2); o.location = (side * W, -L / 2, 0)
    for i in range(N + 1):
        y = -BAY * i; column(side * W, y)
        cyl(side * (W - .42), y, 5.6, H, .13, stone); cyl(side * (W - .36), y + .2, 5.6, H, .08, stone); cyl(side * (W - .36), y - .2, 5.6, H, .08, stone)
    # Outer aisle wall with tall moonlit windows
    holes = [[(-L / 2 + BAY * (i + .5) + px, 2.6 + py) for px, py in arch(1.7, 4.6)] for i in range(N)]
    o = plate('aisle', [[(-L / 2, -1), (L / 2, -1), (L / 2, 9), (-L / 2, 9)]] + holes, .5, dark); o.rotation_euler = (math.pi / 2, 0, math.pi / 2); o.location = (side * (W + 4.2), -L / 2, 0)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(side * (W + 2), -L / 2, 9)); p = bpy.context.object; p.scale = (4.6, L, 1); p.data.materials.append(dark)
# Vault: pointed barrel plus ribs
def vault_pts(n=16):
    p = [q for q in arch(2 * W, 5.4, n)][2:]; return [(x, z + H - (5.4 - math.sqrt((2 * W) ** 2 - W ** 2)) if False else z) for x, z in p]
rise = [(x, z) for x, z in arch(2 * W, 9.36, 16)][2:]; z0 = min(z for _, z in rise); rise = [(x, H + (z - z0) * .62) for x, z in rise]
vs, fs = [], []; K = len(rise); L = N * BAY
for j in range(2): vs += [(x, -L * j, z) for x, z in rise]
fs = [(i, i + 1, i + 1 + K, i + K) for i in range(K - 1)]
me = D.meshes.new('vault'); me.from_pydata(vs, [], fs); o = link(D.objects.new('vault', me)); me.materials.append(dark)
sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = .3
for i in range(N + 1): tube('rib', [(x, -BAY * i, z - .05) for x, z in rise], .17, stone)
for i in range(N):
    for a, b in ((0, 1), (1, 0)):
        tube('drib', [(x, -BAY * (i + a + (b - a) * (k / (K - 1))), z - .04) for k, (x, z) in enumerate(rise)], .1, stone)
tube('ridge', [(0, 0, max(z for _, z in rise) - .06), (0, -L, max(z for _, z in rise) - .06)], .1, stone)
# End wall with nine lancets; the middle ones stand a little higher
LW, LH, PITCH = .92, 1.84, 1.08; lan = []
for i in range(9):
    k = abs(i - 4); lan.append((((i - 4) * PITCH), 4.7 - .11 * k * k * .5))
holes = [[(x + px, z + pz) for px, pz in arch(LW, LH)] for x, z in lan]
top = [(-W - .5, -1), (W + .5, -1), (W + .5, H)] + [(x * 1.06, z + .3) for x, z in rise] + [(-W - .5, H)]
oc = [(px, 8.6 + pz) for px, pz in [(1.35 * math.cos(a * math.pi / 14), 1.35 * math.sin(a * math.pi / 14)) for a in range(28)]]
plate('end', [top] + holes + [oc], .55, stone, .05).rotation_euler = (math.pi / 2, 0, 0)
for x, z in lan:   # moulded frames
    pts = [(x + px * 1.1, -.36, z - .05 + pz * 1.04) for px, pz in arch(LW, LH)]; tube('frame', pts + [pts[0], pts[1]], .055, stone)
tube('oc', [(1.45 * math.cos(a * math.pi / 20), -.36, 8.6 + 1.45 * math.sin(a * math.pi / 20)) for a in range(42)], .09, stone)
for a in range(6): tube('spoke', [(0, -.1, 8.6), (1.35 * math.cos(a * math.pi / 3), -.1, 8.6 + 1.35 * math.sin(a * math.pi / 3))], .05, stone)
for z in (4.0, 7.05): 
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -.42, z)); o = bpy.context.object; o.scale = (2 * W, .3, .16); o.data.materials.append(stone)
# Blind arcade under the windows
for i in range(9):
    pts = [((i - 4) * PITCH + px, -.33, .2 + pz) for px, pz in arch(.86, 3.1)]; tube('blind', pts[1:] + [pts[0]], .06, stone)
# Steps and six candle stands
for i in range(3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -.9 - i * .35, .28 - i * .16)); o = bpy.context.object; o.scale = (8.6 + i * .6, 1.3 + i * .7, .16); o.data.materials.append(stone)
wax = mat('wax', (.85, .78, .62), .5); cand = []
flame = mat('flame', (1, .6, .2), emit=(1, .55, .18, 190 if pas == 'candles' else 0))
for i in range(6):
    s = -1 if i < 3 else 1; k = (2 - i) if i < 3 else (i - 3); x = s * (1.9 + k * .95); y = -2.2 - k * .55; h = 1.75 - k * .2
    cyl(x, y, -.1, h, .035, iron); cyl(x, y, 0, .1, .25, iron, .05); cyl(x, y, h, h + .06, .16, iron); cyl(x, y, h + .06, h + .5, .06, wax)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.05, location=(x, y, h + .6)); o = bpy.context.object; o.scale = (1, 1, 2); o.data.materials.append(flame); cand.append((x, y, h + .6))
# Flood water
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -L / 2, 0)); o = bpy.context.object; o.scale = (30, L + 30, 1)
w = D.materials.new('water'); w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; b = n['Principled BSDF']
b.inputs['Base Color'].default_value = (.012, .018, .024, 1); b.inputs['Roughness'].default_value = .07; b.inputs['IOR'].default_value = 1.6
tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (30, 20, 1); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.1; t.inputs['Detail'].default_value = 3
u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .16; u.inputs['Distance'].default_value = .05
l.new(tc.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs[0], t.inputs['Vector']); l.new(t.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal']); o.data.materials.append(w)
# Lights, one pass at a time
def panel(loc, rot, sx, sy, col, e):
    a = D.lights.new('a', 'AREA'); a.shape = 'RECTANGLE'; a.size = sx; a.size_y = sy; a.color = col; a.energy = e
    o = link(D.objects.new('a', a)); o.location = loc; o.rotation_euler = rot; o.visible_glossy = False; return o
def glow(polys, y, e, col=(1, 1, 1)):
    o = plate('glow', polys, .01, mat('g', (0, 0, 0), emit=(*col, e)), 0); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, y, 0)
wd = D.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[1].default_value = 0
if pas == 'moon':
    bg.inputs[0].default_value = (.08, .13, .24, 1); bg.inputs[1].default_value = .55
    s = D.lights.new('s', 'SUN'); s.energy = 8; s.color = (.55, .7, 1); s.angle = .02; so = link(D.objects.new('s', s)); so.rotation_euler = (math.radians(14), math.radians(-52), 0)
    for i in range(N): panel((0, -BAY * (i + .5), 10.5), (0, 0, 0), 5, 3, (.3, .42, .75), 22)
elif pas in 'LCR':
    g = 'LCR'.index(pas); glow(holes[g * 3:g * 3 + 3], .05, 9)
    for x, z in lan[g * 3:g * 3 + 3]:
        panel((x, -.45, z + .9), (math.radians(-62), 0, 0), .8, 1.7, (1, 1, 1), 330)
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.sample_clamp_indirect = 4
cam = D.cameras.new('c'); co = link(D.objects.new('c', cam)); sc.camera = co; r = sc.render
if view == 'portrait':
    r.resolution_x, r.resolution_y = int(900 * scale), int(1950 * scale); cam.sensor_fit = 'HORIZONTAL'; cam.lens = 36 * 17.2 / 10.6; co.location = (0, -17.2, 3.1); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = -.62
else:
    r.resolution_x, r.resolution_y = int(1920 * scale), int(1080 * scale); cam.lens = 36 * 25 / 22.5; co.location = (0, -25, 2.6); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = -.077
sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_depth = '16'; r.filepath = f'{out}/{view}-{pas}.png'
from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update()
def uv(p): q = wc(sc, co, Vector(p)); return [round(q.x, 5), round(1 - q.y, 5)]
json.dump({'windows': [uv((x, -.25, z)) + uv((x + LW / 2, -.25, z + LH)) for x, z in lan], 'candles': [uv(c) for c in cand], 'water': uv((0, 0, 0))[1]}, open(f'{out}/{view}.json', 'w'))
bpy.ops.render.render(write_still=True)
