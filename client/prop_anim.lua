-- whip_phone client: THE HANDS (Config.PhoneMode 'prop', plan 015 phase 3). The phone's own ped clips, in
-- stream_enhanced/nerp_duo_anims.ycd (made in tools/prop/anims.blend):
--
--   duo_motion   draw, open, type, close and pocket on one task (V7)
--   take_out     the phone out of the right hip pocket, shut          (once, hold the end pose)
--   closed_idle  held shut in the right hand, screen to the eyes      (loop)
--   unfold       the left hand takes the lid by its edge and swings it open; the hinge turns with it (once)
--   open_idle    held open in both hands, raised into view            (loop)
--   fold         the left hand swings the lid shut and lets go        (once)
--   typing       open_idle with the thumbs tapping                    (loop, while a text field has the keys)
--   call_ear     the shut phone at the right ear                      (loop; plan 015 phase 4 plays it on a call)
--   put_away     back into the pocket                                 (once, then the object goes)
--
-- All play upper body only, with the player in control (walking goes on underneath): flag 49 looped, 50 once.
--
-- THE HINGE FOLLOWS THE CLIP: during unfold and fold, every frame, the clip's phase is mapped through the sync window
-- (Config.PropAnims.unfold / .fold) with the same smoothstep the clips were made with, and the prop's fold is set to
-- it (Prop.holdFold), so the lid stays in the left hand.
--
-- If the dictionary does not load (a client that has not rejoined since it was added), prop mode keeps the stock pose
-- (Config.PropPose) and the 450 ms hinge, as in phase 2: nothing here runs.

PropAnim = {}

local LOAD_MS = 3000
local BLEND_IN, BLEND_OUT = 4.0, -4.0
local FLAG_LOOP, FLAG_ONCE = 49, 50            -- 1 loop | 16 upper body | 32 player control; 2 hold the last frame
local START_MS = 600                           -- a clip just asked for counts as playing for this long
local IDLES = { closed_idle = true, open_idle = true, typing = true, call_ear = true }

-- Frame numbers in duo_motion (30 fps). Holds are identical on both
-- sides of a seek, including the return from folded to ready-to-open.
local MOTION, LAST = 'duo_motion', 221.0
local parts = {
    take_out = { first = 0, last = 30, park = 33 },
    unfold = { first = 36, last = 76, park = 79 },
    fold = { first = 148, last = 188, park = 191 },
    put_away = { first = 194, last = 221 },
}
local combined = false
local loaded = nil      -- nil: not tried; true / false: the dictionary loaded or not
local playing = nil     -- { clip, once, t0 }: the clip asked for last
local view = 'phone'    -- the display the hands hold ('phone' shut, 'tablet' open)
local typing = false
local hold = nil        -- a looped clip asked for by name (PropAnim.play), kept instead of the display's idle
local run = 0           -- one per sequence (take out, a fold, put away): a newer one ends the older one's thread
local moving, pocket, drawing = false, nil, false
local frozen = nil      -- the clip a developer's scrub holds at speed 0 (PropAnim.scrub)

local function cfg() return Config.PropAnims end
local function dict() return (cfg() or {}).dict or 'nerp_duo_anims' end

local function smooth(x)
    x = math.max(0.0, math.min(1.0, x))
    return x * x * (3.0 - 2.0 * x)
end

-- A nearby player's hinge can follow the same combined motion. Between
-- swings their replicated phone state remains authoritative.
function PropAnim.remoteSwing(ped, d)
    if not IsEntityPlayingAnim(ped, d, MOTION, 3) then return nil end
    local frame = GetEntityAnimCurrentTime(ped, d, MOTION) * LAST
    local part = frame < parts.fold.first and parts.unfold or parts.fold
    if frame < part.first or frame > part.last then return nil end
    local name = part == parts.unfold and 'unfold' or 'fold'
    return name, (frame - part.first) / (part.last - part.first)
end

