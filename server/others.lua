-- whip_phone server: THE PHONE IN THE HAND, AS OTHERS SEE IT (prop mode, client/others.lua). The owner's game says
-- what its hand holds; this writes the player bag `whip_phone:hand` that everyone else's game draws from. The server
-- writes it because sv_stateBagStrictMode (convars/cfx.cfg) refuses a client's own bag writes.

local KEY = 'whip_phone:hand'

local function clear(src)
    if src and Player(src).state[KEY] ~= nil then Player(src).state:set(KEY, nil, true) end
end

Whip.register(function()
    exports.whip_core:SecureEvent('whip_phone:hand', {
        params = { { 's', 'enum', { 'none', 'closed', 'open', 'ear' } }, { 'a', 'string', 7, '' } },
        rateLimit = 200, burst = 5,
        whileDead = true,   -- a dead player's phone is put away: that 'none' must get through
    }, function(source, _, s, a)
        if s == 'none' then return clear(source) end
        a = s == 'open' and a:match('^#%x%x%x%x%x%x$') or nil
        Player(source).state:set(KEY, { s = s, a = a }, true)
    end)
end)

-- logging out (the session closes before the owner's 'none' can arrive) and whip_phone stopping clear it here
AddEventHandler('whip_core:player:logout', function(e) if type(e) == 'table' then clear(e.source) end end)
AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    for _, id in ipairs(GetPlayers()) do clear(tonumber(id)) end
end)
