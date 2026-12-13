"""Build the Duo prop (plan 015, phase 1): nerp_duo.ydr, nerp_duo_live.ydr, nerp_duo.ytyp and the fold clip.

Run headless from the server root (Sollumz loads on its own):

    python -I "resources/[whip]/whip_phone/tools/prop/extract_glb.py"
    & "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --python "resources/[whip]/whip_phone/tools/prop/build_prop.py" -- [--palette newera]

It starts from tools/prop/duo.glb (the page's own model), writes the DDS textures to tools/prop/textures/, exports
gen9 native files to tools/prop/out/ (and nerp_duo_prop.ycd.xml, which ycd_to_bin.ps1 turns into the binary .ycd),
and saves tools/prop/nerp_duo.blend for hand edits. Copying the outputs into stream_enhanced/ is a separate step
(see README.md), so a bad build never lands in the game by itself.

Axes after the glTF import (checked 2026-12-12): Blender X = across the open phone (cover half x < 0, main half
x > 0), Y = thickness (inner screens on the y = 0 plane facing -Y, back glass and cover screen on +Y), Z = the phone's
length. The hinge axis is Blender Z through the origin.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True        # no __pycache__ inside the resource
sys.path.insert(0, HERE)
import prop_textures as T  # noqa: E402

from bl_ext.user_default.sollumz.sollumz_properties import SollumType  # noqa: E402
from bl_ext.user_default.sollumz.tools.drawablehelper import convert_obj_to_model  # noqa: E402
from bl_ext.user_default.sollumz.ydr.shader_materials import create_shader  # noqa: E402
from bl_ext.user_default.sollumz.ydr.operators.materials import post_create_shader_update_object  # noqa: E402
from bl_ext.user_default.sollumz.ycd.ycdimport import create_clip_dictionary_template, create_anim_obj  # noqa: E402

GLB = os.path.join(HERE, 'duo.glb')
TEX_DIR = os.path.join(HERE, 'textures')
OUT_DIR = os.path.join(HERE, 'out')
BLEND = os.path.join(HERE, 'nerp_duo.blend')

FPS = 30
FOLD_FRAMES = 60                       # the fold clip: frame 0 = shut, frame 60 = open flat (180 degrees)
# Bone tags are NOT chosen by hand: each bone keeps Sollumz's automatic tag, the game's own rule for a prop's bones
# (root 0, any other bone ElfHash(upper(name)) % 0xFE8F + 0x170, BoneProperties.calc_tag_hash). The game finds an
# object's bone by name through that hash, so hand-picked tags (1001/1002, phase 1) left GetEntityBoneIndexByName
# 'hinge' at -1 and the fold clip's track (written with the same tag) driving nothing (third in-game test).
BONES = ('root', 'hinge', 'cover')
BONE_DOF_FLAGS = ('RotX', 'RotY', 'RotZ', 'TransX', 'TransY', 'TransZ')
LOD_DIST = 30.0
# The whole phone, 15 % over the glb's real-world size: at 1.0 it read as too small in the hand in game (owner,
# 2026-12-12). Applied to the meshes as they come in, so bones, the fold check and the bounds all follow; UVs and
# textures are untouched, and the fold clip only turns the hinge (no translation to scale).
SCALE = 1.15

# Which bone carries each glb mesh: the cover half swings on the hinge, everything else stays on the root.
COVER_MESHES = {'cover_body', 'cover_punch', 'screen_cover', 'screen_inner_L'}

# html/core/duo.js FINISH (black titanium), as sRGB. Materials missing here keep the glb's own base colour.
FINISH = {
    'duo_titanium': 0x3a3a3e,
    'duo_hinge': 0x1d1d20,
    'duo_back_glass': 0x141416,
    'duo_lens_ring': 0x3a3a3e,
    'duo_flash': 0xe8e2cf,
}
# glb material -> (Sollumz shader, shader parameters). spec.sps also gets a white spec map (nerp_duo_spec).
SHADERS = {
    'duo_titanium': ('spec.sps', {'specularIntensityMult': 1.0, 'specularFalloffMult': 120.0}),
    'duo_lens_ring': ('spec.sps', {'specularIntensityMult': 1.0, 'specularFalloffMult': 120.0}),
    'duo_hinge': ('spec.sps', {'specularIntensityMult': 0.35, 'specularFalloffMult': 30.0}),
    'duo_back_glass': ('spec.sps', {'specularIntensityMult': 0.3, 'specularFalloffMult': 40.0}),
    'duo_lens': ('spec.sps', {'specularIntensityMult': 1.0, 'specularFalloffMult': 200.0}),
    'duo_bezel': ('default.sps', {}),
    'duo_black': ('default.sps', {}),
    'duo_flash': ('default.sps', {}),
    'duo_screen_cover': ('emissive.sps', {'emissiveMultiplier': 1.5}),
    'duo_screen_inner': ('emissive.sps', {'emissiveMultiplier': 1.5}),
}
# The screen texture names (texture name = DDS file name). nerp_duo bakes the wallpaper; nerp_duo_live is black
# until the phone's browser replaces it.
SCREEN_TEX = {
    'nerp_duo': {'duo_screen_cover': 'nerp_duo_cover', 'duo_screen_inner': 'nerp_duo_inner'},
    'nerp_duo_live': {'duo_screen_cover': 'nerp_duo_live_cover', 'duo_screen_inner': 'nerp_duo_live_inner'},
}
# THE LIVE SCREENS LIVE IN A .YTD OF THEIR OWN (plan 015 phase 2). AddReplaceTexture finds the texture it swaps by
# dictionary name in the game's texture dictionary store, which holds .ytd files, not a drawable's embedded textures;
# every working swap in this server (whip_fuel's dials, the Vinewood sign, the ATMs) targets a .ytd. So nerp_duo_live's
# two screen textures are NOT embedded: the drawable names them, and nerp_duo_live.ytd (the archetype's texture
# dictionary, same name) holds them. Its body textures stay embedded. nerp_duo keeps everything embedded.
LIVE_TXD = 'nerp_duo_live'


def log(*a):
    print('[build_prop]', *a, flush=True)


def arg(name, default):
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return argv[argv.index(name) + 1] if name in argv and argv.index(name) + 1 < len(argv) else default


def linear_to_srgb(c):
    return [12.92 * x if x <= 0.0031308 else 1.055 * (x ** (1 / 2.4)) - 0.055 for x in c]


def hex3(n):
    return [((n >> 16) & 255) / 255.0, ((n >> 8) & 255) / 255.0, (n & 255) / 255.0]


# ---- 1. the model ---------------------------------------------------------------------------------------------------

def import_glb():
    # Empty the startup scene by hand: read_factory_settings would also reset the preferences, and with them switch
    # Sollumz off (its bone, material and archetype properties would vanish).
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions,
                 bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for item in list(coll):
            coll.remove(item)
    bpy.context.scene.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=GLB)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    # SCALE baked into the vertices (about the origin, which is on the hinge), so every object keeps its own transform
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.matrix_world = Matrix.Scale(SCALE, 4) @ o.matrix_world
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
    for o in [o for o in bpy.data.objects if o.type == 'EMPTY']:
        bpy.data.objects.remove(o)
    # Base colours of the glb's materials (sRGB), before they are replaced.
    base = {}
    for m in bpy.data.materials:
        bsdf = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
        if bsdf:
            base[m.name] = linear_to_srgb(list(bsdf.inputs['Base Color'].default_value)[:3])
    log('imported', len(meshes), 'meshes; materials', sorted(base))
    return meshes, base


def build_armature(meshes):
    data = bpy.data.armatures.new('nerp_duo_skel')
    arm = bpy.data.objects.new('nerp_duo', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = data.edit_bones
    root = eb.new('root')
    root.head, root.tail = (0, 0, 0), (0, 0, 0.02)
    # The hinge sits on the inner screens' plane (y = 0), on the spine (x = 0): turning it 180 degrees about Z lays the
    # cover's inner face exactly on the main half's inner face, with nothing passing through.
    hinge = eb.new('hinge')
    hinge.head, hinge.tail = (0, 0, 0), (0, 0, 0.02)
    hinge.parent = root
    cover = eb.new('cover')
    cover.head, cover.tail = (-0.042 * SCALE, 0, 0), (-0.042 * SCALE, 0, 0.02)
    cover.parent = hinge
    bpy.ops.object.mode_set(mode='OBJECT')
    for name in BONES:
        bp = data.bones[name].bone_properties
        bp.use_manual_tag = False          # the automatic (name-hash) tag: see BONES
        # The bone's degrees of freedom. GTA's animation system only writes a clip's track to a bone whose skeleton
        # flags allow that motion: without RotX/Y/Z the fold clip plays but the hinge never turns (first in-game
        # test, 2026-12-12). Every bone gets rotation and translation, as vanilla prop skeletons do.
        bp.flags.clear()
        for flag in BONE_DOF_FLAGS:
            bp.flags.add().name = flag
    arm.sollum_type = SollumType.DRAWABLE
    dp = arm.drawable_properties
    dp.lod_dist_high = dp.lod_dist_med = dp.lod_dist_low = dp.lod_dist_vlow = LOD_DIST

    for o in meshes:
        bone = 'cover' if o.name in COVER_MESHES else 'root'
        vg = o.vertex_groups.new(name=bone)
        vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
        mod = o.modifiers.new('Armature', 'ARMATURE')
        mod.object = arm
        o.parent = arm
        convert_obj_to_model(o)
    log('armature: bones', {b.name: b.bone_properties.tag for b in data.bones})
    return arm


def hinge_quat(arm, angle):
    """Pose rotation of the hinge bone for a turn of `angle` radians about world Z (the hinge axis)."""
    m = arm.data.bones['hinge'].matrix_local.to_3x3()
    r = Matrix.Rotation(angle, 3, 'Z')
    return (m.inverted() @ r @ m).to_quaternion()


def check_fold(arm, meshes):
    """Fold the cover shut and print where both halves end up: the cover must lie wholly on the inner side
    (y <= 0) and the main half wholly behind it (y >= 0), so nothing passes through."""
    pb = arm.pose.bones['hinge']
    ok = True
    for deg in (0, 90, 180):
        pb.rotation_quaternion = hinge_quat(arm, math.radians(deg))
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        boxes = {'cover': [], 'main': []}
        for o in meshes:
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            pts = [ev.matrix_world @ v.co for v in me.vertices]
            ev.to_mesh_clear()
            boxes['cover' if o.name in COVER_MESHES else 'main'] += pts
        for k, pts in boxes.items():
            mn = [round(min(p[i] for p in pts), 5) for i in range(3)]
            mx = [round(max(p[i] for p in pts), 5) for i in range(3)]
            log('fold %3d deg: %-5s min %s max %s' % (deg, k, mn, mx))
            if deg == 180:
                if k == 'cover' and mx[1] > 1e-4:
                    ok = False
                if k == 'main' and mn[1] < -1e-4:
                    ok = False
    pb.rotation_quaternion = Quaternion()
    bpy.context.view_layer.update()
    log('fold check:', 'OK, the shut halves do not overlap' if ok else 'FAILED: the halves overlap when shut')
    if not ok:
        raise SystemExit(1)


# ---- 2. textures and materials --------------------------------------------------------------------------------------

def make_textures(base, palette):
    os.makedirs(TEX_DIR, exist_ok=True)
    files = {}

    def dds(name, img):
        path = os.path.join(TEX_DIR, name + '.dds')
        mips = T.write_dds(path, img)
        files[name] = path
        log('texture', name, '%dx%d' % (img.shape[1], img.shape[0]), mips, 'mips')

    for mat, (shader, _) in SHADERS.items():
        if shader == 'emissive.sps':
            continue
        rgb = hex3(FINISH[mat]) if mat in FINISH else base.get(mat, [0.2, 0.2, 0.2])
        dds('nerp_duo_' + mat[4:], T.solid(rgb))
    dds('nerp_duo_spec', T.solid([1, 1, 1]))
    wall = T.screen_atlas(palette, 1024, 1300)
    dds('nerp_duo_cover', wall)
    dds('nerp_duo_inner', wall)
    black = T.solid([0, 0, 0], 16)
    dds('nerp_duo_live_cover', black)
    dds('nerp_duo_live_inner', black)
    return files


def load_image(path):
    img = bpy.data.images.load(path, check_existing=True)
    return img


def set_param(mat, name, value):
    node = mat.node_tree.nodes.get(name)
    if node is None or not hasattr(node, 'set'):
        log('WARNING: shader', mat.shader_properties.filename, 'has no parameter', name)
        return
    node.set(0, value)


def build_materials(meshes, files):
    new = {}
    for old_name, (shader, params) in SHADERS.items():
        mat = create_shader(shader)
        mat.name = 'nerp_' + old_name
        tex = SCREEN_TEX['nerp_duo'].get(old_name, 'nerp_duo_' + old_name[4:])
        diff = mat.node_tree.nodes['DiffuseSampler']
        diff.image = load_image(files[tex])
        diff.texture_properties.embedded = True
        spec = mat.node_tree.nodes.get('SpecSampler')
        if spec is not None:
            spec.image = load_image(files['nerp_duo_spec'])
            spec.texture_properties.embedded = True
        for k, v in params.items():
            set_param(mat, k, v)
        new[old_name] = mat
    for o in meshes:
        for slot in o.material_slots:
            if slot.material and slot.material.name in new:
                slot.material = new[slot.material.name]
        for slot in o.material_slots:
            post_create_shader_update_object(o, slot.material)
        # Vertex colours white: the shaders multiply by them.
        for attr in o.data.color_attributes:
            vals = [1.0] * (len(attr.data) * 4)
            attr.data.foreach_set('color', vals)
    return new


# ---- 3. screen UVs = the DUI atlas ----------------------------------------------------------------------------------

def remap_uvs(meshes):
    """Move each screen's UVs into its region of the 2048 x 2600 atlas. Blender's v runs bottom-up (v = 1 is the
    image's top row); Sollumz flips v on export, as GTA reads it top-down. The glb's own orientation is kept: it is
    the one the page's 3D Duo shows the screens with."""
    aw, ah = T.ATLAS_W, T.ATLAS_H

    def rect(x, y, w, h):          # atlas px rect (y down) -> u0, v0 (bottom), du, dv in Blender UV space
        return x / aw, 1 - (y + h) / ah, w / aw, h / ah

    ix, iy, iw, ih = T.INNER
    regions = {
        # the glb maps inner_L to u 0..0.5 and inner_R to u 0.5..1, v 0..1
        'screen_inner_L': (0.0, 0.5, rect(ix, iy, T.SEAM[0] - ix, ih)),
        'screen_inner_R': (0.5, 0.5, rect(T.SEAM[1], iy, ix + iw - T.SEAM[1], ih)),
        'screen_cover': (0.0, 1.0, rect(*T.COVER)),
    }
    for o in meshes:
        uv = o.data.uv_layers[0] if o.data.uv_layers else None
        if uv is None:
            continue
        if o.name in regions:
            u_from, u_span, (u0, v0, du, dv) = regions[o.name]
            for d in uv.data:
                u, v = d.uv
                d.uv = (u0 + (u - u_from) / u_span * du, v0 + v * dv)
            us = [d.uv[0] * aw for d in uv.data]
            vs = [(1 - d.uv[1]) * ah for d in uv.data]
            log('uv %-15s atlas px x %.1f..%.1f  y %.1f..%.1f' % (o.name, min(us), max(us), min(vs), max(vs)))
        else:
            # Body parts sample a solid colour: any point will do.
            for d in uv.data:
                d.uv = (0.5, 0.5)


# ---- 4. the fold clip (method b) ------------------------------------------------------------------------------------

def build_fold_clip(arm):
    """nerp_duo_prop / fold: the hinge from shut (frame 0, 180 degrees) to open flat (frame 60, rest). Every frame is
    keyed: GTA interpolates quaternions linearly between frames, so a two-key 180 degree turn would cut the corner."""
    arm.animation_data_create()
    pb = arm.pose.bones['hinge']
    pb.rotation_mode = 'QUATERNION'
    prev = None
    for f in range(FOLD_FRAMES + 1):
        q = hinge_quat(arm, math.pi * (1 - f / FOLD_FRAMES))
        if prev is not None and prev.dot(q) < 0:
            q.negate()
        prev = q.copy()
        pb.rotation_quaternion = q
        pb.keyframe_insert('rotation_quaternion', frame=f)
    action = arm.animation_data.action
    action.name = 'nerp_duo_fold'
    arm.animation_data.action = None
    pb.rotation_quaternion = Quaternion()

    cd, clips, anims = create_clip_dictionary_template('nerp_duo_prop')
    anim = create_anim_obj(SollumType.ANIMATION)
    anim.name = 'nerp_duo_fold'
    anim.parent = anims
    ap = anim.animation_properties
    ap.target_id_type = 'ARMATURE'
    ap.target_id = arm.data
    ap.hash = 'nerp_duo_fold'
    ap.action = action
    clip = create_anim_obj(SollumType.CLIP)
    clip.name = 'fold'
    clip.parent = clips
    cp = clip.clip_properties
    cp.hash = 'fold'
    cp.name = 'fold.clip'
    cp.duration = FOLD_FRAMES / FPS
    ca = cp.animations.add()
    ca.animation = anim
    ca.start_frame, ca.end_frame = 0, FOLD_FRAMES
    log('clip nerp_duo_prop/fold:', FOLD_FRAMES, 'frames at', FPS, 'fps, bone hinge (tag %d)' % arm.data.bones['hinge'].bone_properties.tag)
    return cd


# ---- 5. export ------------------------------------------------------------------------------------------------------

def select_only(objs):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]


