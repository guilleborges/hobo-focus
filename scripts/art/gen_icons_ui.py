"""Generate Hobodoro's small UI icons: the 5 tab icons, the bottle-cap coin and the Pro monocle.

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
