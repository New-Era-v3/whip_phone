-- whip_phone client: THE POCKETED PHONE (Config.PhoneMode 'prop', plan 015 phase 4, Q7). The phone's page (a DUI,
-- html/core/screen_pocket.js) keeps running the OS while the phone is in the pocket; this is the Lua between it and
-- the NUI page (html/core/catcher.js + toast.js), which draws on the game's screen:
--
--   'pocket' { list }   the notification stack while pocketed -> the toasts at the top-right edge, with the player's keys
--   'sound' {...}       every sound of the phone -> played by the NUI page (a DUI's audio is not relied on)
--   'accent' { a }      the open app's colour -> the glow other players see (client/others.lua)
--   'call' { live }     a call is live -> the phone to the ear (client/prop_call.lua)
--
-- NO PHONE, NO TOASTS (Q8): the server sends calls and texts only to a player with a phone and a SIM, and a page woken
-- in the pocket gets a session only when the server gives one (the phone item with a SIM, server/sim.lua). On top of
-- that no toast and no sound is shown here while the player carries no `phone` item.
--
-- THE OPEN KEY ON A TOAST: taking the phone out (F3, the wheel, Use) while a toast is up opens what a tap on it would:
-- its message thread, or the call screen (openFromToast). Kept for the toast's life plus the take-out's time.
-- Nothing here runs in nui mode: there the overlay shows its own banners and plays its own sounds.

Pocket = {}

local TOAST_GRACE_MS = 4000   -- a toast that just went still opens with the key this long after (the take-out takes time)
local HINT_EVERY_MS = 10000   -- the keys' labels re-read this often at most (a player may rebind them)

local newest = nil            -- { id, til }: the toast the open key opens
local accent = nil            -- the open app's colour ('#rrggbb') or nil
local callLive = false
local hints, hintsAt = nil, -HINT_EVERY_MS

local function propMode() return PhoneScreen.mode() == 'prop' end

local function hasPhone()
    local ok, n = pcall(function() return Whip.core:GetItemCount('phone') end)
    return not ok or n == nil or (tonumber(n) or 0) > 0   -- (whip_core not answering: the server's own check stands)
end

--- A key mapping's label as the player bound it ('Y', 'F3', ...).
local function keyLabel(command, fallback)
    local s = GetControlInstructionalButton(0, joaat(command) | 0x80000000, true)
    if type(s) == 'string' and s:sub(1, 2) == 't_' then return s:sub(3) end
    return fallback
end

local function keys()
    local now = GetGameTimer()
    if not hints or now - hintsAt >= HINT_EVERY_MS then
        hintsAt = now
        hints = {
            answer = keyLabel('whip_phone_answer', Config.AnswerKey or 'Y'),
            decline = keyLabel('whip_phone_decline', Config.DeclineKey or 'U'),
            open = keyLabel('+whip_phone', Config.OpenKey or 'F3'),
        }
    end
    return hints
end

local function show(list)
    if PhoneClient.isOpen() or not hasPhone() then list = {} end
    SendNUIMessage({ type = 'pocketToasts', list = list, keys = keys() })
end

--- The toast the open key would open now (its banner id), or nil.
function Pocket.openable()
    if newest and GetGameTimer() <= newest.til then return newest.id end
    return nil
end

--- The open app's colour while the phone is out (nil: none, or pocketed).
function Pocket.accent() return accent end

--- Is a call live on the phone (dialing, ringing at the other end, connecting, on)?
function Pocket.callLive() return callLive end

-- ---------------------------------------------------------------- the phone's page -> here
RegisterNUICallback('pocket', function(data, cb)
    cb({ ok = true })
    if not propMode() then return end
    local list = {}
    for _, t in ipairs(type(data) == 'table' and type(data.list) == 'table' and data.list or {}) do
        if type(t) == 'table' and t.id ~= nil and #list < 3 then
            list[#list + 1] = {
                id = t.id, app = tostring(t.app or ''), title = tostring(t.title or ''):sub(1, 80),
                text = tostring(t.text or ''):sub(1, 160), kind = tostring(t.kind or ''), persist = t.persist == true,
                icon = type(t.icon) == 'string' and #t.icon <= 8000 and t.icon or '',
                call = (t.call == 'incoming' or t.call == 'live') and t.call or nil,
            }
        end
    end
    -- the newest one the open key opens: kept a little past its life (its banner stays in the lock screen's list)
    local last = list[#list]
    if last then newest = { id = last.id, til = GetGameTimer() + (last.persist and 600000 or TOAST_GRACE_MS) }
    elseif newest and newest.til > GetGameTimer() + TOAST_GRACE_MS then newest.til = GetGameTimer() + TOAST_GRACE_MS end
    show(list)
end)

RegisterNUICallback('sound', function(data, cb)
    cb({ ok = true })
    if not propMode() or type(data) ~= 'table' then return end
    local op = tostring(data.op or '')
    -- no phone carried: nothing rings or chimes (stopping is always let through)
    if (op == 'ring' and data.kind ~= nil or op == 'alert') and not hasPhone() then return end
    SendNUIMessage({
        type = 'phoneSound', op = op, kind = data.kind, id = data.id,
        prefs = type(data.prefs) == 'table' and data.prefs or nil,
    })
end)

RegisterNUICallback('accent', function(data, cb)
    cb({ ok = true })
    local a = type(data) == 'table' and data.a or nil
    accent = type(a) == 'string' and a:match('^#%x%x%x%x%x%x$') and a:lower() or nil
end)

RegisterNUICallback('call', function(data, cb)
    cb({ ok = true })
    callLive = propMode() and type(data) == 'table' and data.live == true
end)

-- ---------------------------------------------------------------- here -> the phone's page
-- A page made again in the pocket (woken by a call or a text: client/screen.lua) gets the SIM's session, as the
-- phone coming out would: the sender's name in the toast, the SIM's sounds and settings. A refused session (no phone
-- or no SIM any more) shows nothing.
PhoneScreen.onReady(function()
    if not propMode() or PhoneClient.isOpen() then return end
    CreateThread(function()
        local session = Whip.core:Callback('whip_phone:session', { first = false })
        if session and not PhoneClient.isOpen() then PhoneScreen.send({ type = 'session', session = session }) end
    end)
end)

-- Taken out (by any way) while a toast was up: straight to what it shows. The page gets this before 'open'.
AddEventHandler('whip_phone:client:opened', function(on)
    if not propMode() or not on then return end   -- (put away: the page sends its stack again itself)
    show({})
    local id = Pocket.openable()
    newest = nil
    -- (held to an app, RunApp: that app is what shows)
    if id ~= nil and PhoneClient.heldApp() == nil then PhoneScreen.send({ type = 'openFromToast', id = id }) end
end)

AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    SendNUIMessage({ type = 'pocketToasts', list = {} })
    SendNUIMessage({ type = 'phoneSound', op = 'stop' })
end)
