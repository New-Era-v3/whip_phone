-- Lifeinvader (Royal Phone's app): the city's social network and marketplace, on the CHARACTER (an account is a
-- person's, whatever SIM is in). An account is a @handle, a name, a bio and a picture (a Gallery photo's thumbnail).
-- Posts (280 characters, a photo if you like), likes, comments and follows; the marketplace lists things for sale
-- with a price and the seller's number to text.
--
-- PHOTOS are copied out of the poster's own gallery (server/photos.lua) when they post, like Messages does: the feed
-- carries the thumbnail, the full picture is asked for when one is opened.
-- MODERATION: a post, a comment or a listing is taken down by whoever made it, or by anyone with dev tools on
-- (whip_core's HasDevTools), which is logged (LogActivity).
local LIGHT = { rateLimit = 250, burst = 8 }
local WRITE = { rateLimit = 500, burst = 4 }
local POST = { rateLimit = 8000, burst = 2 }

local L = Config.Lifeinvader or {}
local PAGE, MAX_LISTINGS, LISTING_DAYS = L.page or 30, L.maxListings or 10, L.listingDays or 14

PhoneTables.add('phone_li_accounts', [[CREATE TABLE IF NOT EXISTS `phone_li_accounts` (
    `charId` INT UNSIGNED NOT NULL,
    `handle` VARCHAR(20) NOT NULL,
    `name` VARCHAR(40) NOT NULL,
    `bio` VARCHAR(160) NOT NULL DEFAULT '',
    `avatar` MEDIUMTEXT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`charId`),
    UNIQUE KEY `idx_handle` (`handle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_li_posts', [[CREATE TABLE IF NOT EXISTS `phone_li_posts` (
    `postId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `charId` INT UNSIGNED NOT NULL,
    `text` VARCHAR(280) NOT NULL,
    `thumb` MEDIUMTEXT NULL,
    `image` MEDIUMTEXT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`postId`),
    KEY `idx_author` (`charId`, `postId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_li_likes', [[CREATE TABLE IF NOT EXISTS `phone_li_likes` (
    `postId` INT UNSIGNED NOT NULL,
    `charId` INT UNSIGNED NOT NULL,
    PRIMARY KEY (`postId`, `charId`),
    CONSTRAINT `fk_pll_post` FOREIGN KEY (`postId`) REFERENCES `phone_li_posts` (`postId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_li_comments', [[CREATE TABLE IF NOT EXISTS `phone_li_comments` (
    `commentId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `postId` INT UNSIGNED NOT NULL,
    `charId` INT UNSIGNED NOT NULL,
    `text` VARCHAR(280) NOT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`commentId`),
    KEY `idx_post` (`postId`, `commentId`),
    CONSTRAINT `fk_plc_post` FOREIGN KEY (`postId`) REFERENCES `phone_li_posts` (`postId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_li_follows', [[CREATE TABLE IF NOT EXISTS `phone_li_follows` (
    `charId` INT UNSIGNED NOT NULL,
    `followsId` INT UNSIGNED NOT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`charId`, `followsId`),
    KEY `idx_follows` (`followsId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

PhoneTables.add('phone_li_listings', [[CREATE TABLE IF NOT EXISTS `phone_li_listings` (
    `listingId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `charId` INT UNSIGNED NOT NULL,
    `title` VARCHAR(60) NOT NULL,
    `price` INT UNSIGNED NOT NULL DEFAULT 0,
    `description` VARCHAR(500) NOT NULL DEFAULT '',
    `phone` CHAR(10) NULL,
    `thumb` MEDIUMTEXT NULL,
    `image` MEDIUMTEXT NULL,
    `sold` TINYINT(1) NOT NULL DEFAULT 0,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`listingId`),
    KEY `idx_open` (`sold`, `listingId`),
    KEY `idx_seller` (`charId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local function db(...) return PhoneDB.call(...) end
local NET_DOWN = 'The phone network is not answering, try again'
local TABLES = { 'phone_li_accounts', 'phone_li_posts', 'phone_li_likes', 'phone_li_comments', 'phone_li_follows', 'phone_li_listings' }
local function tablesOk()
    for _, t in ipairs(TABLES) do if PhoneTables.ok[t] == false then return false end end
    return true
end

local function cleanLine(v, max)
    local t = tostring(v or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #t > max then return nil end
    return t
end
local function cleanText(v, max)
    local t = tostring(v or ''):gsub('\r\n?', '\n'):gsub('[%z\1-\9\11-\31\127]', ''):gsub('\n\n\n+', '\n\n'):gsub('^%s+', ''):gsub('%s+$', '')
    if #t > max then return nil end
    return t
end

--- the account of a character, or nil
local function accountOf(charId)
    local ok, row = db('single', 'SELECT charId, handle, name, bio, avatar FROM phone_li_accounts WHERE charId = ?', { charId })
    if not ok then return nil, NET_DOWN end
    return row
end

--- cb: needs a character; with `needAccount`, their account too (fn gets it as `me`)
local function cb(name, schema, needAccount, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
        if not tablesOk() then return false, 'Lifeinvader is not available on this server' end
        if not player or not player.charId then return false, 'No character' end
        args = type(args) == 'table' and args or {}
        local me
        if needAccount then
            local why
            me, why = accountOf(player.charId)
            if not me then return false, why or 'Make your Lifeinvader account first' end
        end
        return fn(source, player, args, me)
    end)
end

--- a photo from this SIM's gallery, by id: thumb, image (or nil, why)
local function galleryPhoto(source, player, id)
    id = math.tointeger(tonumber(id))
    if not id then return nil end
    if PhoneTables.ok.phone_photos == false then return nil, 'Photos are not available on this server' end
    local number, why = Sim.numberOf(source, player)
    if not number then return nil, why end
    local ok, row = db('single', 'SELECT thumb, image FROM phone_photos WHERE photoId = ? AND phoneNumber = ?', { id, number })
    if not ok then return nil, NET_DOWN end
    if not row then return nil, 'That photo is gone' end
    return row
end

--- authors' cards for a set of charIds: { [charId] = { charId, handle, name, avatar } }
local function cards(ids)
    local list, marks, seen = {}, {}, {}
    for id in pairs(ids) do
        if not seen[id] then seen[id] = true; list[#list + 1] = id; marks[#marks + 1] = '?' end
    end
    local out = {}
    if #list == 0 then return out end
    local ok, rows = db('query', ('SELECT charId, handle, name, avatar FROM phone_li_accounts WHERE charId IN (%s)'):format(table.concat(marks, ',')), list)
    if not ok then return out end
    for _, r in ipairs(rows or {}) do
        out[tostring(r.charId)] = { charId = tonumber(r.charId), handle = r.handle, name = r.name, avatar = r.avatar }
    end
    return out
end

--- posts rows -> what the page gets: { posts = { ... }, authors = { [charId] = card } }
local function postsOut(rows, viewer)
    rows = rows or {}
    local ids, authors, likes, liked, comments = {}, {}, {}, {}, {}
    local marks = {}
    for i, r in ipairs(rows) do ids[i] = tonumber(r.postId); marks[i] = '?'; authors[tonumber(r.charId)] = true end
    if #ids > 0 then
        local inList = table.concat(marks, ',')
        local _, lr = db('query', ('SELECT postId, COUNT(*) AS n, SUM(charId = ?) AS mine FROM phone_li_likes WHERE postId IN (%s) GROUP BY postId'):format(inList),
            { viewer, table.unpack(ids) })
        for _, l in ipairs(lr or {}) do likes[tonumber(l.postId)] = tonumber(l.n) or 0; liked[tonumber(l.postId)] = (tonumber(l.mine) or 0) > 0 end
        local _, cr = db('query', ('SELECT postId, COUNT(*) AS n FROM phone_li_comments WHERE postId IN (%s) GROUP BY postId'):format(inList), ids)
        for _, c in ipairs(cr or {}) do comments[tonumber(c.postId)] = tonumber(c.n) or 0 end
    end
    local posts = {}
    for i, r in ipairs(rows) do
        local id = tonumber(r.postId)
        posts[i] = { id = id, author = tonumber(r.charId), text = r.text, thumb = r.thumb, time = tonumber(r.t),
                     likes = likes[id] or 0, liked = liked[id] or false, comments = comments[id] or 0, mine = tonumber(r.charId) == viewer }
    end
    return { posts = posts, authors = cards(authors) }
end

local function tell(charId, title, text, args)
    local src = People.sourceOf(charId)
    if src then TriggerClientEvent('whip_phone:client:notify', src, { app = 'lifeinvader', title = title, text = text, kind = 'chat', args = args, sound = false }) end
end

local HANDLE = '^[%a][%w_]+$'

Whip.register(function()
    -- -> { account = { charId, handle, name, bio, avatar, posts, followers, following } | nil }
    cb('whip_phone:lifeinvader:me', LIGHT, false, function(_, player)
        local a, why = accountOf(player.charId)
        if why then return false, why end
        if not a then return { account = false, suggest = (player.fullName or ''):gsub('[^%w]', ''):sub(1, 20), name = player.fullName } end
        local _, f1 = db('scalar', 'SELECT COUNT(*) FROM phone_li_follows WHERE followsId = ?', { player.charId })
        local _, f2 = db('scalar', 'SELECT COUNT(*) FROM phone_li_follows WHERE charId = ?', { player.charId })
        a.followers, a.following = tonumber(f1) or 0, tonumber(f2) or 0
        a.charId = tonumber(a.charId)
        return { account = a }
    end)

    -- args = { handle, name, bio }
    cb('whip_phone:lifeinvader:register', WRITE, false, function(_, player, args)
        local handle = tostring(args.handle or ''):gsub('^@', '')
        if #handle < 3 or #handle > 20 or not handle:match(HANDLE) then return false, 'A handle is 3 to 20 letters, numbers or _, starting with a letter' end
        local name = cleanLine(args.name, 40)
        if not name or name == '' then return false, 'Your name (40 characters at most)' end
        local bio = cleanLine(args.bio, 160) or ''
        local ok, taken = db('scalar', 'SELECT charId FROM phone_li_accounts WHERE handle = ?', { handle })
        if not ok then return false, NET_DOWN end
        if taken and tonumber(taken) ~= player.charId then return false, ('@%s is taken'):format(handle) end
        local okI = db('update', [[INSERT INTO phone_li_accounts (charId, handle, name, bio) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE handle = VALUES(handle), name = VALUES(name), bio = VALUES(bio)]], { player.charId, handle, name, bio })
        if not okI then return false, NET_DOWN end
        return true
    end)

    -- args = { name?, bio?, photo? (gallery id), clearAvatar? }
    cb('whip_phone:lifeinvader:editProfile', WRITE, true, function(source, player, args)
        local name = args.name ~= nil and cleanLine(args.name, 40) or nil
        if args.name ~= nil and (not name or name == '') then return false, 'Your name (40 characters at most)' end
        local bio = args.bio ~= nil and cleanLine(args.bio, 160) or nil
        if args.bio ~= nil and not bio then return false, 'A bio is 160 characters at most' end
        local avatar
        if args.photo then
            local p, why = galleryPhoto(source, player, args.photo)
            if not p then return false, why or 'That photo is gone' end
            avatar = p.thumb
        end
        local ok = db('update', [[UPDATE phone_li_accounts SET name = COALESCE(?, name), bio = COALESCE(?, bio),
            avatar = CASE WHEN ? THEN NULL WHEN ? IS NOT NULL THEN ? ELSE avatar END WHERE charId = ?]],
            { name, bio, args.clearAvatar == true and 1 or 0, avatar, avatar, player.charId })
        if not ok then return false, NET_DOWN end
        return true
    end)

    -- args = { tab = 'all'|'following', before? } -> { posts, authors }
    cb('whip_phone:lifeinvader:feed', LIGHT, true, function(_, player, args)
        local before = math.tointeger(tonumber(args.before)) or 2147483647
        local q, params
        if args.tab == 'following' then
            q = [[SELECT p.postId, p.charId, p.text, p.thumb, UNIX_TIMESTAMP(p.createdAt) AS t FROM phone_li_posts p
                WHERE p.postId < ? AND (p.charId = ? OR p.charId IN (SELECT followsId FROM phone_li_follows WHERE charId = ?))
                ORDER BY p.postId DESC LIMIT ?]]
            params = { before, player.charId, player.charId, PAGE }
        else
            q = [[SELECT postId, charId, text, thumb, UNIX_TIMESTAMP(createdAt) AS t FROM phone_li_posts WHERE postId < ? ORDER BY postId DESC LIMIT ?]]
            params = { before, PAGE }
        end
        local ok, rows = db('query', q, params)
        if not ok then return false, NET_DOWN end
        return postsOut(rows, player.charId)
    end)

    -- args = { handle | charId } -> { account, posts, authors, followers, following, followed }
    cb('whip_phone:lifeinvader:profile', LIGHT, true, function(_, player, args)
        local okA, a
        local cid = math.tointeger(tonumber(args.charId))
        if cid then okA, a = db('single', 'SELECT charId, handle, name, bio, avatar FROM phone_li_accounts WHERE charId = ?', { cid })
        else okA, a = db('single', 'SELECT charId, handle, name, bio, avatar FROM phone_li_accounts WHERE handle = ?', { tostring(args.handle or ''):gsub('^@', '') }) end
        if not okA then return false, NET_DOWN end
        if not a then return false, 'No such account' end
        local id = tonumber(a.charId)
        local _, rows = db('query', [[SELECT postId, charId, text, thumb, UNIX_TIMESTAMP(createdAt) AS t FROM phone_li_posts WHERE charId = ?
            ORDER BY postId DESC LIMIT ?]], { id, PAGE })
        local out = postsOut(rows, player.charId)
        local _, f1 = db('scalar', 'SELECT COUNT(*) FROM phone_li_follows WHERE followsId = ?', { id })
        local _, f2 = db('scalar', 'SELECT COUNT(*) FROM phone_li_follows WHERE charId = ?', { id })
        local _, fo = db('scalar', 'SELECT COUNT(*) FROM phone_li_follows WHERE charId = ? AND followsId = ?', { player.charId, id })
        local _, pc = db('scalar', 'SELECT COUNT(*) FROM phone_li_posts WHERE charId = ?', { id })
        a.charId = id
        out.account, out.followers, out.following, out.followed, out.postCount, out.mine = a, tonumber(f1) or 0, tonumber(f2) or 0, (tonumber(fo) or 0) > 0, tonumber(pc) or 0, id == player.charId
        return out
    end)

    -- args = { q } -> { accounts }
    cb('whip_phone:lifeinvader:search', LIGHT, true, function(_, _, args)
        local q = cleanLine(args.q, 30)
        if not q or #q < 2 then return {} end
        local like = '%' .. q:gsub('[%%_\\]', '\\%0') .. '%'
        local ok, rows = db('query', 'SELECT charId, handle, name, avatar FROM phone_li_accounts WHERE handle LIKE ? OR name LIKE ? ORDER BY handle LIMIT 20', { like, like })
        if not ok then return false, NET_DOWN end
        for _, r in ipairs(rows or {}) do r.charId = tonumber(r.charId) end
        return rows or {}
    end)

    -- args = { text, photo? } -> the post
    cb('whip_phone:lifeinvader:post', POST, true, function(source, player, args)
        local text = cleanText(args.text, 280)
        if not text then return false, 'A post is 280 characters at most' end
        local p
        if args.photo then
            local why
            p, why = galleryPhoto(source, player, args.photo)
            if not p then return false, why or 'That photo is gone' end
        end
        if text == '' and not p then return false, 'Nothing to post' end
        local ok, id = db('insert', 'INSERT INTO phone_li_posts (charId, text, thumb, image) VALUES (?, ?, ?, ?)', { player.charId, text, p and p.thumb, p and p.image })
        if not ok or not id then return false, NET_DOWN end
        local out = postsOut({ { postId = id, charId = player.charId, text = text, thumb = p and p.thumb, t = os.time() } }, player.charId)
        return out
    end)

    -- args = { id }: its author, or a developer (logged)
    cb('whip_phone:lifeinvader:deletePost', WRITE, true, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return true end
        local ok, author = db('scalar', 'SELECT charId FROM phone_li_posts WHERE postId = ?', { id })
        if not ok then return false, NET_DOWN end
        if not author then return true end
        local dev = tonumber(author) ~= player.charId and exports.whip_core:HasDevTools(source)
        if tonumber(author) ~= player.charId and not dev then return false, 'Not your post' end
        if not db('update', 'DELETE FROM phone_li_posts WHERE postId = ?', { id }) then return false, NET_DOWN end
        if dev then exports.whip_core:LogActivity(source, 'lifeinvader_moderated', { detail = ('post #%d of character %s'):format(id, tostring(author)) }) end
        return true
    end)

    -- args = { id, on } -> { likes, liked }
    cb('whip_phone:lifeinvader:like', LIGHT, true, function(_, player, args, me)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'That post is gone' end
        local ok, author = db('scalar', 'SELECT charId FROM phone_li_posts WHERE postId = ?', { id })
        if not ok then return false, NET_DOWN end
        if not author then return false, 'That post is gone' end
        local changed
        if args.on == true then
            local okI, n = db('update', 'INSERT IGNORE INTO phone_li_likes (postId, charId) VALUES (?, ?)', { id, player.charId })
            if not okI then return false, NET_DOWN end
            changed = (tonumber(n) or 0) > 0
        else
            if not db('update', 'DELETE FROM phone_li_likes WHERE postId = ? AND charId = ?', { id, player.charId }) then return false, NET_DOWN end
        end
        if changed and tonumber(author) ~= player.charId then tell(tonumber(author), 'Lifeinvader', ('@%s liked your post'):format(me.handle), { post = id }) end
        local _, n = db('scalar', 'SELECT COUNT(*) FROM phone_li_likes WHERE postId = ?', { id })
        return { likes = tonumber(n) or 0, liked = args.on == true }
    end)

    -- args = { id } -> { comments = { { id, author, text, time, mine } }, authors }
    cb('whip_phone:lifeinvader:comments', LIGHT, true, function(_, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'That post is gone' end
        local ok, rows = db('query', [[SELECT commentId, charId, text, UNIX_TIMESTAMP(createdAt) AS t FROM phone_li_comments
            WHERE postId = ? ORDER BY commentId LIMIT 100]], { id })
        if not ok then return false, NET_DOWN end
        local out, ids = {}, {}
        for i, r in ipairs(rows or {}) do
            out[i] = { id = tonumber(r.commentId), author = tonumber(r.charId), text = r.text, time = tonumber(r.t), mine = tonumber(r.charId) == player.charId }
            ids[tonumber(r.charId)] = true
        end
        return { comments = out, authors = cards(ids) }
    end)

    -- args = { id, text } -> the comment
    cb('whip_phone:lifeinvader:comment', WRITE, true, function(_, player, args, me)
        local id = math.tointeger(tonumber(args.id))
        local text = cleanText(args.text, 280)
        if not id then return false, 'That post is gone' end
        if not text or text == '' then return false, 'A comment is 1 to 280 characters' end
        local ok, author = db('scalar', 'SELECT charId FROM phone_li_posts WHERE postId = ?', { id })
        if not ok then return false, NET_DOWN end
        if not author then return false, 'That post is gone' end
        local okI, cid = db('insert', 'INSERT INTO phone_li_comments (postId, charId, text) VALUES (?, ?, ?)', { id, player.charId, text })
        if not okI or not cid then return false, NET_DOWN end
        if tonumber(author) ~= player.charId then tell(tonumber(author), ('@%s commented'):format(me.handle), text:sub(1, 80), { post = id }) end
        return { id = cid, author = player.charId, text = text, time = os.time(), mine = true }
    end)

    cb('whip_phone:lifeinvader:deleteComment', WRITE, true, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return true end
        local ok, author = db('scalar', 'SELECT charId FROM phone_li_comments WHERE commentId = ?', { id })
        if not ok then return false, NET_DOWN end
        if not author then return true end
        local dev = tonumber(author) ~= player.charId and exports.whip_core:HasDevTools(source)
        if tonumber(author) ~= player.charId and not dev then return false, 'Not your comment' end
        if not db('update', 'DELETE FROM phone_li_comments WHERE commentId = ?', { id }) then return false, NET_DOWN end
        if dev then exports.whip_core:LogActivity(source, 'lifeinvader_moderated', { detail = ('comment #%d of character %s'):format(id, tostring(author)) }) end
        return true
    end)

    -- args = { charId, on }
    cb('whip_phone:lifeinvader:follow', WRITE, true, function(_, player, args, me)
        local id = math.tointeger(tonumber(args.charId))
        if not id or id == player.charId then return false, 'You cannot follow that' end
        local a = accountOf(id)
        if not a then return false, 'No such account' end
        if args.on == true then
            local ok, n = db('update', 'INSERT IGNORE INTO phone_li_follows (charId, followsId) VALUES (?, ?)', { player.charId, id })
            if not ok then return false, NET_DOWN end
            if (tonumber(n) or 0) > 0 then tell(id, 'Lifeinvader', ('@%s follows you'):format(me.handle), { charId = player.charId }) end
        elseif not db('update', 'DELETE FROM phone_li_follows WHERE charId = ? AND followsId = ?', { player.charId, id }) then
            return false, NET_DOWN
        end
        return true
    end)

    -- args = { post = id } | { listing = id } -> { image }
    cb('whip_phone:lifeinvader:photo', LIGHT, true, function(_, _, args)
        local pid, lid = math.tointeger(tonumber(args.post)), math.tointeger(tonumber(args.listing))
        local ok, img
        if pid then ok, img = db('scalar', 'SELECT image FROM phone_li_posts WHERE postId = ?', { pid })
        elseif lid then ok, img = db('scalar', 'SELECT image FROM phone_li_listings WHERE listingId = ?', { lid })
        else return false, 'No such photo' end
        if not ok then return false, NET_DOWN end
        if not img then return false, 'That photo is gone' end
        return { image = img }
    end)

    -- -> the SIM's gallery thumbnails, for the photo picker
    cb('whip_phone:lifeinvader:photos', LIGHT, false, function(source, player)
        if PhoneTables.ok.phone_photos == false then return {} end
        local number = Sim.numberOf(source, player)
        if not number then return {} end
        local ok, rows = db('query', 'SELECT photoId AS id, thumb FROM phone_photos WHERE phoneNumber = ? ORDER BY photoId DESC LIMIT 60', { number })
        if not ok then return false, NET_DOWN end
        return rows or {}
    end)

    -- ------------------------------------------------------------ marketplace
    -- args = { q?, mine? } -> { listings, authors }  (open ones, newest first; LISTING_DAYS old at most)
    cb('whip_phone:lifeinvader:market', LIGHT, true, function(_, player, args)
        local q = cleanLine(args.q, 30) or ''
        local where, params = { 'createdAt > (NOW() - INTERVAL ? DAY)' }, { LISTING_DAYS }
        if args.mine == true then where[#where + 1] = 'charId = ?'; params[#params + 1] = player.charId
        else where[#where + 1] = 'sold = 0' end
        if q ~= '' then
            where[#where + 1] = '(title LIKE ? OR description LIKE ?)'
            local like = '%' .. q:gsub('[%%_\\]', '\\%0') .. '%'
            params[#params + 1] = like; params[#params + 1] = like
        end
        params[#params + 1] = 60
        local ok, rows = db('query', ('SELECT listingId, charId, title, price, description, phone, thumb, sold, UNIX_TIMESTAMP(createdAt) AS t FROM phone_li_listings WHERE %s ORDER BY listingId DESC LIMIT ?')
            :format(table.concat(where, ' AND ')), params)
        if not ok then return false, NET_DOWN end
        local out, ids = {}, {}
        for i, r in ipairs(rows or {}) do
            out[i] = { id = tonumber(r.listingId), seller = tonumber(r.charId), title = r.title, price = tonumber(r.price) or 0, description = r.description,
                       phone = r.phone, thumb = r.thumb, sold = tonumber(r.sold) == 1, time = tonumber(r.t), mine = tonumber(r.charId) == player.charId }
            ids[tonumber(r.charId)] = true
        end
        return { listings = out, authors = cards(ids) }
    end)

    -- args = { title, price, description, photo? } -> the listing (the seller's number is the SIM in the phone)
    cb('whip_phone:lifeinvader:list', POST, true, function(source, player, args)
        local title = cleanLine(args.title, 60)
        if not title or title == '' then return false, 'What are you selling? (60 characters at most)' end
        local price = math.tointeger(tonumber(args.price))
        if not price or price < 0 or price > 100000000 then return false, 'A price in dollars' end
        local desc = cleanText(args.description, 500)
        if not desc then return false, 'A description is 500 characters at most' end
        local okC, n = db('scalar', 'SELECT COUNT(*) FROM phone_li_listings WHERE charId = ? AND sold = 0 AND createdAt > (NOW() - INTERVAL ? DAY)', { player.charId, LISTING_DAYS })
        if not okC then return false, NET_DOWN end
        if (tonumber(n) or 0) >= MAX_LISTINGS then return false, ('You have %d listings up: take one down first'):format(MAX_LISTINGS) end
        local p
        if args.photo then
            local why
            p, why = galleryPhoto(source, player, args.photo)
            if not p then return false, why or 'That photo is gone' end
        end
        local phone = Sim.numberOf(source, player)
        local ok, id = db('insert', 'INSERT INTO phone_li_listings (charId, title, price, description, phone, thumb, image) VALUES (?, ?, ?, ?, ?, ?, ?)',
            { player.charId, title, price, desc, phone, p and p.thumb, p and p.image })
        if not ok or not id then return false, NET_DOWN end
        return { id = id, seller = player.charId, title = title, price = price, description = desc, phone = phone, thumb = p and p.thumb, sold = false, time = os.time(), mine = true }
    end)

    -- args = { id, sold? , remove? }: the seller marks it sold or takes it down (a developer may take it down)
    cb('whip_phone:lifeinvader:listing', WRITE, true, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return true end
        local ok, seller = db('scalar', 'SELECT charId FROM phone_li_listings WHERE listingId = ?', { id })
        if not ok then return false, NET_DOWN end
        if not seller then return true end
        local mine = tonumber(seller) == player.charId
        if args.remove == true then
            local dev = not mine and exports.whip_core:HasDevTools(source)
            if not mine and not dev then return false, 'Not your listing' end
            if not db('update', 'DELETE FROM phone_li_listings WHERE listingId = ?', { id }) then return false, NET_DOWN end
            if dev then exports.whip_core:LogActivity(source, 'lifeinvader_moderated', { detail = ('listing #%d of character %s'):format(id, tostring(seller)) }) end
            return true
        end
        if not mine then return false, 'Not your listing' end
        if not db('update', 'UPDATE phone_li_listings SET sold = ? WHERE listingId = ?', { args.sold == true and 1 or 0, id }) then return false, NET_DOWN end
        return true
    end)
end)