--- Load the clips (from a thread). false: prop mode uses the stock pose.
---@return boolean
function PropAnim.load()
    if cfg() == false then return false end
    if loaded then return true end
    loaded = Whip.core:LoadAnimDict(dict(), LOAD_MS) == true
    if not loaded then
        PropDebug('the phone\'s clips (%s) did not load: the stock pose instead (quit FiveM fully and join again)', dict())
    end
    -- A client can still have the previous dictionary after a resource restart.
    combined = loaded and math.abs(GetAnimDuration(dict(), 'closed_idle') - 5.2) < 0.08
        and math.abs(GetAnimDuration(dict(), MOTION) - LAST / 30.0) < 0.08
    if loaded and not combined then
        PropDebug('V7 motion unavailable, using separate clips until a full reconnect')
    end
    return loaded
end

--- Do the phone's own clips drive the hands (and the hinge)?
function PropAnim.active() return loaded == true and cfg() ~= false end

local function idleFor(v)
    if hold then return hold end
    if v == 'tablet' then return typing and 'typing' or 'open_idle' end
    return 'closed_idle'
end

--- Is our clip on the ped (or just asked for)?
local function onPed(ped, clip)
    if IsEntityPlayingAnim(ped, dict(), clip, 3) then return true end
    return playing ~= nil and playing.clip == clip and GetGameTimer() - playing.t0 < START_MS
end

local function start(clip)
    local ped = PlayerPedId()
    -- Replacing the secondary task directly keeps the upper body blended in.
    local blend = playing and 8.0 or BLEND_IN
    -- After a call or an interrupted pose, resume on the matching hold frame.
    local rest = combined and not hold and not moving and IDLES[clip] and clip ~= 'call_ear' and clip
    if rest then clip = MOTION end
    local once = not IDLES[clip]
    TaskPlayAnim(ped, dict(), clip, blend, BLEND_OUT, -1, once and FLAG_ONCE or FLAG_LOOP, 0.0, false, false, false)
    playing = { clip = clip, once = once, t0 = GetGameTimer() }
    if rest then
        playing.park = rest == 'closed_idle' and parts.take_out.park or parts.unfold.park
        playing.rest = rest
    end
end

--- The phase of a once-clip; nil when it is no longer on the ped (stopped by something else).
local function phaseOf(ped, clip)
    if IsEntityPlayingAnim(ped, dict(), clip, 3) then return GetEntityAnimCurrentTime(ped, dict(), clip) end
    if GetGameTimer() - playing.t0 < START_MS then return 0.0 end
    return nil
end

-- Keep the existing secondary task alive from draw through put-away. Only
-- advance its playhead while the hands are moving. The hinge uses the same
-- elapsed time so a delayed frame cannot advance one without the other.
local function playPart(mine, clip, each)
    local ped, d, part = PlayerPedId(), dict(), parts[clip]
    if clip == 'take_out' then start(MOTION) end
    while run == mine and not IsEntityPlayingAnim(ped, d, MOTION, 3) do
        if GetGameTimer() - playing.t0 >= START_MS then break end
        Wait(0)
    end
    if run ~= mine then return false end
    if not IsEntityPlayingAnim(ped, d, MOTION, 3) then
        PropDebug('V7 hand motion interrupted before %s, using the individual clip', clip)
        return nil
    end
    playing.rest, playing.park, playing.typingAt = nil, nil, nil
    local begin = GetGameTimer()
    local span = part.last - part.first
    SetEntityAnimSpeed(ped, d, MOTION, 0.0)
    while run == mine do
        local ph = math.min(1.0, (GetGameTimer() - begin) * 0.03 / span)
        local frame = part.first + ph * span
        if ph >= 1 and part.park then
            playing.park = part.park
            frame = part.park
        end
        SetEntityAnimCurrentTime(ped, d, MOTION, frame / LAST)
        if clip == 'take_out' and ph >= 0.58 then drawing = false end
        if each then each(ph) end
        if ph >= 1 then return true end
        Wait(0)
    end
    return false
end

