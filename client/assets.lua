-- whip_phone client: files for the fold animation's picture of the screen. Moved out of client/main.lua as it was
-- (plan 015, phase 0).

-- The fold animation photographs the screen, and that picture can't load files: images and fonts in apps are copied
-- in as data: URLs. A file in another resource may not be fetchable from this page (cross-origin), so the page asks
-- here: https://cfx-nui-<resource>/<path> (or nui://) -> LoadResourceFile -> base64. Images and fonts only, <= 3 MB.
local ASSET_TYPES = {
    png = 'image/png', jpg = 'image/jpeg', jpeg = 'image/jpeg', gif = 'image/gif', webp = 'image/webp', svg = 'image/svg+xml',
    avif = 'image/avif', woff2 = 'font/woff2', woff = 'font/woff', ttf = 'font/ttf', otf = 'font/otf',
}
local B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
local PAIR = {}                      -- 12 bits -> 2 base64 characters
for i = 0, 4095 do
    local hi, lo = (i >> 6) + 1, (i & 63) + 1
    PAIR[i] = B64:sub(hi, hi) .. B64:sub(lo, lo)
end
local function base64(s)
    local out, n, k = {}, #s, 0
    local full = n - n % 3
    for i = 1, full, 3 do
        local a, b, c = s:byte(i, i + 2)
        local v = (a << 16) | (b << 8) | c
        k = k + 1; out[k] = PAIR[v >> 12] .. PAIR[v & 4095]
        if k % 20000 == 0 then Wait(0) end                       -- big files: spread over frames
    end
    if n - full == 1 then
        k = k + 1; out[k] = PAIR[s:byte(n) << 4] .. '=='
    elseif n - full == 2 then
        local v = (s:byte(n - 1) << 16) | (s:byte(n) << 8)
        local c = ((v >> 6) & 63) + 1
        k = k + 1; out[k] = PAIR[v >> 12] .. B64:sub(c, c) .. '='
    end
    return table.concat(out)
end
RegisterNUICallback('asset', function(data, cb)
    local url = type(data) == 'table' and type(data.url) == 'string' and data.url or ''
    local res, path = url:match('^https://cfx%-nui%-([^/]+)/([^?#]+)')
    if not res then res, path = url:match('^nui://([^/]+)/([^?#]+)') end
    if not res then return cb({}) end
    path = path:gsub('%%(%x%x)', function(h) return string.char(tonumber(h, 16)) end)
    local mime = ASSET_TYPES[(path:match('%.(%w+)$') or ''):lower()]
    if not mime or path:find('..', 1, true) or GetResourceState(res) ~= 'started' then return cb({}) end
    CreateThread(function()
        local raw = LoadResourceFile(res, path)
        if not raw or #raw == 0 or #raw > 3 * 1024 * 1024 then return cb({}) end
        cb({ data = ('data:%s;base64,%s'):format(mime, base64(raw)) })
    end)
end)
