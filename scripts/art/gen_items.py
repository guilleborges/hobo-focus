"""Generate Hobodoro item art: every gift / trash item and every achievement medal.

Same approved style as the scene art (warm ink outline, flat fill, one clipped
shade tone, light from the top-left). Reuses the helpers in gen_scene.py.

  GIFT_SVG[id]                    160x160, transparent (catalog.ts GIFTS + TRASH)
  ACHIEVEMENT_SVG[id].unlocked    160x160 medal: ribbon + gold rim + center drawing
  ACHIEVEMENT_SVG[id].locked      same medal in grey, center drawn as a flat silhouette
  GIFT_HALO_SVG[id], MEDAL_HALO_SVG   cream "sticker" rim drawn UNDER the art on dark palettes (Midnight),
                                  same trick as the tab icons (gen_icons_ui.halo). One rim fits every medal.

Output: src/art/items/items.generated.ts   (never edit by hand)
Usage:  python3 -I -B scripts/art/gen_items.py [--json /path/items.json]
Fails if any gift / trash / achievement id in src/data has no drawing (or a drawing has no id).
"""
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as cm  # noqa: E402
from common import INK, C, cr, f, oline  # noqa: E402
import gen_scene as g  # noqa: E402
from gen_scene import (S, SC, L, fillp, poly, rect, ell, blob, puff, shadow, circ, dot,  # noqa: E402
                       glow, T, star4, note, steam, clipped, item)
from gen_icons_ui import muted  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT_TS = os.path.join(ROOT, 'src', 'art', 'items', 'items.generated.ts')

CREAM, CARD, CARD_S = g.CREAM, g.CARD, g.CARD_S
GOLD, GOLD_S = g.GOLD, g.GOLD_S
SILK, SILK_S = g.SILK, g.SILK_S
RED, RED_S = g.RED, g.RED_S
GREEN, GREEN_S = g.GREEN, g.GREEN_S
TEAL, TEAL_S = g.TEAL, g.TEAL_S
WOOD, WOOD_S = g.WOOD, g.WOOD_S
STEEL, STEEL_S = g.STEEL, g.STEEL_S
PLUM, PLUM_S = '#7D5BA6', '#664893'
BLUE, BLUE_S = '#3F7CC4', '#33679F'
RUST, RUST_S = '#D9663B', '#B9532E'
ORANGE = '#EE8A3C'
WATER = '#8EC3DB'
DARK, DARK_S = '#4A3F37', '#3A312B'

# extra hand-lettered glyphs (same 6-unit grid as gen_scene._GLYPHS)
_a = g._arc
g._GLYPHS.update({
    'A': (4.0, [[(0, 6), (2, 0), (4, 6)], [(0.8, 4), (3.2, 4)]]),
    '!': (0.0, [[(0, 0), (0, 4.0)], [(0, 5.8), (0.05, 6)]]),
    '0': (3.6, [_a(1.8, 3, 1.8, 3, -90, 270)]),
    '6': (3.6, [_a(1.9, 1.9, 1.6, 1.9, -30, -180) + _a(1.8, 4.3, 1.8, 1.7, 180, 540)]),
    '7': (3.4, [[(0, 0), (3.4, 0), (1.2, 6)]]),
    '8': (3.6, [_a(1.8, 1.45, 1.5, 1.45, 90, 450), _a(1.8, 4.5, 1.8, 1.5, -90, 270)]),
    '9': (3.6, [_a(1.8, 2, 1.8, 2, 0, 360), [(3.6, 2), (3.3, 4.3)] + _a(1.75, 4.3, 1.6, 1.7, 0, 150)]),
})


def grp(inner, tf):
    return f'<g transform="{tf}">{inner}</g>'


def sparkle(x, y, r=7):
    return star4(x, y, r, GOLD, sw=1.8)


# =========================================================================== GIFTS (160x160)
def sandwich():
    s = [shadow(80, 140, 58, 6)]
    crust, crust_s, crumb = '#C98F4E', '#B07A3E', '#F6E3B8'
    p0, p1, h = (20, 76), (134, 64), 58

    def band(a, b):
        return poly([(p0[0], p0[1] + h * a), (p1[0], p1[1] + h * a), (p1[0], p1[1] + h * b), (p0[0], p0[1] + h * b)], 0, 0)
    front = poly([p0, p1, (p1[0], p1[1] + h), (p0[0], p0[1] + h)], 6)
    inner = (fillp(band(0, 0.34), crumb) + fillp(band(0.66, 1.01), crumb)
             + fillp(band(0.47, 0.58), RED) + fillp(band(0.58, 0.66), '#F5C842'))
    s.append(S(front, crumb, extra=clipped(front, inner)))
    s.append(L(f'M20,{f(76 + h * .58)} L134,{f(64 + h * .58)} M20,{f(76 + h * .66)} L134,{f(64 + h * .66)} '
               f'M20,{f(76 + h * .47)} L134,{f(64 + h * .47)}', 2))
    # frilly lettuce sticking out of both sides
    lt = [(12, 98), (30, 92), (50, 99), (70, 90), (90, 97), (110, 88), (128, 94), (144, 86)]
    lb = [(144, 96), (128, 104), (110, 98), (90, 107), (70, 100), (50, 109), (30, 102), (12, 108)]
    s.append(S(cr(lt + lb), '#8CC152', '#6FA43C', dx=-3, dy=-2, sw=3))
    # cheese corner drooping over the edge
    s.append(S('M98,105 L122,102 L116,118 C114,124 108,124 108,118 Z', '#F5C842', '#DDAE2C', dx=-2, dy=-2, sw=2.6))
    # top face = the crust triangle seen from above
    top = poly([p0, p1, (64, 24)], 8)
    s.append(S(top, crust, crust_s, dx=-4, dy=-3))
    s.append(fillp(poly([(32, 72), (122, 62), (64, 34)], 6, 0), crumb))
    for x, y in ((62, 54), (80, 60), (92, 56), (70, 64)):
        s.append(dot(x, y, 1.5, crust_s))
    s.append(L('M20,76 L134,64', 3))
    # fancy toothpick with a silk frill
    s.append(oline('M72,52 L84,8', 2.2, '#E8C990'))
    s.append(S(cr([(80, 20), (90, 8), (98, 16), (92, 24), (84, 24)]), SILK, SILK_S, dx=-2, dy=-2, sw=2.4))
    s.append(sparkle(140, 34, 7) + sparkle(24, 40, 4.5))
    return ''.join(s)


def sock():
    s = [shadow(92, 144, 50, 6)]
    body = cr([(46, 22), (94, 20), (96, 78), (112, 90), (134, 98), (144, 114), (136, 132), (110, 134), (76, 130),
               (56, 118), (48, 92)])
    stripes = ''.join(fillp(rect(20, y, 140, 10, 0, 0), g.C['sock2']) for y in range(44, 140, 20))
    heel = fillp(ell(54, 116, 18, 16), CREAM) + fillp(ell(140, 120, 16, 18), CREAM)
    cuff = fillp(rect(20, 0, 120, 38, 0, 0), CREAM) + L('M56,24 L56,36 M66,24 L66,36 M76,24 L76,36 M86,24 L86,36', 1.8, '#DCCBA8')
    s.append(S(body, g.C['sock1'], extra=clipped(body, stripes + heel + cuff)))
    s.append(L('M47,38 C62,40 80,40 95,37', 2.4))
    # four-leaf clover patch, stitched on
    s.append(S(rect(58, 56, 32, 30, 4), CREAM, '#E6D9C2', dx=-2, dy=-2, sw=2.6))
    s.append(L(rect(61.5, 59.5, 25, 23, 3, 0), 1.3, RED, ' stroke-dasharray="3 2.4"'))
    for dx, dy in ((-5, -5), (5, -5), (-5, 5), (5, 5)):
        s.append(S(ell(74 + dx, 70 + dy, 5.4), GREEN, sw=1.8))
    s.append(L('M74,70 C76,76 79,80 82,82', 1.8))
    s.append(sparkle(124, 40, 8) + sparkle(140, 66, 4.5) + sparkle(26, 70, 5))
    return ''.join(s)


