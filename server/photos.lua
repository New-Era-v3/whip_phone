-- Camera + Gallery (Royal Phone's apps): photos the phone takes, kept on the SIM like its messages (someone else's SIM
-- in your phone shows their photos). The game takes the picture itself (whip_core's TakeScreenshot, client/camera.lua)
-- and hands it here; it is checked to be an image of a sane size and kept with a small thumbnail for the grid.
local LIGHT = { rateLimit = 250, burst = 8 }
local SAVE = { rateLimit = 1200, burst = 2 }
local WRITE = { rateLimit = 400, burst = 4 }

PhoneTables.add('phone_photos', [[CREATE TABLE IF NOT EXISTS `phone_photos` (
    `photoId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `phoneNumber` CHAR(10) NOT NULL,
    `thumb` MEDIUMTEXT NOT NULL,
    `image` MEDIUMTEXT NOT NULL,
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`photoId`),
    KEY `idx_phone` (`phoneNumber`, `photoId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
        if PhoneTables.ok.phone_photos == false then return false, 'Photos are not available on this server' end
        local number, why = Sim.numberOf(source, player)
        if not number then return false, why end
        return fn(source, player, number, type(args) == 'table' and args or {})
    end)
end

--- an image as a data URL (webp, jpeg or png, base64), at most `max` characters long; anything else is nil
local function image(v, max)
    if type(v) ~= 'string' or #v > max then return nil end
    local head = v:match('^data:image/[%a]+;base64,')
    if not head or not ({ ['data:image/webp;base64,'] = 1, ['data:image/jpeg;base64,'] = 1, ['data:image/png;base64,'] = 1 })[head] then return nil end
    if v:find('[^%w%+/=]', #head + 1) then return nil end
    return v
end

local P = Config.Photos or {}
local UPLOAD_S = 60
local uploads = {}   -- [source] = { token, number, at }: a photo on its way (camera:begin)
local LIMIT, MAX_IMAGE, MAX_THUMB = P.limit or 60, P.maxImage or 450000, P.maxThumb or 40000

Whip.register(function()
    cb('whip_phone:gallery:list', LIGHT, function(_, _, number)
        local ok, rows = PhoneDB.call('query', [[SELECT photoId AS id, thumb, UNIX_TIMESTAMP(createdAt) AS time
            FROM phone_photos WHERE phoneNumber = ? ORDER BY photoId DESC LIMIT ?]], { number, LIMIT })
        if not ok then return false, PhoneDB.NET_DOWN end
        return rows
    end)

    cb('whip_phone:gallery:photo', LIGHT, function(_, _, number, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'No such photo' end
        local ok, row = PhoneDB.call('single', 'SELECT image, UNIX_TIMESTAMP(createdAt) AS time FROM phone_photos WHERE photoId = ? AND phoneNumber = ?', { id, number })
        if not ok then return false, PhoneDB.NET_DOWN end
        if not row then return false, 'That photo is gone' end
        return { id = id, image = row.image, time = row.time }
    end)

    cb('whip_phone:gallery:delete', WRITE, function(_, _, number, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'No such photo' end
        local ok = PhoneDB.call('update', 'DELETE FROM phone_photos WHERE photoId = ? AND phoneNumber = ?', { id, number })
        if not ok then return false, PhoneDB.NET_DOWN end
        return true
    end)

    -- THE CAMERA'S SHOT, BIG (a photo is up to ~450 kB): a normal callback is one network message, and one that big
    -- never arrived (Nov 30). So it travels as whip_core's own screenshots do (TriggerLatentServerEvent, sent in pieces):
    -- the camera first asks here for a ticket (a callback: the player, their SIM, room in the gallery), then sends the
    -- photo with it on 'whip_phone:server:photoUpload'. A ticket is good once, for that player, for UPLOAD_S.
    cb('whip_phone:camera:begin', SAVE, function(source, _, number)
        local ok, n = PhoneDB.call('scalar', 'SELECT COUNT(*) FROM phone_photos WHERE phoneNumber = ?', { number })
        if not ok then return false, PhoneDB.NET_DOWN end
        if (tonumber(n) or 0) >= LIMIT then return false, ('The gallery is full (%d photos): delete some first'):format(LIMIT) end
        local token = ('%08x%08x'):format(math.random(0, 0x7fffffff), math.random(0, 0x7fffffff))
        uploads[source] = { token = token, number = number, at = os.time() }
        return { token = token }
    end)

    -- the camera's shot (client/camera.lua): the picture and its thumbnail, both made by the player's own game
    cb('whip_phone:camera:save', SAVE, function(source, _, number, args)
        local full, thumb = image(args.image, MAX_IMAGE), image(args.thumb, MAX_THUMB)
        if not full or not thumb then
            print(('^3[whip_phone] a photo was refused: image %s chars, thumb %s chars (max %d / %d, webp/jpeg/png data URLs)^7'):format(
                type(args.image) == 'string' and #args.image or type(args.image), type(args.thumb) == 'string' and #args.thumb or type(args.thumb), MAX_IMAGE, MAX_THUMB))
            return false, 'That picture could not be kept'
        end
        local ok, n = PhoneDB.call('scalar', 'SELECT COUNT(*) FROM phone_photos WHERE phoneNumber = ?', { number })
        if not ok then return false, PhoneDB.NET_DOWN end
        if (tonumber(n) or 0) >= LIMIT then return false, ('The gallery is full (%d photos): delete some first'):format(LIMIT) end
        local iok, id = PhoneDB.call('insert', 'INSERT INTO phone_photos (phoneNumber, thumb, image) VALUES (?, ?, ?)', { number, thumb, full })
        if not iok or not id then return false, PhoneDB.NET_DOWN end
        return { id = id, thumb = thumb, time = os.time() }
    end)
end)

--- keep one photo that came with its ticket (camera:begin), and tell the player's game how it went
local function keep(src, token, full, thumb)
    local t = uploads[src]
    uploads[src] = nil
    if not t or type(token) ~= 'string' or t.token ~= token or os.time() - t.at > UPLOAD_S then return false, 'The photo took too long, take it again' end
    full, thumb = image(full, MAX_IMAGE), image(thumb, MAX_THUMB)
    if not full or not thumb then return false, 'That picture could not be kept' end
    local iok, id = PhoneDB.call('insert', 'INSERT INTO phone_photos (phoneNumber, thumb, image) VALUES (?, ?, ?)', { t.number, thumb, full })
    if not iok or not id then return false, PhoneDB.NET_DOWN end
    return { id = id, thumb = thumb, time = os.time() }
end

-- the photo itself, sent in pieces (TriggerLatentServerEvent) with its ticket; the answer goes back to that game
Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:server:photoUpload', {
        rateLimit = 1200, burst = 2,
        params = { { 'token', 'key', 32 }, { 'image', 'any' }, { 'thumb', 'any' } },
    }, function(src, _, token, full, thumb)
        local ok, result, why = pcall(keep, src, token, full, thumb)
        if not ok then print(('^1[whip_phone] a photo upload failed: %s^7'):format(tostring(result))); result, why = false, 'That picture could not be kept' end
        if not result and why then print(('^3[whip_phone] photo from %s refused: %s^7'):format(src, why)) end
        TriggerClientEvent('whip_phone:client:photoSaved', src, token, result or false, why)
    end)
end)

-- A PHOTO, BIG, TO THE GALLERY (Nov 30): photos are kept at high quality now (up to ~440 kB), more than a callback's
-- one network message should carry; the gallery's game asks here (client/camera.lua PhoneLocal gallery:photo) and the
-- photo goes back in pieces (TriggerLatentClientEvent, as whip_core's own big pictures do), with the asker's token.
local SEND_BPS = 1000000
Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:server:photoGet', {
        rateLimit = 150, burst = 8,
        params = { { 'token', 'key', 32 }, { 'id', 'int', 1, 2147483647 } },
    }, function(src, player, token, id)
        local function answer(result, why) TriggerLatentClientEvent('whip_phone:client:photoGot', src, SEND_BPS, token, result or false, why) end
        if not PhoneDB.ready then return answer(false, 'The phone network is starting, try again') end
        if PhoneTables.ok.phone_photos == false then return answer(false, 'Photos are not available on this server') end
        local number, why = Sim.numberOf(src, player)
        if not number then return answer(false, why) end
        local ok, row = PhoneDB.call('single', 'SELECT image, UNIX_TIMESTAMP(createdAt) AS time FROM phone_photos WHERE photoId = ? AND phoneNumber = ?', { id, number })
        if not ok then return answer(false, PhoneDB.NET_DOWN) end
        if not row then return answer(false, 'That photo is gone') end
        answer({ id = id, image = row.image, time = row.time })
    end)
end)

-- THE SELFIE POSE'S PHONE (client/camera.lua poseOn / poseOff): while the selfie lens is on, the phone emote is put
-- down and the player holds the phone out in a clip of its own; this puts the same phone in the same hand as the
-- emote's (whip_core emote_list 'phone'), for everyone, and takes it away after. The model is ours, never the client's.
local SELFIE_PROP = { { model = 'prop_npc_phone_02', bone = 28422, offset = { 0.0, 0.0, 0.0 }, rot = { 0.0, 0.0, 0.0 } } }
Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:server:selfieProp', {
        rateLimit = 250, burst = 6,
        params = { { 'on', 'bool' } },
    }, function(src, _, on)
        if on then
            local ok, why = exports.whip_core:HoldProps(src, SELFIE_PROP, 'selfie')
            if not ok then print(('^3[whip_phone] selfie phone for %s: %s^7'):format(src, tostring(why))) end
        else
            exports.whip_core:DropHeldProps(src, 'selfie')
        end
    end)
end)

-- THE TRI-FOLD PROP'S STATE (client/prop.lua share): how far the phone is unfolded and the net id of its middle piece,
-- read by everyone nearby. Set here because servers with sv_stateBagStrictMode refuse a client's own state bag writes.
Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:server:triState', {
        rateLimit = 100, burst = 10,
        params = { { 'key', 'enum', { 'triFold', 'triMid' } }, { 'v', 'number', 0, 65535, 0 } },
    }, function(src, _, key, v)
        if key == 'triFold' then v = v >= 0.5 and 1.0 or 0.0 else v = v >= 1 and math.floor(v) or nil end
        Player(src).state:set(key, v, true)
    end)
end)

AddEventHandler('playerDropped', function() uploads[source] = nil end)
