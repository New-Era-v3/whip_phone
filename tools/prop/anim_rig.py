"""Build tools/prop/anims.blend: the stock freemode ped with the Duo in its right hand, and a ROUGH first pass of the
eight phone clips (plan 015, phase 3), for the owner to refine in Blender. export_anims.py turns the result into
stream_enhanced/nerp_duo_anims.ycd.

Run headless from the server root (Sollumz loads on its own):

    & "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --python "resources/[whip]/whip_phone/tools/prop/anim_rig.py" -- [--game "<GTA V folder>"]

THE PED comes from the game install (Sollumz reads .rpf archives itself): mp_m_freemode_01.yft is the freemode
skeleton with its real bone tags (PH_R_Hand 28422, SKEL_R_Hand 57005, ...), which the clips' tracks must carry; the
head, upper body, legs and feet drawables are imported on it as a reference body (no textures). The game folder is
--game, else Sollumz's saved one, else the usual Steam / Rockstar places. Legacy GTA V's archives are read (the ped
skeleton is the same on Enhanced).

THE PROP is tools/prop/nerp_duo.blend's phone, held on PH_R_Hand by the GRIP below: exactly what client/prop.lua's
AttachEntityToEntity does in game. Its hinge is driven by the ped's custom property "duo_fold" (0 shut .. 1 open),
which every action keys, so switching the action shows the lid where the game will put it.

THE ROUGH PASS is made by solving the arms (two-bone IK with a pole, hand orientation exact, the hand's twist given to
the forearm) to where a small pose table puts the phone: in front of the eyes (shut, or open in both hands), at the
right hip pocket, at the right ear. During unfold and fold the left hand is solved onto the lid's free edge as the
hinge turns, so it holds the lid all the way. Only the arms, hands, fingers, clavicles, neck and head are keyed (the
neck and head turn to the phone, the shoulder rides toward the hand: THE HEAD AND THE SHOULDERS): the spine and the legs
are left to whatever else the ped plays (the clips run upper body, flag 49).
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
BLEND_OUT = os.path.join(HERE, 'anims.blend')
PROP_BLEND = os.path.join(HERE, 'nerp_duo.blend')
FPS = 30
PED = 'mp_m_freemode_01'
PEDS_RPF = ('x64v.rpf', 'models', 'cdimages', 'streamedpeds_mp.rpf')
BODY = ('head_000_r.ydd', 'uppr_000_r.ydd')   # head and arms: the clips move nothing below the chest
GAME_GUESSES = (
    r'D:\SteamLibrary\steamapps\common\Grand Theft Auto V',
    r'C:\Program Files (x86)\Steam\steamapps\common\Grand Theft Auto V',
    r'C:\Program Files\Rockstar Games\Grand Theft Auto V',
    r'C:\Program Files\Epic Games\GTAV',
)

# ---- THE GRIP (keep client/prop.lua's GRIP in step: this script prints it) ------------------------------------------
# The phone lies in the right hand, its screens facing out of the palm, its back on the palm and fingers, the hand on
# its lower half: the fingers reach toward the hinge (up-left as you look at the screen, GRIP_YAW) and, shut, wrap the
# spine onto the glass (open, they lie behind the lid); the thumb hooks round the free edge (FINGERS 'shut').
# GRIP_AT and FINGERS 'shut' were searched against the ped's hand mesh (no vertex through the glass or the free edge,
# fingertips round the spine, the screen uncovered: owner feedback 2026-12-12; the palm-centred grip put the thumb
# through the screen and the fingers in the air past the top edge).
PALM = 0.026          # PH_L_Hand to the palm's skin, along the palm's normal (metres; the hand mesh): the left grip
GRIP_YAW = 35.0       # degrees the fingers point up from straight across the phone
GRIP_AT = (0.027, 0.053, -0.033)   # the main half's back centre in PH_R_Hand's frame: x along the fingers, y toward
                                   # the thumb, z out of the back of the hand (the palm faces -z)
# The left hand on the open lid: palm on the lid's back near its free edge, fingers up, thumb round the edge in front.
LEFT_IN = 0.012       # palm centre this far in from the lid's free edge
LEFT_DOWN = -0.012    # and this far below the phone's middle (negative: above it; clears the right hand's fingers)
LEFT_YAW = 8.0        # fingers this many degrees from straight up, toward the hinge (more crossed the right hand's)

# ---- THE CLIPS -------------------------------------------------------------------------------------------------------
# name: (frames, loops). Clip phase = frame / frames. The sync windows are frames, and must match
# config.lua Config.PropAnims (export_anims.py prints the lines).
CLIPS = {
    'take_out': (30, False),
    'closed_idle': (120, True),
    'unfold': (40, False),
    'open_idle': (120, True),
    'fold': (40, False),
    'typing': (60, True),
    'call_ear': (120, True),
    'put_away': (27, False),
}
UNFOLD_SYNC = (10, 32)     # phase 0.25 .. 0.8: the hinge goes 0 -> 1 (smoothstep) between these frames
FOLD_SYNC = (8, 30)        # phase 0.2 .. 0.75: the hinge goes 1 -> 0
TWO_HANDED = {'unfold', 'open_idle', 'fold', 'typing'}

# Where the phone is, from the eyes (between FB_L_Eye_045 and FB_R_Eye_045): (forward, right, up) metres. 'c' places
# the SHUT phone's centre, 'o' the OPEN phone's centre (the hinge). Its screen faces the eyes, top up, turned `roll`
# degrees about the screen's normal. 'open' is raised enough to be in a first-person view. 'closed' is where the stock
# cellphone@ cellphone_text_read_base pose holds a phone (chest height, out to the right; first person looks down to
# it: owner decision Q12, 2026-12-12), measured in game with `/phoneprop stock` + `/phoneprop measure`. It was
# (0.29, 0.05, -0.22), which held the shut phone at the chin.
PHONE_POSES = {
    'closed': {'at': (0.256, 0.245, -0.310), 'kind': 'c', 'roll': 8.0},
    'open': {'at': (0.31, 0.0, -0.13), 'kind': 'o', 'roll': 0.0},
}
# Finger flexion (degrees at the three joints of thumb, index, middle, ring, pinky), toward the palm, ON TOP of the
# skeleton's rest curl (about 40 degrees already): negative straightens. The thumb may add three more: its turn about
# the palm's normal at the same three joints (missing = 0). THUMB_HOOK, round the main half's free edge, is the right
# thumb wherever the right hand holds the phone (with GRIP_AT the palm-flat thumbs went through the glass).
THUMB_HOOK = (-4, 54, 39, -67, 70, 67)
FINGERS = {
    'shut': (THUMB_HOOK, (41, -10, -10), (49, -10, -10), (59, -10, -10), (70, -10, -10)),   # round the spine
    'open': (THUMB_HOOK, (-10, -16, -12), (-10, -16, -12), (-8, -14, -10), (-6, -12, -10)),   # flat behind the lid
    'ear': (THUMB_HOOK, (14, 20, 14), (16, 22, 14), (18, 24, 14), (20, 24, 14)),
    'grip': ((6, 10, 6), (-8, -14, -10), (-8, -14, -10), (-12, -18, -12), (-12, -18, -12)),   # thumb round the edge
    'relaxed': ((10, 12, 8), (14, 20, 16), (18, 24, 18), (22, 26, 18), (24, 28, 18)),
}
TYPING_TAP = 16.0          # extra thumb flexion at the bottom of a tap
TYPING_TAPS = 4            # taps per hand per loop (2 s)

# ---- THE HEAD AND THE SHOULDERS ------------------------------------------------------------------------------------
# The stock phone clips (cellphone@, dumped from the game with CodeWalker) do not only move the arm: every one also keys
# the clavicle, the spine, the neck and the head, so the person looks AT the phone and the shoulder rides up with the
# hand. Arms alone left the head staring ahead with the phone at the chin, and the arm's open end showing at the shoulder.
LOOK_SHARE = 0.6           # of the way the phone is from straight ahead, how far the head turns to it (eyes do the rest)
LOOK_PITCH = (-26.0, 8.0)  # the most the head tips (degrees; down is negative) ...
LOOK_YAW = 28.0            # ... and turns (toward the phone, either way)
NECK_SHARE = 0.4           # of that, the neck's (the head turns the rest)
CALL_TILT = 7.0            # the head leans to the shut phone at the ear (degrees, toward the right shoulder)
SWAY = 0.7                 # the idles' breathing: the head nods this much (degrees) over a loop
CLAV_FOLLOW = 0.25         # the clavicle turns this fraction of the way toward the hand ...
CLAV_MAX = 14.0            # ... but never more than this (degrees)


def log(*a):
    print('[anim_rig]', *a, flush=True)


def arg(name, default):
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return argv[argv.index(name) + 1] if name in argv and argv.index(name) + 1 < len(argv) else default


def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def ramp(f, a, b):
    return smooth((f - a) / float(b - a))


# ---- 1. the ped -----------------------------------------------------------------------------------------------------

def find_game():
    from szio import VPath
    cands = [arg('--game', None)]
    try:
        from bl_ext.user_default.sollumz.sollumz_preferences import get_game_directory
        cands.append(get_game_directory(bpy.context))
    except Exception:
        pass
    cands += list(GAME_GUESSES)
    for c in cands:
        if not c:
            continue
        p = VPath(str(c))
        for part in PEDS_RPF:
            p = p / part
        if (p / (PED + '.yft')).is_file():
            return str(c), str(p)
    raise SystemExit('[anim_rig] no GTA V install with %s found: pass --game "<folder with GTA5.exe>"' % '\\'.join(PEDS_RPF))


def clear_scene():
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions,
                 bpy.data.images, bpy.data.cameras, bpy.data.lights, bpy.data.collections):
        for item in list(coll):
            coll.remove(item)
    bpy.context.scene.render.fps = FPS


def import_ped(peds):
    bpy.ops.sollumz.import_assets(directory=peds, files=[{'name': PED + '.yft'}], use_custom_settings=True)
    arm = bpy.data.objects[PED]
    before = set(bpy.data.objects)
    bpy.ops.sollumz.import_assets(directory=peds + '\\' + PED, files=[{'name': n} for n in BODY],
                                  use_custom_settings=True, dwd_import_external_skeleton='SAVED',
                                  dwd_import_external_skeleton_saved_path=peds + '\\' + PED + '.yft',
                                  textures_mode='PACK')
    # The body's meshes onto the one skeleton; their own armatures and empties go. No game textures kept.
    body = bpy.data.collections.new('body (reference, not exported)')
    bpy.context.scene.collection.children.link(body)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type == 'MESH':
            mw = o.matrix_world.copy()
            o.parent = arm
            o.matrix_world = mw
            for m in o.modifiers:
                if m.type == 'ARMATURE':
                    m.object = arm
            for c in list(o.users_collection):
                c.objects.unlink(o)
            body.objects.link(o)
            o.hide_select = True
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    log('ped', PED, 'bones', len(arm.data.bones), 'body meshes', len(body.objects))
    return arm


# ---- 2. the skeleton's own frames -------------------------------------------------------------------------------------

def rest(arm, name):
    return arm.data.bones[name].matrix_local.copy()


def rel_rest(arm, name):
    b = arm.data.bones[name]
    return b.parent.matrix_local.inverted() @ b.matrix_local if b.parent else b.matrix_local.copy()


def tag(arm, name):
    return arm.data.bones[name].bone_properties.tag


class Body:
    """The ped's rest frame: the eyes' midpoint, and forward / right / up as the face says (not assumed)."""

    def __init__(self, arm):
        le = rest(arm, 'FB_L_Eye_045').translation
        re = rest(arm, 'FB_R_Eye_045').translation
        head = rest(arm, 'SKEL_Head').translation
        self.eye = (le + re) / 2.0
        self.U = Vector((0.0, 0.0, 1.0))
        f = self.eye - head
        f.z = 0.0
        self.F = f.normalized()
        self.R = self.F.cross(self.U).normalized()
        ra = rest(arm, 'SKEL_R_UpperArm').translation
        log('body: eyes', fmt(self.eye), 'forward', fmt(self.F), 'right', fmt(self.R),
            'R_UpperArm on the right:', (ra - self.eye).dot(self.R) > 0)
        if (ra - self.eye).dot(self.R) <= 0 or head.z < rest(arm, 'SKEL_Pelvis').translation.z:
            raise SystemExit('[anim_rig] the skeleton is not facing the way its face says: check Body')

    def at(self, fwd, right, up, origin=None):
        o = self.eye if origin is None else origin
        return o + self.F * fwd + self.R * right + self.U * up


def fmt(v):
    return '(' + ', '.join('%.3f' % x for x in v) + ')'


def rotate_about(pivot, q):
    """A transform turning space by quaternion q about the point pivot (apply it with `@` on the left)."""
    m = q.to_matrix().to_4x4()
    m.translation = pivot - q @ pivot
    return m


def frame_from(x, y, z, pos):
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = pos
    return m


# ---- 3. the prop and the grips --------------------------------------------------------------------------------------

def load_prop(arm):
    with bpy.data.libraries.load(PROP_BLEND, link=False) as (src, dst):
        dst.objects = list(src.objects)
    coll = bpy.data.collections.new('prop (nerp_duo, not exported)')
    bpy.context.scene.collection.children.link(coll)
    prop = None
    for o in dst.objects:
        if o is None:
            continue
        if o.type in ('ARMATURE', 'MESH') and (o.name == 'nerp_duo' or (o.parent and o.parent.name == 'nerp_duo')):
            coll.objects.link(o)
            if o.type == 'ARMATURE':
                prop = o
        else:
            bpy.data.objects.remove(o)
    prop.animation_data_clear()
    meshes = [o for o in coll.objects if o.type == 'MESH']
    for o in meshes:
        o.hide_select = True

    def bounds(names, axis):
        vals = []
        for o in meshes:
            if o.name.split('.')[0] in names:
                vals += [(o.matrix_world @ v.co)[axis] for v in o.data.vertices]
        return min(vals), max(vals)
    dims = {
        'half_w': bounds({'main_body'}, 0)[1],
        'main_back': bounds({'main_body'}, 1)[1],
        'cover_back': bounds({'cover_body'}, 1)[1],
    }
    log('prop: main half width %.4f, main back y %.4f, cover back y %.4f' % (dims['half_w'], dims['main_back'], dims['cover_back']))
    return prop, dims


def right_grip(dims):
    """hand_from_prop for PH_R_Hand: the prop's matrix in the hand bone's frame (= AttachEntityToEntity's offset)."""
    c, s = math.cos(math.radians(GRIP_YAW)), math.sin(math.radians(GRIP_YAW))
    xh = Vector((-c, 0.0, s))                 # fingers, in prop coords
    zh = Vector((0.0, 1.0, 0.0))              # back of the hand (the palm faces -Z), into the phone's back
    yh = zh.cross(xh)                         # thumb
    rot = Matrix((xh, yh, zh))                # rows = hand axes in prop coords: prop -> hand
    q = Vector((dims['half_w'] / 2.0, dims['main_back'], 0.0))
    pos = Vector(GRIP_AT) - rot @ q
    m = rot.to_4x4()
    m.translation = pos
    return m


def left_grip(dims):
    """hand_from_lid for PH_L_Hand, in the OPEN prop's coords (the lid's frame at rest)."""
    c, s = math.cos(math.radians(LEFT_YAW)), math.sin(math.radians(LEFT_YAW))
    xh = Vector((s, 0.0, c))                  # fingers up, leaning toward the hinge
    zh = Vector((0.0, -1.0, 0.0))             # the left palm faces +Z: toward the lid
    yh = zh.cross(xh)                         # thumb, toward the free edge
    rot = Matrix((xh, yh, zh))
    q = Vector((-dims['half_w'] + LEFT_IN, dims['cover_back'], -LEFT_DOWN))
    pos = Vector((0.0, 0.0, PALM)) - rot @ q
    m = rot.to_4x4()
    m.translation = pos
    return m


def attach_prop(arm, prop, grip):
    prop.parent = None
    prop.matrix_basis = grip
    con = prop.constraints.new('CHILD_OF')
    con.target = arm
    con.subtarget = 'PH_R_Hand'
    con.inverse_matrix = Matrix.Identity(4)
    # the hinge follows the ped's "duo_fold" (0 shut, 1 open): turned pi * (1 - fold) about the spine
    arm['duo_fold'] = 0.0
    pb = prop.pose.bones['hinge']
    pb.rotation_mode = 'XYZ'
    fc = pb.driver_add('rotation_euler', 1)
    drv = fc.driver
    drv.type = 'SCRIPTED'
    v = drv.variables.new()
    v.name = 'f'
    v.type = 'SINGLE_PROP'
    v.targets[0].id_type = 'OBJECT'
    v.targets[0].id = arm
    v.targets[0].data_path = '["duo_fold"]'
    drv.expression = 'pi*(1-f)'


def hinge(t):
    return Matrix.Rotation(math.pi * (1.0 - t), 4, 'Z')


# ---- 4. solving a pose ----------------------------------------------------------------------------------------------

SIDES = ('R', 'L')
FINGER_BONES = [(i, j) for i in range(5) for j in range(3)]


class Poser:
    def __init__(self, arm, body):
        self.arm, self.body = arm, body
        self.L1 = {s: rel_rest(arm, 'SKEL_%s_Forearm' % s).translation.length for s in SIDES}
        self.L2 = {s: rel_rest(arm, 'SKEL_%s_Hand' % s).translation.length for s in SIDES}
        self.ph = {s: rel_rest(arm, 'PH_%s_Hand' % s) for s in SIDES}
        self.flex_axes, self.palm_axes = {}, {}
        for s in SIDES:
            self.flex_axes[s], self.palm_axes[s] = self._axes(s)
        self.clamped = 0

    def _axes(self, s):
        """Each finger bone's flexion axis in its own frame (the one that turns it toward the palm), and the palm's
        normal in its frame (the thumb's turn across the palm)."""
        hand = rest(self.arm, 'SKEL_%s_Hand' % s)
        n = Vector((0.0, 0.0, -1.0 if s == 'R' else 1.0))    # the palm's normal, in the hand's frame
        flex, palm = {}, {}
        for i, j in FINGER_BONES:
            name = 'SKEL_%s_Finger%d%d' % (s, i, j)
            rb = (hand.inverted() @ rest(self.arm, name)).to_3x3()
            d = rb @ Vector((1.0, 0.0, 0.0))
            flex[name] = (rb.transposed() @ d.cross(n)).normalized()
            palm[name] = (rb.transposed() @ n).normalized()
        return flex, palm

    def world(self, pose, name):
        if name in pose:
            return pose[name]
        b = self.arm.data.bones[name]
        if b.parent is None:
            return b.matrix_local.copy()
        return self.world(pose, b.parent.name) @ rel_rest(self.arm, name)

    def solve_arm(self, pose, s, ph_target, pole, prev_twist, clamp=True, follow=True):
        clav, ua, fa, hand = ('SKEL_%s_%s' % (s, n) for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand'))
        hand_m = ph_target @ self.ph[s].inverted()
        hrot, W = hand_m.to_3x3(), hand_m.translation.copy()
        pose[clav] = self.world(pose, clav)
        if follow:
            # the shoulder rides toward the hand (CLAV_FOLLOW of the way, at most CLAV_MAX degrees): turning the
            # clavicle about its inner end, which also gives the arm the reach the shoulder would have taken
            c = pose[clav].translation
            q = (((pose[clav] @ rel_rest(self.arm, ua)).translation - c).normalized()).rotation_difference(
                (W - c).normalized())
            k = min(CLAV_FOLLOW, math.radians(CLAV_MAX) / max(q.angle, 1e-6))
            pose[clav] = rotate_about(c, Quaternion().slerp(q, k)) @ pose[clav]
        S = (pose[clav] @ rel_rest(self.arm, ua)).translation
        L1, L2 = self.L1[s], self.L2[s]
        dv = W - S
        d = dv.length
        if clamp and d > (L1 + L2) * 0.995:
            self.clamped += 1
            d = (L1 + L2) * 0.995
            W = S + dv.normalized() * d
        u = dv.normalized()
        a = (L1 * L1 - L2 * L2 + d * d) / (2.0 * d)
        h = math.sqrt(max(0.0, L1 * L1 - a * a))
        v = pole - u * pole.dot(u)
        v.normalize()
        E = S + u * a + v * h
        x = (E - S).normalized()
        yt = (W - E) - x * (W - E).dot(x)
        y = yt.normalized() if yt.length > 1e-6 else -v
        z = x.cross(y)
        pose[ua] = frame_from(x, y, z, S)
        xf = (W - E).normalized()
        fa0 = frame_from(xf, z.cross(xf), z, E)
        rq = (fa0.to_3x3().transposed() @ hrot).to_quaternion()
        tw = 2.0 * math.atan2(rq.x, rq.w)
        while tw - prev_twist > math.pi:
            tw -= 2.0 * math.pi
        while tw - prev_twist < -math.pi:
            tw += 2.0 * math.pi
        pose[fa] = fa0 @ Matrix.Rotation(tw, 4, 'X')
        hm = hrot.to_4x4()
        hm.translation = W
        pose[hand] = hm
        return tw

    def basis(self, pose, name):
        b = self.arm.data.bones[name]
        parent = self.world(pose, b.parent.name) if b.parent else Matrix.Identity(4)
        return ((parent @ rel_rest(self.arm, name)).inverted() @ pose[name]).to_quaternion()

    def finger_basis(self, s, shape, extra_thumb=0.0):
        out = {}
        for i, j in FINGER_BONES:
            name = 'SKEL_%s_Finger%d%d' % (s, i, j)
            deg = shape[i][j] + (extra_thumb if i == 0 and j > 0 else 0.0)
            q = Quaternion(self.flex_axes[s][name], math.radians(deg))
            if len(shape[i]) > 3 + j:
                q = Quaternion(self.palm_axes[s][name], math.radians(shape[i][3 + j])) @ q
            out[name] = q
        return out


def mix_shape(a, b, t):
    """Blend two finger shapes row by row; a row's missing values (the thumb's turns) count as 0."""
    out = []
    for ra, rb in zip(a, b):
        n = max(len(ra), len(rb))
        ra, rb = tuple(ra) + (0.0,) * (n - len(ra)), tuple(rb) + (0.0,) * (n - len(rb))
        out.append(tuple(x + (y - x) * t for x, y in zip(ra, rb)))
    return tuple(out)


def mix_m(a, b, t):
    """Blend two rigid transforms: position lerp, rotation slerp."""
    qa, qb = a.to_quaternion(), b.to_quaternion()
    q = qa.slerp(qb, t)
    m = q.to_matrix().to_4x4()
    m.translation = a.translation.lerp(b.translation, t)
    return m


def check_rest(poser):
    """The solver handed the rest pose's own wrist must give the rest pose back (frames, bend direction)."""
    arm = poser.arm
    for s in SIDES:
        pose = {}
        ph = rest(arm, 'PH_%s_Hand' % s)
        elbow = rest(arm, 'SKEL_%s_Forearm' % s).translation
        S = rest(arm, 'SKEL_%s_UpperArm' % s).translation
        W = rest(arm, 'SKEL_%s_Hand' % s).translation
        u = (W - S).normalized()
        pole = (elbow - S) - u * (elbow - S).dot(u)
        poser.solve_arm(pose, s, ph, pole.normalized(), 0.0, clamp=False, follow=False)
        errs = []
        for n in ('UpperArm', 'Forearm', 'Hand'):
            name = 'SKEL_%s_%s' % (s, n)
            q = poser.basis(pose, name)
            errs.append('%s %.2f deg' % (n, math.degrees(q.angle if q.angle <= math.pi else 2 * math.pi - q.angle)))
        log('rest check %s:' % s, ', '.join(errs))


# ---- 5. the clips ---------------------------------------------------------------------------------------------------

class Clips:
    def __init__(self, arm, poser, body, rgrip, lgrip):
        self.arm, self.p, self.b = arm, poser, body
        self.rgrip, self.lgrip = rgrip, lgrip
        self.S = {s: rest(arm, 'SKEL_%s_UpperArm' % s).translation for s in SIDES}
        B = body
        self.pole = {
            'R': (-B.U + B.R * 0.35 - B.F * 0.25).normalized(),
            'L': (-B.U - B.R * 0.35 - B.F * 0.25).normalized(),
            'ear': (-B.U + B.R * 0.55 + B.F * 0.15).normalized(),
        }

    # -- where the phone is (the prop's origin, world)
    def phone(self, name, half_w):
        spec = PHONE_POSES[name]
        B = self.b
        c = B.at(*spec['at'])
        n = (B.eye - c).normalized()                  # the screen's normal, toward the eyes
        top = (B.U - n * B.U.dot(n)).normalized()
        q = Quaternion(n, math.radians(spec['roll']))
        top = q @ top
        y = -n
        x = y.cross(top)
        m = frame_from(x, y, top, c)
        if spec['kind'] == 'c':                       # the shut phone's centre is the main half's centre
            m.translation = c - x * (half_w / 2.0)
        return m

    def pocket(self, half_w):
        B = self.b
        c = self.S['R'] + B.U * -0.44 + B.F * 0.16 + B.R * 0.03
        y = B.R                                       # the screen toward the thigh, the back toward the palm
        top = B.U
        x = y.cross(top)
        m = frame_from(x, y, top, c)
        m.translation = c - x * (half_w / 2.0)
        return m

    def ear(self, half_w):
        B = self.b
        ear = B.at(-0.085, 0.075, -0.02)
        top = (B.U * 0.55 - B.F * 0.83).normalized()  # from the mouth up to the ear
        y = B.R                                       # the screen on the cheek
        top = (top - y * top.dot(y)).normalized()
        x = y.cross(top)
        c = ear + B.R * 0.03 - top * 0.035
        m = frame_from(x, y, top, c)
        m.translation = c - x * (half_w / 2.0)
        return m

    def relaxed_left(self):
        B = self.b
        wrist = self.S['L'] - B.U * 0.50 + B.F * 0.04 + B.R * 0.04
        x, z = -B.U, B.R                               # fingers down, the palm toward the thigh
        hm = frame_from(x, z.cross(x), z, wrist)
        return hm @ self.p.ph['L']

    def left_on_lid(self, P, t):
        return P @ hinge(t) @ self.lgrip.inverted()

    def look(self, P, fold, weight, roll, nod, half_w):
        """The neck and the head turned toward the phone's screen (P the prop origin, fold 0..1): `weight` 0..1 of the
        look, `roll` degrees of lean toward the right shoulder, `nod` degrees of extra pitch (the breathing). Returns
        the two bones' local rotations."""
        B, arm = self.b, self.arm
        x = P.to_3x3().col[0]
        g = (P.translation + x * (half_w / 2.0) * (1.0 - fold) - B.eye).normalized()
        yaw = math.degrees(math.atan2(g.dot(B.R), g.dot(B.F)))
        pitch = math.degrees(math.asin(max(-1.0, min(1.0, g.dot(B.U)))))
        yaw = max(-LOOK_YAW, min(LOOK_YAW, yaw * LOOK_SHARE * weight))
        pitch = max(LOOK_PITCH[0], min(LOOK_PITCH[1], pitch * LOOK_SHARE * weight)) + nod

        def turn(share):    # yaw about up (to the right is clockwise from above), pitch about right, roll about forward
            return (Quaternion(B.U, math.radians(-yaw * share)) @ Quaternion(B.R, math.radians(pitch * share))
                    @ Quaternion(B.F, math.radians(roll * share)))
        neck, head = 'SKEL_Neck_1', 'SKEL_Head'
        pn, ph = rest(arm, neck).translation, rest(arm, head).translation
        rn = rotate_about(pn, turn(NECK_SHARE))
        pose = {neck: rn @ rest(arm, neck), head: rn @ rotate_about(ph, turn(1.0 - NECK_SHARE)) @ rest(arm, head)}
        return {n: self.p.basis(pose, n) for n in (neck, head)}, (yaw, pitch)

    def look_weight(self, clip, f, n):
        """How much the person looks at the phone in this clip at frame f (0 straight ahead .. 1 at the screen)."""
        if clip == 'take_out':
            return 0.5 * ramp(f, 0.3 * n, n)
        if clip == 'put_away':
            return 0.5 * (1.0 - ramp(f, 0, 0.6 * n))
        if clip == 'closed_idle':
            return 0.5
        if clip == 'unfold':
            return 0.5 + 0.5 * ramp(f, 0, n)
        if clip == 'fold':
            return 1.0 - 0.5 * ramp(f, 0, n)
        if clip == 'call_ear':
            return 0.0
        return 1.0                                  # open_idle, typing

    def state(self, clip, f, n, half_w):
        """The pose at frame f: phone (prop origin, world), fold, left PH target or None, finger shapes, thumb tap."""
        closed, opened = self.phone('closed', half_w), self.phone('open', half_w)
        st = {'fingers_r': FINGERS['shut'], 'fingers_l': FINGERS['relaxed'], 'left': None, 'tap': (0.0, 0.0),
              'pole_r': self.pole['R']}
        ph = 2.0 * math.pi * f / n
        if clip == 'take_out':
            k = ramp(f, 0, n)
            P = mix_m(self.pocket(half_w), closed, k)
            P.translation += self.b.F * 0.06 * math.sin(math.pi * k)
            st.update(P=P, fold=0.0)
        elif clip == 'put_away':
            k = ramp(f, 0, n)
            P = mix_m(closed, self.pocket(half_w), k)
            P.translation += self.b.F * 0.06 * math.sin(math.pi * k)
            st.update(P=P, fold=0.0)
        elif clip == 'closed_idle':
            P = closed.copy()
            P = P @ Matrix.Rotation(math.radians(1.5) * math.sin(ph), 4, 'Y')
            P.translation += self.b.U * 0.004 * math.sin(ph) + self.b.R * 0.002 * math.sin(2 * ph)
            st.update(P=P, fold=0.0)
        elif clip == 'call_ear':
            P = self.ear(half_w)
            P.translation += self.b.U * 0.002 * math.sin(ph)
            st.update(P=P, fold=0.0, fingers_r=FINGERS['ear'], pole_r=self.pole['ear'])
        elif clip in ('open_idle', 'typing'):
            P = opened.copy()
            amp = 0.003 if clip == 'open_idle' else 0.0015
            P = P @ Matrix.Rotation(math.radians(1.0) * math.sin(ph), 4, 'X')
            P.translation += self.b.U * amp * math.sin(ph)
            st.update(P=P, fold=1.0, fingers_r=FINGERS['open'], fingers_l=FINGERS['grip'])
            st['left'] = self.left_on_lid(P, 1.0)
            if clip == 'typing':
                taps = TYPING_TAPS * ph
                st['tap'] = (TYPING_TAP * max(0.0, math.sin(taps)), TYPING_TAP * max(0.0, math.sin(taps + math.pi)))
        elif clip == 'unfold':
            a, b = UNFOLD_SYNC
            P = mix_m(closed, opened, ramp(f, 4, n - 4))
            t = ramp(f, a, b)
            lid = self.left_on_lid(P, t)
            st.update(P=P, fold=t, fingers_r=mix_shape(FINGERS['shut'], FINGERS['open'], ramp(f, 2, a + 2)),
                      fingers_l=mix_shape(FINGERS['relaxed'], FINGERS['grip'], ramp(f, 0, a)))
            st['left'] = mix_m(self.relaxed_left(), lid, ramp(f, 0, a))
        elif clip == 'fold':
            a, b = FOLD_SYNC
            P = mix_m(opened, closed, ramp(f, 4, n - 4))
            t = 1.0 - ramp(f, a, b)
            lid = self.left_on_lid(P, t)
            st.update(P=P, fold=t, fingers_r=mix_shape(FINGERS['open'], FINGERS['shut'], ramp(f, b - 2, n - 4)),
                      fingers_l=mix_shape(FINGERS['grip'], FINGERS['relaxed'], ramp(f, b, n)))
            st['left'] = mix_m(lid, self.relaxed_left(), ramp(f, b, n))
        return st

    def build(self, half_w):
        arm, p = self.arm, self.p
        for clip, (n, loops) in CLIPS.items():
            step = 4 if loops else 2
            frames = sorted(set(list(range(0, n + 1, step)) + [n]))
            twist = {'R': 0.0, 'L': 0.0}
            most = {'R': 0.0, 'L': 0.0}
            aimed = [0.0, 0.0]            # the most the head turned / tipped, degrees
            prevq = {}
            for f in frames:
                st = self.state(clip, f, n, half_w)
                pose = {}
                ph_r = st['P'] @ self.rgrip.inverted()
                twist['R'] = p.solve_arm(pose, 'R', ph_r, st['pole_r'], twist['R'])
                most['R'] = max(most['R'], abs(twist['R']))
                sides = ['R']
                if clip in TWO_HANDED:
                    twist['L'] = p.solve_arm(pose, 'L', st['left'], self.pole['L'], twist['L'])
                    most['L'] = max(most['L'], abs(twist['L']))
                    sides.append('L')
                quats = {}
                for s in sides:
                    for part in ('Clavicle', 'UpperArm', 'Forearm', 'Hand'):
                        name = 'SKEL_%s_%s' % (s, part)
                        quats[name] = p.basis(pose, name)
                    shape = st['fingers_r'] if s == 'R' else st['fingers_l']
                    quats.update(p.finger_basis(s, shape, st['tap'][0 if s == 'R' else 1]))
                nod = SWAY * math.sin(2.0 * math.pi * f / n) if loops and clip != 'call_ear' else 0.0
                head_q, aim = self.look(st['P'], st['fold'], self.look_weight(clip, f, n),
                                        CALL_TILT if clip == 'call_ear' else 0.0, nod, half_w)
                quats.update(head_q)
                aimed[0], aimed[1] = max(aimed[0], abs(aim[0])), max(aimed[1], abs(aim[1]))
                for name, q in quats.items():
                    if name in prevq and prevq[name].dot(q) < 0:
                        q.negate()
                    prevq[name] = q
                    pb = arm.pose.bones[name]
                    pb.rotation_quaternion = q
                    pb.keyframe_insert('rotation_quaternion', frame=f, group=name)
                arm['duo_fold'] = st['fold']
                arm.keyframe_insert('["duo_fold"]', frame=f)
            action = arm.animation_data.action
            action.name = clip
            action.use_fake_user = True
            action.use_frame_range = True
            action.frame_start, action.frame_end = 0, n
            action['loops'] = loops
            if clip == 'unfold':
                action['sync_from'], action['sync_to'] = UNFOLD_SYNC
            elif clip == 'fold':
                action['sync_from'], action['sync_to'] = FOLD_SYNC
            arm.animation_data.action = None
            for pb in arm.pose.bones:
                pb.rotation_quaternion = Quaternion()
            log('clip %-11s %3d frames (%.2f s)%s, %d keys per bone, bones %d, forearm twist up to R %.0f / L %.0f deg, head up to %.0f turn / %.0f tip' % (
                clip, n, n / FPS, ' loop' if loops else '', len(frames), len(quats),
                math.degrees(most['R']), math.degrees(most['L']), aimed[0], aimed[1]))


# ---- 6. the scene ----------------------------------------------------------------------------------------------------

def stage(arm, prop):
    scn = bpy.context.scene
    scn.frame_start, scn.frame_end = 0, CLIPS['closed_idle'][0]
    arm.animation_data_create()
    arm.animation_data.action = bpy.data.actions['closed_idle']
    scn.frame_set(0)
    for o in (arm, prop):
        o.select_set(False)
    bpy.context.view_layer.objects.active = arm


def grip_for_lua(grip):
    """AttachEntityToEntity's offset and rotation (degrees, rotation order 2) for the grip."""
    e = grip.to_3x3().to_euler('YXZ')        # columns = the prop's axes in the hand's frame; M = Rz Rx Ry
    pos = grip.translation
    return pos, Vector((math.degrees(e.x), math.degrees(e.y), math.degrees(e.z)))


def main():
    game, peds = find_game()
    log('game install', game)
    clear_scene()
    arm = import_ped(peds)
    log('tags: PH_R_Hand %d, SKEL_R_Hand %d, PH_L_Hand %d, SKEL_L_Hand %d' % tuple(
        tag(arm, n) for n in ('PH_R_Hand', 'SKEL_R_Hand', 'PH_L_Hand', 'SKEL_L_Hand')))
    body = Body(arm)
    poser = Poser(arm, body)
    check_rest(poser)
    prop, dims = load_prop(arm)
    rg, lg = right_grip(dims), left_grip(dims)
    attach_prop(arm, prop, rg)               # the prop under PH_R_Hand = AttachEntityToEntity's offset
    clips = Clips(arm, poser, body, rg, lg)
    arm.animation_data_create()
    clips.build(dims['half_w'])
    if poser.clamped:
        log('WARNING: %d arm solves were out of reach and clamped' % poser.clamped)
    stage(arm, prop)
    pos, rot = grip_for_lua(rg)
    log('GRIP for client/prop.lua: bone = 28422, pos = vector3(%.4f, %.4f, %.4f), rot = vector3(%.2f, %.2f, %.2f)' % (
        pos.x, pos.y, pos.z, rot.x, rot.y, rot.z))
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    log('saved', BLEND_OUT)


main()
