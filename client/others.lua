-- whip_phone client: EVERYONE ELSE'S PHONE (Config.PhoneMode 'prop', plan 015 phase 4, Q6). Only the owner has the
-- live screen (a DUI on nerp_duo_live, client/prop.lua). Everyone else sees nerp_duo, its screens the baked lock-screen
-- wallpaper, held as the owner holds it: shut, open, or at the ear, and lit in the open app's colour.
--
-- ONE SMALL STATE BAG, NOTHING PER FRAME ON THE NETWORK. The server writes the owner's player bag `whip_phone:hand`
-- (server/others.lua) when the owner's game says it changed: { s = 'closed' | 'open' | 'ear', a = '#rrggbb' | nil }, nil while the phone is pocketed. `a` (the
-- open app's colour, html/core/screen_pocket.js) only while open. The ped's clips are already seen by everyone (the
-- owner's TaskPlayAnim is networked), so the lid follows the other player's left hand here as it does on their screen:
-- during their unfold / fold clip, the hinge is read from the clip's phase (Config.PropAnims' sync windows).
--
-- Each game makes its OWN local nerp_duo for each player within RANGE (never networked, never nerp_duo_live: the live
-- screen's texture swap would show on it), and deletes it when their bag clears, when they go out of range or leave,
-- or when whip_phone stops. A forged bag only changes what a phone looks like.

local KEY = 'whip_phone:hand'
local MODEL = 'nerp_duo'
local FOLD_DICT, FOLD_CLIP = 'nerp_duo_prop', 'fold'
local SCAN_MS = 1000
local RANGE, LEAVE = 40.0, 45.0               -- props made within RANGE, kept until LEAVE (no flicker at the edge)
local GLOW_RANGE = 15.0                       -- the screen's light is drawn for phones this close
local GLOW = { range = 0.6, intensity = 1.5 }
local FOLD_MS = 450
local PUBLISH_MS = 300                        -- the owner's state looked at this often (written only on a change)
local STATES = { closed = 0.0, open = 1.0, ear = 0.0 }

local shown = {}       -- [server id] = { obj, ped, s, a, rgb, fold, from, to, t0, shownFold, starting }
local loop = false     -- the frame loop runs while any phone is shown

local function clean(v)
    if type(v) ~= 'table' or STATES[v.s] == nil then return nil end
    local a = type(v.a) == 'string' and v.a:match('^#%x%x%x%x%x%x$') and v.a or nil
    return { s = v.s, a = v.s == 'open' and a or nil }
end

local function rgbOf(a)
    if not a then return nil end
    return { tonumber(a:sub(2, 3), 16), tonumber(a:sub(4, 5), 16), tonumber(a:sub(6, 7), 16) }
end

local function smooth(x)
    x = math.max(0.0, math.min(1.0, x))
    return x * x * (3.0 - 2.0 * x)
end
local function ease(t) return t < 0.5 and 2.0 * t * t or 1.0 - (-2.0 * t + 2.0) ^ 2 / 2.0 end

-- ---------------------------------------------------------------- the owner: tell the server on a change (server/others.lua writes the bag)
local published = nil   -- json of the value last written ('null' when none)

local function publish(v)
    local key = json.encode(v)
    if key == published then return end
    published = key
    TriggerServerEvent('whip_phone:hand', v and v.s or 'none', v and v.a or '')
end

CreateThread(function()
    while true do
        Wait(PUBLISH_MS)
        local obj = PhoneScreen.mode() == 'prop' and Prop.entity() or nil
        if obj and DoesEntityExist(obj) then
            local s = PropAnim.isEar() and 'ear' or (Prop.foldNow() > 0.5 and 'open' or 'closed')
            publish({ s = s, a = s == 'open' and Pocket.accent() or nil })
        elseif published ~= nil and published ~= 'null' then
            publish(nil)
        end
    end
end)

-- ---------------------------------------------------------------- everyone else: local props
local function remove(sid)
    local e = shown[sid]
    if not e then return end
    shown[sid] = nil
    if e.obj and DoesEntityExist(e.obj) then
        DetachEntity(e.obj, false, false)
        DeleteEntity(e.obj)
    end
end

local function attach(e)
    local g = Prop.grip()
    AttachEntityToEntity(e.obj, e.ped, GetPedBoneIndex(e.ped, g.bone), g.pos.x, g.pos.y, g.pos.z,
        g.rot.x, g.rot.y, g.rot.z, true, true, false, false, 2, true)
end

--- The hinge at `t` on this phone: its fold clip, stopped at that time (as client/prop.lua does for the owner).
local function showFold(e, t)
    if not IsEntityPlayingAnim(e.obj, FOLD_DICT, FOLD_CLIP, 3) then
        PlayEntityAnim(e.obj, FOLD_CLIP, FOLD_DICT, 1000.0, false, true, false, t, 0)
        e.starting = true
        return
    end
    if e.starting then
        SetEntityAnimSpeed(e.obj, FOLD_DICT, FOLD_CLIP, 0.0)
        e.starting = false
    end
    SetEntityAnimCurrentTime(e.obj, FOLD_DICT, FOLD_CLIP, t)
    ForceEntityAiAndAnimationUpdate(e.obj)
    e.shownFold = t
end

local function setState(e, v)
    e.s, e.a, e.rgb = v.s, v.a, rgbOf(v.a)
    local to = STATES[v.s]
    if e.to ~= to then e.from, e.to, e.t0 = e.fold, to, GetGameTimer() end
end

local frameLoop   -- (below)

--- A phone for player `sid` (ped `ped`) in state `v`. Loads the model and the clip: call it from a thread.
local function ensure(sid, ped, v)
    local e = shown[sid]
    if e and e.ped == ped and e.obj and DoesEntityExist(e.obj) and IsEntityAttachedToEntity(e.obj, ped) then
        setState(e, v)
        return
    end
    remove(sid)
    local hash = Whip.core:LoadModel(MODEL, 3000)
    if not hash or not Whip.core:LoadAnimDict(FOLD_DICT, 3000) then return end
    if not DoesEntityExist(ped) or shown[sid] then SetModelAsNoLongerNeeded(hash) return end
    local at = GetEntityCoords(ped)
    local obj = CreateObject(hash, at.x, at.y, at.z - 2.0, false, false, false)
    SetModelAsNoLongerNeeded(hash)
    SetEntityCollision(obj, false, false)
    e = { obj = obj, ped = ped, fold = STATES[v.s], shownFold = -1.0, starting = false }
    e.from, e.to, e.t0 = e.fold, e.fold, 0
    setState(e, v)
    shown[sid] = e
    attach(e)
    if not loop then loop = true; CreateThread(frameLoop) end
end

--- The hinge this frame: from the other player's unfold / fold clip while it plays (their left hand on the lid),
--- otherwise eased to their state.
local function foldFor(e, now)
    local cfg = Config.PropAnims
    if cfg then
        local dict = cfg.dict or 'nerp_duo_anims'
        local name, phase = PropAnim.remoteSwing(e.ped, dict)
        if not name then
            if IsEntityPlayingAnim(e.ped, dict, 'unfold', 3) then name = 'unfold'
            elseif IsEntityPlayingAnim(e.ped, dict, 'fold', 3) then name = 'fold' end
            if name then phase = GetEntityAnimCurrentTime(e.ped, dict, name) end
        end
        if name then
            local w = cfg[name] or { from = 0.25, to = 0.8 }
            local s = smooth((phase - w.from) / math.max(0.01, w.to - w.from))
            local t = name == 'unfold' and s or 1.0 - s
            e.from, e.t0 = t, now
            return t
        end
    end
    if e.fold == e.to then return e.fold end
    local k = math.min(1.0, (now - e.t0) / FOLD_MS)
    return k >= 1.0 and e.to or e.from + (e.to - e.from) * ease(k)
end

frameLoop = function()
    local me = PlayerPedId()
    while next(shown) do
        local now, busy = GetGameTimer(), false
        local here = GetEntityCoords(me)
        for _, e in pairs(shown) do
            if e.obj and DoesEntityExist(e.obj) then
                e.fold = foldFor(e, now)
                if e.starting or e.fold ~= e.shownFold then showFold(e, e.fold); busy = true end
                if e.fold ~= e.to then busy = true end
                if e.rgb and e.s == 'open' and #(GetEntityCoords(e.obj) - here) <= GLOW_RANGE then
                    -- in front of the inner screens (they face the prop's -Y), at the hinge: both halves lit
                    local c = GetOffsetFromEntityInWorldCoords(e.obj, 0.0, -0.05, 0.0)
                    DrawLightWithRange(c.x, c.y, c.z, e.rgb[1], e.rgb[2], e.rgb[3], GLOW.range, GLOW.intensity)
                    busy = true
                end
            end
        end
        -- a frame each only while something moves or glows; otherwise a few looks a second (their clips start an unfold)
        Wait(busy and 0 or 100)
        me = PlayerPedId()
    end
    loop = false
end

--- Every SCAN_MS: who near us holds a phone. Their props made, updated, or taken away.
local function scan()
    local mine = PlayerId()
    local here = GetEntityCoords(PlayerPedId())
    local seen = {}
    for _, pl in ipairs(GetActivePlayers()) do
        if pl ~= mine then
            local sid = GetPlayerServerId(pl)
            local ped = GetPlayerPed(pl)
            local v = clean(Player(sid).state[KEY])
            if v and ped ~= 0 and DoesEntityExist(ped) then
                local d = #(GetEntityCoords(ped) - here)
                if d <= (shown[sid] and LEAVE or RANGE) and IsEntityVisible(ped) then
                    seen[sid] = true
                    ensure(sid, ped, v)
                end
            end
        end
    end
    for sid in pairs(shown) do
        if not seen[sid] then remove(sid) end
    end
end

CreateThread(function()
    while true do
        Wait(SCAN_MS)
        local ok, err = pcall(scan)
        if not ok then print('^1[whip_phone] others: ' .. tostring(err) .. '^7') end
    end
end)

-- A change is seen at once: a phone shown follows it, a new one near us is made now (not at the next scan)
AddStateBagChangeHandler(KEY, nil, function(bagName, _, value)
    local sid = tonumber(tostring(bagName):match('^player:(%d+)$'))
    if not sid or sid == GetPlayerServerId(PlayerId()) then return end
    local v = clean(value)
    local e = shown[sid]
    if e then
        if v then setState(e, v) else remove(sid) end
        return
    end
    if not v then return end
    CreateThread(function()
        local pl = GetPlayerFromServerId(sid)
        if pl == -1 or shown[sid] then return end
        local ped = GetPlayerPed(pl)
        if ped == 0 or not DoesEntityExist(ped) or not IsEntityVisible(ped) then return end
        if #(GetEntityCoords(ped) - GetEntityCoords(PlayerPedId())) <= RANGE then ensure(sid, ped, v) end
    end)
end)

AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    for sid in pairs(shown) do remove(sid) end
end)
