"""Generate Hobodoro's small UI icons: the 5 tab icons, the bottle-cap coin, the Pro monocle
and the in-app UI icons (<UiIcon>: timer, settings, buddies, streak, tasks actions, ...).

Same approved style as the rest of the art (common.py: warm ink outline, flat fill,
one shade tone, no gradients), simplified so the silhouettes read at 14-28 dp.

Each icon comes in variants (all SVG strings):
  base    full color (active tab / coin / badge)
  muted   greyed fills + softer outline (inactive tab)
  ...Halo the same, with a cream "sticker" rim behind it, for dark palettes (Midnight)

Output: src/art/ui/icons.generated.ts   (never edit by hand)
Usage:  python3 -I -B scripts/art/gen_icons_ui.py [--json /path/icons.json]
"""
import colorsys
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as cm  # noqa: E402
from common import INK, C, cr, f, line, oline, shape  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT_TS = os.path.join(ROOT, 'src', 'art', 'ui', 'icons.generated.ts')

SW = 3.2     # outline in a 48 box (≈1.7 dp at 26 dp)
SWD = 2.2
HALO = '#F4ECDD'
HALO_EXTRA = 4.5  # extra stroke width of the sticker rim

# Extra colors (all from the style guide palette)
CARD = '#C9A47A'; CARD_S = '#B08A60'
BOARD = '#B98A5A'; BOARD_S = '#9E7448'
MOSS = '#8FA05E'; MOSS_S = '#7A8A4E'
LEATHER = '#8A6E52'; LEATHER_S = '#735A42'
TEAL = '#4F9A94'; TEAL_S = '#3E7F7A'
PLUM = '#9B7BC2'; PLUM_S = '#7D5BA6'
RED = '#C44536'; RED_S = '#A3362B'
GREEN = '#6B8F5E'
DOOR = '#5A3E2A'
GLASS = '#DCEBEF'; GLASS_S = '#C3D9DF'


def rect(x0, y0, x1, y1, r=0):
    if r <= 0:
        return f'M{f(x0)},{f(y0)} H{f(x1)} V{f(y1)} H{f(x0)} Z'
    return (f'M{f(x0 + r)},{f(y0)} H{f(x1 - r)} Q{f(x1)},{f(y0)} {f(x1)},{f(y0 + r)} V{f(y1 - r)} '
            f'Q{f(x1)},{f(y1)} {f(x1 - r)},{f(y1)} H{f(x0 + r)} Q{f(x0)},{f(y1)} {f(x0)},{f(y1 - r)} '
            f'V{f(y0 + r)} Q{f(x0)},{f(y0)} {f(x0 + r)},{f(y0)} Z')


def poly(pts):
    return 'M' + ' L'.join(f'{f(x)},{f(y)}' for x, y in pts) + ' Z'


def circle(cx, cy, r):
    return (f'M{f(cx - r)},{f(cy)} A{f(r)},{f(r)} 0 1 0 {f(cx + r)},{f(cy)} '
            f'A{f(r)},{f(r)} 0 1 0 {f(cx - r)},{f(cy)} Z')


def sh(d, fill, shade_d=None, shade=None, sw=SW):
    return shape(d, fill, shade_d, shade, sw=sw)


def ln(d, w=SWD, color=INK, cap=True):
    return line(d, w, color, ' stroke-linecap="round" stroke-linejoin="round"' if cap else '')


# ---------------------------------------------------------------- tab icons (48 x 48)

def bench():
    o = ''
    # iron back posts (behind the planks)
    o += oline('M12,10 V30', 2.4, C['iron']) + oline('M36,10 V30', 2.4, C['iron'])
    # two backrest planks
    o += sh(rect(6, 8.5, 42, 15, 2), C['back'], rect(6, 12.6, 42, 16), C['back_s'])
    o += sh(rect(6, 17.5, 42, 24, 2), C['back'], rect(6, 21.6, 42, 25), C['back_s'])
    # legs with little curled feet
    o += oline('M11,31 C11,36 10,39 7,41.5', 2.6, C['iron'])
    o += oline('M37,31 C37,36 38,39 41,41.5', 2.6, C['iron'])
    # seat plank (wider, in front)
    o += sh(rect(3.5, 26.5, 44.5, 33, 2.2), C['wood'], rect(3.5, 30.4, 44.5, 34), C['wood_s'])
    # one wood-grain flick per plank
    o += ln('M15,11.5 H22', 1.6) + ln('M27,20.5 H33', 1.6) + ln('M19,29.4 H27', 1.6)
    return o


def _feather(a, b, w):
    """Quill feather from tip a to nib b, max half-width w."""
    ax, ay = a; bx, by = b
    L = math.hypot(bx - ax, by - ay)
    ux, uy = (bx - ax) / L, (by - ay) / L
    vx, vy = -uy, ux
    P = lambda t, s: (ax + ux * L * t + vx * s, ay + uy * L * t + vy * s)  # noqa: E731
    pts = [P(0, 0), P(0.18, w * 0.95), P(0.5, w), P(0.78, w * 0.55), P(0.86, 0),
           P(0.78, -w * 0.5), P(0.5, -w * 0.9), P(0.2, -w * 0.8)]
    body = cr(pts)
    shade = cr([P(0, 0), P(0.5, 0), P(0.86, 0), P(0.78, -w * 0.6), P(0.5, -w * 1.1), P(0.2, -w)])
    return body, shade, P


