-- /phoneprop's server half (plan 015, client/prop_dev.lua). Developer tooling only; nothing a player uses.
--
-- 1. The relay: each debug line a developer's prop test prints in F8 is printed here too, so the results can be read
--    from the server log on a PC that keeps no client log. Developers only (dev tools and developer mode on,
--    whip_core's HasDevTools); anyone else is refused and nothing is printed. A test sends about forty lines in a few
--    seconds, so the limit lets a burst through and then one every 50 ms.
-- 2. phoneprop_remote <server id> <subcommand...>: the server console runs a player's /phoneprop for them (spawn at an
--    angle, pos, rot, live, pose, stock, off, sweep), so the prop can be tuned without the player typing. Plus
--    `shot <view> [name]`: a scripted camera on that player (close, pov, side, wide) and a screenshot of their game,
--    saved under tools/prop/shots/ in this resource. Console only: a player typing it is refused.

local MAX_LINE = 400
local SHOT_DIR = 'tools/prop/shots/'
local VIEWS = { close = true, pov = true, side = true, wide = true, back = true, fp = true }

-- base64 (the screenshot's data URL) to bytes
local B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
local B64_INDEX = {}
for i = 1, #B64 do B64_INDEX[B64:byte(i)] = i - 1 end

local function unbase64(s)
    s = s:gsub('[^%w%+/]', '')
    local out, n = {}, 0
    for i = 1, #s, 4 do
        local a, b, c, d = s:byte(i, i + 3)
        local v = (B64_INDEX[a] or 0) << 18 | (B64_INDEX[b] or 0) << 12 | (B64_INDEX[c or 65] or 0) << 6 | (B64_INDEX[d or 65] or 0)
        n = n + 1
        if d then
            out[n] = string.char(v >> 16 & 255, v >> 8 & 255, v & 255)
        elseif c then
            out[n] = string.char(v >> 16 & 255, v >> 8 & 255)
        else
            out[n] = string.char(v >> 16 & 255)
        end
    end
    return table.concat(out)
end

--- The camera, a wait for it to settle, the screenshot, the camera off. Runs in its own thread (the screenshot yields).
local function shot(target, view, name, width)
    TriggerClientEvent('whip_phone:propremote', target, { 'cam', view })
    Wait(2500)                                       -- the camera (or first person) settles in
    -- A single shot can be an old frame of the game view read again (seen 2026-12-12: shots of different views came
    -- back byte for byte the same, even after a thrown-away shot), so a burst is taken: four frames 400 ms apart in a
    -- 2 x 2 grid, from one game view kept open. The last frame (bottom right) is the one to judge.
    local data, why = exports.whip_core:RequestScreenshot(target, {
        format = 'jpg', quality = 0.9, width = width, frames = 4, every = 400,
    })
    TriggerClientEvent('whip_phone:propremote', target, { 'cam', 'off' })
    if not data then return print(('[whip_phone][propdbg] shot failed: %s'):format(tostring(why))) end
    local b64 = data:match('^data:[^,]*;base64,(.*)$')
    if not b64 then return print('[whip_phone][propdbg] shot failed: not a base64 data URL') end
    local bytes = unbase64(b64)
    local file = SHOT_DIR .. name .. '.jpg'
    local ok = SaveResourceFile(GetCurrentResourceName(), file, bytes, #bytes)
    print(('[whip_phone][propdbg] shot %s (%s): %s, %d bytes'):format(name, view, ok and file or 'NOT SAVED', #bytes))
end

--- phoneprop_remote's work: args = { server id, subcommand... }. Returns what it did, as a line for the log.
local function remote(args)
    if args[1] == 'players' then
        local list = {}
        for _, id in ipairs(GetPlayers()) do list[#list + 1] = ('%s=%s'):format(id, GetPlayerName(id)) end
        return 'players: ' .. (#list > 0 and table.concat(list, ', ') or 'none')
    end
    local target = tonumber(args[1])
    if not target or not GetPlayerName(target) then
        return 'usage: phoneprop_remote <server id> <subcommand...> (no such player)'
    end
    local rest = { table.unpack(args, 2) }
    if (rest[1] or ''):lower() == 'shot' then
        local view = (rest[2] or 'close'):lower()
        if not VIEWS[view] then return 'shot views: close, pov, side, wide, back, fp' end
        local name = (rest[3] or (view .. '_' .. os.date('%H%M%S'))):gsub('[^%w_%-]', '')
        -- the picture travels back slowly (a latent event): 960 wide a frame is plenty to judge a grip
        local width = math.max(160, math.min(1920, tonumber(rest[4]) or 960))
        CreateThread(function() shot(target, view, name, width) end)
        return ('shot %s (%s) asked of %d'):format(name, view, target)
    end
    TriggerClientEvent('whip_phone:propremote', target, rest)
    return ('sent to %d: /phoneprop %s'):format(target, table.concat(rest, ' '))
end

-- whip's dev gate lets the console and developers through; the source check narrows it to the console alone (a
-- developer's own game has /phoneprop; this one acts on another player's game and takes pictures of it)
Whip.command('phoneprop_remote', { dev = true, rateLimit = false }, function(source, args)
    if source ~= 0 then return end
    print('[whip_phone][propdbg] ' .. remote(args))
end)

-- The same, over HTTP from this PC (http://127.0.0.1:30120/whip_phone/remote?token=...&cmd=1+pos+0+0+0), so a tool
-- on the server's own machine can drive the tuning loop: txAdmin's web API has no way to type a console command.
-- Answers only 127.0.0.1 with the token written at each start to tools/prop/shots/.remote_token (a file only someone
-- on this PC can read). Development tooling: plan 015 phase 3 removes it with /phoneprop.
local TOKEN = (function()
    math.randomseed(os.time() ~ (GetGameTimer() << 8))
    local t = {}
    for i = 1, 32 do t[i] = ('%x'):format(math.random(0, 15)) end
    return table.concat(t)
end)()
SaveResourceFile(GetCurrentResourceName(), SHOT_DIR .. '.remote_token', TOKEN, #TOKEN)

local function unescape(s)
    return (s:gsub('+', ' '):gsub('%%(%x%x)', function(h) return string.char(tonumber(h, 16)) end))
end

SetHttpHandler(function(req, res)
    local path, query = (req.path or ''):match('^([^?]*)%??(.*)$')
    local ip = (req.address or ''):match('^%[?([%d%.]+)')
    local q = {}
    for k, v in query:gmatch('([^&=]+)=([^&]*)') do q[k] = unescape(v) end
    if path ~= '/remote' or ip ~= '127.0.0.1' or q.token ~= TOKEN or not q.cmd then
        res.writeHead(404)
        return res.send('')
    end
    local args = {}
    for w in q.cmd:gmatch('%S+') do args[#args + 1] = w end
    local line = remote(args)
    print('[whip_phone][propdbg] (http) ' .. line)
    res.writeHead(200, { ['Content-Type'] = 'text/plain' })
    res.send(line)
end)

Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:propdbg', {
        params = { { 'line', 'string', MAX_LINE, '' } },
        rateLimit = 50, burst = 60,
    }, function(source, _, line)
        if exports.whip_core:HasDevTools(source) ~= true then return false end
        -- colour codes are F8's; the log should read plainly
        print(('[whip_phone][propdbg] %d: %s'):format(source, (line:gsub('%^%d', ''))))
    end)
    -- txAdmin's restart leaves no "Started resource" line in the log: this one marks each start of whip_phone
    print('[whip_phone][propdbg] relay ready (whip_phone started)')
end)
