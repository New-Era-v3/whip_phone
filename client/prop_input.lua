-- whip_phone client: THE MOUSE AND THE KEYS ON THE PHONE IN THE HAND (Config.PhoneMode 'prop', plan 015 phase 2).
--
-- While the phone has focus the NUI page is only an input catcher (html/core/catcher.js): it posts where the mouse
-- points (0-1 of the screen), its buttons, its wheel and each key. Here a ray is cast from the camera through that
-- point onto the display in use (client/prop.lua Prop.hit), and the DUI gets the mouse at the page px it meets
-- (SendDuiMouseMove / Down / Up / Wheel). The screen draws its own cursor there (a DUI shows none). A DUI gets no
-- keyboard, so the keys are handed to the page as 'key' messages (html/core/screen_input.js types them).
--   Right-click, and Backspace outside a text field, drop the focus (Q5); the phone stays in the hand.
-- On a controller there is no cursor: the pad drives the phone as on the overlay (Whip.padScreen's 'cmd' messages).
--
-- Also here: the screen page's two bridge checks (html/core/screen_bridge.js), 'screenHello' and 'screenRoutes'.

PropInput = {}

local KEY_LEN = 24

local nx, ny = nil, nil    -- where the mouse points, 0-1 of the screen (nil: not moved since the focus came)
local hit = nil            -- { x, y }: page px where the ray meets the screen, or nil
local catcherHit = false   -- the NUI page was told the ray is on the screen (its cursor hides)
local cursorShown = false  -- the page was told to draw its cursor
local downSent = false     -- a left button went down on the screen and has not come up
local typing = false       -- a text field on the page has the keys (client/main.lua 'typing')
local seen = { pointer = 0, button = 0, key = 0 }   -- posts from the catcher (for /phoneprop state)

local function clamp01(v) v = tonumber(v) return v and math.max(0.0, math.min(1.0, v)) or nil end

local function setHit(h)
    hit = h
    if (h ~= nil) ~= catcherHit then
        catcherHit = h ~= nil
        SendNUIMessage({ type = 'propCursor', on = catcherHit })   -- the NUI page itself, not the phone's page
    end
    if h then
        cursorShown = true
        PhoneScreen.sendNow({ type = 'cursor', x = h.x, y = h.y, on = true })
    elseif cursorShown then
        cursorShown = false
        PhoneScreen.sendNow({ type = 'cursor', on = false })
    end
end

--- The world ray through a point of the screen (sx, sy: 0-1 from the top left), from the camera being drawn: the
--- focus camera, its ease in and out, or the gameplay camera (a passenger with no camera of ours).
local function ray(sx, sy)
    local pos = GetFinalRenderedCamCoord()
    local rot = GetFinalRenderedCamRot(2)
    local fov = GetFinalRenderedCamFov()
    local w, h = GetActiveScreenResolution()
    local rx, rz = math.rad(rot.x), math.rad(rot.z)
    local cp, sp, cy, sy2 = math.cos(rx), math.sin(rx), math.cos(rz), math.sin(rz)
    local fwd = vector3(-sy2 * cp, cy * cp, sp)
    local right = vector3(cy, sy2, 0.0)
    local up = vector3(right.y * fwd.z - right.z * fwd.y, right.z * fwd.x - right.x * fwd.z, right.x * fwd.y - right.y * fwd.x)
    -- GTA's field of view is vertical; the horizontal one follows the picture's shape
    local tv = math.tan(math.rad(fov) / 2.0)
    local th = tv * (w / math.max(1, h))
    return pos, fwd + right * ((sx * 2.0 - 1.0) * th) + up * ((1.0 - sy * 2.0) * tv)
end

--- Each frame the phone has focus (client/prop_focus.lua): the ray, and the DUI's mouse where it meets the screen.
---@param pad boolean  a controller drives the phone: no cursor
function PropInput.frame(pad)
    if pad or not nx then
        if hit or cursorShown or catcherHit then setHit(nil) end
        return
    end
    local dui = Prop.dui()
    local o, d = ray(nx, ny)
    local px, py = Prop.hit(o, d)
    if not px or not dui then
        if hit then setHit(nil) end
        return
    end
    px, py = math.floor(px + 0.5), math.floor(py + 0.5)
    if hit and hit.x == px and hit.y == py then return end
    SendDuiMouseMove(dui, px, py)
    setHit({ x = px, y = py })
end

--- The focus went: a button still down comes up, and no cursor is left on the screen.
function PropInput.reset()
    local dui = Prop.dui()
    if downSent and dui then SendDuiMouseUp(dui, 'left') end
    downSent = false
    nx, ny = nil, nil
    setHit(nil)
end

--- A text field on the page has the keys, or not (client/main.lua's 'typing' callback): Backspace is text then.
function PropInput.setTyping(on) typing = on == true end

-- ---------------------------------------------------------------- from the NUI page (html/core/catcher.js)
RegisterNUICallback('propPointer', function(data, cb)
    cb({})
    seen.pointer = seen.pointer + 1
    if type(data) ~= 'table' then return end
    local x, y = clamp01(data.x), clamp01(data.y)
    if x and y then nx, ny = x, y end
end)

RegisterNUICallback('propButton', function(data, cb)
    cb({})
    seen.button = seen.button + 1
    if type(data) ~= 'table' or not Focus.isOn() then return end
    local button, down = tonumber(data.button), data.down == true
    if button == 2 then
        if down then Focus.leave() end                       -- Q5: right-click drops the focus
        return
    end
    local dui = Prop.dui()
    if button ~= 0 or not dui then return end
    if down then
        if hit then
            SendDuiMouseDown(dui, 'left')
            downSent = true
        end
    elseif downSent then
        SendDuiMouseUp(dui, 'left')
        downSent = false
    end
end)

RegisterNUICallback('propWheel', function(data, cb)
    cb({})
    local dui = Prop.dui()
    if type(data) ~= 'table' or not Focus.isOn() or not hit or not dui then return end
    -- the page's wheel is down-positive; the browser's mouse wheel is up-positive
    SendDuiMouseWheel(dui, math.floor(-(tonumber(data.dy) or 0)), math.floor(-(tonumber(data.dx) or 0)))
end)

RegisterNUICallback('propKey', function(data, cb)
    cb({})
    seen.key = seen.key + 1
    if type(data) ~= 'table' or type(data.key) ~= 'string' or not Focus.isOn() then return end
    local down = data.down == true
    if data.key == 'Backspace' and not typing then
        if down then Focus.leave() end                       -- Q5: Backspace outside a text field drops the focus
        return
    end
    PhoneScreen.sendNow({
        type = 'key', key = data.key:sub(1, KEY_LEN), code = tostring(data.code or ''):sub(1, KEY_LEN), down = down,
        ['repeat'] = data['repeat'] == true, shift = data.shift == true, ctrl = data.ctrl == true, alt = data.alt == true,
    })
end)

--- One line for /phoneprop state: what reached Lua from the catcher, and where the ray last met the screen.
function PropInput.debug()
    return ('ptr=%d btn=%d key=%d at=%s hit=%s down=%s dui=%s'):format(seen.pointer, seen.button, seen.key,
        nx and ('%.2f,%.2f'):format(nx, ny) or '-', hit and ('%d,%d'):format(hit.x, hit.y) or '-',
        tostring(downSent), tostring(Prop.dui() ~= nil))
end

-- ---------------------------------------------------------------- the screen page's bridge (screen_bridge.js)
-- Its first post, sent both ways at once: whichever answers is the way it uses.
RegisterNUICallback('screenHello', function(_, cb) cb({ ok = true }) end)

-- Which ways answered (plan 015 phase 2's spike: can the DUI reach Lua?), said once per page.
RegisterNUICallback('screenRoutes', function(data, cb)
    cb({})
    if type(data) ~= 'table' then return end
    PropDebug('screen bridge: route A (the DUI fetches Lua) %s, route B (through the NUI page) %s; using %s',
        data.A == true and 'WORKS' or 'failed', data.B == true and 'WORKS' or 'failed', tostring(data.using))
end)

-- A script or load error on the screen page (html/screen.html's relay): a DUI has no console to read it in. The first
-- few per session only.
local pageErrors = 0
RegisterNUICallback('screenError', function(data, cb)
    cb({})
    pageErrors = pageErrors + 1
    if pageErrors > 20 or type(data) ~= 'table' then return end
    PropDebug('screen page error: %s', tostring(data.msg):sub(1, 300))
end)
