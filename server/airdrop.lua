-- AIRDROP (Dec 1): send a photo (Gallery) or a contact (Phone) to someone standing next to you. They get a capsule
-- with Decline / Accept (the hidden 'airdrop' module answers its buttons); accepted, the photo goes into their SIM's
-- gallery, the contact into their SIM's contacts, and the sender is told. Offers last OFFER_S, one at a time each way.
-- Who counts as near, and whose name shows, is server/people.lua's rule (People.nearby / People.picked).
local LIGHT = { rateLimit = 300, burst = 6 }
local SEND = { rateLimit = 1500, burst = 2 }
local OFFER_S = 60
local ICON_NO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
local ICON_YES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>'
local LIMIT = (Config.Photos or {}).limit or 60

local function db(...) return PhoneDB.call(...) end
local NET_DOWN = 'The phone network is not answering, try again'

local offers = {}       -- [id] = { id, from, to, kind, payload, at }
local nextId = 0

local function nameFor(viewer, who)
    if exports.whip_core:CanSeePlayerName(viewer, who) then return exports.whip_core:GetPlayerFullName(who) or 'Someone nearby' end
    return 'Someone nearby'
end
local function tell(src, title, text, kind)
    if src and Sim.phoneOf(src) then TriggerClientEvent('whip_phone:client:notify', src, { app = 'airdrop', title = title, text = text, kind = kind or 'chat' }) end
end

AddEventHandler('playerDropped', function()
    local src = source
    for id, o in pairs(offers) do if o.from == src or o.to == src then offers[id] = nil end end
end)

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
        if not player or not player.charId then return false, 'No character' end
        return fn(source, player, type(args) == 'table' and args or {})
    end)
end

--- who is near, with a phone on them -> { { src, name, dist } }
local function nearby(source)
    local out = {}
    for _, p in ipairs(People.nearby(source)) do
        if Sim.phoneOf(p.src) then out[#out + 1] = p end
    end
    return out
end

--- args = { src (a nearby player), kind = 'photo' | 'contact', id (photo), name + number (contact) }
local function send(source, player, args)
    local me, why = Sim.numberOf(source, player)
    if not me then return false, why end
    local who, charIdOrWhy = People.picked({ src = args.src }, source)
    if not who then return false, charIdOrWhy end
    local to = math.tointeger(tonumber(args.src))
    if not to or not Sim.phoneOf(to) then return false, 'They have no phone on them' end
    for _, o in pairs(offers) do
        if o.from == source and o.to == to and os.time() - o.at < OFFER_S then return false, 'Wait for them to answer the last one' end
    end
    local payload, what
    if args.kind == 'photo' then
        local id = math.tointeger(tonumber(args.id))
        local ok, row = db('single', 'SELECT thumb, image FROM phone_photos WHERE photoId = ? AND phoneNumber = ?', { id or -1, me })
        if not ok then return false, NET_DOWN end
        if not row then return false, 'That photo is gone' end
        payload, what = { thumb = row.thumb, image = row.image }, 'a photo'
    elseif args.kind == 'contact' then
        local name = tostring(args.name or ''):gsub('^%s+', ''):gsub('%s+$', '')
        local number = Numbers.clean(args.number)
        if name == '' or #name > 50 or not number then return false, 'That contact has no name or number' end
        payload, what = { name = name, number = number }, ('a contact (%s)'):format(name)
    else
        return false, 'Nothing to send'
    end
    nextId = nextId + 1
    local o = { id = nextId, from = source, to = to, kind = args.kind, payload = payload, at = os.time() }
    offers[o.id] = o
    TriggerClientEvent('whip_phone:client:notify', to, {
        app = 'airdrop', key = 'offer' .. o.id, kind = 'command', persist = true, title = 'AirDrop',
        text = ('%s wants to share %s'):format(nameFor(to, source), what), data = { offer = o.id },
        actions = { { act = 'decline', label = 'Decline', tone = 'reject', icon = ICON_NO }, { act = 'accept', label = 'Accept', tone = 'accept', icon = ICON_YES } },
    })
    SetTimeout(OFFER_S * 1000, function()
        if offers[o.id] then
            offers[o.id] = nil
            TriggerClientEvent('whip_phone:client:dismiss', to, 'airdrop', 'offer' .. o.id)
        end
    end)
    return { sent = true }
end

Whip.register(function()
    -- the two apps that send: their own request names (a module asks under its own id)
    for _, app in ipairs({ 'gallery', 'phone' }) do
        cb(('whip_phone:%s:airdropNearby'):format(app), LIGHT, function(source) return { people = nearby(source) } end)
        cb(('whip_phone:%s:airdrop'):format(app), SEND, send)
    end

    -- args = { offer }: the receiver takes it
    cb('whip_phone:airdrop:accept', LIGHT, function(source, player, args)
        local o = offers[math.tointeger(tonumber(args.offer)) or -1]
        if not o or o.to ~= source then return false, 'That AirDrop is gone' end
        local me, why = Sim.numberOf(source, player)
        if not me then return false, why end
        offers[o.id] = nil
        if o.kind == 'photo' then
            local ok, n = db('scalar', 'SELECT COUNT(*) FROM phone_photos WHERE phoneNumber = ?', { me })
            if not ok then return false, NET_DOWN end
            if (tonumber(n) or 0) >= LIMIT then return false, ('Your gallery is full (%d photos)'):format(LIMIT) end
            if not db('insert', 'INSERT INTO phone_photos (phoneNumber, thumb, image) VALUES (?, ?, ?)', { me, o.payload.thumb, o.payload.image }) then return false, NET_DOWN end
            TriggerClientEvent('whip_phone:client:push', source, 'gallery', 'refresh', {})
        else
            if not db('insert', 'INSERT INTO phone_contacts (phoneNumber, contactName, contactNumber) VALUES (?, ?, ?)', { me, o.payload.name, o.payload.number }) then return false, NET_DOWN end
            TriggerClientEvent('whip_phone:client:push', source, 'contacts', 'changed', {})
        end
        tell(o.from, 'AirDrop', ('%s took it'):format(nameFor(o.from, source)), 'success')
        return { kind = o.kind }
    end)

    -- args = { offer }: the receiver turns it down
    cb('whip_phone:airdrop:decline', LIGHT, function(source, _, args)
        local o = offers[math.tointeger(tonumber(args.offer)) or -1]
        if not o or o.to ~= source then return true end
        offers[o.id] = nil
        tell(o.from, 'AirDrop', ('%s declined'):format(nameFor(o.from, source)), 'error')
        return true
    end)
end)
