-- Garage (Royal Phone's app): the character's own cars from whip_core, where each one is, its condition, and Track
-- (a waypoint to it). Character-scoped like Bank: whoever holds the phone sees their own cars, whatever SIM is in it.
local LIGHT = { rateLimit = 500, burst = 4 }
local TRACK = { rateLimit = 1000, burst = 2 }

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback(name, PhoneSchema(schema), function(source, player, args)
        return fn(source, player, type(args) == 'table' and args or {})
    end)
end

local function trim(s) return (tostring(s or ''):gsub('^%s+', ''):gsub('%s+$', '')) end
local function pct(v, scale)
    v = tonumber(v)
    if not v then return nil end
    return math.max(0, math.min(100, math.floor(v / (scale or 1) + 0.5)))
end

--- Where a car is, in words, and the spot to send a waypoint to (nil: nowhere to go).
local function whereOf(v)
    if v.state == 'out' then
        return 'Out on the street', v.coords
    end
    local g = v.garage and exports.whip_core:GetGarage(v.garage)
    if v.state == 'impounded' then return 'Impounded', g and vector3(g.x, g.y, g.z) or nil end
    if g then return g.name or 'Garage', (g.x and g.x ~= 0) and vector3(g.x, g.y, g.z) or nil end
    return 'In a garage', nil
end

Whip.register(function()
    cb('whip_phone:garage:list', LIGHT, function(source)
        local out = {}
        for _, v in ipairs(exports.whip_core:GetVehiclesOf(source) or {}) do
            local where, at = whereOf(v)
            local stats = type(v.stats) == 'table' and v.stats or {}
            out[#out + 1] = {
                id = v.vehicleId,
                name = v.displayName or tostring(v.model or 'Vehicle'):upper(),
                model = v.model,
                plate = trim(v.plate),
                state = v.state,
                where = where,
                trackable = at ~= nil,
                locked = v.locked == true,
                image = v.model and exports.whip_core:GetVehicleImage(v.model) or nil,
                fuel = pct(stats.fuel),
                engine = pct(stats.engineHealth, 10),
                body = pct(stats.bodyHealth, 10),
            }
        end
        table.sort(out, function(a, b)
            if a.name ~= b.name then return a.name < b.name end
            return a.plate < b.plate
        end)
        return out
    end)

    -- A waypoint to one of their cars: out on the street, its last known spot; garaged or impounded, the garage.
    cb('whip_phone:garage:track', TRACK, function(source, player, args)
        local id = math.tointeger(tonumber(args.id))
        if not id then return false, 'Pick a car' end
        local v = exports.whip_core:GetVehicle(id)
        if not v or not v.owner or v.owner.charId ~= player.charId then return false, 'That is not your car' end
        local where, at = whereOf(v)
        if not at then return false, 'Its location is unknown' end
        local ok, why = exports.whip_core:SetPlayerWaypoint(source, at)
        if not ok then return false, why or 'No waypoint could be set' end
        return { where = where }
    end)
end)
