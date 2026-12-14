"""Blender half of sheet.py: render a clip of tools/prop/anims.blend as stills from three sides (Workbench, a second a
frame), into --out. Run through sheet.py (it builds the grid); standalone:

    blender -b tools/prop/anims.blend --python tools/prop/contact_sheet.py -- <outdir> <clip> <frames> [size=360]

<frames> is a count (evenly spaced over the clip, the loop's last frame left out) or a comma list ("0,10,20").
Skin is orange, the phone grey with blue inner screens, so a finger or a forearm through the glass shows.
Cameras sit in the ped's own space (forward / right / up from the face, as anim_rig.py's Body): 3q = in front, to the
ped's right; side = from the right; back = over the right shoulder.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

out, clip, frames = sys.argv[sys.argv.index('--') + 1:][:3]
size = int(sys.argv[sys.argv.index('--') + 4]) if len(sys.argv) > sys.argv.index('--') + 4 else 360
os.makedirs(out, exist_ok=True)
scn = bpy.context.scene
arm = bpy.data.objects['mp_m_freemode_01']
prop = [o for o in bpy.data.objects if o.type == 'ARMATURE' and o is not arm][0]
action = bpy.data.actions[clip]
arm.animation_data.action = action
n = int(action.frame_end)
loops = bool(action.get('loops'))
if ',' in frames or (frames.isdigit() and int(frames) > n):
    picks = [int(x) for x in frames.split(',')]
else:
    k = int(frames)
    span = n if not loops else n * (k - 1) / float(k)   # a loop's last frame is its first again
    picks = sorted(set(round(span * i / max(k - 1, 1)) for i in range(k)))

for o in bpy.data.objects:
    if o.type != 'MESH':
        continue
    if o.parent is prop:
        o.color = (0.1, 0.2, 0.9, 1) if o.name.startswith('screen') else (0.55, 0.55, 0.55, 1)
    elif len(o.data.vertices) > 100:
        o.color = (0.95, 0.55, 0.35, 1)

head_rest = arm.data.bones['SKEL_Head'].head_local
eyes = (arm.data.bones['FB_L_Eye_045'].head_local + arm.data.bones['FB_R_Eye_045'].head_local) / 2.0
F = eyes - head_rest
F.z = 0.0
F.normalize()
U = Vector((0.0, 0.0, 1.0))
R = F.cross(U).normalized()

cam_data = bpy.data.cameras.new('sheet')
cam_data.angle = math.radians(40)
cam = bpy.data.objects.new('sheet', cam_data)
scn.collection.objects.link(cam)
scn.camera = cam
scn.render.engine = 'BLENDER_WORKBENCH'
scn.display.shading.light = 'STUDIO'
scn.display.shading.color_type = 'OBJECT'
scn.render.resolution_x = scn.render.resolution_y = size

# (offset from the chest target: forward, right, up) metres; the target is the chest, a little forward
VIEWS = {'3q': (1.15, 1.0, 0.35), 'side': (0.0, 1.5, 0.25), 'back': (-1.0, 0.8, 0.45)}

# CLOSE=1 (sheet.py --close): the cameras orbit the phone instead of the chest: from the eyes, the ped's left, the front
# (the back of the phone and the fingers), and above. Shows a thumb through the glass.
CLOSE = {'eye': (-0.30, 0.0, 0.14), 'left': (0.12, -0.42, 0.10), 'front': (0.55, 0.0, 0.12), 'top': (0.0, 0.0, 0.5)}
if os.environ.get('CLOSE'):
    VIEWS = CLOSE
    cam_data.angle = math.radians(32)

def phone_centre():
    pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' and o.parent is prop for c in o.bound_box]
    return sum(pts, Vector()) / len(pts)

for f in picks:
    scn.frame_set(f)
    bpy.context.view_layer.update()
    chest = arm.matrix_world @ arm.pose.bones['SKEL_Spine3'].head
    target = phone_centre() if os.environ.get('CLOSE') else chest + F * 0.12 + U * 0.12
    for name, (a, b, c) in VIEWS.items():
        cam.location = target + F * a + R * b + U * c
        cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scn.render.filepath = os.path.join(out, '%s_f%03d.png' % (name, f))
        bpy.ops.render.render(write_still=True)
print('SHEET', clip, picks)