-- Called from the existing prop loop. The two-second typing section returns
-- to the open pose, so entering a field never replaces the hand task.
function PropAnim.holdFrame(now)
    if moving or not playing or not playing.park or not playing.rest then return end
    local ped, d = PlayerPedId(), dict()
    if not IsEntityPlayingAnim(ped, d, MOTION, 3) then return end
    local frame = playing.park
    if playing.rest == 'typing' then
        playing.typingAt = playing.typingAt or now
        frame = 82.0 + ((now - playing.typingAt) % 2000) * 0.03
    elseif not playing.typingAt and math.abs(GetEntityAnimCurrentTime(ped, d, MOTION) * LAST - frame) < 0.5 then
        return
    else
        playing.typingAt = nil
    end
    SetEntityAnimSpeed(ped, d, MOTION, 0.0)
    SetEntityAnimCurrentTime(ped, d, MOTION, frame / LAST)
end

--- Play a once-clip to its end, calling each(phase) every frame. false: a newer sequence took over.
local function through(mine, clip, each)
    if run ~= mine then return false end
    if combined and moving and (clip == 'take_out' or (playing and playing.clip == MOTION)) then
        local handled = playPart(mine, clip, each)
        if handled ~= nil then return handled end
    end
    start(clip)
    local ped = PlayerPedId()
    local limit = GetGameTimer() + math.floor(GetAnimDuration(dict(), clip) * 1000) + 1500
    while run == mine do
        local ph = phaseOf(ped, clip)
        if clip == 'take_out' and (not ph or ph >= 0.58) then drawing = false end
        if each then each(ph or 1.0) end
        if not ph or ph >= 0.99 or GetGameTimer() > limit then return true end
        Wait(0)
    end
    return false
end

--- unfold / fold with the hinge following the clip's sync window.
local function swing(mine, toTablet)
    local name = toTablet and 'unfold' or 'fold'
    local w = (cfg() or {})[name] or (toTablet and { from = 0.25, to = 0.8 } or { from = 0.2, to = 0.75 })
    return through(mine, name, function(ph)
        local s = smooth((ph - w.from) / (w.to - w.from))
        Prop.holdFold(toTablet and s or 1.0 - s)
    end)
end

local function sequence(fn)
    run = run + 1
    local mine = run
    CreateThread(function() if run == mine then fn(mine) end end)
end

-- The motion clips end in their matching grip. Flag 50 holds that pose without
-- stopping the task, dropping the arms, then raising them into a new idle.
-- A second request while moving changes the destination, never the current phase.
local function move(draw)
    if moving then return end
    moving, drawing = true, draw
    sequence(function(mine)
        if draw and not through(mine, 'take_out') then return end
        drawing = false
        while (Prop.foldNow() >= 0.5) ~= (view == 'tablet') do
            local opening = view == 'tablet'
            if not swing(mine, opening) then return end
            Prop.holdFold(opening and 1.0 or 0.0)
        end
        if pocket then
            if not through(mine, 'put_away') then return end
            StopAnimTask(PlayerPedId(), dict(), playing.clip, BLEND_OUT)
            local done = pocket
            pocket, moving, playing = nil, false, nil
            done()
            return
        end
        moving = false
        local want = idleFor(view)
        if playing and playing.once and onPed(PlayerPedId(), playing.clip)
            and (want == 'closed_idle' or want == 'open_idle' or (playing.park and want == 'typing')) then
            playing.rest = want
        elseif not onPed(PlayerPedId(), want) then
            start(want)
        end
    end)
end

function PropAnim.drawing() return drawing end
function PropAnim.pocketing() return pocket ~= nil end

function PropAnim.takeOut(v)
    view, hold, moving, pocket = v, nil, false, nil
    Prop.holdFold(0.0)
    move(true)
end

function PropAnim.toView(v)
    if not PropAnim.active() then return false end
    if not pocket and v ~= view then
        view, hold = v, nil
        move(false)
    end
    return true
end

function PropAnim.putAway(done)
    view, hold, pocket = 'phone', nil, done
    move(false)
end

