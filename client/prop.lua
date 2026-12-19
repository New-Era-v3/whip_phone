-- THE TRI-FOLD PROP (Dec 17: "props for it, the phone and the unfolded tablet, it should seamlessly unfold, DUI based,
-- nice animations. Other players only see a fake screen, the home screen; only whoever uses it sees the phone itself").
--
-- The phone page runs in a DUI (html/index.html?dui=1, html/core/propframe.js): one atlas, the tablet screen at the top,
-- the cover screen under it. Out, the owner holds their own copy of the prop (whip_tri_*_own, both screens sample that
-- DUI) in the hand, and a camera eases in over the shoulder onto it: nothing is drawn over the screen. The wings swing
-- open on their hinges as it unfolds. The NUI page has the focus and draws nothing: it catches keys and mouse buttons
-- ('pk' / 'pm' / 'pw') and they are passed on to the DUI, the cursor mapped onto the screen through the prop's corners.
-- Other players see the held prop (whip_core emotes trifold / trifoldtab: whip_tri_mid, its screens the home screen
-- picture), its wings local on every client, folded to the holder's statebag triFold.
-- Models: stream_enhanced/whip_tri*.ydr (built in D:\whiptest\phone_prop, tools/phone_game.py).
local RES = GetCurrentResourceName()
local SCALE = 2                                             -- the DUI at twice the atlas: sharp up close (propframe.js ?s=)
local AW, AH = 1024 * SCALE, 1536 * SCALE                   -- the DUI atlas (propframe.js ATLAS)
local REGION = { phone = { 0, 722 * SCALE, 390 * SCALE, 809 * SCALE }, tablet = { 0, 0, 1024 * SCALE, 722 * SCALE } }   -- x, y, w, h on the DUI
-- hinges, in whip_tri_mid's space: rotate about local Z, the left wing closes first (to +180), then the right (-180)
local HINGE = { l = { vec3(0.036197064, 0.00019, 0.0), 1.0 }, r = { vec3(-0.035107064, 0.00252, 0.0), -1.0 } }
-- the live screen's corners in whip_tri_mid's space (top left, top right, bottom right, bottom left); it faces +Y, the
-- viewer's left is +X
local SCREEN = {
    phone  = { vec3(0.036157, 0.00904, 0.075), vec3(-0.036157, 0.00904, 0.075), vec3(-0.036157, 0.00904, -0.075), vec3(0.036157, 0.00904, -0.075) },
    tablet = { vec3(0.106371, 0.0, 0.075), vec3(-0.106371, 0.0, 0.075), vec3(-0.106371, 0.0, -0.075), vec3(0.106371, 0.0, -0.075) },
}
local function clamp(x, a, b) return math.max(a, math.min(b, x)) end
local function lerp(a, b, t) return a + (b - a) * t end
local function easeInOut(t) return t < 0.5 and 4 * t * t * t or 1 - (-2 * t + 2) ^ 3 / 2 end

-- ---------------------------------------------------------------- the DUI
local dui = nil
PhoneDui = {}
function PhoneDui.send(msg) if dui then SendDuiMessage(dui, json.encode(msg)) end end

CreateThread(function()
    dui = CreateDui(('nui://%s/html/index.html?dui=1&res=%s&s=%d'):format(RES, RES, SCALE), AW, AH)
    local by = GetGameTimer() + 15000
    while not IsDuiAvailable(dui) and GetGameTimer() < by do Wait(100) end   -- the handle is empty until it is up
    if not IsDuiAvailable(dui) then print('^1[whip_phone] the phone screen (DUI) did not start^7') end
    CreateRuntimeTextureFromDuiHandle(CreateRuntimeTxd(RES .. '_screen'), 'screen', GetDuiHandle(dui))
    print(('[whip_phone] phone screen (DUI) up: %s'):format(tostring(IsDuiAvailable(dui))))
end)

-- ---------------------------------------------------------------- the phone in the hand, and the camera on it
-- Out, the owner holds their own copy (whip_tri_*_own, the live DUI screen) where the emote holds the networked prop,
-- which this client then does not draw, and a camera over the shoulder eases in onto it. o: the fold (0 phone, 1 tablet).
local view, foldTo = 'hidden', 0.0
local cur = { o = 0.0 }
local anim = nil   -- { from, to, t0, dur } of o
-- the camera in whip_tri_mid's space (the screen faces +Y): a little above and to the side, looking at the screen
local CAM = { phone = { eye = vec3(-0.035, 0.235, 0.045), fov = 42.0 }, tablet = { eye = vec3(-0.03, 0.30, 0.055), fov = 42.0 } }
local CAM_IN_MS, CAM_OUT_MS = 550, 450
local function moveTo(ms) anim = { from = cur.o, to = foldTo, t0 = GetGameTimer(), dur = math.max(1, ms) } end

local parts = nil   -- { mid, wing_l, wing_r }

local function loadModel(name)
    local h = joaat(name)
    if not IsModelInCdimage(h) then return nil end
    RequestModel(h)
    local by = GetGameTimer() + 5000
    while not HasModelLoaded(h) do if GetGameTimer() > by then return nil end Wait(0) end
    return h
end

local function spawn()
    if parts then return true end
    local p = {}
    local at = GetEntityCoords(PlayerPedId())
    for _, k in ipairs({ 'mid', 'wing_l', 'wing_r' }) do
        local h = loadModel('whip_tri_' .. k .. '_own')
        if not h then
            for _, e in pairs(p) do DeleteEntity(e) end
            print('^1[whip_phone] the phone model is not streamed: whip_tri_' .. k .. '_own^7')
            return false
        end
        local e = CreateObject(h, at.x, at.y, at.z - 5.0, false, false, false)
        SetEntityCollision(e, false, false)
        SetEntityCanBeDamaged(e, false)
        p[k] = e
    end
    parts = p
    -- the model's own textures exist only once it is loaded: the DUI goes on them now (again after each load is harmless)
    for _, m in ipairs({ 'whip_tri_mid_own', 'whip_tri_wing_l_own', 'whip_tri_wing_r_own' }) do
        AddReplaceTexture(m, 'scr_own', RES .. '_screen', 'screen')
    end
    return true
end

local hidMid = nil   -- the held prop this client does not draw
local function despawn()
    if hidMid and DoesEntityExist(hidMid) then ResetEntityAlpha(hidMid) end
    hidMid = nil
    if not parts then return end
    for _, e in pairs(parts) do if DoesEntityExist(e) then DeleteEntity(e) end end
    parts = nil
end

--- the own copy on the held prop, its wings at the fold, the held one not drawn here. Attached to the held PROP, not to
--- the ped: a local custom model attached to the hand crashed the game (GTA5_Enhanced.exe+0x127bc94, Dec 17), as the
--- iFruit did. Copying the held prop's coords each frame lagged a frame behind the hand when turning (Dec 17).
--- false: the held prop is not there (yet).
local function place()
    local net = LocalPlayer.state.triMid
    local mid = net and NetworkDoesNetworkIdExist(net) and NetToObj(net) or 0
    if mid == 0 or not DoesEntityExist(mid) then return false end
    -- alpha, not SetEntityLocallyInvisible: that hid the copy attached to it as well (Dec 17: "no phone")
    if hidMid ~= mid then SetEntityAlpha(mid, 0, false); hidMid = mid end
    if not IsEntityAttachedToEntity(parts.mid, mid) then
        AttachEntityToEntity(parts.mid, mid, 0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, false, false, false, false, 2, true)
    end
    local c2 = 1.0 - cur.o                                  -- how closed: the left wing goes first, then the right over it
    local a = { l = easeInOut(clamp(c2 * 2.0, 0.0, 1.0)), r = easeInOut(clamp(c2 * 2.0 - 1.0, 0.0, 1.0)) }
    for k, hg in pairs(HINGE) do
        local p = hg[1]
        AttachEntityToEntity(parts['wing_' .. k], parts.mid, 0, p.x, p.y, p.z, 0.0, 0.0, 180.0 * a[k] * hg[2], false, false, false, false, 2, true)
    end
    return true
end

local cam, leaving = nil, nil   -- leaving: when the camera's ease back out ends
local function aimCam()
    local k = easeInOut(clamp(cur.o, 0.0, 1.0))
    local e = CAM.phone.eye + (CAM.tablet.eye - CAM.phone.eye) * k
    local eye, at = GetOffsetFromEntityInWorldCoords(parts.mid, e.x, e.y, e.z), GetEntityCoords(parts.mid)
    SetCamCoord(cam, eye.x, eye.y, eye.z)
    PointCamAtCoord(cam, at.x, at.y, at.z)
    SetCamFov(cam, lerp(CAM.phone.fov, CAM.tablet.fov, k))
end

-- ---------------------------------------------------------------- the mouse on the screen
local cursorIn, lastX, lastY = false, -1, -1

local function screenOf(mode)
    local q = SCREEN[mode]
    local out = {}
    for i = 1, 4 do
        local w = GetOffsetFromEntityInWorldCoords(parts.mid, q[i].x, q[i].y, q[i].z)
        local ok, x, y = GetScreenCoordFromWorldCoord(w.x, w.y, w.z)
        if not ok then return nil end
        out[i] = { x, y }
    end
    return out
end

--- where a point on the screen (x, y, 0..1) is on the phone's screen (u, v, 0..1), through its 4 projected corners
--- (tl, tr, br, bl): the inverse of the square-to-quad perspective map (Heckbert), so it holds for a screen seen at an
--- angle, where a flat 3-corner map was off by up to a button on the far side (Dec 17: "some buttons are hard to click").
function PhoneProp_unproject(q, x, y)
    local x0, y0, x1, y1, x2, y2, x3, y3 = q[1][1], q[1][2], q[2][1], q[2][2], q[3][1], q[3][2], q[4][1], q[4][2]
    local sx, sy = x0 - x1 + x2 - x3, y0 - y1 + y2 - y3
    local dx1, dx2, dy1, dy2 = x1 - x2, x3 - x2, y1 - y2, y3 - y2
    local den = dx1 * dy2 - dx2 * dy1
    if math.abs(den) < 1e-12 then return nil end
    local g, h = (sx * dy2 - dx2 * sy) / den, (dx1 * sy - sx * dy1) / den
    local a, b, c = x1 - x0 + g * x1, x3 - x0 + h * x3, x0
    local d, e, f = y1 - y0 + g * y1, y3 - y0 + h * y3, y0
    local w = (d * h - e * g) * x + (b * g - a * h) * y + (a * e - b * d)
    if math.abs(w) < 1e-12 then return nil end
    return ((e - f * h) * x + (c * h - b) * y + (b * f - c * e)) / w, ((f * g - d) * x + (a - c * g) * y + (c * d - a * f)) / w
end

local function trackCursor(mode)
    cursorIn = false
    local s = screenOf(mode)
    if not s then return end
    local cx, cy = GetNuiCursorPosition()
    local rw, rh = GetActiveScreenResolution()
    local u, v = PhoneProp_unproject(s, cx / rw, cy / rh)
    if not u or u < 0 or u > 1 or v < 0 or v > 1 then return end
    cursorIn = true
    local g = REGION[mode]
    local x, y = math.floor(g[1] + u * (g[3] - 1)), math.floor(g[2] + v * (g[4] - 1))
    if x ~= lastX or y ~= lastY then lastX, lastY = x, y; SendDuiMouseMove(dui, x, y) end
end

RegisterNUICallback('pm', function(d, cb)
    cb({})
    if not dui or type(d) ~= 'table' then return end
    local b = (d.b == 'right' or d.b == 'middle') and d.b or 'left'
    if d.down then if cursorIn then SendDuiMouseDown(dui, b) end else SendDuiMouseUp(dui, b) end
end)
RegisterNUICallback('pw', function(d, cb)
    cb({})
    if dui and cursorIn and type(d) == 'table' then SendDuiMouseWheel(dui, -math.floor(tonumber(d.dy) or 0), 0) end
end)
RegisterNUICallback('pk', function(d, cb)
    cb({})
    if type(d) ~= 'table' or type(d.key) ~= 'string' or #d.key > 24 then return end
    PhoneDui.send({ type = 'key', key = d.key, code = tostring(d.code or ''), down = d.down == true, rep = d.rep == true,
        shift = d.shift == true, ctrl = d.ctrl == true, alt = d.alt == true })
end)

-- the fold and the middle piece go to everyone through the server (server/photos.lua triState):
-- with sv_stateBagStrictMode on, a client may not write its own state bag
local function share(k, v) TriggerServerEvent('whip_phone:server:triState', k, v or 0) end

-- ---------------------------------------------------------------- the page says
RegisterNUICallback('fold', function(d, cb)
    cb({})
    foldTo = (type(d) == 'table' and tonumber(d.to) or 0) >= 0.5 and 1.0 or 0.0
    share('triFold', foldTo)
    moveTo(clamp(tonumber(d.ms) or 600, 0, 2000))
end)
RegisterNUICallback('pose', function(d, cb)
    cb({})
    -- shortcut: the camera app's pose (held up as a lens) is not shown on the prop yet
end)

--- client/main.lua: what the page shows now (hidden | peek | phone | tablet)
function PhoneProp_state(v)
    if v == view then return end
    print('[whip_phone] phone shows: ' .. tostring(v))
    view = v
    if v == 'hidden' or v == 'peek' then foldTo = 0.0; share('triFold', 0.0); moveTo(420) end
end

-- the hold anims (whip_core emote_list 'trifold' / 'trifoldtab') sway: the close-up wants a still hand, so they stand
-- on one frame while the phone is open. SetEntityAnimSpeed only holds for the frame it is called in.
local HOLDS = { { 'whip_phone@', 'cellphone_text_read_base' }, { 'amb@world_human_tourist_map@male@base', 'base' } }
local held = {}
local function stillHand()
    local ped = PlayerPedId()
    for i, h in ipairs(HOLDS) do
        if IsEntityPlayingAnim(ped, h[1], h[2], 3) then
            if not held[i] then SetEntityAnimCurrentTime(ped, h[1], h[2], 0.0); held[i] = true end
            SetEntityAnimSpeed(ped, h[1], h[2], 0.0)
        else
            held[i] = nil
        end
    end
end

-- the frame loop: only while the phone is out, or its camera is easing back
CreateThread(function()
    while true do
        local shown = view == 'phone' or view == 'tablet'
        if not shown and cam and not leaving then
            leaving = GetGameTimer() + CAM_OUT_MS
            RenderScriptCams(false, true, CAM_OUT_MS, true, false)
        elseif shown and leaving then
            leaving = nil
            RenderScriptCams(true, true, CAM_IN_MS, true, false)
        end
        if not shown and not cam then
            if parts then despawn() end
            Wait(100)
        elseif spawn() then
            if anim then
                local k = clamp((GetGameTimer() - anim.t0) / anim.dur, 0.0, 1.0)
                cur.o = lerp(anim.from, anim.to, easeInOut(k))
                if k >= 1.0 then anim = nil end
            end
            if not place() then
                -- no held prop: not out yet (the emote is starting), or already gone (put away): the copy goes with it
                if not shown then
                    if cam then RenderScriptCams(false, true, CAM_OUT_MS, true, false); DestroyCam(cam, false); cam, leaving = nil, nil end
                    despawn()
                else
                    for _, e in pairs(parts) do SetEntityLocallyInvisible(e) end
                end
                Wait(0)
                goto continue
            end
            if shown then stillHand() end
            if not cam then
                cam = CreateCam('DEFAULT_SCRIPTED_CAMERA', true)
                aimCam()
                RenderScriptCams(true, true, CAM_IN_MS, true, false)
            end
            aimCam()
            if leaving and GetGameTimer() >= leaving then
                DestroyCam(cam, false); cam, leaving = nil, nil
                despawn()
            elseif shown and not anim then
                trackCursor(foldTo >= 0.5 and 'tablet' or 'phone')
            else
                cursorIn = false
            end
            Wait(0)
        else
            Wait(500)
        end
        ::continue::
    end
end)

-- ---------------------------------------------------------------- the held prop's wings, on every client
-- The held prop (whip_tri_mid, a networked emote prop) is one part: each client hangs the two wings on it locally and
-- folds them to its holder's statebag triFold, eased. The holder says which object it is (triMid: its net id).
local holders = {}   -- [server id] = { mid, l, r, o }

local function dropWings(sid)
    local h = holders[sid]
    if not h then return end
    for _, k in ipairs({ 'l', 'r' }) do if h[k] and DoesEntityExist(h[k]) then DeleteEntity(h[k]) end end
    holders[sid] = nil
end

-- the holder: find our held whip_tri_mid while the phone is out, and name it
CreateThread(function()
    local mh, named = joaat('whip_tri_mid'), nil
    while true do
        Wait(250)   -- quick: the camera waits for it
        local mine = nil
        if view ~= 'hidden' then
            local ped = PlayerPedId()
            for _, obj in ipairs(GetGamePool('CObject')) do
                if GetEntityModel(obj) == mh and IsEntityAttachedToEntity(obj, ped) and NetworkGetEntityIsNetworked(obj) then mine = ObjToNet(obj) break end
            end
        end
        if mine ~= named then named = mine; share('triMid', mine) end
    end
end)

-- everyone: wings on every holder's prop nearby
CreateThread(function()
    while true do
        local me = GetEntityCoords(PlayerPedId())
        local seen = {}
        for _, pl in ipairs(GetActivePlayers()) do
            local sid = GetPlayerServerId(pl)
            local net = Player(sid).state.triMid
            if pl ~= PlayerId() and net and NetworkDoesNetworkIdExist(net) then   -- our own: the own copy is drawn
                local mid = NetToObj(net)
                if mid ~= 0 and DoesEntityExist(mid) and #(GetEntityCoords(mid) - me) < 40.0 then
                    seen[sid] = true
                    local h = holders[sid]
                    if h and h.mid ~= mid then dropWings(sid); h = nil end
                    if not h then
                        h = { mid = mid, o = tonumber(Player(sid).state.triFold) or 0.0 }
                        for _, k in ipairs({ 'l', 'r' }) do
                            local m = loadModel('whip_tri_wing_' .. k)
                            if m then
                                h[k] = CreateObject(m, me.x, me.y, me.z - 5.0, false, false, false)
                                SetEntityCollision(h[k], false, false)
                            end
                        end
                        holders[sid] = h
                    end
                end
            end
        end
        for sid in pairs(holders) do if not seen[sid] then dropWings(sid) end end
        if next(holders) then
            local t0 = GetGameTimer()
            while GetGameTimer() - t0 < 500 do
                for sid, h in pairs(holders) do
                    if DoesEntityExist(h.mid) then
                        local want = tonumber(Player(sid).state.triFold) or 0.0
                        h.o = h.o + clamp(want - h.o, -0.03, 0.03)           -- about 0.6 s end to end
                        local c2 = 1.0 - h.o
                        local a = { l = easeInOut(clamp(c2 * 2.0, 0.0, 1.0)), r = easeInOut(clamp(c2 * 2.0 - 1.0, 0.0, 1.0)) }
                        for k, hg in pairs(HINGE) do
                            local p = hg[1]
                            if h[k] then AttachEntityToEntity(h[k], h.mid, 0, p.x, p.y, p.z, 0.0, 0.0, 180.0 * a[k] * hg[2], false, false, false, false, 2, true) end
                        end
                    end
                end
                Wait(0)
            end
        else
            Wait(500)
        end
    end
end)

-- /tripose x y z rx ry rz : moves the held prop in the hand (this client only), to find its place; prints the line
RegisterCommand('tripose', function(_, a)
    local net = LocalPlayer.state.triMid
    if not net then return print('[whip_phone] take the phone out first') end
    local mid = NetToObj(net)
    local v = {}
    for i = 1, 6 do v[i] = tonumber(a[i]) or 0.0 end
    AttachEntityToEntity(mid, PlayerPedId(), GetPedBoneIndex(PlayerPedId(), 28422), v[1], v[2], v[3], v[4], v[5], v[6], true, true, false, true, 1, true)
    print(('[whip_phone] offset = { %.3f, %.3f, %.3f }, rot = { %.1f, %.1f, %.1f }'):format(v[1], v[2], v[3], v[4], v[5], v[6]))
end, false)

AddEventHandler('onResourceStop', function(r)
    if r ~= RES then return end
    despawn()
    if cam then RenderScriptCams(false, false, 0, true, false); DestroyCam(cam, false) end
    for sid in pairs(holders) do dropWings(sid) end
    if dui then DestroyDui(dui) end
end)
