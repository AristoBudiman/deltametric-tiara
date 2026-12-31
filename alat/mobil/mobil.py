"""Sederhanakan mobil konsep 2026 (Qvist_designs, CC BY 4.0) untuk web.

Keluaran: aset/mobil/mobil-diam.glb (~40 ribu segitiga) dan mobil-jauh.glb (~12 ribu). Hidung ke +X, meter,
titik nol di lantai tengah mobil. Roda dibuat ulang dari profil dan menjadi objek sendiri supaya bisa berputar.
Pakai: blender --background --python alat/mobil/mobil.py -- <sumber.glb> aset/mobil <pratinjau>
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

F, OUT, PREV = sys.argv[sys.argv.index("--") + 1:][:3]
SUMBU = {"dkn": (-.055, .788), "dkr": (-.055, -.788), "bkn": (3.380, .748), "bkr": (3.380, -.748)}   # x mm/1000, y tengah roda
WARNA = {"Cat": (.75, .28, .10), "CatGelap": (.06, .07, .08), "Karbon": (.035, .037, .04), "Aksen": (.9, .9, .9), "Karet": (.02, .02, .022), "Velg": (.10, .11, .12), "Pita": (.85, .65, .1), "Kokpit": (.02, .02, .02)}

bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene


def bahan(n):
    m = bpy.data.materials.get(n) or bpy.data.materials.new(n)
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*WARNA[n], 1)
    b.inputs["Roughness"].default_value = {"Cat": .32, "Aksen": .4, "Karet": .85}.get(n, .5)
    m.diffuse_color = (*WARNA[n], 1)
    return m


def muat():
    bpy.ops.import_scene.gltf(filepath=F)
    ms = [o for o in bpy.data.objects if o.type == "MESH"]
    bm = bmesh.new()
    for o in ms:
        me = o.data.copy()
        me.transform(Matrix.Scale(.001, 4) @ o.matrix_world)
        bm.from_mesh(me)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004)
    return bm


def buang_roda(bm):
    """Hapus roda asli: semua muka di dalam silinder ban, di sisi luar rem."""
    buang = []
    for f in bm.faces:
        c = f.calc_center_median()
        for x, y in SUMBU.values():
            if math.hypot(c.x - x, c.z - .328) < .372 and (abs(c.y) > (.60 if x < 1 else .575)) and c.y * y > 0:
                buang.append(f)
                break
    bmesh.ops.delete(bm, geom=buang, context="FACES")


def simpan_mesh(bm, nama):
    me = bpy.data.meshes.new(nama)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nama, me)
    SC.collection.objects.link(o)
    return o


def sederhana(o, target, planar=True):
    bpy.context.view_layer.objects.active = o
    if planar:
        m = o.modifiers.new("p", "DECIMATE")
        m.decimate_type, m.angle_limit = "DISSOLVE", math.radians(1.2)
        bpy.ops.object.modifier_apply(modifier="p")
    m = o.modifiers.new("t", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier="t")
    n = len(o.data.polygons)
    if n > target:
        m = o.modifiers.new("c", "DECIMATE")
        m.ratio = target / n
        bpy.ops.object.modifier_apply(modifier="c")
    print("MOBIL sederhana", o.name, n, "->", len(o.data.polygons))


def buang_dalam(o, arah=26):
    """Buang muka yang tidak pernah terlihat dari luar."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    t = BVHTree.FromBMesh(bm)
    D = []
    for i in range(arah):   # bola Fibonacci, tanpa arah dari bawah lantai
        z = 1 - (i + .5) / arah * 1.35
        r = math.sqrt(max(0, 1 - z * z))
        D.append(Vector((math.cos(i * 2.39996) * r, math.sin(i * 2.39996) * r, z)))
    buang = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        lihat = False
        for d in D:
            s = 1 if d.dot(n) > 0 else -1
            if t.ray_cast(c + n * s * .0008, d)[0] is None:
                lihat = True
                break
        if not lihat:
            buang.append(f)
    print("MOBIL buang dalam", len(buang), "dari", len(bm.faces))
    bmesh.ops.delete(bm, geom=buang, context="FACES")
    bm.to_mesh(o.data)
    bm.free()


