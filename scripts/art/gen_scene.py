"""Generate Hobodoro scene art (everything except the characters) as SVG strings
and write them to src/art/scene/scene.generated.ts.

Same style as the approved Sir Reginald art test: warm ink outline, flat fill,
one clipped shade tone (bottom-right), light from the top-left.

Usage (from the repo root):  python3 -I scripts/art/gen_scene.py
The script checks that every decor / seasonal / prop / mystery-box id in
src/data has art, and fails loudly if one is missing.
"""
import json
import math
import os
import random
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as cm  # noqa: E402
from common import INK, C, f, cr, scallop, line, oline  # noqa: E402
import reference_reginald as ref  # noqa: E402  (bench() lives here)

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_TS = os.path.join(ROOT, 'src', 'art', 'scene', 'scene.generated.ts')

# Outline widths: set per canvas so lines look the same once scaled on screen.
W = {'o': 4.0, 'd': 2.6}

CARD, CARD_S, CARD_D = '#C9A47A', '#B08A60', '#8E6B47'
SILK, SILK_S = C['silk'], C['silk_s']
GOLD, GOLD_S = C['gold'], C['gold_s']
CREAM = '#FFF8EC'
FLAME, FLAME_IN, FLAME_CORE = '#EE8A3C', '#FFD25E', '#FFF1C2'
GLOW = '#FFD98A'
GREEN, GREEN_S = '#6B8F5E', '#5A7B4E'
RED, RED_S = '#C44536', '#A3362B'
TEAL, TEAL_S = '#4F9A94', '#3F807A'
STEEL, STEEL_S = '#B9C0C4', '#9AA2A7'
WOOD, WOOD_S = C['wood'], C['wood_s']


# --------------------------------------------------------------------------- helpers
def reset(pfx):
    cm._cid[0] = 0
    cm._pfx[0] = pfx
    ref._cid[0] = 0
    ref._pfx[0] = pfx + 'b'


def _clip_id():
    cm._cid[0] += 1
    return f'{cm._pfx[0]}{cm._cid[0]}'


def S(d, fill, shade=None, dx=-7, dy=-6, sw=None, extra='', stroke=INK):
    """Flat fill + offset shade (bottom-right crescent) + outline."""
    sw = W['o'] if sw is None else sw
    out = ''
    if shade:
        cid = _clip_id()
        out += (f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
                f'<g clip-path="url(#{cid})"><path d="{d}" fill="{shade}"/>'
                f'<path d="{d}" fill="{fill}" transform="translate({dx} {dy})"/></g>')
    else:
        out += f'<path d="{d}" fill="{fill}"/>'
    out += extra
    if sw:
        out += f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{f(sw)}"/>'
    return out


def SC(d, fill, shade_d, shade, sw=None, extra=''):
    """Flat fill + explicit shade region clipped to the shape (like common.shape)."""
    sw = W['o'] if sw is None else sw
    cid = _clip_id()
    return (f'<path d="{d}" fill="{fill}"/><clipPath id="{cid}"><path d="{d}"/></clipPath>'
            f'<path d="{shade_d}" fill="{shade}" clip-path="url(#{cid})"/>{extra}'
            f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{f(sw)}"/>')


def clipped(d, inner):
    cid = _clip_id()
    return f'<clipPath id="{cid}"><path d="{d}"/></clipPath><g clip-path="url(#{cid})">{inner}</g>'


def L(d, w=None, color=INK, extra=''):
    return line(d, W['d'] if w is None else w, color, extra)


def fillp(d, fill, extra=''):
    return f'<path d="{d}" fill="{fill}"{extra}/>'


_rng = [random.Random(1)]


def poly(pts, r=5, wob=1.0):
    """Rounded polygon with slightly wobbly (hand-inked) edges."""
    n = len(pts)
    rnd = _rng[0]

    def towards(a, b, dist):
        Ln = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        k = min(dist, Ln / 2) / Ln
        return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)

    d = ''
    starts = []
    for i in range(n):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % n]
        starts.append((towards(p1, p0, r), p1, towards(p1, p2, r)))
    for i, (a, p1, b) in enumerate(starts):
        if i == 0:
            d += f'M{f(a[0])},{f(a[1])}'
        d += f' Q{f(p1[0])},{f(p1[1])} {f(b[0])},{f(b[1])}'
        na = starts[(i + 1) % n][0]
        ln = math.hypot(na[0] - b[0], na[1] - b[1])
        if ln > 12 and wob:
            mx, my = (b[0] + na[0]) / 2, (b[1] + na[1]) / 2
            nx, ny = -(na[1] - b[1]) / ln, (na[0] - b[0]) / ln
            k = rnd.uniform(-1, 1) * min(1.6, ln / 60) * wob
            d += f' Q{f(mx + nx * k)},{f(my + ny * k)} {f(na[0])},{f(na[1])}'
        else:
            d += f' L{f(na[0])},{f(na[1])}'
    return d + ' Z'


def rect(x, y, w, h, r=5, wob=1.0):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], r, wob)


def ell(cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    return (f'M{f(cx - rx)},{f(cy)} a{f(rx)},{f(ry)} 0 1,0 {f(2 * rx)},0 '
            f'a{f(rx)},{f(ry)} 0 1,0 {f(-2 * rx)},0 Z')


def blob(cx, cy, rx, ry, n=9, jit=0.06, rot=0):
    rnd = _rng[0]
    pts = []
    for i in range(n):
        a = rot + 2 * math.pi * i / n
        k = 1 + rnd.uniform(-jit, jit)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    return cr(pts)


def puff(cx, cy, rx, ry, n=9, bulge=0.32):
    """Fluffy closed scallop (clouds, canopies, fur)."""
    pts = [(cx + math.cos(2 * math.pi * i / n - math.pi / 2) * rx,
            cy + math.sin(2 * math.pi * i / n - math.pi / 2) * ry) for i in range(n + 1)]
    return f'M{f(pts[0][0])},{f(pts[0][1])}' + scallop(pts, bulge, (cx, cy)) + ' Z'


def shadow(cx, cy, rx, ry=None, op=0.13):
    ry = rx * 0.16 if ry is None else ry
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{INK}" opacity="{op}"/>'


def circ(cx, cy, r, fill, op=None):
    o = f' opacity="{op}"' if op is not None else ''
    return f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}"{o}/>'


def dot(cx, cy, r=2.4, fill=INK):
    return circ(cx, cy, r, fill)


def glow(cx, cy, r, color=GLOW, op=0.16, n=3):
    return ''.join(circ(cx, cy, r * (1 - i * 0.24), color, op) for i in range(n))


# ---- hand-drawn stroke lettering (paths, not <text>: Android has no matching font and falls back)
def _arc(cx, cy, rx, ry, a0, a1, n=None):
    n = n or max(4, int(abs(a1 - a0) / 18))
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# Each glyph: (width, strokes). Grid: cap height 6, y down from the top.
_GLYPHS = {
    'B': (3.6, [[(0, 0), (0, 6)], [(0, 0), (2.2, 0)] + _arc(2.2, 1.5, 1.3, 1.5, -90, 90) + [(0, 3)],
                [(0, 3), (2.3, 3)] + _arc(2.3, 4.5, 1.4, 1.5, -90, 90) + [(0, 6)]]),
    'C': (4.0, [_arc(2.2, 3, 2.2, 3, -45, -315)]),
    'D': (4.0, [[(0, 0), (0, 6)], [(0, 0), (1.4, 0)] + _arc(1.4, 3, 2.6, 3, -90, 90) + [(0, 6)]]),
    'E': (3.2, [[(3.2, 0), (0, 0), (0, 6), (3.2, 6)], [(0, 3), (2.6, 3)]]),
    'F': (3.2, [[(3.2, 0), (0, 0), (0, 6)], [(0, 3), (2.6, 3)]]),
    'G': (4.4, [_arc(2.2, 3, 2.2, 3, -45, -360) + [(2.4, 3)]]),
    'H': (3.6, [[(0, 0), (0, 6)], [(3.6, 0), (3.6, 6)], [(0, 3), (3.6, 3)]]),
    'I': (0.0, [[(0, 0), (0, 6)]]),
    'K': (3.4, [[(0, 0), (0, 6)], [(3.4, 0), (0, 3.8)], [(1.2, 2.6), (3.6, 6)]]),
    'L': (3.0, [[(0, 0), (0, 6), (3.0, 6)]]),
    'M': (4.6, [[(0, 6), (0, 0), (2.3, 4), (4.6, 0), (4.6, 6)]]),
    'N': (3.6, [[(0, 6), (0, 0), (3.6, 6), (3.6, 0)]]),
    'O': (4.6, [_arc(2.3, 3, 2.3, 3, -90, 270)]),
    'P': (3.4, [[(0, 6), (0, 0), (2.0, 0)] + _arc(2.0, 1.6, 1.4, 1.6, -90, 90) + [(0, 3.2)]]),
    'R': (3.6, [[(0, 6), (0, 0), (2.0, 0)] + _arc(2.0, 1.6, 1.4, 1.6, -90, 90) + [(0, 3.2)], [(1.6, 3.2), (3.6, 6)]]),
    'S': (3.6, [_arc(1.8, 1.5, 1.7, 1.5, -20, -270) + _arc(1.8, 4.5, 1.8, 1.5, -90, 160)]),
    'T': (4.0, [[(0, 0), (4, 0)], [(2, 0), (2, 6)]]),
    'U': (3.6, [[(0, 0), (0, 4.2)] + _arc(1.8, 4.2, 1.8, 1.8, 180, 0) + [(3.6, 0)]]),
    'A': (4.0, [[(0, 6), (2, 0), (4, 6)], [(0.8, 3.8), (3.2, 3.8)]]),
    'V': (4.0, [[(0, 0), (2, 6), (4, 0)]]),
    'W': (5.2, [[(0, 0), (1.2, 6), (2.6, 1.6), (4, 6), (5.2, 0)]]),
    'Y': (4.0, [[(0, 0), (2, 3)], [(4, 0), (2, 3), (2, 6)]]),
    '1': (2.6, [[(0.3, 1.2), (1.4, 0), (1.4, 6)], [(0.2, 6), (2.6, 6)]]),
    '3': (3.4, [_arc(1.6, 1.5, 1.6, 1.5, -160, 90) + _arc(1.6, 4.5, 1.8, 1.5, -90, 160)]),
    '?': (3.4, [_arc(1.7, 1.7, 1.7, 1.7, -160, 60) + [(1.7, 3.8), (1.7, 4.4)], [(1.7, 5.8), (1.75, 6)]]),
    '.': (0.3, [[(0.1, 5.8), (0.2, 6)]]),
    '+': (3.0, [[(0, 3.2), (3, 3.2)], [(1.5, 1.7), (1.5, 4.7)]]),
    '-': (2.2, [[(0, 3.3), (2.2, 3.3)]]),
    ' ': (1.6, []),
}
_GAP = 1.5
_ROUND = ' stroke-linecap="round" stroke-linejoin="round"'  # space between letters, grid units


def T(x, y, s, size, fill=INK, weight='800', anchor='middle', extra='', fit=None):
    """Hand-lettered label drawn as stroked paths. (x, y) = baseline point, like SVG <text>.
    Below size 8 letters can't be read on a phone, so it draws a wobbly 'writing' scribble instead.
    fit: squeeze/stretch to this total width."""
    s = s.upper().replace('&', '+')
    rot = re.search(r'transform="([^"]+)"', extra)
    g0, g1 = (f'<g transform="{rot.group(1)}">', '</g>') if rot else ('', '')
    rnd = random.Random(sum(ord(ch) * (i + 1) for i, ch in enumerate(s)) + int(size * 10))
    u = size * 0.12  # grid unit -> cap height = 0.72 * size
    sw = size * (0.15 if weight == '900' else 0.13)
    adv = [(_GLYPHS.get(ch, _GLYPHS[' '])[0]) for ch in s]
    total = (sum(adv) + _GAP * (len(s) - 1)) * u
    kx = (fit / total) if fit else 1.0
    total *= kx
    x0 = x - total / 2 if anchor == 'middle' else (x - total if anchor == 'end' else x)
    d = ''
    if size < 8:  # scribble: one wavy line per word-ish, like tiny handwriting
        n = max(3, int(total / (size * 0.55)))
        pts = [(x0 + total * i / n, y - size * 0.3 + (size * 0.22 if i % 2 else -size * 0.22) + rnd.uniform(-.3, .3) * size * .1)
               for i in range(n + 1)]
        d = f'M{f(pts[0][0])},{f(pts[0][1])}' + ''.join(f' L{f(px)},{f(py)}' for px, py in pts[1:])
        return g0 + L(d, max(0.9, size * 0.16), fill, ' opacity="0.85"' + _ROUND) + g1
    cx = x0
    for ch, a in zip(s, adv):
        for stroke in _GLYPHS.get(ch, _GLYPHS[' '])[1]:
            pts = [(cx + (px + rnd.uniform(-.12, .12)) * u * kx, y - (6 - py + rnd.uniform(-.12, .12)) * u) for px, py in stroke]
            d += f'M{f(pts[0][0])},{f(pts[0][1])}' + ''.join(f' L{f(px)},{f(py)}' for px, py in pts[1:])
        cx += (a + _GAP) * u * kx
    return g0 + L(d, sw, fill, _ROUND) + g1


def star4(cx, cy, r, fill=GOLD, sw=2):
    d = (f'M{f(cx)},{f(cy - r)} Q{f(cx + r * .18)},{f(cy - r * .18)} {f(cx + r)},{f(cy)} '
         f'Q{f(cx + r * .18)},{f(cy + r * .18)} {f(cx)},{f(cy + r)} '
         f'Q{f(cx - r * .18)},{f(cy + r * .18)} {f(cx - r)},{f(cy)} '
         f'Q{f(cx - r * .18)},{f(cy - r * .18)} {f(cx)},{f(cy - r)} Z')
    return S(d, fill, sw=sw)


def note(x, y, s=1.0, double=False, fill=INK):
    """Music note: head at (x,y)."""
    out = (f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(6.5 * s)}" ry="{f(4.8 * s)}" fill="{fill}" '
           f'transform="rotate(-22 {f(x)} {f(y)})"/>')
    sx = x + 5.6 * s
    out += L(f'M{f(sx)},{f(y - 1.5 * s)} L{f(sx)},{f(y - 26 * s)}', 2.8 * s, fill)
    if double:
        x2 = x + 18 * s
        out += (f'<ellipse cx="{f(x2)}" cy="{f(y - 4 * s)}" rx="{f(6.5 * s)}" ry="{f(4.8 * s)}" fill="{fill}" '
                f'transform="rotate(-22 {f(x2)} {f(y - 4 * s)})"/>')
        out += L(f'M{f(x2 + 5.6 * s)},{f(y - 5.5 * s)} L{f(x2 + 5.6 * s)},{f(y - 30 * s)}', 2.8 * s, fill)
        out += L(f'M{f(sx)},{f(y - 26 * s)} L{f(x2 + 5.6 * s)},{f(y - 30 * s)}', 5 * s, fill)
    else:
        out += L(f'M{f(sx)},{f(y - 26 * s)} C{f(sx + 4 * s)},{f(y - 20 * s)} {f(sx + 11 * s)},{f(y - 18 * s)} '
                 f'{f(sx + 9 * s)},{f(y - 9 * s)}', 2.6 * s, fill)
    return out


def steam(x, y, h=26, op=0.5, w=2.4):
    return L(f'M{f(x)},{f(y)} c-5,{f(-h * .25)} 5,{f(-h * .45)} 0,{f(-h * .7)} c-4,{f(-h * .15)} 2,{f(-h * .25)} 1,{f(-h * .3)}',
             w, INK, f' opacity="{op}"')


def flame_path(cx, by, w, h, flip=False):
    pts = [(0, 0.02), (0.6, -0.1), (0.8, -0.38), (0.55, -0.66), (0.4, -0.48), (0.14, -1.0),
           (-0.12, -0.6), (-0.34, -0.78), (-0.64, -0.46), (-0.76, -0.16)]
    s = -1 if flip else 1
    return cr([(cx + s * x * w / 2, by + y * h) for x, y in pts])


def flame(cx, by, w, h, flip=False):
    return (S(flame_path(cx, by, w, h, flip), FLAME, '#DB6F2C', dx=-4, dy=-3, sw=W['d'] + 0.4)
            + fillp(flame_path(cx, by - h * .02, w * .58, h * .62, not flip), FLAME_IN)
            + fillp(flame_path(cx, by - h * .03, w * .26, h * .3, flip), FLAME_CORE))


def svg(w, h, body, title, extra_attr=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"{extra_attr}>'
            f'<title>{title}</title><g stroke-linejoin="round" stroke-linecap="round">{body}</g></svg>')


def item(pfx, size, ow, dw, fn, title):
    reset(pfx)
    _rng[0] = random.Random(sum(map(ord, pfx)))
    W['o'], W['d'] = ow, dw
    return svg(size, size, fn(), title)


# =========================================================================== BACKGROUND
BG_W, BG_H, HZ = 1200, 880, 640
# Where the 480x600 bench/character frame sits on the 1200x880 background.
BENCH_PLACE = dict(x=384, y=318, scale=0.9)

