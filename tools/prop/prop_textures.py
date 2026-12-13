"""The Duo prop's textures, painted and written as DDS files with numpy only (build_prop.py imports this).

Sollumz embeds a texture only from a .dds file, and this PC has no texconv, so the files are encoded here: DXT1 (BC1),
with a full mip chain, which is what GTA's own small props use. Three kinds:

- solid colours for the body (the FINISH table of html/core/duo.js, baked),
- the static screen atlas of nerp_duo: the lock wallpaper (html/core/wallpaper.js PALETTES) laid out on the DUI atlas,
- a black placeholder for nerp_duo_live (the phone's browser replaces it in game).
"""
import struct

import numpy as np

# The DUI atlas (plan 015, phase 1 step 2.6; mirrored later in html/core/atlas.js and shared/atlas.lua), in atlas px.
ATLAS_W, ATLAS_H = 2048, 2600
INNER = (0, 0, 2048, 1444)            # x, y, w, h: the open tablet's two inner screens
SEAM = (1016, 1032)                   # the gap under the hinge: inner_L ends at 1016, inner_R starts at 1032
COVER = (0, 1444, 780, 1156)          # the cover screen

# The inner display's world aspect, as wallpaper.js has it (width / height of both inner screens together).
INNER_ASPECT = 0.1628 / 0.1148
# Where the cover screen sits in the wallpaper's world (wallpaper.js PANEL.phone): x, y, w, h with the inner display
# 1 high and centred on 0. Shut, the cover shows the right half of the same picture.
COVER_PANEL = (0.004 / 0.1148, -0.0572 / 0.1148, 0.0772 / 0.1148, 0.1144 / 0.1148)

# wallpaper.js PALETTES (the ones a prop may bake). Copied, not parsed, so a JS change does not break the build.
PALETTES = {
    'newera': {
        'base': (170, [(0, '#07080b'), (0.55, '#14161a'), (1, '#2e2208')]),
        'glows': [(0.78, 0.84, 0.4, '#d4a017', 0.7), (0.2, 0.3, 0.32, '#8a6212', 0.5), (0.62, 0.16, 0.24, '#f5c542', 0.28)],
        'float': [(0.7, 0.62, 0.16, '#fff3b0', 0.14)],
    },
    'desert': {
        'base': (180, [(0, '#8fa9c0'), (0.3, '#b9c3c8'), (0.47, '#e2c7a4'), (0.55, '#c9a77c'), (0.75, '#a88c64'), (1, '#7c6848')]),
        'glows': [(0.7, 0.46, 0.4, '#f3b483', 0.55), (0.25, 0.5, 0.3, '#d99a76', 0.35), (0.5, 0.08, 0.5, '#a9c4dc', 0.5), (0.6, 0.85, 0.36, '#6f6a45', 0.35)],
        'float': [(0.72, 0.8, 0.18, '#8a7a50', 0.22)],
    },
}
# wallpaper.js GLOW_STOPS: a glow's strength from its middle (0) to its edge (1).
GLOW_STOPS = ([0, 0.2, 0.4, 0.6, 0.8, 1], [1, 0.92, 0.71, 0.41, 0.13, 0])


def hex_rgb(h):
    n = int(h[1:], 16)
    return np.array([(n >> 16) & 255, (n >> 8) & 255, n & 255], dtype=np.float64) / 255.0


# ---- painting -------------------------------------------------------------------------------------------------------

def paint_wallpaper(name, lx, ly):
    """The wallpaper's colour at layer coordinates lx, ly (0..1 of the layer, y down), as wallpaper.js draws it:
    the linear base gradient, then each glow (and the near layer's faint glows) laid over it."""
    pal = PALETTES[name]
    W, H = 1.0, 1.0 / INNER_ASPECT        # the layer in units of its width, like LAYER_W x LAYER_H
    x, y = lx * W, ly * H
    angle, stops = pal['base']
    t = np.radians(angle)
    dx, dy = np.sin(t), -np.cos(t)
    half = (abs(W * dx) + abs(H * dy)) / 2
    x0, y0 = W / 2 - dx * half, H / 2 - dy * half
    length = 2 * half
    p = np.clip(((x - x0) * dx + (y - y0) * dy) / length, 0, 1)
    offs = [s[0] for s in stops]
    cols = np.array([hex_rgb(s[1]) for s in stops])
    rgb = np.stack([np.interp(p, offs, cols[:, c]) for c in range(3)], axis=-1)
    for gx, gy, r, col, a in pal['glows'] + pal.get('float', []):
        d = np.sqrt((x - gx * W) ** 2 + (y - gy * H) ** 2) / (r * W)
        k = np.interp(d, GLOW_STOPS[0], GLOW_STOPS[1]) * a
        rgb = rgb * (1 - k[..., None]) + hex_rgb(col) * k[..., None]
    return rgb