def pulau_kecil(o, min_ukuran):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    lihat, buang = set(), []
    for v0 in bm.verts:
        if v0 in lihat:
            continue
        tumpuk, isi = [v0], []
        lihat.add(v0)
        while tumpuk:
            v = tumpuk.pop()
            isi.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in lihat:
                    lihat.add(w)
                    tumpuk.append(w)
        d = max(max(v.co[i] for v in isi) - min(v.co[i] for v in isi) for i in range(3))
        if d < min_ukuran:
            buang += isi
    bmesh.ops.delete(bm, geom=buang, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()


def warnai(o):
    """Livery fiktif. Bodinya satu mesh menyatu, jadi tepi tiap wilayah dipotong bidang dulu baru diberi bahan."""
    bm = bmesh.new()
    bm.from_mesh(o.data)

    def iris(p, n, syarat):
        fs = [f for f in bm.faces if syarat(f.calc_center_median())]
        geo = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
        bmesh.ops.bisect_plane(bm, geom=geo, plane_co=p, plane_no=Vector(n).normalized(), dist=1e-5)
    garis = [((2.25, 0, .55), (1, 0, -.75)), ((2.42, 0, .55), (1, 0, -.75)), ((.62, 0, .5), (1, 0, .9)), ((.50, 0, .5), (1, 0, .9))]
    sisi = lambda c, i: (c - Vector(garis[i][0])).dot(Vector(garis[i][1]))
    halo = lambda c: .90 < c.x < 2.02 and c.z > .748
    depan = lambda c: -.40 < c.x < .80 and abs(c.y) > .200 + .085 * c.x and c.z < .72
    belakang = lambda c: 2.93 < c.x < 3.42 and abs(c.y) > .27 and c.z < .74
    kokpit = lambda c: 1.17 < c.x < 2.0 and abs(c.y) < .265 and .20 < c.z < .748
    badan = lambda c: .30 < c.x < 3.42
    for p, n in garis:
        iris(p, n, badan)
    iris((0, 0, .165), (0, 0, 1), badan)
    iris((0, 0, .36), (.10, 0, 1), badan)
    for x in (-.40, .80, .90, 1.17, 2.0, 2.02, 2.93, 3.42):
        iris((x, 0, 0), (1, 0, 0), lambda c, x=x: abs(c.x - x) < .5)
    iris((0, 0, .748), (0, 0, 1), lambda c: .85 < c.x < 2.05)
    iris((0, 0, .72), (0, 0, 1), lambda c: -.40 < c.x < .8)
    iris((0, 0, .60), (0, 0, 1), lambda c: c.x > 3.3)
    iris((0, 0, 1.0), (0, 0, 1), lambda c: c.z > .9)
    for s in (1, -1):
        iris((0, s * .200, 0), (-.085 * s, 1, 0), lambda c: -.40 < c.x < .80)
        iris((0, s * .27, 0), (0, 1, 0), lambda c: 2.9 < c.x < 3.42)
        iris((0, s * .265, 0), (0, 1, 0), lambda c: 1.15 < c.x < 2.02 and c.z > .2)
        iris((0, s * .505, 0), (0, 1, 0), lambda c: c.x > 3.4 and c.z > .4)
        iris((0, s * .79, 0), (0, 1, 0), lambda c: c.x < -.3)
        iris((0, s * .42, 0), (0, 1, 0), lambda c: .8 < c.x < 1.2 and c.z > .58)
    urut = ["Cat", "CatGelap", "Karbon", "Aksen", "Kokpit"]
    for f in bm.faces:
        c = f.calc_center_median()
        x, y, z = c.x, abs(c.y), c.z
        if z > 1.0 or halo(c) or depan(c) or belakang(c):
            m = "Karbon"
        elif x > 3.42:
            m = "Karbon" if z < .60 else ("Aksen" if y > .505 else "Cat")
        elif x < -.40:
            m = "Aksen" if y > .79 else "Cat"
        elif kokpit(c):
            m = "Kokpit"
        elif .85 < x < 1.15 and y > .42 and z > .60:
            m = "CatGelap"                                   # spion
        elif z < .165 and x > .4:
            m = "Karbon"
        elif sisi(c, 0) > 0 > sisi(c, 1) or (sisi(c, 2) < 0 < sisi(c, 3) and y < .42):
            m = "Aksen"
        elif .4 < x and z < .36 - .10 * x and sisi(c, 1) < 0:
            m = "CatGelap"
        else:
            m = "Cat"
        f.material_index = urut.index(m)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    o.data.materials.clear()
    for n in urut:
        o.data.materials.append(bahan(n))
    bm.to_mesh(o.data)
    bm.free()


def halus(o, sudut=32):
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(sudut))


def roda(nama, seg):
    """Ban, pelek tertutup berlubang aksen, dan pita kompon. Sumbu putar = Y, pusat di asal."""
    belakang = nama[0] == "b"
    r, l = .359, .385 if belakang else .305
    luar = 1 if SUMBU[nama][1] > 0 else -1
    bm = bmesh.new()

    def putar(prof, mi, s=seg):
        cincin = [[bm.verts.new((math.cos(a) * q, y * luar, math.sin(a) * q)) for a in [i / s * math.tau for i in range(s)]] for q, y in prof]
        for a, b in zip(cincin, cincin[1:]):
            for i in range(s):
                f = bm.faces.new((a[i], a[(i + 1) % s], b[(i + 1) % s], b[i]))
                f.material_index = mi
        return cincin
    h = l / 2
    putar([(.232, -h + .01), (.262, -h), (.318, -h + .008), (.347, -h + .035), (r, -h * .45), (r, h * .45), (.347, h - .035), (.318, h - .008), (.262, h), (.232, h - .01)], 0)
    putar([(.268, h + .0008), (.300, h - .0045)], 2)
    c = putar([(.232, h - .012), (.222, h - .022), (.075, h - .050), (.060, h - .030), (.034, h - .026)], 1)
    bm.faces.new(c[-1]).material_index = 3
    c = putar([(.232, -h + .012), (.18, -h + .07), (.05, -h + .07)], 1, max(12, seg // 2))
    bm.faces.new(c[-1]).material_index = 1
    for k in range(5):   # bilah aksen membuat putaran roda terlihat
        a = k / 5 * math.tau
        u, v = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        P = [u * .085 - v * .011, u * .205 - v * .024, u * .205 + v * .024, u * .085 + v * .011]
        ys = [h - .0445, h - .0215, h - .0215, h - .0445]
        f = bm.faces.new([bm.verts.new((p.x, y * luar, p.z)) for p, y in zip(P, ys)])
        f.material_index = 3
        if f.normal.y * luar < 0 or True:
            f.normal_update()
            if f.normal.y * luar < 0:
                f.normal_flip()
    bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if f.material_index != 3])
    o = simpan_mesh(bm, f"Roda_{nama}")
    for n in ("Karet", "Velg", "Pita", "Aksen"):
        o.data.materials.append(bahan(n))
    halus(o, 40)
    x, y = SUMBU[nama]
    o.location = (x, y, .359 - .031)
    return o


