fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'whip_phone'
author 'whip'
description 'The whip Duo phone: an NUI phone shell with no apps of its own. Every app is a module (html/modules or another resource).'
version '1.1.1'
whip_updates 'WHIPFX/whip_phone'   -- whip_core checks this repository's releases for a newer version

shared_scripts {
    '@whip_core/lib/satellite.lua',   -- first
    'config.lua',
    'shared/skillgames.lua',          -- the skill check games, their levels and timings
    'shared/atlas.lua',               -- the phone in the hand: its screen's page layout and the prop's screens (plan 015)
}

client_scripts {
    '@whip_core/client/dui_page.lua',   -- DuiPage: the browser drawn on the phone in the hand (prop mode, plan 015)
    'client/screen.lua',       -- PhoneScreen, the one way to the page (plan 015)
    'client/main.lua',
    'client/skillgames.lua',   -- the skill check games and the Skill Check Tester (PhoneClient, from main.lua)
    'client/assets.lua',       -- files for the fold animation's picture of the screen
    'client/prop.lua',         -- prop mode (plan 015): the phone in the hand and its screen's browser
    'client/prop_anim.lua',    -- prop mode: the phone's own ped clips, the hinge following the left hand
    'client/prop_input.lua',   -- prop mode: the mouse ray-cast onto the screen, the keys handed to it
    'client/prop_focus.lua',   -- prop mode: the focus camera and controls, driving, out and away
    'client/pocket.lua',       -- prop mode: the pocketed phone's toasts and sounds on the NUI page (plan 015 phase 4)
    'client/prop_call.lua',    -- prop mode: the phone to the ear on a call
    'client/others.lua',       -- prop mode: everyone else's phone (a local nerp_duo), from a small player state bag
    'client/prop_dev.lua',     -- /phoneprop: a developer's test of the Duo prop in the hand (plan 015)
    'client/hand.lua',         -- exports GetHandProp / SetHandFocus: the Duo in the hand for other resources (plan 015 phase 7)
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    '@whip_core/server/db_guard.lua',   -- right after MySQL.lua: a database that stops answering gives an error
    'server/numbers.lua',     -- phone numbers and who owns them
    'server/schema.lua',      -- the tables, made and brought up to date on start
    'server/sim.lua',         -- which phone and which SIM a player is using
    'server/items.lua',       -- the phone and SIM card items
    'server/main.lua',        -- exports: Notify, Push, Open, Close, SetSession, ReloadCache
    'server/others.lua',      -- prop mode: the hand-held phone's player bag, written for the owner (client/others.lua)
    'server/contract.lua',    -- the phone's data: session, settings, contacts, messages, the SIM page
    'server/calls.lua',       -- calls and Recents
    'server/payphones.lua',   -- NERP: payphone calls for nerp_smallresources (Calls.dial, a service number)
    'server/blocks.lua',      -- the block list: numbers a SIM gets no texts or calls from
    'server/lore.lua',        -- lore characters' numbers and the Director's Lore cards
    'server/card.lua',        -- a player's own contact card (Settings > My card)
    'server/people.lua',      -- who is on and who is near
    'server/bank.lua',        -- the Bank app
    'server/business.lua',    -- the Business app
    'server/skillgames.lua',  -- the skill check games, given to whip_core
    'server/skilltest.lua',   -- the Skill Check Tester (developers only)
    'server/prop_dev.lua',    -- /phoneprop's debug lines, printed in the server log (developers only, plan 015)
}

-- stream_enhanced/: the Duo in the hand (plan 015). nerp_duo is what everyone sees; nerp_duo_live is the owner's own,
-- whose screen textures the phone's browser replaces. A streamed .ytyp loads by name: no stream file goes in files {}.
-- nerp_duo_prop.ycd (the hinge's fold clip) and nerp_duo_anims.ycd (the ped's phone clips) load by name with
-- RequestAnimDict; nerp_duo_live.ytd (the live screens' textures, swapped for the browser's) by name too. tools/prop/
-- rebuilds them all.
data_file 'DLC_ITYP_REQUEST' 'stream_enhanced/nerp_duo.ytyp'

ui_page 'html/index.html'
nui_callback_strict_mode 'true'

files {
    'html/index.html',
    'html/screen.html',   -- the page drawn on the phone in the hand (Config.PhoneMode 'prop', plan 015)
    'html/core/*.js',
    'html/fonts/inter-latin-wght-normal.woff2',   -- Inter (SIL OFL 1.1, html/fonts/Inter-OFL.txt): the phone's UI face
    'html/fonts/bebas-neue-latin-400-normal.woff2',   -- Bebas Neue (SIL OFL 1.1, html/fonts/BebasNeue-OFL.txt): the lock clock
    -- the built-in apps (Config.Modules), one line per app folder
    'html/modules/phone/module.js',
    'html/modules/messages/module.js',
    'html/modules/bank/module.js',
    'html/modules/business/module.js',
    'html/modules/settings/module.js',
    'html/modules/skillcheck/module.js',   -- hidden: the skill check games
    'html/modules/skilltest/module.js',    -- a developer app (Config.DeveloperApps): the Skill Check Tester
    'html/vendor/three/three.module.min.js',
    'html/vendor/three/addons/loaders/GLTFLoader.js',
    'html/vendor/three/addons/environments/RoomEnvironment.js',
    'html/vendor/three/addons/utils/BufferGeometryUtils.js',
    'html/img/items/*.webp',  -- the phone and SIM card in the inventory
}

dependency 'whip_core'
whip_requires '1.0'   -- the whip_core it is built for: the setup report flags an older one
dependency 'oxmysql'
