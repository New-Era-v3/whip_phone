-- BILLS (Dec 1): someone on duty at a job (Config.Bills.jobs: a mechanic, a medic, an officer's fine) bills a person,
-- standing next to them or by their phone number. The bill waits in that person's Bank app (and rings their phone as a
-- capsule) until they pay it from one of their accounts, or decline it (where the job allows: a fine cannot be). Paid,
-- the money goes to the job's own bank account, or, for a job with none, to the city (whip_core BankSystemWithdraw,
-- "a fine, a fee, a bill"). The biller sees their sent bills and can cancel one not yet paid.
-- Other resources (an MDT, a mechanic's menu) bill through exports.whip_phone:SendBill (below).
local LIGHT = { rateLimit = 250, burst = 6 }
local WRITE = { rateLimit = 700, burst = 3 }

local B = Config.Bills or {}
local JOBS = B.jobs or {}
local HISTORY = 25

PhoneTables.add('phone_bills', [[CREATE TABLE IF NOT EXISTS `phone_bills` (
    `billId` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `job` VARCHAR(40) NOT NULL,
    `jobLabel` VARCHAR(80) NOT NULL,
    `fromCharId` INT UNSIGNED NULL,
    `toCharId` INT UNSIGNED NOT NULL,
    `amount` INT UNSIGNED NOT NULL,
    `reason` VARCHAR(140) NOT NULL,
    `fine` TINYINT(1) NOT NULL DEFAULT 0,
    `status` VARCHAR(10) NOT NULL DEFAULT 'open',
    `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `closedAt` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`billId`),
    KEY `idx_to` (`toCharId`, `status`, `billId`),
    KEY `idx_from` (`fromCharId`, `billId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]])

local RANK = { view = 1, deposit = 2, withdraw = 3, manager = 4, owner = 5 }

local function db(...) return PhoneDB.call(...) end
local function ready() return PhoneDB.ready and PhoneTables.ok.phone_bills ~= false end
local function money(n)
    local s = tostring(math.floor(math.abs(tonumber(n) or 0)))
    return '$' .. s:reverse():gsub('(%d%d%d)', '%1,'):reverse():gsub('^,', '')
end
local function clean(v, max)
    if type(v) ~= 'string' then return '' end
    v = v:gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #v > max then v = v:sub(1, max):gsub('[\192-\255][\128-\191]*$', '') end
    return v
end
local function secs(t) return math.floor(tonumber(t) or 0) end

--- the job's name as players see it (whip_core's), else the config's label, else its key
local function jobLabel(key)
    local j = exports.whip_core:GetJob(key)
    return (JOBS[key] and JOBS[key].label) or (j and j.name) or key
end
--- the jobs this player may bill from now: configured, and on duty there
local function billingJobs(src)
    local out = {}
    for key, cfg in pairs(JOBS) do
        if exports.whip_core:IsPlayerClockedOn(src, key) == true then
            out[#out + 1] = { key = key, label = jobLabel(key), max = cfg.max or 50000, fine = cfg.fine == true }
        end
    end
    table.sort(out, function(a, b) return a.label < b.label end)
    return out
end

local function billOut(r, side)
    return { id = tonumber(r.billId), job = r.job, from = r.jobLabel, amount = tonumber(r.amount), reason = r.reason,
             fine = tonumber(r.fine) == 1, status = r.status, time = secs(r.t), closed = r.c and secs(r.c) or nil,
             canDecline = side == 'to' and tonumber(r.fine) ~= 1 and not (JOBS[r.job] and JOBS[r.job].decline == false) or nil,
             to = side == 'from' and r.toName or nil }
end

local function push(charId, event, data)
    local src = charId and People.sourceOf(charId)
    if src and Sim.phoneOf(src) then TriggerClientEvent('whip_phone:client:push', src, 'bank', event, data or {}) end
    return src
end
local function notify(charId, n)
    local src = charId and People.sourceOf(charId)
    if src and Sim.phoneOf(src) then TriggerClientEvent('whip_phone:client:notify', src, n) end
end

--- write a bill and tell its payer. -> id, or false and why. `fromCharId` nil: a resource billed (SendBill).
local function create(job, fromCharId, toCharId, amount, reason)
    if not ready() then return false, 'Bills are not available right now' end
    local cfg = JOBS[job]
    if not cfg then return false, 'That job cannot send bills' end
    amount = math.tointeger(tonumber(amount))
    if not amount or amount < 1 then return false, 'Enter a whole number of dollars' end
    if amount > (cfg.max or 50000) then return false, ('A bill is %s at most'):format(money(cfg.max or 50000)) end
    reason = clean(reason, 140)
    if reason == '' then return false, 'Say what it is for' end
    if fromCharId and fromCharId == toCharId then return false, 'You cannot bill yourself' end
    local label = jobLabel(job)
    local ok, id = db('insert', 'INSERT INTO phone_bills (job, jobLabel, fromCharId, toCharId, amount, reason, fine) VALUES (?, ?, ?, ?, ?, ?, ?)',
        { job, label, fromCharId, toCharId, amount, reason, cfg.fine and 1 or 0 })
    if not ok or not id then return false, PhoneDB.NET_DOWN end
    push(toCharId, 'bill', { id = id, from = label, amount = amount, reason = reason, fine = cfg.fine == true,
        canDecline = not cfg.fine and cfg.decline ~= false or nil, status = 'open', time = os.time() })
    return id
end

--- whose character a target is: a player standing near (src), a typed character ID, or a phone number's owner
local function targetOf(args, viewer)
    if args.number ~= nil then
        local n = Numbers.clean(args.number)
        if not n then return false, 'A phone number is 10 digits' end
        local row = Numbers.get(n)
        if not row or not row.charId then return false, 'That number has no owner to bill' end
        return row.charId
    end
    local who, charId = People.picked(args, viewer)
    if not who then return false, charId end
    return charId
end

local function cb(name, schema, fn)
    exports.whip_core:SecureCallback('whip_phone:bank:' .. name, PhoneSchema(schema), function(source, player, args)
        if not player or not player.charId then return false, 'Your character is not loaded' end
        if not Sim.phoneOf(source) then return false, 'You need a phone' end
        if not ready() then return false, 'Bills are not available right now' end
        return fn(source, player, type(args) == 'table' and args or {})
    end)
end

Whip.register(function()
    -- -> { mine = { open first, then the latest closed }, sent = { ... }, jobs = { { key, label, max, fine } } }
    cb('bills', LIGHT, function(source, player)
        local ok, rows = db('query', [[SELECT billId, job, jobLabel, amount, reason, fine, status, UNIX_TIMESTAMP(createdAt) AS t, UNIX_TIMESTAMP(closedAt) AS c
            FROM phone_bills WHERE toCharId = ? ORDER BY (status = 'open') DESC, billId DESC LIMIT ?]], { player.charId, HISTORY })
        if not ok then return false, PhoneDB.NET_DOWN end
        local mine = {}
        for i, r in ipairs(rows or {}) do mine[i] = billOut(r, 'to') end
        local jobs = billingJobs(source)
        local sent = {}
        local sok, srows = db('query', [[SELECT billId, job, jobLabel, toCharId, amount, reason, fine, status, UNIX_TIMESTAMP(createdAt) AS t, UNIX_TIMESTAMP(closedAt) AS c
            FROM phone_bills WHERE fromCharId = ? ORDER BY billId DESC LIMIT ?]], { player.charId, HISTORY })
        if sok and srows and #srows > 0 then
            local ids = {}
            for i, r in ipairs(srows) do ids[i] = r.toCharId end
            -- named only where the name rule lets the biller see it (they stood by them, or it is shown): else "#id"
            local names = exports.whip_core:GetCharacterNames(ids) or {}
            for i, r in ipairs(srows) do
                r.toName = (exports.whip_core:CanSeePlayerName(source, { charId = r.toCharId }) ~= false and names[r.toCharId]) or ('Person #' .. r.toCharId)
                sent[i] = billOut(r, 'from')
            end
        end
        return { mine = mine, sent = sent, jobs = jobs }
    end)

    -- args = { job, src | charId | number, amount, reason } -> { id }
    cb('billSend', WRITE, function(source, player, args)
        local job = type(args.job) == 'string' and args.job or nil
        if not job or not JOBS[job] then return false, 'Pick the job you bill for' end
        if exports.whip_core:IsPlayerClockedOn(source, job) ~= true then return false, ('Go on duty at %s first'):format(jobLabel(job)) end
        local to, why = targetOf(args, source)
        if not to then return false, why or 'Pick who to bill' end
        local id, cwhy = create(job, player.charId, to, args.amount, args.reason)
        if not id then return false, cwhy end
        exports.whip_core:LogActivity(source, 'phone_bill', { detail = ('#%d %s %s to char %d: %s'):format(id, job, money(args.amount), to, clean(args.reason, 140)) })
        return { id = id }
    end)

    -- args = { id, from = accountId } -> true
    cb('billPay', WRITE, function(source, player, args)
        local id, from = math.tointeger(tonumber(args.id)), math.tointeger(tonumber(args.from))
        if not id then return false, 'No such bill' end
        if not from then return false, 'Pick the account to pay from' end
        local ok, r = db('single', 'SELECT * FROM phone_bills WHERE billId = ? AND toCharId = ?', { id, player.charId })
        if not ok then return false, PhoneDB.NET_DOWN end
        if not r then return false, 'No such bill' end
        if r.status ~= 'open' then return false, 'That bill is closed' end
        -- the account is theirs to spend from (the bank's own roles)
        local accs = exports.whip_core:GetCharacterBankAccounts(player.charId) or {}
        local acc
        for _, a in ipairs(accs) do if a.accountId == from then acc = a end end
        if not acc or (RANK[acc.role] or 0) < RANK.withdraw then return false, 'You cannot pay from that account' end
        -- claim it first, so a double tap cannot pay twice
        local cok, changed = db('update', "UPDATE phone_bills SET status = 'paying' WHERE billId = ? AND status = 'open'", { id })
        if not cok then return false, PhoneDB.NET_DOWN end
        if (tonumber(changed) or 0) < 1 then return false, 'That bill is closed' end
        local reason = ('%s bill: %s'):format(r.jobLabel, r.reason)
        local jobAccs = exports.whip_core:GetJobBankAccounts(r.job) or {}
        local to = jobAccs[1] and jobAccs[1].accountId
        local paid, why
        if to and to ~= from then paid, why = exports.whip_core:BankTransfer(from, to, tonumber(r.amount), source, { reason = reason })
        else paid, why = exports.whip_core:BankSystemWithdraw(from, tonumber(r.amount), { reason = reason }) end
        if not paid then
            db('update', "UPDATE phone_bills SET status = 'open' WHERE billId = ? AND status = 'paying'", { id })
            return false, why or 'The payment did not go through'
        end
        db('update', "UPDATE phone_bills SET status = 'paid', closedAt = CURRENT_TIMESTAMP WHERE billId = ?", { id })
        exports.whip_core:LogActivity(source, 'phone_bill_paid', { detail = ('#%d %s %s'):format(id, r.job, money(r.amount)) })
        notify(r.fromCharId, { app = 'bank', title = 'Bill paid', kind = 'success', text = ('%s · %s'):format(money(r.amount), r.reason) })
        push(r.fromCharId, 'billsChanged')
        return true
    end)

    -- args = { id } -> true: the payer turns it down (not a fine, not a job that says no)
    cb('billDecline', WRITE, function(_, player, args)
        local id = math.tointeger(tonumber(args.id))
        local ok, r = db('single', 'SELECT * FROM phone_bills WHERE billId = ? AND toCharId = ?', { id or -1, player.charId })
        if not ok then return false, PhoneDB.NET_DOWN end
        if not r or r.status ~= 'open' then return false, 'That bill is closed' end
        if tonumber(r.fine) == 1 or (JOBS[r.job] and JOBS[r.job].decline == false) then return false, 'This one has to be paid' end
        db('update', "UPDATE phone_bills SET status = 'declined', closedAt = CURRENT_TIMESTAMP WHERE billId = ? AND status = 'open'", { id })
        notify(r.fromCharId, { app = 'bank', title = 'Bill declined', kind = 'warning', text = ('%s · %s'):format(money(r.amount), r.reason) })
        push(r.fromCharId, 'billsChanged')
        return true
    end)

    -- args = { id } -> true: the biller takes back one not yet paid
    cb('billCancel', WRITE, function(_, player, args)
        local id = math.tointeger(tonumber(args.id))
        local ok, r = db('single', 'SELECT * FROM phone_bills WHERE billId = ? AND fromCharId = ?', { id or -1, player.charId })
        if not ok then return false, PhoneDB.NET_DOWN end
        if not r or r.status ~= 'open' then return false, 'That bill is closed' end
        db('update', "UPDATE phone_bills SET status = 'cancelled', closedAt = CURRENT_TIMESTAMP WHERE billId = ? AND status = 'open'", { id })
        push(r.toCharId, 'billGone', { id = id })
        return true
    end)
end)

--- FOR OTHER RESOURCES: bill someone from a job.
--- exports.whip_phone:SendBill({ job = 'mechanic', to = targetSource or { charId = n }, amount = 450,
---   reason = 'Tyre change', by = billerSource (optional: then they must be on duty there) })
--- -> billId, or false and why. The bill is the job's (Config.Bills.jobs): its max, fine and decline rules.
exports('SendBill', function(o)
    if type(o) ~= 'table' then return false, 'SendBill takes a table' end
    local toChar = type(o.to) == 'table' and tonumber(o.to.charId) or nil
    if not toChar and o.to then
        local p = exports.whip_core:GetPlayer(o.to)
        toChar = p and p.charId
    end
    if not toChar then return false, 'Who is billed?' end
    local fromChar
    if o.by then
        if exports.whip_core:IsPlayerClockedOn(o.by, o.job) ~= true then return false, 'The biller is not on duty there' end
        local p = exports.whip_core:GetPlayer(o.by)
        fromChar = p and p.charId
    end
    return create(o.job, fromChar, toChar, o.amount, o.reason)
end)
