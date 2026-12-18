-- THE PIN LOCK (Dec 1): a number's owner sets a 4-digit PIN (Settings > Security). Anyone else holding a phone with
-- that SIM in it gets the lock screen's keypad, and every SIM-scoped request is refused until they type it
-- (Sim.resolve says 'pin', Sim.numberOf refuses: server/sim.lua). The owner's own phone knows them (no PIN: "Face ID").
-- Five wrong tries lock the keypad for a minute. A Phone Unlocker (the item, a timed use) opens one for its user.
-- An unlock lasts while that player is on; the PIN itself is never sent to a page.
local LIGHT = { rateLimit = 250, burst = 8 }
local WRITE = { rateLimit = 800, burst = 3 }
local TRIES, COOLDOWN = 5, 60
local UNLOCKER = 'phone_unlocker'

PhoneTables.add('phone_pins', [[CREATE TABLE IF NOT EXISTS `phone_pins` (
    `number` VARCHAR(16) NOT NULL,
    `pin` VARCHAR(32) NOT NULL,
    `setAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local function db(...) return PhoneDB.call(...) end
local NET_DOWN = 'The phone network is not answering, try again'

PhonePin = {}
local pins = {}          -- [number] = stored value | false (read: none)
local unlocked = {}      -- [source] = { [number] = true }
local tries = {}         -- [source] = { n, untilT }

--- a PIN as stored: not the digits themselves (the database is read by admins too)
local function seal(number, pin) return tostring(GetHashKey(('whip_phone:%s:%s'):format(number, pin))) end

local function pinOf(number)
    if pins[number] ~= nil then return pins[number] end
    if PhoneTables.ok['phone_pins'] == false then return false end
    local ok, v = db('scalar', 'SELECT pin FROM phone_pins WHERE number = ?', { number })
    if not ok then return false end
    pins[number] = v or false
    return pins[number]
end

--- is this number's SIM locked for this player now? (Sim.resolve: the owner never is)
function PhonePin.locks(src, charId, number, owner)
    if not number or not pinOf(number) then return false end
    if charId and owner and charId == owner then return false end
    return not (unlocked[src] and unlocked[src][number])
end

local function unlock(src, number)
    unlocked[src] = unlocked[src] or {}
    unlocked[src][number] = true
    tries[src] = nil
    TriggerClientEvent('whip_phone:client:refresh', src)
end

AddEventHandler('playerDropped', function() unlocked[source] = nil; tries[source] = nil end)

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
        if PhoneTables.ok['phone_pins'] == false then return false, 'PINs are not available on this server' end
        if not player or not player.charId then return false, 'No character' end
        return fn(source, player, type(args) == 'table' and args or {})
    end)
end

local function digits(v) v = tostring(v or ''); return #v == 4 and v:match('^%d%d%d%d$') and v or nil end

Whip.register(function()
    -- Settings > Security: { owner = true, set = bool } for the number's owner; { owner = false } for anyone else
    cb('whip_phone:settings:pin:state', LIGHT, function(source, player)
        local s = Sim.resolve(source, player)
        if not s or s.state ~= 'ok' or s.owner ~= player.charId then return { owner = false } end
        return { owner = true, set = pinOf(s.number) and true or false }
    end)

    -- args = { pin, old? }: the owner sets (or changes: old) the PIN
    cb('whip_phone:settings:pin:set', WRITE, function(source, player, args)
        local s = Sim.resolve(source, player)
        if not s or s.state ~= 'ok' then return false, 'No SIM in service' end
        if s.owner ~= player.charId then return false, 'Only the number\'s owner sets its PIN' end
        local pin = digits(args.pin)
        if not pin then return false, 'A PIN is 4 digits' end
        local had = pinOf(s.number)
        if had and seal(s.number, digits(args.old) or '') ~= had then return false, 'The old PIN is wrong' end
        local value = seal(s.number, pin)
        if not db('update', 'INSERT INTO phone_pins (number, pin) VALUES (?, ?) ON DUPLICATE KEY UPDATE pin = VALUES(pin), setAt = CURRENT_TIMESTAMP', { s.number, value }) then return false, NET_DOWN end
        pins[s.number] = value
        return true
    end)

    -- args = { old }: the owner takes the PIN off
    cb('whip_phone:settings:pin:clear', WRITE, function(source, player, args)
        local s = Sim.resolve(source, player)
        if not s or s.state ~= 'ok' or s.owner ~= player.charId then return false, 'Only the number\'s owner can' end
        local had = pinOf(s.number)
        if not had then return true end
        if seal(s.number, digits(args.old) or '') ~= had then return false, 'The PIN is wrong' end
        if not db('update', 'DELETE FROM phone_pins WHERE number = ?', { s.number }) then return false, NET_DOWN end
        pins[s.number] = false
        return true
    end)

    -- args = { pin }: the lock screen's keypad
    cb('whip_phone:pin:unlock', WRITE, function(source, player, args)
        local s = Sim.resolve(source, player)
        if not s or s.state ~= 'pin' then return true end
        local t = tries[source]
        if t and t.untilT and os.time() < t.untilT then return false, ('Too many tries: wait %d seconds'):format(t.untilT - os.time()) end
        if seal(s.number, digits(args.pin) or '') == pinOf(s.number) then unlock(source, s.number) return true end
        t = t or { n = 0 }
        t.n = t.n + 1
        if t.n >= TRIES then t.n = 0; t.untilT = os.time() + COOLDOWN end
        tries[source] = t
        return false, t.untilT and os.time() < t.untilT and ('Wrong PIN. Locked for %d seconds'):format(COOLDOWN) or ('Wrong PIN (%d left)'):format(TRIES - t.n)
    end)

    -- the Phone Unlocker: used while holding a locked phone, it opens it (a timed use; used up)
    local ok, why = exports.whip_core:RegisterItem(UNLOCKER, {
        name = 'Phone Unlocker', desc = 'A cable and a laptop script. Opens a phone that is not yours.', weight = 0.4,
        type = 'electronics', stack = true, usable = true, image = 'html/img/items/ug_usb.webp',
    })
    if not ok then print('[whip_phone] no Phone Unlocker item: ' .. tostring(why)) end
    exports.whip_core:RegisterUseHandler(UNLOCKER, {
        duration = 15000, label = 'Cracking the phone...', icon = 'phone', reason = 'cracked a phone',
        canUse = function(source, player)
            local s = Sim.resolve(source, player)
            if not s or not s.phone then return false, 'Hold the phone you want to open' end
            if s.state ~= 'pin' then return false, 'That phone is not locked' end
            return true
        end,
        onComplete = function(source, player)
            local s = Sim.resolve(source, player)
            if not s or s.state ~= 'pin' then return false, 'The phone is gone' end
            unlock(source, s.number)
            exports.whip_core:LogActivity(source, 'phone_cracked', { detail = 'number ' .. tostring(s.number) })
            exports.whip_core:NotifyPlayer(source, 'Phone unlocked', 'success')
            return true
        end,
    })
end)
