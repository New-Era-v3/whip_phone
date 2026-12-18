# The Underground (whip_phone)

A hidden app on the phone: the city's criminal hub. It is **not on the home screen** until the character has access.
Everyone inside is an **alias** (e.g. `ghost_viper214`), never a name or a phone number.

| Tab | What it is |
|---|---|
| Jobs | Contracts **other resources** post (boosting, couriers, hits...). Accept tells the posting resource. |
| Market | The black market (`Config.Underground.market`). Paid in cash; the goods wait at a **dead drop** (`Config.Underground.drops`): the buyer gets a waypoint and a pickup prompt only they see. |
| Listings | Players sell to each other under their alias; buyers answer by message. |
| Chat | Rooms (`Config.Underground.channels`) and alias-to-alias messages. |
| More | **Sections other resources register** (racing, boosting, chop shops...). The phone draws them: no page of your own. |

Server: `server/underground.lua`. Page: `html/modules/underground/module.js`. Config: `Config.Underground` in `config.lua`.

## Access

- The item **`phone_ug_usb`** (Encrypted USB, a USB stick): used with a phone on you, the character is in for good (the stick is used up). Give it as loot, a reward, from an NPC...
- Or from your resource (server):

```lua
exports.whip_phone:UndergroundUnlock(source, true)          -- or { charId = 12 }; false takes access away
exports.whip_phone:HasUndergroundAccess(source)             -- true / false
exports.whip_phone:UndergroundAlias(source)                 -- 'ghost_viper214' / false
```

The app appears (or goes) on the phone at once. Every request is checked on the server: hiding the app is not the lock.

## Contracts (the Jobs tab)

```lua
local id = exports.whip_phone:UndergroundPostContract({
    title = 'Boost a Sultan RS',
    text = 'Clean, no scratches. Drop it at the docks.',
    reward = 6500,                 -- shown as $6,500 (or rewardText = 'Pink slip')
    tag = 'Boosting',              -- a small label
    minutes = 60,                  -- how long it stays up (optional)
    multi = false,                 -- true: many players may take it
    onAccept = function(source, contractId, charId)
        -- start your job for this player here
        return true                -- or 'a line to show them', or false, 'why not'
    end,
})
exports.whip_phone:UndergroundRemoveContract(id)
```

One player takes a contract (unless `multi`); it greys out for everyone else. Your contracts go when your resource stops.

## Sections (the More tab): racing, boosting, chopping...

You give a list of entries and handle their buttons; the phone draws them as cards.

```lua
exports.whip_phone:UndergroundRegisterSection({
    id = 'racing', label = 'Street Racing', text = 'Meets, buy-ins and pink slips',
    icon = '<svg ...>',            -- optional
    list = function(source)
        return {
            { id = 'r1', title = 'Vinewood Hills sprint', sub = '4 racers · 23:00', value = '$5,000 buy-in', tag = 'Sprint',
              actions = { { id = 'join', label = 'Join' } } },
        }
    end,
    action = function(source, entryId, actionId)
        -- e.g. join race entryId
        return 'You\'re in'        -- or true, or false, 'why not'
    end,
})
exports.whip_phone:UndergroundRefresh(nil, 'racing')   -- your list changed: open screens read it again (nil = everyone; or a source)
exports.whip_phone:UndergroundRemoveSection('racing')
```

`actions[].tone`: `'go'` (green, the default), `'ghost'` (grey) or `'danger'` (red). The same `id` again replaces your own section;
another resource's id is refused. Sections go when your resource stops.

## Telling a player something

```lua
exports.whip_phone:UndergroundNotify(source, 'Fixer', 'The car is at the docks. Bring it to the yard.')
```

A notification with the Underground's icon; tapping it opens the app.

## Tables

`phone_ug_access` (charId, alias), `phone_ug_messages`, `phone_ug_listings`, `phone_ug_orders` (paid orders; a drop's
pickup is added again when whip_phone restarts, until collected). Made on start (server/schema.lua PhoneTables).