PAL = {
    'day': dict(sky='#BFE0EE', bands=[(300, '#C8E5F0'), (470, '#D3EAF2'), (590, '#DCEEF3')],
                far='#B8CFD8', far_e='#A3BDC8', mid='#9DB8C4', mid_e='#7F9CAA', win='#B4CCD6', lit='#CFE0E6',
                litp=0.0, hedge='#7E9E62', hedge_s='#6F8F55', edge='#5E7A55',
                tree='#86A866', tree_s='#739656', trunk='#8A6A50', trunk_s='#735740',
                grass='#8BAA6A', grass_s='#7E9C5E', grass_d='#739258', path='#CDBB98', path_s='#BDA983',
                lamp='#5F5851', lampglass='#FFF6DC', cloud='#F7FBFC', cloud_s='#E2EEF2', cloud_e='#9DBFCD',
                flower=('#FFF8EC', '#F2B8C6', '#FFE38A')),
    'sunset': dict(sky='#E89F86', bands=[(230, '#EEAB86'), (380, '#F2B880'), (500, '#F6C98E'), (590, '#F9D9A0')],
                   far='#D3A487', far_e='#C08F73', mid='#B98A6E', mid_e='#9A6F58', win='#A87C62', lit='#FFD98A',
                   litp=0.28, hedge='#8C8E58', hedge_s='#7B7D4C', edge='#6A6340',
                   tree='#94965E', tree_s='#80824F', trunk='#86644A', trunk_s='#6E513A',
                   grass='#9A9A62', grass_s='#8C8C56', grass_d='#80804E', path='#D4A982', path_s='#C29672',
                   lamp='#5A4E48', lampglass='#FFE3A6', cloud='#F7C9AC', cloud_s='#EDB396', cloud_e='#D99A82',
                   flower=('#FFF1D8', '#F2B8C6', '#FFE38A')),
    'night': dict(sky='#262C4A', bands=[(260, '#2B3252'), (420, '#2E3557'), (560, '#353D62')],
                  far='#2C3352', far_e='#3A4266', mid='#1F2440', mid_e='#151A30', win='#2A3050', lit='#FFD98A',
                  litp=0.42, hedge='#3E4A35', hedge_s='#35402D', edge='#262E22',
                  tree='#3F4D3A', tree_s='#35422F', trunk='#4A3E34', trunk_s='#3D332B',
                  grass='#4E5A3E', grass_s='#465136', grass_d='#3F4931', path='#6E665A', path_s='#625A4F',
                  lamp='#3E3833', lampglass='#FFD98A', cloud='#353D62', cloud_s='#2E3557', cloud_e='#454E78',
                  flower=('#C9C2B0', '#B89AA6', '#D9C27A')),
}


def wavy_top(y, amp, n, seed, x0=-20, x1=1220, bottom=BG_H + 20):
    rnd = random.Random(seed)
    pts = [(x0 + (x1 - x0) * i / n, y + rnd.uniform(-amp, amp)) for i in range(n + 1)]
    return cr(pts, closed=False) + f' L{x1},{bottom} L{x0},{bottom} Z', pts


def cloud(cx, cy, w, p):
    h = w * 0.42
    pts = [(cx - w / 2, cy + h * .3), (cx - w * .42, cy - h * .05), (cx - w * .22, cy - h * .38),
           (cx + w * .02, cy - h * .5), (cx + w * .26, cy - h * .32), (cx + w * .44, cy - h * .02),
           (cx + w / 2, cy + h * .3)]
    d = f'M{f(pts[0][0])},{f(pts[0][1])}' + scallop(pts, 0.36, (cx, cy + h * .5)) + \
        f' C{f(cx + w * .3)},{f(cy + h * .42)} {f(cx - w * .3)},{f(cy + h * .42)} {f(pts[0][0])},{f(pts[0][1])} Z'
    return S(d, p['cloud'], p['cloud_s'], dx=-8, dy=-7, sw=2.6, stroke=p['cloud_e'])


def streak(cx, cy, w, p, h=16):
    d = poly([(cx - w / 2, cy), (cx + w / 2, cy - 2), (cx + w / 2 - 8, cy + h), (cx - w / 2 + 14, cy + h + 1)], r=h / 2)
    return fillp(d, p['cloud'], ' opacity="0.85"')


def building(x, top, w, base, fill, edge, sw, kind, rnd, win, lit, litp, wins=True):
    s = []
    if kind == 'dome':
        d = poly([(x, base), (x, top + 40), (x + w, top + 40), (x + w, base)], 3)
        s.append(S(d, fill, sw=sw, stroke=edge))
        dome = f'M{f(x + 8)},{f(top + 42)} C{f(x + 10)},{f(top - 6)} {f(x + w - 10)},{f(top - 6)} {f(x + w - 8)},{f(top + 42)} Z'
        s.append(S(dome, fill, sw=sw, stroke=edge))
        s.append(L(f'M{f(x + w / 2)},{f(top + 4)} L{f(x + w / 2)},{f(top - 26)}', sw, edge))
        s.append(circ(x + w / 2, top - 28, 4, edge))
    elif kind == 'tower':
        d = poly([(x, base), (x, top + 30), (x + w / 2, top - 22), (x + w, top + 30), (x + w, base)], 3)
        s.append(S(d, fill, sw=sw, stroke=edge))
        s.append(f'<circle cx="{f(x + w / 2)}" cy="{f(top + 52)}" r="{f(w * .22)}" fill="{win}" stroke="{edge}" stroke-width="{sw}"/>')
        s.append(L(f'M{f(x + w / 2)},{f(top + 52)} L{f(x + w / 2)},{f(top + 44)} M{f(x + w / 2)},{f(top + 52)} L{f(x + w / 2 + 6)},{f(top + 54)}', 2, edge))
    elif kind == 'water':
        d = poly([(x, base), (x, top + 46), (x + w, top + 46), (x + w, base)], 3)
        s.append(S(d, fill, sw=sw, stroke=edge))
        tx = x + w * .3
        s.append(L(f'M{f(tx + 4)},{f(top + 46)} L{f(tx + 2)},{f(top + 24)} M{f(tx + 30)},{f(top + 46)} L{f(tx + 32)},{f(top + 24)}', sw, edge))
        tank = poly([(tx - 2, top + 26), (tx - 2, top + 4), (tx + 17, top - 10), (tx + 36, top + 4), (tx + 36, top + 26)], 4)
        s.append(S(tank, fill, sw=sw, stroke=edge))
        top += 46
    else:
        d = poly([(x, base), (x, top), (x + w, top), (x + w, base)], 4)
        s.append(S(d, fill, sw=sw, stroke=edge))
        if kind == 'step':
            s.append(S(poly([(x + w * .25, top + 1), (x + w * .25, top - 26), (x + w * .75, top - 26), (x + w * .75, top + 1)], 3),
                       fill, sw=sw, stroke=edge))
        if kind == 'antenna':
            s.append(L(f'M{f(x + w * .7)},{f(top)} L{f(x + w * .7)},{f(top - 40)} M{f(x + w * .7 - 8)},{f(top - 28)} L{f(x + w * .7 + 8)},{f(top - 28)}', sw, edge))
    if wins:
        y0 = top + (52 if kind == 'dome' else 18)
        cols = max(1, int((w - 14) // 22))
        gap = (w - cols * 12) / (cols + 1)
        y = y0
        dl, du = '', ''
        while y < base - 30:
            for c in range(cols):
                wx = x + gap + c * (12 + gap)
                r_ = f'M{f(wx)},{f(y)}h12v16h-12z'
                if rnd.random() < litp:
                    dl += r_
                else:
                    du += r_
            y += 30
        if du and win != fill:
            s.append(fillp(du, win))
        if dl:
            s.append(fillp(dl, lit))
    return ''.join(s)


def skyline_far(p):
    rnd = random.Random(11)
    s = []
    x = -30
    specs = [('flat', 70, 430), ('step', 90, 470), ('flat', 60, 405), ('tower', 70, 360), ('flat', 100, 450),
             ('flat', 60, 415), ('step', 110, 440), ('dome', 120, 400), ('flat', 70, 455), ('antenna', 90, 395),
             ('flat', 80, 445), ('step', 100, 420), ('flat', 70, 460), ('flat', 90, 410)]
    for kind, w, top in specs:
        s.append(building(x, top, w, HZ + 20, p['far'], p['far_e'], 2.4, kind, rnd, p['far'], p['lit'],
                          p['litp'] * 0.5, wins=p['litp'] > 0))
        x += w + rnd.choice((-6, 0, 4))
    return ''.join(s)


def skyline_mid(p):
    rnd = random.Random(23)
    s = []
    x = -40
    specs = [('flat', 120, 500), ('water', 110, 470), ('flat', 90, 530), ('step', 130, 505), ('flat', 100, 545),
             ('antenna', 120, 495), ('flat', 110, 525), ('water', 120, 480), ('flat', 100, 540), ('step', 130, 500),
             ('flat', 110, 520)]
    for kind, w, top in specs:
        s.append(building(x, top, w, HZ + 20, p['mid'], p['mid_e'], 2.6, kind, rnd, p['win'], p['lit'], p['litp']))
        x += w + rnd.choice((-8, -4, 0))
    return ''.join(s)


def hedge(p):
    pts = [(-20 + i * 62, 606 + (i % 3) * 6) for i in range(22)]
    d = f'M-20,{HZ + 30} L{pts[0][0]},{pts[0][1]}' + scallop(pts, 0.42, (600, 900)) + f' L1260,{HZ + 30} Z'
    return S(d, p['hedge'], p['hedge_s'], dx=0, dy=-8, sw=2.8, stroke=p['edge'])


def tree(cx, base, s_, p, seed):
    _rng[0] = random.Random(seed)
    out = []
    tw = 22 * s_
    trunk = cr([(cx - tw, base), (cx - tw * .7, base - 120 * s_), (cx - tw * .6, base - 200 * s_),
                (cx + tw * .5, base - 200 * s_), (cx + tw * .6, base - 120 * s_), (cx + tw * 1.1, base)])
    out.append(S(trunk, p['trunk'], p['trunk_s'], dx=-6, dy=0, sw=3, stroke=p['edge']))
    out.append(L(f'M{f(cx)},{f(base - 170 * s_)} C{f(cx + 20 * s_)},{f(base - 200 * s_)} {f(cx + 40 * s_)},{f(base - 220 * s_)} {f(cx + 56 * s_)},{f(base - 240 * s_)}',
                 9 * s_, p['trunk']))
    cy = base - 290 * s_
    can = puff(cx, cy, 150 * s_, 125 * s_, n=11, bulge=0.3)
    out.append(S(can, p['tree'], p['tree_s'], dx=-16, dy=-14, sw=3, stroke=p['edge']))
    for (ox, oy) in ((-60, -30), (40, -60), (70, 30), (-20, 50)):
        out.append(L(f'M{f(cx + ox * s_)},{f(cy + oy * s_)} c8,-8 18,-8 24,0', 2.6, p['edge'], ' opacity="0.5"'))
    return ''.join(out)


def lamp(x, base, p, night):
    out = []
    if night:
        out.append(glow(x, 400, 110, p['lampglass'], 0.10, 4))
    out.append(oline(f'M{x},{base} L{x},432', 10, p['lamp']))
    out.append(S(poly([(x - 20, base + 4), (x - 14, base - 30), (x + 14, base - 30), (x + 20, base + 4)], 4), p['lamp'], sw=3))
    out.append(oline(f'M{x - 26},438 C{x - 20},430 {x + 20},430 {x + 26},438', 5, p['lamp']))
    glass = poly([(x - 18, 432), (x - 24, 388), (x + 24, 388), (x + 18, 432)], 4)
    out.append(S(glass, p['lampglass'], sw=3))
    out.append(L(f'M{x},390 L{x},430', 2.4))
    out.append(S(poly([(x - 32, 390), (x, 364), (x + 32, 390)], 4), p['lamp'], sw=3))
    out.append(S(ell(x, 356, 7), GOLD, sw=2.6))
    return ''.join(out)


def background(t):
    p = PAL[t]
    night = t == 'night'
    reset('bg' + t[:2])
    s = [f'<rect x="0" y="0" width="{BG_W}" height="{BG_H}" fill="{p["sky"]}"/>']
    for i, (y, col) in enumerate(p['bands']):
        d, _ = wavy_top(y, 10, 6, 100 + i)
        s.append(fillp(d, col))
    # sun / moon
    if t == 'day':
        s.append(glow(960, 150, 92, '#FFF4C4', 0.22, 3))
        s.append(S(ell(960, 150, 52), '#FFE38A', '#F7D46A', dx=-6, dy=-6, sw=3, stroke='#E2B94F'))
    elif t == 'sunset':
        s.append(glow(770, 440, 150, '#FFE0A0', 0.18, 3))
        s.append(S(ell(770, 440, 80), '#FFB866', '#F7A552', dx=-7, dy=-7, sw=3, stroke='#E5934A'))
    else:
        s.append(glow(955, 145, 96, '#F4ECDD', 0.07, 4))
        s.append(S(ell(955, 145, 46), '#F4ECDD', '#E2D5BF', dx=-7, dy=-6, sw=3, stroke='#C9BFA8'))
        for (cx, cy, r) in ((942, 132, 8), (968, 160, 6), (936, 162, 4.5)):
            s.append(circ(cx, cy, r, '#E2D5BF'))
        rnd = random.Random(5)
        stars = [(80, 70), (210, 150), (330, 60), (470, 120), (560, 40), (640, 170), (760, 80), (850, 210),
                 (1100, 70), (1150, 230), (120, 260), (400, 250), (700, 300), (1040, 330), (290, 340), (560, 360),
                 (1180, 140), (20, 180), (880, 340), (480, 200)]
        for i, (x, y) in enumerate(stars):
            if i % 3 == 0:
                s.append(star4(x, y, 11 + rnd.uniform(-2, 3), '#F4ECDD', sw=0))
            else:
                s.append(circ(x, y, 2.6 + rnd.random() * 1.6, '#F4ECDD', 0.85))
    # clouds
    if t == 'day':
        s.append(cloud(250, 150, 200, p) + cloud(640, 95, 140, p) + cloud(1120, 320, 130, p) + cloud(470, 330, 110, p))
    elif t == 'sunset':
        for (cx, cy, w) in ((220, 170, 260), (520, 110, 200), (1040, 260, 230), (400, 360, 180), (1130, 420, 140)):
            s.append(streak(cx, cy, w, p))
    else:
        s.append(fillp(poly([(150, 330), (420, 326), (400, 346), (190, 348)], 10), p['cloud'], ' opacity="0.8"'))
        s.append(fillp(poly([(700, 220), (900, 216), (880, 234), (730, 236)], 9), p['cloud'], ' opacity="0.7"'))
    # skyline
    s.append(skyline_far(p))
    s.append(skyline_mid(p))
    s.append(hedge(p))
    # trees
    s.append(tree(140, 700, 1.0, p, 31))
    s.append(tree(1110, 690, 0.72, p, 41))
    # grass
    d, top_pts = wavy_top(HZ, 5, 12, 77)
    s.append(fillp(d, p['grass']))
    s.append(L(cr(top_pts, closed=False), 3, p['edge'], ' opacity="0.75"'))
    d2, _ = wavy_top(838, 6, 8, 78)
    s.append(fillp(d2, p['grass_s']))
    # lamp post (behind the path, right of the bench)
    s.append(lamp(912, 764, p, night))
    # path
    rnd = random.Random(9)
    top = [(-20 + i * 124, 760 + rnd.uniform(-5, 5)) for i in range(11)]
    bot = [(1220 - i * 124, 852 + rnd.uniform(-5, 5)) for i in range(11)]
    pd =cr(top, closed=False) + ' L' + cr(bot, closed=False)[1:] + ' Z'
    s.append(fillp(pd, p['path']))
    s.append(L(cr(top, closed=False), 3, p['edge'], ' opacity="0.6"'))
    s.append(L(cr(bot, closed=False), 3, p['edge'], ' opacity="0.45"'))
    for _ in range(26):
        x, y = rnd.uniform(0, 1200), rnd.uniform(774, 842)
        if 360 < x < 840 and y > 800:
            continue
        s.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(rnd.uniform(4, 9))}" ry="{f(rnd.uniform(2.5, 4))}" fill="{p["path_s"]}"/>')
    # grass tufts + flowers
    for _ in range(34):
        x, y = rnd.uniform(0, 1200), rnd.choice((rnd.uniform(660, 748), rnd.uniform(862, 876)))
        s.append(L(f'M{f(x - 7)},{f(y)} L{f(x - 3)},{f(y - 10)} M{f(x)},{f(y)} L{f(x + 1)},{f(y - 13)} M{f(x + 6)},{f(y)} L{f(x + 4)},{f(y - 9)}',
                   2.4, p['grass_d']))
    for _ in range(16):
        x, y = rnd.uniform(0, 1200), rnd.uniform(665, 745)
        col = rnd.choice(p['flower'])
        for k in range(5):
            a = 2 * math.pi * k / 5
            s.append(circ(x + math.cos(a) * 4, y + math.sin(a) * 4, 3.2, col))
        s.append(circ(x, y, 2.2, GOLD if not night else '#9C8A4E'))
    if night:
        for (x, y) in ((260, 700), (700, 660), (1010, 720), (90, 610), (1150, 600), (480, 690)):
            s.append(glow(x, y, 12, '#FFE38A', 0.2, 2) + circ(x, y, 3, '#FFE38A'))
        s.append(f'<rect x="0" y="0" width="{BG_W}" height="{BG_H}" fill="#1B2140" opacity="0.08"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BG_W} {BG_H}" width="{BG_W}" height="{BG_H}" '
            f'preserveAspectRatio="xMidYMax slice"><title>Park, {t}</title>'
            f'<g stroke-linejoin="round" stroke-linecap="round">{"".join(s)}</g></svg>')


# =========================================================================== BENCH (exact art-test bench)
def bench_svg():
    reset('bn')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" width="480" height="600">'
            '<title>Park bench</title><g stroke-linejoin="round" stroke-linecap="round">'
            + ref.bench() + '</g></svg>')


