-- Documents (Royal Phone's app): notes and contracts kept by the CHARACTER (not the SIM: a contract is a person's),
-- shared with people picked like Bank shares an account (someone nearby, or a typed character ID: server/people.lua),
-- and signed on the phone.
--
-- PARTIES: the owner, and everyone it was shared with: may read; `canEdit` may change the title and the text;
-- `mustSign` is asked to sign (the owner too, when they add themselves). A signature is the signer's name at the time
-- and the time. Once anyone has signed, the text is locked (changing it would change what they signed); once every
-- asked signer has, the document is SEALED: nobody may change it, add or take off signers, and a signed party can no
-- longer drop it. The owner deleting it deletes it for everyone (not once sealed: then each drops their own copy).
--
-- OTHER RESOURCES hand someone a document with exports.whip_phone:SendDocument(charId, { title, body, issuer,
-- sign = true|false }): it shows up in their Documents from `issuer` (e.g. "Premium Deluxe Motorsport"), with their
-- signature asked for when sign is true. The resource hears it was signed from the event
-- 'whip_phone:document:signed' (server, { docId, charId, name, sealed }).
local LIGHT = { rateLimit = 250, burst = 8 }
local WRITE = { rateLimit = 500, burst = 4 }

local D = Config.Documents or {}
local MAX_BODY, MAX_DOCS, MAX_PARTIES = D.maxBody or 6000, D.maxDocs or 100, D.maxParties or 12