def pizza():
    s = [shadow(80, 146, 40, 5)]
    gold_c, gold_cs = '#E0A458', '#C4873F'
    # the ghost of the slice that was (dashed), only the handle survived
    s.append(L('M30,62 L80,146 L130,62', 2.4, INK, ' stroke-dasharray="7 6" opacity="0.45"'))
    for x, y in ((74, 128), (88, 118), (70, 104), (84, 138)):
        s.append(fillp(ell(x, y, 2.4, 1.8), gold_cs))
    # leftover cheese with bite marks
    bite = [(124, 60), (112, 74), (100, 70), (90, 82), (78, 76), (66, 84), (56, 72), (44, 76), (36, 60)]
    ch = 'M30,58 L130,58' + g.scallop(bite, 0.32, (80, 40)) + ' Z'
    s.append(S(ch, '#F5C842', '#DDAE2C', dx=-2, dy=-3, sw=3))
    s.append(fillp(ell(98, 66, 7, 4.4), RED) + L('M91,66 C93,62 103,62 105,66', 1.4, RED_S))
    # the crust: a proud, golden handle
    crust = cr([(14, 56), (34, 38), (60, 28), (80, 26), (100, 28), (126, 38), (146, 56), (138, 68), (114, 58), (80, 52),
                (46, 58), (22, 68)])
    s.append(S(crust, gold_c, gold_cs, dx=-5, dy=-5))
    s.append(L('M36,44 C40,40 46,38 50,37 M70,32 L82,31 M104,34 C110,35 116,38 120,41', 2, '#9C6638'))
    s.append(sparkle(18, 26, 7) + sparkle(144, 22, 5) + sparkle(138, 100, 4.5))
    return ''.join(s)


def duck():
    s = [shadow(80, 140, 54, 6)]
    yel, yel_s = '#F5C842', '#DDAE2C'
    body = cr([(36, 104), (44, 86), (70, 82), (100, 86), (118, 74), (138, 78), (132, 100), (118, 126), (84, 136), (50, 130)])
    s.append(S(body, yel, yel_s, dx=-8, dy=-6))
    wing = cr([(78, 102), (100, 96), (118, 104), (106, 118), (86, 116)])
    s.append(S(wing, yel, yel_s, dx=-3, dy=-3, sw=3))
    s.append(L('M92,106 C98,104 104,106 108,110', 2))
    head = blob(60, 62, 26, 25, 9, 0.02)
    s.append(S(head, yel, yel_s, dx=-5, dy=-4))
    s.append(S('M36,64 C24,62 16,68 20,74 C26,78 36,76 40,72 Z', ORANGE, '#D9752C', dx=-2, dy=-2, sw=3))
    s.append(L('M20,70 C26,72 32,71 38,69', 1.8))
    # smug half-lidded eye
    s.append(S(ell(58, 56, 6.4, 6), CREAM, sw=2.2) + dot(57, 58, 3.2))
    s.append(fillp('M51.6,55 C53,50 63,50 64.4,55 Z', yel) + L('M51.6,55 C55,53.6 61,53.6 64.4,55', 2.4))
    s.append(fillp(ell(70, 72, 5, 3), '#F2A57A', ' opacity="0.7"'))
    # silk bow tie
    s.append(S('M60,90 L48,82 L48,98 Z M60,90 L72,82 L72,98 Z', SILK, sw=2.4) + S(ell(60, 90, 4), SILK_S, sw=2))
    # squeak lines
    s.append(L('M132,52 l8,-8 M138,64 l12,-3 M124,46 l2,-11', 2.6, INK, ' opacity="0.8"'))
    return ''.join(s)


def ticket():
    s = [shadow(80, 134, 60, 6)]
    pk, pk_s = '#F3C7B4', '#E3AF9B'
    d = ('M20,50 L140,50 L140,70 C132,70 132,84 140,84 L140,112 L20,112 L20,84 C28,84 28,70 20,70 Z')
    inner = (L('M48,54 L48,108', 1.8, '#B0766A', ' stroke-dasharray="3 3"')
             + T(94, 88, '1987', 24, '#B0766A', weight='900') + T(94, 104, 'LOTTO', 9.5, '#B0766A'))
    body = S(d, pk, pk_s, dx=-5, dy=-5, extra=inner)
    body += star4(34, 66, 7, GOLD, sw=1.8) + L('M28,84 l12,0 M28,92 l12,0 M28,100 l8,0', 1.6, '#B0766A')
    # curled corner
    body += S('M140,112 L140,94 C132,98 126,106 122,112 Z', '#FBE0D4', pk_s, dx=-2, dy=-2, sw=2.4)
    s.append(grp(body, 'rotate(-9 80 82)'))
    s.append(L('M124,30 C128,24 132,22 136,24 M118,22 l4,-10', 2.4, INK, ' opacity="0.7"'))
    s.append(T(130, 46, '?', 14, INK, weight='900'))
    return ''.join(s)


def umbrella():
    s = [shadow(80, 146, 40, 5)]
    # shaft + J handle
    s.append(oline('M80,40 L80,126 C80,140 62,142 60,128', 3.6, WOOD))
    # left half: still doing its job
    edge = [(18, 84), (36, 78), (58, 80), (80, 76)]
    left = 'M80,22 C52,22 22,44 18,84' + g.scallop(edge, 0.35, (60, 40)) + ' Z'
    pan = fillp('M80,22 C66,30 58,50 58,80 L36,78 C40,52 56,30 80,22 Z', CREAM)
    s.append(S(left, RED, RED_S, dx=-5, dy=-5, extra=clipped(left, pan)))
    # right half: blown inside out, pointing at the sky
    right = cr([(80, 78), (98, 64), (118, 40), (140, 18), (132, 34), (122, 26), (112, 40), (102, 34), (90, 56)])
    s.append(S(right, RED, RED_S, dx=-3, dy=-3))
    s.append(L('M80,76 L138,22 M80,76 L104,38', 2, INK))
    s.append(L('M122,52 L146,46', 2.4))  # one stray rib
    s.append(S(ell(80, 20, 4.6), GOLD, sw=2.2))
    # rain falls on the unprotected half only
    for x, y in ((118, 74), (136, 88), (108, 104), (140, 120), (122, 130)):
        s.append(S(f'M{x},{y - 9} C{x + 5},{y - 2} {x + 5},{y + 4} {x},{y + 4} C{x - 5},{y + 4} {x - 5},{y - 2} {x},{y - 9} Z',
                   WATER, sw=1.8))
    return ''.join(s)


def airpod():
    s = [shadow(80, 142, 60, 6)]
    # plum velvet cushion with gold tassels
    cush = cr([(22, 108), (40, 92), (80, 88), (120, 92), (138, 108), (122, 128), (80, 134), (38, 128)])
    s.append(S(cush, PLUM, PLUM_S, dx=-7, dy=-6))
    s.append(L('M40,104 C60,112 100,112 120,104', 1.8, '#5A3E85'))
    for x, y in ((24, 108), (136, 108)):
        s.append(S(f'M{x},{y} L{x - 6},{y + 16} L{x + 6},{y + 16} Z', GOLD, GOLD_S, dx=-1, dy=-1, sw=2))
    s.append(S(ell(80, 110, 3.6), GOLD, sw=1.6))
    # the lonely single earbud (generic, no logo)
    bud = ('M64,64 C64,50 76,44 86,48 C96,52 98,64 92,72 L102,98 C104,104 96,108 92,102 L80,78 C70,78 64,72 64,64 Z')
    s.append(grp(S(bud, '#FBF8F2', '#DCE4EA', dx=-4, dy=-4) + S(ell(76, 62, 5.4, 4.6), '#4A4F55', sw=1.8)
                 + L('M93,94 L97,102', 2), 'translate(82 84) scale(1.3) translate(-82 -78)'))
    s.append(note(118, 52, 0.75) + sparkle(42, 54, 6) + sparkle(130, 80, 4.5))
    return ''.join(s)


