"""A contact sheet of a phone clip from three sides, in seconds, without the game: what the arms and the phone do, frame
by frame, before a 3-minute game cycle. Needs Blender 5.2 and Pillow (pip install pillow).

    python -I resources/[whip]/whip_phone/tools/prop/sheet.py <clip|all> [frames=6] [size=360]
    CLOSE=1 python -I ... sheet.py <clip> 2 640      close-ups of the phone (eyes, left, front, above): a thumb through the glass

Reads tools/prop/anims.blend (anim_rig.py makes it). Writes tools/prop/shots/sheet/<clip>.png: one row per side
(3q: in front, to the ped's right; side; back: over the right shoulder), one column per frame (the frame number on it).
tools/prop/shots/ is git-ignored: the pictures show the game's ped.
"""
import os
import subprocess
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.environ.get('BLENDER', r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe')
CLIPS = ('take_out', 'closed_idle', 'unfold', 'open_idle', 'fold', 'typing', 'call_ear', 'put_away')
SIDES = ('eye', 'left', 'front', 'top') if os.environ.get('CLOSE') else ('3q', 'side', 'back')   # CLOSE=1: orbit the phone


def sheet(clip, frames, size):
    tmp = os.path.join(HERE, 'shots', 'sheet', '_' + clip)
    for f in (os.listdir(tmp) if os.path.isdir(tmp) else ()):    # not glob: the path has [whip] in it
        os.remove(os.path.join(tmp, f))
    subprocess.run([BLENDER, '-b', os.path.join(HERE, 'anims.blend'), '--python', os.path.join(HERE, 'contact_sheet.py'),
                    '--', tmp, clip, frames, str(size)], check=True, stdout=subprocess.DEVNULL)
    picks = sorted({int(f[-7:-4]) for f in os.listdir(tmp) if f.startswith(SIDES[0] + '_f')})
    img = Image.new('RGB', (size * len(picks), size * len(SIDES)), (20, 20, 20))
    draw = ImageDraw.Draw(img)
    for r, side in enumerate(SIDES):
        for c, f in enumerate(picks):
            img.paste(Image.open(os.path.join(tmp, '%s_f%03d.png' % (side, f))).convert('RGB'), (c * size, r * size))
            if r == 0:
                draw.rectangle((c * size, 0, c * size + 46, 16), fill=(0, 0, 0))
                draw.text((c * size + 4, 2), 'f %d' % f, fill=(255, 255, 255))
    out = os.path.join(HERE, 'shots', 'sheet', clip + ('_close' if os.environ.get('CLOSE') else '') + '.png')
    img.save(out)
    print(out)


if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else 'all'
    frames = sys.argv[2] if len(sys.argv) > 2 else '6'
    size = int(sys.argv[3]) if len(sys.argv) > 3 else 360
    for clip in (CLIPS if which == 'all' else (which,)):
        sheet(clip, frames, size)
