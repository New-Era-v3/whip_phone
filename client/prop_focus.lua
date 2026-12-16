-- whip_phone client: FOCUS ON THE PHONE IN THE HAND, and the phone's comings and goings in prop mode
-- (Config.PhoneMode 'prop', plan 015 phase 2, Q5).
--
-- FOCUS (Focus): the camera goes over the right shoulder, framed on the screen in use (Config.PropCam), the mouse is a
-- cursor on the prop (client/prop_input.lua), the pad drives the phone as on the overlay, and the player can only
-- walk slowly: no sprint, jump, aim or fighting. Right-click, Backspace outside a text field, being hurt or taking the
-- wheel drop the focus and the phone stays in the hand; a left click takes it again. The key puts it away.
--
-- DRIVING: a driver gets the folded phone only, in the hand with no focus and no camera (calls and notifications:
-- the answer and decline keys work as always). Unfolding is refused ("Pull over to use the tablet"). A passenger has
-- the normal focus, with the seat's camera. An app the phone is held to (RunApp: a skill check) gets the focus anyway.
--
-- PropMode is what client/main.lua calls in prop mode where the overlay would open, close and fold.

Focus = {}
PropMode = {}

-- held off while the phone has focus: sprint, jump, attack, aim, melee (the rest by Config.BlockControls' groups),
-- and Start / Esc (the pause menu stays shut; naming 200 tells whip the phone owns Esc)
local FOCUS_CONTROLS = { 21, 22, 24, 25, 140, 141, 142, 143, 199, 200, 257, 263, 264 }
-- held off while the phone is in the hand without focus: attack, aim, melee (a left click is the refocus, read
-- through the block)
local HAND_CONTROLS = { 24, 25, 140, 141, 142, 143, 257, 263, 264 }
local REFOCUS = 24                    -- the left mouse button (attack)
local CAM_IN_MS, CAM_OUT_MS = 470, 350
local CAM_FOLLOW = 10.0               -- how fast the camera follows the hand (per second, exponential)
local FOV_MIN, FOV_MAX = 8.0, 70.0

local focused = false
local forced = false                  -- focus for an app the phone is held to: kept while driving and hurt
local gen = 0
local cam, camFrom, camAt, camFov = nil, nil, nil, nil
local blockWarned = false

local function isDriver(ped)
    local veh = GetVehiclePedIsIn(ped, false)
    return veh ~= 0 and GetPedInVehicleSeat(veh, -1) == ped
end

-- ---------------------------------------------------------------- the camera
--- Where the camera goes (over the right shoulder), what it looks at (the screen's centre) and its field of view
--- (the screen fills Config.PropCam's `fill` of the picture's height). nil while the prop is not there.
local function camPlace(ped)
    local at, _, height = Prop.screenFrame()
    if not at then return nil end
    local seat = IsPedInAnyVehicle(ped, false)
    local c = seat and Config.PropCam.seat or Config.PropCam.phone
    local b = Config.PropCam.tablet or c
    local t = seat and 0.0 or Prop.foldNow()
    local back = c.back + (b.back - c.back) * t
    local side = c.side + (b.side - c.side) * t
    local lift = c.up + (b.up - c.up) * t
    local fill = c.fill + (b.fill - c.fill) * t
    local head = GetPedBoneCoords(ped, 31086, 0.0, 0.0, 0.0)  -- SKEL_Head
    local fwd = GetEntityForwardVector(ped)
    local right = vector3(fwd.y, -fwd.x, 0.0)
    local from = head - fwd * back + right * side + vector3(0.0, 0.0, lift)
    -- Aim above the screen along camera up so the road stays visible.
    if not seat then
        local delta = at - from
        local dir = delta / math.max(0.001, #delta)
        local up = vector3(0.0, 0.0, 1.0) - dir * dir.z
        at = at + up * (height * 0.415 / math.max(0.01, #up))
    end
    local dist = math.max(0.05, #(at - from))
    local fov = math.deg(2.0 * math.atan((height / 2.0) / (math.max(0.05, fill) * dist)))
    return from, at, math.max(FOV_MIN, math.min(FOV_MAX, fov))
end

local function camApply()
    SetCamCoord(cam, camFrom.x, camFrom.y, camFrom.z)
    PointCamAtCoord(cam, camAt.x, camAt.y, camAt.z)
    SetCamFov(cam, camFov)
end

local function camOn()
    local from, at, fov = camPlace(PlayerPedId())
    if not from then return end
    camFrom, camAt, camFov = from, at, fov
    if not cam then cam = CreateCam('DEFAULT_SCRIPTED_CAMERA', true) end
    camApply()
    SetCamActive(cam, true)
    RenderScriptCams(true, true, CAM_IN_MS, true, true)
end

--- Each frame: the camera eases after the hand (the idle sway and the walk would shake a camera stuck to it).
local function camFollow(dt)
    if not cam then return end
    local from, at, fov = camPlace(PlayerPedId())
    if not from then return end
    local k = 1.0 - math.exp(-CAM_FOLLOW * dt)
    camFrom = camFrom + (from - camFrom) * k
    camAt = camAt + (at - camAt) * k
    camFov = camFov + (fov - camFov) * k
    camApply()
end

local function camOff()
    if not cam then return end
    local old = cam
    cam = nil
    RenderScriptCams(false, true, CAM_OUT_MS, true, true)
    -- destroyed once the ease back to the gameplay camera is over (a refocus meanwhile makes a camera of its own)
    SetTimeout(CAM_OUT_MS + 50, function() DestroyCam(old, false) end)
end

-- ---------------------------------------------------------------- focus
local function focusLoop(mine)
    local ped = PlayerPedId()
    local health = GetEntityHealth(ped)
    local last = GetGameTimer()
    while focused and gen == mine do
        local now = GetGameTimer()
        camFollow((now - last) / 1000.0)
        last = now
        PropInput.frame(PhoneClient.screen:isPad())
        ped = PlayerPedId()
        local hp = GetEntityHealth(ped)
        if not forced and (hp < health or isDriver(ped)) then
            Focus.leave()                                   -- hurt, or took the wheel: the phone stays in the hand
            return
        end
        health = hp
        Wait(0)
    end
end

function Focus.isOn() return focused end

--- Take the focus. A driver gets none, unless `force` (an app the phone is held to).
---@param force boolean|nil
---@return boolean
function Focus.enter(force)
    if focused then return true end
    local ped = PlayerPedId()
    local driver = isDriver(ped)
    if driver and not force then return false end
    focused, forced = true, force == true
    gen = gen + 1
    PhoneClient.screen:open()
    -- Chat and prompts make way; the status HUD, the minimap and the vehicle dial stay (as on the overlay)
    Whip.core:SetScreenOpen(true, 'phone', { keepHud = true })
    -- A slow phone-walk (walk = true), no sprint, jump, aim or fighting. One wrong name in Config.BlockControls
    -- refuses the whole block: said once, and the controls blocked on their own (as client/main.lua's setOpen).
    local blocked, why = Whip.core:BlockControls('whip_phone', { groups = Config.BlockControls, controls = FOCUS_CONTROLS, walk = true })
    if blocked ~= true and GetResourceState('whip_core') == 'started' then
        if not blockWarned then
            blockWarned = true
            print(('^3[whip_phone] Config.BlockControls was refused: %s. Only the phone\'s own controls are blocked.^7'):format(tostring(why)))
        end
        Whip.core:BlockControls('whip_phone', { controls = FOCUS_CONTROLS, walk = true })
    end
    PhoneScreen.send({ type = 'focus', on = true })
    local mine = gen
    if not driver then
        CreateThread(function()
            while focused and gen == mine and PropAnim.drawing() do Wait(16) end
            if focused and gen == mine then camOn() end
        end)
    end
    CreateThread(function() focusLoop(mine) end)
    return true
end

--- Drop the focus: the camera eases back, the mouse and keys are the game's again, the phone stays in the hand.
function Focus.leave()
    if not focused then return end
    focused, forced = false, false
    gen = gen + 1
    PhoneClient.screen:close()
    Whip.core:UnblockControls('whip_phone')
    Whip.core:UnblockControls('whip_phone:keys')   -- (an app that took every key)
    Whip.core:SetScreenOpen(false, 'phone')
    camOff()
    PropInput.reset()
    PhoneScreen.send({ type = 'focus', on = false })
end

-- ---------------------------------------------------------------- the phone out, in prop mode (client/main.lua)
local heldGen = 0

--- While the phone is in the hand: a left click takes the focus again, and taking the wheel folds the phone.
local function handLoop(mine)
    local wasDriver = nil
    while heldGen == mine and Prop.isHeld() do
        local ped = PlayerPedId()
        local driver = isDriver(ped) and PhoneClient.heldApp() == nil
        if driver ~= wasDriver then
            wasDriver = driver
            PhoneScreen.send({ type = 'rules', noTablet = driver })
        end
        if not focused and not driver and IsDisabledControlJustPressed(0, REFOCUS) and Whip.core:IsGameInputFree() ~= false then
            Focus.enter()
        end
        Wait(0)
    end
end

--- The phone comes out (client/main.lua setOpen, in a thread: it waits for the hands and the prop).
---@param mode 'phone'|'tablet'
---@return boolean
function PropMode.out(mode)
    local ped = PlayerPedId()
    local holding = PhoneClient.heldApp() ~= nil
    if isDriver(ped) and not holding then mode = 'phone' end
    -- A drawn gun is put away first (whip_core's FreeHands asks whatever holds the hands, and waits)
    Whip.core:FreeHands()
    if not PhoneClient.isOpen() then return false end          -- put away meanwhile
    local before = heldGen
    while PropAnim.pocketing() do
        Wait(25)
        if before ~= heldGen or not PhoneClient.isOpen() then return false end
    end
    local ok, why = Prop.take(mode)
    if not ok then
        if why ~= 'away' then CreateThread(PhoneClient.closePhone) end
        return false
    end
    Whip.core:BlockControls('whip_phone:hand', { controls = HAND_CONTROLS })
    Whip.core:BlockHands('whip_phone:hand', { only = 'weapons', label = 'Phone' })
    heldGen = heldGen + 1
    local mine = heldGen
    CreateThread(function() handLoop(mine) end)
    Focus.enter(holding)
    return true
end

--- The phone is put away (client/main.lua setOpen).
function PropMode.away()
    heldGen = heldGen + 1
    Focus.leave()
    Whip.core:UnblockControls('whip_phone:hand')
    Whip.core:UnblockHands('whip_phone:hand')
    Prop.away()
end

--- The page shows another display (its 'state'): the hinge and the camera follow. A driver's unfold is refused (the
--- page is told again, and folds back).
---@param v string  'phone' | 'tablet' | 'hidden'
function PropMode.view(v)
    if v ~= 'phone' and v ~= 'tablet' then return end
    if v == 'tablet' and isDriver(PlayerPedId()) and PhoneClient.heldApp() == nil then
        PhoneScreen.send({ type = 'rules', noTablet = true })
        return
    end
    Prop.setView(v)
end