def key():
    s = [shadow(80, 140, 54, 6)]
    brass, brass_s = '#D3A443', '#B38730'
    k = ''
    # shaft + bit
    k += S(rect(56, 74, 86, 12, 5), brass, brass_s, dx=-2, dy=-3)
    k += S(poly([(118, 84), (140, 84), (140, 104), (132, 104), (132, 96), (126, 96), (126, 104), (118, 104)], 2),
           brass, brass_s, dx=-2, dy=-2)
    k += L('M74,74 L74,86 M80,74 L80,86', 2)
    # ornate trefoil bow
    for cx, cy in ((26, 80), (38, 64), (38, 96)):
        k += S(ell(cx, cy, 14), brass, brass_s, dx=-3, dy=-3)
    k += S(ell(44, 80, 16), brass, brass_s, dx=-3, dy=-3)
    k += S(ell(44, 80, 6), CREAM, sw=2.4)
    for cx, cy in ((26, 80), (38, 64), (38, 96)):
        k += S(ell(cx, cy, 4), CREAM, sw=2)
    s.append(grp(k, 'rotate(-28 80 80)'))
    # luggage tag with a question mark
    s.append(L('M56,70 C70,52 86,46 96,40', 1.8))
    s.append(S(poly([(92, 30), (126, 18), (134, 40), (100, 52)], 4), CREAM, '#E6D9C2', dx=-2, dy=-2, sw=2.6,
               extra=T(114, 43, '?', 18, RED, weight='900', extra=' transform="rotate(-18 114 36)"')))
    s.append(S(ell(97, 39, 2.6), WOOD, sw=1.4))
    s.append(sparkle(140, 120, 6) + sparkle(24, 124, 4))
    return ''.join(s)


def ring():
    s = [shadow(80, 140, 46, 6)]
    # the gold band, tilted
    band_o = ell(80, 104, 40, 26)
    band_i = ell(80, 106, 28, 16)
    s.append(f'<path d="{band_o} {band_i}" fill="{GOLD}" fill-rule="evenodd"/>')
    s.append(clipped(band_o, f'<path d="M30,112 C50,138 110,138 130,112 L130,140 L30,140 Z" fill="{GOLD_S}"/>'))
    s.append(f'<path d="{band_o}" fill="none" stroke="{INK}" stroke-width="4"/>')
    s.append(f'<path d="{band_i}" fill="none" stroke="{INK}" stroke-width="3"/>')
    # setting + the big dangly gem (it was an earring once)
    s.append(S(rect(68, 70, 24, 10, 3), GOLD, GOLD_S, dx=-2, dy=-2, sw=2.8))
    s.append(oline('M80,70 C80,62 74,58 74,52', 2, GOLD))
    gem = 'M74,52 C60,46 58,26 74,14 C90,26 88,46 74,52 Z'
    s.append(S(gem, '#E87FA3', '#C95F86', dx=-4, dy=-3))
    s.append(L('M74,16 L74,50 M64,32 L84,32', 1.4, '#C95F86'))
    s.append(fillp('M68,26 C68,22 70,20 72,19 C70,24 70,28 70,30 Z', '#FFFFFF', ' opacity="0.8"'))
    # the earring hook, still attached
    s.append(oline('M74,14 C74,4 92,2 94,14 C95,20 92,26 90,28', 1.4, GOLD))
    s.append(sparkle(112, 34, 8) + sparkle(130, 60, 4.5) + sparkle(36, 64, 5))
    return ''.join(s)


def trophy():
    s = [shadow(80, 146, 50, 6)]
    # base + plaque
    s.append(S(rect(40, 124, 80, 18, 4), WOOD, WOOD_S, dx=-4, dy=-3))
    s.append(S(rect(50, 104, 60, 22, 3), WOOD, WOOD_S, dx=-4, dy=-3))
    s.append(S(rect(60, 108, 40, 14, 2), GOLD, GOLD_S, dx=-1, dy=-1, sw=2.2, extra=T(80, 120, '3RD', 10, INK, weight='900')))
    # cup with handles
    s.append(oline('M50,66 C34,66 34,86 56,88 M110,66 C126,66 126,86 104,88', 3.6, GOLD))
    s.append(S(rect(70, 92, 20, 14, 2), GOLD, GOLD_S, dx=-2, dy=-1, sw=3))
    cup = 'M48,60 L112,60 C112,84 98,96 80,96 C62,96 48,84 48,60 Z'
    s.append(S(cup, GOLD, GOLD_S, dx=-6, dy=-5))
    s.append(fillp('M56,66 C56,78 60,84 64,86 C60,78 60,72 60,66 Z', '#F2D77A'))
    # the bowling pin on top
    pin = 'M80,14 C88,14 90,24 86,32 C84,36 92,44 92,52 C92,58 88,62 80,62 C72,62 68,58 68,52 C68,44 76,36 74,32 C70,24 72,14 80,14 Z'
    stripes = fillp(rect(60, 30, 40, 3.4, 0, 0), RED) + fillp(rect(60, 36, 40, 3.4, 0, 0), RED)
    s.append(S(pin, CREAM, '#E6D9C2', dx=-4, dy=-3, extra=clipped(pin, stripes)))
    s.append(sparkle(122, 30, 7) + sparkle(34, 40, 4.5))
    return ''.join(s)


def rolex():
    s = [shadow(70, 140, 56, 6)]
    # gold bracelet links
    for y0, y1 in ((10, 46), (100, 136)):
        s.append(S(poly([(52, y0), (88, y0), (86, y1), (54, y1)], 4), GOLD, GOLD_S, dx=-4, dy=0))
        s.append(L(' '.join(f'M54,{y} L86,{y}' for y in range(y0 + 8, y1, 8)), 1.6, GOLD_S))
    # case + dial
    s.append(S(ell(70, 73, 36), GOLD, GOLD_S, dx=-5, dy=-5))
    s.append(S(ell(70, 73, 26), CREAM, '#EADFCB', dx=-3, dy=-3, sw=2.6))
    for a in range(0, 360, 30):
        r0, r1 = (20, 24) if a % 90 else (17, 24)
        x0, y0 = 70 + r0 * math.sin(math.radians(a)), 73 - r0 * math.cos(math.radians(a))
        x1, y1 = 70 + r1 * math.sin(math.radians(a)), 73 - r1 * math.cos(math.radians(a))
        s.append(L(f'M{f(x0)},{f(y0)} L{f(x1)},{f(y1)}', 1.8 if a % 90 else 2.6))
    s.append(L('M70,73 L70,56 M70,73 L82,80', 3) + L('M70,73 L58,58', 1.4, RED) + dot(70, 73, 2.6))
    s.append(S(rect(104, 68, 8, 10, 2), GOLD, sw=2.2))
    # the price tag with the "brand"
    s.append(L('M88,104 C100,112 106,114 110,114', 1.8))
    tag = poly([(104, 104), (154, 112), (150, 138), (100, 130)], 4)
    s.append(S(tag, CREAM, '#E6D9C2', dx=-2, dy=-2, sw=2.6,
               extra=T(127, 126, 'ROLECKS', 8.6, INK, weight='900', fit=40, extra=' transform="rotate(9 127 121)"')))
    s.append(S(ell(108, 113, 2.4), WOOD, sw=1.2))
    s.append(sparkle(124, 30, 8) + sparkle(18, 40, 5))
    return ''.join(s)


def feather():
    s = [shadow(80, 142, 48, 5)]
    s.append(glow(80, 76, 66, '#FFE38A', 0.18))
    a, b, w = (128, 14), (40, 132), 26
    Lx = math.hypot(b[0] - a[0], b[1] - a[1])
    ux, uy = (b[0] - a[0]) / Lx, (b[1] - a[1]) / Lx
    vx, vy = -uy, ux
    P = lambda t, k: (a[0] + ux * Lx * t + vx * k, a[1] + uy * Lx * t + vy * k)  # noqa: E731
    pts = [P(0, 0), P(0.12, w * .7), P(0.3, w), P(0.42, w * .7), P(0.47, w * .95), P(0.66, w * .7), P(0.8, w * .2), P(0.82, 0),
           P(0.78, -w * .4), P(0.6, -w * .85), P(0.5, -w * .6), P(0.4, -w * .9), P(0.15, -w * .7)]
    body = cr(pts)
    s.append(S(body, '#E8C04A', '#C9A227', dx=-5, dy=-5))
    barbs = ''.join(L(f'M{f(P(t, 0)[0])},{f(P(t, 0)[1])} L{f(P(t + .07, sgn * w * .7)[0])},{f(P(t + .07, sgn * w * .7)[1])}', 1.6, '#A8861C')
                    for t in (0.14, 0.26, 0.52, 0.62) for sgn in (1, -1))
    s.append(barbs)
    q0, q1 = P(0.04, 0), P(1.0, 0)
    s.append(oline(f'M{f(q0[0])},{f(q0[1])} L{f(q1[0])},{f(q1[1])}', 2.4, '#F6E3A0'))
    s.append(fillp(cr([P(0.1, w * .3), P(0.25, w * .65), P(0.3, w * .4)]), '#FFF3C4', ' opacity="0.85"'))
    # silk ribbon tied on the quill (it's an heirloom now)
    bx, by = P(0.86, 0)
    s.append(S(f'M{f(bx)},{f(by)} L{f(bx - 14)},{f(by - 10)} L{f(bx - 12)},{f(by + 6)} Z M{f(bx)},{f(by)} L{f(bx + 14)},{f(by + 6)} '
               f'L{f(bx + 2)},{f(by + 14)} Z', SILK, sw=2.2) + S(ell(bx, by, 3.6), SILK_S, sw=1.8))
    s.append(sparkle(36, 40, 9) + sparkle(138, 70, 6) + sparkle(110, 124, 5) + sparkle(58, 18, 4))
    return ''.join(s)


