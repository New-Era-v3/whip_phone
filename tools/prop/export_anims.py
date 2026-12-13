"""Export tools/prop/anims.blend's phone clips as the clip dictionary nerp_duo_anims (plan 015, phase 3).

Run headless from the server root, after anim_rig.py (or after the owner's edits in Blender, saved):

    & "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b "resources/[whip]/whip_phone/tools/prop/anims.blend" --python "resources/[whip]/whip_phone/tools/prop/export_anims.py"
    powershell -NoProfile -File "resources/[whip]/whip_phone/tools/prop/ycd_to_bin.ps1" -Name nerp_duo_anims

It writes tools/prop/out/nerp_duo_anims.ycd.xml (Sollumz writes clip dictionaries only as CodeWalker XML; the second
command makes the binary .ycd), one clip per action named in CLIPS, each on the ped skeleton's own bone tags. It also
prints config.lua's Config.PropAnims sync windows, read from where each action's "duo_fold" curve starts and stops
moving: the game turns the hinge over that window with the same smoothstep, so paste them if they changed.
"""
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
OUT_DIR = os.path.join(HERE, 'out')
DICT = 'nerp_duo_anims'
PED = 'mp_m_freemode_01'
CLIPS = ('take_out', 'closed_idle', 'unfold', 'open_idle', 'fold', 'typing', 'call_ear', 'put_away')

from bl_ext.user_default.sollumz.sollumz_properties import SollumType  # noqa: E402
from bl_ext.user_default.sollumz.ycd.ycdimport import create_clip_dictionary_template, create_anim_obj  # noqa: E402
from bl_ext.user_default.sollumz.tools.animationhelper import action_fcurves  # noqa: E402


def log(*a):
    print('[export_anims]', *a, flush=True)


def fold_window(action, n):
    """The frames where duo_fold starts and stops changing, as clip phases (0..1)."""
    fc = next((c for c in action_fcurves(action) if c.data_path == '["duo_fold"]'), None)
    if fc is None:
        return None
    vals = [fc.evaluate(f) for f in range(n + 1)]
    lo, hi = vals[0], vals[-1]
    if abs(hi - lo) < 0.5:
        return None
    moving = [f for f in range(1, n + 1) if abs(vals[f] - vals[f - 1]) > 1e-4]
    return (moving[0] - 1) / n, moving[-1] / n


def main():
    scn = bpy.context.scene
    fps = scn.render.fps / scn.render.fps_base
    arm = bpy.data.objects[PED]
    tags = {b.name: b.bone_properties.tag for b in arm.data.bones}
    for o in [o for o in bpy.data.objects if o.sollum_type in (SollumType.CLIP_DICTIONARY, SollumType.CLIPS,
                                                                SollumType.ANIMATIONS, SollumType.ANIMATION,
                                                                SollumType.CLIP)]:
        bpy.data.objects.remove(o)
    cd, clips, anims = create_clip_dictionary_template(DICT)
    windows = {}
    for name in CLIPS:
        action = bpy.data.actions.get(name)
        if action is None:
            raise SystemExit('[export_anims] no action %r in the .blend' % name)
        n = int(round(action.frame_end - action.frame_start))
        bones = sorted({c.data_path.split('"')[1] for c in action_fcurves(action) if c.data_path.startswith('pose.bones')})
        missing = [b for b in bones if b not in tags]
        if missing:
            raise SystemExit('[export_anims] %s keys bones the ped has not: %s' % (name, missing))
        anim = create_anim_obj(SollumType.ANIMATION)
        anim.name = 'nerp_duo_' + name
        anim.parent = anims
        ap = anim.animation_properties
        ap.target_id_type = 'ARMATURE'
        ap.target_id = arm.data
        ap.hash = 'nerp_duo_' + name
        ap.action = action
        clip = create_anim_obj(SollumType.CLIP)
        clip.name = name
        clip.parent = clips
        cp = clip.clip_properties
        cp.hash = name
        cp.name = name + '.clip'
        cp.duration = n / fps
        ca = cp.animations.add()
        ca.animation = anim
        ca.start_frame, ca.end_frame = int(action.frame_start), int(action.frame_end)
        w = fold_window(action, n)
        if w:
            windows[name] = w
        log('clip %-11s %3d frames %.2f s, %d bones, tags %s' % (
            name, n, n / fps, len(bones), ','.join(str(tags[b]) for b in bones[:6]) + (',...' if len(bones) > 6 else '')))
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    cd.select_set(True)
    bpy.context.view_layer.objects.active = cd
    os.makedirs(OUT_DIR, exist_ok=True)
    res = bpy.ops.sollumz.export_assets(
        directory=OUT_DIR, direct_export=True, use_custom_settings=True,
        target_formats={'NATIVE'}, target_versions={'GEN9'}, limit_to_selected=True,
        export_ytyps=False, export_ymaps=False, export_ytds=False)
    log('export', res, os.path.join(OUT_DIR, DICT + '.ycd.xml'))
    for name, (a, b) in windows.items():
        log('config.lua Config.PropAnims: %s = { from = %.4f, to = %.4f },' % (name, a, b))
    # the clip dictionary objects are build output: not saved back into the owner's working file
    bpy.data.objects.remove(cd)
    for o in [o for o in bpy.data.objects if o.sollum_type in (SollumType.CLIPS, SollumType.ANIMATIONS,
                                                                SollumType.ANIMATION, SollumType.CLIP)]:
        bpy.data.objects.remove(o)


main()
