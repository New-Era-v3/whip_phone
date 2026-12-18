Config = {}

-- Open / close key. Players can rebind it (Settings > Key Bindings > FiveM > "Phone: open / close"). A new default
-- reaches only players who have not bound the key yet.
Config.OpenKey = 'F3'

-- Answer / decline a call ringing in, with the phone out or put away. Players can rebind them too ("Phone: answer a
-- call", "Phone: decline a call"). A new default reaches only players who have not bound the key yet.
Config.AnswerKey = 'Y'
Config.DeclineKey = 'U'

-- Folded phone height as a share of the screen height (the open tablet sizes itself to the screen).
Config.PhoneSize = 0.68

-- Built-in app modules, in html/modules/<id>/module.js. A module whose folder is deleted is simply skipped, and with
-- no modules at all the phone still works with an empty home screen. A new one also needs its own line in
-- fxmanifest.lua's files { } or players never receive it. Other resources add apps with
-- exports.whip_phone:RegisterModule (docs/MODULES.md).
-- The phone's clicks are GTA's own UI sounds. Sets: 'ifruit' (the story-mode phone, soft), 'web' (the phone's
-- browser taps), 'freemode' (GTA Online menus), 'pausemenu'. In game, /phonesounds <set> plays one to hear it.
Config.UiSounds = 'pausemenu'
-- This many metres in front of the camera they play, to make them quieter (0 = full loudness, higher = quieter).
Config.UiSoundDistance = 0

Config.Modules = { 'phone', 'messages', 'bank', 'settings', 'skillcheck', 'calculator', 'garage', 'camera', 'gallery', 'documents', 'lifeinvader', 'airdrop', 'emergency' }

-- Built-in apps only developers see: players with dev tools who turned developer mode on in /w. They come and go as
-- it is switched. Each also needs its own line in fxmanifest.lua's files { }.
--   skilltest   Skill Check Tester: plays any skill check (the ring or a phone game) at any level, with the numbers
--               changed for the test (they are never saved: config.lua stays as it is)
Config.DeveloperApps = { 'skilltest' }

-- The framework must answer the 'whip_phone:session' callback before the phone opens (refuse it for "no phone / no
-- SIM"). false lets the phone open without one (development).
Config.RequireSession = true

-- Status-bar clock: true = in-game time, false = the player's real clock.
Config.GameClock = true

-- whip_core BlockControls groups held while the phone has focus (walking stays free).
Config.BlockControls = { 'combat', 'look', 'vehicleCombat', 'weaponWheel', 'radio' }   -- radio: the mouse wheel and the station keys changed the car's radio while scrolling the phone (Nov 30)

-- What the player holds while the phone is out: an emote's /e name from whip_core's emote list
-- (whip_core/shared/emote_list.lua). The tablet one plays while the phone is unfolded. '' plays nothing.
-- A player already in an emote (sitting, leaning) is left as they are.
Config.Emotes = {
    phone  = 'trifold',      -- the tri-fold prop folded, held to read and type (whip_core emote_list)
    tablet = 'trifoldtab',   -- the same prop opened, held in both hands
}

-- Look and sound on a fresh phone; the player's own choices (Settings app) come back with the session. The layout is
-- not set here: it follows what the player uses (a controller or the mouse and keyboard) on its own.
--   wallpaper    dusk, aurora, ocean, sunset, berry, lagoon, citrus, neon, ember, glacier, orchid, midnight
--                (colourful gradients, made by the phone: html/core/wallpaper.js)
--   ringtone     marimba, classic, oldphone, digital, chimes, pulse, arcade, vibrate, silent
--   messageTone  note, tritone, ding, glass, pop, blip, knock, chord, vibrate, none   (a text arriving)
--   notifyTone   the same list                                                         (any other notification)
--   soundVolume  0 to 100 (the Settings app offers 25, 50, 75 and 100)
-- The sounds are made by the phone itself (html/core/sounds.js), no files. Each SIM keeps its own choices.
Config.Defaults = {
    wallpaper   = 'ls',        -- black with fine flowing lines (html/ls/wallpaper.svg; Royal's black is 'royal', WHIP's was 'dusk')
    ringtone    = 'royal',     -- Royal Phone's tones (html/royal/sounds; was marimba / note / ding)
    messageTone = 'royal',
    notifyTone  = 'royal',
    soundVolume = 75,
}

-- ---------------------------------------------------------------- numbers and SIM cards (Josh, 7 Oct 2026)
-- A number belongs to a character. A SIM card carries one: put it in any phone and you call and text as
-- that number, with its contacts and messages. A SIM bought in a shop gets a new number for its buyer;
-- one made for nobody (a stash, a reward) gets one for whoever first puts it in a phone.

-- New numbers start with one of these, then 7 random digits.
Config.NumberPrefixes = { '689', '041', '227', '869', '915' }

-- Seconds an unanswered call rings before it is missed.
Config.RingSeconds = 30
-- Group calls: how many people one call takes at most (the Add button on the call screen rings more in)
Config.GroupCallMax = 5

-- How many of a number's messages and calls the phone loads.
Config.MessageHistory = 300
Config.RecentCalls = 50

-- ---------------------------------------------------------------- the sound of a call (the voice system)
-- A call carries what each side says with their normal talk key; the people around them still hear them as
-- usual. The voice system plays it; the phone only says how it sounds (a recipe: a list of blocks — every block
-- and setting is listed in whip_voice/shared/sound_blocks.lua). Tune it by ear. whip_voice plays all of it.
Config.CallSound = {
    { 'band', low = 300, high = 3400 },          -- the telephone band: no lows, no highs
    { 'drive', k = 1.5 },                         -- a little codec grit
    { 'compress', threshold = -24, ratio = 4 },   -- even, like a phone line
    { 'noise', kind = 'pink', level = 0.008 },    -- a faint line hiss, only while they talk
    { 'gain', db = -2 },
}

-- How far a phone on speaker carries, in metres (1-30). The people near it hear the other side, and the
-- other side hears them, each within their own voice range of the phone.
Config.SpeakerRange = 8

-- What the phone shows, over everything, while no voice system (whip_voice) is running.
Config.VoiceDownText = 'Voice connection failed, is the voice resource started?'

-- ---------------------------------------------------------------- skill check games on the phone
-- whip's skill check can play one of these on the phone instead of the ring: the phone comes out unfolded to a
-- tablet, held to the game until it is over (no home, no folding, Back gives up). Pick one in the Director's Skill
-- Check card (Game), or from a script: exports.whip_core:SkillCheck(source, 'hard', { game = 'phone.reroute' }).
-- Every input is a single press, so a controller and a keyboard play the same game at the same difficulty.
--
-- A player with no phone is told this, and nothing starts. It is not a fail: they can try again with a phone.
Config.SkillGameNoPhone = 'You need a phone!'

-- Each game has three levels: easy, medium and hard. `seconds` is a level's clock (running out is a fail).
-- `enabled = false` takes a game out (the Director stops offering it). Times are in seconds unless they say Ms.
Config.SkillGames = {
    -- BRUTE FORCE: letters scroll through a reel; press as the reel's letter crosses the line to lock it.
    --   reels: how many · speed: letters a second · letters: on each reel · window: how close to the line counts
    --   (0.5 = half a letter) · missCost: seconds a miss costs · set: 'clear' (no lookalikes), 'mixed' or 'all' ·
    --   lookalikes: 8 and B, O and 0 right beside the real letter · bothWays: every other reel scrolls the other way
    bruteforce = {
        easy   = { reels = 4, speed = 3.2, letters = 12, window = 0.32, missCost = 2, set = 'clear', lookalikes = false, bothWays = false, seconds = 25 },
        medium = { reels = 6, speed = 4.4, letters = 16, window = 0.27, missCost = 3, set = 'mixed', lookalikes = false, bothWays = false, seconds = 32 },
        hard   = { reels = 8, speed = 5.6, letters = 20, window = 0.22, missCost = 4, set = 'all',   lookalikes = true,  bothWays = true,  seconds = 40 },
    },
    -- CODE RECALL: a code flashes one arrow at a time; enter it back. Each round is longer.
    --   rounds: the code's length each round · flashMs / gapMs: how long each arrow shows, and the pause after it ·
    --   mistakes: allowed (a mistake shows the code again) · newCode: a new code each round (otherwise it grows) ·
    --   lastBackwards: the last round is entered backwards
    coderecall = {
        easy   = { rounds = { 3, 4, 5 },    flashMs = 560, gapMs = 220, mistakes = 2, newCode = false, lastBackwards = false, seconds = 45 },
        medium = { rounds = { 4, 5, 6, 7 }, flashMs = 430, gapMs = 170, mistakes = 1, newCode = false, lastBackwards = false, seconds = 55 },
        hard   = { rounds = { 5, 6, 7, 8 }, flashMs = 330, gapMs = 130, mistakes = 0, newCode = true,  lastBackwards = true,  seconds = 60 },
    },
    -- FRAGMENT MATCH: slide each column until the middle line spells the code at the top, then check it.
    --   columns · letters: in each column · afterWrong: 'columns' (marks the wrong ones), 'count' (says how many) or
    --   'nothing' · lookalikes: beside the real one · wrongCost: seconds a wrong check costs
    fragmentmatch = {
        easy   = { columns = 4, letters = 6,  afterWrong = 'columns', lookalikes = false, wrongCost = 3, seconds = 40 },
        medium = { columns = 6, letters = 8,  afterWrong = 'count',   lookalikes = false, wrongCost = 4, seconds = 45 },
        hard   = { columns = 8, letters = 10, afterWrong = 'nothing', lookalikes = true,  wrongCost = 5, seconds = 50 },
    },
    -- OVERRIDE: arrows fall to a line; press each as it crosses. A press with nothing there is a miss too.
    --   lanes: 3 or 4 · arrows: how many · fallSeconds: top to line · windowMs: how early or late still counts ·
    --   gapMs: time between arrows, at least min and at most max · misses: allowed. Its clock is the track's length.
    override = {
        easy   = { lanes = 3, arrows = 14, fallSeconds = 1.9,  windowMs = 140, gapMs = { min = 620, max = 1000 }, misses = 4 },
        medium = { lanes = 4, arrows = 20, fallSeconds = 1.5,  windowMs = 110, gapMs = { min = 430, max = 760 },  misses = 3 },
        hard   = { lanes = 4, arrows = 26, fallSeconds = 1.15, windowMs = 85,  gapMs = { min = 300, max = 560 },  misses = 2 },
    },
    -- REROUTE: turn the tiles until a line of pipe runs from Power to Exit. Every grid can be solved.
    --   grid: 3 to 6 tiles a side · keepRight: share of the path's tiles already turned right (0-1) · decoys: how
    --   often each other tile is a straight, an elbow, a T or a dead end
    reroute = {
        easy   = { grid = 4, keepRight = 0.2,  decoys = { straight = 4, elbow = 5, tee = 1, dead = 0 }, seconds = 40 },
        medium = { grid = 5, keepRight = 0.15, decoys = { straight = 3, elbow = 5, tee = 2, dead = 1 }, seconds = 50 },
        hard   = { grid = 6, keepRight = 0.1,  decoys = { straight = 3, elbow = 4, tee = 3, dead = 2 }, seconds = 60 },
    },
    -- SAFE CRACK: turn the dial a notch at a time; the right number gives a heavy click. Set it, turn the other way.
    --   numbers: in the combination · hint: within how many notches the clicks get heavier (0 = the exact number
    --   only) · wrongCost: seconds a wrong number costs · wrongRestarts: a wrong number goes back to the first
    safecrack = {
        easy   = { numbers = 2, hint = 2, wrongCost = 3, wrongRestarts = false, seconds = 40 },
        medium = { numbers = 3, hint = 1, wrongCost = 4, wrongRestarts = false, seconds = 50 },
        hard   = { numbers = 4, hint = 0, wrongCost = 4, wrongRestarts = true,  seconds = 60 },
    },
    -- STABILISE: hold to push the needle up, let go and it falls; keep it in the band while the drill works.
    --   band: its size (share of the gauge) · bandSpeed: how fast it moves · drillSeconds: time in the band needed ·
    --   leaving: how fast the drill loses progress outside the band (0 = it only pauses) · overheatSeconds: in the red
    stabilise = {
        easy   = { band = 0.26, bandSpeed = 0.07, drillSeconds = 7,  leaving = 0,    overheatSeconds = 1.6, seconds = 25 },
        medium = { band = 0.2,  bandSpeed = 0.11, drillSeconds = 9,  leaving = 0.25, overheatSeconds = 1.3, seconds = 30 },
        hard   = { band = 0.14, bandSpeed = 0.16, drillSeconds = 11, leaving = 0.5,  overheatSeconds = 1.0, seconds = 36 },
    },
}

Config.Debug = false

-- Royal Phone's Camera + Gallery: photos are kept on the SIM. limit: most photos per SIM (the camera refuses more until
-- some are deleted); maxImage / maxThumb: the most characters a photo / its thumbnail may be (a 720 px webp is ~60-150k).
Config.Photos = { limit = 60, maxImage = 450000, maxThumb = 40000 }

-- Messages' group chats (server/groups.lua): people in one group (the maker too), groups one SIM may be in, and the
-- messages a group opens with.
Config.Groups = { maxMembers = 16, maxGroups = 30, history = 200 }

-- Documents (server/documents.lua): the longest text, documents one character may have, people one is shared with.
Config.Documents = { maxBody = 6000, maxDocs = 100, maxParties = 12 }

-- Lifeinvader (server/lifeinvader.lua): posts a page loads, marketplace listings one character may have up, and how
-- many days a listing stays up.
Config.Lifeinvader = { page = 30, maxListings = 10, listingDays = 14 }

-- UNDERGROUND (server/underground.lua, html/modules/underground): the hidden criminal hub. Not on the home screen until
-- the character has access: using the unlock item (an Encrypted USB stick, made by RegisterItem here) or another resource's
-- exports.whip_phone:UndergroundUnlock. Everyone inside is an alias, never a name or a number.
--   market    what the black market sells: { id, item (a whip_core item key), amount, label, price, note? }. Paid in
--             cash; the goods wait at a dead drop (one of `drops`, at random) that only the buyer sees.
--   drops     dead-drop spots (on pavement: these are GTA bus shelters' spots, from transit's stops)
--   channels  the chat rooms
--   Other resources add Contracts and their own sections (racing, boosting, chopping...): see the README, Underground.
Config.Underground = {
    unlockItem    = 'phone_ug_usb',   -- the Encrypted USB
    payMethod     = 'cash',
    page          = 50,          -- chat messages a room loads
    maxListings   = 5,           -- a character's listings up at once
    listingDays   = 7,
    dropReach     = 2.0,         -- metres from the drop the pickup prompt works
    channels      = {            -- the chat rooms: id, label, text (the topic, shown while a room is quiet)
        { id = 'general', label = 'General',    text = 'Anything goes' },
        { id = 'market',  label = 'Buy & Sell', text = 'Trades, deals and meets' },
        { id = 'crews',   label = 'Crews',      text = 'Find a crew, or fill yours' },
    },
    market = {
        { id = 'lockpick', item = 'lockpick',   amount = 3, label = 'Lockpicks (3)',      price = 450,  note = 'For locks that are not yours' },
        { id = 'ignition', item = 'hacked_vehicle_key', amount = 1, label = 'Ignition hacker', price = 1200, note = 'Starts a car with no key' },
        -- boosting's tools (resource boosting, server/tools.lua)
        { id = 'wirekit', item = 'boosting_wirekit', amount = 1, label = 'Wiring kit', price = 600, note = 'Hotwires a car (a few uses)' },
        { id = 'jammer', item = 'boosting_jammer', amount = 1, label = 'Signal jammer', price = 1500, note = 'Kills one tracker (B, A, S cars), from the passenger seat' },
        { id = 'armour',   item = 'armour',     amount = 1, label = 'Body armour',        price = 1800, note = 'No questions' },
        { id = 'bandage',  item = 'bandage',    amount = 5, label = 'Field bandages (5)', price = 300,  note = 'Off the books' },
        { id = 'duffle',   item = 'duffle_bag', amount = 1, label = 'Duffle bag',         price = 350,  note = 'Carries what you take' },
    },
    drops = {
        { label = 'Peaceful St & Vespucci Blvd',        at = vector3(-267.94, -824.38, 30.84) },
        { label = 'West Eclipse Blvd & Cougar Ave',     at = vector3(-1419.58, -89.64, 51.53) },
        { label = 'Popular St & Olympic Fwy',           at = vector3(810.36, -1352.39, 25.26) },
        { label = 'Magellan Ave & Aguja St',            at = vector3(-1170.84, -1474.19, 3.38) },
        { label = 'Hawick Ave & Boulevard Del Perro',   at = vector3(-504.90, 23.78, 43.77) },
        { label = "Adam's Apple Blvd & Strawberry Ave", at = vector3(257.09, -1118.58, 28.34) },
        { label = 'Popular St & Supply St',             at = vector3(788.60, -776.34, 25.34) },
        { label = 'Marathon Ave & Bay City Ave',        at = vector3(-1475.59, -634.90, 29.61) },
    },
}

-- 911 (server/emergency.lua, html/modules/emergency): a call goes to everyone ON DUTY at that service's job (whip_core
-- jobs: the 'services' resource makes police, ems and mechanic; /duty clocks on). They get a capsule with Respond (a
-- waypoint, and the caller is told) and a blip for `blipMinutes`; the app lists the open calls for whoever is on duty.
-- BILLS (the Bank app, server/bills.lua): who may bill people, while on duty at that job. The money goes to the job's
-- bank account, or to the city when the job has none. `max`: the biggest bill. `fine = true`: a fine, which cannot be
-- declined (only paid). `decline = false`: a bill that cannot be declined either. `label`: the name on the bill
-- (default: the job's own name). Other resources bill through exports.whip_phone:SendBill({ job, to, amount, reason, by }).
Config.Bills = {
    jobs = {
        police   = { label = 'LSPD', max = 100000, fine = true },
        ems      = { label = 'Los Santos EMS', max = 25000 },
        mechanic = { label = 'Road Service', max = 50000 },
    },
}

Config.Emergency = {
    cooldown    = 45,            -- seconds between one player's calls
    callMinutes = 10,            -- how long a call stays open
    blipMinutes = 5,
    -- PHONE TRACKING: on-duty people of this job with this job permission get a Track tab (a number -> where its phone is)
    track = { job = 'police', permission = 'phone_track', cooldown = 30, blipSeconds = 120 },
    services = {
        { id = 'police',   job = 'police',   label = 'Police',   text = 'Crime, danger, a threat' },
        { id = 'ems',      job = 'ems',      label = 'EMS',      text = 'Someone is hurt' },
        { id = 'mechanic', job = 'mechanic', label = 'Mechanic', text = 'A breakdown, a tow' },
    },
}