# ---------------------------------------------------------------- trash (charming, never gross)
def peel():
    s = [shadow(80, 140, 60, 6)]
    yel, yel_s, inner = '#F2C84B', '#D9AE34', '#FFF1C2'
    # three floppy flaps (the peel's inside, cream, shows on the drooping tips)
    left = cr([(72, 82), (52, 72), (32, 82), (20, 104), (18, 128), (28, 128), (32, 106), (44, 94), (68, 100)])
    right = cr([(88, 82), (108, 72), (128, 82), (140, 104), (142, 128), (132, 128), (128, 106), (116, 94), (92, 100)])
    s.append(S(left, yel, yel_s, dx=4, dy=-4, extra=fillp(cr([(22, 128), (24, 108), (30, 96), (34, 104), (30, 120)]), inner)))
    s.append(S(right, yel, yel_s, dx=-4, dy=-4, extra=fillp(cr([(138, 128), (136, 108), (130, 96), (126, 104), (130, 120)]), inner)))
    body = cr([(71, 74), (89, 74), (94, 104), (92, 124), (68, 124), (66, 104)])
    s.append(S(body, yel, yel_s, dx=-5, dy=-3))
    front = cr([(70, 104), (90, 104), (98, 124), (96, 140), (84, 142), (76, 130)])
    s.append(S(front, yel, yel_s, dx=-3, dy=-3, extra=fillp(cr([(86, 140), (94, 138), (92, 128), (84, 130)]), inner)))
    s.append(L('M80,80 C79,88 80,94 80,102', 1.6, yel_s))
    s.append(S(rect(74, 62, 12, 14, 3), '#7A5638', sw=2.6))
    # tiny "caution" flag stuck in it
    s.append(oline('M110,118 L116,36', 1.6, WOOD))
    flag = poly([(116, 36), (150, 46), (114, 60)], 3)
    s.append(S(flag, ORANGE, '#D9752C', dx=-2, dy=-2, sw=2.6, extra=T(126, 54, '!', 13, INK, weight='900')))
    # slip swoosh
    s.append(L('M18,72 C24,58 38,54 48,60 M24,80 c6,-6 12,-7 18,-4', 2.4, INK, ' opacity="0.6"'))
    return ''.join(s)


def wetpaper():
    s = [shadow(80, 148, 46, 5)]
    paper, paper_s = '#DCE0DA', '#C3CAC6'
    # hung out to dry, under its own personal rain cloud
    s.append(L('M4,48 C50,58 110,58 156,46', 2.4, '#8A6E52'))
    d = cr([(38, 52), (80, 56), (122, 52), (126, 84), (124, 120), (112, 132), (100, 124), (80, 132), (60, 124), (48, 132),
            (36, 120), (34, 84)])
    inner = (T(80, 78, 'NEWS', 14, '#6E7782', weight='900') + L('M46,86 L114,86', 2, '#8F98A1')
             + L('M48,96 L74,96 M48,104 L72,104 M48,112 L70,112 M88,96 L112,96 M88,104 L112,104 M88,112 L108,112', 1.8, '#A3ABB2'))
    s.append(S(d, paper, paper_s, dx=-5, dy=-5, extra=inner))
    for x in (50, 110):
        s.append(S(rect(x - 4, 44, 8, 20, 2), WOOD, WOOD_S, dx=-1, dy=-1, sw=2.4))
    for x, y in ((48, 146), (112, 142), (80, 150)):
        s.append(S(f'M{x},{y - 9} C{x + 4},{y - 2} {x + 4},{y + 3} {x},{y + 3} C{x - 4},{y + 3} {x - 4},{y - 2} {x},{y - 9} Z',
                   WATER, sw=1.6))
    cloud = puff(80, 20, 30, 11, 8, 0.4)
    s.append(S(cloud, '#C9D3DA', '#AFBCC6', dx=-3, dy=-3, sw=3))
    for x, y in ((58, 42), (100, 40)):
        s.append(S(f'M{x},{y - 7} C{x + 3},{y - 2} {x + 3},{y + 2} {x},{y + 2} C{x - 3},{y + 2} {x - 3},{y - 2} {x},{y - 7} Z',
                   WATER, sw=1.4))
    return ''.join(s)


def rat():
    s = [shadow(80, 146, 48, 6)]
    grey, grey_s, pink = '#A2A6AB', '#868B91', '#F2A9B4'
    s.append(L('M104,132 C130,140 148,126 140,108 C134,96 120,102 126,112', 4, pink) + L('M104,132 C130,140 148,126 140,108', 1.2, INK, ' opacity="0.5"'))
    body = cr([(80, 66), (106, 80), (114, 110), (106, 138), (80, 144), (54, 138), (46, 110), (54, 80)])
    s.append(S(body, grey, grey_s, dx=-6, dy=-5))
    s.append(fillp(ell(80, 118, 18, 20), '#C6C9CC'))
    for x in (64, 96):
        s.append(S(ell(x, 142, 9, 5), pink, sw=2.2))
    # crossed arms
    s.append(S(cr([(54, 96), (82, 104), (106, 100), (106, 110), (80, 116), (54, 108)]), grey, grey_s, dx=-2, dy=-3, sw=3))
    s.append(S(ell(52, 104, 5), pink, sw=2) + S(ell(108, 104, 5), pink, sw=2))
    s.append(L('M80,104 L82,114', 2))
    # head with big ears
    for x in (52, 108):
        s.append(S(ell(x, 34, 16), grey, grey_s, dx=-3, dy=-3) + fillp(ell(x, 35, 9), pink))
    head = cr([(80, 30), (104, 40), (108, 60), (92, 78), (80, 82), (68, 78), (52, 60), (56, 40)])
    s.append(S(head, grey, grey_s, dx=-4, dy=-4))
    # scowl: one eye extra squinty, the other glaring
    s.append(S(ell(70, 54, 5, 4.6), CREAM, sw=2) + dot(71, 55, 2.6))
    s.append(L('M86,56 L96,55', 2.6))
    s.append(L('M62,44 L76,49 M84,49 L98,43', 3.2))
    s.append(S(ell(80, 68, 5, 4), pink, sw=2))
    s.append(L('M74,76 C78,73 82,73 86,76', 2.2))
    s.append(L('M64,68 L44,64 M64,72 L46,74 M96,68 L116,64 M96,72 L114,74', 1.4, INK, ' opacity="0.7"'))
    # steam puff (comic, not sad)
    s.append(S(puff(128, 26, 14, 9, 6, 0.4), '#FBF8F2', '#E2E6EA', dx=-2, dy=-2, sw=2.4))
    s.append(L('M116,40 C112,44 110,48 108,50', 2, INK, ' opacity="0.6"'))
    return ''.join(s)