def screen_atlas(name, width, height):
    """The static screen texture of nerp_duo: the atlas at width x height, the wallpaper on the inner region (both
    screens, the seam left black) and on the cover region (the cover's crop of the same picture). Rows top-down."""
    sx, sy = width / ATLAS_W, height / ATLAS_H
    img = np.zeros((height, width, 3), dtype=np.float64)
    # Inner: the whole layer across both screens.
    ix, iy, iw, ih = [int(round(v)) for v in (INNER[0] * sx, INNER[1] * sy, INNER[2] * sx, INNER[3] * sy)]
    yy, xx = np.mgrid[0:ih, 0:iw]
    img[iy:iy + ih, ix:ix + iw] = paint_wallpaper(name, (xx + 0.5) / iw, (yy + 0.5) / ih)
    s0, s1 = int(round(SEAM[0] * sx)), int(round(SEAM[1] * sx))
    img[iy:iy + ih, s0:s1] = 0
    # Cover: its panel in the wallpaper's world, mapped back to layer coordinates.
    cx, cy, cw, ch = [int(round(v)) for v in (COVER[0] * sx, COVER[1] * sy, COVER[2] * sx, COVER[3] * sy)]
    yy, xx = np.mgrid[0:ch, 0:cw]
    px, py, pw, ph = COVER_PANEL
    wx = px + (xx + 0.5) / cw * pw
    wy = py + (yy + 0.5) / ch * ph
    img[cy:cy + ch, cx:cx + cw] = paint_wallpaper(name, (wx + INNER_ASPECT / 2) / INNER_ASPECT, wy + 0.5)
    # A faint grain, as wallpaper.js adds: DXT1 keeps only 5-6 bits per channel, and on a dark gradient that shows as
    # rings. The grain spreads each block's colours so the encoder's in-between shades break the rings up.
    grain = np.random.default_rng(1337).uniform(-1, 1, img.shape[:2])[..., None] * (4.0 / 255)
    return np.clip(img + grain * (img.sum(axis=-1, keepdims=True) > 0), 0, 1)


def solid(rgb, size=8):
    return np.broadcast_to(np.asarray(rgb, dtype=np.float64), (size, size, 3)).copy()


# ---- DXT1 -----------------------------------------------------------------------------------------------------------

def _to565(c):
    """float rgb (..., 3) 0..1 -> uint16 565."""
    q = np.round(np.clip(c, 0, 1) * [31, 63, 31]).astype(np.uint32)
    return ((q[..., 0] << 11) | (q[..., 1] << 5) | q[..., 2]).astype(np.uint16)


def _from565(v):
    v = v.astype(np.uint32)
    return np.stack([((v >> 11) & 31) / 31.0, ((v >> 5) & 63) / 63.0, (v & 31) / 31.0], axis=-1)


def encode_dxt1(img):
    """img (h, w, 3) float 0..1, rows top-down -> DXT1 block bytes. Endpoints are each block's colour bounding box
    (inset a little), which is plenty for gradients and flat colours."""
    h, w, _ = img.shape
    ph, pw = (h + 3) // 4 * 4, (w + 3) // 4 * 4
    if (ph, pw) != (h, w):
        img = np.pad(img, ((0, ph - h), (0, pw - w), (0, 0)), mode='edge')
    blocks = img.reshape(ph // 4, 4, pw // 4, 4, 3).transpose(0, 2, 1, 3, 4).reshape(-1, 16, 3)
    lo, hi = blocks.min(axis=1), blocks.max(axis=1)
    inset = (hi - lo) / 16.0
    lo, hi = lo + inset, hi - inset
    c0, c1 = _to565(hi), _to565(lo)
    # Four-colour mode needs c0 > c1; when they meet, every texel is c0 (index 0) anyway.
    swap = c0 < c1
    c0, c1 = np.where(swap, c1, c0), np.where(swap, c0, c1)
    e0, e1 = _from565(c0), _from565(c1)
    pal = np.stack([e0, e1, (2 * e0 + e1) / 3, (e0 + 2 * e1) / 3], axis=1)          # (n, 4, 3)
    dist = ((blocks[:, :, None, :] - pal[:, None, :, :]) ** 2).sum(axis=-1)          # (n, 16, 4)
    idx = dist.argmin(axis=-1).astype(np.uint32)
    idx[c0 == c1] = 0
    bits = np.zeros(len(blocks), dtype=np.uint32)
    for i in range(16):
        bits |= idx[:, i] << (2 * i)
    out = np.zeros(len(blocks), dtype=[('c0', '<u2'), ('c1', '<u2'), ('bits', '<u4')])
    out['c0'], out['c1'], out['bits'] = c0, c1, bits
    return out.tobytes()


def _half(img):
    h, w, _ = img.shape
    h2, w2 = max(1, h // 2), max(1, w // 2)
    img = img[:h2 * 2, :w2 * 2] if h > 1 and w > 1 else img
    if h > 1 and w > 1:
        return img.reshape(h2, 2, w2, 2, 3).mean(axis=(1, 3))
    return img[:h2, :w2]


def write_dds(path, img, min_mip=4):
    """Write img (h, w, 3, rows top-down) as a DXT1 DDS with mips down to min_mip px on the short side."""
    h, w, _ = img.shape
    levels = [img]
    while min(levels[-1].shape[:2]) // 2 >= min_mip:
        levels.append(_half(levels[-1]))
    data = b''.join(encode_dxt1(l) for l in levels)
    linear = max(1, (w + 3) // 4) * max(1, (h + 3) // 4) * 8
    DDSD = 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000     # caps, height, width, pixelformat, mipmapcount, linearsize
    CAPS = 0x8 | 0x1000 | 0x400000                           # complex, texture, mipmap
    pf = struct.pack('<II4sIIIII', 32, 0x4, b'DXT1', 0, 0, 0, 0, 0)
    header = struct.pack('<4sIIIIII', b'DDS ', 124, DDSD, h, w, linear, 0) + struct.pack('<I', len(levels))
    header += b'\0' * 44 + pf + struct.pack('<IIIII', CAPS, 0, 0, 0, 0)
    assert len(header) == 128
    with open(path, 'wb') as f:
        f.write(header + data)
    return len(levels)
