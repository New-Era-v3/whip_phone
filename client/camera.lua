-- Royal Phone's camera on whip_phone: a scripted camera where the phone is, its picture seen through the phone's
-- screen. While it is on, the phone is held up in the middle of the screen (frame.js setPose) and its screen is
-- see-through: what shows through it is the photo. The shot is the game's own picture (whip_core's TakeScreenshot:
-- no page is in it, the phone's own included) at full size; the camera page cuts the viewfinder out of it, makes the
-- photo and its thumbnail, and has the server keep it on the SIM (server/photos.lua).
--
-- Built as whip_core's own camera item is (whip_core client/items/camera.lua), which looks through a lens properly:
-- REAR LENS: fixed to the player at their eyes, turned by the mouse / right stick; the player faces where it looks,
-- with the game's first person under it so a walk goes that way, and the player and what they hold are hidden on this
-- game only (everyone else sees them with the phone up), so they are not in their own photo.
-- SELFIE LENS: fixed an arm's length in front of the face, pointed at the head by the game, swung round the face by
-- the look input; the player looks into it. Zoom: the wheel held (as noclip's), D-pad up / down, the + - buttons.
--
-- Controls: mouse / right stick look, wheel / D-pad zoom, left click / RT shoot, Q / RB flip, F / Y flash,
-- Alt the cursor (the phone's own buttons), Backspace / Esc / B leave.
local FOV_START, FOV_MIN, FOV_MAX = 55.0, 55.0 / 7.0, 70.0
local SELFIE_FOV_MIN = 38.0
local HEAD = 31086                    -- SKEL_Head
local EYE_UP, EYE_FORWARD = 0.06, 0.14
local SELFIE_DIST, SELFIE_UP = 0.62, 0.04
local LOOK = 4.0                      -- the mouse, as whip_core's camera (slower as the lens narrows)
local PAD_LOOK = 140.0                -- degrees a second, the right stick all the way over
local ZOOM_STEP = 1.6                 -- degrees a frame while the wheel is held
local FIRST_PERSON = 4
local KEYS = { shoot = 24, flip = 44, flash = 23, cursor = 19, back = 177, esc = 200, padB = 202,
               wheelIn = 241, wheelOut = 242, padIn = 172, padOut = 173 }
local BLOCK = { groups = { 'combat', 'weaponWheel' },
                controls = { 0, 14, 15, 16, 17, 19, 22, 23, 24, 25, 26, 36, 37, 44, 45, 140, 141, 142, 172, 173, 177, 199, 200, 202, 241, 242, 257, 263, 264 },
                walk = true, mode = true }

local S = { on = false, cam = nil, front = false, fov = FOV_START, fovTarget = FOV_START, flash = false, cursor = false,
            yaw = 0.0, pitch = 0.0, orbit = 0.0, lift = 0.0, busy = false, flashUntil = 0, held = {}, heldAt = 0,
            lookAt = 0, viewMode = nil, eye = nil }

local function rad(d) return d * math.pi / 180.0 end
local function fwd(h) return vector3(-math.sin(rad(h)), math.cos(rad(h)), 0.0) end
local function fovMin() return S.front and SELFIE_FOV_MIN or FOV_MIN end
--- the zoom as the page shows it: 0 wide to 1 as far in as this lens goes
local function zoomOf() return math.max(0.0, math.min(1.0, (FOV_START - S.fovTarget) / (FOV_START - fovMin()))) end

local function tell()
    PhoneUI.push('camera', 'state', { on = S.on, front = S.front, zoom = zoomOf(), flash = S.flash, cursor = S.cursor, busy = S.busy })
end

local function setCursor(on)
    S.cursor = on
    if on then PhoneFocus.resume() else PhoneFocus.suspend() end
    tell()
end

local lastTold = -1
local function zoomTo(target)
    S.fovTarget = math.max(fovMin(), math.min(FOV_MAX, target))
    local z = math.floor(zoomOf() * 20 + 0.5)
    if z ~= lastTold then lastTold = z; tell() end
end

--- what the player holds (the phone in their hand): hidden from the lens
local function heldThings(ped)
    if GetGameTimer() - S.heldAt < 1000 then return S.held end
    S.heldAt = GetGameTimer()
    local list = {}
    for _, obj in ipairs(GetGamePool('CObject')) do
        if IsEntityAttachedToEntity(obj, ped) then list[#list + 1] = obj end
    end
    S.held = list
    return list
end

-- THE SELFIE POSE (Nov 30): on the selfie lens the player holds the phone out at arm's length and looks into it,
-- instead of the phone emote's reading pose. The phone emote is put down (PhoneHands, client/main.lua: only when it is
-- ours), the server puts a phone in the right hand as that emote's (server/photos.lua selfieProp: whip_core HoldProps),
-- and the clip plays on the upper body so the player still walks. The first clip this game has is used; none: the
-- reading pose stays. Back on the rear lens, or the camera closed, the phone emote is given back.
local SELFIE_CLIPS = { { 'cellphone@self', 'selfie' }, { 'cellphone@', 'cellphone_photo_idle' } }
local SELFIE_FLAG = 49                -- repeat, upper body, the player keeps control
local pose = { on = false, clip = nil, checked = false, at = 0 }

--- the selfie clip this game has ({ dict, clip }), looked for once
local function selfieClip()
    if pose.checked then return pose.clip end
    pose.checked = true
    for _, c in ipairs(SELFIE_CLIPS) do
        if DoesAnimDictExist(c[1]) then
            RequestAnimDict(c[1])
            local t = GetGameTimer() + 1500
            while not HasAnimDictLoaded(c[1]) and GetGameTimer() < t do Wait(0) end
            if HasAnimDictLoaded(c[1]) and GetAnimDuration(c[1], c[2]) > 0.0 then
                pose.clip = c
                print(('[whip_phone] selfie pose: %s / %s'):format(c[1], c[2]))
                return c
            end
        end
    end
    print('^3[whip_phone] selfie pose: no selfie clip in this game, the phone stays in the reading pose^7')
    return nil
end

local function playPose(ped)
    TaskPlayAnim(ped, pose.clip[1], pose.clip[2], 4.0, 4.0, -1, SELFIE_FLAG, 0.0, false, false, false)
    pose.at = GetGameTimer()
end

local function poseOn(ped)
    if pose.on or not selfieClip() then return end
    if not (PhoneHands and PhoneHands.take()) then return end   -- the hands are not ours (sitting, in a car...)
    pose.on = true
    TriggerServerEvent('whip_phone:server:selfieProp', true)
    playPose(ped)
end

local function poseOff(ped)
    if not pose.on then return end
    pose.on = false
    if IsEntityPlayingAnim(ped, pose.clip[1], pose.clip[2], 3) then StopAnimTask(ped, pose.clip[1], pose.clip[2], 2.0) end
    TriggerServerEvent('whip_phone:server:selfieProp', false)
    if PhoneHands then PhoneHands.give() end
end

--- held while the selfie lens is on: a clip something else stopped (a jump, a bump) is played again
local function poseKeep(ped)
    if pose.on and GetGameTimer() - pose.at > 500 and not IsEntityPlayingAnim(ped, pose.clip[1], pose.clip[2], 3)
        and not IsPedFalling(ped) and not IsPedRagdoll(ped) then
        playPose(ped)
    end
end

--- fix the lens to the player for the side in use
local function mount(ped)
    local head = GetPedBoneCoords(ped, HEAD, 0.0, 0.0, 0.0)
    S.eye = GetOffsetFromEntityGivenWorldCoords(ped, head.x, head.y, head.z)
    StopCamPointing(S.cam)
    DetachCam(S.cam)
    if S.front then
        S.orbit, S.lift = 0.0, 0.0
        AttachCamToEntity(S.cam, ped, 0.0, S.eye.y + SELFIE_DIST, S.eye.z + SELFIE_UP, true)
        PointCamAtPedBone(S.cam, ped, HEAD, 0.0, 0.0, -0.02, true)
        if S.viewMode then SetFollowPedCamViewMode(S.viewMode) end
        poseOn(ped)
    else
        poseOff(ped)
        -- the rear lens rides the game's own first person camera (its place and its turn, as the game has them: the
        -- way Royal Phone's does), so it always looks where the player looks
        SetFollowPedCamViewMode(FIRST_PERSON)
        SetGameplayCamRelativeHeading(0.0)
        TaskClearLookAt(ped)
    end
    S.fovTarget = math.max(fovMin(), S.fovTarget)
end

local stop

--- the phone's own block (client/main.lua setOpen) holds the look off while it is up; the rear lens looks with the
--- game's camera, so while the camera is on that block is held without it, and given back as it was after
local function phoneBlock(withLook)
    local groups = {}
    for _, g in ipairs(Config.BlockControls or {}) do
        if withLook or g ~= 'look' then groups[#groups + 1] = g end
    end
    Whip.core:UnblockControls('whip_phone')
    if Whip.core:BlockControls('whip_phone', { groups = groups, controls = { 199, 200 } }) ~= true then
        Whip.core:BlockControls('whip_phone', { controls = { 199, 200 } })
    end
end

local function flip(ped)
    S.front = not S.front
    mount(ped)
    tell()
end

--- one frame of the lens: look, zoom, the player, the flash
local function frame(ped)
    local slow = S.fov / FOV_START
    local lr, ud = 0.0, 0.0
    if not S.cursor then
        if IsUsingKeyboard(0) then
            lr, ud = GetDisabledControlNormal(0, 1) * LOOK * slow, GetDisabledControlNormal(0, 2) * LOOK * slow
        else
            local dt = GetFrameTime()
            lr, ud = GetDisabledControlNormal(0, 1) * PAD_LOOK * slow * dt, GetDisabledControlNormal(0, 2) * PAD_LOOK * slow * dt
        end
        if IsDisabledControlPressed(0, KEYS.wheelIn) or IsDisabledControlPressed(0, KEYS.padIn) then zoomTo(S.fovTarget - ZOOM_STEP) end
        if IsDisabledControlPressed(0, KEYS.wheelOut) or IsDisabledControlPressed(0, KEYS.padOut) then zoomTo(S.fovTarget + ZOOM_STEP) end
    end
    if S.front then
        if S.viewMode and GetFollowPedCamViewMode() == FIRST_PERSON and S.viewMode ~= FIRST_PERSON then SetFollowPedCamViewMode(S.viewMode) end
        -- swung round the face, the lens kept on it by the game (PointCamAtPedBone)
        S.orbit = math.max(-45.0, math.min(45.0, S.orbit - lr))
        S.lift = math.max(-0.18, math.min(0.22, S.lift - ud * 0.01))
        local a = rad(S.orbit)
        AttachCamToEntity(S.cam, ped, math.sin(a) * SELFIE_DIST, S.eye.y + math.cos(a) * SELFIE_DIST, S.eye.z + SELFIE_UP + S.lift, true)
        if GetGameTimer() - S.lookAt > 400 then          -- the player looks into the lens
            S.lookAt = GetGameTimer()
            local c = GetCamCoord(S.cam)
            TaskLookAtCoord(ped, c.x, c.y, c.z, 1500, 2048, 3)
        end
        poseKeep(ped)
    else
        -- the game's first person camera, looked about with the mouse / stick as always; the lens takes its place and
        -- its turn (a touch ahead of the eyes) and only the zoom is its own
        if GetFollowPedCamViewMode() ~= FIRST_PERSON and not IsPedInAnyVehicle(ped, false) then SetFollowPedCamViewMode(FIRST_PERSON) end
        local c, r = GetGameplayCamCoord(), GetGameplayCamRot(2)
        local p, h = rad(r.x), rad(r.z)
        local dir = vector3(-math.sin(h) * math.cos(p), math.cos(h) * math.cos(p), math.sin(p))
        local at = c + dir * 0.1
        SetCamCoord(S.cam, at.x, at.y, at.z)
        SetCamRot(S.cam, r.x, 0.0, r.z, 2)
        S.pitch = r.x
        -- the lens is at the eyes: the head, the hands and the phone would fill it
        SetEntityLocallyInvisible(ped)
    end
    for _, obj in ipairs(heldThings(ped)) do if DoesEntityExist(obj) then SetEntityLocallyInvisible(obj) end end
    S.fov = S.fov + (S.fovTarget - S.fov) * 0.2
    SetCamFov(S.cam, S.fov)
    if GetGameTimer() < S.flashUntil then
        local c, r = GetCamCoord(S.cam), GetCamRot(S.cam, 2)
        local f = fwd(r.z) * (S.front and 0.15 or 0.9)
        DrawLightWithRange(c.x + f.x, c.y + f.y, c.z, 255, 255, 255, 8.0, S.front and 4.0 or 12.0)
    end
end

local function loop()
    CreateThread(function()
        while S.on do
            local ped = PlayerPedId()
            if IsEntityDead(ped) or IsPedRagdoll(ped) or not PhoneFocus.isOpen() then stop() break end
            HideHudAndRadarThisFrame()
            if not S.cursor then
                if IsDisabledControlJustPressed(0, KEYS.shoot) then PhoneUI.push('camera', 'trigger', {}) end
                if IsDisabledControlJustPressed(0, KEYS.flip) then flip(ped) end
                if IsDisabledControlJustPressed(0, KEYS.flash) then S.flash = not S.flash; tell() end
                if IsDisabledControlJustPressed(0, KEYS.back) or IsDisabledControlJustPressed(0, KEYS.esc) or IsDisabledControlJustPressed(0, KEYS.padB) then
                    stop()
                    PhoneUI.push('camera', 'left', {})
                    break
                end
            end
            if IsDisabledControlJustPressed(0, KEYS.cursor) then setCursor(not S.cursor) end
            frame(ped)
            Wait(0)
        end
    end)
end

local function start(front)
    if S.on then return true end
    if not PhoneFocus.isOpen() then return false, 'Take the phone out first' end
    local ped = PlayerPedId()
    S.on, S.front, S.cursor, S.busy, S.flashUntil = true, front == true, false, false, 0
    S.fov, S.fovTarget, S.heldAt, lastTold = FOV_START, FOV_START, 0, -1
    S.viewMode = GetFollowPedCamViewMode()
    S.cam = CreateCam('DEFAULT_SCRIPTED_CAMERA', true)
    mount(ped)
    SetCamFov(S.cam, S.fov)
    RenderScriptCams(true, true, 250, true, false)
    Whip.core:BlockControls('whip_phone:camera', BLOCK)
    phoneBlock(false)
    PhoneFocus.suspend()
    loop()
    tell()
    return true
end

stop = function()
    if not S.on then return end
    S.on = false
    local ped = PlayerPedId()
    RenderScriptCams(false, true, 250, true, false)
    local cam = S.cam
    S.cam = nil
    poseOff(ped)
    SetTimeout(300, function() if cam and DoesCamExist(cam) then DestroyCam(cam, false) end end)
    TaskClearLookAt(ped)
    if S.viewMode then SetFollowPedCamViewMode(S.viewMode) end
    SetGameplayCamRelativeHeading(0.0)
    SetGameplayCamRelativePitch(S.front and 0.0 or S.pitch, 1.0)
    Whip.core:UnblockControls('whip_phone:camera')
    if PhoneFocus.isOpen() then phoneBlock(true) end
    PhoneFocus.resume()
    tell()
end

PhoneLocal = PhoneLocal or {}
PhoneLocal['whip_phone:camera:start'] = function(args) return start(args.front) end
PhoneLocal['whip_phone:camera:stop'] = function() stop(); return true end
PhoneLocal['whip_phone:camera:set'] = function(args)
    if not S.on then return true end
    if args.front ~= nil and (args.front == true) ~= S.front then flip(PlayerPedId()) end
    if args.flash ~= nil then S.flash = args.flash == true end
    -- a zoom stop (the page's 1x 2x 5x): 0 wide to 1 as far in as this lens goes
    if type(args.zoomTo) == 'number' then zoomTo(FOV_START - math.max(0.0, math.min(1.0, args.zoomTo)) * (FOV_START - fovMin())) end
    if type(args.zoomBy) == 'number' then zoomTo(S.fovTarget - math.max(-0.3, math.min(0.3, args.zoomBy)) * (FOV_START - fovMin())) end
    if args.cursor ~= nil and (args.cursor == true) ~= S.cursor then setCursor(args.cursor == true) end
    tell()
    return true
end

--- The page reads the game's picture itself (html/modules/camera GameShot: bound once; whip_core's TakeScreenshot
--- binds anew each shot and on Enhanced every shot after the first came back as the first, Nov 30), so this only
--- plays the flash and the shutter. args.fallback: the page's own read failed, so whip_core's shot is taken here.
PhoneLocal['whip_phone:camera:shoot'] = function(args)
    if not S.on then return false, 'The camera is off' end
    if S.busy then return false, 'One moment' end
    -- other resources may want to know a photo was taken (boosting: casing a car), not what is in it
    if not (type(args) == 'table' and args.fallback) then TriggerEvent('whip_phone:photoTaken', { front = S.front == true }) end
    if not (type(args) == 'table' and args.fallback) then
        if S.flash then S.flashUntil = GetGameTimer() + 250; Wait(90) end
        PlaySoundFrontend(-1, 'Camera_Shoot', 'Phone_Soundset_Franklin', true)
        return true
    end
    S.busy = true; tell()
    -- the whole screen, no wider than 1920 (the page cuts the viewfinder out of it)
    local shot, why = Whip.core:TakeScreenshot({ format = 'jpg', quality = 0.92, width = math.min(1920, (GetActiveScreenResolution())) })
    S.busy = false; tell()
    if not shot then
        print(('^3[whip_phone] camera: no picture: %s^7'):format(tostring(why)))
        return false, why or 'The camera could not take the picture'
    end
    return { shot = shot }
end

--- keep a photo the page made (the viewfinder cut out of the shot): a ticket from the server, then the photo sent to it
--- in pieces (TriggerLatentServerEvent, as whip_core's own screenshots go), and its answer awaited
local waiting = {}
RegisterNetEvent('whip_phone:client:photoSaved', function(token, result, why)
    local p = waiting[token]
    if p then waiting[token] = nil; p:resolve({ result, why }) end
end)
PhoneLocal['whip_phone:camera:upload'] = function(args)
    if type(args.image) ~= 'string' or type(args.thumb) ~= 'string' then return false, 'No picture' end
    local ticket, why = Whip.core:Callback('whip_phone:camera:begin', {})
    if not ticket or not ticket.token then return false, why or 'The photo could not be kept' end
    local p = promise.new()
    waiting[ticket.token] = p
    SetTimeout(45000, function() if waiting[ticket.token] then waiting[ticket.token] = nil; p:resolve({ false, 'The photo took too long, take it again' }) end end)
    TriggerLatentServerEvent('whip_phone:server:photoUpload', 250000, ticket.token, args.image, args.thumb)
    local r = Citizen.Await(p)
    if not r[1] then
        print(('^3[whip_phone] camera: the photo was not kept: %s^7'):format(tostring(r[2])))
        return false, r[2] or 'The photo was not kept'
    end
    PhoneUI.push('camera', 'shot', r[1])
    return r[1]
end

--- a photo for the gallery, full size: asked of the server and sent back in pieces (server/photos.lua photoGet), as
--- photos are big now; the gallery page asks for it as before ('whip_phone:gallery:photo')
local fetching, fetchN = {}, 0
RegisterNetEvent('whip_phone:client:photoGot', function(token, result, why)
    local p = fetching[token]
    if p then fetching[token] = nil; p:resolve({ result, why }) end
end)
PhoneLocal['whip_phone:gallery:photo'] = function(args)
    local id = math.tointeger(tonumber(type(args) == 'table' and args.id or nil))
    if not id or id < 1 then return false, 'No such photo' end
    fetchN = fetchN + 1
    local token = ('g%d_%d'):format(fetchN, GetGameTimer())
    local p = promise.new()
    fetching[token] = p
    SetTimeout(30000, function() if fetching[token] then fetching[token] = nil; p:resolve({ false, 'The photo took too long to open' }) end end)
    TriggerServerEvent('whip_phone:server:photoGet', token, id)
    local r = Citizen.Await(p)
    if not r[1] then return false, r[2] or 'That photo could not be opened' end
    return r[1]
end

AddEventHandler('whip_phone:client:opened', function(on) if not on then stop() end end)
AddEventHandler('onResourceStop', function(res) if res == GetCurrentResourceName() then stop() end end)
