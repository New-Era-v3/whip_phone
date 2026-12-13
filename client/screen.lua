-- whip_phone client: THE ONE WAY TO THE PHONE'S PAGE (plan 015). Every Lua -> page message goes through
-- PhoneScreen.send, so the page can be the screen overlay (Config.PhoneMode 'nui': the NUI page, index.html) or the
-- browser drawn on the phone in the hand ('prop': a DUI, html/screen.html, client/prop.lua) without each sender
-- knowing which. Loaded before client/main.lua.

PhoneScreen = {}

local QUEUE_MAX = 300  -- messages kept for a page that is not up (prop mode: the DUI is given back while pocketed)

local ready = false    -- the page said 'ready' (client/main.lua's NUI callback)
local queue = {}       -- messages sent before it did, in order
local override = nil   -- a developer's mode for this session (/phoneprop mode, client/prop_dev.lua)
local warned = false   -- 'prop' asked for without its pieces: said once
local waking = false   -- prop mode: the page is being made again for a call or a text (wakeFor)
local onReady = {}     -- functions told each time a page says ready (client/pocket.lua)

--- How the phone is shown: 'nui' (the screen overlay) or 'prop' (the Duo in the hand).
--- 'prop' needs whip_core's DUI helper (DuiPage, loaded from @whip_core in fxmanifest.lua); without it the overlay is
--- used, said once. The prop's model is checked when it comes out (client/prop.lua): the NUI page asks for the mode
--- as it loads, which can be before the game has the prop's archetypes.
---@return 'nui'|'prop'
function PhoneScreen.mode()
    if (override or Config.PhoneMode) ~= 'prop' then return 'nui' end
    if DuiPage == nil or Prop == nil then
        if not warned then
            warned = true
            print("^3[whip_phone] PhoneMode 'prop' needs @whip_core/client/dui_page.lua and client/prop.lua: using 'nui'^7")
        end
        return 'nui'
    end
    return 'prop'
end

--- A developer's mode for this session, nil for Config.PhoneMode's (client/prop_dev.lua). The caller puts the phone
--- away first and reloads the NUI page, which asks for the mode as it loads.
---@param m 'nui'|'prop'|nil
function PhoneScreen.setOverride(m)
    override = (m == 'nui' or m == 'prop') and m or nil
end

local function deliver(msg)
    if PhoneScreen.mode() == 'prop' then Prop.send(msg) else SendNUIMessage(msg) end
end

-- WOKEN BY A CALL OR A TEXT (plan 015 phase 4). In prop mode the page is given back a while after the phone is
-- pocketed; a notification, or a push an app acts on (a call ringing in, a text), makes it again, so the phone's own
-- apps handle it as they would in the hand (its capsule, its ringtone, the lock screen's list) and its stack shows as a
-- toast (client/pocket.lua). A list refreshed in the background ('changed', contacts) waits for the next take-out.
local function wakeFor(msg)
    if waking or PhoneScreen.mode() ~= 'prop' then return end
    local t = msg.type
    if t ~= 'notify' and not (t == 'push' and msg.module ~= 'contacts' and msg.event ~= 'changed') then return end
    waking = true
    CreateThread(function()
        Prop.warm()
        waking = false
    end)
end

--- Send one message to the page. Until the page is ready it waits in order, and goes when it is.
---@param msg table
function PhoneScreen.send(msg)
    if ready then return deliver(msg) end
    queue[#queue + 1] = msg
    if #queue > QUEUE_MAX then table.remove(queue, 1) end
    wakeFor(msg)
end

--- A message that only matters now (the cursor, a key): sent to a ready page, dropped otherwise.
---@param msg table
function PhoneScreen.sendNow(msg)
    if ready then deliver(msg) end
end

--- The page is ready (on) or gone (off). Ready sends `first` (the page's init) before what waited, as the page needs
--- its init before anything else.
---@param on boolean
---@param first table|nil
function PhoneScreen.ready(on, first)
    ready = on == true
    if not ready then return end
    if first then deliver(first) end
    local waiting = queue
    queue = {}
    for _, m in ipairs(waiting) do deliver(m) end
    for _, fn in ipairs(onReady) do fn() end
end

--- Call `fn` each time a page says ready (after its init and what waited were sent).
---@param fn fun()
function PhoneScreen.onReady(fn) onReady[#onReady + 1] = fn end

--- Has the page said it is ready?
---@return boolean
function PhoneScreen.isReady() return ready end

--- Prop mode: make the page if it is not (it is given back while the phone is pocketed). The overlay's page is always
--- there, so in nui mode this does nothing.
function PhoneScreen.wake()
    if PhoneScreen.mode() == 'prop' then Prop.warm() end
end

-- The NUI page asks how to boot (html/core/catcher.js askMode): the overlay, or only the input catcher of prop mode.
RegisterNUICallback('mode', function(_, cb)
    cb({ mode = PhoneScreen.mode() })
end)
