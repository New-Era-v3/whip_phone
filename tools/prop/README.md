# tools/prop: building the Duo prop

The phone in the hand (plan 015) is built from the page's own 3D model, so the prop and the screen overlay's Duo are
the same shape. Nothing in this folder is loaded by the game; only the copies in `stream_enhanced/` are.

## Rebuild (from the server root)

```powershell
# 1. html/core/duo_glb.js -> tools/prop/duo.glb
python -I "resources\[whip]\whip_phone\tools\prop\extract_glb.py"

# 2. duo.glb -> out\nerp_duo.ydr, out\nerp_duo_live.ydr, out\nerp_duo.ytyp, out\nerp_duo_prop.ycd.xml (+ nerp_duo.blend)
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b --python "resources\[whip]\whip_phone\tools\prop\build_prop.py" -- --palette newera

# 3. out\nerp_duo_prop.ycd.xml -> out\nerp_duo_prop.ycd (CodeWalker's XML importer; -CodeWalker <folder> if it moved)
powershell -NoProfile -File "resources\[whip]\whip_phone\tools\prop\ycd_to_bin.ps1"

# 4. into the game
Copy-Item "resources\[whip]\whip_phone\tools\prop\out\*" "resources\[whip]\whip_phone\stream_enhanced\" -Include *.ydr,*.ytd,*.ytyp,*.ycd
```

Then `restart whip_phone` (a new or changed streamed asset needs players to reconnect to see it).