def tasks():
    o = ''
    o += sh(rect(7, 7, 35, 44, 3.5), BOARD, rect(30, 5, 40, 46), BOARD_S)
    o += sh(rect(10.5, 12, 31.5, 40.5, 1.2), C['cup'], rect(8, 36.5, 34, 42), C['cup_s'], sw=2.6)
    # gold clip
    o += sh(rect(14.5, 4, 27.5, 12.5, 2.4), C['gold'], rect(14, 9.4, 28, 14), C['gold_s'], sw=2.8)
    # rows: two ticked, one open
    for y in (19, 26.5):
        o += ln(f'M13.6,{f(y)} L15.6,{f(y + 2.2)} L19.2,{f(y - 2.4)}', 2.6, GREEN)
        o += ln(f'M21.5,{f(y)} H28.5', 1.9)
    o += ln('M14,32 H18.5 V35.6 H14 Z', 1.7) + ln('M21.5,34 H27', 1.9)
    # quill, lying diagonally over the right edge
    body, shade, P = _feather((45, 3.5), (27, 37.5), 5.2)
    o += sh(body, PLUM, shade, PLUM_S, sw=2.8)
    o += ln(f'M{f(P(0.12, 0)[0])},{f(P(0.12, 0)[1])} L{f(P(0.86, 0)[0])},{f(P(0.86, 0)[1])}', 1.5)
    nib0, nib1 = P(0.86, 0), P(1.0, 0)
    o += ln(f'M{f(nib0[0])},{f(nib0[1])} L{f(nib1[0])},{f(nib1[1])}', 2.4)
    return o


def stash():
    o = ''
    # strap over the top
    o += oline('M12,23 C12,6 36,6 36,23', 2.8, LEATHER)
    # bag body
    body = rect(5.5, 18, 42.5, 43, 6.5)
    o += sh(body, MOSS, rect(5, 37.5, 44, 45), MOSS_S)
    # teal patch with stitches (style, not damage)
    o += sh(poly([(9.5, 34), (17.5, 32.6), (18.6, 40), (10.6, 41.2)]), TEAL, sw=2.2)
    o += ln('M11.3,34.6 L11.6,36.2 M16.5,33.6 L16.8,35.2 M12.5,39.2 L12.8,40.6', 1.2, C['cream'])
    # leather flap
    flap = 'M5.5,24 Q5.5,18 11.5,18 H36.5 Q42.5,18 42.5,24 V27 Q42.5,32.5 36,32.5 H12 Q5.5,32.5 5.5,27 Z'
    o += sh(flap, LEATHER, rect(4, 29, 44, 34), LEATHER_S)
    # gold buckle
    o += sh(rect(20, 27.5, 28, 35.5, 1.6), C['gold'], rect(19, 32.8, 29, 37), C['gold_s'], sw=2.4)
    o += ln('M24,29.8 V33.2', 1.6)
    return o


def spot():
    o = ''
    # flag pole + red pennant: "the estate"
    o += oline('M31,19 V3.5', 1.4, C['iron'])
    o += sh(cr([(31.5, 3.5), (37, 4.4), (43, 6.4), (37.2, 8.6), (31.5, 10)], closed=True, t=0.35),
            RED, poly([(31, 7.4), (44, 6.6), (44, 11), (31, 11)]), RED_S, sw=2.4)
    # open flaps
    o += sh(poly([(6, 20), (2, 12.5), (16, 12), (21, 20)]), CARD, sw=2.6)
    o += sh(poly([(21, 20), (24.5, 13.5), (39, 13), (35, 20)]), CARD_S, sw=2.6)
    # side face (perspective) and front face
    o += sh(poly([(35, 20), (43, 15.5), (43, 37.5), (35, 43)]), CARD_S, sw=2.8)
    o += sh(rect(5, 20, 35, 43), CARD, rect(4, 39.4, 36, 44), CARD_S)
    # arched door
    o += sh('M14.5,43 V35 Q14.5,29 20,29 Q25.5,29 25.5,35 V43 Z', DOOR, sw=2.4)
    o += f'<circle cx="23.2" cy="37" r="0.95" fill="{C["gold"]}"/>'
    # tape strip
    o += ln('M8,24 H31', 1.4)
    return o


def log():
    o = ''
    # red ribbon hanging out of the bottom
    o += sh('M28,36 H33 V46 L30.5,43.6 L28,46 Z', RED, 'M30.5,36 H34 V47 H30.5 Z', RED_S, sw=2.2)
    # page block (behind the cover)
    o += sh(rect(11, 8, 41.5, 41.5, 2.5), C['cup'], rect(10, 37.6, 43, 43), C['cup_s'], sw=2.6)
    o += ln('M38.6,12 V37', 1.1) + ln('M14,38.8 H37', 1.1)
    # cover
    o += sh(rect(6.5, 5.5, 37, 38.5, 3), TEAL, rect(5, 5, 12.5, 40), TEAL_S)
    o += ln('M12.5,6.5 V37.5', 1.8)
    # gold corners
    o += sh(poly([(29.5, 5.5), (37, 5.5), (37, 13)]), C['gold'], sw=2.0)
    o += sh(poly([(29.5, 38.5), (37, 38.5), (37, 31)]), C['gold'], sw=2.0)
    # cream title label
    o += sh(rect(16, 14, 31.5, 23, 1.4), C['cream'], sw=2.2)
    o += ln('M19,17.4 H28.5', 1.3) + ln('M19,20 H25.5', 1.3)
    return o


# ---------------------------------------------------------------- coin + badge (32 x 32)

def cap():
    cx = cy = 16
    n = 21
    pts = []
    for i in range(n * 2):
        a = math.pi * 2 * i / (n * 2) - math.pi / 2
        r = 12.4 if i % 2 == 0 else 10.9
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    rim = cr(pts, t=0.8)
    o = sh(rim, C['gold'], circle(cx + 3, cy + 3.4, 12.4), C['gold_s'], sw=2.0)
    # inner face: lighter disc with its own shade
    o += sh(circle(cx, cy, 7.8), '#E2BE45', circle(cx + 2.4, cy + 2.6, 7.8), C['gold'], sw=1.5)
    # shine
    o += ln('M11.2,14.4 Q12,11.6 14.6,10.9', 1.6, '#FFF3C4')
    return o


