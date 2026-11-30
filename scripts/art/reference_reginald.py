"""Generate Sir Reginald art-test SVGs. Shared paths are emitted from the same
strings, so the bench and unchanged body parts are identical across poses.
Usage: python3 -I gen_reginald.py <out_dir>
"""
import math
import os
import sys

INK = '#3B2F25'
SW = 3        # main outline
SWD = 2.2     # interior detail lines

C = dict(
    hat='#C44536', hat_s='#A3362B', pom='#F1E4C8', pom_s='#DCCBA8',
    feather='#8E949C', feather_s='#737982',
    skin='#E9B98F', skin_s='#D49F76', nose='#E39A7A', nose_s='#CB8062', blush='#E8957A',
    beard='#A39B8E', beard_s='#867E72', mus='#CFC8BC', mus_s='#B5AD9F',
    coat='#6B5440', coat_s='#574330', patch='#8FA05E', patch_s='#7A8A4E',
    scarf='#B23A2E', scarf_s='#93301F', cream='#F1E4C8',
    silk='#C25B7A', silk_s='#A3475F',
    pants='#5E6B73', pants_s='#4D5860', boot='#7A5638', boot_s='#62442C', sole='#4A3F37',
    sock1='#C9A227', sock2='#4F9A94',
    glove='#8A6E52', glove_s='#735A42',
    gold='#C9A227', gold_s='#A8861C', glass='#FFF8EC',
    wood='#9C6840', wood_s='#85582F', back='#8A5A36', back_s='#74492A',
    iron='#5A524B',
    paper='#F3C7B4', paper_s='#E3AF9B', paper_ink='#B0766A',
    cup='#FFF8EC', cup_s='#E6D9C2',
)


def f(v):
    s = f'{v:.1f}'
    return s[:-2] if s.endswith('.0') else s


def cr(pts, closed=True, t=1.0):
    """Catmull-Rom spline through points -> cubic bezier path (organic, hand-drawn)."""
    n = len(pts)
    d = f'M{f(pts[0][0])},{f(pts[0][1])}'
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if (closed or i > 0) else pts[0]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if (closed or i + 2 < n) else pts[-1]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6 * t, p1[1] + (p2[1] - p0[1]) / 6 * t)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6 * t, p2[1] - (p3[1] - p1[1]) / 6 * t)
        d += f' C{f(c1[0])},{f(c1[1])} {f(c2[0])},{f(c2[1])} {f(p2[0])},{f(p2[1])}'
    return d + (' Z' if closed else '')


