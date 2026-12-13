-- whip_phone client: THE PHONE AT THE EAR (Config.PhoneMode 'prop', plan 015 phase 4). A call is live (dialing,
-- ringing at the other end, connecting, on: the phone's page says so, client/pocket.lua):
--
--   - POCKETED (answered with the key while the phone was away, or put away during the call): the phone comes out to
--     the ear (take_out, then call_ear). No focus, no camera, no cursor: the player keeps walking, driving, talking.
--     The hands hold the phone, so weapons wait (as with the phone out). The decline key ends the call from here
--     (html/core/screen_pocket.js); taking the phone out (F3) shows the call screen.
--   - OUT, without focus (right-click dropped it, or it was never taken: driving): the hands put it to the ear too, and
--     back to the screen as soon as the focus comes back.
--   - OUT, with focus: the player is looking at it (the call screen, an app): the normal idle.
--
-- When the call is over, a phone taken out for it goes back to the pocket (put_away); one the player had out stays.
-- Without the phone's clips (Config.PropAnims false, or not loaded) there is no call_ear, and nothing here takes the
-- phone out.

PropCall = {}

local LOOK_MS = 250
-- held off while the phone is at the ear: attack, aim, melee (as client/prop_focus.lua's hand block)
local EAR_CONTROLS = { 24, 25, 140, 141, 142, 143, 257, 263, 264 }

local ours = false        -- the phone in the hand came out for the call (not opened by the player)
local taking = false      -- it is coming out now
local seenFocus = false   -- while out, the focus was on at some point (a take-out has not had its focus yet)
local tried = false       -- taken to the ear once for this stretch of the call (a failed take-out is not retried)

local function hands(on)
    if on then
        Whip.core:BlockControls('whip_phone:ear', { controls = EAR_CONTROLS })
        Whip.core:BlockHands('whip_phone:ear', { only = 'weapons', label = 'Phone' })
    else
        Whip.core:UnblockControls('whip_phone:ear')
        Whip.core:UnblockHands('whip_phone:ear')
    end
end

--- Out of the pocket to the ear (in a thread: the hands are freed and the phone comes out first).
local function toEar()
    taking, tried = true, true
    CreateThread(function()
        Whip.core:FreeHands()   -- a drawn gun is put away first
        local still = Pocket.callLive() and not PhoneClient.isOpen() and not Prop.isHeld() and Whip.core:IsPlayerDead() ~= true
        if still and PropAnim.load() and Prop.take('phone') then
            ours = true
            hands(true)
            PropAnim.ear(true)
        end
        taking = false
    end)
end

--- The call is over: back into the pocket.
local function fromEar()
    ours = false
    hands(false)
    PropAnim.ear(false)
    if not PhoneClient.isOpen() and Prop.isHeld() then Prop.away() end
end

local function look()
    if taking then return end
    local live, open = Pocket.callLive(), PhoneClient.isOpen()
    if open then
        if ours then ours = false; hands(false) end            -- the player took it out: client/prop_focus.lua's now
        tried = false
        if Focus.isOn() then seenFocus = true end
        if live and Prop.isHeld() and seenFocus then PropAnim.ear(not Focus.isOn())
        elseif PropAnim.isEar() then PropAnim.ear(false) end
        return
    end
    seenFocus = false
    if live then
        if not tried and not (ours and Prop.isHeld()) then toEar() end
    else
        tried = false
        if ours then fromEar() end
    end
end

CreateThread(function()
    while true do
        Wait(LOOK_MS)
        if PhoneScreen.mode() == 'prop' then look() end
    end
end)

--- Is the phone at the ear now?
function PropCall.atEar() return PropAnim.isEar() and Prop.isHeld() end

AddEventHandler('onResourceStop', function(res)
    if res == GetCurrentResourceName() and ours then hands(false) end
end)