def pro():
    o = ''
    # chain: separate little gold links drooping from the rim (so it reads "monocle", not "magnifier")
    p0, c1, c2, p1 = (17.6, 19.4), (18.5, 30.5), (26.5, 30.5), (27.6, 22)
    cd = f'M{f(p0[0])},{f(p0[1])} C{f(c1[0])},{f(c1[1])} {f(c2[0])},{f(c2[1])} {f(p1[0])},{f(p1[1])}'
    o += ln(cd, 2.6) + ln(cd, 1.0, C['gold'])
    for i in range(5):
        t = 0.1 + i * 0.22
        x = (1-t)**3*p0[0] + 3*(1-t)**2*t*c1[0] + 3*(1-t)*t**2*c2[0] + t**3*p1[0]
        y = (1-t)**3*p0[1] + 3*(1-t)**2*t*c1[1] + 3*(1-t)*t**2*c2[1] + t**3*p1[1]
        o += sh(circle(x, y, 1.45), C['gold'], sw=1.2)
    # gold rim with the glass inside
    o += sh(circle(12.5, 12.5, 9.2), C['gold'], circle(14.8, 15.2, 9.2), C['gold_s'], sw=1.9)
    o += sh(circle(12.5, 12.5, 5.5), GLASS, circle(14.2, 14.3, 5.5), GLASS_S, sw=1.4)
    o += ln('M9.9,11.8 Q10.4,10 12.2,9.5', 1.4, '#FFFFFF')
    return o


# ---------------------------------------------------------------- small UI icons (48 x 48 = a 24 grid at 2x)
# Drawn for 14-24 dp: thicker outline than the tab icons, few details, one idea each.

SI = 3.6     # outline
SID = 2.4    # details
SILVER = '#B9B4AA'; SILVER_S = '#9C968C'
PAPER = '#EFD9A7'; PAPER_S = '#D9BF86'
TWINE = '#D9C08A'
HATK = '#4A3F37'; HATK_S = '#3A312A'
SKY = '#BFD8E2'
FLAME = '#F2A33A'; FLAME_IN = '#FFD66B'
PINK = '#E39A7A'

# Tintable parts: these exact colors get swapped at runtime by <UiIcon color=...> (never reuse them elsewhere).
TINT_TAG = '#E8C98B'; TINT_TAG_S = '#D0AE6E'
TINT_CHECK = '#6B8F5F'
TINT_CREAM = '#FFF8ED'; TINT_CREAM_S = '#E7D9C1'


def s_(d, fill, shade_d=None, shade=None, sw=SI):
    return shape(d, fill, shade_d, shade, sw=sw)


def tline(d, w, color):
    """A colored stroke with an ink outline around it (twine, arrows, ticks)."""
    return ln(d, w + 2 * 2.6) + ln(d, w, color)


def g(body, tr):
    return f'<g transform="{tr}">{body}</g>'


def ellipse(cx, cy, rx, ry):
    return (f'M{f(cx - rx)},{f(cy)} A{f(rx)},{f(ry)} 0 1 0 {f(cx + rx)},{f(cy)} '
            f'A{f(rx)},{f(ry)} 0 1 0 {f(cx - rx)},{f(cy)} Z')


def cog(cx, cy, ro, ri, n):
    pts = []
    st = 2 * math.pi / n
    for i in range(n):
        a = i * st - math.pi / 2
        for da, r in ((-0.5, ri), (-0.22, ro), (0.22, ro), (0.5, ri)):
            pts.append((cx + r * math.cos(a + da * st), cy + r * math.sin(a + da * st)))
    return poly(pts)


def i_timer():
    """Hourglass with brass-and-wood ends."""
    o = ''
    o += ln('M13.5,9 V39', 5.6) + ln('M13.5,9 V39', 2.2, C['wood'])
    o += ln('M34.5,9 V39', 5.6) + ln('M34.5,9 V39', 2.2, C['wood'])
    glass = 'M16,10 C16,19 22,20.5 22,24 C22,27.5 16,29 16,38 H32 C32,29 26,27.5 26,24 C26,20.5 32,19 32,10 Z'
    o += f'<path d="{glass}" fill="{GLASS}"/>'
    o += f'<path d="M18.4,14.5 H29.6 C29,18.6 25.6,20 24,22.4 C22.4,20 19,18.6 18.4,14.5 Z" fill="{C["gold"]}"/>'
    o += f'<path d="M17.4,37.6 Q24,27.5 30.6,37.6 Z" fill="{C["gold"]}"/>'
    o += ln('M24,22.5 V31', 1.4, C['gold_s'])
    o += ln(glass, SI)
    o += s_(rect(9, 4.5, 39, 10.5, 2.4), C['back'], rect(8, 8.4, 40, 12), C['back_s'])
    o += s_(rect(9, 37.5, 39, 43.5, 2.4), C['back'], rect(8, 41.4, 40, 45), C['back_s'])
    return o


