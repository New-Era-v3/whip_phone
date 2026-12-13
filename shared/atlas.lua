-- THE DUI ATLAS AND THE PROP'S SCREENS (plan 015). The page drawn on the phone in the hand (html/screen.html) is one
-- 2048 x 2600 browser; each screen of the prop takes its picture from a region of it. The same numbers are in
-- html/core/atlas.js (where the page lays its views out) and in tools/prop (the prop's screen UVs): a change goes in
-- all three, and the prop is rebuilt.
--
-- `screens` are the screen quads of the prop, measured from the built model (tools/prop/nerp_duo.blend, SCALE 1.15) in
-- the prop's own metres, at its rest pose (open flat): X across the open phone (the cover half at x < 0), Y the
-- thickness, Z along its length. The hinge is the Z axis; the cover half (inner_L and the cover screen) turns about it
-- by pi * (1 - fold) (fold 0 shut, 1 open, as the fold clip). `facing` is the side the screen shows on (-1: -Y, the
-- inner side; 1: +Y, the back) and `flipU` says the region's x runs against the model's X. client/prop.lua maps a point
-- on a screen to page px with these: px = px0 + u * pw, py = py0 + v * ph, v from the top (z1) down.

PhoneAtlas = {
    w = 2048, h = 2600,
    inner = { 0, 0, 2048, 1444 },
    seam = { 1016, 1032 },
    cover = { 0, 1444, 780, 1156 },
    screens = {
        innerL = { half = 'cover', x0 = -0.09361, x1 = 0.0, z0 = -0.06601, z1 = 0.06601, y = -0.00005, facing = -1,
                   px0 = 0, py0 = 0, pw = 1016, ph = 1444 },
        innerR = { half = 'main', x0 = 0.0, x1 = 0.09361, z0 = -0.06601, z1 = 0.06601, y = -0.00005, facing = -1,
                   px0 = 1032, py0 = 0, pw = 1016, ph = 1444 },
        cover  = { half = 'cover', x0 = -0.09338, x1 = -0.0046, z0 = -0.06578, z1 = 0.06578, y = 0.00534, facing = 1,
                   flipU = true, px0 = 0, py0 = 1444, pw = 780, ph = 1156 },
    },
}