Needs: Blender 5.2 with Sollumz 2.9.1 (native export available), numpy (Blender's own), and CodeWalker 30 for step 3.
Sollumz writes clip dictionaries only as XML, which is why step 3 exists. `--palette` is the wallpaper baked on
`nerp_duo`'s screens (`newera` or `desert`, copied from `html/core/wallpaper.js`).

## Files

| File | What |
|---|---|
| `extract_glb.py` | Plain Python: decodes `html/core/duo_glb.js` into `duo.glb`, checks the glTF magic. |
| `build_prop.py` | Blender (headless): skeleton, skin, Sollumz shaders, atlas UVs, fold clip, ytyp; exports gen9 native. |
| `prop_textures.py` | numpy only: paints the wallpaper atlas and solid colours, writes DXT1 DDS files (no texconv here). |
| `ycd_to_bin.ps1` | CodeWalker.Core: clip dictionary XML to binary (`-Name nerp_duo_prop` default, or `nerp_duo_anims`). |
| `nerp_duo.blend` | The built scene, for hand edits. Re-running `build_prop.py` overwrites it. |
| `anim_rig.py` | Blender (headless): the freemode ped from the game install + the phone in its hand + the rough phone clips -> `anims.blend`. |
| `anims.blend` | The owner's working file for the ped clips (one action per clip). Re-running `anim_rig.py` overwrites it. |
| `export_anims.py` | Blender (headless): `anims.blend`'s actions -> `out\nerp_duo_anims.ycd.xml`; prints the hinge sync windows. |
| `textures/`, `out/` | Build output. `out/` is what gets copied to `stream_enhanced/`. |

## The phone clips (plan 015 phase 3): `nerp_duo_anims.ycd`

```powershell
# 1. (only to start over: it overwrites anims.blend) the ped, the phone in its hand, the rough clips
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b --python "resources\[whip]\whip_phone\tools\prop\anim_rig.py" -- [--game "<GTA V folder>"]

# 2. anims.blend (as saved) -> out\nerp_duo_anims.ycd.xml -> out\nerp_duo_anims.ycd
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b "resources\[whip]\whip_phone\tools\prop\anims.blend" --python "resources\[whip]\whip_phone\tools\prop\export_anims.py"
powershell -NoProfile -File "resources\[whip]\whip_phone\tools\prop\ycd_to_bin.ps1" -Name nerp_duo_anims

# 3. into the game (players must quit FiveM fully and rejoin to get a changed .ycd)
Copy-Item "resources\[whip]\whip_phone\tools\prop\out\nerp_duo_anims.ycd" "resources\[whip]\whip_phone\stream_enhanced\"
```

- **See the clips in seconds, then in the game.** `python -I "resources\[whip]\whip_phone\tools\prop\sheet.py" <clip|all> [frames=6] [size=360]`
  renders the clip's frames from three sides (in front, from the right, over the shoulder) into
  `shots\sheet\<clip>.png` (git-ignored: the pictures show the game's ped; Blender 5.2 and Pillow). In the game,
  `/phoneprop scrub <clip> <0..1>` freezes a clip at a phase with the lid where it belongs (`scrub off` lets go), and the
  local harness's `film.sh` steps it and photographs each step (`bash $HARN/ctl.sh cmd 'phoneprop scrub unfold @T@'`).
  `CLOSE=1 python -I ...\sheet.py <clip> 2 640` renders close-ups around the phone instead (eyes, ped's left, front, above): a
  thumb or fingertip through the glass shows in the "above" row as a bump on the screen.
- **The head and the shoulders are keyed too** (`anim_rig.py`, THE HEAD AND THE SHOULDERS): the clavicle follows the
  hand and the neck and head turn toward the screen, as Rockstar's own phone clips do; arms alone left the head staring
  ahead. The first-person camera is on the head bone, so it tips with it (the stock first-person phone clips leave the
  head alone): tune `LOOK_SHARE` / `LOOK_PITCH` or key less head in the idles if that feels wrong.
- **The ped** is `mp_m_freemode_01.yft` read straight from the game's archives
  (`x64v.rpf\models\cdimages\streamedpeds_mp.rpf`; legacy GTA V's, found at `D:\SteamLibrary\steamapps\common\Grand Theft Auto V`
  on this PC, or `--game`, or Sollumz's saved game folder). Its bones keep their real tags (PH_R_Hand 28422,
  SKEL_R_Hand 57005, SKEL_R_Forearm 28252, ...), which the clips' tracks carry. The head and arms drawables come in as
  a reference body (collection "body", not exported, no textures). `anims.blend` holds those game meshes: keep it out
  of anything public.
- **The phone** is `nerp_duo.blend`'s, on `PH_R_Hand` with a Child Of constraint whose offset is exactly the grip
  `client/prop.lua` attaches with (`GRIP`; `anim_rig.py` prints it as `GRIP for client/prop.lua`). Its hinge is driven
  by the ped's custom property `duo_fold` (0 shut, 1 open), which every action keys.
- **Clips** (30 fps; every one keys only the clavicles, arms, hands and fingers, rotation only; played upper body):

| Clip | Frames | Loop | Hands |
|---|---|---|---|
| `take_out` | 30 | no | right: pocket -> shut in front of the eyes |
| `closed_idle` | 120 | yes | right only (the left arm is left to the walk) |
| `unfold` | 40 | no | both: the left hand takes the lid's free edge, hinge 0 -> 1 between frames 10 and 32 |
| `open_idle` | 120 | yes | both, raised into a first-person view |
| `fold` | 40 | no | both: hinge 1 -> 0 between frames 8 and 30, then the left hand drops |
| `typing` | 60 | yes | `open_idle` with the thumbs tapping |
| `call_ear` | 120 | yes | right: the shut phone at the ear |
| `put_away` | 27 | no | right: back to the pocket |

- **The hinge sync**: in game the hinge follows the clip's phase through `Config.PropAnims.unfold` / `.fold`
  (`{ from, to }`, phases) with a smoothstep, the same curve `anim_rig.py` keyed into `duo_fold`. If you retime the lid
  in Blender, key `duo_fold` to match (still a smoothstep between two frames) and paste the windows `export_anims.py`
  prints into `config.lua`.
- **Editing**: open `anims.blend`, pick the action in the Action editor (the armature `mp_m_freemode_01`), pose in
  Pose Mode, key `rotation_quaternion` only (location keys on ped bones are exported too, and would move the bones).
  Keep the first and last frame of a looped clip the same. Save, then step 2 and 3.

## What is in the prop

- **Axes** (Blender = GTA): X across the open phone (cover half x < 0, main half x > 0), Y the thickness (inner
  screens on the y = 0 plane facing -Y; back glass and cover screen on +Y), Z the phone's length. The glb is real metres
  (each half 0.084 x 0.120 m, 4.6 mm thick); `build_prop.py` scales it by `SCALE` = 1.15 on import (each half
  0.0966 x 0.138 m), because at 1.0 it read too small in the hand in game. UVs and textures are not affected.
- **Bones** (tag): `root` (0), `hinge` (21282, child of root, at the origin, turns about Z), `cover` (46042, child of
  hinge, carries the cover half). The tags are Sollumz's automatic ones, the game's rule for a prop's bones
  (ElfHash of the upper-cased name % 0xFE8F + 0x170): the game finds a prop's bone by name through that hash, and the
  clip's track uses the same tag. Never set them by hand. Every bone has the RotX/Y/Z and TransX/Y/Z flags (its degrees of freedom): GTA
  applies a clip's track only to a bone whose flags allow that motion, so without them the fold clip plays and
  nothing moves. Skinned, every vertex 100 % on one bone: the cover half (`cover_body`,
  `cover_punch`, `screen_cover`, `screen_inner_L`) on `cover`, everything else on `root`.
- **Rest pose = open flat** (as the glb is). Shut = `hinge` turned 180 degrees about +Z; the cover swings through -Y
  (the inner-screen side) and ends with its inner screen face down on the main half's, nothing passing through
  (`build_prop.py` checks this and prints both halves' bounds at 0 / 90 / 180).
- **Clip** `nerp_duo_prop` / `fold`: 61 frames (0..60) at 30 fps, 2 s, the `hinge` rotation only. Frame 0 = shut,
  frame 60 = open flat, so `SetEntityAnimCurrentTime(obj, 'nerp_duo_prop', 'fold', angle / 180)`.
- **Archetypes** (`nerp_duo.ytyp`): `nerp_duo` and `nerp_duo_live`, lodDist 30, no collision, texture dictionary =
  the drawable's own name, clip dictionary `nerp_duo_prop`, flags "Has Anim (YCD)" and "Dynamic" (without Dynamic the
  game gives the object no animation player). The skinned mesh folds in game (2026-12-12); a rigid test build used
  while finding that out is gone.
- **Shots** (`shots/`, never committed): screenshots from `phoneprop_remote <id> shot <view>` (server/prop_dev.lua),
  a 2 x 2 burst whose bottom-right frame is the current one (the first can be an old frame). Views: close, pov, side,
  back, wide (scripted cameras), fp (the player's own first person). The same command can be sent from this PC over
  `http://127.0.0.1:30120/whip_phone/remote?token=<shots/.remote_token>&cmd=<id> <subcommand...>`.

### Textures (embedded in the ydr, except the live screens: `nerp_duo_live.ytd`)

| Name | Where | What |
|---|---|---|
| `nerp_duo_cover`, `nerp_duo_inner` | `nerp_duo` screens (`emissive.sps`) | The lock wallpaper on the atlas, 1024 x 1300 DXT1. |
| `nerp_duo_live_cover`, `nerp_duo_live_inner` | `nerp_duo_live` screens | Black 16 x 16 placeholders, in `nerp_duo_live.ytd` (not embedded). |
| `nerp_duo_titanium`, `_hinge`, `_back_glass`, `_lens_ring`, `_flash` | body (`spec.sps` / `default.sps`) | The `FINISH` colours of `html/core/duo.js`. |
| `nerp_duo_bezel`, `_black`, `_lens` | body | The glb's own colours. |
| `nerp_duo_spec` | every `spec.sps` | White spec map (the shader parameters set the strength). |

To draw on the owner's prop (client/prop.lua): `AddReplaceTexture('nerp_duo_live', 'nerp_duo_live_cover', rtTxd, rtTex)`
and the same for `nerp_duo_live_inner`. AddReplaceTexture finds a texture by dictionary name in the game's texture
dictionary store, which holds .ytd files and not a drawable's embedded textures, so these two live in
`nerp_duo_live.ytd` (the archetype's texture dictionary) and the drawable only names them (plan 015 phase 2).

### The screen atlas (2048 x 2600 px, the DUI page's size)

| Region | Atlas px (x, y, w, h; y down) | Mesh |
|---|---|---|
| Inner, left screen | 0, 0, 1016, 1444 | `screen_inner_L` |
| Seam under the hinge | 1016, 0, 16, 1444 | (none) |
| Inner, right screen | 1032, 0, 1016, 1444 | `screen_inner_R` |
| Cover | 0, 1444, 780, 1156 | `screen_cover` |
| Unused | 780, 1444, 1268, 1156 | |

The glb's own UV orientation is kept inside each region (it is the one the page's 3D Duo shows). If a screen shows
mirrored or upside down in game, flip that region in `remap_uvs` (build_prop.py) and rebuild.