def i_stopwatch():
    """Sir Reginald's pocket watch (it has never been wound on time)."""
    o = ''
    o += s_(rect(20.5, 7.5, 27.5, 13.5, 1.4), C['gold'], sw=3.0)
    o += s_(rect(18.5, 3, 29.5, 8.5, 2.6), C['gold'], rect(18, 6.4, 30, 10), C['gold_s'], sw=3.0)
    o += g(s_(rect(-3, -2.6, 3, 2.6, 1.2), C['gold'], sw=2.8), 'translate(36.5,14.5) rotate(45)')
    o += s_(circle(24, 29, 15.5), C['gold'], circle(27.5, 32.5, 15.5), C['gold_s'])
    o += s_(circle(24, 29, 11), C['cup'], sw=2.6)
    o += ln('M24,20 V21.8 M33,29 H31.2 M24,38 V36.2 M15,29 H16.8', 2.0)
    o += ln('M24,29 V22.6', 2.6) + ln('M24,29 L29,31.8', 2.2)
    o += f'<circle cx="24" cy="29" r="1.6" fill="{INK}"/>'
    return o


def i_settings():
    """Two gears out of the pocket watch."""
    o = ''
    o += s_(cog(36, 13, 9.6, 7.0, 7), C['feather'], circle(38.5, 15.5, 10), C['feather_s'], sw=3.0)
    o += s_(circle(36, 13, 2.6), C['cup'], sw=2.4)
    o += s_(cog(20, 28, 16.5, 12.4, 9), C['gold'], circle(23.5, 31.5, 16.5), C['gold_s'])
    o += s_(circle(20, 28, 5.2), C['cup'], sw=2.8)
    return o


def _tophat(band=RED):
    o = s_(rect(-7.5, -16, 7.5, 2, 2), HATK, rect(2.5, -17, 9, 3), HATK_S)
    o += s_(rect(-7.5, -4.8, 7.5, 0.4), band, sw=2.4)
    o += s_(rect(-12.5, 0, 12.5, 5, 2.4), HATK, rect(-13, 3.2, 13, 6), HATK_S)
    return o


def i_buddies():
    """Two hats tipping to each other: a top hat and a bobble beanie."""
    o = g(_tophat(), 'translate(15,29) rotate(-16)')
    beanie = s_('M-9.5,2 C-9.5,-16 9.5,-16 9.5,2 Z', C['hat'], 'M2.5,-16 H12 V4 H2.5 Z', C['hat_s'])
    beanie += s_(rect(-10.5, -0.5, 10.5, 5.5, 2.6), C['pom'], rect(-12, 3.8, 12, 7), C['pom_s'], sw=3.0)
    beanie += s_(circle(0, -15, 4.4), C['pom'], circle(2, -13, 4.4), C['pom_s'], sw=2.6)
    o += g(beanie, 'translate(34,33) rotate(12)')
    o += ln('M5,9.5 Q8.5,5.6 13,6.6', 2.0) + ln('M43,13 Q40,8.8 35.4,9.4', 2.0)
    o += ln('M7,43 H41', 2.0)
    return o


def i_streak():
    """A candle in a teacup: still burning, day after day."""
    o = ''
    o += s_(rect(17.5, 13, 26.5, 30, 1.6), C['pom'], rect(23.5, 12, 28, 31), C['pom_s'], sw=3.0)
    o += ln('M22,13 V9.6', 2.2)
    o += s_(cr([(22, 1.6), (25.6, 7.2), (22, 11), (18.4, 7.2)], t=0.9), FLAME, sw=2.4)
    o += f'<path d="M22,5.6 Q23.6,7.8 22,9.4 Q20.4,7.8 22,5.6 Z" fill="{FLAME_IN}"/>'
    o += tline('M35,25.5 C42.5,25.5 42.5,34.5 34,34.5', 2.4, C['cup'])
    o += s_(rect(4, 39, 44, 44, 2.4), C['cup'], rect(4, 42.2, 44, 45), C['cup_s'], sw=3.0)
    o += s_('M8,24 H36 V28.5 Q36,40.5 22,40.5 Q8,40.5 8,28.5 Z', C['cup'], 'M8,34 H36 V41 H8 Z', C['cup_s'])
    o += ln('M10.5,28.2 H33.5', 2.0, TEAL)
    return o


def i_plan():
    """The Business Plan: a rolled scroll with a red wax seal."""
    o = ''
    o += s_(rect(9, 9, 39, 37), PAPER, rect(32, 8, 40, 38), PAPER_S)
    o += s_(rect(5.5, 5, 42.5, 12.5, 3.6), PAPER, rect(5, 9.6, 43, 13), PAPER_S, sw=3.2)
    o += s_(rect(5.5, 33, 42.5, 40.5, 3.6), PAPER, rect(5, 37.6, 43, 41), PAPER_S, sw=3.2)
    o += ln('M14,18 H33 M14,22.6 H30 M14,27.2 H24', 2.0, LEATHER)
    o += s_(poly([(30, 38), (27.5, 46), (31.4, 44), (33.4, 46.5), (34, 39)]), RED_S, sw=2.4)
    seal = []
    for i in range(16):
        a = math.pi * 2 * i / 16
        r = 7.4 if i % 2 == 0 else 6.4
        seal.append((35 + r * math.cos(a), 33 + r * math.sin(a)))
    o += s_(cr(seal, t=0.7), RED, circle(37, 35.4, 7.4), RED_S, sw=2.8)
    o += ln(circle(35, 33, 3.4), 1.6, '#E9877A')
    return o


def i_titles():
    """Honorary Titles: a bottle-cap rosette with two ribbon tails."""
    o = s_(poly([(15, 24), (9, 43.5), (15.2, 40.5), (18.6, 46), (24, 27)]), TEAL, sw=3.0)
    o += s_(poly([(33, 24), (39, 43.5), (32.8, 40.5), (29.4, 46), (24, 27)]), RED, sw=3.0)
    o += g(cap(), 'translate(4,-0.5) scale(1.25)')
    return o


