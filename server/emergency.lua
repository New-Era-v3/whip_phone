-- 911 (Dec 1): call the police, EMS or a mechanic from the phone. The call goes to everyone ON DUTY at that service's
-- job (Config.Emergency.services; the 'services' resource makes the jobs, /duty clocks on): a capsule with Respond,
-- and a flashing blip on the map for that job's on-duty people. Respond sets the responder's waypoint and tells the
-- caller a unit is on the way. The place is the server's own (where the caller's ped is), never the page's; the street
-- name the page sends is only words. A phone with no SIM still calls 911, as a real one does.
local LIGHT = { rateLimit = 300, burst = 6 }
local CALL = { rateLimit = 2000, burst = 2 }
local E = Config.Emergency or {}
local COOLDOWN, CALL_S, BLIP_S = E.cooldown or 45, (E.callMinutes or 10) * 60, (E.blipMinutes or 5) * 60
local ICON_GO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-8-8 18-2-8z"/></svg>'

local calls = {}        -- [id] = { id, service, job, label, from, number, text, place, coords, at, responders = {} }
local nextId, last = 0, {}

local function serviceOf(id)
    for _, s in ipairs(E.services or {}) do if s.id == id then return s end end
end
local function clean(v, max)
    local t = tostring(v or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    return #t > max and t:sub(1, max) or t
end
--- the service job this player is on duty at, or nil
local function dutyOf(src)
    for _, s in ipairs(E.services or {}) do
        if exports.whip_core:IsPlayerClockedOn(src, s.job) == true then return s end
    end
end
local function callOut(c, src)
    local n = 0
    for _ in pairs(c.responders) do n = n + 1 end
    return { id = c.id, service = c.service, label = c.label, text = c.text, place = c.place, number = c.number, time = c.at,
             responders = n, mine = c.responders[src] == true }
end
local function tellCaller(c, text, kind)
    if c.from and GetPlayerName(c.from) and Sim.phoneOf(c.from) then
        TriggerClientEvent('whip_phone:client:notify', c.from, { app = 'emergency', title = '911 · ' .. c.label, text = text, kind = kind or 'success' })
    end
end

-- PHONE TRACKING (Dec 1): an on-duty officer with the permission (Config.Emergency.track) asks for a number, and gets
-- where the phone with that SIM is now: a blip on their own map for a while. A phone nobody carries, or a number in no
-- phone, has no signal. Every trace is logged.
local T = E.track or {}
local lastTrack = {}
local function canTrack(src)
    if not T.job then return false end
    return exports.whip_core:HasJobPermission(src, T.job, T.permission or 'phone_track', { onDuty = true }) == true
end

--- A call goes out to the service's on-duty units: capsule with Respond, their Dispatch tab, and (unless blip = false)
--- a flashing blip. o = { from? (the caller's source, nil for an automated one), number?, text, place?, coords, blip? }
--- -> the call, how many units were told
local function Dispatch(s, o)
    nextId = nextId + 1
    local c = { id = nextId, service = s.id, job = s.job, label = s.label, from = o.from, number = o.number, text = o.text,
                place = o.place or '', coords = o.coords, at = os.time(), responders = {} }
    calls[c.id] = c
    -- LOCAL MOD (police MDT, 2026-12-11): the police resource puts the call on its dispatch board
    TriggerEvent('whip_phone:dispatched', { id = c.id, service = c.service, job = c.job, from = c.from, number = c.number,
        text = c.text, place = c.place, coords = c.coords })
    local sent = 0
    for _, u in ipairs(exports.whip_core:GetClockedOnEmployees(s.job) or {}) do
        if u.source and u.source ~= o.from and Sim.phoneOf(u.source) then
            sent = sent + 1
            TriggerClientEvent('whip_phone:client:notify', u.source, {
                app = 'emergency', key = 'call' .. c.id, kind = 'warning', persist = true,
                title = ('911 · %s%s'):format(s.label, c.place ~= '' and (' · ' .. c.place) or ''), text = c.text, data = { id = c.id },
                actions = { { act = 'respond', label = 'Respond', tone = 'accept', icon = ICON_GO } },
            })
            TriggerClientEvent('whip_phone:client:push', u.source, 'emergency', 'calls', {})
        end
    end
    if o.blip ~= false then
        exports.whip_core:ShowBlip({ job = s.job, onDuty = true }, 'call' .. c.id, { coords = c.coords, label = '911: ' .. s.label, sprite = 280, color = 1, flash = true, scale = 1.1 })
    end
    return c, sent
end

-- AN AUTOMATED CALL from another resource (an alarm, a car tracker): it lands in the service's Dispatch tab like a
-- caller's, with no caller to tell. def = { service ('police' | 'ems' | 'mechanic': Config.Emergency.services ids),
-- text, place? (words), coords (vector3 | {x,y,z}), blip? (false: your resource shows its own) } -> callId, units | false, why
exports('EmergencyDispatch', function(def)
    if type(def) ~= 'table' then return false, 'EmergencyDispatch takes { service, text, coords }' end
    local s = serviceOf(def.service)
    if not s then return false, ('no service called "%s"'):format(tostring(def.service)) end
    local text = clean(def.text, 200)
    if text == '' then return false, 'a call needs text' end
    local co = def.coords
    if type(co) == 'table' or type(co) == 'vector3' then co = vector3(tonumber(co.x) or 0.0, tonumber(co.y) or 0.0, tonumber(co.z) or 0.0) else co = nil end
    if not co then return false, 'a call needs coords' end
    local c, sent = Dispatch(s, { text = text, place = clean(def.place, 80), coords = co, blip = def.blip, number = 'Automated' })
    return c.id, sent
end)

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback('whip_phone:emergency:' .. name, PhoneSchema(schema), function(source, player, args)
        if not player or not player.charId then return false, 'No character' end
        return fn(source, player, type(args) == 'table' and args or {})
    end)
end

-- calls run out
CreateThread(function()
    while true do
        Wait(30000)
        local now = os.time()
        for id, c in pairs(calls) do
            if now - c.at >= CALL_S then calls[id] = nil end
            if now - c.at >= BLIP_S and not c.blipGone then c.blipGone = true; exports.whip_core:HideBlip('call' .. id) end
        end
    end
end)

-- LOCAL MOD (police 2.3.0): one way to take a call, for the phone and for the EMS tablet, which hears who took it
local function Respond(source, c)
    if exports.whip_core:IsPlayerClockedOn(source, c.job) ~= true then return false, ('You are not on duty at %s'):format(c.label) end
    local first = next(c.responders) == nil
    c.responders[source] = true
    exports.whip_core:SetPlayerWaypoint(source, c.coords)
    if first then tellCaller(c, 'A unit is on the way') end
    TriggerEvent('whip_phone:responded', c.id, source)
    return { ok = true }
end
exports('EmergencyRespond', function(source, id) local c = calls[id]; if not c then return false, 'That call is closed' end return Respond(source, c) end)

Whip.register(function()
    -- -> { services = { { id, label, text } }, duty = { id, label } | nil }
    cb('me', LIGHT, function(source)
        local out = {}
        for _, s in ipairs(E.services or {}) do out[#out + 1] = { id = s.id, label = s.label, text = s.text } end
        local d = dutyOf(source)
        return { services = out, duty = d and { id = d.id, label = d.label } or nil, track = canTrack(source) }
    end)

    -- args = { service, text, place } -> { id, units }: the call goes out
    cb('call', CALL, function(source, player, args)
        local s = serviceOf(args.service)
        if not s then return false, 'Pick who you need' end
        if last[source] and os.time() - last[source] < COOLDOWN then return false, ('Dispatch has your last call: wait %d seconds'):format(COOLDOWN - (os.time() - last[source])) end
        local ped = GetPlayerPed(source)
        if not ped or ped == 0 then return false, 'No signal' end
        local text = clean(args.text, 200)
        if text == '' then return false, 'Say what is happening' end
        last[source] = os.time()
        local at = GetEntityCoords(ped)
        local number = Sim.numberOf(source, player)
        local c, sent = Dispatch(s, { from = source, number = number, text = text, place = clean(args.place, 80), coords = at })
        exports.whip_core:LogActivity(source, 'phone_911', { detail = ('%s: %s'):format(s.label, text) })
        return { id = c.id, units = sent }
    end)

    -- -> { calls = { ... } }: the open calls for the service this player is on duty at
    cb('calls', LIGHT, function(source)
        local d = dutyOf(source)
        if not d then return { calls = {} } end
        local out = {}
        for _, c in pairs(calls) do if c.service == d.id then out[#out + 1] = callOut(c, source) end end
        table.sort(out, function(a, b) return a.id > b.id end)
        return { calls = out }
    end)

    -- args = { id }: an on-duty unit takes the call: their waypoint, and the caller is told
    cb('respond', LIGHT, function(source, _, args)
        local c = calls[math.tointeger(tonumber(args.id)) or -1]
        if not c then return false, 'That call is closed' end
        return Respond(source, c)
    end)
end)

AddEventHandler('playerDropped', function() last[source] = nil; lastTrack[source] = nil end)

Whip.register(function()
    -- args = { number } -> { found, place? }
    cb('track', CALL, function(source, _, args)
        if not canTrack(source) then return false, 'Tracking needs an on-duty officer with a warrant' end
        local wait = (T.cooldown or 30) - (os.time() - (lastTrack[source] or 0))
        if wait > 0 then return false, ('The trace is busy: %d seconds'):format(wait) end
        local number = Numbers.clean(args.number)
        if not number then return false, 'A phone number is 10 digits' end
        if GetResourceState('police') == 'started' then   -- local mod (police 2.2.0): a trace needs a judge's phone warrant
            local may, why = exports.police:MayTrack(number)
            if not may then return false, why end
        end
        lastTrack[source] = os.time()
        exports.whip_core:LogActivity(source, 'phone_track', { detail = 'number ' .. number })
        local holder = Sim.holderOf(number, true)
        local ped = holder and GetPlayerPed(holder)
        if not ped or ped == 0 then return { found = false } end
        local at = GetEntityCoords(ped)
        exports.whip_core:ShowBlip({ people = { source } }, 'track' .. number, { coords = at, label = 'Phone ' .. number, sprite = 459, color = 5, flash = true, scale = 1.0 })
        SetTimeout((T.blipSeconds or 120) * 1000, function() exports.whip_core:HideBlip('track' .. number) end)
        return { found = true, x = at.x, y = at.y }
    end)
end)
