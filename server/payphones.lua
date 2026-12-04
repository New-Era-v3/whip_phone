-- NERP LOCAL CHANGE (not upstream): payphones, for a player with no phone of their own (nerp_smallresources).
--
-- A payphone call rings the number like any call (Calls.dial), from the ONE service number every payphone shares
-- (Numbers.forService): calling it back rings out with "No answer", texts to it are never answered, and a player can
-- block it. The caller's side goes to the payphone's resource as the server event 'whip_phone:payphone:state'
-- (source, state, reason?): 'ringing', 'active', then one of 'ended', 'declined', 'missed', 'unavailable'. Being at
-- the payphone and paying for it are that resource's.

local STATE_EVENT = 'whip_phone:payphone:state'

--- Ring `number` from a payphone for the player `src`. Answers { callId, state = 'dialing' }, or false and why.
exports('PayphoneDial', function(src, number)
    src = tonumber(src)
    local player = src and exports.whip_core:GetPlayer(src)
    if not player then return false, 'Not loaded in' end
    if player.isDead then return false, 'You cannot do that right now' end
    if not PhoneDB.ready then return false, 'The phone network is starting, try again' end
    local me = PhoneDB.lore and Numbers.forService('payphone')
    if not me then return false, 'Payphones are out of service' end
    return Calls.dial(src, me, number, {
        notify = function(event, data)
            if event == 'state' then TriggerEvent(STATE_EVENT, src, data.state, data.reason) end
        end,
    })
end)

--- Hang up the payphone call `src` is on (ringing or answered). True when there was one.
exports('PayphoneHangUp', function(src, reason)
    return Calls.hangUpEndpoint(tonumber(src), type(reason) == 'string' and reason or 'Call ended')
end)