def i_letter():
    """A cardboard envelope tied with twine."""
    o = s_(rect(4, 11, 44, 38, 3), CARD, rect(3, 32.6, 45, 40), CARD_S)
    o += ln('M5.5,13 L24,27.5 L42.5,13', 2.6)
    o += ln('M6,36.4 L18.4,24.4 M42,36.4 L29.6,24.4', 1.6, CARD_S)
    o += s_(rect(33.5, 15, 40.5, 21.5, 0.8), RED, sw=2.2)
    o += tline('M15,11 V38', 2.2, TWINE)
    o += tline('M15,27 C9,21 7,29 15,27 C21,21 23,29 15,27', 1.8, TWINE)
    return o


def i_mailbox():
    """Tin-can mailbox on a stick, flag down: nothing today."""
    o = s_(rect(21.5, 27, 26.5, 45, 1.2), C['wood'], rect(24.5, 26, 27, 46), C['wood_s'], sw=3.0)
    o += s_(rect(5, 10, 37, 30, 3), SILVER, rect(4, 24.4, 38, 31), SILVER_S)
    o += ln('M12,11 V29 M19,11 V29 M26,11 V29', 1.6, SILVER_S)
    o += s_(ellipse(37.5, 20, 5.4, 10), '#4A3F37', sw=3.0)
    o += ln('M35.4,13.4 L39.6,17.6 M39.6,13.4 L35.4,17.6 M37.5,12.4 V18.6', 0.9, C['cream'])
    o += ln('M9,28 V39', 2.4)
    o += s_(rect(9, 33, 16.5, 39.5, 1), RED, sw=2.4)
    return o


def i_crown():
    """A paper crown: the best day of the period."""
    pts = [(5, 38), (5, 15), (14.5, 25.5), (24, 9), (33.5, 25.5), (43, 15), (43, 38)]
    o = s_(poly(pts), C['gold'], rect(4, 30, 44, 40), C['gold_s'])
    o += ln('M5.5,30 H42.5', 2.0)
    o += s_(circle(5, 13.6, 3), RED, sw=2.4) + s_(circle(24, 7.4, 3), TEAL, sw=2.4) + s_(circle(43, 13.6, 3), RED, sw=2.4)
    return o


def i_tag():
    """A luggage tag on a bit of twine (tints to the tag color)."""
    body = 'M-15,-8.5 H8 L16,0 L8,8.5 H-15 Q-17.5,8.5 -17.5,6 V-6 Q-17.5,-8.5 -15,-8.5 Z'
    o = s_(body, TINT_TAG, 'M-18,3.6 H18 V10 H-18 Z', TINT_TAG_S)
    o += s_(circle(8.6, 0, 2.4), C['cup'], sw=2.0)
    o += ln('M-12.5,-2 H1.5 M-12.5,3 H-3', 1.8)
    o = g(o, 'translate(21,28) rotate(-38)')
    o += tline('M26.5,18 C30,10 36,6 43,7', 2.0, TWINE)
    return o


def _arc_arrow(cx, cy, r, a0, a1, col):
    rad = math.radians
    p0 = (cx + r * math.cos(rad(a0)), cy + r * math.sin(rad(a0)))
    p1 = (cx + r * math.cos(rad(a1)), cy + r * math.sin(rad(a1)))
    d = f'M{f(p0[0])},{f(p0[1])} A{f(r)},{f(r)} 0 0 1 {f(p1[0])},{f(p1[1])}'
    o = ln(d, 4.0 + 5.2) + ln(d, 4.0, col)
    t = (-math.sin(rad(a1)), math.cos(rad(a1)))
    n = (math.cos(rad(a1)), math.sin(rad(a1)))
    tip = (p1[0] + t[0] * 7, p1[1] + t[1] * 7)
    b1 = (p1[0] + n[0] * 6.2 - t[0] * 1, p1[1] + n[1] * 6.2 - t[1] * 1)
    b2 = (p1[0] - n[0] * 6.2 - t[0] * 1, p1[1] - n[1] * 6.2 - t[1] * 1)
    return o + s_(poly([tip, b1, b2]), col, sw=2.6)


def i_repeat():
    """Round and round: two arrows chasing each other."""
    return _arc_arrow(24, 24, 14.5, 195, 318, TEAL) + _arc_arrow(24, 24, 14.5, 15, 138, TEAL)


def i_subtasks():
    """A torn note with a tick and an empty box."""
    pts = [(9, 6), (39, 6), (39, 39), (35, 42.5), (31, 39.5), (27, 42.5), (23, 39.5), (19, 42.5), (15, 39.5), (9, 42)]
    o = s_(poly(pts), C['cup'], rect(32, 4, 41, 44), C['cup_s'], sw=3.2)
    o += tline('M13,17 L16.5,20.5 L22,13', 2.4, GREEN)
    o += ln('M25,17.5 H34', 2.2)
    o += ln(rect(13, 25.5, 20, 32.5, 1), 2.2)
    o += ln('M25,29 H32', 2.2)
    return o


def _box():
    return s_(cr([(9, 8.5), (24, 7.6), (39.5, 8.8), (40, 24), (39.2, 39.6), (24, 40.2), (8.4, 39.4), (8.2, 24)], t=0.25),
              C['cup'], rect(32, 6, 42, 42), C['cup_s'])


def i_box_off():
    return _box()


def i_box_on():
    return _box() + tline('M14,24.5 L21.5,32.5 L38.5,9', 4.2, GREEN)


def i_check():
    """A confident tick (tints)."""
    return ln('M8.5,25.5 L19,36 L40,11', 5.2 + 5.6) + ln('M8.5,25.5 L19,36 L40,11', 5.2, TINT_CHECK)