def ao(objs, jarak=.5, n=40):
    """AO per titik sudut (kanal warna) dengan sinar BVH; cukup untuk lekuk bodi dan kolong."""
    bm = bmesh.new()
    for o in objs:
        me = o.data.copy()
        me.transform(o.matrix_world)
        bm.from_mesh(me)
    alas = [bm.verts.new(p) for p in ((-3, -3, -.031), (6, -3, -.031), (6, 3, -.031), (-3, 3, -.031))]
    bm.faces.new(alas)
    t = BVHTree.FromBMesh(bm)
    bm.free()
    D = [Vector((math.cos(i * 2.39996) * math.sqrt(1 - q * q), math.sin(i * 2.39996) * math.sqrt(1 - q * q), q)) for i in range(n) for q in [1 - 2 * (i + .5) / n]]
    for o in objs:
        me = o.data
        nilai = np.ones((len(me.vertices), 4), np.float32)
        for v in me.vertices:
            p, nr = o.matrix_world @ v.co, v.normal
            ada = tot = 0.0
            for d in D:
                w = d.dot(nr)
                if w <= .05:
                    continue
                tot += w
                h = t.ray_cast(p + nr * .004, d, jarak)
                if h[0] is not None:
                    ada += w * (1 - (h[3] / jarak) ** 1.5)
            nilai[v.index, :3] = max(.12, 1 - ada / max(tot, 1e-6)) ** 1.15
        a = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", nilai.ravel())


def ekspor(objs, nama):
    akar = bpy.data.objects.new("Mobil", None)
    SC.collection.objects.link(akar)
    # hidung ke +X dan pusat antara sumbu di asal, telapak ban di z=0
    akar.matrix_world = Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Translation((-1.55, 0, .031))
    for o in objs:
        o.parent = akar
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    for o in [akar, *objs]:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{nama}.glb", export_format="GLB", use_selection=True, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=True, export_texcoords=False)
    print("MOBIL", nama, sum(len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs), "segitiga", round(Path(f"{OUT}/{nama}.glb").stat().st_size / 1e6, 2), "MB")
    return akar


bm = muat()
buang_roda(bm)
kasar = simpan_mesh(bm, "Kasar")
sederhana(kasar, 170000)
pulau_kecil(kasar, .035)
buang_dalam(kasar)

for nama, target, seg in (("mobil-diam", 24500, 36), ("mobil-jauh", 5400, 18)):
    b = kasar.copy()
    b.data = kasar.data.copy()
    b.name = "Bodi"
    SC.collection.objects.link(b)
    if nama == "mobil-jauh":
        pulau_kecil(b, .11)
    sederhana(b, target, planar=False)
    warnai(b)
    halus(b, 38 if nama == "mobil-diam" else 55)
    rs = [roda(n, seg) for n in SUMBU]
    bpy.context.view_layer.update()
    ao([b, *rs], n=40 if nama == "mobil-diam" else 24)
    akar = ekspor([b, *rs], nama)
    for o in [akar, b, *rs]:
        o.hide_render = nama == "mobil-jauh"

kasar.hide_render = True
SC.render.engine = "BLENDER_WORKBENCH"
SC.display.shading.light = "STUDIO"
SC.display.shading.show_cavity = True
SC.display.shading.color_type = "MATERIAL"
SC.world = bpy.data.worlds.new("w")
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
SC.collection.objects.link(cam)
SC.camera, cam.data.lens = cam, 60
SC.render.resolution_x, SC.render.resolution_y = 900, 520
for i, a in enumerate(((1, -1, .6), (-1, -1, .6), (0, -.02, 1), (.2, -1, .12))):
    if i == 3:
        for o in bpy.data.objects:
            if o.type == "MESH" and o != kasar:
                o.hide_render = not o.hide_render
    cam.location = Vector((0, 0, .4)) + Vector(a).normalized() * 9
    cam.rotation_euler = (Vector((0, 0, .4)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    SC.render.filepath = f"{PREV}/mobil_{i}.png"
    bpy.ops.render.render(write_still=True)
