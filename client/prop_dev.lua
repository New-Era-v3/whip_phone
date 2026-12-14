-- whip_phone client: /phoneprop, a developer's test of the Duo prop in the hand (plan 015, phase 1). Its test prop is
-- its own (nerp_duo); the phone's prop mode is client/prop.lua. `mode` switches a developer's session to prop mode.
--
--   /phoneprop  (or /phoneprop sweep) THE TEST: the fold diagnostic on nerp_duo: four angles, the clip played looped,
--                                     a slow open-and-shut. Every result goes to F8 AND to the server console
--                                     ([whip_phone][propdbg]), so it can be read from the server log.
--   /phoneprop [live] [a|b] [angle]   the prop in the right hand, in the phone pose, the hinge at angle (0 shut, 180 open)
--   /phoneprop play                   the held prop's fold clip at its own speed, looped, with reports
--   /phoneprop info                   one report on the held prop
--   /phoneprop pos x y z              move it in the hand (metres, the hand bone's axes); prints the line to keep
--   /phoneprop rot x y z              turn it in the hand (degrees); prints the line to keep
--   /phoneprop pose [on|off]          the stock phone-reading pose (cellphone@) on the ped, for judging the grip
--   /phoneprop stock                  a stock prop_npc_phone_02 in the same hand at no offset, as stock emotes hold it
--   /phoneprop off                    put it away
--   /phoneprop mode prop|nui|config   (plan 015 phase 2) how the phone shows for this session: 'prop' the phone in the
--                                     hand, 'nui' the overlay, 'config' Config.PhoneMode again. The phone is put away
--                                     and the NUI page reloads. 'prop' also makes the screen's browser at once, so its
--                                     bridge test (can the DUI reach Lua?) shows in the log before the phone comes out
--   /phoneprop anim <clip>            (plan 015 phase 3) one of the phone's own clips on the prop-mode phone in the
--                                     hand: take_out, closed_idle, unfold, open_idle, fold, typing, call_ear, put_away;
--                                     a looped one is kept until `anim idle`
--   (plan 015 fix pass A, the prop-mode screen and hold checks)
--   /phoneprop rt on|off              the screen browser's picture drawn over the whole game screen: what the page paints
--   /phoneprop solid on|off [model]   a red texture swapped onto the live screens (or `model`'s, e.g. nerp_duo): does a
--                                     swap reach the prop at all? off puts the browser's back
--   /phoneprop measure                the held phone's centre from the eyes, in tools/prop/anim_rig.py's frame
--   /phoneprop baked [off]            the held prop-mode phone as nerp_duo (the wallpaper baked in), or its own again
--   /phoneprop camcfg <view> b s u f  the focus camera for phone | tablet | seat, live (config.lua Config.PropCam)
--   /phoneprop scrub <clip> <phase>   a clip frozen at phase 0..1 with the lid where it belongs; `scrub off` lets go
--
-- The server console runs the same subcommands on a player (phoneprop_remote, server/prop_dev.lua), plus `cam <view>`
-- for its screenshots: a scripted camera framing the phone (close, pov, side, back) or the whole ped (wide).
--
-- 'live' spawns nerp_duo_live (black screens, the owner's own, whose screens the browser will draw on); otherwise
-- nerp_duo (the lock wallpaper baked in, what everyone else sees). The prop is a local object: nobody else sees it.
--
-- HOW THE HINGE TURNS (method b, chosen in phase 1): the prop's own clip (nerp_duo_prop / fold, frame 0 shut, frame
-- 60 open), stopped, at the angle's time. Method a (a native setting the bone) does not exist in FiveM: 'a' leaves the
-- prop at its rest pose (open flat).

-- Where the prop sits in the hand, tuned from screenshots on 2026-12-12 against the stock pose below. It is re-tuned in
-- phase 3 with the custom anims. The prop's own axes: X across the open phone (the hinge on x = 0, the shut phone on
-- x > 0), Z along its length, the inner screens facing -Y.
local PROP_OFFSET = {
    bone = 28422,                       -- PH_R_Hand: the right hand's prop bone, the one every stock phone emote uses
    -- At 0 0 0 (stock) the open phone sits in the palm with its screens to the eyes, upright, but a fingertip comes
    -- through the inner screen from behind: moved 12 mm off the palm, toward the screen side (-Y). Not yet seen in a
    -- shot (the capture failed on the check, 2026-12-12).
    pos = vector3(0.0, -0.012, 0.0),
    rot = vector3(0.0, 0.0, 0.0),
}
local POSE_DICT, POSE_CLIP = 'cellphone@', 'cellphone_text_read_base'   -- the stock "reading the phone" pose

local DICT, CLIP = 'nerp_duo_prop', 'fold'
local STOCK = 'prop_npc_phone_02'

local prop = nil       -- the object in the hand
local state = { model = 'nerp_duo', method = 'b', angle = 0.0 }
local busy = false     -- the sweep test is running
local cam = nil        -- the screenshot camera

local function say(text, kind)
    print(('^3[whip_phone] /phoneprop: %s^7'):format(text))
    Whip.core:Notify(text, kind or 'info', 6000)
end

-- The fold's diagnostics: F8, and the server console (server/prop_dev.lua prints them with [whip_phone][propdbg]),
-- because the owner's F8 cannot be read from here.
local function dbg(fmt, ...)
    local line = (fmt):format(...)
    print('^5[whip_phone] /phoneprop debug: ' .. line .. '^7')
    TriggerServerEvent('whip_phone:propdbg', line:sub(1, 400))
end

--- Everything the game says about the prop and its clip. `tag` says when it was asked.
local function report(tag)
    dbg('[%s] dict %s: exists=%s loaded=%s clip %s duration=%.3f s', tag, DICT,
        tostring(DoesAnimDictExist(DICT)), tostring(HasAnimDictLoaded(DICT)), CLIP, GetAnimDuration(DICT, CLIP))
    if not prop or not DoesEntityExist(prop) then return dbg('[%s] no prop', tag) end
    local skel = Citizen.InvokeNative(0x764EB96874EFFDC1, prop, Citizen.ResultAsInteger())       -- _DOES_ENTITY_HAVE_SKELETON_DATA
    local bones = Citizen.InvokeNative(0xB328DCC3A3AA401B, prop, Citizen.ResultAsInteger())      -- _GET_ENTITY_BONE_COUNT
    local hinge = GetEntityBoneIndexByName(prop, 'hinge')
    dbg('[%s] model=%s skeleton=%s bones=%s hingeIndex=%s', tag, state.model, tostring(skel), tostring(bones),
        tostring(hinge))
    -- Every bone's local rotation by index too, so the answer does not hang on the name lookup working: the skeleton
    -- is root (0), hinge (1), cover (2), and a turning hinge shows as bone 1's rotation changing.
    local each = {}
    for i = 0, math.min(tonumber(bones) or 0, 8) - 1 do
        local r = Citizen.InvokeNative(0xBD8D32550E5CEBFE, prop, i, Citizen.ResultAsVector())  -- _GET_ENTITY_BONE_ROTATION_LOCAL
        each[#each + 1] = ('%d=(%.1f %.1f %.1f)'):format(i, r.x, r.y, r.z)
    end
    dbg('[%s] playing=%s time=%.3f total=%.1f ms boneLocalRot %s', tag, tostring(IsEntityPlayingAnim(prop, DICT, CLIP, 3)),
        GetEntityAnimCurrentTime(prop, DICT, CLIP), GetEntityAnimTotalTime(prop, DICT, CLIP),
        #each > 0 and table.concat(each, ' ') or 'n/a')
end

local function waitFor(check, ms)
    local untilAt = GetGameTimer() + ms
    while not check() do
        if GetGameTimer() > untilAt then return false end
        Wait(0)
    end
    return true
end

local function remove()
    if prop and DoesEntityExist(prop) then
        DetachEntity(prop, false, false)
        DeleteEntity(prop)
    end
    prop = nil
end

local function attach()
    local ped = PlayerPedId()
    local p, r = PROP_OFFSET.pos, PROP_OFFSET.rot
    if state.model == STOCK then p, r = vector3(0.0, 0.0, 0.0), vector3(0.0, 0.0, 0.0) end
    AttachEntityToEntity(prop, ped, GetPedBoneIndex(ped, PROP_OFFSET.bone), p.x, p.y, p.z, r.x, r.y, r.z,
        true, true, false, false, 2, true)
end

--- The stock phone-reading pose on the ped (upper body, looped), or off.
local function pose(on)
    local ped = PlayerPedId()
    if not on then return StopAnimTask(ped, POSE_DICT, POSE_CLIP, 2.0) end
    RequestAnimDict(POSE_DICT)
    if not waitFor(function() return HasAnimDictLoaded(POSE_DICT) end, 3000) then return dbg('pose: %s did not load', POSE_DICT) end
    if not IsEntityPlayingAnim(ped, POSE_DICT, POSE_CLIP, 3) then
        TaskPlayAnim(ped, POSE_DICT, POSE_CLIP, 8.0, -8.0, -1, 49, 0.0, false, false, false)
    end
end

--- Method b: the fold clip, stopped at `angle` degrees (0 = shut, 180 = open flat).
local function setAngle(angle, quiet)
    state.angle = math.max(0.0, math.min(180.0, angle))
    if state.method ~= 'b' or not prop or state.model == STOCK then return end
    if not IsEntityPlayingAnim(prop, DICT, CLIP, 3) then
        local started = PlayEntityAnim(prop, CLIP, DICT, 1000.0, false, true, false, state.angle / 180.0, 0)
        if not quiet then dbg('PlayEntityAnim(%s, %s) returned %s', CLIP, DICT, tostring(started)) end
        -- The clip starts on the next frame; until then its time and speed cannot be set.
        if not waitFor(function() return IsEntityPlayingAnim(prop, DICT, CLIP, 3) end, 1000) then
            report('not playing after 1 s')
            return say('the fold clip did not start on the prop (method b): see F8', 'error')
        end
        SetEntityAnimSpeed(prop, DICT, CLIP, 0.0)
    end
    SetEntityAnimCurrentTime(prop, DICT, CLIP, state.angle / 180.0)
    -- An attached object with a stopped clip is not re-posed until something updates it: make the new time show now.
    ForceEntityAiAndAnimationUpdate(prop)
    if not quiet then
        Wait(0)
        report(('angle %d'):format(math.floor(state.angle + 0.5)))
    end
end

--- The clip at its own speed, looped, no scrubbing.
local function playLoop()
    if not prop then return say('hold the prop first: /phoneprop 180') end
    StopEntityAnim(prop, CLIP, DICT, 1000.0)
    Wait(0)
    local started = PlayEntityAnim(prop, CLIP, DICT, 1000.0, true, false, false, 0.0, 0)
    dbg('play: PlayEntityAnim looped returned %s', tostring(started))
    for i = 1, 4 do
        Wait(500)
        report(('play +%d ms'):format(i * 500))
    end
    StopEntityAnim(prop, CLIP, DICT, 1000.0)
end

--- Puts state.model in the hand, in the phone pose. Returns true when it is there.
local function spawn()
    remove()
    local name = state.model
    local hash = joaat(name)
    dbg('spawn %s: inCdimage=%s valid=%s', name, tostring(IsModelInCdimage(hash)), tostring(IsModelValid(hash)))
    if not IsModelInCdimage(hash) or not IsModelValid(hash) then
        -- Usually a stale session: a resource restart reloads the scripts, but a ytyp's archetypes and an already
        -- loaded model are only picked up when the client joins the server afresh.
        say(('model %s not found (ytyp/ydr not loaded): quit FiveM fully and join again'):format(name), 'error')
        return false
    end
    RequestModel(hash)
    if not waitFor(function() return HasModelLoaded(hash) end, 5000) then
        say(('%s did not load'):format(name), 'error')
        return false
    end
    if state.method == 'b' and name ~= STOCK then
        RequestAnimDict(DICT)
        if not waitFor(function() return HasAnimDictLoaded(DICT) end, 5000) then
            SetModelAsNoLongerNeeded(hash)
            report('dict not loaded')
            say(('the clip dictionary %s did not load: see F8'):format(DICT), 'error')
            return false
        end
    end
    pose(true)
    local at = GetEntityCoords(PlayerPedId())
    prop = CreateObject(hash, at.x, at.y, at.z + 0.2, false, false, false)
    SetModelAsNoLongerNeeded(hash)
    SetEntityCollision(prop, false, false)
    attach()
    if state.method == 'a' then
        say('a: FiveM has no native to turn an object\'s bone, so the prop stays at its rest pose (open flat)')
    else
        setAngle(state.angle, true)
    end
    dbg('%s in hand, hinge %d deg, pos %.3f %.3f %.3f rot %.1f %.1f %.1f', name, math.floor(state.angle + 0.5),
        PROP_OFFSET.pos.x, PROP_OFFSET.pos.y, PROP_OFFSET.pos.z, PROP_OFFSET.rot.x, PROP_OFFSET.rot.y, PROP_OFFSET.rot.z)
    return true
end

--- A slow open-and-shut of the held prop (4 s), eased at both ends as the real fold will be.
local function sweepOnce()
    local start, ms, halfway = GetGameTimer(), 4000, false
    while prop do
        local t = (GetGameTimer() - start) / ms
        if t >= 1.0 then break end
        local k = t < 0.5 and t * 2 or (1 - t) * 2
        setAngle(180.0 * (k * k * (3 - 2 * k)), true)
        if t >= 0.5 and not halfway then
            halfway = true
            report('sweep halfway (should be open)')
        end
        Wait(0)
    end
    if prop then setAngle(0.0) end
end

--- /phoneprop (or /phoneprop sweep): the whole diagnostic, under pcall with any error relayed (a client error
--- otherwise shows only in F8, which cannot be read from here).
local function fullTest()
    if busy then return say('the sweep test is already running') end
    busy = true
    dbg('==== sweep test start (game build %s, server id %s) ====', tostring(GetGameBuildNumber()),
        tostring(GetPlayerServerId(PlayerId())))
    local ok, err = pcall(function()
        state.model, state.method, state.angle = 'nerp_duo', 'b', 0.0
        if not spawn() then return end
        for _, a in ipairs({ 45, 90, 180, 0 }) do
            setAngle(a)
            Wait(400)
        end
        playLoop()
        sweepOnce()
    end)
    if not ok then dbg('ERROR in sweep test: %s', tostring(err)) end
    dbg('==== sweep test end ====')
    say('sweep test done: the results are in F8 and the server console')
    busy = false
end

-- ---- the screenshot camera (phoneprop_remote ... shot <view>) ------------------------------------------------------

--- Camera places, in the ped's own space (x right, y forward, z up), looking at the phone (or the chest for 'wide').
local VIEWS = {
    close = { at = vector3(0.10, 0.55, 0.55), fov = 30.0 },   -- in front, a little right: the hand and the phone's back
    pov   = { head = true, fov = 40.0 },                      -- from just behind the eyes: what the ped sees, the screens
    side  = { at = vector3(0.60, 0.25, 0.55), fov = 30.0 },   -- from the right: the grip's depth and the angle of the phone
    back  = { at = vector3(0.25, -0.45, 0.75), fov = 35.0 },  -- over the right shoulder
    wide  = { at = vector3(0.35, 2.20, 0.35), fov = 45.0, chest = true },
}

local viewMode = nil   -- the player's own camera mode while 'fp' borrows first person

local function camOff()
    if viewMode then
        SetFollowPedCamViewMode(viewMode)
        viewMode = nil
    end
    if not cam then return end
    RenderScriptCams(false, false, 0, true, true)
    DestroyCam(cam, false)
    cam = nil
end

local function camOn(view)
    if view == 'fp' then
        -- first person, the player's own view of the phone in the hand: no scripted camera, their mode put back after
        camOff()
        viewMode = GetFollowPedCamViewMode()
        SetFollowPedCamViewMode(4)
        return
    end
    local v = VIEWS[view]
    if not v then return camOff() end
    if viewMode then
        SetFollowPedCamViewMode(viewMode)
        viewMode = nil
    end
    local ped = PlayerPedId()
    local target = (prop and not v.chest) and GetEntityCoords(prop) or GetOffsetFromEntityInWorldCoords(ped, 0.0, 0.0, 0.25)
    local from
    if v.head then
        -- SKEL_Head: a little behind and above the eyes, so the hand and the screens are in view as the ped sees them
        local head = GetPedBoneCoords(ped, 31086, 0.0, 0.0, 0.0)
        local fwd = GetEntityForwardVector(ped)
        from = head - fwd * 0.12 + vector3(0.0, 0.0, 0.08)
    else
        from = GetOffsetFromEntityInWorldCoords(ped, v.at.x, v.at.y, v.at.z)
    end
    local fresh = not cam
    if fresh then cam = CreateCam('DEFAULT_SCRIPTED_CAMERA', true) end
    SetCamCoord(cam, from.x, from.y, from.z)
    PointCamAtCoord(cam, target.x, target.y, target.z)
    SetCamFov(cam, v.fov)
    SetCamActive(cam, true)
    RenderScriptCams(true, false, 0, true, true)
    -- the game's own HUD (radar, help text) stays out of the pictures while the camera is on; and the camera is put
    -- back if something else hands the view back to the gameplay camera (seen in first person: rendering yet unseen)
    if not fresh then return end
    local mine = cam
    CreateThread(function()
        while cam == mine do
            HideHudAndRadarThisFrame()
            if GetRenderingCam() ~= mine then RenderScriptCams(true, false, 0, true, true) end
            Wait(0)
        end
    end)
end

-- ---- the subcommands ------------------------------------------------------------------------------------------------

local function vec(args, i)
    local x, y, z = tonumber(args[i]), tonumber(args[i + 1]), tonumber(args[i + 2])
    if not (x and y and z) then return nil end
    return vector3(x + 0.0, y + 0.0, z + 0.0)
end

local USAGE = 'usage: /phoneprop sweep | [live] [a|b] [angle 0-180] | play | info | pos x y z | rot x y z | pose on|off | stock | off | mode prop|nui|config | anim <clip>'

--- /phoneprop mode: this session's phone mode (client/screen.lua PhoneScreen.setOverride). The phone and the test prop
--- are put away first, and the NUI page reloads to boot as the overlay or as prop mode's input catcher.
local function switchMode(m)
    PhoneClient.closePhone()
    camOff()
    remove()
    pose(false)
    Prop.release()
    PhoneScreen.setOverride(m)
    PhoneScreen.ready(false)
    SendNUIMessage({ type = 'whipPhoneReload' })
    dbg('mode %s for this session (Config.PhoneMode %s): the NUI page reloads', PhoneScreen.mode(), tostring(Config.PhoneMode))
    if PhoneScreen.mode() ~= 'prop' then return end
    -- The screen's browser now, before the phone comes out: its bridge test is logged (prop_input.lua 'screenRoutes')
    Wait(2000)
    if not Prop.warm() then return dbg('mode prop: the screen\'s browser or its texture dictionary is missing (see above)') end
    SetTimeout(10000, function()
        if PhoneScreen.mode() == 'prop' and not PhoneScreen.isReady() then
            dbg('mode prop: the screen page has not said ready after 10 s: neither route reaches Lua (STOP: plan 015 phase 2 spike)')
        end
    end)
end

-- ---- fix pass A's checks (the black screen, the hold height) ----------------------------------------------------

local rtOn = false     -- the browser's picture drawn over the screen
local solidMade = false
local EYES = { 25260, 27474 }   -- FB_L_Eye_045, FB_R_Eye_045: anim_rig.py measures PHONE_POSES from their midpoint

local function drawRt()
    local txd, tex = Prop.rt()
    while rtOn do
        DrawSprite(txd, tex, 0.5, 0.5, 1.0, 1.0, 0.0, 255, 255, 255, 255)
        Wait(0)
    end
end

--- A red 16 x 16 texture swapped onto a model's screens (on), or the browser's put back on the live model (off).
local function solid(on, model)
    local rtTxd, rtTex, live, liveTex = Prop.rt()
    model = model or live
    local texs = model == live and liveTex or { model .. '_cover', model .. '_inner' }
    if not on then
        for _, t in ipairs(texs) do
            RemoveReplaceTexture(model, t)
            if model == live then AddReplaceTexture(model, t, rtTxd, rtTex) end
        end
        return dbg('solid off: %s screens back to %s', model, model == live and 'the browser' or 'their own')
    end
    if not solidMade then
        local tex = CreateRuntimeTexture(CreateRuntimeTxd('whip_phone_dbg'), 'red', 16, 16)
        for x = 0, 15 do
            for y = 0, 15 do SetRuntimeTexturePixel(tex, x, y, 255, 0, 0, 255) end
        end
        CommitRuntimeTexture(tex)
        solidMade = true
    end
    local loaded = Whip.core:LoadTextureDict(model, 2000)
    for _, t in ipairs(texs) do
        RemoveReplaceTexture(model, t)
        AddReplaceTexture(model, t, 'whip_phone_dbg', 'red')
    end
    dbg('solid on: %s %s -> whip_phone_dbg/red (txd loaded=%s)', model, table.concat(texs, ' '), tostring(loaded))
end

--- Where the phone in the hand is from the eyes, as tools/prop/anim_rig.py's PHONE_POSES: (forward, right, up) metres,
--- forward the ped's heading. The dev prop's middle (stock) if there is one, else the prop-mode phone's screen centre.
local function measure()
    local ped = PlayerPedId()
    local eye = (GetPedBoneCoords(ped, EYES[1], 0.0, 0.0, 0.0) + GetPedBoneCoords(ped, EYES[2], 0.0, 0.0, 0.0)) / 2.0
    local f = GetEntityForwardVector(ped)
    local len = math.max(1e-6, math.sqrt(f.x * f.x + f.y * f.y))
    local fx, fy = f.x / len, f.y / len
    local function rel(p)
        local d = p - eye
        return ('(%.3f, %.3f, %.3f)'):format(d.x * fx + d.y * fy, d.x * fy - d.y * fx, d.z)
    end
    local what, at, normal
    if prop and DoesEntityExist(prop) then
        local mn, mx = GetModelDimensions(GetEntityModel(prop))
        what = state.model
        at = GetOffsetFromEntityInWorldCoords(prop, (mn.x + mx.x) / 2.0, (mn.y + mx.y) / 2.0, (mn.z + mx.z) / 2.0)
    else
        what = 'prop-mode screen (' .. tostring(Prop.view()) .. ')'
        local n
        at, n = Prop.screenFrame()
        if n then normal = rel(eye + n) end
    end
    if not at then return dbg('measure: nothing in the hand') end
    dbg('measure %s: centre fwd/right/up %s, normal %s; PH_R_Hand %s', what, rel(at), tostring(normal),
        rel(GetPedBoneCoords(ped, 28422, 0.0, 0.0, 0.0)))
end

--- One /phoneprop, from the chat command or from the server console (phoneprop_remote).
local function run(args)
    local first = (args[1] or ''):lower()
    if first == 'off' then
        camOff()
        remove()
        pose(false)
        return dbg('put away')
    elseif first == 'sweep' or first == '' then
        return CreateThread(fullTest)
    elseif first == 'play' then
        return CreateThread(function()
            local ok, err = pcall(playLoop)
            if not ok then dbg('ERROR in play: %s', tostring(err)) end
        end)
    elseif first == 'info' then
        return report('info')
    elseif first == 'models' then
        -- which of the prop's models this client has: after a rebuild, the rejoin check
        for _, m in ipairs({ 'nerp_duo', 'nerp_duo_live', 'nerp_duo_rigid' }) do
            dbg('model %s: inCdimage=%s valid=%s', m, tostring(IsModelInCdimage(joaat(m))), tostring(IsModelValid(joaat(m))))
        end
        return
    elseif first == 'cam' then
        local ok, err = pcall(camOn, (args[2] or 'off'):lower())
        if not ok then return dbg('cam %s: ERROR %s', tostring(args[2]), tostring(err)) end
        -- a scripted camera shows from the next frame: say whether it does a second later
        return SetTimeout(1000, function()
            dbg('cam %s: scripted=%s rendering=%s viewMode=%s', tostring(args[2]), tostring(cam ~= nil),
                tostring(cam and IsCamRendering(cam)), tostring(GetFollowPedCamViewMode()))
        end)
    elseif first == 'mode' then
        local m = (args[2] or ''):lower()
        if m ~= 'prop' and m ~= 'nui' and m ~= 'config' then return say('usage: /phoneprop mode prop | nui | config', 'error') end
        return CreateThread(function()
            local ok, err = pcall(switchMode, m ~= 'config' and m or nil)
            if not ok then dbg('ERROR in mode: %s', tostring(err)) end
        end)
    elseif first == 'state' then
        -- everything a remote test needs to know at once (the dev harness reads it from the server log)
        local ped = PlayerPedId()
        return dbg('state: inputFree=%s mode=%s open=%s held=%s view=%s focus=%s fold=%.2f clips=%s ear=%s nuiFocus=%s cam=%s veh=%s key=%s bag=%s voice=%s input=[%s]',
            tostring(Whip.core:IsGameInputFree()),
            PhoneScreen.mode(), tostring(PhoneClient.isOpen()), tostring(Prop.isHeld()), tostring(Prop.view()),
            tostring(Focus.isOn()), Prop.foldNow(), tostring(PropAnim.active()), tostring(PropAnim.isEar()),
            tostring(IsNuiFocused()), tostring(GetRenderingCam()), tostring(IsPedInAnyVehicle(ped, false)),
            tostring(GetControlInstructionalButton(0, joaat('+whip_phone') | 0x80000000, true)),
            json.encode(LocalPlayer.state['whip_phone:hand']),
            Whip.voiceSystem() and 'up' or 'down', PropInput.debug())
    elseif first == 'rt' then
        local on = (args[2] or 'on'):lower() ~= 'off'
        if on and not rtOn then
            rtOn = true
            CreateThread(drawRt)
        end
        rtOn = on
        return dbg('rt %s (browser up=%s)', on and 'on' or 'off', tostring(Prop.dui() ~= nil))
    elseif first == 'solid' then
        return CreateThread(function() solid((args[2] or 'on'):lower() ~= 'off', args[3]) end)
    elseif first == 'measure' then
        return measure()
    elseif first == 'baked' then
        local name = (args[2] or ''):lower() ~= 'off' and 'nerp_duo' or nil
        return CreateThread(function()
            dbg('baked: the held phone as %s: %s', name or 'its own model', tostring(Prop.devModel(name)))
        end)
    elseif first == 'open' then
        return CreateThread(function() PhoneClient.openPhone(args[2] == 'tablet' and 'tablet' or 'phone') end)
    elseif first == 'close' then
        return CreateThread(PhoneClient.closePhone)
    elseif first == 'anim' then
        -- one of the phone's own clips on the prop-mode phone in the hand (client/prop_anim.lua, plan 015 phase 3)
        local clip = (args[2] or ''):lower()
        local ok = PropAnim.play(clip ~= 'idle' and clip or nil)   -- 'idle': back to the display's own idle
        return dbg('anim %s: %s (clips active=%s, held=%s, fold=%.2f)', clip, ok and 'playing' or 'refused',
            tostring(PropAnim.active()), tostring(Prop.isHeld()), Prop.foldNow())
    elseif first == 'scrub' then
        -- a clip frozen at a phase with the lid where it belongs: scrub <clip> <0..1>, or scrub off for the hands back
        local clip, ph = (args[2] or ''):lower(), tonumber(args[3])
        if clip == 'off' then return dbg('scrub off: %s', tostring(PropAnim.play(nil))) end
        if clip == '' or not ph then return say('usage: /phoneprop scrub <clip> <phase 0..1> | scrub off', 'error') end
        return CreateThread(function()
            dbg('scrub %s %.3f: %s', clip, ph, PropAnim.scrub(clip, ph) and 'frozen' or 'refused (phone not held, or clips not loaded)')
        end)
    elseif first == 'pose' then
        return CreateThread(function() pose((args[2] or 'on'):lower() ~= 'off') end)
    elseif first == 'plain' then
        -- the model alone: no pose, no clip, no attach to the hand, just the object at the ped's feet (a crash test:
        -- the first spawn of the scaled build crashed the game on 2026-12-12 with pose + clip + attach all at once)
        return CreateThread(function()
            local ok, err = pcall(function()
                remove()
                local hash = joaat('nerp_duo')
                dbg('plain: inCdimage=%s valid=%s', tostring(IsModelInCdimage(hash)), tostring(IsModelValid(hash)))
                RequestModel(hash)
                if not waitFor(function() return HasModelLoaded(hash) end, 5000) then return dbg('plain: did not load') end
                dbg('plain: loaded, creating')
                local at = GetOffsetFromEntityInWorldCoords(PlayerPedId(), 0.0, 0.8, -0.9)
                prop = CreateObject(hash, at.x, at.y, at.z, false, false, false)
                SetModelAsNoLongerNeeded(hash)
                SetEntityCollision(prop, false, false)
                FreezeEntityPosition(prop, true)
                Wait(500)
                dbg('plain: created %s, exists=%s', tostring(prop), tostring(DoesEntityExist(prop)))
            end)
            if not ok then dbg('ERROR in plain: %s', tostring(err)) end
        end)
    elseif first == 'stock' then
        state.model, state.method = STOCK, 'a'
        return CreateThread(spawn)
    elseif first == 'camcfg' then
        local c = Config.PropCam[(args[2] or ''):lower()]
        local b, s, u, f = tonumber(args[3]), tonumber(args[4]), tonumber(args[5]), tonumber(args[6])
        if not c or not (b and s and u and f) then return say('usage: /phoneprop camcfg phone|tablet|seat back side up fill', 'error') end
        c.back, c.side, c.up, c.fill = b, s, u, f
        return dbg('camcfg %s = { back = %.2f, side = %.2f, up = %.2f, fill = %.2f }  (keep it in Config.PropCam, config.lua)',
            args[2]:lower(), b, s, u, f)
    elseif first == 'pos' or first == 'rot' then
        local v = vec(args, 2)
        if not v then return say(('usage: /phoneprop %s x y z'):format(first), 'error') end
        PROP_OFFSET[first] = v
        if prop then attach() end
        Prop.setGrip(first == 'pos' and v or nil, first == 'rot' and v or nil)   -- the prop-mode phone too
        return dbg('%s = vector3(%.3f, %.3f, %.3f)  (keep it in PROP_OFFSET, client/prop_dev.lua)', first, v.x, v.y, v.z)
    end
    -- /phoneprop [live] [a|b] [angle], in any order
    state.model, state.method, state.angle = 'nerp_duo', 'b', 0.0
    for _, a in ipairs(args) do
        local low = a:lower()
        if low == 'live' then state.model = 'nerp_duo_live'
        elseif low == 'a' or low == 'b' then state.method = low
        elseif tonumber(a) then state.angle = math.max(0.0, math.min(180.0, tonumber(a) + 0.0))
        else return say(USAGE, 'error') end
    end
    CreateThread(function()
        local ok, err = pcall(spawn)
        if not ok then dbg('ERROR in spawn: %s', tostring(err)) end
    end)
end

RegisterCommand('phoneprop', function(_, args)
    if Whip.core:HasDevTools() ~= true then
        return say('needs developer mode on (/w)', 'error')
    end
    run(args)
end, false)

-- From the server console only (server/prop_dev.lua, phoneprop_remote): a server event cannot come from another player.
RegisterNetEvent('whip_phone:propremote', function(args)
    if type(args) ~= 'table' then return end
    local clean = {}
    for i = 1, math.min(#args, 6) do clean[i] = tostring(args[i]):sub(1, 32) end
    run(clean)
end)

AddEventHandler('onResourceStop', function(res)
    if res == GetCurrentResourceName() then
        camOff()
        remove()
    end
end)