def i_close():
    """Two crossed twigs."""
    o = tline('M12,12 L36,36', 3.6, C['wood']) + tline('M36,12 L12,36', 3.6, C['wood'])
    o += tline('M30.5,17.5 L35,15', 2.0, C['wood'])
    o += s_(cr([(35, 15), (40, 10.5), (42.5, 8.5), (40.5, 14)], t=0.6), MOSS, sw=2.2)
    return o


def i_delete():
    """A top hat, politely dismissed (tumbling off the page)."""
    o = g(_tophat(), 'translate(28,27) rotate(28)')
    o += ln('M4,22 H13 M6,29.5 H15.5 M9,37 H17', 2.4)
    return o


def i_postpone():
    """A hammock between two posts: a job for Tomorrow-Me."""
    o = s_(rect(4, 15, 9, 44, 1.2), C['wood'], rect(7, 14, 10, 45), C['wood_s'], sw=3.0)
    o += s_(rect(39, 15, 44, 44, 1.2), C['wood'], rect(42, 14, 45, 45), C['wood_s'], sw=3.0)
    o += ln('M8,19 L12,22 M40,19 L36,22', 1.8)
    ham = 'M11,21.5 Q24,44 37,21.5 Q24,31 11,21.5 Z'
    o += s_(ham, TEAL, 'M10,29 H38 V40 H10 Z', TEAL_S, sw=3.0)
    o += ln('M17,28.3 Q24,33 31,28.3', 1.6, C['cream'])
    o += ln('M19,5.5 H24.5 L19,11 H24.5', 2.2) + ln('M28,2.5 H31.5 L28,6 H31.5', 1.8)
    return o


def i_edit():
    """A well-chewed pencil stub."""
    o = s_(rect(-13, -5, 9, 5, 1), C['gold'], rect(-14, 1.6, 10, 6), C['gold_s'], sw=3.2)
    o += s_(poly([(9, -5), (19, 0), (9, 5)]), '#E9C9A0', sw=3.0)
    o += f'<path d="M15.2,-1.9 L19,0 L15.2,1.9 Z" fill="{INK}"/>'
    o += s_(rect(-15.5, -5, -11, 5), SILVER, sw=2.6)
    o += s_(rect(-21, -5, -15.5, 5, 2), PINK, sw=3.0)
    o += ln('M-8,-1.6 H4', 1.4, C['gold_s'])
    return g(o, 'translate(23,25) rotate(-45)')


def i_focus():
    """Go: a big cream play arrow with speed lines (tints)."""
    tri = cr([(16, 8), (40.5, 24), (16, 40)], t=0.18)
    o = s_(tri, TINT_CREAM, 'M8,31 L44,24 V44 H8 Z', TINT_CREAM_S)
    o += ln('M3.5,17 H9.5 M2,24 H9 M3.5,31 H9.5', 2.4)
    return o


def i_add():
    """A plus (tints)."""
    a, b = 19, 29
    pts = [(a, 6), (b, 6), (b, a), (42, a), (42, b), (b, b), (b, 42), (a, 42), (a, b), (6, b), (6, a), (a, a)]
    return s_(poly(pts), TINT_CREAM, 'M6,33 H42 V44 H6 Z', TINT_CREAM_S)


def i_season():
    """A gift wrapped in yesterday's newspaper, red bow on top."""
    news = '#E9E2D2'; news_s = '#D2CABA'
    o = s_(rect(7, 19, 41, 43.5, 1.6), news, rect(30, 18, 42, 45), news_s)
    o += ln('M10.5,24 H18 M10.5,27.2 H16 M29,35 H37 M29,38.2 H35', 1.5, '#8E8678')
    o += s_(rect(4.5, 13, 43.5, 20.5, 1.8), news, rect(4, 18, 44, 22), news_s, sw=3.2)
    o += tline('M24,13 V43.5', 2.8, RED) + tline('M7,31 H41', 2.8, RED)
    o += s_('M24,12.5 C19,2.5 9.5,5 13.5,11.5 C15.5,14.5 20.5,13.6 24,12.5 Z', RED, sw=2.8)
    o += s_('M24,12.5 C29,2.5 38.5,5 34.5,11.5 C32.5,14.5 27.5,13.6 24,12.5 Z', RED, sw=2.8)
    o += s_(circle(24, 12.5, 2.8), RED_S, sw=2.4)
    return o


def i_palette():
    """A painter's palette (a former pizza-box lid)."""
    pts = [(24, 6), (37, 8.5), (44, 19), (41, 31), (33, 36), (27, 34), (24, 40), (15, 42), (6, 35), (4, 23), (10, 11)]
    o = s_(cr(pts, t=0.8), BOARD, 'M30,0 H48 V48 H20 Z', BOARD_S)
    o += s_(ellipse(19, 32.5, 4, 3.4), C['cup'], sw=2.6)
    for (x, y, col) in ((15, 14.5, RED), (25.5, 12.5, C['gold']), (35, 18, TEAL), (11.5, 24, MOSS)):
        o += s_(circle(x, y, 3.6), col, sw=2.4)
    return o


def i_shield():
    """App blocker: Sir Reginald's trash-can-lid shield."""
    o = s_(circle(24, 25, 19), SILVER, circle(29, 30, 19), SILVER_S)
    o += ln(circle(24, 25, 12.5), 1.8, SILVER_S)
    o += s_(rect(17, 21, 31, 29, 3.4), C['iron'], rect(16, 25.6, 32, 30), INK, sw=3.0)
    o += ln('M10.5,15.5 Q13,11.5 17,9.6', 2.2, '#E4E0D8')
    return o


