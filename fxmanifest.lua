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
}

client_scripts {
    'client/main.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    '@whip_core/server/db_guard.lua',   -- right after MySQL.lua: a database that stops answering gives an error
    'server/numbers.lua',     -- phone numbers and who owns them
    'server/schema.lua',      -- the tables, made and brought up to date on start
    'server/sim.lua',         -- which phone and which SIM a player is using
    'server/items.lua',       -- the phone and SIM card items
    'server/main.lua',        -- exports: Notify, Push, Open, Close, SetSession, ReloadCache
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
}

ui_page 'html/index.html'
nui_callback_strict_mode 'true'

files {
    'html/index.html',
    'html/core/*.js',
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