def gum():
    s = [shadow(80, 140, 56, 6)]
    # foil wrapper
    s.append(S(poly([(22, 118), (130, 110), (142, 132), (28, 140)], 3), STEEL, STEEL_S, dx=-3, dy=-3, sw=3))
    s.append(L('M40,124 L52,130 M96,118 L110,126', 1.4, '#FFFFFF'))
    pk, pk_s = '#F2A3BC', '#DD86A3'
    wad = cr([(46, 116), (40, 92), (52, 68), (74, 62), (96, 66), (116, 80), (120, 104), (108, 122), (78, 128)])
    s.append(S(wad, pk, pk_s, dx=-7, dy=-6))
    s.append(L('M58,80 C62,76 68,76 72,78 M98,104 c4,-2 8,-1 10,2', 1.8, pk_s))
    # bored face: unimpressed lids, flat mouth
    for x in (68, 92):
        s.append(S(ell(x, 94, 5.6, 5), CREAM, sw=2) + dot(x, 96, 2.6)
                 + fillp(f'M{x - 5.6},93 C{x - 4},88 {x + 4},88 {x + 5.6},93 Z', pk) + L(f'M{x - 5.6},93 L{x + 5.6},93', 2.4))
    s.append(L('M74,110 L88,110', 2.4))
    # the flavor, leaving
    s.append(L('M108,64 C116,54 108,46 116,38 C122,32 120,24 126,18', 2.6, '#C9A6E0', ' stroke-dasharray="5 5"'))
    s.append(star4(130, 14, 6, '#E3D2F0', sw=1.6))
    return ''.join(s)


GIFT_FNS = {
    'sandwich': sandwich, 'sock': sock, 'pizza': pizza, 'duck': duck, 'ticket': ticket, 'umbrella': umbrella,
    'airpod': airpod, 'key': key, 'ring': ring, 'trophy': trophy, 'rolex': rolex, 'feather': feather,
    'peel': peel, 'wetpaper': wetpaper, 'rat': rat, 'gum': gum,
}


# =========================================================================== ACHIEVEMENT CENTERS (100x100 box)
def c_bench():
    s = []
    s.append(oline('M28,30 L28,66 M72,30 L72,66', 3, g.C['iron']))
    s.append(S(rect(14, 26, 72, 12, 3), g.C['back'], g.C['back_s'], dx=-2, dy=-2))
    s.append(S(rect(14, 42, 72, 12, 3), g.C['back'], g.C['back_s'], dx=-2, dy=-2))
    s.append(oline('M24,66 C24,76 20,80 14,84 M76,66 C76,76 80,80 86,84', 3.6, g.C['iron']))
    s.append(S(rect(8, 58, 84, 12, 3), WOOD, WOOD_S, dx=-3, dy=-2))
    return ''.join(s)


def c_tophat():
    s = []
    hat = 'M30,70 L34,22 C34,16 66,16 66,22 L70,70 Z'
    s.append(S(hat, DARK, DARK_S, dx=-5, dy=-3))
    s.append(fillp('M32.6,54 L67.4,54 L68.3,64 L31.7,64 Z', SILK) + L('M32.6,54 L67.4,54 M31.7,64 L68.3,64', 2.4))
    s.append(S(ell(50, 72, 34, 8), DARK, DARK_S, dx=-3, dy=-2))
    s.append(L('M38,26 L36,48', 2.4, '#7A6E64'))
    return grp(''.join(s), 'rotate(-10 50 50)') + sparkle(82, 24, 7)


def c_monocle():
    s = []
    s.append(oline('M20,22 C32,10 54,10 68,20', 5, g.C['beard']))
    s.append(oline('M68,62 C76,80 70,92 60,94', 1.6, GOLD))
    s.append(S(ell(46, 50, 25), GOLD, GOLD_S, dx=-3, dy=-3))
    s.append(S(ell(46, 50, 18), '#DCEBEF', '#C3D9DF', dx=-3, dy=-3, sw=3))
    s.append(S(ell(46, 52, 8, 7), CREAM, sw=2.4) + dot(48, 53, 4))
    s.append(L('M34,44 Q37,38 43,37', 2.4, '#FFFFFF'))
    return ''.join(s)


def c_crown():
    s = []
    crown = 'M14,74 L12,30 L32,48 L50,20 L68,48 L88,30 L86,74 Z'
    s.append(S(crown, GOLD, GOLD_S, dx=-5, dy=-4))
    s.append(S(rect(12, 66, 76, 14, 3), GOLD, GOLD_S, dx=-3, dy=-2))
    # bottle-cap jewels
    for x in (28, 50, 72):
        s.append(S(ell(x, 73, 5), RED, RED_S, dx=-1, dy=-1, sw=2))
    for x, y in ((12, 28), (50, 18), (88, 28)):
        s.append(S(ell(x, y, 5), CREAM, sw=2.4))
    s.append(L('M50,30 L50,60', 1.8, GOLD_S))
    return ''.join(s)


def c_hourglass():
    s = []
    glass = 'M30,18 L70,18 C70,36 56,44 54,50 C56,56 70,64 70,82 L30,82 C30,64 44,56 46,50 C44,44 30,36 30,18 Z'
    sand = fillp('M38,34 L62,34 C60,42 52,46 50,50 C48,46 40,42 38,34 Z', '#E6B85C') + fillp('M36,80 C38,68 46,64 50,62 C54,64 62,68 64,80 Z', '#E6B85C')
    s.append(S(glass, '#DCEBEF', extra=clipped(glass, sand)))
    s.append(L('M50,50 L50,64', 1.6, '#C79A40'))
    for y in (12, 82):
        s.append(S(rect(22, y, 56, 8, 3), WOOD, WOOD_S, dx=-2, dy=-2))
    s.append(oline('M26,20 L26,82 M74,20 L74,82', 2.4, WOOD))
    return ''.join(s)


def c_factory():
    s = []
    s.append(S(rect(64, 10, 14, 42, 2), RED, RED_S, dx=-2, dy=-2) + L('M64,18 L78,18', 2, CREAM))
    s.append(S(puff(80, 6, 12, 6, 6, 0.4), '#FBF8F2', sw=2.2))
    body = poly([(12, 48), (30, 34), (30, 48), (48, 34), (48, 48), (66, 34), (88, 34), (88, 86), (12, 86)], 3)
    s.append(S(body, CARD, CARD_S, dx=-4, dy=-3))
    s.append(L('M18,58 L82,58', 1.4, CARD_S))
    for x in (20, 40):
        s.append(S(rect(x, 62, 12, 10, 2), '#FFD98A', sw=2.2))
    s.append(S('M58,86 L58,66 C58,60 74,60 74,66 L74,86 Z', '#5A3E2A', sw=2.4))
    return ''.join(s)


def c_laurel():
    s = []
    for side in (-1, 1):
        stem = f'M50,88 C{50 + side * 30},84 {50 + side * 40},56 {50 + side * 30},18'
        s.append(L(stem, 2.6, GREEN_S))
        for i in range(6):
            t = i / 6
            x = 50 + side * (6 + 30 * math.sin(math.pi * (0.15 + t * 0.7)) + t * 6)
            y = 84 - t * 64
            rot = side * (20 + t * 30)
            lf = f'M{f(x)},{f(y)} c-6,-4 -6,-14 0,-18 c6,4 6,14 0,18 Z'
            s.append(grp(S(lf, GREEN, GREEN_S, dx=-1.5, dy=-1.5, sw=2.2), f'rotate({f(rot)} {f(x)} {f(y)})'))
    s.append(star4(50, 50, 18, GOLD, sw=3))
    return ''.join(s)


def c_calendar():
    s = []
    s.append(S(rect(14, 18, 72, 70, 6), CREAM, '#E6D9C2', dx=-3, dy=-3))
    s.append(S(rect(14, 18, 72, 18, 6), RED, RED_S, dx=-2, dy=-2))
    for x in (30, 50, 70):
        s.append(oline(f'M{x},10 L{x},24', 2.4, STEEL))
    s.append(T(50, 76, '7', 34, INK, weight='900'))
    for x, y in ((22, 46), (22, 58), (78, 46), (78, 58), (22, 70), (78, 70)):
        s.append(L(f'M{x - 3},{y} l2.6,3 l4,-6', 2.2, GREEN))
    return ''.join(s)