def i_portrait():
    """A gilt-framed portrait: hat on a hill (wallpapers)."""
    o = s_(rect(5, 5, 43, 43, 2), C['gold'], rect(5, 36, 44, 44), C['gold_s'])
    o += s_(rect(11.5, 11.5, 36.5, 36.5), SKY, sw=2.6)
    o += s_('M11.5,36.5 Q24,22 36.5,36.5 Z', MOSS, sw=2.4)
    o += s_(rect(20, 18.5, 28, 26, 0.8), HATK, sw=2.2) + s_(rect(17, 25, 31, 28, 1), HATK, sw=2.2)
    return o


def i_lock():
    """A small brass padlock (locked while on duty)."""
    o = tline('M15.5,23 V16 C15.5,6 32.5,6 32.5,16 V23', 3.4, C['iron'])
    o += s_(rect(9, 21, 39, 43, 4), C['gold'], rect(9, 36, 40, 44), C['gold_s'])
    o += s_('M24,26.5 A3.4,3.4 0 1 1 24,33.3 A3.4,3.4 0 1 1 24,26.5 Z', INK, sw=0.1)
    o += ln('M24,31 V37', 2.6)
    return o


def i_jar():
    """The savings jar (empty Stash): a pickle jar labelled SAVINGS, one lonely bottle cap inside."""
    import gen_scene
    from gen_scene import T  # hand-lettered stroke text (paths, no fonts)
    gen_scene._GLYPHS.setdefault('A', (4.0, [[(0, 6), (2, 0), (4, 6)], [(0.8, 4), (3.2, 4)]]))
    gen_scene._GLYPHS.setdefault('V', (4.0, [[(0, 0), (2, 6), (4, 0)]]))
    body = 'M11,15 Q8.5,18 8.5,23 V40 Q8.5,45 13.5,45 H34.5 Q39.5,45 39.5,40 V23 Q39.5,18 37,15 Z'
    o = s_(body, GLASS, 'M33,14 H41 V46 H33 Z', GLASS_S)
    # the one bottle cap, at the bottom
    pts = []
    for i in range(24):
        a = math.pi * 2 * i / 24
        r = 4.2 if i % 2 == 0 else 3.5
        pts.append((24 + r * math.cos(a), 39.6 + r * math.sin(a)))
    o += s_(cr(pts, t=0.8), C['gold'], circle(25.4, 41, 4.2), C['gold_s'], sw=1.4)
    # label
    o += s_(rect(9.6, 22, 38.4, 33.5, 1), C['cream'], rect(9, 31.4, 39, 34), C['cup_s'], sw=2.0)
    o += T(24, 31.2, 'SAVINGS', 10, INK, weight='900', fit=25)
    # shine + lid
    o += ln('M12.6,36.5 V40', 1.6, '#FFFFFF') + ln('M12.6,19.5 V20.5', 1.6, '#FFFFFF')
    o += s_(rect(9.5, 5, 38.5, 15, 2.2), RED, rect(9, 11.4, 39, 16), RED_S)
    o += ln('M14,7.6 V12.6 M19,7.6 V12.6 M24,7.6 V12.6 M29,7.6 V12.6 M34,7.6 V12.6', 1.2, RED_S)
    return o


def i_founder():
    """The Founders' Ledger: a green leather ledger, gold corners, a gold ribbon bookmark."""
    lg, lg_s = '#3E6B52', '#325743'
    o = s_(rect(8, 6, 40, 40, 2.6), C['cream'], rect(8, 36, 41, 41), C['cup_s'], sw=3.0)  # page edges
    o += ln('M38,12 V37 M41,10 V38', 1.2, C['cup_s'])
    o += s_(rect(6, 4, 36, 40, 3), lg, rect(30, 3, 37, 41), lg_s)
    o += s_(rect(6, 4, 11, 40, 2), '#7A2E3A', sw=2.6)  # spine
    o += ln('M6.5,11 H10.5 M6.5,37 H10.5', 1.6, C['gold'])
    o += s_(poly([(36, 4), (42, 4), (42, 10)]), C['gold'], sw=2.0) + s_(poly([(36, 40), (42, 40), (42, 34)]), C['gold'], sw=2.0)
    o += s_(rect(17, 14, 35, 26, 1.4), C['cream'], sw=2.2)
    o += ln('M20,18.4 H32 M20,22 H29', 1.6, lg_s)
    o += tline('M26,40 V47', 3.2, C['gold'])
    o += s_(poly([(23, 44), (29, 44), (29, 47.5), (26, 46), (23, 47.5)]), C['gold'], sw=1.8)
    return o


UI_ICONS = [
    ('timer', i_timer, None), ('stopwatch', i_stopwatch, None), ('settings', i_settings, None),
    ('buddies', i_buddies, None), ('streak', i_streak, None), ('plan', i_plan, None),
    ('titles', i_titles, None), ('letter', i_letter, None), ('mailbox', i_mailbox, None),
    ('crown', i_crown, None), ('tag', i_tag, (TINT_TAG, TINT_TAG_S)), ('repeat', i_repeat, None),
    ('subtasks', i_subtasks, None), ('boxOff', i_box_off, None), ('boxOn', i_box_on, None),
    ('check', i_check, (TINT_CHECK, None)), ('close', i_close, None), ('delete', i_delete, None),
    ('postpone', i_postpone, None), ('edit', i_edit, None), ('focus', i_focus, (TINT_CREAM, TINT_CREAM_S)),
    ('add', i_add, (TINT_CREAM, TINT_CREAM_S)), ('season', i_season, None), ('clipboard', tasks, None),
    ('palette', i_palette, None), ('shield', i_shield, None), ('portrait', i_portrait, None), ('lock', i_lock, None), ('jar', i_jar, None),
    ('founder', i_founder, None),
]


