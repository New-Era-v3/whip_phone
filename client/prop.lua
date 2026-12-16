-- whip_phone client: THE PHONE IN THE HAND (Config.PhoneMode 'prop', plan 015 phase 2). The Duo prop held in the
-- right hand, and the browser drawn on its screens.
--
-- THE SCREEN is one DUI (html/screen.html, whip_core's DuiPage) laid out as the atlas (shared/atlas.lua). Its picture
-- replaces nerp_duo_live's two screen textures (AddReplaceTexture), which live in nerp_duo_live.ytd for that reason
-- (tools/prop/README.md). Only this client's nerp_duo_live shows it: the swap is per client, and only the owner holds
-- that model (everyone else's phone is nerp_duo, plan 015 phase 4). The browser is made when the phone comes out and
-- given back IDLE_MS after it is put away.
--
-- THE PROP is a local object (nobody else sees this one) on the right hand's prop bone. Its hinge turns with its own
-- fold clip, stopped at the fold's time (method b, chosen in phase 1: no native turns an object's bone). The hands
-- play the phone's own clips (client/prop_anim.lua, plan 015 phase 3), which also turn the hinge as the left hand
-- opens and shuts the lid; without them (a client that has not rejoined) the stock Config.PropPose and an eased hinge.

Prop = {}

local RES = GetCurrentResourceName()
local MODEL = 'nerp_duo_live'                                     -- also its texture dictionary (nerp_duo_live.ytd)
local LIVE_TEX = { 'nerp_duo_live_cover', 'nerp_duo_live_inner' }
local FOLD_DICT, FOLD_CLIP = 'nerp_duo_prop', 'fold'              -- frame 0 shut, the end open flat
local RT_TXD, RT_TEX = 'whip_phone_rt', 'screen'                  -- the browser's runtime texture
local IDLE_MS = 120000                                            -- the browser given back this long after put away
local LOAD_MS = 5000
local FOLD_MS = 450                                               -- a fold or an unfold, eased at both ends
local LOOK_MS = 500                                               -- the prop and the pose checked this often
-- Where it sits in the hand (PH_R_Hand), the grip the phone's clips were made with (plan 015): the back on the palm
-- and fingers, the hand on the phone's lower half, the fingers toward the hinge and round the spine, the thumb round
-- the free edge. tools/prop/anim_rig.py prints these from its GRIP_* settings; change them there and rebuild the clips
-- with them. (Phase 1's grip for the stock pose was pos 0 -0.012 0, rot 0 0 0; phase 3's palm-centred one, which put
-- the thumb through the screen, pos 0.0396 -0.0277 -0.0273.)
-- V6 attachment also applies to nearby players before the local phone is drawn.
local GRIP = { bone = 28422, pos = vector3(0.112827, 0.030542, -0.017516), rot = vector3(74.532, 59.607, 100.844) }
local STOCK = { bone = 28422, pos = vector3(0.0, -0.012, 0.0), rot = vector3(0.0, 0.0, 0.0) }
local SCREEN_H = { phone = 0.13156, tablet = 0.13202 }            -- each display's height on the prop (metres)

local obj = nil          -- the object in the hand
local held = false       -- the phone is out
local view = 'phone'     -- the display in use: 'phone' (the cover screen, folded) or 'tablet' (the inner screens)
local gen = 0            -- one per take: a put-away ends the take's loop
local fold = { now = 0.0, from = 0.0, to = 0.0, t0 = 0, shown = -1.0, starting = false }
local replaced = false   -- the screen textures are the browser's
local posed = nil        -- the Config.PropPose entry the ped plays
local foldOk = false     -- the fold clip loaded (without it the hinge stays at its rest pose, open flat)

--- A prop-mode line in F8, and for a developer in the server log too ([whip_phone][propdbg], server/prop_dev.lua):
--- the owner's F8 cannot be read from the server.
function PropDebug(fmt, ...)
    local line = fmt:format(...)
    print('^5[whip_phone] prop: ' .. line .. '^7')
    if Whip.core:HasDevTools() == true then TriggerServerEvent('whip_phone:propdbg', line:sub(1, 400)) end
end

local function unreplace()
    if not replaced then return end
    replaced = false
    for _, tex in ipairs(LIVE_TEX) do RemoveReplaceTexture(MODEL, tex) end
    SetStreamedTextureDictAsNoLongerNeeded(MODEL)
end

local page = DuiPage.new({
    name = 'whip_phone screen',
    -- https://cfx-nui-<res>: the origin of the resource's NUI page too, so the page's posts pass the strict callback
    -- check (route A) and its BroadcastChannel reaches the NUI page (route B: html/core/screen_bridge.js)
    url = ('https://cfx-nui-%s/html/screen.html?res=%s'):format(RES, RES),
    width = PhoneAtlas.w, height = PhoneAtlas.h,
    txd = RT_TXD, tex = RT_TEX,
    idleMs = function() return held and 0 or IDLE_MS end,
    -- given back: the screens go black again, and the next page must say 'ready' before anything is sent to it
    onGone = function()
        unreplace()
        PhoneScreen.ready(false)
    end,
    without = 'the phone in the hand has no screen',
})

--- The browser's picture onto the prop's screens, once both are there: the dictionary in memory (AddReplaceTexture
--- finds the texture it swaps only then) and the page up and said ready. A swap made as the browser is created takes
--- a texture that is not the one it paints into on GTA V Enhanced: the screen stayed black (plan 015 fix pass A, A1).
local function swap()
    if replaced or not page:exists() or not PhoneScreen.isReady() or not HasStreamedTextureDictLoaded(MODEL) then return end
    for _, tex in ipairs(LIVE_TEX) do AddReplaceTexture(MODEL, tex, RT_TXD, RT_TEX) end
    replaced = true
end
PhoneScreen.onReady(function() if PhoneScreen.mode() == 'prop' then swap() end end)

--- The browser made (if it is not) and, once its page is ready, drawn on the prop's screens. Waits for the texture
--- dictionary: call it from a thread. false: no browser, or the dictionary is not there (an old client: quit FiveM
--- fully and join again).
---@return boolean
function Prop.warm()
    local ok = page:ensure()
    if not ok then return false end
    if replaced then return true end
    if not Whip.core:LoadTextureDict(MODEL, 2000) then
        PropDebug('texture dictionary %s did not load: the screen stays black (quit FiveM fully and join again)', MODEL)
        return false
    end
    swap()   -- now if the page is ready, else when it says so (above)
    return true
end

--- One message to the page (client/screen.lua's PhoneScreen.send in prop mode).
function Prop.send(msg) page:send(msg) end

--- The browser's handle for the DUI mouse natives, or nil.
function Prop.dui() return page.dui end

function Prop.entity() return obj end
--- Where the phone sits in the hand: { bone, pos, rot } (other players' phones are tied on the same way, client/others.lua).
function Prop.grip() return GRIP end
function Prop.view() return view end
function Prop.isHeld() return held end

-- ---------------------------------------------------------------- the fold
local function ease(t) return t < 0.5 and 2.0 * t * t or 1.0 - (-2.0 * t + 2.0) ^ 2 / 2.0 end

--- The hinge at `t` (0 shut, 1 open): the fold clip, stopped, at that time. A clip just started takes its time from
--- the next frame, so a (re)start is finished on the next call.
local function showFold(t)
    if not IsEntityPlayingAnim(obj, FOLD_DICT, FOLD_CLIP, 3) then
        PlayEntityAnim(obj, FOLD_CLIP, FOLD_DICT, 1000.0, false, true, false, t, 0)
        fold.starting = true
        return
    end
    if fold.starting then
        SetEntityAnimSpeed(obj, FOLD_DICT, FOLD_CLIP, 0.0)
        fold.starting = false
    end
    SetEntityAnimCurrentTime(obj, FOLD_DICT, FOLD_CLIP, t)
    -- Let the normal animation tick evaluate the attached object.
    fold.shown = t
end

local function foldTo(t)
    if fold.to == t then return end
    fold.from, fold.to, fold.t0 = fold.now, t, GetGameTimer()
end

--- The hinge put at `t` now, no easing: the phone's clips drive it frame by frame (client/prop_anim.lua).
---@param t number 0 shut .. 1 open
function Prop.holdFold(t)
    fold.now, fold.from, fold.to = t, t, t
end

--- Where the hinge is (0 shut .. 1 open).
function Prop.foldNow() return fold.now end

-- ---------------------------------------------------------------- the pose and the object
local function poseFor(v) return (Config.PropPose or {})[v] or (Config.PropPose or {}).phone end

local function stopPose()
    PropAnim.stop()
    if not posed then return end
    StopAnimTask(PlayerPedId(), posed.dict, posed.clip, 2.0)
    posed = nil
end

--- The hands into the pose for the display in use (upper body, looped, walking free). Left alone while the ped does
--- something else with its body (getting in a car, ragdolled, another emote): tried again on the next look.
local function playPose()
    if PropAnim.active() then return PropAnim.keep() end
    local p = poseFor(view)
    if not p then return end
    local ped = PlayerPedId()
    if posed and (posed.dict ~= p.dict or posed.clip ~= p.clip) then stopPose() end
    if IsEntityPlayingAnim(ped, p.dict, p.clip, 3) then posed = p return end
    if IsPedRagdoll(ped) or IsPedGettingIntoAVehicle(ped) or Whip.core:IsEmoting() then return end
    if not HasAnimDictLoaded(p.dict) then
        RequestAnimDict(p.dict)
        return                                                 -- (played on a later look, once it has loaded)
    end
    TaskPlayAnim(ped, p.dict, p.clip, 8.0, -8.0, -1, 49, 0.0, false, false, false)
    posed = p
end

local function removeObj()
    if obj and DoesEntityExist(obj) then
        DetachEntity(obj, false, false)
        DeleteEntity(obj)
    end
    obj = nil
end

local gripReady = false
local function attach(ped)
    if not gripReady and PropAnim.active() then
        gripReady = true
        -- Existing clients can retain V4/V5 until they reconnect.
        local duration = GetAnimDuration(Config.PropAnims.dict, 'closed_idle')
        if math.abs(duration - 4.0) < 0.08 or math.abs(duration - 4.4) < 0.08 then
            GRIP.pos = duration < 4.2 and vector3(0.09154, 0.03577, -0.02360) or vector3(0.09878, 0.03815, -0.03060)
            GRIP.rot = vector3(90.0, 175.0, 0.0)
            print('[phone3d-v7] older clips detected. Quit FiveM fully and reconnect.')
        end
        print(('[phone3d-v7] grip idle %.2fs (V7 = 5.20s)'):format(duration))
    end
    local g = PropAnim.active() and GRIP or STOCK
    AttachEntityToEntity(obj, ped, GetPedBoneIndex(ped, g.bone), g.pos.x, g.pos.y, g.pos.z,
        g.rot.x, g.rot.y, g.rot.z, true, true, false, false, 2, true)
end

local function spawnObj(hash)
    removeObj()
    local ped = PlayerPedId()
    local at = GetEntityCoords(ped)
    obj = CreateObject(hash, at.x, at.y, at.z + 0.2, false, false, false)
    SetEntityCollision(obj, false, false)
    attach(ped)
    fold.shown, fold.starting = -1.0, false
end

--- Each LOOK_MS while held: the object still there and on this ped (a new ped model replaces the ped), the pose, and
--- the browser counted as used.
local function upkeep(hash)
    local ped = PlayerPedId()
    if not obj or not DoesEntityExist(obj) or not IsEntityAttachedToEntity(obj, ped) then
        spawnObj(hash)
    elseif foldOk and not fold.starting and not IsEntityPlayingAnim(obj, FOLD_DICT, FOLD_CLIP, 3) then
        fold.shown = -1.0                                      -- the clip stopped: the hinge would sit open flat
    else
        local fixed = PropAnim.active() and PropAnim.checkGrip(obj, GRIP)            -- once a session: is the grip turned as meant?
        if fixed then
            GRIP.rot = fixed
            attach(ped)
        end
    end
    playPose()
    page:used()
end

local function loop(mine, hash)
    local lookAt = 0
    while held and gen == mine do
        local now = GetGameTimer()
        PropAnim.holdFrame(now)
        if fold.now ~= fold.to then
            local k = math.min(1.0, (now - fold.t0) / FOLD_MS)
            fold.now = k >= 1.0 and fold.to or fold.from + (fold.to - fold.from) * ease(k)
        end
        if now >= lookAt then
            lookAt = now + LOOK_MS
            upkeep(hash)
        end
        if obj and foldOk and (fold.starting or fold.now ~= fold.shown) then showFold(fold.now) end
        Wait(0)
    end
end

-- ---------------------------------------------------------------- out and away
--- The phone into the hand, showing `mode` ('phone' folded, 'tablet' open). Waits for the model, the clip and the
--- screen: call it from a thread.
---@param mode 'phone'|'tablet'
---@return boolean ok
---@return string|nil why  'away' (put away meanwhile) or 'failed'
function Prop.take(mode)
    view = mode == 'tablet' and 'tablet' or 'phone'
    held = true
    gen = gen + 1
    local mine = gen
    Prop.warm()
    local hash = Whip.core:LoadModel(MODEL, LOAD_MS)
    if not hash then
        PropDebug('model %s did not load (the ytyp or ydr is not loaded: quit FiveM fully and join again)', MODEL)
        Whip.core:Notify('The phone could not come out (its model is not loaded). Quit FiveM fully and join again.', 'error')
        if gen == mine then held = false end
        return false, 'failed'
    end
    local clip = Whip.core:LoadAnimDict(FOLD_DICT, LOAD_MS)
    if not (held and gen == mine) then
        SetModelAsNoLongerNeeded(hash)
        return false, 'away'
    end
    foldOk = clip == true
    if not foldOk then PropDebug('the fold clip %s did not load: the phone will not fold', FOLD_DICT) end
    local anims = PropAnim.load()
    if not anims then Whip.core:LoadAnimDict(poseFor(view).dict, LOAD_MS) end
    if not (held and gen == mine) then
        SetModelAsNoLongerNeeded(hash)
        return false, 'away'
    end
    spawnObj(hash)
    SetModelAsNoLongerNeeded(hash)
    if anims then
        PropAnim.takeOut(view)       -- out of the pocket shut; unfolded by the left hand if it opens as the tablet
    else
        local t = view == 'tablet' and 1.0 or 0.0
        fold.now, fold.from, fold.to = t, t, t
        playPose()
    end
    CreateThread(function() loop(mine, hash) end)
    return true
end

--- Put it away: the object goes, the hands are let go, and the browser's idle time starts. With the phone's clips the
--- hands fold it (if open) and pocket it first, and the object goes when they have (unless it is taken out meanwhile).
function Prop.away()
    if PropAnim.pocketing() then return end
    held = false
    gen = gen + 1
    page:used()
    if PropAnim.active() and obj and DoesEntityExist(obj) then
        local mine, mineObj = gen, obj
        PropAnim.putAway(function()
            if held or gen ~= mine or obj ~= mineObj then return end
            removeObj()
        end)
        CreateThread(function()                               -- the hinge keeps following the clips meanwhile
            while not held and gen == mine and obj == mineObj and DoesEntityExist(mineObj) do
                if foldOk and (fold.starting or fold.now ~= fold.shown) then showFold(fold.now) end
                Wait(0)
            end
        end)
        return
    end
    removeObj()
    stopPose()
end

--- The display in use changed (the page's fold): the hinge turns to it and the hands follow.
---@param v 'phone'|'tablet'
function Prop.setView(v)
    if v ~= 'phone' and v ~= 'tablet' then return end
    view = v
    -- the phone's clips turn the hinge with the left hand (unfold / fold); without them it eases over FOLD_MS
    if held and PropAnim.toView(v) then return end
    foldTo(v == 'tablet' and 1.0 or 0.0)
    if held then playPose() end
end

--- The browser's runtime texture, and the live model with the screen textures it replaces (client/prop_dev.lua's
--- screen checks: rt, solid).
function Prop.rt() return RT_TXD, RT_TEX, MODEL, LIVE_TEX end

--- A developer's check (/phoneprop baked): the held phone as another model of the same prop (nerp_duo, the wallpaper
--- baked in), or its own again with nil. From a thread.
---@param name string|nil
---@return boolean
function Prop.devModel(name)
    if not held then return false end
    local hash = Whip.core:LoadModel(name or MODEL, LOAD_MS)
    if not hash or not held then return false end
    spawnObj(hash)
    SetModelAsNoLongerNeeded(hash)
    return true
end

--- Put away and give the browser back now (a developer's mode change, client/prop_dev.lua).
function Prop.release()
    Prop.away()
    page:release()
end

--- A developer's grip tuning (/phoneprop pos | rot, client/prop_dev.lua): the held phone moves at once.
function Prop.setGrip(pos, rot)
    if pos then GRIP.pos = pos end
    if rot then GRIP.rot = rot end
    if obj and DoesEntityExist(obj) then attach(PlayerPedId()) end
end

-- ---------------------------------------------------------------- the screens in the world
local function dot(a, b) return a.x * b.x + a.y * b.y + a.z * b.z end
local function rotZ(v, a)
    local c, s = math.cos(a), math.sin(a)
    return vector3(v.x * c - v.y * s, v.x * s + v.y * c, v.z)
end

--- The prop's origin and axes in the world, from the entity itself (so the hand's pose this frame is in them).
local function frame()
    local p = GetOffsetFromEntityInWorldCoords(obj, 0.0, 0.0, 0.0)
    return {
        p = p,
        x = GetOffsetFromEntityInWorldCoords(obj, 1.0, 0.0, 0.0) - p,
        y = GetOffsetFromEntityInWorldCoords(obj, 0.0, 1.0, 0.0) - p,
        z = GetOffsetFromEntityInWorldCoords(obj, 0.0, 0.0, 1.0) - p,
    }
end

--- Where a ray in the screen's own frame meets screen `s` (shared/atlas.lua), in page px. nil: it misses, or comes
--- from behind the screen.
local function onScreen(o, d, s)
    if d.y * s.facing >= 0.0 then return nil end
    local t = (s.y - o.y) / d.y
    if t <= 0.0 then return nil end
    local x, z = o.x + d.x * t, o.z + d.z * t
    if x < s.x0 or x > s.x1 or z < s.z0 or z > s.z1 then return nil end
    local u = (x - s.x0) / (s.x1 - s.x0)
    if s.flipU then u = 1.0 - u end
    local v = (s.z1 - z) / (s.z1 - s.z0)
    return s.px0 + u * s.pw, s.py0 + v * s.ph
end

--- Where a world ray (from the camera) meets the display in use, in page px (the atlas), or nil.
---@param origin vector3
---@param dir vector3
---@return number|nil px
---@return number|nil py
function Prop.hit(origin, dir)
    if not obj or not DoesEntityExist(obj) then return nil end
    local f = frame()
    local rel = origin - f.p
    local o = vector3(dot(rel, f.x), dot(rel, f.y), dot(rel, f.z))
    local d = vector3(dot(dir, f.x), dot(dir, f.y), dot(dir, f.z))
    -- the cover half turned back to its rest pose (open flat), where its screens were measured
    local back = -math.pi * (1.0 - fold.now)
    local S = PhoneAtlas.screens
    if view == 'tablet' then
        local px, py = onScreen(o, d, S.innerR)
        if px then return px, py end
        return onScreen(rotZ(o, back), rotZ(d, back), S.innerL)
    end
    return onScreen(rotZ(o, back), rotZ(d, back), S.cover)
end

--- The display in use in the world: its centre, the way it faces, and its height (metres). nil while not held.
---@return vector3|nil centre
---@return vector3|nil normal
---@return number|nil height
function Prop.screenFrame()
    if not obj or not DoesEntityExist(obj) then return nil end
    local f = frame()
    -- Frame the stationary half throughout the swing, not the back of the rotating cover.
    local s, t = PhoneAtlas.screens.cover, fold.now
    local x = -0.5 * (s.x0 + s.x1) * (1.0 - t)
    local y = PhoneAtlas.screens.innerR.y * t - s.y * (1.0 - t)
    return f.p + f.x * x + f.y * y, f.y * -1.0, SCREEN_H.phone + (SCREEN_H.tablet - SCREEN_H.phone) * t
end

AddEventHandler('onResourceStop', function(res)
    if res ~= RES then return end
    removeObj()
    stopPose()
    unreplace()   -- (whip_core's DuiPage gives the browser back by itself)
end)
