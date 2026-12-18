-- UNDERGROUND (Nov 30): the hidden criminal hub on the phone. Not on the home screen until the CHARACTER has access
-- (the unlock item, an Encrypted USB stick, or another resource's UndergroundUnlock). Everyone inside is an alias, never
-- a name or a number: chat rooms and alias-to-alias messages, a black market whose goods wait at a dead drop only the
-- buyer sees, anonymous player listings (answered by message), and a board of contracts and sections that OTHER
-- RESOURCES fill (racing, boosting, chopping... their own scripts, later): see the exports at the end.
--
-- Every request checks the access on the server: the app being hidden is not the lock.
local LIGHT = { rateLimit = 250, burst = 8 }
local WRITE = { rateLimit = 600, burst = 4 }
local BUY = { rateLimit = 2000, burst = 2 }

local U = Config.Underground or {}
local PAGE, MAX_LISTINGS, LISTING_DAYS = U.page or 50, U.maxListings or 5, U.listingDays or 7
local NET_DOWN = 'The network is not answering, try again'
local DRIVE = U.unlockItem or 'phone_ug_usb'

PhoneTables.add('phone_ug_access', [[CREATE TABLE IF NOT EXISTS `phone_ug_access` (
    `charId` INT UNSIGNED NOT NULL,
    `alias` VARCHAR(24) NOT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`charId`),
    UNIQUE KEY `idx_alias` (`alias`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

-- PANIC WIPE (Dec 1): a character who wiped their phone. They keep their alias, but the app is hidden and every
-- request refused until they plug in another Encrypted USB.
PhoneTables.add('phone_ug_wiped', [[CREATE TABLE IF NOT EXISTS `phone_ug_wiped` (
    `charId` INT UNSIGNED NOT NULL,
    `wipedAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`charId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

-- a room's messages (channel 'room:<id>') and two aliases' messages (channel 'dm:<lower charId>:<higher charId>')
PhoneTables.add('phone_ug_messages', [[CREATE TABLE IF NOT EXISTS `phone_ug_messages` (
    `messageId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `channel` VARCHAR(48) NOT NULL,
    `charId` INT UNSIGNED NOT NULL,
    `text` VARCHAR(400) NOT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`messageId`),
    KEY `idx_channel` (`channel`, `messageId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_ug_listings', [[CREATE TABLE IF NOT EXISTS `phone_ug_listings` (
    `listingId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `charId` INT UNSIGNED NOT NULL,
    `title` VARCHAR(60) NOT NULL,
    `price` INT UNSIGNED NOT NULL DEFAULT 0,
    `description` VARCHAR(400) NOT NULL DEFAULT '',
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`listingId`),
    KEY `idx_seller` (`charId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

-- a black-market order: paid, its goods waiting at a drop until the buyer picks them up
PhoneTables.add('phone_ug_orders', [[CREATE TABLE IF NOT EXISTS `phone_ug_orders` (
    `orderId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `charId` INT UNSIGNED NOT NULL,
    `marketId` VARCHAR(32) NOT NULL,
    `item` VARCHAR(64) NOT NULL,
    `amount` INT UNSIGNED NOT NULL DEFAULT 1,
    `label` VARCHAR(60) NOT NULL,
    `price` INT UNSIGNED NOT NULL,
    `drop` TINYINT UNSIGNED NOT NULL,
    `collected` TINYINT(1) NOT NULL DEFAULT 0,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`orderId`),
    KEY `idx_buyer` (`charId`, `collected`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local TABLES = { 'phone_ug_access', 'phone_ug_messages', 'phone_ug_listings', 'phone_ug_orders', 'phone_ug_wiped' }
local function tablesOk()
    for _, t in ipairs(TABLES) do if PhoneTables.ok[t] == false then return false end end
    return true
end
local function db(...) return PhoneDB.call(...) end

local function cleanLine(v, max)
    local t = tostring(v or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #t > max then return nil end
    return t
end

-- ---------------------------------------------------------------- access and aliases
local aliasCache = {}      -- [charId] = alias | false (read, none)
local present = {}         -- [source] = charId: players with access who are on (live pushes go to them)

local function aliasOf(charId)
    charId = tonumber(charId)
    if not charId then return false end
    if aliasCache[charId] ~= nil then return aliasCache[charId] end
    local ok, a = db('scalar', 'SELECT alias FROM phone_ug_access WHERE charId = ?', { charId })
    if not ok then return false, NET_DOWN end
    aliasCache[charId] = a or false
    return a or false
end

local wipedCache = {}      -- [charId] = true | false
local function wipedOf(charId)
    charId = tonumber(charId)
    if not charId then return false end
    if wipedCache[charId] ~= nil then return wipedCache[charId] end
    local ok, w = db('scalar', 'SELECT charId FROM phone_ug_wiped WHERE charId = ?', { charId })
    if not ok then return false end
    wipedCache[charId] = w ~= nil
    return wipedCache[charId]
end
--- their alias while they may use the Underground (have access, and have not wiped their phone), else false
local function accessOf(charId)
    local a, why = aliasOf(charId)
    if not a then return false, why end
    if wipedOf(charId) then return false, 'No signal' end
    return a
end
local function setWiped(charId, on)
    charId = math.tointeger(tonumber(charId))
    if not charId then return false end
    local ok
    if on then ok = db('update', 'INSERT IGNORE INTO phone_ug_wiped (charId) VALUES (?)', { charId })
    else ok = db('update', 'DELETE FROM phone_ug_wiped WHERE charId = ?', { charId }) end
    if ok then wipedCache[charId] = on and true or false end
    return ok
end

local ADJ = { 'ghost', 'static', 'cold', 'silent', 'black', 'night', 'grey', 'quiet', 'lone', 'dead', 'zero', 'low' }
local NOUN = { 'viper', 'raven', 'nomad', 'cipher', 'wraith', 'echo', 'drift', 'onyx', 'fox', 'shade', 'rook', 'wolf' }
local function newAlias()
    for _ = 1, 20 do
        local a = ('%s_%s%d'):format(ADJ[math.random(#ADJ)], NOUN[math.random(#NOUN)], math.random(10, 999))
        local ok, taken = db('scalar', 'SELECT charId FROM phone_ug_access WHERE alias = ?', { a })
        if ok and not taken then return a end
    end
end

--- a source or { charId } -> charId, source|nil
local function who(target)
    if type(target) == 'table' and tonumber(target.charId) then
        local c = math.tointeger(tonumber(target.charId))
        return c, People.sourceOf(c)
    end
    local src = tonumber(target)
    if not src then return nil end
    local p = exports.whip_core:GetPlayer(src)
    return p and p.charId, src
end

local function tellAccess(src, on)
    if src then TriggerClientEvent('whip_phone:client:underground', src, on == true) end
end

--- A NEW IDENTITY (Dec 3, a tester: "when you wipe the phone and buy a new one you keep the old username"): coming
--- back in after a panic wipe, the character gets a fresh alias, and what the old one left behind goes (its room
--- messages, its direct messages both ways, its listings), so nothing ties the two together. Paid orders waiting at a
--- dead drop stay theirs. -> the new alias, or nil + why
local function freshIdentity(charId)
    local alias = newAlias()
    if not alias then return nil, NET_DOWN end
    if not db('update', 'UPDATE phone_ug_access SET alias = ? WHERE charId = ?', { alias, charId }) then return nil, NET_DOWN end
    aliasCache[charId] = nil
    db('update', 'DELETE FROM phone_ug_messages WHERE charId = ? OR channel LIKE ? OR channel LIKE ?',
        { charId, ('dm:%d:%%'):format(charId), ('dm:%%:%d'):format(charId) })
    db('update', 'DELETE FROM phone_ug_listings WHERE charId = ?', { charId })
    return alias
end

--- give (on) or take away (off) a character's access: true, or false + why
local function setAccess(charId, on)
    if not tablesOk() then return false, 'The Underground is not available on this server' end
    charId = math.tointeger(tonumber(charId))
    if not charId then return false, 'No character' end
    if on then
        local have = aliasOf(charId)
        if have then
            if wipedOf(charId) then
                freshIdentity(charId)
                setWiped(charId, false)
                local src = People.sourceOf(charId)
                if src then tellAccess(src, true) end
            end
            return true
        end
        local alias = newAlias()
        if not alias then return false, NET_DOWN end
        if not db('update', 'INSERT IGNORE INTO phone_ug_access (charId, alias) VALUES (?, ?)', { charId, alias }) then return false, NET_DOWN end
        aliasCache[charId] = nil
    else
        if not db('update', 'DELETE FROM phone_ug_access WHERE charId = ?', { charId }) then return false, NET_DOWN end
        aliasCache[charId] = false
        setWiped(charId, false)
    end
    local src = People.sourceOf(charId)
    if src then
        if not on then present[src] = nil end
        tellAccess(src, on)
    end
    return true
end

--- live: an Underground event for everyone with access who is on (or `only`: these sources)
local function pushAll(event, data, only)
    for src in pairs(only or present) do
        if GetPlayerName(src) and Sim.phoneOf(src) then TriggerClientEvent('whip_phone:client:push', src, 'underground', event, data) end
    end
end
local function notify(src, title, text, args, kind)
    if src and Sim.phoneOf(src) then
        TriggerClientEvent('whip_phone:client:notify', src, { app = 'underground', title = title, text = text, kind = kind or 'chat', args = args })
    end
end

AddEventHandler('playerDropped', function() present[source] = nil end)

-- ---------------------------------------------------------------- the plug-ins: contracts and sections (other resources)
local contracts = {}       -- [id] = { id, resource, title, text, reward, tag, until, multi, taken = { [charId] = true }, onAccept }
local sections = {}        -- [id] = { id, resource, label, text, icon, list, action }
local nextContract = 0

local function contractOut(c, charId)
    return { id = c.id, title = c.title, text = c.text, reward = c.reward, tag = c.tag, ['until'] = c['until'],
             taken = c.taken[charId] == true, gone = (not c.multi) and next(c.taken) ~= nil and not c.taken[charId] }
end

AddEventHandler('onResourceStop', function(res)
    local changed = false
    for id, c in pairs(contracts) do if c.resource == res then contracts[id] = nil; changed = true end end
    for id, s in pairs(sections) do if s.resource == res then sections[id] = nil; changed = true end end
    if changed then pushAll('refresh', { what = 'board' }) end
end)

-- ---------------------------------------------------------------- dead drops (the black market's pickups)
local points = {}          -- [orderId] = pointId

local function dropOf(i) return (U.drops or {})[tonumber(i) or 0] end

local function addDropPoint(order)
    local d = dropOf(order.drop)
    if not d or points[order.orderId] then return end
    local id, why = exports.whip_core:AddPoint({
        at = { coords = d.at }, label = 'Pick up the drop', icon = 'hand', reach = U.dropReach or 2.0, seeFrom = 12.0,
        audience = { people = { { charId = order.charId } } },
        onUse = function(source)
            local p = exports.whip_core:GetPlayer(source)
            if not p or p.charId ~= order.charId then return false, 'That is not for you' end
            local where, err = exports.whip_core:AddItem(source, order.item, order.amount, nil, { reason = 'Underground drop' })
            if not where then return false, err or 'You have no room for it' end
            db('update', 'UPDATE phone_ug_orders SET collected = 1 WHERE orderId = ?', { order.orderId })
            exports.whip_core:RemovePoint(points[order.orderId])
            points[order.orderId] = nil
            TriggerClientEvent('whip_phone:client:push', source, 'underground', 'refresh', { what = 'orders' })
            return true
        end,
    })
    if id then points[order.orderId] = id else print(('[whip_phone] underground drop #%d has no pickup: %s'):format(order.orderId, tostring(why))) end
end

local function loadDrops()
    local ok, rows = db('query', 'SELECT orderId, charId, item, amount, `drop` FROM phone_ug_orders WHERE collected = 0', {})
    if not ok then return end
    for _, r in ipairs(rows or {}) do
        addDropPoint({ orderId = tonumber(r.orderId), charId = tonumber(r.charId), item = r.item, amount = tonumber(r.amount) or 1, drop = tonumber(r.drop) })
    end
end

-- ---------------------------------------------------------------- requests
--- cb: needs a character with access (fn gets their alias as `me`)
local function cb(name, schema, fn)
    exports.whip_core:SecureCallback('whip_phone:underground:' .. name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The network is starting, try again' end
        if not tablesOk() then return false, 'The Underground is not available on this server' end
        if not player or not player.charId then return false, 'No character' end
        local me, why = accessOf(player.charId)
        if not me then return false, why or 'No signal' end
        present[source] = player.charId
        return fn(source, player, type(args) == 'table' and args or {}, me)
    end)
end

local function channelOf(a, b) a, b = tonumber(a), tonumber(b); if a > b then a, b = b, a end return ('dm:%d:%d'):format(a, b) end
local function roomOk(id)
    for _, r in ipairs(U.channels or {}) do if r.id == id then return true end end
    return false
end
local function money(n) return '$' .. tostring(math.floor(tonumber(n) or 0)):reverse():gsub('(%d%d%d)', '%1,'):reverse():gsub('^,', '') end

Whip.register(function()
    -- the unlock item: plugged in once, the character is in (and the stick is gone)
    local ok, why = exports.whip_core:RegisterItem(DRIVE, {
        name = 'Encrypted USB', desc = 'A USB stick with no label. Plug it into a phone. Somebody wants you to find something.', weight = 0.02,
        type = 'electronics', stack = true, usable = true, image = 'html/img/items/ug_usb.webp',
    })
    if not ok then print('[whip_phone] no Encrypted USB item: ' .. tostring(why)) end
    exports.whip_core:RegisterUseHandler(DRIVE, function(source)
        if not Sim.phoneOf(source) then return false, 'You need a phone for that' end
        local p = exports.whip_core:GetPlayer(source)
        if not p then return false, 'No character' end
        if aliasOf(p.charId) then
            if not wipedOf(p.charId) then return false, 'Your phone is already in' end
            local fresh, ferr = freshIdentity(p.charId)
            if not fresh then return false, ferr end
            if not setWiped(p.charId, false) then return false, NET_DOWN end
            present[source] = p.charId
            tellAccess(source, true)
            notify(source, 'Underground', ('New identity. You are %s.'):format(fresh), nil, 'success')
            return true                               -- used up
        end
        local done, err = setAccess(p.charId, true)
        if not done then return false, err end
        notify(source, 'Underground', ('Connected. You are %s.'):format(aliasOf(p.charId) or 'in'), nil, 'success')
        return true                                   -- used up
    end)

    -- -> { alias, rooms, sections = { { id, label, text, icon } } }
    cb('me', LIGHT, function(_, _, _, me)
        local secs = {}
        for _, s in pairs(sections) do secs[#secs + 1] = { id = s.id, label = s.label, text = s.text, icon = s.icon } end
        table.sort(secs, function(a, b) return a.label < b.label end)
        -- each room with its latest message (who, what, when), for the Chat tab's cards
        local rooms = {}
        for i, r in ipairs(U.channels or {}) do
            local room = { id = r.id, label = r.label, text = r.text }
            local ok, row = db('single', [[SELECT m.text, UNIX_TIMESTAMP(m.createdAt) AS t, a.alias FROM phone_ug_messages m
                LEFT JOIN phone_ug_access a ON a.charId = m.charId WHERE m.channel = ? ORDER BY m.messageId DESC LIMIT 1]], { 'room:' .. r.id })
            if ok and row then room.last = { from = row.alias or 'gone', text = row.text, time = tonumber(row.t) } end
            rooms[i] = room
        end
        return { alias = me, rooms = rooms, sections = secs }
    end)

    -- chat ------------------------------------------------------------
    -- args = { room } | { with = alias } -> { messages = { { id, from, mine, text, time } } }
    cb('messages', LIGHT, function(_, player, args)
        local channel
        if args.room then
            if not roomOk(args.room) then return false, 'No such room' end
            channel = 'room:' .. args.room
        else
            local okA, other = db('scalar', 'SELECT charId FROM phone_ug_access WHERE alias = ?', { tostring(args.with or '') })
            if not okA then return false, NET_DOWN end
            if not other then return false, 'Nobody goes by that name' end
            channel = channelOf(player.charId, other)
        end
        local okQ, rows = db('query', [[SELECT m.messageId, m.charId, m.text, UNIX_TIMESTAMP(m.createdAt) AS t, a.alias
            FROM phone_ug_messages m LEFT JOIN phone_ug_access a ON a.charId = m.charId WHERE m.channel = ? ORDER BY m.messageId DESC LIMIT ?]], { channel, PAGE })
        if not okQ then return false, NET_DOWN end
        local out = {}
        for i = #(rows or {}), 1, -1 do
            local r = rows[i]
            out[#out + 1] = { id = tonumber(r.messageId), from = r.alias or 'gone', mine = tonumber(r.charId) == player.charId, text = r.text, time = tonumber(r.t) }
        end
        return { messages = out }
    end)

    -- args = { room, text } | { with = alias, text }
    cb('send', WRITE, function(source, player, args, me)
        local text = cleanLine(args.text, 400)
        if not text or text == '' then return false, 'Say something (400 characters at most)' end
        if args.room then
            if not roomOk(args.room) then return false, 'No such room' end
            local okI, id = db('insert', 'INSERT INTO phone_ug_messages (channel, charId, text) VALUES (?, ?, ?)', { 'room:' .. args.room, player.charId, text })
            if not okI then return false, NET_DOWN end
            local msg = { id = id, room = args.room, from = me, text = text, time = os.time() }
            pushAll('message', msg)
            return msg
        end
        local okA, other = db('scalar', 'SELECT charId FROM phone_ug_access WHERE alias = ?', { tostring(args.with or '') })
        if not okA then return false, NET_DOWN end
        if not other then return false, 'Nobody goes by that name' end
        other = tonumber(other)
        if other == player.charId then return false, 'Talking to yourself?' end
        local okI, id = db('insert', 'INSERT INTO phone_ug_messages (channel, charId, text) VALUES (?, ?, ?)', { channelOf(player.charId, other), player.charId, text })
        if not okI then return false, NET_DOWN end
        local msg = { id = id, with = me, from = me, text = text, time = os.time() }
        local to = People.sourceOf(other)
        if to then
            TriggerClientEvent('whip_phone:client:push', to, 'underground', 'dm', msg)
            notify(to, me, text, { dm = me })
        end
        return { id = id, with = args.with, from = me, text = text, time = msg.time }
    end)

    -- -> { threads = { { with, last, time } } }: the aliases this character has messaged with
    cb('threads', LIGHT, function(_, player)
        local c = player.charId
        local okQ, rows = db('query', [[SELECT m.channel, m.text, UNIX_TIMESTAMP(m.createdAt) AS t FROM phone_ug_messages m
            JOIN (SELECT channel, MAX(messageId) AS last FROM phone_ug_messages WHERE channel LIKE ? OR channel LIKE ? GROUP BY channel) x
            ON x.last = m.messageId ORDER BY m.messageId DESC LIMIT 40]], { ('dm:%d:%%'):format(c), ('dm:%%:%d'):format(c) })
        if not okQ then return false, NET_DOWN end
        local out = {}
        for _, r in ipairs(rows or {}) do
            local a, b = r.channel:match('^dm:(%d+):(%d+)$')
            local other = tonumber(a) == c and tonumber(b) or tonumber(a)
            if other then out[#out + 1] = { with = aliasOf(other) or 'gone', last = r.text, time = tonumber(r.t) } end
        end
        return { threads = out }
    end)

    -- black market ----------------------------------------------------
    cb('market', LIGHT, function()
        local out = {}
        for _, m in ipairs(U.market or {}) do out[#out + 1] = { id = m.id, label = m.label, price = m.price, note = m.note } end
        return { items = out }
    end)

    -- args = { id } -> { order }: paid in cash, waiting at a drop
    cb('buy', BUY, function(source, player, args)
        local m
        for _, x in ipairs(U.market or {}) do if x.id == args.id then m = x break end end
        if not m then return false, 'Not for sale' end
        local drops = U.drops or {}
        if #drops == 0 then return false, 'Nobody is making drops right now' end
        local session = player.session
        local receipt, err = exports.whip_core:ChargePlayer(source, m.price, { method = U.payMethod or 'cash', reason = 'Underground' })
        if not receipt then return false, err or 'You can not pay for that' end
        if session and not exports.whip_core:IsSessionCurrent(source, session) then
            exports.whip_core:RefundPlayer(receipt)
            return false, 'Lost the signal'
        end
        local drop = math.random(#drops)
        local okI, id = db('insert', 'INSERT INTO phone_ug_orders (charId, marketId, item, amount, label, price, `drop`) VALUES (?, ?, ?, ?, ?, ?, ?)',
            { player.charId, m.id, m.item, m.amount or 1, m.label, m.price, drop })
        if not okI or not id then exports.whip_core:RefundPlayer(receipt); return false, NET_DOWN end
        addDropPoint({ orderId = id, charId = player.charId, item = m.item, amount = m.amount or 1, drop = drop })
        local d = drops[drop]
        return { order = { id = id, label = m.label, price = m.price, where = d.label, x = d.at.x, y = d.at.y } }
    end)

    -- -> { orders = { { id, label, price, where, x, y, time } } }: what waits at drops
    cb('orders', LIGHT, function(_, player)
        local okQ, rows = db('query', 'SELECT orderId, label, price, `drop`, UNIX_TIMESTAMP(createdAt) AS t FROM phone_ug_orders WHERE charId = ? AND collected = 0 ORDER BY orderId DESC LIMIT 20', { player.charId })
        if not okQ then return false, NET_DOWN end
        local out = {}
        for _, r in ipairs(rows or {}) do
            local d = dropOf(r.drop)
            if d then out[#out + 1] = { id = tonumber(r.orderId), label = r.label, price = tonumber(r.price), where = d.label, x = d.at.x, y = d.at.y, time = tonumber(r.t) } end
        end
        return { orders = out }
    end)

    -- listings --------------------------------------------------------
    cb('listings', LIGHT, function(_, player)
        local okQ, rows = db('query', [[SELECT l.listingId, l.charId, l.title, l.price, l.description, UNIX_TIMESTAMP(l.createdAt) AS t, a.alias
            FROM phone_ug_listings l JOIN phone_ug_access a ON a.charId = l.charId
            WHERE l.createdAt > (NOW() - INTERVAL ? DAY) ORDER BY l.listingId DESC LIMIT 60]], { LISTING_DAYS })
        if not okQ then return false, NET_DOWN end
        local out = {}
        for _, r in ipairs(rows or {}) do
            out[#out + 1] = { id = tonumber(r.listingId), seller = r.alias, title = r.title, price = tonumber(r.price) or 0, text = r.description,
                              time = tonumber(r.t), mine = tonumber(r.charId) == player.charId }
        end
        return { listings = out }
    end)

    -- args = { title, price, text }
    cb('list', WRITE, function(_, player, args, me)
        local title = cleanLine(args.title, 60)
        if not title or title == '' then return false, 'What are you selling? (60 characters at most)' end
        local price = math.tointeger(tonumber(args.price))
        if not price or price < 0 or price > 100000000 then return false, 'A price in dollars' end
        local text = cleanLine(args.text, 400) or ''
        local okC, n = db('scalar', 'SELECT COUNT(*) FROM phone_ug_listings WHERE charId = ? AND createdAt > (NOW() - INTERVAL ? DAY)', { player.charId, LISTING_DAYS })
        if not okC then return false, NET_DOWN end
        if (tonumber(n) or 0) >= MAX_LISTINGS then return false, ('You have %d up: take one down first'):format(MAX_LISTINGS) end
        local okI, id = db('insert', 'INSERT INTO phone_ug_listings (charId, title, price, description) VALUES (?, ?, ?, ?)', { player.charId, title, price, text })
        if not okI then return false, NET_DOWN end
        return { id = id, seller = me, title = title, price = price, text = text, time = os.time(), mine = true }
    end)

    -- args = { id }: take your own down (a developer may take any down: logged)
    cb('unlist', WRITE, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return true end
        local okS, seller = db('scalar', 'SELECT charId FROM phone_ug_listings WHERE listingId = ?', { id })
        if not okS then return false, NET_DOWN end
        if not seller then return true end
        local mine = tonumber(seller) == player.charId
        local dev = not mine and exports.whip_core:HasDevTools(source)
        if not mine and not dev then return false, 'Not yours' end
        if not db('update', 'DELETE FROM phone_ug_listings WHERE listingId = ?', { id }) then return false, NET_DOWN end
        if dev then exports.whip_core:LogActivity(source, 'underground_moderated', { detail = ('listing #%d of character %s'):format(id, tostring(seller)) }) end
        return true
    end)

    -- contracts and sections (other resources') -----------------------
    cb('contracts', LIGHT, function(_, player)
        local out, now = {}, os.time()
        for id, c in pairs(contracts) do
            if c['until'] and c['until'] < now then contracts[id] = nil
            else out[#out + 1] = contractOut(c, player.charId) end
        end
        table.sort(out, function(a, b) return a.id > b.id end)
        return { contracts = out }
    end)

    -- args = { id }: the posting resource's onAccept decides (true, or false + why)
    cb('accept', WRITE, function(source, player, args)
        local c = contracts[math.tointeger(tonumber(args.id)) or -1]
        if not c then return false, 'That job is gone' end
        if c.taken[player.charId] then return false, 'You already took it' end
        if not c.multi and next(c.taken) then return false, 'Somebody else took it' end
        local fine, res, why = pcall(c.onAccept, source, c.id, player.charId)
        if not fine then print(('[whip_phone] %s\'s contract #%d threw in onAccept: %s'):format(c.resource, c.id, tostring(res))) return false, 'Something went wrong' end
        if res == false then return false, why or 'Not now' end
        c.taken[player.charId] = true
        if not c.multi then pushAll('refresh', { what = 'contracts' }) end
        return { ok = true, message = type(res) == 'string' and res or nil }
    end)

    -- args = { id } -> { entries = { { id, title, sub, value, tag, actions = { { id, label, tone } } } }, text }
    cb('section', LIGHT, function(source, _, args)
        local s = sections[tostring(args.id or '')]
        if not s then return false, 'That is not here any more' end
        local fine, res = pcall(s.list, source)
        if not fine then print(('[whip_phone] %s\'s underground section %s threw in list: %s'):format(s.resource, s.id, tostring(res))) return false, 'Something went wrong' end
        return { entries = type(res) == 'table' and res or {}, text = s.text }
    end)

    -- args = { id, entry, action }
    cb('act', WRITE, function(source, _, args)
        local s = sections[tostring(args.id or '')]
        if not s or not s.action then return false, 'That is not here any more' end
        local fine, res, why = pcall(s.action, source, args.entry, args.action)
        if not fine then print(('[whip_phone] %s\'s underground section %s threw in action: %s'):format(s.resource, s.id, tostring(res))) return false, 'Something went wrong' end
        if res == false then return false, why or 'Not now' end
        return { ok = true, message = type(res) == 'string' and res or nil }
    end)

    -- PANIC WIPE: the app gone from this phone at once, and every request refused, until another Encrypted USB
    cb('wipe', WRITE, function(source, player)
        if not setWiped(player.charId, true) then return false, NET_DOWN end
        present[source] = nil
        exports.whip_core:LogActivity(source, 'phone_ug_wipe', { detail = 'panic wipe' })
        SetTimeout(250, function() tellAccess(source, false) end)   -- after the answer reaches the page
        return true
    end)

    -- the phone asks once its session is in: show the app or not
    exports.whip_core:SecureCallback('whip_phone:underground:access', PhoneSchema(LIGHT), function(source, player)
        if not player or not player.charId or not tablesOk() then return { on = false } end
        local a = accessOf(player.charId)
        if a then present[source] = player.charId end
        return { on = a and true or false }
    end)

    loadDrops()
end)

-- ---------------------------------------------------------------- exports (for other resources)
local function caller() return GetInvokingResource() or GetCurrentResourceName() end

--- Give a character access (on = true, the default) or take it away. target: a source or { charId = n }.
exports('UndergroundUnlock', function(target, on)
    local charId = who(target)
    if not charId then return false, 'No such character' end
    return setAccess(charId, on ~= false)
end)

--- Does this player / character have access? -> true | false
exports('HasUndergroundAccess', function(target)
    local charId = who(target)
    return charId ~= nil and accessOf(charId) and true or false
end)

--- A character's alias, or nil (no access)
exports('UndergroundAlias', function(target)
    local charId = who(target)
    return charId and aliasOf(charId) or false
end)

--- Post a contract on the board.
--- def = { title, text, reward (number, shown as money) | rewardText, tag?, minutes? (how long it stays up), multi?
---         (many may take it; default one person), onAccept = function(source, contractId, charId) -> true | 'a line
---         to show' | false, 'why' }
--- -> contractId. The board shows it to everyone with access until it is taken, removed, it runs out, or you stop.
exports('UndergroundPostContract', function(def)
    if type(def) ~= 'table' or type(def.onAccept) ~= 'function' and type(def.onAccept) ~= 'table' then return false, 'a contract needs onAccept(source, contractId, charId)' end
    local title = cleanLine(def.title, 60)
    if not title or title == '' then return false, 'a contract needs a title (60 characters at most)' end
    nextContract = nextContract + 1
    local id = nextContract
    contracts[id] = {
        id = id, resource = caller(), title = title, text = cleanLine(def.text, 300) or '',
        reward = def.rewardText and cleanLine(def.rewardText, 30) or (tonumber(def.reward) and money(def.reward)) or nil,
        tag = def.tag and cleanLine(def.tag, 20) or nil, multi = def.multi == true, taken = {},
        ['until'] = tonumber(def.minutes) and (os.time() + math.floor(tonumber(def.minutes) * 60)) or nil, onAccept = def.onAccept,
    }
    pushAll('refresh', { what = 'contracts' })
    return id
end)

--- Take one of your contracts down.
exports('UndergroundRemoveContract', function(id)
    local c = contracts[tonumber(id) or -1]
    if not c then return true end
    if c.resource ~= caller() then return false, 'not your contract' end
    contracts[c.id] = nil
    pushAll('refresh', { what = 'contracts' })
    return true
end)

--- Add a section to the app's More tab (racing, boosting, chopping...). The phone draws it: no page of your own.
--- def = { id, label, text? (a line under the title), icon? (an <svg> string),
---         list = function(source) -> { { id, title, sub?, value?, tag?, actions? = { { id, label, tone? ('go'|'danger') } } } },
---         action? = function(source, entryId, actionId) -> true | 'a line to show' | false, 'why' }
--- The same id again replaces your own; another resource's id is refused. Gone when you stop.
exports('UndergroundRegisterSection', function(def)
    if type(def) ~= 'table' or type(def.id) ~= 'string' or not def.id:match('^[a-z][a-z0-9_%-]*$') or #def.id > 32 then return false, 'id: lowercase letters, digits, _ or -' end
    if type(def.list) ~= 'function' and type(def.list) ~= 'table' then return false, 'a section needs list(source)' end
    local res = caller()
    local held = sections[def.id]
    if held and held.resource ~= res and GetResourceState(held.resource) == 'started' then return false, ('the section "%s" belongs to %s'):format(def.id, held.resource) end
    sections[def.id] = { id = def.id, resource = res, label = cleanLine(def.label, 30) or def.id, text = cleanLine(def.text, 120),
                         icon = type(def.icon) == 'string' and #def.icon < 4000 and def.icon or nil, list = def.list, action = def.action }
    pushAll('refresh', { what = 'board' })
    return true
end)

--- Take your section away.
exports('UndergroundRemoveSection', function(id)
    local s = sections[tostring(id)]
    if not s then return true end
    if s.resource ~= caller() then return false, 'not your section' end
    sections[s.id] = nil
    pushAll('refresh', { what = 'board' })
    return true
end)

--- Something in your section changed: the players looking at it (target: a source, or nil for everyone with access)
--- see it again.
exports('UndergroundRefresh', function(target, sectionId)
    local only
    if target ~= nil then local _, src = who(target); if not src then return false end only = { [src] = true } end
    pushAll('refresh', { what = 'section', id = sectionId }, only)
    return true
end)

--- A notification from the Underground (the app's icon; tap opens it). target: a source or { charId }.
exports('UndergroundNotify', function(target, title, text, kind)
    local _, src = who(target)
    if not src then return false, 'not on' end
    notify(src, cleanLine(title, 60) or 'Underground', cleanLine(text, 200) or '', nil, kind)
    return true
end)