def scallop(pts, bulge=0.45, center=None):
    """Open chain of quadratic bumps between points, bulging away from center."""
    cx, cy = center
    d = ''
    for a, b in zip(pts, pts[1:]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        dx, dy = mx - cx, my - cy
        L = math.hypot(dx, dy) or 1
        seg = math.hypot(b[0] - a[0], b[1] - a[1])
        q = (mx + dx / L * seg * bulge, my + dy / L * seg * bulge)
        d += f' Q{f(q[0])},{f(q[1])} {f(b[0])},{f(b[1])}'
    return d


_cid = [0]
_pfx = ['r']


def shape(d, fill, shade_d=None, shade=None, sw=SW, extra=''):
    """Flat fill + one clipped shade tone + confident outline."""
    out = f'<path d="{d}" fill="{fill}"/>'
    if shade_d:
        _cid[0] += 1
        cid = f'{_pfx[0]}{_cid[0]}'
        out += (f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
                f'<path d="{shade_d}" fill="{shade}" clip-path="url(#{cid})"/>')
    out += extra
    out += f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{sw}"/>'
    return out


def line(d, w=SWD, color=INK, extra=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}"{extra}/>'


def oline(d, w, color):
    """Outlined thick stroke (iron bars, Z letters)."""
    return line(d, w + 2 * SW, INK) + line(d, w, color)


# --------------------------------------------------------------------------- bench
def bench():
    s = ['<g id="bench">']
    s.append('<ellipse cx="240" cy="566" rx="214" ry="12" fill="#3B2F25" opacity="0.13"/>')
    # back posts
    for x in (78, 402):
        s.append(oline(f'M{x},398 C{x+1},340 {x-1},290 {x+1},238', 9, C['iron']))
    # back planks (slightly uneven)
    p1 = cr([(34, 252), (130, 248), (240, 250), (350, 247), (446, 251), (448, 268), (446, 285),
             (350, 287), (240, 285), (130, 288), (33, 285), (31, 268)])
    s.append(shape(p1, C['back'], 'M20,276 L460,272 L460,300 L20,300 Z', C['back_s']))
    p2 = cr([(36, 300), (140, 297), (240, 299), (345, 296), (444, 299), (446, 316), (444, 333),
             (345, 334), (240, 332), (140, 335), (35, 333), (33, 316)])
    s.append(shape(p2, C['back'], 'M20,324 L460,321 L460,350 L20,350 Z', C['back_s']))
    s.append(line('M60,262 C90,259 104,265 132,262', SWD))
    s.append(line('M372,272 C392,270 404,274 420,271', SWD))
    s.append(line('M96,315 C120,312 140,318 158,314', SWD))
    s.append(line('M330,310 C352,307 372,312 400,309', SWD))
    # nail heads
    for x, y in ((78, 266), (402, 266), (78, 316), (402, 316)):
        s.append(f'<circle cx="{x}" cy="{y}" r="3.2" fill="{INK}"/>')
    # scroll armrests (iron)
    s.append(oline('M44,396 C40,372 40,352 56,346 C70,341 78,352 70,360 C64,366 56,360 60,354', 7, C['iron']))
    s.append(oline('M436,396 C440,372 440,352 424,346 C410,341 402,352 410,360 C416,366 424,360 420,354', 7, C['iron']))
    # legs (iron, curly feet)
    s.append(oline('M70,430 C66,470 72,512 62,546 C58,556 48,558 46,552', 9, C['iron']))
    s.append(oline('M410,430 C414,470 408,512 418,546 C422,556 432,558 434,552', 9, C['iron']))
    s.append(oline('M70,486 C130,480 350,480 410,486', 6, C['iron']))
    # seat top + front
    top = 'M30,404 C34,396 40,390 47,386 C160,384 320,385 433,386 C440,390 446,396 450,404 C320,406 160,405 30,404 Z'
    s.append(shape(top, C['wood']))
    front = 'M30,404 C160,405 320,406 450,404 C451,412 451,422 449,430 C320,432 160,431 31,430 C29,421 29,412 30,404 Z'
    s.append(shape(front, C['wood_s']))
    s.append(line('M110,394 C140,392 160,396 190,394', SWD))
    s.append(line('M300,396 C330,393 352,397 376,395', SWD))
    s.append('</g>')
    return ''.join(s)


# --------------------------------------------------------------------------- legs
def legs():
    s = ['<g id="legs">']
    # trouser legs
    L = cr([(196, 426), (234, 426), (233, 470), (230, 512), (200, 514), (197, 470)])
    R = cr([(250, 426), (288, 426), (287, 470), (284, 512), (252, 513), (251, 470)])
    s.append(shape(L, C['pants'], 'M222,420 L240,420 L240,520 L218,520 Z', C['pants_s']))
    s.append(shape(R, C['pants'], 'M276,420 L294,420 L294,520 L272,520 Z', C['pants_s']))
    # mismatched socks (a choice, not a mishap)
    s.append(shape(cr([(201, 508), (229, 508), (228, 524), (202, 524)]), C['sock1']))
    s.append(shape(cr([(253, 508), (283, 508), (282, 524), (254, 524)]), C['sock2']))
    s.append(line('M203,516 L227,516', 1.8))
    s.append(line('M255,516 L281,516', 1.8))
    # boots, toes turned out
    bl = cr([(204, 520), (228, 519), (234, 534), (232, 552), (200, 556), (176, 554), (170, 544), (182, 534)])
    br = cr([(256, 520), (281, 519), (296, 532), (310, 542), (306, 554), (282, 557), (252, 553), (251, 536)])
    s.append(shape(bl, C['boot'], 'M160,546 L240,544 L240,570 L160,570 Z', C['boot_s']))
    s.append(shape(br, C['boot'], 'M240,546 L320,544 L320,570 L240,570 Z', C['boot_s']))
    s.append(line('M209,528 L223,526 M211,535 L225,533', 2))
    s.append(line('M261,527 L275,529 M262,534 L277,536', 2))
    s.append(f'<circle cx="186" cy="545" r="2.4" fill="#FFF8EC" opacity="0.55"/>')
    s.append(f'<circle cx="298" cy="545" r="2.4" fill="#FFF8EC" opacity="0.55"/>')
    s.append('</g>')
    return ''.join(s)


# --------------------------------------------------------------------------- body
def body():
    s = ['<g id="body">']
    coat = cr([(240, 262), (282, 265), (312, 280), (330, 306), (340, 346), (348, 388), (352, 426),
               (318, 436), (278, 437), (240, 433), (200, 437), (160, 435), (128, 425), (132, 386),
               (141, 346), (151, 307), (169, 280), (200, 265)])
    shade = cr([(300, 270), (336, 300), (360, 400), (356, 440), (300, 444), (318, 400), (312, 330)])
    s.append(shape(coat, C['coat'], shade, C['coat_s']))
    # lapels + front opening
    s.append(line('M214,306 C222,320 232,334 238,348 C246,334 256,320 266,304', SWD))
    s.append(line('M238,348 C237,380 236,408 236,434', SWD))
    # hem fold
    s.append(line('M150,420 C160,416 168,418 176,424', SWD))
    # mismatched buttons
    s.append(shape(cr([(220, 360), (228, 359), (229, 367), (221, 368)]), '#8A6E52', sw=2))
    s.append(f'<circle cx="225" cy="391" r="5" fill="{C["gold"]}" stroke="{INK}" stroke-width="2" stroke-dasharray="2.2 1.4"/>')
    s.append(f'<circle cx="225" cy="391" r="2" fill="{C["gold_s"]}"/>')
    s.append(f'<circle cx="225" cy="417" r="4.6" fill="{C["sock2"]}" stroke="{INK}" stroke-width="2"/>')
    # breast pocket + silk pocket square (secret luxury)
    silk = 'M266,333 C266,326 268,320 272,316 L276,325 L281,313 L286,324 L293,315 C296,321 297,328 296,333 Z'
    s.append(shape(silk, C['silk'], 'M285,312 L300,312 L300,336 L287,336 Z', C['silk_s'], sw=2.4))
    s.append(f'<circle cx="276" cy="329" r="1.6" fill="{C["gold"]}"/><circle cx="289" cy="327" r="1.6" fill="{C["gold"]}"/>')
    s.append(shape(cr([(262, 332), (300, 330), (301, 343), (263, 345)]), C['coat_s'], sw=2.4))
    s.append(line('M266,339 L297,337', 1.4, '#3B2F25', ' stroke-dasharray="3 3"'))
    # scarf tail hanging from under the beard
    tail = cr([(190, 296), (210, 300), (208, 330), (206, 360), (186, 362), (186, 330)])
    s.append(shape(tail, C['scarf'], 'M200,290 L214,290 L214,370 L198,370 Z', C['scarf_s']))
    s.append(line('M188,318 C196,320 202,320 209,318', 4, C['cream']))
    s.append(line('M187,340 C195,342 201,342 207,340', 4, C['cream']))
    s.append(line('M189,362 L188,370 M195,362 L195,371 M201,362 L202,370', 2))
    s.append('</g>')
    return ''.join(s)


# --------------------------------------------------------------------------- head
def face_base():
    s = []
    # ears
    s.append(shape(cr([(186, 198), (172, 194), (163, 206), (167, 222), (180, 228), (188, 220)]),
                   C['skin'], extra=line('M176,204 C171,210 173,216 179,218', 2)))
    s.append(shape(cr([(294, 196), (308, 191), (317, 203), (314, 220), (301, 226), (292, 218)]),
                   C['skin'], extra=line('M304,202 C310,208 308,214 302,217', 2)))
    face = cr([(240, 150), (276, 155), (298, 178), (304, 212), (294, 244), (268, 262), (240, 268),
               (210, 263), (186, 244), (177, 212), (183, 178), (206, 157)])
    s.append(shape(face, C['skin'], cr([(286, 166), (306, 196), (302, 236), (280, 262), (258, 272), (284, 238), (292, 204)]), C['skin_s']))
    s.append(f'<ellipse cx="203" cy="232" rx="11" ry="8" fill="{C["blush"]}" opacity="0.55"/>')
    s.append(f'<ellipse cx="285" cy="229" rx="11" ry="8" fill="{C["blush"]}" opacity="0.55"/>')
    return ''.join(s)


def beard(mouth):
    s = ['<g id="beard">']
    outer = [(298, 220), (308, 244), (316, 268), (310, 291), (294, 306), (272, 315), (249, 318),
             (226, 316), (204, 309), (184, 296), (170, 276), (174, 252), (183, 230)]
    rev = list(reversed(outer))
    d = f'M{rev[0][0]},{rev[0][1]}' + scallop(rev, 0.32, (242, 262)) + ' C282,252 206,258 183,230 Z'
    shade = 'M180,296 C214,312 262,316 300,298 C312,290 318,280 320,270 L330,340 L170,340 Z'
    s.append(shape(d, C['beard'], shade, C['beard_s']))
    # curl texture
    for c in ('M196,276 c4,-6 12,-6 14,0', 'M282,284 c4,-6 12,-5 13,1', 'M232,302 c4,-6 12,-6 14,0',
              'M262,296 c3,-5 10,-5 12,0', 'M205,295 c3,-5 9,-5 11,0'):
        s.append(line(c, 2))
    s.append(mouth)
    # handlebar mustache with dignified curls
    mus = cr([(244, 243), (262, 238), (281, 240), (294, 233), (292, 246), (277, 256), (258, 258),
              (244, 253), (230, 259), (210, 257), (195, 247), (193, 234), (207, 242), (226, 240)])
    s.append(shape(mus, C['mus'], 'M240,252 L300,240 L300,264 L240,264 Z', C['mus_s']))
    s.append(line('M294,233 C298,226 292,220 287,225', 2.6))
    s.append(line('M193,234 C189,227 195,221 200,226', 2.6))
    s.append('</g>')
    return ''.join(s)


def nose():
    d = cr([(236, 215), (253, 213), (263, 225), (261, 241), (247, 249), (230, 246), (223, 234), (226, 221)])
    return shape(d, C['nose'], cr([(252, 226), (266, 230), (262, 252), (240, 254), (254, 242)]), C['nose_s']) + \
        f'<ellipse cx="236" cy="224" rx="3.6" ry="2.6" fill="#FFF8EC" opacity="0.7"/>'


def hat():
    s = []
    # pigeon feather tucked in the fold, angled up-left
    fd = 'M188,170 C176,150 160,128 146,110 C142,118 144,128 150,138 C143,136 140,142 146,148 C158,160 172,168 186,176 Z'
    s.append(shape(fd, C['feather'], 'M140,128 L190,170 L190,180 L140,150 Z', C['feather_s'], sw=2.6))
    s.append(line('M186,172 C172,156 160,138 148,116', 1.8))
    # crown slumping to the right
    crown = cr([(174, 168), (176, 132), (196, 106), (232, 93), (270, 94), (300, 104), (322, 118), (334, 134),
                (326, 150), (310, 162), (276, 159), (240, 157), (204, 160)])
    s.append(shape(crown, C['hat'], cr([(286, 100), (330, 120), (344, 148), (310, 172), (300, 140)]), C['hat_s']))
    s.append(line('M206,140 C210,124 222,112 236,106', 2))
    s.append(line('M258,104 C276,108 292,118 300,132', 2))
    # folded band
    band = cr([(168, 192), (166, 172), (190, 160), (240, 154), (290, 157), (314, 168), (315, 191),
               (290, 187), (240, 185), (192, 189)])
    s.append(shape(band, C['hat'], 'M282,150 L320,150 L320,200 L284,200 Z', C['hat_s']))
    for i, x in enumerate(range(184, 306, 14)):
        top = 165 - 7 * math.sin(math.pi * (x - 170) / 145)
        s.append(line(f'M{x},{f(top + 4)} L{x + (1 if i % 2 else -1)},{f(top + 22)}', 1.8, INK, ' opacity="0.55"'))
    # pom-pom
    pom = 'M330,96' + scallop([(330, 96), (346, 100), (352, 116), (346, 131), (330, 136), (315, 130),
                               (309, 115), (316, 101), (330, 96)], 0.3, (331, 116)) + ' Z'
    s.append(shape(pom, C['pom'], 'M332,118 C342,118 352,112 358,104 L360,140 L320,142 Z', C['pom_s']))
    return ''.join(s)


def eyes(kind):
    s = ['<g id="eyes">']
    if kind == 'smug':
        for cx, cy in ((216, 211), (264, 209)):
            s.append(f'<circle cx="{cx}" cy="{cy}" r="5.6" fill="{INK}"/><circle cx="{cx+1.8}" cy="{cy-1.8}" r="1.6" fill="#FFF8EC"/>')
            s.append(f'<path d="M{cx-8},{cy-1} C{cx-6},{cy-10} {cx+6},{cy-10} {cx+8},{cy-1} Z" fill="{C["skin"]}"/>')
            s.append(line(f'M{cx-8},{cy-1.5} C{cx-3},{cy-3.5} {cx+3},{cy-3.5} {cx+8},{cy-1}', 2.4))
    elif kind == 'read':
        for cx, cy in ((216, 214), (264, 212)):
            s.append(f'<circle cx="{cx}" cy="{cy}" r="5.6" fill="{INK}"/><circle cx="{cx+1.6}" cy="{cy-2}" r="1.6" fill="#FFF8EC"/>')
    elif kind == 'sleep':
        s.append(line('M207,211 C211,217 221,217 225,211', 2.8))
        s.append(line('M255,209 C259,215 269,215 273,209', 2.8))
    s.append('</g>')
    return ''.join(s)


def brows(kind):
    s = ['<g id="brows">']
    if kind == 'smug':
        L = cr([(203, 199), (208, 191), (220, 189), (230, 193), (229, 198), (217, 196)])
        R = cr([(251, 196), (256, 191), (268, 190), (279, 194), (277, 199), (264, 197)])
    elif kind == 'read':  # left brow shoots up, right brow squints into the monocle
        L = cr([(201, 194), (206, 183), (218, 179), (230, 184), (228, 190), (216, 186)])
        R = cr([(251, 199), (258, 195), (270, 196), (279, 201), (276, 205), (262, 201)])
    else:  # sleep: relaxed, drooping
        L = cr([(203, 199), (210, 194), (222, 194), (230, 199), (227, 202), (214, 199)])
        R = cr([(251, 198), (259, 193), (271, 193), (278, 198), (276, 202), (262, 198)])
    s.append(shape(L, C['beard'], sw=2.4))
    s.append(shape(R, C['beard'], sw=2.4))
    s.append('</g>')
    return ''.join(s)


def monocle(on_eye):
    if on_eye:
        cx, cy = 264, 210
        string = 'M279,218 C300,236 306,262 300,290 C298,300 290,312 282,322'
    else:  # popped out, dangling on the beard
        cx, cy = 300, 352
        string = 'M284,334 C292,336 298,330 300,335'
    ring = (f'<circle cx="{cx}" cy="{cy}" r="14" fill="{C["glass"]}" opacity="0.35"/>'
            f'<path d="M{cx-17},{cy} a17,17 0 1,0 34,0 a17,17 0 1,0 -34,0 Z M{cx-12},{cy} a12,12 0 1,1 24,0 a12,12 0 1,1 -24,0 Z" '
            f'fill="{C["gold"]}" fill-rule="evenodd" stroke="{INK}" stroke-width="2.4"/>'
            + line(f'M{cx-6},{cy-6} C{cx-3},{cy-8} {cx},{cy-8} {cx+2},{cy-7}', 2, '#FFF8EC'))
    return '<g id="monocle">' + line(string, 1.6) + ring + '</g>'


def head(pose):
    if pose == 'sit':
        mouth = (f'<path d="M232,266 C240,272 252,270 262,262 C258,272 246,278 236,274 Z" fill="#8C4A3E" stroke="{INK}" stroke-width="2.4"/>')
    elif pose == 'read':
        mouth = line('M236,269 C244,267 252,268 259,266', 2.4)
    else:
        mouth = f'<ellipse cx="246" cy="270" rx="6" ry="5" fill="#7A3E34" stroke="{INK}" stroke-width="2.4"/>'
    tf = ' transform="rotate(9 240 270)"' if pose == 'sleep' else ''
    s = [f'<g id="head"{tf}>', face_base(), beard(mouth), nose(), hat(),
         eyes({'sit': 'smug', 'read': 'read', 'sleep': 'sleep'}[pose]),
         brows({'sit': 'smug', 'read': 'read', 'sleep': 'sleep'}[pose])]
    if pose != 'sleep':
        s.append(monocle(True))
    s.append('</g>')
    return ''.join(s)


# --------------------------------------------------------------------------- arms
def glove(pts, tips):
    """Fingerless knit glove + skin fingertips."""
    out = shape(cr(pts), C['glove'])
    for t in tips:
        out += shape(cr(t), C['skin'], sw=2.4)
    return out


def elbow_patch(cx, cy, rot):
    d = cr([(cx - 11, cy - 9), (cx + 10, cy - 11), (cx + 12, cy + 9), (cx - 10, cy + 11)])
    return (f'<g transform="rotate({rot} {cx} {cy})">' + shape(d, C['patch'], sw=2.4) +
            line(cr([(cx - 7, cy - 5), (cx + 6, cy - 6), (cx + 7, cy + 5), (cx - 6, cy + 6)]), 1.4, INK,
                 ' stroke-dasharray="2.6 2.4"') + '</g>')


def arms(pose):
    s = []
    if pose == 'sit':
        # right arm (viewer's left): hand resting on the knee
        sl = cr([(176, 280), (158, 296), (144, 336), (144, 378), (158, 410), (182, 420), (198, 404),
                 (186, 372), (180, 334), (186, 300)])
        s.append('<g id="arm_right">' + shape(sl, C['coat'], 'M170,330 C180,360 190,390 200,420 L210,420 L210,320 Z', C['coat_s']))
        s.append(elbow_patch(154, 358, -8))
        s.append(line('M162,404 C170,408 180,410 190,404', 2))
        s.append(glove([(172, 410), (196, 404), (212, 416), (210, 430), (190, 434), (172, 426)],
                       [[(206, 418), (216, 420), (216, 430), (207, 431)], [(196, 428), (206, 430), (205, 438), (196, 437)]]))
        s.append('</g>')
        # left arm (viewer's right): teacup at the chest, pinky raised
        sl2 = cr([(304, 280), (326, 296), (342, 330), (350, 366), (346, 390), (328, 399), (306, 392),
                  (298, 378), (312, 370), (324, 372), (328, 352), (318, 314)])
        s.append('<g id="arm_left">' + shape(sl2, C['coat'], 'M330,300 L370,300 L370,410 L320,410 C342,380 340,330 330,300 Z', C['coat_s']))
        s.append(line('M300,384 C306,380 312,380 318,384', 2))
        # pinky up!
        s.append(shape(cr([(300, 374), (308, 366), (316, 356), (321, 355), (320, 361), (312, 372), (304, 380)]), C['skin'], sw=2.4))
        s.append(glove([(280, 370), (294, 364), (305, 371), (306, 388), (294, 394), (280, 388)],
                       [[(278, 372), (286, 370), (287, 378), (279, 379)], [(278, 380), (286, 379), (287, 387), (279, 388)]]))
        s.append('</g>')
    elif pose == 'sleep':
        # forearms folded over the belly, hands clasped
        sl = cr([(176, 280), (158, 298), (146, 336), (146, 372), (162, 394), (196, 398), (232, 390),
                 (234, 372), (200, 372), (180, 360), (182, 316)])
        s.append('<g id="arm_right">' + shape(sl, C['coat'], 'M150,382 C180,392 210,396 240,390 L240,410 L140,410 Z', C['coat_s']))
        s.append(elbow_patch(156, 352, -8))
        s.append(line('M220,372 C224,380 224,386 222,392', 2))
        s.append('</g>')
        sl2 = cr([(304, 280), (322, 298), (334, 336), (334, 372), (318, 394), (284, 398), (248, 390),
                  (246, 372), (280, 372), (300, 360), (298, 316)])
        s.append('<g id="arm_left">' + shape(sl2, C['coat'], 'M300,300 C330,330 340,380 320,400 L360,410 L360,290 Z', C['coat_s']))
        s.append(line('M258,372 C254,380 254,386 256,392', 2))
        s.append(glove([(222, 372), (240, 366), (258, 372), (260, 390), (240, 398), (220, 390)],
                       [[(228, 378), (236, 376), (237, 384), (229, 386)], [(242, 377), (250, 376), (251, 384), (243, 386)]]))
        s.append(line('M240,368 L240,394', 1.8))
        s.append('</g>')
    else:  # read: both hands gripping the paper edges
        sl = cr([(178, 282), (156, 290), (134, 310), (116, 336), (122, 358), (142, 352), (160, 326), (184, 304)])
        s.append('<g id="arm_right">' + shape(sl, C['coat'], 'M120,354 C140,350 160,330 180,300 L190,370 L110,380 Z', C['coat_s']))
        s.append(elbow_patch(140, 314, -40))
        s.append(glove([(106, 336), (124, 330), (136, 340), (134, 362), (118, 368), (104, 358)], []))
        s.append('</g>')
        sl2 = cr([(302, 282), (324, 290), (346, 310), (364, 336), (358, 358), (338, 352), (320, 326), (296, 304)])
        s.append('<g id="arm_left">' + shape(sl2, C['coat'], 'M340,300 C350,330 360,350 370,360 L370,380 L330,380 Z', C['coat_s']))
        s.append(glove([(374, 336), (356, 330), (344, 340), (346, 362), (362, 368), (376, 358)], []))
        s.append('</g>')
    return ''.join(s)


# --------------------------------------------------------------------------- props
def prop(pose):
    s = ['<g id="prop">']
    if pose == 'sit':
        # tiny porcelain teacup with gold rim, handle under his fingers
        s.append(line('M282,362 C294,360 296,378 282,380', 5 + 2 * SW, INK) + line('M282,362 C294,360 296,378 282,380', 5, C['cup']))
        cup = cr([(248, 356), (286, 356), (284, 374), (276, 386), (258, 386), (250, 374)])
        s.append(shape(cup, C['cup'], 'M274,350 L292,350 L292,392 L270,392 Z', C['cup_s'], sw=2.4))
        s.append(line('M250,359 C262,361 274,361 285,359', 2.2, C['gold']))
        s.append(f'<circle cx="266" cy="372" r="3" fill="{C["silk"]}"/>')
        s.append(line('M258,348 c-4,-6 4,-8 0,-14', 1.8, INK, ' opacity="0.45"'))
        s.append(line('M270,346 c-4,-6 4,-8 0,-14', 1.8, INK, ' opacity="0.45"'))
    elif pose == 'sleep':
        for (x, y, k) in ((352, 178, 1.0), (378, 140, 0.8), (398, 110, 0.62)):
            w, h = 22 * k, 22 * k
            d = f'M{f(x)},{f(y)} C{f(x+w*0.4)},{f(y-1)} {f(x+w*0.7)},{f(y+1)} {f(x+w)},{f(y)} L{f(x+1)},{f(y+h)} C{f(x+w*0.4)},{f(y+h+1)} {f(x+w*0.7)},{f(y+h-1)} {f(x+w+1)},{f(y+h)}'
            s.append(line(d, 5 * k + 2 * SW, INK) + line(d, 5 * k, '#FFF8EC'))
        s.append(monocle(False))
    else:
        # pink financial newspaper, slightly tilted
        s.append('<g transform="rotate(-3 240 360)">')
        page = cr([(130, 296), (186, 293), (240, 296), (294, 292), (350, 296), (352, 360), (350, 426),
                   (294, 429), (240, 425), (186, 428), (132, 426), (128, 360)], t=0.6)
        s.append(shape(page, C['paper'], 'M240,280 L370,280 L370,440 L240,440 Z', C['paper_s']))
        s.append(line('M240,298 C241,340 239,384 240,424', 2))
        # masthead
        s.append(f'<path d="M146,306 L226,305 L226,318 L146,319 Z" fill="{C["paper_ink"]}"/>')
        s.append(f'<path d="M254,305 L334,306 L334,318 L254,318 Z" fill="{C["paper_ink"]}"/>')
        # rising caps chart (with a smug little arrow)
        s.append(line('M150,388 L172,374 L186,380 L206,352 L222,344', 3, C['paper_ink']))
        s.append(line('M212,342 L223,343 L220,354', 3, C['paper_ink']))
        s.append(line('M150,330 L150,396 L226,396', 2, C['paper_ink']))
        # bottle-cap "stock" icon
        s.append(f'<circle cx="166" cy="346" r="7" fill="{C["gold"]}" stroke="{C["paper_ink"]}" stroke-width="1.8" stroke-dasharray="2 1.4"/>')
        # text squiggles
        for i, y in enumerate(range(332, 418, 12)):
            w = 66 if i % 3 else 52
            s.append(line(f'M258,{y} c{w*0.25},-2 {w*0.5},2 {w},0', 2, C['paper_ink']))
        s.append(line('M150,410 c18,-2 40,2 64,0', 2, C['paper_ink']))
        s.append('</g>')
        # his thumbs, pinned over the paper edge (move with arm_right / arm_left)
        s.append('<g id="thumbs">' + shape(cr([(128, 336), (142, 335), (144, 345), (130, 347)]), C['skin'], sw=2.4) + shape(cr([(352, 334), (338, 334), (337, 344), (351, 346)]), C['skin'], sw=2.4) + '</g>')
    s.append('</g>')
    return ''.join(s)


# --------------------------------------------------------------------------- assemble
def svg(pose):
    _cid[0] = 0
    _pfx[0] = pose[:2]
    order = [bench(), legs(), body(), head(pose)]
    # sit: fingers over the cup handle; read: arms behind the paper; sleep: monocle dangles over arm
    order += [prop(pose), arms(pose)] if pose == 'sit' else [arms(pose), prop(pose)]
    title = {'sit': 'Sir Reginald, sitting', 'sleep': 'Sir Reginald, dozing', 'read': 'Sir Reginald, reading the pink pages'}[pose]
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" width="480" height="600">'
            f'<title>{title}</title>'
            '<!-- arm_left / arm_right = Sir Reginald\'s own left / right (viewer\'s right / left). -->'
            '<g stroke-linejoin="round" stroke-linecap="round">' + ''.join(order) + '</g></svg>\n')


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for pose in ('sit', 'sleep', 'read'):
        with open(os.path.join(out, f'sir_reginald_{pose}.svg'), 'w') as fh:
            fh.write(svg(pose))
    print('ok')