def c_column():
    s = []
    s.append(S(rect(14, 80, 72, 10, 2), '#E8E2D6', '#CFC6B5', dx=-2, dy=-2))
    shaft = rect(26, 28, 48, 54, 2, 0)
    s.append(S(shaft, '#F1EBE0', '#D9D0C0', dx=-5, dy=0, extra=L('M36,30 L36,80 M46,30 L46,80 M56,30 L56,80 M66,30 L66,80', 1.6, '#BFB5A3')))
    s.append(S(rect(18, 20, 64, 10, 2), '#E8E2D6', '#CFC6B5', dx=-2, dy=-2))
    for x in (20, 80):
        s.append(S(ell(x, 25, 6), '#E8E2D6', sw=2.4) + L(f'M{x},25 m-2,0 a2,2 0 1,1 2,2', 1.4))
    s.append(S(rect(30, 10, 40, 10, 3), SILK, SILK_S, dx=-2, dy=-2, sw=2.6))  # community sash on top
    return ''.join(s)


def c_diamond():
    s = []
    gem = poly([(22, 38), (34, 22), (66, 22), (78, 38), (50, 84)], 3)
    s.append(S(gem, '#9FD6E8', '#6FB4CF', dx=-5, dy=-4))
    s.append(L('M22,38 L78,38 M34,22 L42,38 L50,22 L58,38 L66,22 M42,38 L50,84 L58,38', 2))
    s.append(fillp('M36,26 L44,26 L40,34 Z', '#FFFFFF', ' opacity="0.8"'))
    s.append(sparkle(82, 18, 8) + sparkle(18, 70, 5))
    return ''.join(s)


def c_armchair():
    s = []
    s.append(S(cr([(22, 54), (24, 24), (50, 16), (76, 24), (78, 54)]), PLUM, PLUM_S, dx=-4, dy=-3))
    s.append(L('M38,26 l0,0 M50,24 l0,0 M62,26 l0,0', 4, PLUM_S))
    s.append(S(rect(20, 52, 60, 18, 6), '#9B7BC2', PLUM_S, dx=-3, dy=-3))
    for x in (8, 76):
        s.append(S(rect(x, 42, 16, 34, 7), PLUM, PLUM_S, dx=-3, dy=-2))
    s.append(oline('M18,76 L16,88 M82,76 L84,88', 3, WOOD))
    s.append(sparkle(86, 18, 6))
    return ''.join(s)


def c_cups():
    s = []

    def cup(cx, rot):
        c = S(poly([(cx - 14, 34), (cx + 14, 34), (cx + 11, 76), (cx - 11, 76)], 4), STEEL, STEEL_S, dx=-4, dy=-2)
        c += S(ell(cx, 34, 14, 4), '#C99868', sw=2.4)
        hx = cx + (14 if rot > 0 else -14)
        sx = 1 if rot > 0 else -1
        c += L(f'M{hx - sx * 1},{44} C{hx + sx * 12},{44} {hx + sx * 12},{64} {hx - sx * 2},{64}', 3)
        return grp(c, f'rotate({rot} {cx} 76)')
    s.append(cup(34, -14) + cup(66, 14))
    s.append(star4(50, 20, 9, GOLD, sw=2) + L('M36,14 l-4,-6 M64,14 l4,-6', 2.4))
    return ''.join(s)


def c_box():
    s = []
    s.append(S(poly([(14, 40), (86, 40), (86, 88), (14, 88)], 4), CARD, CARD_S, dx=-5, dy=-4))
    s.append(S(poly([(10, 30), (90, 30), (90, 44), (10, 44)], 3), CARD, CARD_S, dx=-2, dy=-2))
    s.append(fillp(rect(44, 30, 12, 58, 0, 0), SILK) + L('M44,30 L44,88 M56,30 L56,88', 2))
    s.append(S(cr([(48, 28), (30, 12), (22, 20), (30, 32)]), SILK, SILK_S, dx=-2, dy=-2, sw=2.6))
    s.append(S(cr([(52, 28), (70, 12), (78, 20), (70, 32)]), SILK, SILK_S, dx=-2, dy=-2, sw=2.6))
    s.append(S(ell(50, 30, 6, 5), SILK_S, sw=2.4))
    s.append(T(30, 76, '?', 22, INK, weight='900') + T(72, 76, '?', 16, INK, weight='900'))
    return ''.join(s)


def c_scroll():
    s = []
    s.append(S(rect(22, 16, 56, 66, 2), '#F6E7C4', '#E3CFA2', dx=-4, dy=-3))
    for y in (14, 84):
        s.append(S(rect(14, y - 6, 72, 12, 6), '#E8D5A8', '#CDB683', dx=-2, dy=-2))
    s.append(L('M30,30 L70,30 M30,40 L66,40 M30,50 L70,50 M30,60 L56,60', 2, '#8E6B47'))
    # wax seal made from a bottle cap
    pts = []
    for i in range(28):
        a = math.pi * 2 * i / 28
        r = 12 if i % 2 == 0 else 10.4
        pts.append((66 + r * math.cos(a), 68 + r * math.sin(a)))
    s.append(S(cr(pts, t=0.8), RED, RED_S, dx=-2, dy=-2, sw=2.4) + S(ell(66, 68, 6), '#D9584A', sw=1.6))
    s.append(S('M60,78 L56,92 L62,88 L64,94 L66,80 Z', RED, sw=1.8))
    return ''.join(s)


def c_clock():
    s = []
    for x in (26, 74):
        s.append(S(ell(x, 22, 10, 8), GOLD, GOLD_S, dx=-2, dy=-2))
    s.append(oline('M32,80 L24,90 M68,80 L76,90', 3, DARK))
    s.append(S(ell(50, 54, 32), RED, RED_S, dx=-4, dy=-4))
    s.append(S(ell(50, 54, 24), CREAM, '#EADFCB', dx=-2, dy=-2, sw=2.6))
    s.append(L('M50,54 L50,38 M50,54 L62,58', 3) + dot(50, 54, 2.4))
    s.append(L('M50,32 l0,3 M50,76 l0,-3 M28,54 l3,0 M72,54 l-3,0', 2))
    s.append(S(ell(80, 80, 14), GREEN, '#5A7B4E', dx=-2, dy=-2, sw=2.6, extra=T(80, 86, '+', 14, CREAM, weight='900')))
    return ''.join(s)


def c_sunrise():
    s = []
    for i in range(7):
        a = math.radians(180 + 15 + i * 25)
        x0, y0 = 50 + 30 * math.cos(a), 64 + 30 * math.sin(a)
        x1, y1 = 50 + 42 * math.cos(a), 64 + 42 * math.sin(a)
        s.append(oline(f'M{f(x0)},{f(y0)} L{f(x1)},{f(y1)}', 2.4, '#FFB866'))
    sun = 'M24,64 C24,48 36,38 50,38 C64,38 76,48 76,64 Z'
    s.append(S(sun, '#FFD25E', '#F2B640', dx=-4, dy=-3))
    s.append(S(rect(8, 62, 84, 22, 4), GREEN, GREEN_S, dx=-2, dy=-2))
    # small bird with a tiny tie, already at work
    s.append(S(blob(70, 30, 9, 7, 7, 0.02), '#A2AAB3', '#858F99', dx=-2, dy=-2, sw=2.4))
    s.append(S('M78,28 L86,30 L78,32 Z', ORANGE, sw=1.6) + dot(73, 28, 1.6))
    s.append(S('M68,36 L66,44 L70,44 Z', RED, sw=1.4))
    return ''.join(s)


def c_owl():
    s = []
    s.append(S('M70,14 C56,18 54,38 68,44 C58,44 52,34 56,24 C58,18 64,14 70,14 Z', '#F4ECDD', sw=2.4))
    body = cr([(50, 22), (72, 30), (80, 56), (72, 84), (50, 90), (28, 84), (20, 56), (28, 30)])
    s.append(S(body, '#9C7046', '#7E5937', dx=-4, dy=-3))
    s.append(S('M28,30 L24,14 L40,26 Z M72,30 L76,14 L60,26 Z', '#9C7046', sw=2.6))
    s.append(fillp(ell(50, 66, 18, 18), '#E9CFA4'))
    for x in (38, 62):
        s.append(S(ell(x, 44, 11), CREAM, sw=2.4) + S(ell(x, 44, 6), '#FFD25E', sw=1.6) + dot(x, 44, 3))
    s.append(S('M46,52 L54,52 L50,60 Z', ORANGE, sw=1.8))
    # little executive tie
    s.append(S('M46,66 L54,66 L52,70 L56,84 L50,88 L44,84 L48,70 Z', BLUE, sw=2))
    return ''.join(s)