PhoneTables.add('phone_documents', [[CREATE TABLE IF NOT EXISTS `phone_documents` (
    `docId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `ownerCharId` INT UNSIGNED NOT NULL DEFAULT 0,
    `issuer` VARCHAR(60) NULL,
    `title` VARCHAR(80) NOT NULL,
    `body` TEXT NOT NULL,
    `sealedAt` TIMESTAMP NULL DEFAULT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updatedAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`docId`),
    KEY `idx_owner` (`ownerCharId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_document_parties', [[CREATE TABLE IF NOT EXISTS `phone_document_parties` (
    `docId` INT UNSIGNED NOT NULL,
    `charId` INT UNSIGNED NOT NULL,
    `name` VARCHAR(80) NULL,
    `canEdit` TINYINT(1) NOT NULL DEFAULT 0,
    `mustSign` TINYINT(1) NOT NULL DEFAULT 0,
    `signedName` VARCHAR(80) NULL,
    `signedAt` TIMESTAMP NULL DEFAULT NULL,
    `addedAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`docId`, `charId`),
    KEY `idx_char` (`charId`),
    CONSTRAINT `fk_pdp_doc` FOREIGN KEY (`docId`) REFERENCES `phone_documents` (`docId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local function db(...) return PhoneDB.call(...) end
local NET_DOWN = 'The phone network is not answering, try again'
local function secs(v) return tonumber(v) end
local function yes(v) return v == true or v == 1 or v == '1' end

local function tablesOk() return PhoneTables.ok.phone_documents ~= false and PhoneTables.ok.phone_document_parties ~= false end

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
        if not tablesOk() then return false, 'Documents are not available on this server' end
        if not player or not player.charId then return false, 'No character' end
        return fn(source, player, type(args) == 'table' and args or {})
    end)
end

local function cleanLine(v, max)
    local t = tostring(v or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #t > max then return nil end
    return t
end
local function cleanBody(v)
    local t = tostring(v or ''):gsub('\r\n?', '\n'):gsub('[%z\1-\9\11-\31\127]', '')
    if #t > MAX_BODY then return nil end
    return t
end

-- ---------------------------------------------------------------- reading
local function doc(docId)
    local ok, row = db('single', [[SELECT docId, ownerCharId, issuer, title, body, UNIX_TIMESTAMP(sealedAt) AS sealedAt,
        UNIX_TIMESTAMP(updatedAt) AS updatedAt FROM phone_documents WHERE docId = ?]], { docId })
    if not ok then return false, NET_DOWN end
    return row
end

local function partiesOf(docId)
    local ok, rows = db('query', [[SELECT charId, name, canEdit, mustSign, signedName, UNIX_TIMESTAMP(signedAt) AS signedAt
        FROM phone_document_parties WHERE docId = ? ORDER BY addedAt, charId]], { docId })
    if not ok then return nil end
    return rows or {}
end

--- what this character may do with a document: nil when it is not theirs to see
local function access(d, parties, charId)
    local me
    for _, p in ipairs(parties) do if tonumber(p.charId) == charId then me = p end end
    local owner = tonumber(d.ownerCharId) == charId
    if not owner and not me then return nil end
    local anySigned, waiting = false, 0
    for _, p in ipairs(parties) do
        if p.signedAt then anySigned = true end
        if yes(p.mustSign) and not p.signedAt then waiting = waiting + 1 end
    end
    local sealed = d.sealedAt ~= nil
    return {
        owner = owner, me = me, sealed = sealed, anySigned = anySigned, waiting = waiting,
        canEdit = not sealed and not anySigned and (owner or (me and yes(me.canEdit))),
        canSign = not sealed and me ~= nil and yes(me.mustSign) and not me.signedAt,
    }
end

--- a document as the page gets it (full = with the text)
local function docOut(d, parties, a, full)
    local list = {}
    for i, p in ipairs(parties) do
        list[i] = { charId = tonumber(p.charId), name = p.name or ('Character #' .. p.charId), canEdit = yes(p.canEdit),
                    mustSign = yes(p.mustSign), signedName = p.signedName, signedAt = secs(p.signedAt) }
    end
    local out = { id = tonumber(d.docId), title = d.title, issuer = d.issuer, owner = a.owner, ownerCharId = tonumber(d.ownerCharId),
        updatedAt = secs(d.updatedAt), sealed = a.sealed, sealedAt = secs(d.sealedAt), waiting = a.waiting, signedAny = a.anySigned,
        canEdit = a.canEdit, canSign = a.canSign, parties = list,
        preview = tostring(d.body or ''):gsub('%s+', ' '):sub(1, 90) }
    if full then out.body = d.body end
    return out
end

local function openDoc(docId, charId)
    local d, why = doc(docId)
    if not d then return false, why or 'That document is gone' end
    local parties = partiesOf(docId)
    if not parties then return false, NET_DOWN end
    local a = access(d, parties, charId)
    if not a then return false, 'That document is gone' end
    return d, parties, a
end

--- tell every party (and the owner) who is on that a document changed; except = a charId not to tell
local function changed(docId, d, parties, except)
    local seen = {}
    local function tell(charId)
        charId = tonumber(charId)
        if not charId or charId == 0 or charId == except or seen[charId] then return end
        seen[charId] = true
        local src = People.sourceOf(charId)
        if src then TriggerClientEvent('whip_phone:client:push', src, 'documents', 'changed', { id = docId }) end
    end
    if d then tell(d.ownerCharId) end
    for _, p in ipairs(parties or {}) do tell(p.charId) end
end

local function notify(charId, title, text, docId, kind)
    local src = People.sourceOf(charId)
    if src then TriggerClientEvent('whip_phone:client:notify', src, { app = 'documents', title = title, text = text, kind = kind or 'command', args = { id = docId } }) end
end

local function countOf(charId)
    local ok, n = db('scalar', [[SELECT COUNT(*) FROM phone_documents d WHERE d.ownerCharId = ? OR EXISTS
        (SELECT 1 FROM phone_document_parties p WHERE p.docId = d.docId AND p.charId = ?)]], { charId, charId })
    if not ok then return nil end
    return tonumber(n) or 0
end

--- seal it if every asked signer signed (and anyone was asked); -> sealed
local function sealIfDone(docId, parties)
    local asked, waiting = 0, 0
    for _, p in ipairs(parties) do
        if yes(p.mustSign) then asked = asked + 1; if not p.signedAt then waiting = waiting + 1 end end
    end
    if asked > 0 and waiting == 0 then
        db('update', 'UPDATE phone_documents SET sealedAt = CURRENT_TIMESTAMP WHERE docId = ? AND sealedAt IS NULL', { docId })
        return true
    end
    return false
end

Whip.register(function()
    -- -> { documents, newest change first, without their text }
    cb('whip_phone:documents:list', LIGHT, function(_, player)
        local me = player.charId
        local ok, rows = db('query', [[SELECT d.docId, d.ownerCharId, d.issuer, d.title, d.body, UNIX_TIMESTAMP(d.sealedAt) AS sealedAt,
                UNIX_TIMESTAMP(d.updatedAt) AS updatedAt
            FROM phone_documents d WHERE d.ownerCharId = ? OR d.docId IN (SELECT docId FROM phone_document_parties WHERE charId = ?)
            ORDER BY d.updatedAt DESC LIMIT ?]], { me, me, MAX_DOCS })
        if not ok then return false, NET_DOWN end
        local out = {}
        for _, d in ipairs(rows or {}) do
            local parties = partiesOf(d.docId)
            if not parties then return false, NET_DOWN end
            local a = access(d, parties, me)
            if a then out[#out + 1] = docOut(d, parties, a, false) end
        end
        return out
    end)

    -- args = { id } -> the document with its text
    cb('whip_phone:documents:get', LIGHT, function(_, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'That document is gone' end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return false, parties end
        return docOut(d, parties, a, true)
    end)

    -- args = { id?, title, body } -> the document (a new one without id)
    cb('whip_phone:documents:save', WRITE, function(_, player, args)
        local title = cleanLine(args.title, 80)
        if not title then return false, 'A title is 80 characters at most' end
        if title == '' then title = 'Untitled' end
        local body = cleanBody(args.body)
        if not body then return false, ('A document is %d characters at most'):format(MAX_BODY) end
        local id = math.tointeger(tonumber(args.id))
        if not id then
            local n = countOf(player.charId)
            if not n then return false, NET_DOWN end
            if n >= MAX_DOCS then return false, ('You have %d documents: delete some first'):format(MAX_DOCS) end
            local ok, newId = db('insert', 'INSERT INTO phone_documents (ownerCharId, title, body) VALUES (?, ?, ?)', { player.charId, title, body })
            if not ok or not newId then return false, NET_DOWN end
            local d, parties, a = openDoc(newId, player.charId)
            if not d then return false, parties end
            return docOut(d, parties, a, true)
        end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return false, parties end
        if a.sealed then return false, 'It is signed and sealed: it cannot be changed' end
        if a.anySigned then return false, 'Someone has signed it: the text cannot change now' end
        if not a.canEdit then return false, 'You may read this one, not change it' end
        if not db('update', 'UPDATE phone_documents SET title = ?, body = ? WHERE docId = ?', { title, body, id }) then return false, NET_DOWN end
        d.title, d.body, d.updatedAt = title, body, os.time()
        changed(id, d, parties, player.charId)
        return docOut(d, parties, a, true)
    end)

    -- args = { id }: the owner deletes it for everyone (not once sealed); anyone else takes it off their own list
    cb('whip_phone:documents:delete', WRITE, function(_, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return true end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return true end
        if a.owner and not a.sealed then
            if not db('update', 'DELETE FROM phone_documents WHERE docId = ?', { id }) then return false, NET_DOWN end
            changed(id, nil, parties, player.charId)
            return true
        end
        if a.me and a.me.signedAt and not a.sealed then return false, 'You signed it: it stays until everyone has' end
        if a.owner then
            -- sealed: the owner keeps it for the others, and drops it themselves
            if not db('update', 'UPDATE phone_documents SET ownerCharId = 0, issuer = COALESCE(issuer, ?) WHERE docId = ?', { player.fullName, id }) then return false, NET_DOWN end
        end
        if a.me and not db('update', 'DELETE FROM phone_document_parties WHERE docId = ? AND charId = ?', { id, player.charId }) then return false, NET_DOWN end
        local left = partiesOf(id) or {}
        local owner = tonumber(d.ownerCharId)
        if (owner == player.charId or owner == 0) and #left == 0 then db('update', 'DELETE FROM phone_documents WHERE docId = ?', { id }) end
        return true
    end)

    -- -> the players near enough to share with (server/people.lua)
    cb('whip_phone:documents:nearby', LIGHT, function(source)
        local out = {}
        for i, p in ipairs(People.nearby(source)) do out[i] = { src = p.src, name = p.name, dist = p.dist } end
        return out
    end)

    -- args = { id, src | charId, canEdit, mustSign }: the owner shares it (or changes what a party may do)
    cb('whip_phone:documents:share', WRITE, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'That document is gone' end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return false, parties end
        if not a.owner then return false, 'Only its owner shares it' end
        if a.sealed then return false, 'It is signed and sealed' end
        local who, charId, name = People.picked(args, source)
        if not who then return false, charId end
        if charId == player.charId then return false, 'That is you' end
        local exists = false
        for _, p in ipairs(parties) do if tonumber(p.charId) == charId then exists = p end end
        if not exists and #parties >= MAX_PARTIES then return false, ('A document is shared with %d people at most'):format(MAX_PARTIES) end
        local canEdit, mustSign = args.canEdit == true, args.mustSign == true
        if exists and exists.signedAt and not mustSign then return false, 'They signed it already' end
        if a.anySigned and canEdit then canEdit = false end
        local ok = db('update', [[INSERT INTO phone_document_parties (docId, charId, name, canEdit, mustSign) VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE canEdit = VALUES(canEdit), mustSign = VALUES(mustSign), name = COALESCE(VALUES(name), name)]],
            { id, charId, name, canEdit and 1 or 0, mustSign and 1 or 0 })
        if not ok then return false, NET_DOWN end
        db('update', 'UPDATE phone_documents SET updatedAt = CURRENT_TIMESTAMP WHERE docId = ?', { id })
        if not exists then
            notify(charId, mustSign and 'Signature requested' or 'Document shared',
                ('%s %s "%s"'):format(player.fullName or 'Someone', mustSign and 'asks you to sign' or 'shared', d.title), id)
        end
        local d2, p2, a2 = openDoc(id, player.charId)
        changed(id, d2, p2, player.charId)
        return d2 and docOut(d2, p2, a2, true) or true
    end)

    -- args = { id, charId }: the owner takes a party off (not one who signed)
    cb('whip_phone:documents:unshare', WRITE, function(_, player, args)
        local id, charId = math.tointeger(tonumber(args.id)), math.tointeger(tonumber(args.charId))
        if not id or not charId then return false, 'That document is gone' end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return false, parties end
        if not a.owner then return false, 'Only its owner changes who has it' end
        if a.sealed then return false, 'It is signed and sealed' end
        for _, p in ipairs(parties) do
            if tonumber(p.charId) == charId and p.signedAt then return false, 'They signed it: they stay on it' end
        end
        if not db('update', 'DELETE FROM phone_document_parties WHERE docId = ? AND charId = ?', { id, charId }) then return false, NET_DOWN end
        changed(id, d, parties, player.charId)
        local d2, p2, a2 = openDoc(id, player.charId)
        return d2 and docOut(d2, p2, a2, true) or true
    end)

    -- args = { id, on }: the owner asks for their own signature too (or stops asking, before they signed)
    cb('whip_phone:documents:signSelf', WRITE, function(_, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'That document is gone' end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return false, parties end
        if not a.owner then return false, 'Only its owner does that' end
        if a.sealed then return false, 'It is signed and sealed' end
        if a.me and a.me.signedAt then return false, 'You signed it already' end
        local ok
        if args.on == true then
            ok = db('update', [[INSERT INTO phone_document_parties (docId, charId, name, canEdit, mustSign) VALUES (?, ?, ?, 1, 1)
                ON DUPLICATE KEY UPDATE mustSign = 1]], { id, player.charId, player.fullName })
        else
            ok = db('update', 'DELETE FROM phone_document_parties WHERE docId = ? AND charId = ?', { id, player.charId })
        end
        if not ok then return false, NET_DOWN end
        local d2, p2, a2 = openDoc(id, player.charId)
        return d2 and docOut(d2, p2, a2, true) or true
    end)

    -- args = { id }: sign it, as the character's name now
    cb('whip_phone:documents:sign', WRITE, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'That document is gone' end
        local d, parties, a = openDoc(id, player.charId)
        if not d then return false, parties end
        if not a.canSign then return false, a.sealed and 'It is sealed already' or 'You are not asked to sign this' end
        local name = tostring(player.fullName or ('Character #' .. player.charId)):sub(1, 80)
        local ok, n = db('update', [[UPDATE phone_document_parties SET signedName = ?, signedAt = CURRENT_TIMESTAMP
            WHERE docId = ? AND charId = ? AND mustSign = 1 AND signedAt IS NULL]], { name, id, player.charId })
        if not ok then return false, NET_DOWN end
        if (tonumber(n) or 0) == 0 then return false, 'You signed it already' end
        exports.whip_core:LogActivity(source, 'phone_document_signed', { detail = ('#%d "%s"'):format(id, d.title) })
        local d2, p2, a2 = openDoc(id, player.charId)
        if not d2 then return true end
        local sealed = sealIfDone(id, p2)
        if sealed then d2, p2, a2 = openDoc(id, player.charId) end
        TriggerEvent('whip_phone:document:signed', { docId = id, charId = player.charId, name = name, sealed = sealed })
        local owner = tonumber(d.ownerCharId)
        if owner and owner ~= 0 and owner ~= player.charId then
            notify(owner, sealed and 'Document sealed' or 'Document signed', sealed and ('Everyone signed "%s"'):format(d.title)
                or ('%s signed "%s"'):format(name, d.title), id, sealed and 'success' or 'chat')
        end
        changed(id, d2, p2, player.charId)
        return docOut(d2, p2, a2, true)
    end)
end)

--- Hand a character a document from a resource (see the top). -> docId, or false and why.
exports('SendDocument', function(charId, opts)
    charId = math.tointeger(tonumber(charId))
    if not charId or type(opts) ~= 'table' then return false, 'SendDocument(charId, { title, body, issuer, sign })' end
    if not PhoneDB.ready or not tablesOk() then return false, 'Documents are not available' end
    local title = cleanLine(opts.title, 80)
    local body = cleanBody(opts.body)
    local issuer = cleanLine(opts.issuer or GetInvokingResource() or 'Los Santos', 60)
    if not title or title == '' or not body then return false, 'A title (80) and a body (' .. MAX_BODY .. ') are needed' end
    local ok, id = db('insert', 'INSERT INTO phone_documents (ownerCharId, issuer, title, body) VALUES (0, ?, ?, ?)', { issuer, title, body })
    if not ok or not id then return false, NET_DOWN end
    local name = (exports.whip_core:GetCharacterNames({ charId }) or {})[charId]
    if not db('update', 'INSERT INTO phone_document_parties (docId, charId, name, canEdit, mustSign) VALUES (?, ?, ?, 0, ?)',
        { id, charId, name, opts.sign and 1 or 0 }) then return false, NET_DOWN end
    notify(charId, opts.sign and 'Signature requested' or 'New document', ('%s: "%s"'):format(issuer, title), id)
    local src = People.sourceOf(charId)
    if src then TriggerClientEvent('whip_phone:client:push', src, 'documents', 'changed', { id = id }) end
    return id
end)