# =========================================================================== SEAT ITEMS (480x600 bench frame)
def seat_svg(pfx, fn, title):
    reset(pfx)
    _rng[0] = random.Random(sum(map(ord, pfx)))
    W['o'], W['d'] = 3, 2.2
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" width="480" height="600">'
            f'<title>{title}</title><g stroke-linejoin="round" stroke-linecap="round">{fn()}</g></svg>')


def cart():
    s = [shadow(240, 566, 214, 12)]
    chrome, chrome_s = '#B7BFC4', '#98A1A7'
    # handle (behind him), gold-painted grip
    s.append(oline('M58,404 C56,360 54,330 52,296', 7, chrome))
    s.append(oline('M422,404 C424,360 426,330 428,296', 7, chrome))
    s.append(oline('M40,292 C150,286 330,286 440,292', 10, RED))
    s.append(oline('M34,292 L50,292', 10, GOLD) + oline('M430,292 L446,292', 10, GOLD))
    # getaway pennant
    s.append(oline('M436,288 C440,240 446,190 452,150', 3, chrome))
    s.append(S(poly([(452, 150), (404, 166), (452, 184)], 4), SILK, SILK_S, dx=-4, dy=-3))
    s.append(T(436, 172, 'SIR R', 10, CREAM, extra=' transform="rotate(4 436 172)"'))
    # chassis + wheels
    s.append(oline('M96,498 L84,540 M384,498 L396,540 M84,540 L396,540', 6, chrome))
    for (x, r) in ((84, 15), (396, 15), (150, 12), (330, 12)):
        s.append(S(ell(x, 552 - (15 - r), r), '#4A3F37', sw=3) + circ(x, 552 - (15 - r), r * .38, GOLD))
    # basket
    bask = poly([(46, 404), (434, 404), (398, 500), (82, 500)], 8)
    mesh = []
    for i in range(1, 14):
        xt, xb = 46 + 388 * i / 14, 82 + 316 * i / 14
        mesh.append(f'M{f(xt)},406 L{f(xb)},498')
    for y in (428, 452, 476):
        k = (y - 404) / 96
        mesh.append(f'M{f(46 + 36 * k)},{y} L{f(434 - 36 * k)},{y}')
    s.append(S(bask, '#DCE2E5', '#C6CED2', dx=-8, dy=-6, extra=L(' '.join(mesh), 3, chrome_s)))
    # silk cushion in the basket
    cush = cr([(110, 404), (130, 384), (240, 378), (350, 384), (370, 404)], closed=False) + ' Z'
    s.append(S(cush, SILK, SILK_S, dx=-6, dy=-5))
    s.append(L('M170,392 c8,-4 16,-4 22,0 M276,390 c8,-4 16,-4 22,0', 2))
    for x in (110, 370):
        s.append(S(poly([(x - 6, 400), (x + 6, 400), (x + 9, 420), (x - 9, 420)], 3), GOLD, sw=2.4))
    # gold rim (luxury chrome)
    s.append(oline('M40,404 C160,400 320,400 440,404', 8, GOLD))
    s.append(oline('M82,500 L398,500', 5, chrome))
    return ''.join(s)


def armchair():
    s = [shadow(240, 566, 214, 12)]
    vel, vel_s = '#9A3E4C', '#7E2F3C'
    leg = '#7A5638'
    for x, dx in ((78, -8), (402, 8)):
        s.append(oline(f'M{x},500 C{x + dx * .2},520 {x + dx},536 {x + dx * 1.4},550', 9, leg))
        s.append(circ(x + dx * 1.4, 552, 6, GOLD) + f'<circle cx="{f(x + dx * 1.4)}" cy="552" r="6" fill="none" stroke="{INK}" stroke-width="2.4"/>')
    # wingback
    back = cr([(70, 400), (66, 300), (78, 230), (130, 196), (240, 184), (350, 196), (402, 230), (414, 300),
               (410, 400)])
    s.append(S(back, vel, vel_s, dx=-12, dy=-8))
    for (x, y) in ((150, 240), (240, 228), (330, 240), (110, 300), (195, 290), (285, 290), (370, 300),
                   (150, 350), (240, 345), (330, 350)):
        s.append(L(f'M{x - 12},{y - 10} L{x},{y} L{x + 12},{y - 10} M{x - 12},{y + 10} L{x},{y} L{x + 12},{y + 10}', 1.8, vel_s))
        s.append(circ(x, y, 4.2, GOLD) + f'<circle cx="{x}" cy="{y}" r="4.2" fill="none" stroke="{INK}" stroke-width="1.6"/>')
    # lace doily on top
    dl = 'M196,190' + scallop([(196, 190), (214, 186), (240, 184), (266, 186), (284, 190), (280, 214), (240, 222), (200, 214), (196, 190)], 0.25, (240, 202)) + ' Z'
    s.append(S(dl, CREAM, '#EADFCB', dx=-3, dy=-3, sw=2.4))
    s.append(L('M210,200 c10,6 50,6 60,0', 1.6, INK, ' stroke-dasharray="2 3"'))
    # base / skirt with gold fringe
    base = poly([(52, 420), (428, 420), (424, 500), (56, 500)], 12)
    s.append(S(base, vel, vel_s, dx=-10, dy=-7))
    s.append(L('M58,488 C160,492 320,492 422,488', 4, GOLD))
    s.append(L(' '.join(f'M{x},492 L{x},504' for x in range(66, 418, 12)), 2.4, GOLD_S))
    # seat cushion
    cush = cr([(98, 420), (100, 392), (240, 386), (380, 392), (382, 420), (240, 426)])
    s.append(S(cush, '#B04E5C', vel, dx=-6, dy=-6))
    # rolled arms
    for side in (-1, 1):
        cx = 240 + side * 170
        arm = cr([(cx - 46, 470), (cx - 50, 360), (cx - 40, 320), (cx, 306), (cx + 40, 320), (cx + 50, 360), (cx + 46, 470)])
        s.append(S(arm, vel, vel_s, dx=-8, dy=-6))
        s.append(S(ell(cx, 336, 24, 22), '#B04E5C', vel, dx=-4, dy=-4, sw=2.6))
        s.append(L(f'M{cx - 12},336 C{cx - 8},324 {cx + 10},324 {cx + 10},338 C{cx + 8},348 {cx - 4},346 {cx - 2},336', 2.2, vel_s))
    # gold piping
    s.append(L('M100,420 C180,425 300,425 380,420', 3, GOLD))
    return ''.join(s)


def flamingo():
    s = [shadow(240, 566, 214, 12)]
    pink, pink_s, pink_l = '#F29BB2', '#DC7C97', '#FBD3DE'
    # tail feathers (back left)
    tail = cr([(110, 380), (70, 330), (50, 300), (86, 312), (74, 280), (112, 316), (140, 360)])
    s.append(S(tail, pink, pink_s, dx=-5, dy=-4))
    # neck + head (back right)
    neck = ('M350,404 C360,330 330,290 352,240 C370,198 420,186 432,216 C442,240 424,252 410,246 '
            'C396,240 392,256 384,276 C368,316 398,350 392,404 Z')
    s.append(S(neck, pink, pink_s, dx=-7, dy=-5))
    head = cr([(394, 196), (418, 178), (446, 186), (452, 210), (436, 226), (410, 226), (396, 214)])
    s.append(S(head, pink, pink_s, dx=-5, dy=-4))
    beak = cr([(448, 196), (470, 206), (472, 230), (462, 246), (456, 226), (444, 214)])
    s.append(S(beak, '#F3E2C4', sw=3, extra=fillp('M466,224 C472,232 466,244 462,246 C460,236 458,230 456,226 Z', '#3B2F25')))
    s.append(circ(426, 198, 5, INK) + circ(427.5, 196.5, 1.6, CREAM))
    s.append(L('M420,190 l-3,-6 M426,188 l0,-7 M432,190 l3,-6', 2))
    # tiny gold crown, a bit crooked
    crown = poly([(404, 182), (402, 160), (412, 170), (420, 154), (428, 168), (440, 158), (436, 180)], 2.5)
    s.append(S(crown, GOLD, GOLD_S, dx=-3, dy=-2, sw=2.6, extra=circ(420, 172, 2.6, SILK)))
    # ring (seen from the front, slightly from above)
    ring = ell(240, 452, 214, 92) + ' ' + ell(240, 430, 128, 40)
    s.append(f'<path d="{ring}" fill="{pink}" fill-rule="evenodd"/>')
    cid = _clip_id()
    s.append(f'<clipPath id="{cid}"><path d="{ring}" clip-rule="evenodd"/></clipPath>'
             f'<path d="M20,470 C120,560 360,560 460,470 L470,560 L10,560 Z" fill="{pink_s}" clip-path="url(#{cid})"/>')
    s.append(f'<path d="{ring}" fill="none" stroke="{INK}" stroke-width="3"/>')
    s.append(fillp('M120,420 C150,400 200,392 240,392 C200,398 160,410 130,428 Z', pink_s, ' opacity="0.6"'))
    s.append(L('M70,430 C80,410 104,396 130,390', 7, pink_l) + L('M58,470 C62,462 66,456 72,450', 6, pink_l))
    # valve + wing bumps
    s.append(S(ell(400, 500, 9, 6), CREAM, sw=2.4))
    s.append(L('M96,470 C110,486 136,494 160,494 M320,494 C344,494 370,486 384,470', 2.2, pink_s))
    return ''.join(s)


# =========================================================================== SHELTERS (240x240)
def cardboard_lines(x0, y0, x1, y1, step=9, op=0.16):
    return L(' '.join(f'M{x},{y0} L{x},{y1}' for x in range(int(x0) + step, int(x1), step)), 1.6, INK, f' opacity="{op}"')


def box_shelter():
    s = [shadow(122, 224, 104, 10)]
    # back flap
    s.append(S(poly([(54, 104), (66, 56), (172, 50), (184, 100)], 5), CARD_S))
    # side face
    side = poly([(172, 104), (214, 86), (214, 196), (172, 220)], 4)
    s.append(S(side, CARD_S, '#9C774F', dx=-6, dy=-5))
    s.append(S(rect(184, 122, 20, 24, 3), '#5A4632', extra=fillp(rect(186, 124, 7, 20, 2, 0), SILK) + fillp(rect(195, 124, 7, 20, 2, 0), SILK)))
    # top inside opening
    s.append(S(poly([(30, 104), (172, 104), (214, 86), (78, 86)], 3), CARD_D))
    # front face
    front = rect(30, 104, 142, 118, 4)
    s.append(S(front, CARD, CARD_S, dx=-8, dy=-6, extra=cardboard_lines(30, 108, 172, 220, 11, 0.12)))
    # flaps
    s.append(S(poly([(30, 104), (6, 72), (54, 70), (78, 86)], 4), CARD, CARD_S, dx=-5, dy=-4))
    s.append(S(poly([(172, 104), (214, 86), (232, 58), (192, 72)], 4), CARD, CARD_S, dx=-4, dy=-4))
    # tape
    s.append(fillp(rect(92, 104, 22, 40, 2, 0), '#E6D3A8', ' opacity="0.9"'))
    s.append(L('M92,144 L114,144', 2))
    # arched doorway with silk curtains
    door = 'M72,222 L72,172 C72,146 130,146 130,172 L130,222 Z'
    s.append(S(door, '#5A4632'))
    s.append(fillp('M74,170 C74,152 98,148 100,150 C92,170 88,196 82,220 L74,220 Z', SILK))
    s.append(fillp('M128,170 C128,152 104,148 102,150 C110,170 114,196 120,220 L128,220 Z', SILK_S))
    s.append(L('M74,170 C74,152 98,148 100,150 C92,170 88,196 82,220 M128,170 C128,152 104,148 102,150 C110,170 114,196 120,220', 2.4))
    s.append(circ(84, 192, 3.4, GOLD) + circ(119, 192, 3.4, GOLD))
    s.append(S(door, 'none'))
    # brass house number
    s.append(S(rect(90, 118, 24, 18, 4), GOLD, GOLD_S, dx=-2, dy=-2, sw=2.4, extra=T(102, 132, '1', 13, INK)))
    # this-side-up arrow
    s.append(L('M150,190 L150,160 M142,170 L150,160 L158,170', 3, CARD_D))
    return ''.join(s)


def tent():
    s = [shadow(120, 224, 110, 10)]
    tg, tg_s = '#7E9A5C', '#6A8550'
    # guy lines
    s.append(L('M48,150 L10,222 M192,150 L230,222', 1.8, INK, ' opacity="0.7"'))
    s.append(L('M6,222 L14,214 M226,214 L234,222', 3))
    body = poly([(14, 220), (120, 48), (226, 220)], 10)
    s.append(S(body, tg, tg_s, dx=-14, dy=-6))
    s.append(L('M120,52 C118,110 116,160 120,220', 2.2, tg_s))
    # door, tied back with gold rope
    door = 'M120,96 C104,140 92,184 84,220 L156,220 C148,184 136,140 120,96 Z'
    s.append(S(door, '#4A3F2F'))
    s.append(S('M120,96 C110,140 100,170 84,220 L96,220 C100,186 106,160 114,140 Z', tg))
    s.append(S('M120,96 C130,140 140,170 156,220 L144,220 C140,186 134,160 126,140 Z', tg_s))
    s.append(oline('M96,172 C100,176 106,176 110,172', 2.4, GOLD) + oline('M130,172 C134,176 140,176 144,172', 2.4, GOLD))
    # skylights (holes, framed in gold)
    for (cx, cy, r) in ((76, 156, 11), (166, 134, 9)):
        s.append(S(ell(cx, cy, r), '#4A3F2F', sw=0))
        s.append(oline(ell(cx, cy, r), 2.4, GOLD))
        s.append(L(f'M{cx - r * .5},{cy - r * .3} l3,-3', 2, CREAM))
    # pole + pennant
    s.append(oline('M120,50 L120,20', 3, WOOD))
    s.append(S(poly([(122, 18), (152, 26), (122, 36)], 3), GOLD, GOLD_S, dx=-3, dy=-2, sw=3))
    s.append(S(ell(120, 18, 4), GOLD, sw=2.4))
    return ''.join(s)


def _box3(x, y, w, h, fill, shade, lines=True):
    out = S(poly([(x, y), (x + 14, y - 10), (x + w + 14, y - 10), (x + w, y)], 3), shade)
    out += S(poly([(x + w, y), (x + w + 14, y - 10), (x + w + 14, y + h - 10), (x + w, y + h)], 3), shade)
    out += S(rect(x, y, w, h, 4), fill, shade, dx=-6, dy=-5, extra=cardboard_lines(x, y + 4, x + w, y + h - 2, 11, 0.12) if lines else '')
    return out


def mansion():
    s = [shadow(120, 224, 112, 10)]
    # chimney (tin can) + smoke curl
    s.append(S(rect(150, 30, 18, 30, 3), STEEL, STEEL_S, dx=-3, dy=-2) + L('M150,38 L168,38', 2))
    s.append(steam(160, 26, 20, 0.4))
    s.append(_box3(66, 58, 104, 70, CARD, CARD_S))
    s.append(_box3(10, 118, 110, 104, CARD, CARD_S))
    s.append(_box3(116, 128, 104, 94, CARD, CARD_S))
    # tape crosses
    for (x, y, w, h) in ((66, 58, 104, 70), (10, 118, 110, 104), (116, 128, 104, 94)):
        s.append(fillp(rect(x + w / 2 - 9, y, 18, h, 0, 0), '#E6D3A8', ' opacity="0.85"'))
    # windows with silk curtains
    for (x, y) in ((80, 76), (134, 76), (26, 140), (164, 148), (190, 148)):
        if (x, y) == (190, 148):
            continue
        s.append(S(rect(x, y, 22, 24, 3), '#5A4632', sw=3,
                   extra=fillp(f'M{x + 1},{y + 1} L{x + 9},{y + 1} C{x + 7},{y + 10} {x + 4},{y + 18} {x + 1},{y + 23} Z', SILK)
                   + fillp(f'M{x + 21},{y + 1} L{x + 13},{y + 1} C{x + 15},{y + 10} {x + 18},{y + 18} {x + 21},{y + 23} Z', SILK)))
    # front door with gold knocker
    s.append(S('M54,222 L54,182 C54,164 86,164 86,182 L86,222 Z', '#7A3E34', '#64332B', dx=-3, dy=-2, sw=3))
    s.append(f'<circle cx="70" cy="194" r="5" fill="none" stroke="{GOLD}" stroke-width="3"/>' + dot(80, 204, 2.6, GOLD))
    s.append(S(rect(140, 178, 56, 26, 3), CREAM, '#EADFCB', dx=-2, dy=-2, sw=2.6, extra=T(168, 196, 'No.3', 12, INK)))
    # flag on the top box
    s.append(oline('M84,58 L84,14', 2.4, WOOD))
    s.append(S(poly([(86, 14), (120, 22), (86, 32)], 3), SILK, SILK_S, dx=-3, dy=-2, sw=3))
    return ''.join(s)