def export(objs, ytyps=False, ytds=False):
    select_only(objs)
    res = bpy.ops.sollumz.export_assets(
        directory=OUT_DIR, direct_export=True, use_custom_settings=True,
        target_formats={'NATIVE'}, target_versions={'GEN9'},
        limit_to_selected=True, exclude_skeleton=False, apply_transforms=False,
        export_ytyps=ytyps, export_ytyps_include='ALL', export_ymaps=False,
        export_ytds=ytds, export_ytds_include='ALL')
    log('export', [o.name for o in objs] or ('ytd' if ytds else 'ytyp'), res)


def set_screen_images(new_mats, files, variant):
    for mat_name, tex in SCREEN_TEX[variant].items():
        node = new_mats[mat_name].node_tree.nodes['DiffuseSampler']
        node.image = load_image(files[tex])
        # nerp_duo_live's screens come from nerp_duo_live.ytd (LIVE_TXD): named by the drawable, not embedded in it
        node.texture_properties.embedded = variant != 'nerp_duo_live'


def build_live_ytd(files):
    """nerp_duo_live.ytd: the live screens' two black placeholders, the textures the phone's browser replaces."""
    txds = bpy.context.scene.sz_txds
    while len(txds.texture_dictionaries):
        txds.texture_dictionaries.remove(0)
    txd = txds.new_texture_dictionary(LIVE_TXD)
    for tex in SCREEN_TEX['nerp_duo_live'].values():
        txd.new_texture(load_image(files[tex]))
    log('ytd', LIVE_TXD, 'textures', [t.get_name() for t in txd.textures])


