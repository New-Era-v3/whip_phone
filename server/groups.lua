-- Messages, Royal Phone's extras: group chats, and photos and locations in any conversation.
--
-- GROUPS are kept by SIM number, like texts: a member is a number, and whoever holds that SIM sees the group. The one
-- who made it (owner) renames it and adds or removes members; anyone may leave (the owner leaving hands the group to
-- the longest member; the last one out deletes it). Blocks do not apply inside a group. What happened to the group is
-- a system message, kept as a code the page words with its own contact names: created, renamed:<name>, added:<number>,
-- removed:<number>, left.
--
-- ATTACHMENTS: a photo is copied out of the sender's own gallery (server/photos.lua) when it is sent, so deleting it
-- there later does not take it out of the chat. A location is where the sender's ped is, read here (the page only
-- names the street). One attachment row, tied to a direct text (directId) or a group message (groupMsgId); who may
-- open it is worked out from that.
local LIGHT = { rateLimit = 250, burst = 8 }
local WRITE = { rateLimit = 500, burst = 3 }

local G = Config.Groups or {}
local MAX_MEMBERS, MAX_GROUPS, HISTORY = G.maxMembers or 16, G.maxGroups or 30, G.history or 200

PhoneTables.add('phone_groups', [[CREATE TABLE IF NOT EXISTS `phone_groups` (
    `groupId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(40) NOT NULL,
    `owner` CHAR(10) NOT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`groupId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_group_members', [[CREATE TABLE IF NOT EXISTS `phone_group_members` (
    `groupId` INT UNSIGNED NOT NULL,
    `phoneNumber` CHAR(10) NOT NULL,
    `lastRead` INT UNSIGNED NOT NULL DEFAULT 0,
    `joinedAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`groupId`, `phoneNumber`),
    KEY `idx_number` (`phoneNumber`),
    CONSTRAINT `fk_pgm_group` FOREIGN KEY (`groupId`) REFERENCES `phone_groups` (`groupId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_group_messages', [[CREATE TABLE IF NOT EXISTS `phone_group_messages` (
    `messageId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `groupId` INT UNSIGNED NOT NULL,
    `senderNumber` CHAR(10) NOT NULL,
    `content` VARCHAR(500) NOT NULL,
    `system` TINYINT(1) NOT NULL DEFAULT 0,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`messageId`),
    KEY `idx_group` (`groupId`, `messageId`),
    CONSTRAINT `fk_pgmsg_group` FOREIGN KEY (`groupId`) REFERENCES `phone_groups` (`groupId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_attachments', [[CREATE TABLE IF NOT EXISTS `phone_attachments` (
    `attachId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `kind` VARCHAR(8) NOT NULL,
    `directId` INT UNSIGNED NULL,
    `groupMsgId` INT UNSIGNED NULL,
    `thumb` MEDIUMTEXT NULL,
    `image` MEDIUMTEXT NULL,
    `x` FLOAT NULL, `y` FLOAT NULL, `z` FLOAT NULL,
    `label` VARCHAR(80) NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`attachId`),
    UNIQUE KEY `idx_direct` (`directId`),
    UNIQUE KEY `idx_groupmsg` (`groupMsgId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local function db(...) return PhoneDB.call(...) end
local NET_DOWN = 'The phone network is not answering, try again'
local function secs(v) return tonumber(v) or os.time() end

local function tablesOk()
    local ok = PhoneTables.ok
    return ok.phone_groups ~= false and ok.phone_group_members ~= false and ok.phone_group_messages ~= false and ok.phone_attachments ~= false
end

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
        if not tablesOk() then return false, 'Group chats are not available on this server' end
        local number, why = Sim.numberOf(source, player)
        if not number then return false, why end
        return fn(source, player, number, type(args) == 'table' and args or {})
    end)
end

local function cleanText(v, max)
    local t = tostring(v or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #t > max then return nil end
    return t
end

local function push(number, event, data)
    local holder = Sim.holderOf(number)
    if holder then TriggerClientEvent('whip_phone:client:push', holder, 'messages', event, data) end
end

-- ---------------------------------------------------------------- attachments
PhoneAttach = {}

--- what the page is sent for an attachment row (the photo's thumbnail only; the full image is asked for on its own)
local function attOut(r)
    if not r then return nil end
    if r.kind == 'photo' then return { id = tonumber(r.attachId), kind = 'photo', thumb = r.thumb } end
    if r.kind == 'loc' then return { id = tonumber(r.attachId), kind = 'loc', x = tonumber(r.x), y = tonumber(r.y), label = r.label } end
    if r.kind == 'voice' then return { id = tonumber(r.attachId), kind = 'voice', secs = math.floor(tonumber(r.x) or 0) } end
end

-- VOICE NOTES (Dec 1): a recording from the phone's microphone, as a data URL (opus in webm or ogg, base64), kept in
-- the attachment's `image` with its length in seconds in `x`. Too big for one network message, it travels as photos
-- do: the client sends it in pieces (whip_phone:server:voiceUpload, a latent event) and gets a token; the message then
-- names the token ({ voice = { token, secs } }). Played, it comes back in pieces too (whip_phone:server:voiceGet).
local VN = Config.VoiceNotes or {}
local VN_MAX_CHARS, VN_MAX_S, VN_TTL = VN.maxChars or 200000, VN.maxSeconds or 30, 120
local voiceUploads = {}   -- [src] = { token, audio, at }
local function audio(v)
    if type(v) ~= 'string' or #v > VN_MAX_CHARS then return nil end
    local head = v:match('^data:audio/[%w%-]+[^,]*;base64,')
    if not head or not (head:find('^data:audio/webm') or head:find('^data:audio/ogg') or head:find('^data:audio/mp4')) then return nil end
    if v:find('[^%w%+/=]', #head + 1) then return nil end
    return v
end
AddEventHandler('playerDropped', function() voiceUploads[source] = nil end)

--- Build an attachment from what the page sent: { photo = id } from the sender's gallery, or { loc = { label } } at
--- the sender's ped. -> a row to insert (no ids yet), or nil, why. nil, nil: nothing attached.
local function makeAttach(source, number, args)
    local pid = math.tointeger(tonumber(args.photo))
    if pid then
        if PhoneTables.ok.phone_photos == false then return nil, 'Photos are not available on this server' end
        local ok, row = db('single', 'SELECT thumb, image FROM phone_photos WHERE photoId = ? AND phoneNumber = ?', { pid, number })
        if not ok then return nil, NET_DOWN end
        if not row then return nil, 'That photo is gone' end
        return { kind = 'photo', thumb = row.thumb, image = row.image }
    end
    if type(args.voice) == 'table' then
        if VN.enabled == false then return nil, 'Voice messages are off on this server' end
        local up = voiceUploads[source]
        if not up or up.token ~= args.voice.token or os.time() - up.at > VN_TTL then return nil, 'That recording did not arrive, record it again' end
        voiceUploads[source] = nil
        local secsLong = math.floor(tonumber(args.voice.secs) or 0)
        if secsLong < 1 then return nil, 'That recording is too short' end
        return { kind = 'voice', image = up.audio, x = math.min(secsLong, VN_MAX_S) + 0.0 }
    end
    if type(args.loc) == 'table' then
        local ped = GetPlayerPed(source)
        if not ped or ped == 0 then return nil, 'Your location could not be read' end
        local c = GetEntityCoords(ped)
        local label = cleanText(args.loc.label, 80) or ''
        if label == '' then label = 'Shared location' end
        return { kind = 'loc', x = c.x + 0.0, y = c.y + 0.0, z = c.z + 0.0, label = label }
    end
    return nil, nil
end

local function saveAttach(a, col, msgId)
    local ok, id = db('insert', ('INSERT INTO phone_attachments (kind, %s, thumb, image, x, y, z, label) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'):format(col),
        { a.kind, msgId, a.thumb, a.image, a.x, a.y, a.z, a.label })
    if not ok or not id then return nil end
    a.attachId = id
    return attOut(a)
end

--- put each direct message's attachment on it (server/contract.lua's thread answer); msgs = { { id, ... } }
function PhoneAttach.forDirect(msgs)
    if not tablesOk() or #msgs == 0 then return msgs end
    local ids, marks, at = {}, {}, {}
    for i, m in ipairs(msgs) do ids[i], marks[i], at[tonumber(m.id) or -1] = tonumber(m.id), '?', m end
    local ok, rows = db('query', ('SELECT attachId, kind, directId, thumb, x, y, label FROM phone_attachments WHERE directId IN (%s)')
        :format(table.concat(marks, ',')), ids)
    if not ok then return msgs end
    for _, r in ipairs(rows or {}) do
        local m = at[tonumber(r.directId)]
        if m then m.att = attOut(r) end
    end
    return msgs
end

-- ---------------------------------------------------------------- groups
local function memberOf(groupId, number)
    local ok, row = db('single', 'SELECT g.groupId, g.name, g.owner FROM phone_groups g JOIN phone_group_members m ON m.groupId = g.groupId WHERE g.groupId = ? AND m.phoneNumber = ?', { groupId, number })
    if not ok then return nil, NET_DOWN end
    if not row then return nil, 'You are not in that group' end
    return row
end

local function membersOf(groupId)
    local ok, rows = db('query', 'SELECT phoneNumber FROM phone_group_members WHERE groupId = ? ORDER BY joinedAt, phoneNumber', { groupId })
    if not ok then return nil end
    local out = {}
    for i, r in ipairs(rows or {}) do out[i] = r.phoneNumber end
    return out
end

--- a group as the thread list shows it, for this number
local function groupOut(g, members, number, last, unread)
    return { id = tonumber(g.groupId), name = g.name, owner = g.owner, members = members, unread = unread or 0,
             last = last and { text = last.content, time = secs(last.t), me = last.senderNumber == number, from = last.senderNumber, system = tonumber(last.system) == 1 } or nil }
end

--- write a message to a group and send it to every member's phone but the sender's; -> the message as sent
local function post(groupId, number, text, system, att)
    local ok, id = db('insert', 'INSERT INTO phone_group_messages (groupId, senderNumber, content, system) VALUES (?, ?, ?, ?)',
        { groupId, number, text, system and 1 or 0 })
    if not ok or not id then return nil end
    local msg = { id = id, from = number, text = text, time = os.time(), system = system or nil }
    if att then msg.att = saveAttach(att, 'groupMsgId', id) end
    db('update', 'UPDATE phone_group_members SET lastRead = ? WHERE groupId = ? AND phoneNumber = ?', { id, groupId, number })
    for _, n in ipairs(membersOf(groupId) or {}) do
        if n ~= number then push(n, 'group', { group = groupId, message = msg }) end
    end
    return msg
end

local function changed(groupId, numbers)
    for _, n in ipairs(numbers or {}) do push(n, 'groupChanged', { group = groupId }) end
end

--- numbers the page sent, cleaned, in service, without duplicates or `except`
local function cleanNumbers(list, except)
    local out, seen = {}, { [except or ''] = true }
    if type(list) ~= 'table' then return out end
    for _, v in ipairs(list) do
        local n = Numbers.clean(v)
        if n and not seen[n] then
            local row = Numbers.get(n)
            if not row or row.locked then return nil, ('%s is not in service'):format(n) end
            seen[n] = true
            out[#out + 1] = n
        end
        if #out > MAX_MEMBERS then break end
    end
    return out
end

Whip.register(function()
    -- -> { { id, name, owner, members = { numbers }, unread, last = { text, time, me, from, system } }, ... }
    cb('whip_phone:messages:groups', LIGHT, function(_, _, number)
        local ok, gs = db('query', [[SELECT g.groupId, g.name, g.owner, m.lastRead FROM phone_groups g
            JOIN phone_group_members m ON m.groupId = g.groupId WHERE m.phoneNumber = ? LIMIT ?]], { number, MAX_GROUPS })
        if not ok then return false, NET_DOWN end
        local out = {}
        for _, g in ipairs(gs or {}) do
            local okL, last = db('single', [[SELECT senderNumber, content, system, UNIX_TIMESTAMP(createdAt) AS t, messageId FROM phone_group_messages
                WHERE groupId = ? ORDER BY messageId DESC LIMIT 1]], { g.groupId })
            local okU, unread = db('scalar', 'SELECT COUNT(*) FROM phone_group_messages WHERE groupId = ? AND messageId > ? AND senderNumber <> ? AND system = 0',
                { g.groupId, g.lastRead or 0, number })
            if not okL or not okU then return false, NET_DOWN end
            out[#out + 1] = groupOut(g, membersOf(g.groupId) or {}, number, last, tonumber(unread) or 0)
        end
        return out
    end)

    -- args = { id } -> { { id, me, from, text, time, system, att }, ... } oldest first
    cb('whip_phone:messages:group', LIGHT, function(_, _, number, args)
        local gid = math.tointeger(tonumber(args.id))
        local g, why = gid and memberOf(gid, number)
        if not g then return false, why or 'No such group' end
        local ok, rows = db('query', [[SELECT m.messageId, m.senderNumber, m.content, m.system, UNIX_TIMESTAMP(m.createdAt) AS t,
                a.attachId, a.kind, a.thumb, a.x, a.y, a.label
            FROM phone_group_messages m LEFT JOIN phone_attachments a ON a.groupMsgId = m.messageId
            WHERE m.groupId = ? ORDER BY m.messageId DESC LIMIT ?]], { gid, HISTORY })
        if not ok then return false, NET_DOWN end
        local out = {}
        for i = #(rows or {}), 1, -1 do
            local r = rows[i]
            out[#out + 1] = { id = r.messageId, me = r.senderNumber == number, from = r.senderNumber, text = r.content,
                              time = secs(r.t), system = tonumber(r.system) == 1 or nil, att = r.attachId and attOut(r) or nil }
        end
        return out
    end)

    -- args = { id, text, photo?, loc? } -> the message as sent
    cb('whip_phone:messages:groupSend', WRITE, function(source, _, number, args)
        local gid = math.tointeger(tonumber(args.id))
        local g, why = gid and memberOf(gid, number)
        if not g then return false, why or 'No such group' end
        local text = cleanText(args.text, 500)
        if not text then return false, 'A message is 500 characters at most' end
        local att, aerr = makeAttach(source, number, args)
        if aerr then return false, aerr end
        if text == '' then
            if not att then return false, 'Nothing to send' end
            text = (att.kind == 'photo' and 'Photo' or att.kind == 'voice' and 'Voice message' or 'Location')
        end
        local msg = post(gid, number, text, false, att)
        if not msg then return false, NET_DOWN end
        msg.me = true
        return msg
    end)

    cb('whip_phone:messages:groupRead', LIGHT, function(_, _, number, args)
        local gid = math.tointeger(tonumber(args.id))
        if not gid then return true end
        db('update', [[UPDATE phone_group_members SET lastRead = (SELECT COALESCE(MAX(messageId), 0) FROM phone_group_messages WHERE groupId = ?)
            WHERE groupId = ? AND phoneNumber = ?]], { gid, gid, number })
        return true
    end)

    -- args = { name, members = { numbers } } -> the group (as in groups)
    cb('whip_phone:messages:groupCreate', WRITE, function(_, _, number, args)
        local name = cleanText(args.name, 40)
        if not name or name == '' then return false, 'Give the group a name (40 characters at most)' end
        local members, why = cleanNumbers(args.members, number)
        if not members then return false, why end
        if #members < 1 then return false, 'Add at least one other number' end
        if #members + 1 > MAX_MEMBERS then return false, ('A group is %d people at most'):format(MAX_MEMBERS) end
        local okC, count = db('scalar', 'SELECT COUNT(*) FROM phone_group_members WHERE phoneNumber = ?', { number })
        if not okC then return false, NET_DOWN end
        if (tonumber(count) or 0) >= MAX_GROUPS then return false, ('You are in %d groups already: leave one first'):format(MAX_GROUPS) end
        local ok, gid = db('insert', 'INSERT INTO phone_groups (name, owner) VALUES (?, ?)', { name, number })
        if not ok or not gid then return false, NET_DOWN end
        local all = { number }
        for _, n in ipairs(members) do all[#all + 1] = n end
        for _, n in ipairs(all) do
            if not db('insert', 'INSERT IGNORE INTO phone_group_members (groupId, phoneNumber) VALUES (?, ?)', { gid, n }) then return false, NET_DOWN end
        end
        post(gid, number, 'created', true)
        changed(gid, members)
        return groupOut({ groupId = gid, name = name, owner = number }, all, number, { senderNumber = number, content = 'created', system = 1 }, 0)
    end)

    -- args = { id, name?, add = { numbers }?, remove = number? }  (the owner)
    cb('whip_phone:messages:groupEdit', WRITE, function(_, _, number, args)
        local gid = math.tointeger(tonumber(args.id))
        local g, why = gid and memberOf(gid, number)
        if not g then return false, why or 'No such group' end
        if g.owner ~= number then return false, 'Only the one who made the group can change it' end
        local before = membersOf(gid) or {}
        if args.name ~= nil then
            local name = cleanText(args.name, 40)
            if not name or name == '' then return false, 'Give the group a name (40 characters at most)' end
            if name ~= g.name then
                if not db('update', 'UPDATE phone_groups SET name = ? WHERE groupId = ?', { name, gid }) then return false, NET_DOWN end
                post(gid, number, 'renamed:' .. name, true)
            end
        end
        if args.add ~= nil then
            local add, aw = cleanNumbers(args.add, number)
            if not add then return false, aw end
            if #before + #add > MAX_MEMBERS then return false, ('A group is %d people at most'):format(MAX_MEMBERS) end
            for _, n in ipairs(add) do
                local okI, res = db('update', 'INSERT IGNORE INTO phone_group_members (groupId, phoneNumber) VALUES (?, ?)', { gid, n })
                if not okI then return false, NET_DOWN end
                if (tonumber(res) or 0) > 0 then post(gid, number, 'added:' .. n, true) end
            end
        end
        local gone = Numbers.clean(args.remove)
        if gone and gone ~= number then
            if not db('update', 'DELETE FROM phone_group_members WHERE groupId = ? AND phoneNumber = ?', { gid, gone }) then return false, NET_DOWN end
            post(gid, number, 'removed:' .. gone, true)
            push(gone, 'groupChanged', { group = gid, gone = true })
        end
        changed(gid, membersOf(gid))
        return true
    end)

    -- args = { id }
    cb('whip_phone:messages:groupLeave', WRITE, function(_, _, number, args)
        local gid = math.tointeger(tonumber(args.id))
        local g, why = gid and memberOf(gid, number)
        if not g then return false, why or 'No such group' end
        if not db('update', 'DELETE FROM phone_group_members WHERE groupId = ? AND phoneNumber = ?', { gid, number }) then return false, NET_DOWN end
        local left = membersOf(gid) or {}
        if #left == 0 then
            db('update', 'DELETE a FROM phone_attachments a JOIN phone_group_messages m ON a.groupMsgId = m.messageId WHERE m.groupId = ?', { gid })
            db('update', 'DELETE FROM phone_groups WHERE groupId = ?', { gid })
            return true
        end
        if g.owner == number then db('update', 'UPDATE phone_groups SET owner = ? WHERE groupId = ?', { left[1], gid }) end
        post(gid, number, 'left', true)
        changed(gid, left)
        return true
    end)

    -- ------------------------------------------------------------ attachments
    -- args = { number, text?, photo?, loc? }: a direct text with a photo or a location (server/contract.lua sends the
    -- plain ones). Blocked the same way: kept for the sender, no further.
    cb('whip_phone:messages:sendAttach', WRITE, function(source, _, me, args)
        local to = Numbers.clean(args.number)
        if not to then return false, 'A phone number is 10 digits' end
        local row = Numbers.get(to)
        if not row or row.locked then return false, 'Number not in service' end
        local text = cleanText(args.text, 500)
        if not text then return false, 'A message is 500 characters at most' end
        local att, aerr = makeAttach(source, me, args)
        if aerr then return false, aerr end
        if not att then return false, 'Nothing to send' end
        if text == '' then text = (att.kind == 'photo' and 'Photo' or att.kind == 'voice' and 'Voice message' or 'Location') end
        local blocked = Blocks.has(to, me)
        local ok, id = db('insert', 'INSERT INTO phone_messages (senderNumber, receiverNumber, content, blocked) VALUES (?, ?, ?, ?)',
            { me, to, text, blocked and 1 or 0 })
        if not ok or not id then return false, NET_DOWN end
        local out = saveAttach(att, 'directId', id)
        local now = os.time()
        if to ~= me and not blocked then PhoneDB.deliver(to, { id = id, number = me, text = text, time = now, att = out }) end
        return { id = id, time = now, att = out }
    end)

    -- args = { id } -> { image }: the full photo, for someone in its conversation
    cb('whip_phone:messages:photo', LIGHT, function(_, _, number, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'No such photo' end
        local ok, r = db('single', [[SELECT a.image, a.directId, a.groupMsgId, d.senderNumber AS ds, d.receiverNumber AS dr, d.blocked AS db, gm.groupId
            FROM phone_attachments a LEFT JOIN phone_messages d ON d.messageId = a.directId
            LEFT JOIN phone_group_messages gm ON gm.messageId = a.groupMsgId WHERE a.attachId = ? AND a.kind = 'photo']], { id })
        if not ok then return false, NET_DOWN end
        if not r then return false, 'That photo is gone' end
        local may = (r.directId and (r.ds == number or (r.dr == number and tonumber(r.db) ~= 1)))
            or (r.groupId and memberOf(r.groupId, number) ~= nil)
        if not may then return false, 'That photo is gone' end
        return { id = id, image = r.image }
    end)

    -- -> the SIM's gallery thumbnails, for the photo picker
    cb('whip_phone:messages:photos', LIGHT, function(_, _, number)
        if PhoneTables.ok.phone_photos == false then return {} end
        local ok, rows = db('query', 'SELECT photoId AS id, thumb FROM phone_photos WHERE phoneNumber = ? ORDER BY photoId DESC LIMIT 60', { number })
        if not ok then return false, NET_DOWN end
        return rows or {}
    end)
end)

-- VOICE NOTES, the recording's trips (see `audio` above): up in pieces with a token the client made, and back down
-- in pieces to someone in its conversation.
Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:server:voiceUpload', {
        rateLimit = 1500, burst = 2,
        params = { { 'token', 'key', 32 }, { 'audio', 'any' } },
    }, function(src, player, token, data)
        local ok = VN.enabled ~= false and audio(data) ~= nil and Sim.numberOf(src, player) ~= nil
        if ok then voiceUploads[src] = { token = token, audio = data, at = os.time() } end
        TriggerClientEvent('whip_phone:client:voiceUploaded', src, token, ok,
            not ok and (VN.enabled == false and 'Voice messages are off on this server' or ('A voice message is %d seconds at most'):format(VN_MAX_S)) or nil)
    end)

    exports.whip_core:SecureEvent('whip_phone:server:voiceGet', {
        rateLimit = 200, burst = 6,
        params = { { 'token', 'key', 32 }, { 'id', 'int', 1, 2147483647 } },
    }, function(src, player, token, id)
        local function answer(result, why) TriggerLatentClientEvent('whip_phone:client:voiceGot', src, 500000, token, result or false, why) end
        if not PhoneDB.ready or not tablesOk() then return answer(false, 'Messages are not available right now') end
        local number, why = Sim.numberOf(src, player)
        if not number then return answer(false, why) end
        local ok, r = db('single', [[SELECT a.image, a.directId, a.groupMsgId, d.senderNumber AS ds, d.receiverNumber AS dr, d.blocked AS db, gm.groupId
            FROM phone_attachments a LEFT JOIN phone_messages d ON d.messageId = a.directId
            LEFT JOIN phone_group_messages gm ON gm.messageId = a.groupMsgId WHERE a.attachId = ? AND a.kind = 'voice']], { id })
        if not ok then return answer(false, NET_DOWN) end
        if not r then return answer(false, 'That recording is gone') end
        local may = (r.directId and (r.ds == number or (r.dr == number and tonumber(r.db) ~= 1)))
            or (r.groupId and memberOf(r.groupId, number) ~= nil)
        if not may then return answer(false, 'That recording is gone') end
        answer({ id = id, audio = r.image })
    end)
end)