def giftmansion():
    s = [shadow(120, 224, 112, 10)]
    boxes = [((66, 66, 104, 64), GREEN, GREEN_S, 'stripe'), ((10, 122, 110, 100), RED, RED_S, 'dots'),
             ((116, 132, 104, 90), '#F1E4C8', '#DCCBA8', 'reddots')]
    for (x, y, w, h), fill, shade, pat in boxes:
        s.append(S(poly([(x, y), (x + 14, y - 10), (x + w + 14, y - 10), (x + w, y)], 3), shade))
        s.append(S(poly([(x + w, y), (x + w + 14, y - 10), (x + w + 14, y + h - 10), (x + w, y + h)], 3), shade))
        d = rect(x, y, w, h, 4)
        if pat == 'stripe':
            inner = ''.join(fillp(f'M{x + i},{y - 2} L{x + i + 10},{y - 2} L{x + i - 20},{y + h + 2} L{x + i - 30},{y + h + 2} Z', '#86A876') for i in range(0, w + 40, 28))
        elif pat == 'dots':
            inner = ''.join(circ(x + 12 + (i % 5) * 22 + (11 if (i // 5) % 2 else 0), y + 14 + (i // 5) * 22, 4, '#E2705F') for i in range(25))
        else:
            inner = ''.join(star4(x + 14 + (i % 4) * 26 + (13 if (i // 4) % 2 else 0), y + 16 + (i // 4) * 24, 5, RED, sw=0) for i in range(16))
        s.append(S(d, fill, shade, dx=-6, dy=-5, extra=clipped(d, inner)))
        # gold ribbon cross
        s.append(fillp(rect(x + w / 2 - 7, y, 14, h, 0, 0), GOLD) + L(f'M{x + w / 2 - 7},{y} L{x + w / 2 - 7},{y + h} M{x + w / 2 + 7},{y} L{x + w / 2 + 7},{y + h}', 2))
        s.append(fillp(rect(x, y + h / 2 - 6, w, 12, 0, 0), GOLD) + L(f'M{x},{y + h / 2 - 6} L{x + w},{y + h / 2 - 6} M{x},{y + h / 2 + 6} L{x + w},{y + h / 2 + 6}', 2))
    # big bow
    bl = cr([(118, 58), (90, 30), (74, 40), (82, 60), (116, 62)])
    br = cr([(122, 58), (150, 30), (166, 40), (158, 60), (124, 62)])
    s.append(S(bl, GOLD, GOLD_S, dx=-3, dy=-3) + S(br, GOLD, GOLD_S, dx=-3, dy=-3))
    s.append(S(poly([(112, 62), (100, 90), (110, 86), (116, 94), (118, 64)], 3), GOLD, GOLD_S, sw=3))
    s.append(S(poly([(124, 62), (140, 88), (130, 86), (124, 94), (122, 64)], 3), GOLD, GOLD_S, sw=3))
    s.append(S(ell(120, 58, 9, 8), GOLD, GOLD_S, dx=-2, dy=-2))
    # "do not open" tag
    s.append(L('M150,150 C150,158 154,162 160,164', 1.8))
    s.append(S(poly([(150, 160), (196, 166), (194, 186), (148, 180)], 3), CREAM, sw=2.6, extra=T(172, 177, 'DO NOT OPEN', 6.6, RED, extra=' transform="rotate(7 172 177)"')))
    return ''.join(s)


def castle():
    s = [shadow(120, 224, 112, 10)]
    plum, plum_s = '#7D5BA6', '#664890'

    def crenel(x0, x1, y, n):
        w = (x1 - x0) / (2 * n - 1)
        pts = [(x0, y + 22)]
        for i in range(n):
            pts += [(x0 + 2 * i * w, y), (x0 + (2 * i + 1) * w, y)]
            if i < n - 1:
                pts += [(x0 + (2 * i + 1) * w, y + 10), (x0 + (2 * i + 2) * w, y + 10)]
        return pts
    # keep
    keep = poly(crenel(62, 178, 86, 5) + [(178, 222), (62, 222)], 2)
    s.append(S(keep, CARD, CARD_S, dx=-8, dy=-6, extra=cardboard_lines(62, 100, 178, 220, 11, 0.12)))
    # towers with plum cone roofs + flags
    for x0 in (16, 170):
        tw = poly([(x0, 222), (x0, 84), (x0 + 54, 84), (x0 + 54, 222)], 3)
        s.append(S(tw, CARD, CARD_S, dx=-7, dy=-5, extra=cardboard_lines(x0, 88, x0 + 54, 220, 11, 0.12)))
        s.append(oline(f'M{x0 + 27},44 L{x0 + 27},20', 2.4, WOOD))
        s.append(S(poly([(x0 + 29, 20), (x0 + 52, 26), (x0 + 29, 34)], 3), plum, plum_s, dx=-2, dy=-2, sw=2.6))
        s.append(S(poly([(x0 - 6, 88), (x0 + 27, 36), (x0 + 60, 88)], 5), plum, plum_s, dx=-8, dy=-4))
        s.append(S(f'M{x0 + 19},150 L{x0 + 19},132 C{x0 + 19},120 {x0 + 35},120 {x0 + 35},132 L{x0 + 35},150 Z', '#4A3F37', sw=3))
    # friendly ghost in the left tower window
    s.append(S('M33,150 L33,134 C33,124 51,124 51,134 L51,150 L47,146 L43,150 L39,146 Z', CREAM, sw=2.4))
    s.append(dot(39, 136, 1.8) + dot(45, 136, 1.8) + L('M39,141 c2,2 4,2 6,0', 1.4))
    # arched door + drawbridge
    s.append(S('M98,222 L98,170 C98,146 142,146 142,170 L142,222 Z', '#4A3F37'))
    s.append(L('M104,160 L136,160 M101,176 L139,176 M100,192 L140,192 M100,208 L140,208', 2, '#6B5A4A'))
    s.append(S(poly([(96, 222), (144, 222), (150, 232), (90, 232)], 2), WOOD, WOOD_S, dx=-3, dy=-2, sw=3))
    s.append(L('M100,170 L90,224 M140,170 L150,224', 1.8, INK, ' opacity="0.6"'))
    # keep windows (spooky glow)
    for x in (80, 150):
        s.append(S(f'M{x - 8},130 L{x - 8},118 C{x - 8},108 {x + 8},108 {x + 8},118 L{x + 8},130 Z', '#FFD25E', sw=2.6))
    # tiny bat-shaped gold weather vane
    s.append(S('M108,80 C112,72 116,74 120,78 C124,74 128,72 132,80 C126,78 124,82 120,84 C116,82 114,78 108,80 Z', plum, sw=2))
    s.append(L('M120,84 L120,86', 2))
    return ''.join(s)


# =========================================================================== LIGHTS (160)
def candle():
    s = [glow(80, 46, 44, GLOW, 0.14, 3), shadow(80, 148, 34, 5)]
    can = 'M52,94 L52,138 C52,147 108,147 108,138 L108,94 Z'
    s.append(S(can, STEEL, STEEL_S, dx=-8, dy=-4))
    s.append(fillp('M52,104 C70,108 90,108 108,104 L108,130 C90,134 70,134 52,130 Z', RED))
    s.append(L('M52,104 C70,108 90,108 108,104 M52,130 C70,134 90,134 108,130', 2.4))
    s.append(S(ell(80, 118, 9, 8), GOLD, sw=2.2) + L('M76,118 l4,-4 l4,4', 1.8))
    s.append(L('M58,112 C62,113 66,114 70,114 M92,114 C96,113 100,112 102,111', 2, GOLD))
    s.append(S(ell(80, 94, 28, 7), '#8C9397'))
    # the candle
    s.append(S('M70,96 L70,62 C70,58 90,58 90,62 L90,96 Z', '#FBF3E2', '#E9DCC2', dx=-4, dy=0))
    s.append(S('M70,64 C74,64 74,74 77,74 C80,74 79,66 84,66 C87,66 87,70 90,70 L90,62 C90,58 70,58 70,62 Z', CREAM, sw=0))
    s.append(L('M80,60 L80,52', 2.6))
    s.append(flame(80, 54, 18, 32))
    s.append(L('M52,94 C64,102 96,102 108,94', W['o']))
    return ''.join(s)


def barrel_body(top_y=72, scale=1.0, plaque=True):
    s = []
    gx, gx_s = '#55796A', '#466657'
    body = cr([(40, top_y), (120, top_y), (126, 108), (120, 144), (40, 144), (34, 108)], t=0.7)
    s.append(S(body, gx, gx_s, dx=-10, dy=-4))
    for y in (top_y + 12, 132):
        k = 1 if y > 100 else 0
        s.append(oline(f'M{36 + 2 * k},{y} C70,{y + 5} 90,{y + 5} {124 - 2 * k},{y}', 4, GOLD))
    s.append(L('M62,96 C62,108 62,120 64,128 M100,96 C100,108 100,120 98,128', 2, gx_s))
    if plaque:
        s.append(S(rect(68, 100, 24, 16, 3), CREAM, sw=2.2, extra=T(80, 112, 'CLUB', 6.5, INK)))
    s.append(S(ell(80, top_y, 40, 9), '#3E3A36'))
    return ''.join(s)


def barrel():
    s = [glow(80, 40, 52, GLOW, 0.13, 3), shadow(80, 146, 48, 6)]
    s.append(barrel_body(76))
    s.append(flame(80, 78, 64, 62))
    s.append(flame(58, 78, 26, 30, True) + flame(104, 78, 26, 34))
    for (x, y, r) in ((50, 20, 2.6), (112, 14, 2.2), (124, 34, 1.8), (40, 40, 1.8)):
        s.append(circ(x, y, r, FLAME))
    return ''.join(s)


def string_lights():
    s = [shadow(80, 148, 60, 5)]
    for x in (26, 134):
        s.append(oline(f'M{x},146 L{x},56', 6, WOOD))
        s.append(S(ell(x, 52, 6), GOLD, sw=2.4))
    cols = [RED, GOLD, TEAL, SILK, '#86A866']
    k = 0
    for (y0, dip) in ((60, 30), (94, 26)):
        s.append(L(f'M26,{y0} Q80,{y0 + dip * 2} 134,{y0}', 2.2, '#3E5A3A'))
        for i in range(1, 8):
            tt = i / 8
            x = 26 + 108 * tt
            y = (1 - tt) ** 2 * y0 + 2 * (1 - tt) * tt * (y0 + dip * 2) + tt ** 2 * y0
            c = cols[k % len(cols)]
            k += 1
            s.append(circ(x, y + 9, 9, c, 0.22))
            s.append(S(f'M{f(x - 4)},{f(y + 2)} C{f(x - 7)},{f(y + 10)} {f(x - 4)},{f(y + 15)} {f(x)},{f(y + 15)} '
                       f'C{f(x + 4)},{f(y + 15)} {f(x + 7)},{f(y + 10)} {f(x + 4)},{f(y + 2)} Z', c, sw=2.2,
                       extra=L(f'M{f(x - 2)},{f(y + 6)} l0,3', 1.6, CREAM)))
            s.append(fillp(rect(x - 3.5, y - 1, 7, 4, 1, 0), '#3E5A3A'))
    return ''.join(s)


def chestnuts():
    s = [shadow(80, 148, 48, 6)]
    s.append(barrel_body(84, plaque=False))
    s.append(flame(56, 86, 18, 20, True) + flame(104, 86, 18, 22))
    # pan + handle
    s.append(oline('M122,78 L152,70', 5, '#4A3F37'))
    s.append(S('M34,72 L126,72 C124,86 36,86 34,72 Z', '#4A3F37'))
    nuts = [(50, 68), (64, 64), (78, 66), (92, 63), (106, 68), (58, 56), (72, 52), (86, 54), (100, 58), (79, 42)]
    for (x, y) in nuts:
        d = cr([(x - 8, y + 6), (x - 7, y - 4), (x, y - 9), (x + 7, y - 4), (x + 8, y + 6)])
        s.append(S(d, '#8A4E2E', '#6E3B22', dx=-3, dy=-2, sw=2.4))
        s.append(L(f'M{x - 3},{y - 3} l6,6 M{x + 3},{y - 3} l-6,6', 1.8, CREAM))
    s.append(steam(66, 32, 22, 0.45) + steam(94, 30, 24, 0.45))
    s.append(star4(124, 30, 7))
    return ''.join(s)


def pumpkin():
    s = [glow(80, 104, 70, GLOW, 0.12, 3), shadow(80, 146, 54, 6)]
    org, org_s = '#E0823A', '#C66B2A'
    body = cr([(80, 72), (106, 68), (130, 80), (140, 106), (132, 132), (108, 146), (80, 144), (52, 146),
               (28, 132), (20, 106), (30, 80), (54, 68)])
    s.append(S(body, org, org_s, dx=-10, dy=-6))
    s.append(L('M58,74 C42,96 42,124 56,144 M102,74 C118,96 118,124 104,144', 2.4, org_s))
    s.append(L('M80,74 C76,100 76,124 80,144', 2.2, org_s))
    # carved face: monocle eye, squint eye, handlebar mustache mouth
    s.append(S('M44,104 C48,94 62,92 68,100 C62,106 50,108 44,104 Z', '#FFD25E', sw=2.6))
    s.append(S(ell(100, 101, 10), '#FFD25E', sw=0))
    s.append(oline(ell(100, 101, 11), 3, GOLD))
    s.append(L('M110,108 C118,116 120,128 116,138', 1.8))
    s.append(S('M74,114 L86,114 L80,122 Z', '#FFD25E', sw=2.4))
    mus = ('M80,126 C88,122 100,122 108,126 C114,128 118,122 116,118 C120,124 118,134 108,134 '
           'C98,134 88,130 80,132 C72,130 62,134 52,134 C42,134 40,124 44,118 C42,122 46,128 52,126 C60,122 72,122 80,126 Z')
    s.append(S(mus, '#FFD25E', sw=2.6))
    # Sir Reginald's beanie, of course
    hat = cr([(46, 78), (50, 52), (70, 38), (96, 38), (116, 52), (118, 78), (80, 74)])
    s.append(S(hat, C['hat'], C['hat_s'], dx=-6, dy=-4))
    s.append(S(poly([(42, 82), (44, 68), (80, 62), (118, 68), (120, 82), (80, 78)], 6), C['hat'], C['hat_s'], dx=-4, dy=-3, sw=3.2))
    s.append(L(' '.join(f'M{x},{68 if x != 80 else 64} l0,12' for x in range(52, 116, 9)), 1.6, INK, ' opacity="0.5"'))
    s.append(S(puff(110, 36, 11, 10, n=8, bulge=0.3), C['pom'], C['pom_s'], dx=-3, dy=-3, sw=3))
    return ''.join(s)


# =========================================================================== FLOOR (160)
def newspaper():
    s = [shadow(80, 132, 66, 8)]
    paper, paper_s, pink = '#F3EAD7', '#E2D5BF', '#8C7B68'
    s.append(S(poly([(18, 104), (122, 90), (146, 124), (40, 142)], 4), paper_s))
    pg = poly([(14, 96), (118, 80), (140, 116), (34, 134)], 4)
    s.append(S(pg, paper, paper_s, dx=-4, dy=-3))
    s.append(fillp(poly([(26, 96), (100, 85), (104, 92), (30, 103)], 1, 0), pink))
    s.append(S(poly([(34, 108), (56, 105), (62, 122), (40, 126)], 2), '#C9D9DE', sw=2,
               extra=circ(48, 114, 4, C['skin']) + fillp('M43,112 C44,106 52,106 53,112 Z', C['hat'])))
    for i in range(4):
        y = 104 + i * 6
        s.append(L(f'M{68 + i * 1.6},{y - 1} L{108 + i * 2.4},{y - 7}', 2, pink))
    s.append(L('M80,128 L120,121', 2, pink))
    s.append(L('M77,83 C86,98 100,112 110,128', 1.6, paper_s))
    return ''.join(s)


def welcome_mat():
    s = [shadow(80, 140, 70, 7)]
    coir, coir_s, br = '#C99A5B', '#B5864A', '#7A4E2C'
    mat = poly([(26, 92), (134, 92), (150, 138), (10, 138)], 6)
    s.append(S(mat, coir, coir_s, dx=-5, dy=-4))
    s.append(S(poly([(32, 97), (128, 97), (141, 133), (19, 133)], 4), 'none', sw=2.4) +
             L(poly([(32, 97), (128, 97), (141, 133), (19, 133)], 4), 4, br, ' opacity="0.55"'))
    s.append(T(80, 122, 'WELCOME', 17, br, weight='900', fit=98))
    s.append(L('M64,108 c4,-4 8,-4 10,0 c2,-4 6,-4 10,0', 1.6, br, ' opacity="0.7"'))
    return ''.join(s)


def persian():
    s = [shadow(80, 140, 72, 7)]
    red, red_s, navy = '#A8343A', '#8E2B31', '#2E4A6B'
    rug = poly([(30, 88), (130, 88), (148, 138), (12, 138)], 4)
    s.append(L(' '.join(f'M{f(30 - 18 * k)},{f(88 + 50 * k)} l-8,0' for k in [i / 8 for i in range(9)]), 2.2, CREAM))
    s.append(L(' '.join(f'M{f(130 + 18 * k)},{f(88 + 50 * k)} l8,0' for k in [i / 8 for i in range(9)]), 2.2, CREAM))
    s.append(S(rug, red, red_s, dx=-5, dy=-4))
    border = poly([(36, 94), (124, 94), (138, 132), (22, 132)], 3)
    s.append(L(border, 4, GOLD))
    s.append(L(poly([(42, 99), (118, 99), (130, 127), (30, 127)], 3), 1.6, GOLD_S, ' stroke-dasharray="3 3"'))
    med = poly([(80, 100), (112, 113), (80, 126), (48, 113)], 4)
    s.append(S(med, navy, sw=2.4))
    # cat-face medallion (Persian like the cat)
    s.append(S('M70,118 L70,108 L74,111 C78,109 82,109 86,111 L90,108 L90,118 C88,122 72,122 70,118 Z', '#F1E4C8', sw=2))
    s.append(dot(75.5, 114, 1.4) + dot(84.5, 114, 1.4) + L('M78,118 l2,1 l2,-1', 1.3))
    for x in (44, 116):
        s.append(star4(x, 113, 5, GOLD, sw=1.4))
    return ''.join(s)


# =========================================================================== EXTRAS (160)
def pigeon_body(bow=True, napkin=False):
    s = []
    grey, grey_s = '#A2AAB3', '#858F99'
    tail = poly([(110, 88), (148, 96), (146, 108), (112, 106)], 4)
    s.append(S(tail, '#7C8590'))
    s.append(L('M128,98 L146,102', 1.8))
    for x in (74, 92):
        s.append(oline(f'M{x},120 L{x - 2},142', 3, '#D98C8C'))
        s.append(L(f'M{x - 10},144 L{x + 6},144 M{x - 2},142 L{x - 8},138', 3, '#B86E6E'))
    body = cr([(40, 92), (54, 74), (84, 70), (114, 82), (124, 100), (110, 116), (86, 126), (62, 122), (44, 110)])
    s.append(S(body, grey, grey_s, dx=-8, dy=-6))
    wing = cr([(68, 86), (98, 80), (122, 94), (108, 108), (78, 108)])
    s.append(S(wing, '#B7BEC6', grey_s, dx=-4, dy=-4))
    s.append(L('M84,92 C92,90 100,92 106,96 M86,100 C94,98 102,100 108,104', 3, '#6E7782'))
    # head + iridescent neck
    s.append(fillp('M38,78 C46,90 62,94 70,82 C64,70 46,66 38,78 Z', '#5E9C8E'))
    s.append(fillp('M44,86 C52,92 62,92 68,86 C62,82 50,82 44,86 Z', '#8E6BA8', ' opacity="0.8"'))
    head = blob(50, 56, 19, 18, 8, 0.03)
    s.append(S(head, grey, grey_s, dx=-4, dy=-3))
    s.append(S('M33,54 L18,60 L33,64 Z', '#4A3F37', sw=2.6))
    s.append(S(ell(35, 54, 3.6, 2.6), CREAM, sw=1.6))
    s.append(circ(46, 51, 5.4, '#F0A847') + circ(46, 51, 3.4, INK) + circ(47.2, 49.8, 1.2, CREAM))
    s.append(L('M40,42 C44,40 50,40 54,42', 2.2))
    if bow:
        s.append(S('M54,78 L42,70 L42,86 Z M54,78 L66,70 L66,86 Z', SILK, sw=2.4) + S(ell(54, 78, 4), SILK_S, sw=2))
    if napkin:
        s.append(S('M46,78 L66,78 L56,100 Z', CREAM, sw=2.4))
    return ''.join(s)


def pigeon():
    return shadow(80, 145, 46, 5) + pigeon_body()


def plant():
    s = [shadow(80, 146, 40, 5)]
    leaves = [(80, 102, 17, 30, 0), (70, 102, 14, 26, -40), (90, 102, 14, 26, 40), (64, 104, 11, 20, -66),
              (96, 104, 11, 20, 66), (76, 102, 11, 24, -16), (84, 102, 11, 24, 18)]
    for (bx, by, rx, ry, rot) in leaves:
        lf = (f'M{f(bx)},{f(by)} C{f(bx - rx * 1.4)},{f(by - ry * .6)} {f(bx - rx * .9)},{f(by - ry * 1.8)} {f(bx)},{f(by - ry * 2.2)} '
              f'C{f(bx + rx * .9)},{f(by - ry * 1.8)} {f(bx + rx * 1.4)},{f(by - ry * .6)} {f(bx)},{f(by)} Z')
        s.append(f'<g transform="rotate({rot} {bx} {by})">' + S(lf, GREEN, GREEN_S, dx=-4, dy=-3, sw=3)
                 + L(f'M{bx},{by - 4} C{bx - 1},{f(by - ry)} {bx},{f(by - ry * 1.5)} {bx},{f(by - ry * 1.9)}', 1.8, '#4E6B43') + '</g>')
    pot = poly([(48, 104), (112, 104), (104, 146), (56, 146)], 5)
    s.append(S(pot, '#C9703F', '#AE5C30', dx=-7, dy=-4))
    s.append(S(rect(44, 100, 72, 12, 4), '#D98252', '#C9703F', dx=-3, dy=-2, sw=3.4))
    s.append(oline('M52,126 C70,130 90,130 108,126', 3, GOLD))
    s.append(S(ell(80, 128, 5), GOLD, sw=1.8))
    return ''.join(s)


def radio():
    s = [shadow(80, 146, 46, 5)]
    body = 'M40,144 L40,88 C40,40 120,40 120,88 L120,144 Z'
    s.append(S(body, WOOD, WOOD_S, dx=-8, dy=-5))
    grille = 'M54,116 L54,90 C54,58 106,58 106,90 L106,116 Z'
    s.append(S(grille, '#EADBB8', '#D8C59E', dx=-3, dy=-3, sw=3))
    s.append(L('M68,116 L68,70 M80,116 L80,64 M92,116 L92,70', 4, WOOD))
    s.append(L('M68,116 L68,70 M80,116 L80,64 M92,116 L92,70', 1.2, INK, ' opacity="0.4"'))
    s.append(fillp(rect(40, 132, 80, 12, 3, 0), WOOD_S) + L('M40,132 L120,132', 2.4))
    s.append(S(ell(80, 124, 7), GOLD, sw=2.2) + L('M80,124 L83,119', 1.6))
    for x in (56, 104):
        s.append(S(ell(x, 124, 5), '#4A3F37', sw=2))
    s.append(note(126, 54, 0.85) + note(20, 72, 0.7, True))
    return ''.join(s)


def painting():
    s = [shadow(80, 148, 50, 5)]
    s.append(oline('M80,40 L82,146', 5, WOOD_S))
    s.append(oline('M66,40 L36,146 M94,40 L124,146', 5, WOOD))
    lid = rect(28, 22, 104, 88, 4)
    s.append(S(lid, CARD, CARD_S, dx=-5, dy=-4))
    s.append(S(poly([(28, 22), (40, 14), (120, 14), (132, 22)], 3), CARD_S, sw=3))
    art = rect(38, 30, 84, 72, 2, 0)
    inner = (fillp(art, '#7C8A58')
             + fillp('M38,64 C58,58 70,66 80,62 C94,58 108,62 122,58 L122,102 L38,102 Z', '#94A06A')
             + fillp('M50,102 C52,84 62,78 80,78 C98,78 108,84 110,102 Z', '#4A3B2E')
             + fillp('M66,70 C62,52 66,36 80,36 C94,36 98,52 94,70 C92,76 68,76 66,70 Z', '#4A3324')
             + fillp(ell(80, 56, 10, 13), '#E9C09A')
             + fillp(ell(80, 96, 10, 5), '#E9C09A')
             + L('M76,52 l3,0 M83,52 l3,0', 1.6) + L('M76,62 c2,1.5 6,1.5 8,0', 1.6))
    s.append(clipped(art, inner))
    s.append(f'<path d="{art}" fill="none" stroke="{GOLD}" stroke-width="5"/>')
    s.append(f'<path d="{rect(35, 27, 90, 78, 2, 0)}" fill="none" stroke="{INK}" stroke-width="1.6"/>')
    s.append(oline('M34,110 L126,110', 6, WOOD))
    s.append(S(rect(64, 114, 32, 10, 2), GOLD, sw=2))
    return ''.join(s)


def coat_stand(knob=True):
    s = [shadow(80, 148, 34, 5)]
    s.append(oline('M80,146 L54,148 M80,146 L106,148 M80,140 L80,146', 5, WOOD))
    s.append(oline('M80,142 L80,30', 6, WOOD))
    s.append(oline('M80,40 C68,38 60,44 64,52 M80,40 C92,38 100,44 96,52', 3.6, WOOD))
    if knob:
        s.append(S(ell(80, 26, 7), GOLD, GOLD_S, dx=-2, dy=-2, sw=2.6))
    return ''.join(s)


def tinsel():
    s = [coat_stand(knob=False)]
    s.append(star4(80, 20, 13))

    def tail(pts, w):
        return cr(pts, closed=False)
    lt = 'M66,40 C58,64 54,92 50,120 L68,124 C72,96 74,66 80,46 Z'
    rt = 'M94,40 C102,62 106,86 108,112 L90,114 C88,88 86,64 80,46 Z'
    for d in (lt, rt):
        stripes = ''.join(fillp(rect(30, y, 100, 7, 0, 0), CREAM) for y in range(52, 126, 18))
        s.append(S(d, RED, RED_S, dx=-4, dy=-3, sw=3.4, extra=clipped(d, stripes)))
    s.append(S('M62,44 C68,32 92,32 98,44 C92,52 68,52 62,44 Z', RED, RED_S, dx=-2, dy=-3, sw=3.4))
    s.append(L('M50,120 l-2,8 M56,121 l-1,8 M62,122 l0,8 M68,124 l1,7 M90,114 l0,8 M96,113 l1,8 M102,113 l2,7 M108,112 l3,7', 2.4))
    tin = 'M60,48 L70,56 L58,66 L70,76 L56,88 L68,98 L54,110'
    s.append(oline(tin, 3, GOLD) + oline('M100,48 L92,58 L104,68 L92,80 L104,92 L94,104', 3, GOLD))
    for (x, y) in ((44, 60), (116, 74), (40, 96), (120, 46)):
        s.append(star4(x, y, 5.5, GOLD, sw=1.6))
    s.append(S(ell(70, 76, 5), GREEN, sw=2) + S(ell(100, 92, 5), TEAL, sw=2))
    return ''.join(s)


def snowman():
    s = [shadow(80, 148, 40, 5)]
    snow, snow_s = '#FBF8F2', '#DCE4EA'
    s.append(L('M54,104 L26,86 M34,92 L28,80 M106,102 L130,92', 3.4, WOOD_S))
    s.append(S(blob(80, 116, 34, 30, 10, 0.03), snow, snow_s, dx=-7, dy=-5))
    s.append(S(blob(80, 64, 23, 21, 9, 0.03), snow, snow_s, dx=-5, dy=-4))
    s.append(dot(80, 104, 3) + dot(80, 118, 3) + dot(80, 132, 3))
    s.append(dot(72, 60, 3) + dot(88, 60, 3))
    s.append(S('M80,66 L98,70 L80,72 Z', '#EE8A3C', sw=2.2))
    s.append(L('M72,76 c4,3 12,3 16,0', 2.2))
    s.append(S('M80,88 L66,80 L66,96 Z M80,88 L94,80 L94,96 Z', '#2E2A27', sw=2.2) + S(ell(80, 88, 3.6), '#2E2A27', sw=1.8))
    # bowler hat
    s.append(S('M64,46 C64,24 96,24 96,46 Z', '#3E3A36', '#2E2A27', dx=-3, dy=-2))
    s.append(S(rect(56, 44, 48, 6, 3), '#3E3A36', sw=3))
    s.append(L('M65,40 L95,40', 3, GOLD))
    # silver tray with a teacup
    s.append(S(ell(132, 88, 22, 5), '#C9CDD1', '#AAB0B5', dx=-2, dy=-2, sw=3))
    s.append(S('M124,84 L140,84 C140,74 124,74 124,84 Z', CREAM, sw=2.2) + L('M126,78 L138,78', 1.6, GOLD))
    s.append(steam(132, 70, 16, 0.4, 2))
    return ''.join(s)


def furcoat():
    s = [coat_stand()]
    fur, fur_s = '#B98A5C', '#9C7046'
    pts = [(80, 44), (104, 46), (118, 58), (124, 86), (130, 116), (132, 136), (106, 140), (80, 138),
           (54, 140), (28, 136), (30, 116), (36, 86), (42, 58), (56, 46), (80, 44)]
    d = 'M80,44' + scallop(pts, 0.28, (80, 92)) + ' Z'
    s.append(S(d, fur, fur_s, dx=-7, dy=-4))
    s.append(L('M80,66 C79,90 81,116 80,138', 2.4))
    s.append(L('M48,96 c4,-4 8,-4 10,0 M100,112 c4,-4 8,-4 10,0 M58,124 c4,-4 8,-4 10,0 M104,74 c3,-3 7,-3 9,0', 1.8, fur_s))
    col = 'M54,48' + scallop([(54, 48), (66, 44), (80, 46), (94, 44), (106, 48), (98, 64), (80, 72), (62, 64), (54, 48)], 0.3, (80, 56)) + ' Z'
    s.append(S(col, '#F1E4C8', '#DCCBA8', dx=-3, dy=-3, sw=3))
    s.append(S(ell(86, 92, 4.4), GOLD, sw=2) + S(ell(86, 110, 4.4), GOLD, sw=2))
    # the tag
    s.append(L('M122,100 C128,106 130,112 128,118', 1.6))
    s.append(S(poly([(112, 118), (150, 112), (152, 128), (114, 134)], 3), CREAM, sw=2.2,
               extra=T(132, 127, 'Mink-ish', 7.2, INK, extra=' transform="rotate(-8 132 127)"')))
    return ''.join(s)


def parasol():
    s = [shadow(84, 148, 46, 5)]
    s.append(S(blob(84, 144, 44, 10, 10, 0.05), '#E9D3A4', '#D8BE89', dx=-4, dy=-2, sw=3))
    s.append(oline('M80,68 L88,140', 3.6, '#E6E1D6'))
    edge_pts = [(14, 70), (36, 72), (58, 74), (80, 74), (102, 74), (124, 72), (146, 70)]
    canopy = 'M14,70 C24,36 50,22 80,20 C110,22 136,36 146,70' + scallop(list(reversed(edge_pts)), 0.35, (80, 40)) + ' Z'
    stripes = ''
    for i in range(7):
        if i % 2 == 0:
            x0, x1 = 14 + i * 22, 14 + (i + 1) * 22
            stripes += fillp(f'M80,18 L{x0},84 L{x1},84 Z', '#D9663B')
    s.append(SC(canopy, CREAM, 'M0,56 C40,76 120,76 160,56 L160,100 L0,100 Z', '#EADFCB', extra=clipped(canopy, stripes)))
    s.append(L(' '.join(f'M{x},{f(74 + (0 if 20 < x < 140 else -2))} l0,7' for x in range(25, 140, 22)), 2.4, GOLD_S))
    s.append(S(ell(80, 16, 5.6), GOLD, sw=2.4))
    s.append(S('M118,128 L136,128 L134,142 L120,142 Z', TEAL, sw=2.4) + L('M118,128 C118,118 136,118 136,128', 2))
    return ''.join(s)


# =========================================================================== PROPS (160, idle + active)
def fin_idle():
    s = [shadow(80, 140, 62, 7)]
    P, Ps, Pi = C['paper'], C['paper_s'], C['paper_ink']
    s.append(S(poly([(22, 98), (126, 86), (142, 128), (36, 140)], 4), Ps))
    pg = poly([(18, 90), (120, 78), (136, 120), (32, 132)], 4)
    s.append(S(pg, P, Ps, dx=-4, dy=-3))
    s.append(fillp(poly([(28, 90), (106, 81), (108, 89), (31, 98)], 1, 0), Pi))
    s.append(L('M38,122 L50,112 L58,116 L70,102 L78,98', 3, Pi) + L('M71,97 L79,97 L78,105', 3, Pi))
    s.append(f'<circle cx="46" cy="104" r="5" fill="{GOLD}" stroke="{Pi}" stroke-width="1.6"/>')
    for i in range(4):
        s.append(L(f'M{88 + i * 1.4},{f(100 + i * 6)} L{116 + i * 2},{f(96 + i * 6)}', 2, Pi))
    return ''.join(s)


def fin_active():
    s = [shadow(80, 146, 56, 6)]
    P, Ps, Pi = C['paper'], C['paper_s'], C['paper_ink']
    page = cr([(18, 50), (50, 47), (80, 50), (110, 46), (142, 50), (144, 96), (142, 140), (110, 142), (80, 138),
               (50, 141), (20, 140), (16, 96)], t=0.6)
    s.append(S(page, P, Ps, dx=-6, dy=-4))
    s.append(L('M80,52 C81,80 79,110 80,136', 2))
    s.append(fillp(poly([(26, 58), (74, 57), (74, 66), (26, 67)], 1, 0), Pi))
    s.append(fillp(poly([(86, 57), (134, 58), (134, 66), (86, 66)], 1, 0), Pi))
    for i in range(5):
        s.append(L(f'M88,{78 + i * 11} c10,-2 24,2 40,0', 2.2, Pi))
    s.append(L('M28,126 L28,76 M28,126 L72,126', 2, Pi))
    s.append(oline('M32,118 L44,108 L52,112 L64,90 L72,82', 3.4, '#5E9C6A'))
    s.append(oline('M62,80 L73,80 L72,92', 3.4, '#5E9C6A'))
    s.append(star4(130, 26, 10) + star4(30, 28, 7) + star4(104, 18, 5))
    s.append(S(ell(60, 26, 8), GOLD, sw=2.2, extra='') + f'<circle cx="60" cy="26" r="5" fill="none" stroke="{GOLD_S}" stroke-width="1.6" stroke-dasharray="2 1.4"/>')
    return ''.join(s)


def harmonica_body(rot):
    s = [f'<g transform="rotate({rot} 80 102)">']
    s.append(S(rect(22, 86, 116, 34, 7), GOLD, GOLD_S, dx=-5, dy=-4))
    s.append(fillp(rect(24, 100, 112, 8, 0, 0), '#7A5638'))
    s.append(L('M22,100 L138,100 M22,108 L138,108', 2.4))
    s.append(L(' '.join(f'M{x},101.5 l0,5' for x in range(30, 136, 10)), 4.4, INK))
    s.append(L('M34,93 C44,89 54,97 64,93 C74,89 84,97 94,93 M36,114 C46,110 56,118 66,114', 1.6, GOLD_S))
    s.append(L('M28,90 C40,88 56,88 70,89', 2.2, '#FFF1C2', ' opacity="0.8"'))
    s.append(T(118, 96, 'SIR R', 6.2, GOLD_S, weight='900'))
    s.append('</g>')
    return ''.join(s)


def harm_idle():
    return shadow(80, 132, 60, 7) + harmonica_body(-8) + star4(132, 70, 6)


def harm_active():
    s = [shadow(80, 140, 52, 6), '<g transform="translate(0 14)">', harmonica_body(-20), '</g>']
    s.append(note(38, 52, 1.0) + note(78, 36, 0.9, True) + note(126, 46, 0.8))
    s.append(L('M136,96 c8,-6 8,-18 0,-24 M146,104 c12,-10 12,-30 0,-40', 2.4, INK, ' opacity="0.55"'))
    return ''.join(s)


def bistro_table(candle_lit=False):
    s = [shadow(80, 146, 40, 5)]
    s.append(oline('M80,116 L80,140', 5, GOLD))
    s.append(oline('M62,144 C70,138 90,138 98,144', 4, GOLD))
    skirt = 'M38,94 L36,116' + scallop([(36, 116), (50, 120), (66, 122), (80, 122), (94, 122), (110, 120), (124, 116)], 0.3, (80, 100)) + ' L122,94 Z'
    s.append(S(skirt, CREAM, '#EADFCB', dx=-5, dy=-3, sw=3.4))
    s.append(L('M54,98 C52,106 52,112 54,120 M80,100 L80,122 M106,98 C108,106 108,112 106,120', 1.6, '#D6C8AE'))
    s.append(S(ell(80, 94, 43, 10), CREAM, '#EADFCB', dx=-3, dy=-2, sw=3.4))
    # candle in a tiny gold holder
    s.append(S(ell(108, 90, 7, 2.6), GOLD, sw=2) + S(rect(105, 72, 6, 18, 2), '#FBF3E2', sw=2.2) + L('M108,72 L108,68', 1.8))
    if candle_lit:
        s.append(glow(108, 62, 14, GLOW, 0.18, 2) + flame(108, 68, 9, 16))
    return ''.join(s)


def bistro_idle():
    s = [bistro_table()]
    s.append(S(ell(66, 90, 18, 5), CREAM, sw=2.4) + S(ell(66, 89, 11, 3), '#EADFCB', sw=1.6))
    for (x, y) in ((61, 88), (66, 87), (70, 89), (64, 90)):
        s.append(circ(x, y, 1.7, '#C9A26A'))
    s.append(S(poly([(36, 92), (46, 68), (56, 92)], 2), RED, sw=2.4) + T(46, 87, 'MENU', 5, CREAM))
    return ''.join(s)


def bistro_active():
    s = [bistro_table(candle_lit=True)]
    s.append(S(ell(46, 90, 15, 4.4), CREAM, sw=2.4))
    s.append('<g transform="translate(26 20) scale(0.56)">' + pigeon_body(bow=False, napkin=True) + '</g>')
    for (x, y) in ((36, 88), (41, 87), (45, 89)):
        s.append(circ(x, y, 1.7, '#C9A26A'))
    s.append(star4(130, 40, 7) + star4(22, 52, 5))
    return ''.join(s)


def chess_piece(kind, x, y, light, sc=1.0):
    fill = '#F3EAD7' if light else '#4A3F37'
    sh = '#DCCBA8' if light else '#3A312B'
    s = []
    base = S(poly([(x - 9 * sc, y), (x + 9 * sc, y), (x + 8 * sc, y - 5 * sc), (x - 8 * sc, y - 5 * sc)], 2), fill, sw=2.4)
    if kind == 'pawn':
        s.append(S(f'M{f(x - 6 * sc)},{f(y - 4 * sc)} C{f(x - 5 * sc)},{f(y - 12 * sc)} {f(x + 5 * sc)},{f(y - 12 * sc)} {f(x + 6 * sc)},{f(y - 4 * sc)} Z', fill, sw=2.4))
        s.append(base + S(ell(x, y - 16 * sc, 5.5 * sc), fill, sh, dx=-1.5, dy=-1.5, sw=2.4))
    elif kind == 'king':
        s.append(S(f'M{f(x - 7 * sc)},{f(y - 4 * sc)} L{f(x - 5 * sc)},{f(y - 26 * sc)} L{f(x + 5 * sc)},{f(y - 26 * sc)} L{f(x + 7 * sc)},{f(y - 4 * sc)} Z', fill, sh, dx=-2, dy=0, sw=2.4))
        s.append(base + S(rect(x - 7 * sc, y - 31 * sc, 14 * sc, 6 * sc, 2), GOLD, sw=2.2))
        s.append(L(f'M{f(x)},{f(y - 31 * sc)} L{f(x)},{f(y - 41 * sc)} M{f(x - 4 * sc)},{f(y - 37 * sc)} L{f(x + 4 * sc)},{f(y - 37 * sc)}', 5 * sc + 2.4, INK)
                 + L(f'M{f(x)},{f(y - 31 * sc)} L{f(x)},{f(y - 41 * sc)} M{f(x - 4 * sc)},{f(y - 37 * sc)} L{f(x + 4 * sc)},{f(y - 37 * sc)}', 3 * sc, GOLD))
    else:  # knight
        d = (f'M{f(x - 7 * sc)},{f(y - 4 * sc)} C{f(x - 8 * sc)},{f(y - 14 * sc)} {f(x - 2 * sc)},{f(y - 18 * sc)} {f(x - 6 * sc)},{f(y - 22 * sc)} '
             f'L{f(x - 10 * sc)},{f(y - 20 * sc)} L{f(x - 11 * sc)},{f(y - 25 * sc)} C{f(x - 6 * sc)},{f(y - 32 * sc)} {f(x + 2 * sc)},{f(y - 34 * sc)} {f(x + 4 * sc)},{f(y - 32 * sc)} '
             f'C{f(x + 10 * sc)},{f(y - 26 * sc)} {f(x + 9 * sc)},{f(y - 12 * sc)} {f(x + 7 * sc)},{f(y - 4 * sc)} Z')
        s.append(base + S(d, fill, sh, dx=-2, dy=-1, sw=2.4))
        s.append(dot(x - 3 * sc, y - 25 * sc, 1.4 * sc, INK if light else CREAM))
    return ''.join(s)


def chess_board():
    s = [shadow(80, 134, 66, 8)]
    A, B, Cc, D = (14, 108), (96, 88), (148, 112), (64, 136)
    s.append(S(poly([A, D, (64, 144), (14, 116)], 2), WOOD_S, sw=3))
    s.append(S(poly([D, Cc, (148, 120), (64, 144)], 2), WOOD, sw=3))

    def P(u, v):
        return (A[0] + (B[0] - A[0]) * u + (D[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (D[1] - A[1]) * v)
    s.append(S(poly([A, B, Cc, D], 3), '#F1E4C8', sw=3))
    n = 4
    for i in range(n):
        for j in range(n):
            if (i + j) % 2:
                q = [P(i / n, j / n), P((i + 1) / n, j / n), P((i + 1) / n, (j + 1) / n), P(i / n, (j + 1) / n)]
                s.append(fillp(poly(q, 0, 0), '#7A5638'))
    s.append(S(poly([A, B, Cc, D], 3), 'none', sw=3))
    return ''.join(s), P


def chess_idle():
    b, P = chess_board()
    s = [b]
    for (u, v, k, lt) in ((0.15, 0.4, 'pawn', False), (0.38, 0.12, 'king', False), (0.6, 0.6, 'knight', True),
                          (0.85, 0.35, 'pawn', True), (0.78, 0.85, 'king', True)):
        x, y = P(u, v)
        s.append(chess_piece(k, x, y + 2, lt, 1.05))
    return ''.join(s)


def chess_active():
    b, P = chess_board()
    s = [b]
    for (u, v, k, lt) in ((0.15, 0.4, 'pawn', False), (0.38, 0.12, 'king', False),
                          (0.85, 0.35, 'pawn', True), (0.78, 0.85, 'king', True)):
        x, y = P(u, v)
        s.append(chess_piece(k, x, y + 2, lt, 1.05))
    x0, y0 = P(0.6, 0.6)
    s.append(L(f'M{f(x0)},{f(y0)} C{f(x0 - 10)},{f(y0 - 50)} {f(x0 - 46)},{f(y0 - 56)} {f(x0 - 58)},{f(y0 - 26)}', 2.4, INK, ' stroke-dasharray="4 5" opacity="0.6"'))
    s.append(f'<g transform="rotate(-14 {f(x0 - 30)} {f(y0 - 44)})">' + chess_piece('knight', x0 - 30, y0 - 34, True, 1.2) + '</g>')
    s.append(star4(x0 - 6, y0 - 70, 7) + star4(x0 - 64, y0 - 54, 5))
    return ''.join(s)


def ticker_radio(active):
    s = [shadow(78, 142, 56, 6)]
    tape_d = ('M42,80 C38,58 24,52 17,64 C10,78 18,98 14,114 C12,128 20,138 34,140' if not active else
              'M42,80 C40,52 54,34 40,22 C28,12 12,22 14,40 C16,58 6,72 10,92 C14,112 4,128 18,140')
    s.append(oline(tape_d, 10, '#FBF3E2'))
    s.append(L(tape_d, 2.2, C['paper_ink'], ' stroke-dasharray="2 5"'))
    s.append(oline('M118,80 L146,22', 2.6, '#C9CDD1') + S(ell(147, 20, 4), GOLD, sw=2))
    body = rect(24, 76, 112, 64, 12)
    s.append(S(body, TEAL, TEAL_S, dx=-8, dy=-6))
    s.append(S(ell(58, 108, 21), '#E8E1D2', '#D2C8B4', dx=-3, dy=-3, sw=3))
    s.append(''.join(dot(58 + dx_, 108 + dy_, 2, '#7A6A58') for dx_ in (-10, 0, 10) for dy_ in (-10, 0, 10) if dx_ * dx_ + dy_ * dy_ < 180))
    s.append(S(rect(88, 88, 38, 22, 3), CREAM, sw=2.6))
    s.append(L(' '.join(f'M{x},92 l0,{4 if x % 8 else 7}' for x in range(92, 124, 4)), 1.4))
    s.append(L('M110,108 L104,90', 2.2, RED))
    s.append(S(ell(97, 124, 6), GOLD, sw=2.2) + S(ell(117, 124, 6), GOLD, sw=2.2))
    s.append(L('M36,82 C60,79 100,79 124,82', 2, '#7FC0B9', ' opacity="0.8"'))
    if active:
        s.append(L('M30,118 c-6,-6 -6,-16 0,-22 M20,124 c-10,-10 -10,-28 0,-36', 2.6, INK, ' opacity="0.55"'))
        s.append(oline('M100,60 L112,48 L120,54 L134,36', 3, '#5E9C6A') + oline('M126,35 L135,35 L135,44', 3, '#5E9C6A'))
    return ''.join(s)


def teapot(x, y):
    s = []
    por, por_s = '#FBF3E2', '#E6D9C2'
    s.append(oline(f'M{x + 26},{y - 12} C{x + 44},{y - 14} {x + 44},{y + 12} {x + 24},{y + 10}', 4, por))
    s.append(S(f'M{x - 26},{y - 2} C{x - 36},{y - 6} {x - 40},{y - 18} {x - 46},{y - 22} L{x - 42},{y - 26} C{x - 34},{y - 20} {x - 28},{y - 14} {x - 22},{y - 12} Z', por, sw=3))
    body = cr([(x - 30, y), (x - 24, y - 20), (x, y - 26), (x + 24, y - 20), (x + 30, y), (x + 22, y + 18), (x, y + 22), (x - 22, y + 18)])
    s.append(S(body, por, por_s, dx=-6, dy=-5))
    s.append(L(f'M{x - 26},{y - 12} C{x - 10},{y - 18} {x + 10},{y - 18} {x + 26},{y - 12}', 2.4, GOLD))
    s.append(S(blob(x - 4, y + 2, 6, 5, 7, 0.08), SILK, sw=1.6) + L(f'M{x + 2},{y + 4} c4,-2 8,0 10,3', 1.6, GREEN))
    s.append(S(f'M{x - 14},{y - 22} C{x - 12},{y - 34} {x + 12},{y - 34} {x + 14},{y - 22} Z', por, por_s, dx=-2, dy=-2, sw=3))
    s.append(S(ell(x, y - 35, 4.5), GOLD, sw=2.2))
    return ''.join(s)


def teacup(x, y):
    s = [S(ell(x, y + 10, 22, 5.5), '#FBF3E2', '#E6D9C2', dx=-2, dy=-2, sw=3)]
    s.append(oline(f'M{x + 12},{y - 6} C{x + 22},{y - 6} {x + 22},{y + 6} {x + 10},{y + 4}', 3, '#FBF3E2'))
    s.append(S(f'M{x - 15},{y - 8} L{x + 15},{y - 8} C{x + 14},{y + 6} {x + 6},{y + 10} {x},{y + 10} C{x - 6},{y + 10} {x - 14},{y + 6} {x - 15},{y - 8} Z',
               '#FBF3E2', '#E6D9C2', dx=-3, dy=-2, sw=3))
    s.append(L(f'M{x - 14},{y - 5} L{x + 14},{y - 5}', 2, GOLD))
    s.append(circ(x - 2, y + 2, 2.6, SILK))
    return ''.join(s)


def tea_idle():
    return shadow(80, 140, 64, 6) + teapot(58, 112) + teacup(122, 124)


def tea_active():
    return (tea_idle() + steam(14, 82, 26, 0.55, 2.6) + steam(22, 74, 20, 0.45, 2.2)
            + steam(118, 108, 24, 0.55, 2.4) + steam(128, 104, 18, 0.45, 2) + star4(80, 50, 6))


def branch(active):
    s = []
    if active:
        br = 'M6,58 C40,70 64,92 84,92 C104,92 126,72 156,56'
    else:
        br = 'M6,62 C40,66 70,70 90,68 C112,66 134,60 156,58'
    s.append(oline(br, 12, '#8A6A50'))
    s.append(L(br.replace('M6', 'M10', 1), 2, '#735740', ' opacity="0.7" stroke-dasharray="10 16"'))
    s.append(oline('M28,64 C26,52 30,44 38,38' if not active else 'M28,62 C24,50 28,42 36,34', 5, '#8A6A50'))
    for (x, y, r) in (((10, 50, 0), (34, 32, -30), (152, 46, 20), (140, 40, 50)) if not active else
                      ((10, 46, 0), (32, 28, -30), (152, 44, 20), (140, 38, 50))):
        lf = f'M{x},{y + 10} C{x - 10},{y + 2} {x - 6},{y - 10} {x},{y - 14} C{x + 6},{y - 10} {x + 10},{y + 2} {x},{y + 10} Z'
        s.append(f'<g transform="rotate({r} {x} {y})">' + S(lf, GREEN, GREEN_S, dx=-2, dy=-2, sw=2.6) + '</g>')
    # sign on strings
    if active:
        sx, sy, rot, l1, l2 = 70, 112, 8, (64, 91), (98, 91)
    else:
        sx, sy, rot, l1, l2 = 72, 98, 0, (62, 69), (104, 66)
    s.append(f'<g transform="rotate({rot} {sx + 8} {sy})">')
    s.append(L(f'M{l1[0]},{l1[1]} L{sx - 12},{sy} M{l2[0]},{l2[1]} L{sx + 28},{sy}', 2))
    s.append(S(rect(sx - 22, sy - 2, 60, 30, 5), WOOD, WOOD_S, dx=-4, dy=-3))
    s.append(T(sx + 8, sy + 21, 'GYM', 17, GOLD, weight='900'))
    s.append('</g>')
    # towel
    tx = 122 if not active else 120
    ty = 62 if not active else 74
    tw = f'M{tx - 8},{ty - 6} L{tx + 10},{ty - 8} L{tx + 12},{ty + 30} L{tx - 6},{ty + 32} Z'
    s.append(S(tw, CREAM, '#EADFCB', dx=-2, dy=-2, sw=3, extra=clipped(tw, fillp(rect(tx - 10, ty + 18, 26, 5, 0, 0), RED))))
    if active:
        s.append(L('M60,118 c-8,4 -8,10 0,14 M110,116 c8,4 8,10 0,14', 2.4, INK, ' opacity="0.55"'))
        s.append(L('M70,140 l-4,4 M98,142 l4,4', 2.4, INK, ' opacity="0.55"'))
        for (x, y, r) in ((46, 120, 40), (124, 126, -30)):
            lf = f'M{x},{y + 7} C{x - 7},{y + 1} {x - 4},{y - 7} {x},{y - 10} C{x + 4},{y - 7} {x + 7},{y + 1} {x},{y + 7} Z'
            s.append(f'<g transform="rotate({r} {x} {y})">' + S(lf, GREEN, GREEN_S, dx=-1, dy=-1, sw=2.2) + '</g>')
        s.append(star4(84, 18, 8) + star4(110, 28, 5))
    return ''.join(s)


def firepit(active):
    s = [shadow(80, 140, 60, 7)]
    if active:
        s.append(glow(80, 80, 70, GLOW, 0.13, 3))
    stones_back = [(34, 112), (54, 106), (80, 104), (106, 106), (126, 112)]
    for (x, y) in stones_back:
        s.append(S(blob(x, y, 13, 9, 8, 0.1), '#A39B8E', '#867E72', dx=-3, dy=-3, sw=3))
    s.append(S(poly([(42, 124), (110, 104), (116, 112), (48, 132)], 6), '#8A6A50', '#735740', dx=-2, dy=-3, sw=3)
             + S(ell(113, 108, 4, 5), '#C9A47A', sw=2))
    s.append(S(poly([(46, 104), (118, 126), (112, 134), (40, 112)], 6), '#9A7A5C', '#806248', dx=-2, dy=-3, sw=3)
             + S(ell(43, 108, 4, 5), '#C9A47A', sw=2))
    if active:
        s.append(flame(80, 120, 60, 84) + flame(58, 120, 24, 36, True) + flame(102, 120, 24, 40))
        for (x, y, r) in ((44, 30, 2.6), (118, 22, 2.2), (96, 12, 1.8), (60, 16, 1.8)):
            s.append(circ(x, y, r, FLAME))
    else:
        s.append(fillp(blob(80, 118, 24, 7, 8, 0.1), '#E2703A') + fillp(blob(80, 117, 12, 4, 6, 0.1), FLAME_IN))
        s.append(flame(80, 118, 18, 22))
        s.append(L('M72,92 c-4,-6 4,-10 0,-16 M88,90 c-4,-6 4,-10 0,-16', 2.2, INK, ' opacity="0.35"'))
    for (x, y) in ((30, 128), (56, 134), (80, 136), (104, 134), (130, 128)):
        s.append(S(blob(x, y, 14, 9, 8, 0.1), '#B5AD9F', '#9A9284', dx=-3, dy=-3, sw=3))
    # marshmallow stick
    if active:
        s.append(oline('M156,118 L94,58', 3, '#C9A47A'))
        s.append(f'<g transform="rotate(-45 90 54)">' + S(rect(80, 46, 20, 16, 5), '#E8B46A', '#C98F45', dx=-3, dy=-3, sw=3) + '</g>')
        s.append(star4(64, 52, 6))
    else:
        s.append(oline('M146,138 L116,80', 3, '#C9A47A'))
        s.append(f'<g transform="rotate(-62 113 74)">' + S(rect(103, 66, 20, 16, 5), CREAM, '#EADFCB', dx=-3, dy=-3, sw=3) + '</g>')
    return ''.join(s)


# =========================================================================== MYSTERY BOXES (160)
def crate():
    s = [shadow(80, 146, 62, 7)]
    s.append(S(poly([(22, 70), (40, 56), (138, 56), (138, 70)], 3), WOOD_S, sw=3.4))
    s.append(S(poly([(138, 70), (138, 56), (150, 50), (150, 132), (138, 146)], 3), WOOD_S, '#74492A', dx=-3, dy=-2, sw=3.4))
    front = rect(20, 70, 118, 76, 4)
    planks = L('M20,95 L138,95 M20,120 L138,120', 2.4) + L('M30,78 c10,-2 20,2 30,0 M90,128 c12,-2 22,2 34,0', 1.6, WOOD_S)
    s.append(S(front, WOOD, WOOD_S, dx=-6, dy=-5, extra=planks))
    s.append(oline('M28,74 L28,142 M130,74 L130,142', 4, '#A87650'))
    s.append(S(rect(40, 96, 78, 26, 3), CREAM, '#EADFCB', dx=-2, dy=-2, sw=2.6,
               extra=T(79, 107, 'LOST +', 9, INK, weight='900') + T(79, 118, 'FOUND', 9, INK, weight='900')))
    # silk ribbon + bow on top
    s.append(fillp(rect(74, 56, 12, 14, 0, 0), SILK) + L('M74,56 L74,70 M86,56 L86,70', 2))
    bl = cr([(78, 54), (56, 32), (44, 40), (52, 58), (76, 60)])
    br = cr([(82, 54), (104, 32), (116, 40), (108, 58), (84, 60)])
    s.append(S(bl, SILK, SILK_S, dx=-3, dy=-3, sw=3.4) + S(br, SILK, SILK_S, dx=-3, dy=-3, sw=3.4))
    s.append(S(ell(80, 54, 7, 6), SILK, SILK_S, dx=-2, dy=-2, sw=3))
    # question tag
    s.append(L('M118,60 C126,58 130,62 132,68', 1.8))
    s.append(S(ell(134, 30, 12), GOLD, GOLD_S, dx=-2, dy=-2, sw=2.6, extra=T(134, 36, '?', 16, INK, weight='900')))
    s.append(L('M134,42 L132,58', 1.8))
    s.append(star4(18, 44, 7) + star4(146, 76, 4))
    return ''.join(s)


def hamper():
    s = [shadow(80, 146, 60, 7)]
    wk, wk_s, wk_d = '#D2A867', '#B98F50', '#9C7640'
    s.append(oline('M38,78 C36,24 124,24 122,78', 7, wk))
    s.append(L('M44,60 l6,4 M50,46 l6,4 M60,36 l6,4 M74,30 l6,4 M88,30 l6,4 M102,36 l6,4 M110,46 l6,4', 2, wk_d))
    body = poly([(26, 82), (134, 82), (124, 146), (36, 146)], 8)
    weave = ''.join(L(f'M20,{y} C50,{y + 3} 110,{y + 3} 140,{y}', 2, wk_d) for y in range(94, 146, 11))
    weave += ''.join(L(f'M{x},82 L{x + (80 - x) * 0.1},146', 1.6, wk_d, ' opacity="0.6"') for x in range(36, 132, 12))
    s.append(S(body, wk, wk_s, dx=-7, dy=-5, extra=clipped(body, weave)))
    # gingham cloth peeking
    cl = 'M30,80 L130,80 L124,92 L110,86 L96,94 L80,86 L64,94 L50,86 L36,92 Z'
    gh = ''.join(fillp(rect(x, 76, 6, 22, 0, 0), RED, ' opacity="0.7"') for x in range(30, 132, 12))
    s.append(S(cl, CREAM, sw=2.6, extra=clipped(cl, gh)))
    # lid
    s.append(S(poly([(22, 82), (28, 70), (132, 70), (138, 82)], 5), wk, wk_s, dx=-3, dy=-3,
               extra=L('M34,76 L126,76', 1.6, wk_d)))
    # silk ribbon bow + gold tag
    s.append(S(poly([(74, 96), (86, 96), (90, 132), (82, 126), (78, 134), (70, 130)], 3), SILK, SILK_S, dx=-2, dy=-2, sw=2.6))
    bl = cr([(78, 98), (56, 84), (46, 94), (56, 108), (76, 104)])
    br = cr([(82, 98), (104, 84), (114, 94), (104, 108), (84, 104)])
    s.append(S(bl, SILK, SILK_S, dx=-3, dy=-3, sw=3.2) + S(br, SILK, SILK_S, dx=-3, dy=-3, sw=3.2))
    s.append(S(ell(80, 100, 6.5, 6), SILK, SILK_S, dx=-2, dy=-2, sw=3))
    s.append(L('M104,104 C108,112 110,116 112,120', 1.6))
    s.append(S(poly([(104, 118), (126, 114), (130, 128), (108, 132)], 3), GOLD, GOLD_S, dx=-2, dy=-2, sw=2.4,
               extra=star4(117, 123, 4, CREAM, sw=0)))
    s.append(star4(140, 44, 7) + star4(20, 56, 5))
    return ''.join(s)



# =========================================================================== FOUNDERS (closed-test exclusives)
# Spec: docs/specs/founding-members.md. Data entries live in src/data/founders.ts (game-developer);
# these drawings are keyed by the same ids and fall back to the emoji until the data exists.
VELVET, VELVET_S = '#7A2E3A', '#62232E'
LEDGER_G, LEDGER_G_S = '#3E6B52', '#325743'
BRASS, BRASS_S = '#D4AE3C', '#B08F28'
GOLD_TAPE = '#E8C65A'
BANKER, BANKER_S, BANKER_GLASS = '#3F7D5A', '#336A4B', '#7FBF93'


def gold_seal(cx, cy, r, ribbons=True):
    """A gold foil seal with two red ribbon tails (certificates, ledgers)."""
    s = []
    if ribbons:
        for sgn in (-1, 1):
            tail = poly([(cx + sgn * r * .2, cy), (cx + sgn * r * .9, cy + r * 1.9), (cx + sgn * r * .45, cy + r * 1.6),
                         (cx + sgn * r * .1, cy + r * 1.95), (cx - sgn * r * .3, cy + r * .3)], 1.5, 0)
            s.append(S(tail, RED, RED_S, dx=-2 * sgn, dy=0, sw=W['d']))
    pts = []
    for i in range(32):
        a = math.pi * 2 * i / 32
        rr = r if i % 2 == 0 else r * .84
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    s.append(S(cr(pts, t=0.7), GOLD, GOLD_S, dx=-r * .14, dy=-r * .14, sw=W['d']))
    s.append(L(ell(cx, cy, r * .58), max(1.2, r * .09), GOLD_S))
    s.append(star4(cx, cy, r * .42, '#F3D774', sw=max(1.2, r * .07)))
    return ''.join(s)


def founders_certificate():
    """Founding Shareholder Certificate: a gilt frame hung by twine from a little signpost."""
    s = [shadow(80, 150, 46, 5)]
    # signpost with crossbar
    s.append(oline('M80,148 L80,12', 6, WOOD))
    s.append(oline('M30,16 L130,14', 5, WOOD))
    s.append(S(ell(80, 14, 5), GOLD, sw=2.2))
    # twine
    s.append(L('M44,16 L50,38 M116,15 L110,38', 2, '#B98A5A'))
    # frame + certificate
    fr = rect(22, 36, 116, 86, 3)
    s.append(S(fr, GOLD, GOLD_S, dx=-5, dy=-4))
    paper = rect(31, 45, 98, 68, 2, 0)
    inner = (fillp(paper, CREAM)
             + fillp(rect(31, 104, 98, 9, 0, 0), '#F1E4C8')
             + f'<path d="{rect(35, 49, 90, 60, 2, 0)}" fill="none" stroke="{GOLD_S}" stroke-width="1.4" stroke-dasharray="3 2"/>')
    s.append(clipped(paper, inner))
    s.append(f'<path d="{paper}" fill="none" stroke="{INK}" stroke-width="2.2"/>')
    s.append(T(80, 64, 'FOUNDING', 11, INK, weight='900', fit=62))
    s.append(T(80, 79, 'MEMBER', 11, RED, weight='900', fit=50))
    s.append(L('M42,90 c10,-2 22,2 36,0 M42,98 c8,-1 16,1 24,0', 1.6, INK, ' opacity="0.45"'))
    s.append(L('M84,102 c4,-6 8,4 12,-2 c3,-4 6,2 10,-1', 1.8, '#3F6FA8'))  # signature
    s.append(gold_seal(112, 92, 11))
    # corner ornaments
    for (x, y) in ((26, 40), (134, 40), (26, 118), (134, 118)):
        s.append(circ(x, y, 2.6, GOLD_S))
    s.append(star4(146, 34, 6) + star4(14, 60, 4.5))
    return ''.join(s)


def founders_lamp():
    """The Boardroom Lamp: a banker's lamp on two old ledgers. No desk, no plug, glowing anyway."""
    s = [glow(80, 58, 58, GLOW, 0.14, 3), shadow(78, 148, 56, 6)]
    # unplugged cord, curling to a plug lying on the grass
    s.append(L('M104,128 C124,134 140,128 136,118 C132,110 120,120 128,132 C134,140 146,144 150,138', 2.6, INK))
    s.append(S(rect(144, 132, 12, 9, 2), '#4A3F37', sw=2.2) + L('M156,134 l4,0 M156,139 l4,0', 1.8))
    # two ledgers
    s.append(S(rect(20, 126, 114, 18, 3), VELVET, VELVET_S, dx=-4, dy=-3))
    s.append(fillp(rect(22, 129, 6, 12, 1, 0), CREAM) + L('M40,135 L120,135', 1.6, GOLD))
    s.append(S(rect(28, 108, 100, 18, 3), LEDGER_G, LEDGER_G_S, dx=-4, dy=-3))
    s.append(fillp(rect(120, 111, 6, 12, 1, 0), CREAM) + L('M40,117 L110,117', 1.6, GOLD))
    s.append(S(rect(64, 112, 22, 9, 2), GOLD, sw=1.8))
    # brass base + stem
    s.append(S(ell(78, 104, 30, 7), BRASS, BRASS_S, dx=-4, dy=-2))
    s.append(oline('M78,100 L78,62', 6, BRASS))
    s.append(L('M104,66 L104,84', 1.8, BRASS_S))  # pull chain
    s.append(S(ell(104, 87, 3.4), BRASS, sw=1.8))
    # green glass shade (half-cylinder) with its glowing underside
    s.append(S('M30,64 C30,40 126,40 126,64 C126,70 30,70 30,64 Z', BANKER, BANKER_S, dx=-7, dy=-5))
    s.append(fillp('M34,64 C50,72 106,72 122,64 C106,68 50,68 34,64 Z', '#FFF1C2'))
    s.append(L('M40,52 C56,44 74,42 92,43', 3, BANKER_GLASS, ' opacity="0.85"'))
    s.append(S(ell(78, 40, 5), BRASS, sw=2.2))
    s.append(fillp('M44,70 L112,70 L128,104 L28,104 Z', GLOW, ' opacity="0.22"'))
    return ''.join(s)


def founders_pavilion():
    """The Founders' Pavilion: cardboard Greek temple, gold tape, velvet rope. Members only."""
    s = [shadow(120, 226, 112, 10)]
    # back wall (dark inside)
    s.append(S(rect(36, 90, 168, 124, 3), '#5A4632'))
    s.append(fillp(rect(40, 96, 160, 114, 2, 0), '#4A3A2A'))
    # a velvet curtain inside, drawn back
    s.append(S('M42,96 C54,130 50,170 44,210 L72,210 C64,170 62,128 64,96 Z', VELVET, VELVET_S, dx=-3, dy=0, sw=W['d']))
    s.append(S('M198,96 C186,130 190,170 196,210 L168,210 C176,170 178,128 176,96 Z', VELVET, VELVET_S, dx=-3, dy=0, sw=W['d']))
    s.append(oline('M60,150 C64,154 70,154 74,150', 2.2, GOLD) + oline('M166,150 C170,154 176,154 180,150', 2.2, GOLD))
    # steps
    s.append(S(rect(18, 208, 204, 12, 3), CARD_S, '#9C774F', dx=-4, dy=-3))
    s.append(S(rect(28, 198, 184, 12, 3), CARD, CARD_S, dx=-4, dy=-3))
    # columns: cardboard tubes with gold tape bands
    for x in (40, 84, 142, 186):
        col = rect(x - 9, 92, 18, 108, 4)
        s.append(S(col, CARD, CARD_S, dx=-5, dy=0))
        for y in (104, 186):
            s.append(fillp(rect(x - 9, y, 18, 5, 0, 0), GOLD_TAPE) + L(f'M{x - 9},{y} L{x + 9},{y} M{x - 9},{y + 5} L{x + 9},{y + 5}', 1.4))
        s.append(L(f'M{x - 3},110 L{x - 3},182', 1.4, CARD_S))
        s.append(S(rect(x - 12, 86, 24, 8, 2), CARD_S, sw=2.6))
    # pediment, then the entablature with its lettering on top
    ped = poly([(14, 72), (120, 20), (226, 72)], 6)
    s.append(S(ped, CARD, CARD_S, dx=-8, dy=-4, extra=cardboard_lines(30, 40, 210, 70, 12, 0.12)))
    s.append(S(poly([(42, 64), (120, 32), (198, 64)], 3), CARD_S, sw=2.4))
    s.append(gold_seal(120, 50, 10, ribbons=False))
    s.append(S(rect(20, 68, 200, 22, 3), CARD, CARD_S, dx=-5, dy=-3))
    s.append(fillp(rect(22, 70, 196, 3, 0, 0), GOLD_TAPE, ' opacity="0.9"'))
    s.append(T(120, 86, 'FOUNDERS', 11, INK, weight='900', fit=90))
    # flag on top
    s.append(oline('M120,22 L120,2', 2.4, WOOD))
    s.append(S(poly([(122, 2), (146, 8), (122, 15)], 2), GOLD, GOLD_S, dx=-2, dy=-1, sw=2.6))
    # velvet rope on brass stanchions (Kevin is the bouncer)
    for x in (70, 170):
        s.append(oline(f'M{x},228 L{x},196', 4, BRASS))
        s.append(S(ell(x, 194, 5), BRASS, sw=2.2) + S(ell(x, 229, 9, 3), BRASS, sw=2.2))
    s.append(oline('M74,198 C100,220 140,220 166,198', 5, VELVET))
    s.append(S(rect(108, 212, 24, 12, 2), CREAM, sw=2, extra=T(120, 221, 'MEMBERS', 5.5, INK)))
    return ''.join(s)


def founders_scissors_body(open_deg=6, x=80, y=96, rot=-18, k=1.0):
    s = [f'<g transform="translate({f(x)} {f(y)}) rotate({rot}) scale({k})">']
    for sgn in (-1, 1):
        s.append(f'<g transform="rotate({sgn * open_deg})">')
        blade = poly([(0, -4 * sgn), (60, -3 * sgn), (70, 0), (60, 4 * sgn), (0, 5 * sgn)], 3, 0)
        s.append(S(blade, STEEL, STEEL_S if sgn > 0 else None, dx=0, dy=-3, sw=W['d'] + .4))
        s.append(L('M10,-0.5 L56,-0.5', 1.4, CREAM, ' opacity="0.8"'))
        s.append('</g>')
        s.append(f'<g transform="rotate({180 - sgn * open_deg})">')
        s.append(S(rect(0, -4, 14, 8, 2, 0), GOLD, sw=W['d']))
        loop = (f'M14,{-4 if sgn < 0 else 4} C14,{-24 * sgn if sgn else 0} 46,{-24 * sgn} 46,{-8 * sgn} '
                f'C46,{4 * sgn} 24,{6 * sgn} 14,{4 * sgn}')
        loop = ell(32, -10 * sgn, 16, 11)
        hole = ell(32, -10 * sgn, 9.5, 5.5)
        s.append(f'<path d="{loop} {hole}" fill="{GOLD}" fill-rule="evenodd" stroke="{INK}" stroke-width="{f(W["d"] + .4)}"/>')
        s.append(L(f'M22,{-15 * sgn} c4,-3 8,-4 12,-4', 1.6, '#F3D774'))
        s.append('</g>')
    s.append(S(ell(0, 0, 5), GOLD_S, sw=2.2))
    s.append('</g>')
    return ''.join(s)


def scissors_idle():
    """On a velvet cushion with tassels, a little red bow tied to the loops."""
    s = [shadow(80, 140, 64, 6)]
    cush = cr([(16, 114), (40, 100), (80, 98), (120, 100), (146, 114), (140, 132), (80, 138), (22, 132)])
    s.append(S(cush, VELVET, VELVET_S, dx=-6, dy=-5))
    s.append(L('M40,110 C60,116 100,116 122,110', 1.6, '#9B4A57'))
    for (x, y) in ((16, 116), (146, 116)):
        s.append(S(ell(x, y, 5), GOLD, sw=2) + L(f'M{x},{y + 4} l-3,12 M{x},{y + 4} l0,13 M{x},{y + 4} l3,12', 2, GOLD_S))
    s.append(founders_scissors_body(4, 64, 102, -12, 1.0))
    # bow
    s.append(S(blob(34, 92, 9, 6, 7, .05, .3), RED, sw=2.2) + S(blob(50, 90, 9, 6, 7, .05, -.3), RED, sw=2.2) + S(ell(42, 92, 4), RED_S, sw=2))
    s.append(star4(132, 76, 7) + star4(146, 92, 4.5))
    return ''.join(s)


def scissors_active():
    """Snip! The ribbon is cut, both ends flutter, gold sparkles."""
    s = [shadow(80, 146, 56, 6)]
    # ribbon ends fluttering away from the cut
    s.append(S('M6,96 C26,88 46,104 66,94 L68,106 C48,116 26,100 8,108 Z', RED, RED_S, dx=-2, dy=-3, sw=W['d'] + .4))
    s.append(S('M98,92 C118,82 136,98 154,86 L156,98 C138,110 118,96 100,104 Z', RED, RED_S, dx=-2, dy=-3, sw=W['d'] + .4))
    s.append(L('M66,94 l3,3 l-3,3 l3,3 M100,92 l-3,3 l3,3 l-3,3', 1.8))
    s.append(founders_scissors_body(22, 72, 104, -70, 0.9))
    for (x, y, r) in ((40, 60, 8), (122, 56, 9), (84, 36, 6), (26, 128, 5), (140, 124, 5)):
        s.append(star4(x, y, r))
    s.append(L('M62,64 l-6,-8 M100,62 l6,-8 M82,56 l0,-8', 2.4, INK, ' opacity="0.6"'))
    return ''.join(s)


def founder_plaque():
    """Gold 'FOUNDER' plaque screwed to the bench's front rail (480x600 bench frame, right of the legs)."""
    s = []
    pl = rect(352, 406, 80, 22, 4)
    s.append(S(pl, GOLD, GOLD_S, dx=-2, dy=-2, sw=2.6))
    s.append(f'<path d="{rect(356, 409.5, 72, 15, 2, 0)}" fill="none" stroke="{GOLD_S}" stroke-width="1.2"/>')
    s.append(T(392, 422, 'FOUNDER', 10.5, INK, weight='900', fit=56))
    s.append(circ(357.5, 417, 1.8, INK) + circ(426.5, 417, 1.8, INK))
    s.append(L('M360,410 L374,410', 1.4, '#F3D774'))
    return ''.join(s)


# Founder Pack (PAID, src/data/founderPack.ts). Brighter, warmer gold than the free FOUNDER plaque.
INV_GOLD, INV_GOLD_S, INV_GOLD_HI = '#D39A1C', '#A97A12', '#F3D774'
INV_WOOD, INV_WOOD_S = '#6E3F24', '#572F19'


def investor_plaque():
    """Gold-Plated Bench Plaque: a polished brass plaque on a little mahogany board, propped on two
    stakes like a museum label. 'This bench made possible by a Founding Investor.'"""
    s = [glow(80, 72, 70, GLOW, 0.12, 3), shadow(80, 150, 60, 6)]
    # two stakes into the grass
    s.append(oline('M50,112 L46,148', 5, WOOD) + oline('M110,112 L114,148', 5, WOOD))
    # mahogany backing board
    s.append(S(rect(10, 30, 140, 90, 7), INV_WOOD, INV_WOOD_S, dx=-5, dy=-4))
    # the gold plate (beveled)
    pl = rect(18, 38, 124, 74, 4)
    s.append(S(pl, INV_GOLD, INV_GOLD_S, dx=-4, dy=-4, sw=2.8))
    s.append(f'<path d="{rect(23, 43, 114, 64, 3, 0)}" fill="none" stroke="{INV_GOLD_S}" stroke-width="1.6"/>')
    # engraving
    s.append(T(80, 58, 'THIS BENCH MADE', 9, INK, weight='800', fit=92))
    s.append(T(80, 71, 'POSSIBLE BY A', 9, INK, weight='800', fit=80))
    s.append(T(80, 87, 'FOUNDING', 12.5, INK, weight='900', fit=82))
    s.append(T(80, 102, 'INVESTOR', 12.5, INK, weight='900', fit=82))
    # screws
    for (x, y) in ((25, 45), (135, 45), (25, 105), (135, 105)):
        s.append(f'<circle cx="{x}" cy="{y}" r="2.6" fill="{INV_GOLD_S}" stroke="{INK}" stroke-width="1.4"/>'
                 + L(f'M{x - 1.6},{y - 1.2} L{x + 1.6},{y + 1.2}', 1.1))
    # shine: a diagonal glint + sparkles (it is VERY polished)
    s.append(f'<path d="M30,108 L50,42 L58,42 L38,108 Z" fill="#FFFFFF" opacity="0.22"/>')
    s.append(L('M26,42 L60,42', 1.6, INV_GOLD_HI))
    s.append(star4(146, 26, 8, INV_GOLD_HI) + star4(12, 120, 5.5, INV_GOLD_HI) + star4(128, 128, 4.5, INV_GOLD_HI))
    return ''.join(s)


FOUNDER_DECOR_IDS = ('founders_certificate', 'founders_lamp', 'founders_pavilion')
FOUNDER_PROP_IDS = ('founders_scissors',)

# =========================================================================== registry
SQUARE, SHELTER = 160, 240

DECOR_FNS = {
    # shelters (240 canvas)
    'box': (SHELTER, box_shelter), 'tent': (SHELTER, tent), 'mansion': (SHELTER, mansion),
    's_giftmansion': (SHELTER, giftmansion), 's_castle': (SHELTER, castle),
    # lights
    'candle': (SQUARE, candle), 'barrel': (SQUARE, barrel), 'lights': (SQUARE, string_lights),
    's_chestnuts': (SQUARE, chestnuts), 's_pumpkin': (SQUARE, pumpkin),
    # floor
    'newspaper': (SQUARE, newspaper), 'rug': (SQUARE, welcome_mat), 'persian': (SQUARE, persian),
    # extras
    'pigeon': (SQUARE, pigeon), 'plant': (SQUARE, plant), 'radio': (SQUARE, radio), 'painting': (SQUARE, painting),
    's_tinsel': (SQUARE, tinsel), 's_snowman': (SQUARE, snowman), 's_furcoat': (SQUARE, furcoat),
    's_parasol': (SQUARE, parasol),
    # founder-only (closed test)
    'founders_certificate': (SQUARE, founders_certificate), 'founders_lamp': (SQUARE, founders_lamp),
    'founders_pavilion': (SHELTER, founders_pavilion),
    # Founder Pack (paid): 'extra' slot
    'investor_plaque': (SQUARE, investor_plaque),
}
SEAT_FNS = {'cart': cart, 'armchair': armchair, 's_flamingo': flamingo}
PROP_FNS = {
    'financial_pages': (fin_idle, fin_active),
    'harmonica': (harm_idle, harm_active),
    'pigeon_bistro': (bistro_idle, bistro_active),
    'chess_board': (chess_idle, chess_active),
    'ticker_radio': (lambda: ticker_radio(False), lambda: ticker_radio(True)),
    'tea_set': (tea_idle, tea_active),
    'branch_gym': (lambda: branch(False), lambda: branch(True)),
    'marshmallow_pit': (lambda: firepit(False), lambda: firepit(True)),
    'founders_scissors': (scissors_idle, scissors_active),
}
MYSTERY_FNS = {'dumpster': crate, 'hamper': hamper}


def _short(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())[:6] or 'x'


def build():
    out = {'bg': {t: background(t) for t in ('day', 'sunset', 'night')}, 'bench': bench_svg(),
           'decor': {}, 'decor_frame': {}, 'props': {}, 'mystery': {}}
    out['decor']['bench'] = out['bench']
    out['decor_frame']['bench'] = 'seat'
    for i, (k, fn) in enumerate(SEAT_FNS.items()):
        out['decor'][k] = seat_svg(f'st{i}{_short(k)}', fn, k)
        out['decor_frame'][k] = 'seat'
    for i, (k, (size, fn)) in enumerate(DECOR_FNS.items()):
        ow, dw = (5.2, 3.2) if size == SHELTER else (4.0, 2.6)
        out['decor'][k] = item(f'd{i}{_short(k)}', size, ow, dw, fn, k)
        out['decor_frame'][k] = 'shelter' if size == SHELTER else 'square'
    for i, (k, (fi, fa)) in enumerate(PROP_FNS.items()):
        out['props'][k] = {'idle': item(f'p{i}i{_short(k)}', SQUARE, 4.0, 2.6, fi, k),
                           'active': item(f'p{i}a{_short(k)}', SQUARE, 4.0, 2.6, fa, k + ' (in use)')}
    for i, (k, fn) in enumerate(MYSTERY_FNS.items()):
        out['mystery'][k] = item(f'm{i}{_short(k)}', SQUARE, 4.0, 2.6, fn, k)
    # the founder plaque: same 480x600 frame as the bench, drawn right over it
    reset('fplq')
    W['o'], W['d'] = 3.0, 2.2
    out['founder_plaque'] = svg(480, 600, founder_plaque(), 'Founding Member plaque')
    W['o'], W['d'] = 4.0, 2.6
    return out


# --------------------------------------------------------------------------- data ids (for the check)
def _read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as fh:
        return fh.read()


NAME_RE = r"""name:\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")"""


def data_ids():
    """{group: [(id, name)]} parsed from src/data (the single source of truth for ids)."""
    def pairs(src, block=None):
        if block:
            src = src[src.index(block):]
            src = src[:src.index('];') + 2]
        res = []
        for m in re.finditer(r"id:\s*'([^']+)',\s*" + NAME_RE, src):
            res.append((m.group(1), (m.group(2) or m.group(3) or '').replace("\\'", "'")))
        return res
    return {
        'decor': pairs(_read('src/data/catalog.ts'), 'export const DECOR'),
        'seasonal': pairs(_read('src/data/seasonal.ts'), 'export const SEASONAL_DECOR'),
        'props': pairs(_read('src/data/props.ts'), 'export const PROPS'),
        'mystery': pairs(_read('src/data/mystery.ts')),
        'founders': pairs(_read('src/data/founders.ts')) if os.path.exists(os.path.join(ROOT, 'src/data/founders.ts')) else [],
        'investor': pairs(_read('src/data/founderPack.ts'), 'export const INVESTOR_DECOR'),
    }


def check(art):
    ids = data_ids()
    missing = []
    for g in ('decor', 'seasonal'):
        missing += [i for i, _ in ids[g] if i not in art['decor']]
    missing += [i for i, _ in ids['props'] if i not in art['props']]
    missing += [i for i, _ in ids['mystery'] if i not in art['mystery']]
    # founder items (src/data/founders.ts) need art too; their art may land before the data does
    founder_art = set(FOUNDER_DECOR_IDS) | set(FOUNDER_PROP_IDS)
    missing += [i for i, _ in ids['founders'] if i.startswith('founders_') and i not in art['decor'] and i not in art['props']]
    missing += [i for i, _ in ids['investor'] if i not in art['decor']]
    all_ids = {i for g in ids.values() for i, _ in g} | founder_art
    extra = [k for k in list(art['decor']) + list(art['props']) + list(art['mystery']) if k not in all_ids]
    counts = {g: len(v) for g, v in ids.items()}
    if missing or extra or min(v for g, v in counts.items() if g not in ('founders', 'investor')) == 0:
        raise SystemExit(f'ART/DATA MISMATCH  missing={missing} extra={extra} counts={counts}')
    return counts


def write_ts(art):
    j = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731
    lines = [
        '// GENERATED by scripts/art/gen_scene.py — do not edit.',
        '// Re-run: python3 -I scripts/art/gen_scene.py',
        '// Provisional scene art (SVG strings for react-native-svg <SvgXml>). Keys = data ids in src/data.',
        '/* eslint-disable */',
        '',
        "export type TimeOfDay = 'day' | 'sunset' | 'night';",
        "/** How a decor drawing is framed: 'seat' = same 480x600 frame as the bench (seat top y≈400),",
        " *  'shelter' = 240x240 square, 'square' = 160x160 square. All transparent. */",
        "export type DecorFrame = 'seat' | 'shelter' | 'square';",
        '',
        f'export const BACKGROUND_VIEWBOX = {{ width: {BG_W}, height: {BG_H}, horizonY: {HZ} }} as const;',
        '/** Where the 480x600 bench/character frame sits on the background (background units). */',
        f'export const BENCH_PLACEMENT = {j(BENCH_PLACE)} as const;',
        '',
        f'export const BACKGROUND_SVG: Record<TimeOfDay, string> = {j(art["bg"])};',
        '',
        f'export const BENCH_SVG: string = {j(art["bench"])};',
        '',
        f'export const DECOR_FRAME: Record<string, DecorFrame> = {j(art["decor_frame"])};',
        '',
        f'export const DECOR_SVG: Record<string, string> = {j(art["decor"])};',
        '',
        f'export const PROP_SVG: Record<string, {{ idle: string; active: string }}> = {j(art["props"])};',
        '',
        f'export const MYSTERY_SVG: Record<string, string> = {j(art["mystery"])};',
        '',
        '/** Founding Member plaque: same 480x600 frame as BENCH_SVG, so it lines up when drawn right over the bench. */',
        f'export const FOUNDER_PLAQUE_SVG: string = {j(art["founder_plaque"])};',
        '',
    ]
    os.makedirs(os.path.dirname(OUT_TS), exist_ok=True)
    with open(OUT_TS, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines))


if __name__ == '__main__':
    art = build()
    counts = check(art)
    write_ts(art)
    size = os.path.getsize(OUT_TS)
    print(f'ok: {counts}  -> {os.path.relpath(OUT_TS, ROOT)} ({size // 1024} KB)')