def build_ytyp(arm):
    sc = bpy.context.scene
    sc.ytyps.clear()
    ytyp = sc.ytyps.add()
    ytyp.name = 'nerp_duo'
    for name in ('nerp_duo', 'nerp_duo_live'):
        a = ytyp.new_archetype()
        a.asset = arm                      # bounds come from the drawable (open flat: the largest shape)
        a.name = name
        a.asset_name = name
        a.texture_dictionary = name        # embedded textures: the dictionary is the drawable's own name
        a.clip_dictionary = 'nerp_duo_prop'
        a.physics_dictionary = ''
        a.lod_dist = LOD_DIST
        a.hd_texture_dist = 5.0
        a.flags.flag10 = True              # Has Anim (YCD): the fold clip
        # Dynamic: an archetype without it is built as a plain building-like object, and the game gives such an
        # entity no animation player, so PlayEntityAnim has nothing to drive. Vanilla animated props (doors, the
        # flip phones) carry it. Second in-game test (2026-12-12): the lid still did not move with flag10 alone.
        a.flags.flag18 = True
    log('ytyp nerp_duo: archetypes', [a.name for a in ytyp.archetypes])


def main():
    palette = arg('--palette', 'newera')
    if palette not in T.PALETTES:
        raise SystemExit('unknown palette %r (have %s)' % (palette, sorted(T.PALETTES)))
    os.makedirs(OUT_DIR, exist_ok=True)
    meshes, base = import_glb()
    arm = build_armature(meshes)
    check_fold(arm, meshes)
    files = make_textures(base, palette)
    new_mats = build_materials(meshes, files)
    remap_uvs(meshes)
    cd = build_fold_clip(arm)
    build_ytyp(arm)

    export([arm])                                  # nerp_duo: the static screens
    set_screen_images(new_mats, files, 'nerp_duo_live')
    arm.name = 'nerp_duo_live'
    export([arm])                                  # nerp_duo_live: its own screen texture names
    arm.name = 'nerp_duo'
    set_screen_images(new_mats, files, 'nerp_duo')
    export([], ytyps=True)                         # nerp_duo.ytyp: both archetypes
    build_live_ytd(files)
    export([], ytds=True)                          # nerp_duo_live.ytd: the live screens' textures
    export([cd])                                   # nerp_duo_prop.ycd.xml (Sollumz writes clip dictionaries as XML)

    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    log('saved', BLEND)
    for root, _, names in os.walk(OUT_DIR):
        for n in names:
            p = os.path.join(root, n)
            log('out', os.path.relpath(p, OUT_DIR), os.path.getsize(p), 'bytes')


main()
