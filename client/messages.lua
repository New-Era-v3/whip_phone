-- Messages' location sharing, answered by the player's own game (PhoneLocal, client/main.lua): the street the
-- player is on, to name a shared location (the server reads where they are itself), and a waypoint to one tapped.
PhoneLocal = PhoneLocal or {}

PhoneLocal['whip_phone:messages:here'] = function()
    local c = GetEntityCoords(PlayerPedId())
    local s1, s2 = GetStreetNameAtCoord(c.x, c.y, c.z)
    local street, cross = GetStreetNameFromHashKey(s1), s2 ~= 0 and GetStreetNameFromHashKey(s2) or ''
    local zone = GetLabelText(GetNameOfZone(c.x, c.y, c.z))
    local label = street
    if cross ~= '' then label = street .. ' & ' .. cross end
    if zone and zone ~= '' and zone ~= 'NULL' then label = label .. ', ' .. zone end
    return { label = label:sub(1, 80) }
end

PhoneLocal['whip_phone:messages:waypoint'] = function(args)
    local x, y = tonumber(args and args.x), tonumber(args and args.y)
    if not x or not y or math.abs(x) > 10000 or math.abs(y) > 10000 then return false, 'That place is off the map' end
    SetNewWaypoint(x + 0.0, y + 0.0)
    return true
end

-- the Underground's dead drops (html/modules/underground): the same waypoint
PhoneLocal['whip_phone:underground:waypoint'] = PhoneLocal['whip_phone:messages:waypoint']

-- 911 (html/modules/emergency): the street the caller is on, as words for the dispatch (the server has the place)
PhoneLocal['whip_phone:emergency:here'] = PhoneLocal['whip_phone:messages:here']
PhoneLocal['whip_phone:emergency:waypoint'] = PhoneLocal['whip_phone:messages:waypoint']

-- VOICE NOTES (Dec 1): the recording travels in pieces (server/groups.lua voiceUpload / voiceGet), as photos do.
-- The page asks 'whip_phone:messages:voiceUpload' { audio } -> { token }, then sends the message naming the token;
-- and 'whip_phone:messages:voice' { id } -> { audio } to play one.
local vWait, vGet, vN = {}, {}, 0
local function vToken() vN = vN + 1 return ('v%d_%d'):format(vN, GetGameTimer()) end
RegisterNetEvent('whip_phone:client:voiceUploaded', function(token, ok, why)
    local p = vWait[token]
    if p then vWait[token] = nil; p:resolve({ ok, why }) end
end)
RegisterNetEvent('whip_phone:client:voiceGot', function(token, result, why)
    local p = vGet[token]
    if p then vGet[token] = nil; p:resolve({ result, why }) end
end)
PhoneLocal['whip_phone:messages:voiceUpload'] = function(args)
    if type(args) ~= 'table' or type(args.audio) ~= 'string' then return false, 'No recording' end
    local token, p = vToken(), promise.new()
    vWait[token] = p
    SetTimeout(30000, function() if vWait[token] then vWait[token] = nil; p:resolve({ false, 'The recording took too long to send' }) end end)
    TriggerLatentServerEvent('whip_phone:server:voiceUpload', 200000, token, args.audio)
    local r = Citizen.Await(p)
    if not r[1] then return false, r[2] or 'The recording was not sent' end
    return { token = token }
end
PhoneLocal['whip_phone:messages:voice'] = function(args)
    local id = math.tointeger(tonumber(type(args) == 'table' and args.id or nil))
    if not id or id < 1 then return false, 'No such recording' end
    local token, p = vToken(), promise.new()
    vGet[token] = p
    SetTimeout(30000, function() if vGet[token] then vGet[token] = nil; p:resolve({ false, 'The recording took too long to load' }) end end)
    TriggerServerEvent('whip_phone:server:voiceGet', token, id)
    local r = Citizen.Await(p)
    if not r[1] then return false, r[2] or 'That recording could not be played' end
    return r[1]
end