ACH_CENTERS = {
    'first_session': c_bench, 'sessions_10': c_tophat, 'sessions_100': c_monocle, 'sessions_500': c_crown,
    'hours_10': c_hourglass, 'hours_100': c_factory, 'hours_1000': c_laurel, 'streak_7': c_calendar,
    'streak_30': c_column, 'legendary_first': c_diamond, 'slot_complete': c_armchair, 'buddy_first': c_cups,
    'mystery_first': c_box, 'tasks_100': c_scroll, 'overtime_60': c_clock, 'early_bird': c_sunrise, 'night_owl': c_owl,
}

# ribbon colour by family (sessions, hours, streaks, collecting, chores, time of day)
RIBBON = {
    'first_session': (RED, RED_S), 'sessions_10': (RED, RED_S), 'sessions_100': (RED, RED_S), 'sessions_500': (RED, RED_S),
    'hours_10': (TEAL, TEAL_S), 'hours_100': (TEAL, TEAL_S), 'hours_1000': (TEAL, TEAL_S),
    'streak_7': (GREEN, GREEN_S), 'streak_30': (GREEN, GREEN_S),
    'legendary_first': (PLUM, PLUM_S), 'slot_complete': (PLUM, PLUM_S), 'buddy_first': (PLUM, PLUM_S), 'mystery_first': (PLUM, PLUM_S),
    'tasks_100': (BLUE, BLUE_S), 'overtime_60': (BLUE, BLUE_S),
    'early_bird': (RUST, RUST_S), 'night_owl': (RUST, RUST_S),
}

MCX, MCY, R_OUT, R_IN = 80, 68, 58, 43
SIL, DISC_LOCKED = '#B5AC9F', '#E9E3D9'


def medal_frame(rib, rib_s):
    s = []
    for side in (-1, 1):
        x0 = MCX + side * 14
        x1 = MCX + side * 40
        tail = poly([(x0 - 13, 96), (x0 + 13, 96), (x1 + 13, 154), (x1, 144), (x1 - 13, 154)], 2)
        s.append(S(tail, rib, rib_s, dx=-3 * side, dy=0, extra=L(f'M{x0},{96} L{x1},{150}', 3.4, CREAM)))
    pts = []
    n = 22
    for i in range(n * 2):
        a = math.pi * 2 * i / (n * 2)
        r = R_OUT if i % 2 == 0 else R_OUT - 5
        pts.append((MCX + r * math.cos(a), MCY + r * math.sin(a)))
    s.append(S(cr(pts, t=0.7), GOLD, GOLD_S, dx=-6, dy=-6))
    s.append(S(ell(MCX, MCY, R_IN + 5), '#E2BE45', GOLD, dx=-3, dy=-3, sw=2.6))
    return ''.join(s)


def medal(aid, locked):
    rib, rib_s = RIBBON[aid]
    frame = medal_frame(rib, rib_s)
    disc = S(ell(MCX, MCY, R_IN), '#FFF3D6', '#F1E0B8', dx=-3, dy=-3, sw=2.6)
    sc = R_IN * 2 / 100 * 0.86
    g.W['o'], g.W['d'] = 4.2, 2.8
    center = grp(ACH_CENTERS[aid](), f'translate({f(MCX - 50 * sc)} {f(MCY - 50 * sc)}) scale({f(sc)})')
    g.W['o'], g.W['d'] = 4.0, 2.6
    if not locked:
        return frame + disc + center
    sil = re.sub(r'(fill|stroke)="#[0-9A-Fa-f]{6}"', lambda m: f'{m.group(1)}="{SIL}"', center)
    sil = re.sub(r' opacity="[0-9.]+"', '', sil)
    disc_l = S(ell(MCX, MCY, R_IN), DISC_LOCKED, sw=2.6)
    return muted(frame) + muted(disc_l) + sil



# =========================================================================== FOUNDERS (closed test, spec founding-members.md)
# FOUNDER_SVG keys: badge, medal, medalLocked, stampPaid, sealSpecial, sealGrand, cellLocked. All 160x160.
LEDGER_G, LEDGER_G_S = g.LEDGER_G, g.LEDGER_G_S
VELVET, VELVET_S = g.VELVET, g.VELVET_S


def c_founder():
    """Medal center (100 box): a tiny cardboard pavilion with a gold pennant."""
    s = []
    s.append(S(rect(22, 74, 56, 8, 2), CARD_S, sw=None))
    for x in (30, 44, 56, 70):
        s.append(S(rect(x - 4, 46, 8, 28, 2), CARD, CARD_S, dx=-2, dy=0))
    s.append(S(rect(20, 38, 60, 9, 2), CARD, CARD_S, dx=-2, dy=-2))
    s.append(S(poly([(16, 40), (50, 18), (84, 40)], 4), CARD, CARD_S, dx=-3, dy=-2))
    s.append(S(ell(50, 32, 4), GOLD, sw=1.8))
    s.append(cm.line('M50,19 L50,6', 2.4) + S(poly([(51, 6), (64, 9), (51, 13)], 1.5), GOLD, sw=2))
    return ''.join(s)


def founder_badge():
    """The Founding Member badge: a gold bench-plaque rosette (small, reads at 16-24 dp)."""
    s = [shadow(80, 146, 44, 5)]
    for sgn in (-1, 1):
        tail = poly([(80 + sgn * 6, 96), (80 + sgn * 30, 150), (80 + sgn * 18, 140), (80 + sgn * 10, 152), (80 - sgn * 4, 100)], 2)
        s.append(S(tail, RED, RED_S, dx=-2 * sgn, dy=0))
    s.append(g.gold_seal(80, 70, 52, ribbons=False))
    s.append(S(rect(44, 58, 72, 26, 4), CREAM, '#EADFCB', dx=-2, dy=-2, sw=3))
    s.append(T(80, 77, 'FOUNDER', 12, INK, weight='900', fit=60))
    return ''.join(s)


def stamp_paid():
    """Rubber stamp, slightly crooked, inky: a claimed ledger day."""
    ink, ink_s = '#B23A2E', '#93301F'
    s = ['<g transform="rotate(-14 80 80)" opacity="0.92">']
    s.append(f'<path d="{rect(18, 50, 124, 60, 10)}" fill="none" stroke="{ink}" stroke-width="7"/>')
    s.append(f'<path d="{rect(27, 59, 106, 42, 6)}" fill="none" stroke="{ink}" stroke-width="2.4"/>')
    s.append(T(80, 96, 'PAID', 30, ink, weight='900', fit=86))
    # dry-ink speckles
    for (x, y, r) in ((40, 56, 2.2), (120, 104, 2.6), (96, 62, 1.6), (30, 100, 1.8), (132, 72, 1.4)):
        s.append(circ(x, y, r, '#F6EFE2'))
    s.append(f'<circle cx="150" cy="40" r="3" fill="{ink_s}" opacity="0.6"/>')
    s.append('</g>')
    return ''.join(s)


def seal_special():
    """Red wax seal with a gold star: special days 3, 6, 9, 12."""
    s = [shadow(80, 146, 40, 5)]
    pts = []
    rnd = g._rng[0]
    for i in range(18):
        a = math.pi * 2 * i / 18
        r = 50 + rnd.uniform(-4, 5)
        pts.append((80 + r * math.cos(a), 78 + r * math.sin(a)))
    s.append(S(cr(pts, t=0.8), RED, RED_S, dx=-6, dy=-6))
    s.append(S(ell(80, 78, 34), '#B8403C', RED_S, dx=-3, dy=-3, sw=2.6))
    s.append(star4(80, 78, 22, GOLD, sw=2.4))
    s.append(cm.line('M54,52 C60,46 68,44 74,44', 3, '#E9877A'))
    return ''.join(s)


def seal_grand():
    """Day 14: the big gold seal with ribbons and a tiny top hat (Chairman Pemberton's day)."""
    s = [shadow(80, 150, 44, 5)]
    s.append(g.gold_seal(80, 66, 54, ribbons=True))
    s.append(S(rect(64, 46, 32, 28, 3), '#2E2A2A', '#1E1A1A', dx=-3, dy=0, sw=3))
    s.append(S(rect(52, 72, 56, 8, 3), '#2E2A2A', sw=3))
    s.append(fillp(rect(64, 64, 32, 5, 0, 0), RED))
    return ''.join(s)