# ---------------------------------------------------------------- variants

HEX = re.compile(r'#[0-9A-Fa-f]{6}')


def _mute(hexc, outline=False):
    if hexc.upper() == INK.upper():
        return '#6E6256'
    r, g, b = (int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    s *= 0.18
    l = 0.55 + l * 0.38  # lift towards a soft grey
    r, g, b = colorsys.hls_to_rgb(h, min(l, 0.94), s)
    return '#%02X%02X%02X' % (round(r * 255), round(g * 255), round(b * 255))


def muted(body):
    return HEX.sub(lambda m: _mute(m.group(0)), body)


def halo(body):
    """A cream silhouette rim drawn behind the art (for dark backgrounds)."""
    h = re.sub(r'<clipPath id="[^"]+">.*?</clipPath>', '', body)
    h = re.sub(r'<path [^>]*clip-path="[^"]+"[^>]*/>', '', h)
    h = re.sub(r'stroke-dasharray="[^"]+"', '', h)
    h = re.sub(r'fill="#[0-9A-Fa-f]{6}"', f'fill="{HALO}"', h)
    h = re.sub(r'stroke="#[0-9A-Fa-f]{6}"', f'stroke="{HALO}"', h)
    h = re.sub(r'stroke-width="([0-9.]+)"', lambda m: f'stroke-width="{f(float(m.group(1)) + HALO_EXTRA)}"', h)
    # circles drawn without a stroke still need a rim
    h = re.sub(r'<circle ([^>]*)/>', lambda m: f'<circle {m.group(1)} stroke="{HALO}" stroke-width="{HALO_EXTRA}"/>', h)
    return f'<g stroke-linejoin="round" stroke-linecap="round">{h}</g>'


def svg(body, box):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {box} {box}" '
            f'stroke-linejoin="round" stroke-linecap="round">{body}</svg>')


def build():
    out = {'tabs': {}, 'cap': {}, 'pro': {}}
    for name, fn in (('bench', bench), ('tasks', tasks), ('stash', stash), ('spot', spot), ('log', log)):
        cm._pfx[0] = f'ui{name}'
        cm._cid[0] = 0
        body = fn()
        mbody = muted(body).replace(f'ui{name}', f'ui{name}m')
        out['tabs'][name] = {
            'active': svg(body, 48),
            'inactive': svg(mbody, 48),
            'activeHalo': svg(halo(body) + body.replace(f'ui{name}', f'ui{name}h'), 48),
            'inactiveHalo': svg(halo(mbody) + mbody.replace(f'ui{name}m', f'ui{name}mh'), 48),
        }
    for name, fn in (('cap', cap), ('pro', pro)):
        cm._pfx[0] = f'ui{name}'
        cm._cid[0] = 0
        body = fn()
        out[name] = {'base': svg(body, 32), 'halo': svg(halo(body) + body.replace(f'ui{name}', f'ui{name}h'), 32)}
    out['ui'] = {}
    out['uiTint'] = {}
    for name, fn, tint in UI_ICONS:
        pf = f'ic{name}X'
        cm._pfx[0] = pf
        cm._cid[0] = 0
        body = fn()
        mbody = muted(body).replace(pf, pf + 'm')
        out['ui'][name] = {
            'base': svg(body, 48),
            'halo': svg(halo(body) + body.replace(pf, pf + 'h'), 48),
            'muted': svg(mbody, 48),
            'mutedHalo': svg(halo(mbody) + mbody.replace(pf + 'm', pf + 'mh'), 48),
        }
        if tint:
            out['uiTint'][name] = [tint[0], tint[1]] if tint[1] else [tint[0]]
    return out


def write_ts(art):
    j = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731
    lines = [
        '// GENERATED by scripts/art/gen_icons_ui.py — do not edit.',
        '// Re-run: python3 -I -B scripts/art/gen_icons_ui.py',
        '// UI icons (SVG strings for <SvgArt>): tab icons (48x48), bottle cap and Pro monocle (32x32).',
        '// "Halo" variants have a cream rim for dark palettes.',
        '/* eslint-disable */',
        '',
        "export type TabIconName = 'bench' | 'tasks' | 'stash' | 'spot' | 'log';",
        'export type TabIconSet = { active: string; inactive: string; activeHalo: string; inactiveHalo: string };',
        '',
        f'export const TAB_ICON_SVG: Record<TabIconName, TabIconSet> = {j(art["tabs"])};',
        '',
        f'export const CAP_SVG: {{ base: string; halo: string }} = {j(art["cap"])};',
        '',
        f'export const PRO_SVG: {{ base: string; halo: string }} = {j(art["pro"])};',
        '',
        '// Small UI icons (48x48 = a 24 grid at 2x). "muted" = disabled. uiTint = colors <UiIcon color> may swap.',
        'export type UiIconName = ' + ' | '.join(f"'{n}'" for n in art['ui']) + ';',
        'export type UiIconSet = { base: string; halo: string; muted: string; mutedHalo: string };',
        f'export const UI_ICON_SVG: Record<UiIconName, UiIconSet> = {j(art["ui"])};',
        f'export const UI_ICON_TINT: Partial<Record<UiIconName, string[]>> = {j(art["uiTint"])};',
        '',
    ]
    os.makedirs(os.path.dirname(OUT_TS), exist_ok=True)
    with open(OUT_TS, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines))


if __name__ == '__main__':
    art = build()
    write_ts(art)
    if '--json' in sys.argv:
        with open(sys.argv[sys.argv.index('--json') + 1], 'w') as fh:
            json.dump(art, fh)
    print(f'ok -> {os.path.relpath(OUT_TS, ROOT)} ({os.path.getsize(OUT_TS) // 1024} KB)')
