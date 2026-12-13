-- whip_phone client: the skill check games and the Skill Check Tester, played on the phone. Moved out of
-- client/main.lua as it was (plan 015, phase 0), and loaded after it: the phone's own functions come through
-- PhoneClient (set at the end of client/main.lua).

-- ---------------------------------------------------------------- the skill check games (shared/skillgames.lua)
-- The client half of each: whip_core's skill check asks for one (SkillCheck with { game = 'phone.reroute' }, the
-- Director's Skill Check card) and this plays it on the phone. The server half checks they have a phone first.
for _, g in ipairs(PhoneSkillGames.list()) do
    Whip.skillCheckGame(g.id, {
        -- A client script's SkillCheck({ game }) asks here (the server's asks server/skillgames.lua): no phone, no
        -- game. From what this game already knows of the pockets: it must not wait.
        canStart = function()
            if (tonumber(Whip.core:GetItemCount('phone')) or 0) > 0 then return true end
            return false, Config.SkillGameNoPhone or 'You need a phone!'
        end,
        run = function(difficulty)
            local cfg = PhoneSkillGames.level(g.key, difficulty)
            if not cfg then return false, 'failed' end
            local result, why = PhoneClient.runApp('skillcheck', { game = g.key, level = difficulty, cfg = cfg, label = g.name, goal = g.goal })
            if not result then return false, (why == 'busy' and 'busy') or 'cancelled' end
            if result.passed == true then return true end
            return false, (result.why == 'cancelled' or result.why == 'timeout') and result.why or 'failed'
        end,
        cancel = function()
            if PhoneClient.heldApp() == 'skillcheck' then PhoneClient.letGo({ passed = false, why = 'cancelled' }) end
        end,
    })
end

-- ---------------------------------------------------------------- the Skill Check Tester (a developer app)
-- html/modules/skilltest asks the server (server/skilltest.lua checks it is a developer), and the server hands the
-- test here. TEST RUNS ONLY: it plays with the tester's numbers, never saved, and nothing hangs on
-- the answer, which goes back to the app as a push ('result').
--   The ring: it takes no focus (whip_core reads the hands through the game) and will not start over a screen that
--   has it, so the phone is put away first, and comes back out with the answer.
--   A phone game: it plays on the phone as any skill check does (held to it), and the tester is back when it ends.
local testing = false

local function testAnswer(t, passed, why, ms, reason)
    PhoneScreen.send({ type = 'push', module = 'skilltest', event = 'result', data = {
        game = t.game, level = t.level, passed = passed == true, why = passed ~= true and (why or 'failed') or nil,
        ms = tonumber(ms), reason = type(reason) == 'string' and reason or nil } })
end

RegisterNetEvent('whip_phone:client:skilltest', function(t)
    if type(t) ~= 'table' or type(t.settings) ~= 'table' then return end
    if testing or PhoneClient.heldApp() then return testAnswer(t, false, 'busy') end
    if not (PhoneClient.devOn() and Whip.core:HasDevTools() == true) then return testAnswer(t, false, 'not a developer') end
    testing = true
    CreateThread(function()
        if t.game == 'ring' then
            PhoneClient.closePhone()
            local started = GetGameTimer()
            local passed, why = Whip.core:SkillCheck({ level = t.settings })
            local ms = GetGameTimer() - started
            PhoneClient.openPhone('phone')
            testAnswer(t, passed, why, ms)
        else
            local g = PhoneSkillGames.info(t.game)
            if not g then
                testAnswer(t, false, 'no such game')
            else
                local result, why = PhoneClient.runApp('skillcheck', { game = g.key, level = t.level, cfg = t.settings, label = g.name, goal = g.goal })
                if result then testAnswer(t, result.passed, result.why, result.ms, result.reason)
                else testAnswer(t, false, why) end
            end
        end
        testing = false
    end)
end)