def cell_locked():
    """A not-yet ledger day: a little brass padlock on a ledger corner."""
    s = [shadow(80, 146, 36, 5)]
    s.append(cm.line('M60,76 V56 C60,30 100,30 100,56 V76', 9 + 2 * 4, INK) + cm.line('M60,76 V56 C60,30 100,30 100,56 V76', 9, C['iron']))
    s.append(S(rect(42, 70, 76, 64, 8), GOLD, GOLD_S, dx=-6, dy=-5))
    s.append(S(ell(80, 96, 8), INK, sw=0) + cm.line('M80,100 V116', 6))
    return ''.join(s)


def founder_medal(locked):
    rib, rib_s = GOLD, GOLD_S
    frame = medal_frame(VELVET, VELVET_S)
    disc = S(ell(MCX, MCY, R_IN), '#FFF3D6', '#F1E0B8', dx=-3, dy=-3, sw=2.6)
    sc = R_IN * 2 / 100 * 0.86
    g.W['o'], g.W['d'] = 4.2, 2.8
    center = grp(c_founder(), f'translate({f(MCX - 50 * sc)} {f(MCY - 50 * sc)}) scale({f(sc)})')
    g.W['o'], g.W['d'] = 4.0, 2.6
    if not locked:
        return frame + disc + center
    sil = re.sub(r'(fill|stroke)="#[0-9A-Fa-f]{6}"', lambda m: f'{m.group(1)}="{SIL}"', center)
    sil = re.sub(r' opacity="[0-9.]+"', '', sil)
    return muted(frame) + muted(S(ell(MCX, MCY, R_IN), DISC_LOCKED, sw=2.6)) + sil


FOUNDER_FNS = {
    'badge': founder_badge, 'medal': lambda: founder_medal(False), 'medalLocked': lambda: founder_medal(True),
    'stampPaid': stamp_paid, 'sealSpecial': seal_special, 'sealGrand': seal_grand, 'cellLocked': cell_locked,
}

# =========================================================================== halo (dark palettes)
HALO, HALO_EXTRA = '#F4ECDD', 9  # rim ≈ 2.5-3 dp at the sizes the app uses


def halo(svg_str):
    """Cream silhouette of a finished SVG, a bit fatter than the art: drawn underneath it on dark backgrounds."""
    h = re.sub(r'<title>.*?</title>', '', svg_str)
    h = re.sub(r'<clipPath id="[^"]+">.*?</clipPath>', '', h)
    h = re.sub(r'<g clip-path="[^"]+">.*?</g>', '', h)                  # shade tones (S): the outline path stays
    h = re.sub(r'<path [^>]*clip-path="[^"]+"[^>]*/>', '', h)          # shade tones (SC)
    h = re.sub(r'<(?:ellipse|circle) [^>]*opacity="[^"]+"[^>]*/>', '', h)  # soft ground shadows + glows
    h = re.sub(r' opacity="[^"]+"', '', h)
    h = re.sub(r' stroke-dasharray="[^"]+"', '', h)
    h = re.sub(r'fill="#[0-9A-Fa-f]{6}"', f'fill="{HALO}"', h)
    h = re.sub(r'stroke="#[0-9A-Fa-f]{6}"', f'stroke="{HALO}"', h)
    h = re.sub(r'stroke-width="([0-9.]+)"', lambda m: f'stroke-width="{f(float(m.group(1)) + HALO_EXTRA)}"', h)
    h = re.sub(r'<(ellipse|circle) ([^>]*?)/>', lambda m: f'<{m.group(1)} {m.group(2)} stroke="{HALO}" stroke-width="{HALO_EXTRA}"/>', h)
    h = re.sub(r'<path ([^>]*?)/>', lambda m: m.group(0) if 'stroke=' in m.group(1)
               else f'<path {m.group(1)} stroke="{HALO}" stroke-width="{HALO_EXTRA}"/>', h)  # filled shapes w/o outline
    assert 'clip-path' not in h and 'url(#' not in h, 'halo left a clip reference'
    return h


# =========================================================================== build + checks
def build():
    out = {'gifts': {}, 'ach': {}, 'gift_halo': {}}
    for i, (k, fn) in enumerate(GIFT_FNS.items()):
        out['gifts'][k] = item(f'gi{i}{k[:5]}', 160, 4.0, 2.6, fn, k)
        out['gift_halo'][k] = halo(out['gifts'][k])
    for i, k in enumerate(ACH_CENTERS):
        out['ach'][k] = {
            'unlocked': item(f'au{i}{k[:5]}', 160, 4.0, 2.6, lambda: medal(k, False), k),
            'locked': item(f'al{i}{k[:5]}', 160, 4.0, 2.6, lambda: medal(k, True), k + ' (locked)'),
        }
    out['medal_halo'] = halo(item('mh', 160, 4.0, 2.6, lambda: medal_frame(GOLD, GOLD_S), 'medal rim'))
    out['founder'], out['founder_halo'] = {}, {}
    for i, (k, fn) in enumerate(FOUNDER_FNS.items()):
        out['founder'][k] = item(f'fo{i}{k[:5]}', 160, 4.0, 2.6, fn, k)
        out['founder_halo'][k] = halo(out['founder'][k])
    return out


def _read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as fh:
        return fh.read()


def _block_ids(src, start):
    src = src[src.index(start):]
    src = src[:src.index('];')]
    return re.findall(r"\{\s*id:\s*'([^']+)'", src)


def check(art):
    cat = _read('src/data/catalog.ts')
    gift_ids = _block_ids(cat, 'export const GIFTS') + _block_ids(cat, 'export const TRASH')
    ach_ids = _block_ids(_read('src/data/achievements.ts'), 'export const ACHIEVEMENTS')
    missing = [i for i in gift_ids if i not in art['gifts']] + [i for i in ach_ids if i not in art['ach']]
    extra = [i for i in art['gifts'] if i not in gift_ids] + [i for i in art['ach'] if i not in ach_ids]
    if missing or extra or not gift_ids or not ach_ids:
        raise SystemExit(f'ITEM ART/DATA MISMATCH  missing={missing} extra={extra}')
    return {'gifts': len(gift_ids), 'achievements': len(ach_ids)}


def write_ts(art):
    j = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731
    lines = [
        '// GENERATED by scripts/art/gen_items.py — do not edit.',
        '// Re-run: python3 -I -B scripts/art/gen_items.py',
        '// Item art (SVG strings for <SvgArt>), all 160x160 and transparent. Keys = ids in src/data.',
        '/* eslint-disable */',
        '',
        '/** Gifts and trash (catalog.ts GIFTS + TRASH). */',
        f'export const GIFT_SVG: Record<string, string> = {j(art["gifts"])};',
        '',
        '/** Achievement medals; `locked` = grey medal with a silhouette in the middle. */',
        f'export const ACHIEVEMENT_SVG: Record<string, {{ unlocked: string; locked: string }}> = {j(art["ach"])};',
        '',
        '/** Dark palettes: a cream rim drawn UNDER the art so the ink outline stays visible. */',
        f'export const GIFT_HALO_SVG: Record<string, string> = {j(art["gift_halo"])};',
        '',
        '/** The same rim for every medal (all medals share one frame). */',
        f'export const MEDAL_HALO_SVG: string = {j(art["medal_halo"])};',
        '',
        '/** Founding Members art (badge, title medal, Founders\' Ledger stamps and seals). */',
        'export type FounderArtName = ' + ' | '.join(f"'{k}'" for k in art['founder']) + ';',
        f'export const FOUNDER_SVG: Record<FounderArtName, string> = {j(art["founder"])};',
        f'export const FOUNDER_HALO_SVG: Record<FounderArtName, string> = {j(art["founder_halo"])};',
        '',
    ]
    os.makedirs(os.path.dirname(OUT_TS), exist_ok=True)
    with open(OUT_TS, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines))


if __name__ == '__main__':
    art = build()
    counts = check(art)
    write_ts(art)
    if '--json' in sys.argv:
        with open(sys.argv[sys.argv.index('--json') + 1], 'w') as fh:
            json.dump(art, fh)
    print(f'ok: {counts} -> {os.path.relpath(OUT_TS, ROOT)} ({os.path.getsize(OUT_TS) // 1024} KB)')