--- The hands let go now (resource stop, a developer's mode change).
function PropAnim.stop()
    moving, pocket, drawing = false, nil, false
    run = run + 1
    hold = nil
    if playing then StopAnimTask(PlayerPedId(), dict(), playing.clip, BLEND_OUT) end
    playing = nil
end

--- Every look while held (Prop's upkeep): the idle again if something else ended it (a car door, a ragdoll, an emote
--- that finished). A once-clip in progress is left alone.
function PropAnim.keep()
    if moving then return end
    local ped = PlayerPedId()
    local want = idleFor(view)
    if playing and playing.once and (not playing.rest or playing.rest == want) and onPed(ped, playing.clip) then return end
    if onPed(ped, want) then return end
    if IsPedRagdoll(ped) or IsPedGettingIntoAVehicle(ped) or Whip.core:IsEmoting() then return end
    start(want)
end

--- A text field has the keys (or not): the open idle types.
---@param on boolean
function PropAnim.setTyping(on)
    on = on == true
    if typing == on then return end
    typing = on
    if not PropAnim.active() or not Prop.isHeld() or view ~= 'tablet' then return end
    if moving or not playing or hold then return end
    if playing.park then
        playing.rest = idleFor(view)
    elseif playing.rest or IDLES[playing.clip] then
        start(idleFor(view))
    end
end

--- Play one clip now (a developer's /phoneprop anim, client/prop_dev.lua; plan 015 phase 4's call_ear). A looped clip
--- is kept until the display changes, the phone is put away, or play(nil) gives the hands back to the display's idle.
---@param clip string|nil
---@return boolean
function PropAnim.play(clip)
    if moving then return false end
    if not PropAnim.active() or not Prop.isHeld() then return false end
    if frozen then
        SetEntityAnimSpeed(PlayerPedId(), dict(), frozen, 1.0)
        frozen = nil
    end
    if clip == 'unfold' or clip == 'fold' then return PropAnim.toView(clip == 'unfold' and 'tablet' or 'phone') end
    if clip ~= nil and not IDLES[clip] and clip ~= 'take_out' and clip ~= 'put_away' then return false end
    run = run + 1
    hold = IDLES[clip] and clip or nil
    if clip == nil or IDLES[clip] then start(idleFor(view)) return true end
    sequence(function(mine)
        if through(mine, clip) and run == mine then start(idleFor(view)) end
    end)
    return true
end

--- A developer's scrub bar (/phoneprop scrub <clip> <phase>, from a thread): the clip frozen at `phase` (0..1) with the
--- lid where the clip's sync window puts it, kept until PropAnim.play(nil) gives the hands back. false: not held.
---@param clip string
---@param ph number
---@return boolean
function PropAnim.scrub(clip, ph)
    if moving then return false end
    if not PropAnim.active() or not Prop.isHeld() then return false end
    local ped = PlayerPedId()
    run = run + 1                                   -- ends a take-out / fold in progress
    hold = IDLES[clip] and clip or nil
    if not IsEntityPlayingAnim(ped, dict(), clip, 3) then
        start(clip)
        local t = GetGameTimer() + 1500
        while not IsEntityPlayingAnim(ped, dict(), clip, 3) and GetGameTimer() < t do Wait(0) end
    end
    ph = math.max(0.0, math.min(1.0, ph))
    SetEntityAnimSpeed(ped, dict(), clip, 0.0)
    SetEntityAnimCurrentTime(ped, dict(), clip, ph)
    frozen = clip
    local w = (cfg() or {})[clip]
    local fold = (clip == 'open_idle' or clip == 'typing') and 1.0 or 0.0
    if w and (clip == 'unfold' or clip == 'fold') then
        local s = smooth((ph - w.from) / (w.to - w.from))
        fold = clip == 'unfold' and s or 1.0 - s
    end
    Prop.holdFold(fold)
    return true
end

--- On a call (plan 015 phase 4, client/prop_call.lua): the shut phone held at the ear (call_ear), or back to the
--- display's idle. A take-out still playing finishes first (its sequence starts the idle, which is now call_ear).
---@param on boolean
---@return boolean
function PropAnim.ear(on)
    if not PropAnim.active() or not Prop.isHeld() then return false end
    if frozen then return true end                  -- a developer's scrub has the hands (prop_call would end it)
    local want = on and 'call_ear' or nil
    if hold == want then return true end
    hold = want
    if moving then return true end
    run = run + 1
    start(idleFor(view))
    return true
end

--- Is the phone held at the ear (call_ear)?
function PropAnim.isEar() return hold == 'call_ear' end

-- ---------------------------------------------------------------- THE GRIP CHECK
-- The grip (client/prop.lua GRIP) is a matrix turned into AttachEntityToEntity's three angles by
-- tools/prop/anim_rig.py, assuming rotation order 2 builds Rz * Rx * Ry. If the game builds it the other way
-- (Ry * Rx * Rz) the phone would sit turned in the hand. So once per session, a few frames after the first attach, the
-- prop's real axes are compared with the hand bone's (GetPedBoneCoords offsets are in the bone's frame): the result is
-- logged, and if the other order is the one that matches, the same matrix is re-expressed in it and returned.

local checked = false

local function rx(v, a) local c, s = math.cos(a), math.sin(a) return vector3(v.x, c * v.y - s * v.z, s * v.y + c * v.z) end
local function ry(v, a) local c, s = math.cos(a), math.sin(a) return vector3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z) end
local function rz(v, a) local c, s = math.cos(a), math.sin(a) return vector3(c * v.x - s * v.y, s * v.x + c * v.y, v.z) end

--- The prop's axis `v` in the hand's frame for angles `r` (degrees), in order 'zxy' (Rz Rx Ry) or 'yxz' (Ry Rx Rz).
local function turn(v, r, order)
    local a, b, c = math.rad(r.x), math.rad(r.y), math.rad(r.z)
    if order == 'zxy' then return rz(rx(ry(v, b), a), c) end
    return ry(rx(rz(v, c), a), b)
end

local function angleOf(u, v)
    local d = (u.x * v.x + u.y * v.y + u.z * v.z) / math.max(1e-6, #u * #v)
    return math.deg(math.acos(math.max(-1.0, math.min(1.0, d))))
end

--- Check the held prop's attachment once. Returns a corrected rotation for the other order, or nil.
---@return vector3|nil
function PropAnim.checkGrip(obj, grip)
    if checked or not obj or not DoesEntityExist(obj) then return nil end
    checked = true
    local ped = PlayerPedId()
    local o = GetPedBoneCoords(ped, grip.bone, 0.0, 0.0, 0.0)
    local bx = GetPedBoneCoords(ped, grip.bone, 1.0, 0.0, 0.0) - o
    local by = GetPedBoneCoords(ped, grip.bone, 0.0, 1.0, 0.0) - o
    local bz = GetPedBoneCoords(ped, grip.bone, 0.0, 0.0, 1.0) - o
    local _, right, up = GetEntityMatrix(obj)                       -- forward (Y), right (X), up (Z), position
    local function world(v) return bx * v.x + by * v.y + bz * v.z end
    local function err(order)
        return math.max(angleOf(world(turn(vector3(1.0, 0.0, 0.0), grip.rot, order)), right),
            angleOf(world(turn(vector3(0.0, 0.0, 1.0), grip.rot, order)), up))
    end
    local eA, eB = err('zxy'), err('yxz')
    PropDebug('grip check: prop axes off by %.1f deg if order 2 = Rz*Rx*Ry (assumed), %.1f deg if Ry*Rx*Rz', eA, eB)
    if eA <= 10.0 or eB > 10.0 then return nil end
    -- The game uses Ry*Rx*Rz: the same matrix in that order (M = Ry(b) Rx(a) Rz(c))
    local X = turn(vector3(1.0, 0.0, 0.0), grip.rot, 'zxy')
    local Y = turn(vector3(0.0, 1.0, 0.0), grip.rot, 'zxy')
    local Z = turn(vector3(0.0, 0.0, 1.0), grip.rot, 'zxy')
    -- M's rows: M[1] = (X.y, Y.y, Z.y) = (ca sc, ca cc, -sa); M[0][2] = Z.x = sb ca; M[2][2] = Z.z = cb ca
    local a = math.asin(math.max(-1.0, math.min(1.0, -Z.y)))
    local c = math.atan(X.y, Y.y)
    local b = math.atan(Z.x, Z.z)
    local fixed = vector3(math.deg(a), math.deg(b), math.deg(c))
    PropDebug('grip check: the game turns attachments Ry*Rx*Rz; re-attached with rot %.2f %.2f %.2f (put it in GRIP)',
        fixed.x, fixed.y, fixed.z)
    return fixed
end
