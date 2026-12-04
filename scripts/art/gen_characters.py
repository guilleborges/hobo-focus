"""Generate the in-app character art (all 14 poses) in the approved art-test style.

Output: src/art/characters/poses.generated.ts
Usage:  python3 -I scripts/art/gen_characters.py   (run from anywhere)

How the pieces fit (all in one 480x600 viewBox, NO bench: the scene draws it;
the seat top is at y~400 exactly as in the art test):
  POSE_SVG[pose]      the whole character with slots to fill in:
                        %BACK_ACC%   buddy accessory on the chest (tie)
                        %LEGS% %BODY% %FACE% %NOSE%  SHARED_SVG (same in every pose)
                        %BEARD%      SHARED_SVG.BEARD_ON / BEARD_OFF, with %MOUTH% = MOUTH_SVG[pose]
                        %NECK_ACC%   buddy accessory at the neck (pearls)
                        %HAT%        HAT_SVG[hatStyle] (inside the head group, so it
                                     follows each pose's head tilt automatically)
                        %FACE_ACC%   buddy accessory on the face (monocle, glasses)
                        %FRONT_ACC%  buddy accessory in front of everything
  Colors that change per buddy are tokens like %HAT_C%, %COAT_C%, %SKIN_C%...
  (see TOKENS). src/art/characters/compose.ts fills them in at runtime.
Parts that do not change between poses come from the same function, so their
paths are IDENTICAL in every pose (ready for later animation).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402
from common import INK, SW, SWD, C, f, cr, scallop, line, oline  # noqa: E402,F401

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'src', 'art', 'characters', 'poses.generated.ts')

POSES = ['sit', 'sleep', 'read', 'play_music', 'eat', 'drink', 'wave', 'dance',
         'stretch', 'pet', 'warm_hands', 'point', 'celebrate', 'sulk', 'cut_ribbon']
HATS = ['beanie', 'tophat', 'cap', 'none']
BUDDIES = ['reginald', 'tony', 'doug', 'gus', 'marmalade', 'fifi', 'pemberton']

# Buddy-variable colors become tokens (filled in by compose.ts).
TOKENS = ['HAT', 'HAT_S', 'COAT', 'COAT_S', 'SKIN', 'SKIN_S', 'NOSE', 'NOSE_S', 'BLUSH',
          'BEARD', 'BEARD_S', 'MUS', 'MUS_S', 'HAIR', 'HAIR_S']
P = dict(C)
P.update({k.lower(): f'%{k}_C%' for k in TOKENS})
P['brow'] = P['hair']
WHITE = '#FFF8EC'


def shape(d, fill, shade_d=None, shade=None, sw=SW, extra=''):
    return common.shape(d, fill, shade_d, shade, sw, extra)


def part(prefix, fn, *a):
    """Run a drawing function with its own clipPath id prefix (ids stay unique
    when layers are combined, and stay identical between poses)."""
    common._pfx[0] = prefix
    common._cid[0] = 0
    return fn(*a)


def g(inner, tf=None, gid=None):
    attrs = (f' id="{gid}"' if gid else '') + (f' transform="{tf}"' if tf else '')
    return f'<g{attrs}>{inner}</g>'


# =========================================================================== legs + body
def legs():
    s = []
    L = cr([(196, 426), (234, 426), (233, 470), (230, 512), (200, 514), (197, 470)])
    R = cr([(250, 426), (288, 426), (287, 470), (284, 512), (252, 513), (251, 470)])
    s.append(shape(L, P['pants'], 'M222,420 L240,420 L240,520 L218,520 Z', P['pants_s']))
    s.append(shape(R, P['pants'], 'M276,420 L294,420 L294,520 L272,520 Z', P['pants_s']))
    s.append(shape(cr([(201, 508), (229, 508), (228, 524), (202, 524)]), P['sock1']))
    s.append(shape(cr([(253, 508), (283, 508), (282, 524), (254, 524)]), P['sock2']))
    s.append(line('M203,516 L227,516', 1.8))
    s.append(line('M255,516 L281,516', 1.8))
    bl = cr([(204, 520), (228, 519), (234, 534), (232, 552), (200, 556), (176, 554), (170, 544), (182, 534)])
    br = cr([(256, 520), (281, 519), (296, 532), (310, 542), (306, 554), (282, 557), (252, 553), (251, 536)])
    s.append(shape(bl, P['boot'], 'M160,546 L240,544 L240,570 L160,570 Z', P['boot_s']))
    s.append(shape(br, P['boot'], 'M240,546 L320,544 L320,570 L240,570 Z', P['boot_s']))
    s.append(line('M209,528 L223,526 M211,535 L225,533', 2))
    s.append(line('M261,527 L275,529 M262,534 L277,536', 2))
    s.append(f'<circle cx="186" cy="545" r="2.4" fill="{WHITE}" opacity="0.55"/>')
    s.append(f'<circle cx="298" cy="545" r="2.4" fill="{WHITE}" opacity="0.55"/>')
    return g(''.join(s), gid='legs')


def body():
    s = []
    coat = cr([(240, 262), (282, 265), (312, 280), (330, 306), (340, 346), (348, 388), (352, 426),
               (318, 436), (278, 437), (240, 433), (200, 437), (160, 435), (128, 425), (132, 386),
               (141, 346), (151, 307), (169, 280), (200, 265)])
    shade = cr([(300, 270), (336, 300), (360, 400), (356, 440), (300, 444), (318, 400), (312, 330)])
    s.append(shape(coat, P['coat'], shade, P['coat_s']))
    s.append(line('M214,306 C222,320 232,334 238,348 C246,334 256,320 266,304', SWD))
    s.append(line('M238,348 C237,380 236,408 236,434', SWD))
    s.append(line('M150,420 C160,416 168,418 176,424', SWD))
    s.append(shape(cr([(220, 360), (228, 359), (229, 367), (221, 368)]), '#8A6E52', sw=2))
    s.append(f'<circle cx="225" cy="391" r="5" fill="{P["gold"]}" stroke="{INK}" stroke-width="2" stroke-dasharray="2.2 1.4"/>')
    s.append(f'<circle cx="225" cy="391" r="2" fill="{P["gold_s"]}"/>')
    s.append(f'<circle cx="225" cy="417" r="4.6" fill="{P["sock2"]}" stroke="{INK}" stroke-width="2"/>')
    silk = 'M266,333 C266,326 268,320 272,316 L276,325 L281,313 L286,324 L293,315 C296,321 297,328 296,333 Z'
    s.append(shape(silk, P['silk'], 'M285,312 L300,312 L300,336 L287,336 Z', P['silk_s'], sw=2.4))
    s.append(f'<circle cx="276" cy="329" r="1.6" fill="{P["gold"]}"/><circle cx="289" cy="327" r="1.6" fill="{P["gold"]}"/>')
    s.append(shape(cr([(262, 332), (300, 330), (301, 343), (263, 345)]), P['coat_s'], sw=2.4))
    s.append(line('M266,339 L297,337', 1.4, INK, ' stroke-dasharray="3 3"'))
    tail = cr([(190, 296), (210, 300), (208, 330), (206, 360), (186, 362), (186, 330)])
    s.append(shape(tail, P['scarf'], 'M200,290 L214,290 L214,370 L198,370 Z', P['scarf_s']))
    s.append(line('M188,318 C196,320 202,320 209,318', 4, P['cream']))
    s.append(line('M187,340 C195,342 201,342 207,340', 4, P['cream']))
    s.append(line('M189,362 L188,370 M195,362 L195,371 M201,362 L202,370', 2))
    return g(''.join(s), gid='body')


# =========================================================================== head
def face_base():
    s = []
    s.append(shape(cr([(186, 198), (172, 194), (163, 206), (167, 222), (180, 228), (188, 220)]),
                   P['skin'], extra=line('M176,204 C171,210 173,216 179,218', 2)))
    s.append(shape(cr([(294, 196), (308, 191), (317, 203), (314, 220), (301, 226), (292, 218)]),
                   P['skin'], extra=line('M304,202 C310,208 308,214 302,217', 2)))
    face = cr([(240, 150), (276, 155), (298, 178), (304, 212), (294, 244), (268, 262), (240, 268),
               (210, 263), (186, 244), (177, 212), (183, 178), (206, 157)])
    s.append(shape(face, P['skin'], FACE_SHADE, P['skin_s']))
    s.append(BLUSH)
    return ''.join(s)


FACE_SHADE = cr([(286, 166), (306, 196), (302, 236), (280, 262), (258, 272), (284, 238), (292, 204)])
BLUSH = (f'<ellipse cx="203" cy="232" rx="11" ry="8" fill="{P["blush"]}" opacity="0.55"/>'
         f'<ellipse cx="285" cy="229" rx="11" ry="8" fill="{P["blush"]}" opacity="0.55"/>')


def nose():
    d = cr([(236, 215), (253, 213), (263, 225), (261, 241), (247, 249), (230, 246), (223, 234), (226, 221)])
    return shape(d, P['nose'], cr([(252, 226), (266, 230), (262, 252), (240, 254), (254, 242)]), P['nose_s']) + \
        f'<ellipse cx="236" cy="224" rx="3.6" ry="2.6" fill="{WHITE}" opacity="0.7"/>'


MOUTH_RED = '#8C4A3E'
TONGUE = '#D9776A'


def mouth(kind):
    if kind == 'smile':
        return f'<path d="M232,266 C240,272 252,270 262,262 C258,272 246,278 236,274 Z" fill="{MOUTH_RED}" stroke="{INK}" stroke-width="2.4"/>'
    if kind == 'flat':
        return line('M236,269 C244,267 252,268 259,266', 2.4)
    if kind == 'o':
        return f'<ellipse cx="246" cy="270" rx="6" ry="5" fill="#7A3E34" stroke="{INK}" stroke-width="2.4"/>'
    if kind == 'pucker':
        return f'<ellipse cx="246" cy="268" rx="4" ry="3.6" fill="#7A3E34" stroke="{INK}" stroke-width="2.2"/>'
    if kind == 'grin':
        return (f'<path d="M226,262 C238,268 256,268 268,260 C268,278 256,290 246,290 C234,290 226,278 226,262 Z" fill="{MOUTH_RED}" stroke="{INK}" stroke-width="2.4"/>'
                f'<path d="M234,284 C240,278 252,278 258,284 C252,290 240,290 234,284 Z" fill="{TONGUE}"/>')
    if kind == 'yawn':
        return (f'<ellipse cx="246" cy="276" rx="9" ry="13" fill="#7A3E34" stroke="{INK}" stroke-width="2.4"/>'
                f'<ellipse cx="246" cy="283" rx="5.5" ry="4" fill="{TONGUE}"/>')
    if kind == 'chew':
        return line('M232,268 C236,272 240,264 245,268 C249,272 253,264 258,268', 2.4)
    if kind == 'frown':
        return line('M234,274 C240,266 252,266 258,273', 2.6)
    if kind == 'aww':
        return f'<path d="M238,267 C243,272 250,271 255,266 C252,273 246,276 241,273 Z" fill="{MOUTH_RED}" stroke="{INK}" stroke-width="2.2"/>'
    raise ValueError(kind)


def beard_layer(m):
    s = []
    outer = [(298, 220), (308, 244), (316, 268), (310, 291), (294, 306), (272, 315), (249, 318),
             (226, 316), (204, 309), (184, 296), (170, 276), (174, 252), (183, 230)]
    rev = list(reversed(outer))
    d = f'M{rev[0][0]},{rev[0][1]}' + scallop(rev, 0.32, (242, 262)) + ' C282,252 206,258 183,230 Z'
    shade = 'M180,296 C214,312 262,316 300,298 C312,290 318,280 320,270 L330,340 L170,340 Z'
    s.append(shape(d, P['beard'], shade, P['beard_s']))
    for c in ('M196,276 c4,-6 12,-6 14,0', 'M282,284 c4,-6 12,-5 13,1', 'M232,302 c4,-6 12,-6 14,0',
              'M262,296 c3,-5 10,-5 12,0', 'M205,295 c3,-5 9,-5 11,0'):
        s.append(line(c, 2))
    s.append(m)
    mus = cr([(244, 243), (262, 238), (281, 240), (294, 233), (292, 246), (277, 256), (258, 258),
              (244, 253), (230, 259), (210, 257), (195, 247), (193, 234), (207, 242), (226, 240)])
    s.append(shape(mus, P['mus'], 'M240,252 L300,240 L300,264 L240,264 Z', P['mus_s']))
    s.append(line('M294,233 C298,226 292,220 287,225', 2.6))
    s.append(line('M193,234 C189,227 195,221 200,226', 2.6))
    return g(''.join(s), gid='beard')


def shaven_layer(m):
    """No beard: a cosy scarf wrap at the neck, a rounder chin, curls at the temples."""
    s = []
    wrap = cr([(194, 268), (240, 279), (286, 268), (294, 284), (288, 300), (240, 310), (192, 300), (186, 284)])
    s.append(shape(wrap, P['scarf'], 'M240,270 L300,262 L304,316 L240,316 Z', P['scarf_s']))
    s.append(line('M196,292 C220,300 260,300 288,290', 4, P['cream']))
    pts = [(177, 212), (182, 242), (202, 266), (240, 284), (278, 266), (298, 242), (304, 212)]
    jaw = cr(pts + [(270, 222), (240, 226), (210, 222)])
    common._cid[0] += 1
    cid = f'{common._pfx[0]}{common._cid[0]}'
    s.append(f'<path d="{jaw}" fill="{P["skin"]}"/>'
             f'<clipPath id="{cid}"><path d="{jaw}"/></clipPath>'
             f'<path d="{FACE_SHADE}" fill="{P["skin_s"]}" clip-path="url(#{cid})"/>'
             f'<path d="M258,272 C280,262 296,246 304,212 L320,212 L320,300 L250,300 Z" fill="{P["skin_s"]}" clip-path="url(#{cid})"/>')
    s.append(line(cr(pts, closed=False), SW))
    s.append(BLUSH)
    s.append(line('M232,281 C238,284 246,284 252,281', 1.8, INK, ' opacity="0.35"'))
    s.append(m)
    # hair curls peeking out at the temples (the hat sits on top of them)
    for side in (1, -1):
        cx = 240 - side * 61
        curl = [(cx + side * 9, 170), (cx - side * 7, 176), (cx - side * 10, 190), (cx - side * 6, 204),
                (cx + side * 4, 212), (cx + side * 10, 200), (cx + side * 9, 184)]
        s.append(shape(cr(curl), P['hair'], f'M{cx - side * 20},196 L{cx + side * 20},196 L{cx + side * 20},220 L{cx - side * 20},220 Z', P['hair_s'], sw=2.4))
        s.append(line(f'M{cx - side * 2},186 c{side * 5},-3 {side * 7},3 {side * 3},7', 1.8))
    return g(''.join(s), gid='chin')


EYE_L, EYE_R = (216, 211), (264, 209)


def eyes(kind):
    s = []
    if kind == 'smug':
        for cx, cy in (EYE_L, EYE_R):
            s.append(f'<circle cx="{cx}" cy="{cy}" r="5.6" fill="{INK}"/><circle cx="{cx+1.8}" cy="{cy-1.8}" r="1.6" fill="{WHITE}"/>')
            s.append(f'<path d="M{cx-8},{cy-1} C{cx-6},{cy-10} {cx+6},{cy-10} {cx+8},{cy-1} Z" fill="{P["skin"]}"/>')
            s.append(line(f'M{cx-8},{cy-1.5} C{cx-3},{cy-3.5} {cx+3},{cy-3.5} {cx+8},{cy-1}', 2.4))
    elif kind == 'open':
        for cx, cy in ((216, 214), (264, 212)):
            s.append(f'<circle cx="{cx}" cy="{cy}" r="5.6" fill="{INK}"/><circle cx="{cx+1.6}" cy="{cy-2}" r="1.6" fill="{WHITE}"/>')
    elif kind == 'wide':
        for cx, cy in ((216, 212), (264, 210)):
            s.append(f'<ellipse cx="{cx}" cy="{cy}" rx="6.4" ry="7.4" fill="{INK}"/><circle cx="{cx+2}" cy="{cy-2.6}" r="2.2" fill="{WHITE}"/>'
                     f'<circle cx="{cx-2}" cy="{cy+3}" r="1" fill="{WHITE}"/>')
    elif kind == 'sleep':
        s.append(line('M207,211 C211,217 221,217 225,211', 2.8))
        s.append(line('M255,209 C259,215 269,215 273,209', 2.8))
    elif kind == 'happy':
        s.append(line('M207,215 C211,207 221,207 225,215', 2.8))
        s.append(line('M255,213 C259,205 269,205 273,213', 2.8))
    elif kind == 'squeeze':
        s.append(line('M208,205 L223,211 L208,217', 2.8))
        s.append(line('M272,203 L257,209 L272,215', 2.8))
    elif kind == 'wink':
        s.append(line('M207,214 C211,207 221,207 225,214', 2.8))
        s.append(f'<circle cx="264" cy="211" r="5.6" fill="{INK}"/><circle cx="265.6" cy="209" r="1.6" fill="{WHITE}"/>')
    elif kind == 'sulk':  # half-lidded side-eye
        for cx, cy in (EYE_L, EYE_R):
            s.append(f'<circle cx="{cx+3}" cy="{cy+1}" r="5.4" fill="{INK}"/>')
            s.append(f'<path d="M{cx-9},{cy+1} L{cx-9},{cy-9} L{cx+9},{cy-9} L{cx+9},{cy+0.5} Z" fill="{P["skin"]}"/>')
            s.append(line(f'M{cx-8},{cy+1.2} L{cx+8},{cy+0.2}', 2.6))
    else:
        raise ValueError(kind)
    return g(''.join(s), gid='eyes')


BROWS = {
    'smug': ([(203, 199), (208, 191), (220, 189), (230, 193), (229, 198), (217, 196)],
             [(251, 196), (256, 191), (268, 190), (279, 194), (277, 199), (264, 197)]),
    'read': ([(201, 194), (206, 183), (218, 179), (230, 184), (228, 190), (216, 186)],
             [(251, 199), (258, 195), (270, 196), (279, 201), (276, 205), (262, 201)]),
    'sleep': ([(203, 199), (210, 194), (222, 194), (230, 199), (227, 202), (214, 199)],
              [(251, 198), (259, 193), (271, 193), (278, 198), (276, 202), (262, 198)]),
    'raised': ([(201, 193), (207, 183), (219, 180), (231, 186), (229, 191), (217, 187)],
               [(249, 189), (256, 181), (268, 180), (280, 187), (277, 192), (265, 186)]),
    'tender': ([(201, 199), (208, 195), (221, 190), (231, 184), (233, 190), (220, 196)],
               [(247, 182), (258, 187), (271, 192), (280, 197), (277, 201), (259, 193)]),
    'angry': ([(201, 186), (213, 189), (225, 195), (233, 201), (229, 205), (213, 196)],
              [(247, 199), (254, 193), (266, 188), (280, 185), (280, 191), (265, 195)]),
    'squeeze': ([(202, 201), (211, 196), (223, 197), (231, 202), (228, 206), (214, 202)],
                [(249, 200), (257, 195), (269, 194), (278, 199), (275, 203), (262, 201)]),
}


def brows(kind):
    L, R = BROWS[kind]
    return g(shape(cr(L), P['brow'], sw=2.4) + shape(cr(R), P['brow'], sw=2.4), gid='brows')


# =========================================================================== hats
def hat_beanie():
    s = []
    fd = 'M188,170 C176,150 160,128 146,110 C142,118 144,128 150,138 C143,136 140,142 146,148 C158,160 172,168 186,176 Z'
    s.append(shape(fd, P['feather'], 'M140,128 L190,170 L190,180 L140,150 Z', P['feather_s'], sw=2.6))
    s.append(line('M186,172 C172,156 160,138 148,116', 1.8))
    crown = cr([(174, 168), (176, 132), (196, 106), (232, 93), (270, 94), (300, 104), (322, 118), (334, 134),
                (326, 150), (310, 162), (276, 159), (240, 157), (204, 160)])
    s.append(shape(crown, P['hat'], cr([(286, 100), (330, 120), (344, 148), (310, 172), (300, 140)]), P['hat_s']))
    s.append(line('M206,140 C210,124 222,112 236,106', 2))
    s.append(line('M258,104 C276,108 292,118 300,132', 2))
    band = cr([(168, 192), (166, 172), (190, 160), (240, 154), (290, 157), (314, 168), (315, 191),
               (290, 187), (240, 185), (192, 189)])
    s.append(shape(band, P['hat'], 'M282,150 L320,150 L320,200 L284,200 Z', P['hat_s']))
    for i, x in enumerate(range(184, 306, 14)):
        top = 165 - 7 * math.sin(math.pi * (x - 170) / 145)
        s.append(line(f'M{x},{f(top + 4)} L{x + (1 if i % 2 else -1)},{f(top + 22)}', 1.8, INK, ' opacity="0.55"'))
    pom = 'M330,96' + scallop([(330, 96), (346, 100), (352, 116), (346, 131), (330, 136), (315, 130),
                               (309, 115), (316, 101), (330, 96)], 0.3, (331, 116)) + ' Z'
    s.append(shape(pom, P['pom'], 'M332,118 C342,118 352,112 358,104 L360,140 L320,142 Z', P['pom_s']))
    return ''.join(s)


def hair_cap():
    """Hair over the top of the head (for the small top hat)."""
    top = [(176, 200), (175, 172), (188, 152), (212, 140), (240, 136), (268, 140), (292, 152), (305, 172), (306, 198)]
    fringe = [(306, 198), (296, 180), (280, 172), (262, 170), (244, 172), (226, 170), (208, 172), (190, 180), (176, 200)]
    d = cr(top, closed=False) + scallop(fringe, 0.3, (240, 120)) + ' Z'
    return shape(d, P['hair'], 'M270,130 L320,150 L320,210 L292,190 Z', P['hair_s'])


def hat_tophat():
    s = [hair_cap()]
    t = []
    crown = cr([(222, 160), (220, 128), (218, 94), (258, 88), (298, 94), (296, 128), (294, 160), (258, 164)], t=0.5)
    t.append(shape(crown, P['hat'], 'M278,80 L310,80 L310,170 L282,170 Z', P['hat_s']))
    t.append(f'<ellipse cx="258" cy="92" rx="38" ry="6" fill="{P["hat_s"]}" stroke="{INK}" stroke-width="2.4"/>')
    band = cr([(220, 140), (258, 145), (296, 140), (295, 156), (258, 161), (221, 156)], t=0.5)
    t.append(shape(band, P['gold'], 'M280,130 L310,130 L310,170 L282,170 Z', P['gold_s'], sw=2.4))
    t.append(shape(cr([(290, 140), (302, 146), (302, 156), (290, 158)]), P['hat_s'], sw=2.2))
    brim = cr([(190, 166), (226, 156), (258, 158), (292, 156), (328, 164), (318, 176), (258, 174), (198, 176)])
    t.append(shape(brim, P['hat'], 'M180,170 L340,166 L340,190 L180,190 Z', P['hat_s']))
    t.append(f'<path d="M232,104 C230,118 230,130 232,138" fill="none" stroke="{WHITE}" stroke-width="3" opacity="0.6"/>')
    s.append(g(''.join(t), 'rotate(9 258 168)'))
    return ''.join(s)


def hat_cap():
    s = []
    crown = cr([(174, 180), (176, 146), (196, 116), (240, 102), (284, 116), (304, 146), (306, 180), (240, 170)])
    s.append(shape(crown, P['hat'], cr([(270, 106), (312, 140), (312, 186), (284, 176), (292, 140)]), P['hat_s']))
    s.append(line('M240,104 C236,130 236,150 240,168', 2))
    s.append(line('M206,124 C200,140 198,158 200,174', 1.8, INK, ' opacity="0.6"'))
    s.append(line('M274,124 C280,140 282,158 280,172', 1.8, INK, ' opacity="0.6"'))
    s.append(f'<circle cx="240" cy="104" r="6" fill="{P["hat_s"]}" stroke="{INK}" stroke-width="2.4"/>')
    visor = cr([(176, 178), (210, 168), (240, 166), (270, 168), (304, 178), (300, 190), (270, 196), (240, 198), (210, 196), (180, 190)])
    s.append(shape(visor, P['hat_s'], 'M176,190 C220,200 262,200 306,188 L306,210 L176,210 Z', INK + '" opacity="0.18'))
    s.append(line('M196,184 C224,190 256,190 286,184', 1.6, INK, ' stroke-dasharray="3 3" opacity="0.6"'))
    return ''.join(s)


def hat_none():
    """No hat: proud bald dome, wild professor tufts, one dignified swoop on top."""
    s = []
    s.append(f'<ellipse cx="222" cy="168" rx="12" ry="6" fill="{WHITE}" opacity="0.45" transform="rotate(-20 222 168)"/>')
    for side in (1, -1):
        def X(x):
            return 240 + side * (x - 240)
        tuft = [(X(186), 214), (X(170), 208), (X(156), 196), (X(150), 178), (X(158), 160), (X(170), 150),
                (X(184), 152), (X(190), 168), (X(188), 190)]
        d = f'M{f(tuft[0][0])},{tuft[0][1]}' + scallop(tuft, 0.35, (X(176), 182)) + ' Z'
        s.append(shape(d, P['hair'], f'M{X(140)},190 L{X(200)},190 L{X(200)},230 L{X(140)},230 Z', P['hair_s']))
        s.append(line(f'M{f(X(166))},180 c{side * 6},-4 {side * 10},0 {side * 8},6', 1.8))
    swoop = 'M226,152 C230,138 246,130 258,136 C266,140 264,150 256,150 C250,150 250,144 254,143'
    s.append(line(swoop, 4 + 2 * 2.4, INK) + line(swoop, 4, P['hair']))
    return ''.join(s)


HAT_FN = {'beanie': hat_beanie, 'tophat': hat_tophat, 'cap': hat_cap, 'none': hat_none}


# Founder Pack hat colors (src/data/founderPack.ts INVESTOR_HATS). Fixed colors, not buddy tokens.
INV_BLACK, INV_BLACK_S, INV_SHEEN = '#1C1C1C', '#0E0E0E', '#5A5A5A'
INV_GOLD, INV_GOLD_S, INV_GOLD_HI = '#D39A1C', '#A97A12', '#F3D774'


def hat_investor_tophat():
    """Founding Investor top hat: TALL glossy black silk, wide curled brim, gold band,
    Sir Reginald's grey feather tucked into the band (so he's still recognisably him)."""
    s = [hair_cap()]
    t = []
    # feather first, so the crown overlaps its quill
    fd = 'M272,146 C286,118 302,88 322,62 C328,74 324,86 316,96 C326,94 330,104 320,110 C306,124 292,138 280,152 Z'
    t.append(shape(fd, P['feather'], 'M318,50 L340,72 L290,150 L280,146 Z', P['feather_s'], sw=2.6))
    t.append(line('M278,148 C292,124 306,98 320,70', 1.8))
    # tall crown, slightly flared at the top (a proper stovepipe)
    crown = cr([(204, 164), (206, 120), (204, 76), (200, 42), (244, 34), (288, 42), (284, 76), (282, 120), (284, 164), (244, 168)],
               t=0.45)
    t.append(shape(crown, INV_BLACK, 'M262,20 L300,20 L300,176 L264,176 Z', INV_BLACK_S))
    # top of the crown (seen a little from above)
    t.append(f'<ellipse cx="244" cy="38" rx="44" ry="7" fill="{INV_BLACK_S}" stroke="{INK}" stroke-width="2.4"/>')
    # silk sheen: two soft vertical highlights
    t.append(f'<path d="M218,52 C214,80 214,110 218,138" fill="none" stroke="{INV_SHEEN}" stroke-width="6" opacity="0.8"/>')
    t.append(f'<path d="M230,56 C228,80 228,104 230,124" fill="none" stroke="{INV_SHEEN}" stroke-width="2.4" opacity="0.6"/>')
    # gold band + little buckle
    band = cr([(205, 136), (244, 141), (283, 136), (283, 156), (244, 161), (205, 156)], t=0.5)
    t.append(shape(band, INV_GOLD, 'M262,126 L300,126 L300,170 L264,170 Z', INV_GOLD_S, sw=2.4))
    t.append(line('M210,141 C228,145 250,146 270,142', 1.6, INV_GOLD_HI, ' opacity="0.9"'))
    t.append(shape(cr([(226, 139), (240, 141), (240, 158), (226, 156)], t=0.4), INV_GOLD_S, sw=2.2))
    # wide brim, curled up at both ends
    brim = cr([(170, 160), (186, 168), (244, 160), (302, 168), (318, 158), (322, 170), (304, 182), (244, 176), (184, 182), (166, 172)])
    t.append(shape(brim, INV_BLACK, 'M160,174 L330,170 L330,196 L160,196 Z', INV_BLACK_S))
    t.append(f'<path d="M184,170 C206,166 226,164 240,164" fill="none" stroke="{INV_SHEEN}" stroke-width="2.4" opacity="0.7"/>')
    # one smug sparkle on the brim
    x, y, r = 318, 150, 7
    t.append(shape(f'M{x},{y - r} Q{x + 1.5},{y - 1.5} {x + r},{y} Q{x + 1.5},{y + 1.5} {x},{y + r} '
                   f'Q{x - 1.5},{y + 1.5} {x - r},{y} Q{x - 1.5},{y - 1.5} {x},{y - r} Z', INV_GOLD_HI, sw=1.8))
    s.append(g(''.join(t), 'rotate(6 244 170)'))
    return ''.join(s)


# Special hats from paid/reward items, keyed by item id (they replace the buddy's own hat).
SPECIAL_HAT_FN = {'investor_tophat': hat_investor_tophat}


# =========================================================================== arms + hands
def limb(pts, ws):
    """Tapered sleeve along a centerline. Returns (outline path, shade path on the bottom-right side)."""
    n = len(pts)
    Lp, Rp, nrm = [], [], []
    for i, (x, y) in enumerate(pts):
        if i == 0:
            tx, ty = pts[1][0] - x, pts[1][1] - y
            k = 1
        elif i == n - 1:
            tx, ty = x - pts[i - 1][0], y - pts[i - 1][1]
            k = 1
        else:
            ax, ay = x - pts[i - 1][0], y - pts[i - 1][1]
            bx, by = pts[i + 1][0] - x, pts[i + 1][1] - y
            la, lb = math.hypot(ax, ay), math.hypot(bx, by)
            tx, ty = ax / la + bx / lb, ay / la + by / lb
            cosh = max(0.6, (ax * bx + ay * by) / (la * lb) * 0.5 + 0.5) ** 0.5
            k = min(1.35, 1 / cosh)
        L = math.hypot(tx, ty)
        nx, ny = -ty / L, tx / L
        w = ws[i] / 2 * k
        Lp.append((x + nx * w, y + ny * w))
        Rp.append((x - nx * w, y - ny * w))
        nrm.append((nx, ny))
    (ex, ey), (px, py) = pts[-1], pts[-2]
    L = math.hypot(ex - px, ey - py)
    cap = (ex + (ex - px) / L * ws[-1] * 0.28, ey + (ey - py) / L * ws[-1] * 0.28)
    outline = cr(Lp + [cap] + Rp[::-1])
    side = 1 if sum(nx + ny for nx, ny in nrm) > 0 else -1
    edge = Lp if side == 1 else Rp
    inner = [(x + nx * side * ws[i] * 0.1, y + ny * side * ws[i] * 0.1) for i, ((x, y), (nx, ny)) in enumerate(zip(pts, nrm))]
    far = [(x + nx * side * ws[i], y + ny * side * ws[i]) for i, ((x, y), (nx, ny)) in enumerate(zip(pts, nrm))]
    shade = cr(inner + far[::-1]) if edge else None
    return outline, shade


def taper(a, b, r1, r2):
    """Tapered capsule from a (radius r1) to b (radius r2) + shade strip on its bottom-right side."""
    (x1, y1), (x2, y2) = a, b
    L = math.hypot(x2 - x1, y2 - y1)
    ux, uy = (x2 - x1) / L, (y2 - y1) / L
    nx, ny = -uy, ux
    d = cr([(x1 + nx * r1, y1 + ny * r1), ((x1 + x2) / 2 + nx * (r1 + r2) / 2, (y1 + y2) / 2 + ny * (r1 + r2) / 2),
            (x2 + nx * r2, y2 + ny * r2), (x2 + ux * r2 * 0.8, y2 + uy * r2 * 0.8), (x2 - nx * r2, y2 - ny * r2),
            ((x1 + x2) / 2 - nx * (r1 + r2) / 2, (y1 + y2) / 2 - ny * (r1 + r2) / 2), (x1 - nx * r1, y1 - ny * r1),
            (x1 - ux * r1 * 0.8, y1 - uy * r1 * 0.8)])
    sd = 1 if (nx + ny) > 0 else -1
    sh = (f'M{f(x1 + nx * sd * r1 * 0.2)},{f(y1 + ny * sd * r1 * 0.2)} L{f(x2 + nx * sd * r2 * 0.2)},{f(y2 + ny * sd * r2 * 0.2)} '
          f'L{f(x2 + nx * sd * r2 * 3 + ux * r2 * 2)},{f(y2 + ny * sd * r2 * 3 + uy * r2 * 2)} '
          f'L{f(x1 + nx * sd * r1 * 3 - ux * r1 * 2)},{f(y1 + ny * sd * r1 * 3 - uy * r1 * 2)} Z')
    return d, sh


def sleeve(pts, patch=False):
    """Coat sleeve: shoulder -> elbow -> wrist. Upper arm first, forearm drawn on top
    (so folded arms read clearly)."""
    sh, el, wr = pts
    d1, s1 = taper(sh, el, 20, 18)
    out = shape(d1, P['coat'], s1, P['coat_s'])
    d2, s2 = taper(el, wr, 18, 15)
    out += shape(d2, P['coat'], s2, P['coat_s'])
    L = math.hypot(wr[0] - el[0], wr[1] - el[1])
    ux, uy = (wr[0] - el[0]) / L, (wr[1] - el[1]) / L
    cx, cy = wr[0] - ux * 6, wr[1] - uy * 6
    w = 12
    out += line(f'M{f(cx - uy * w)},{f(cy + ux * w)} Q{f(cx + ux * 3)},{f(cy + uy * 3)} {f(cx + uy * w)},{f(cy - ux * w)}', 2)
    if patch:  # on the upper arm, just above the elbow, on top of everything
        ang = math.degrees(math.atan2(el[1] - sh[1], el[0] - sh[0])) - 90
        mx, my = sh[0] + (el[0] - sh[0]) * 0.6, sh[1] + (el[1] - sh[1]) * 0.6
        out += elbow_patch(mx, my, ang)
    return out


def elbow_patch(cx, cy, rot):
    cx, cy = round(cx, 1), round(cy, 1)
    d = cr([(cx - 11, cy - 9), (cx + 10, cy - 11), (cx + 12, cy + 9), (cx - 10, cy + 11)])
    return (f'<g transform="rotate({f(rot)} {f(cx)} {f(cy)})">' + shape(d, P['patch'], sw=2.4) +
            line(cr([(cx - 7, cy - 5), (cx + 6, cy - 6), (cx + 7, cy + 5), (cx - 6, cy + 6)]), 1.4, INK,
                 ' stroke-dasharray="2.6 2.4"') + '</g>')


def capsule(a, b, r):
    (x1, y1), (x2, y2) = a, b
    L = math.hypot(x2 - x1, y2 - y1)
    ux, uy = (x2 - x1) / L, (y2 - y1) / L
    nx, ny = -uy, ux
    return cr([(x1 + nx * r, y1 + ny * r), (x2 + nx * r, y2 + ny * r), (x2 + ux * r, y2 + uy * r),
               (x2 - nx * r, y2 - ny * r), (x1 - nx * r, y1 - ny * r)])


def hand(x, y, ang, kind, flip=False):
    """Fingerless knit glove + skin fingertips. Drawn pointing along +x at the
    wrist (0,0), then moved/rotated into place. flip = mirror (thumb side)."""
    s = []
    if kind in ('fist', 'point', 'pinky', 'grip'):
        s.append(shape(cr([(-2, -12), (12, -14), (24, -10), (28, 0), (24, 11), (10, 14), (-2, 11)]), P['glove']))
        s.append(line('M5,-11 L5,10', 1.8, INK, ' opacity="0.5"'))
        if kind == 'point':
            s.append(shape(capsule((20, -6), (44, -7), 4.4), P['skin'], sw=2.4))
            s.append(shape(cr([(22, 0), (31, 1), (31, 8), (22, 9)]), P['skin'], sw=2.4))
        else:
            s.append(shape(cr([(22, -9), (31, -8), (31, -1), (22, 0)]), P['skin'], sw=2.4))
            s.append(shape(cr([(22, 1), (31, 2), (30, 9), (22, 9)]), P['skin'], sw=2.4))
        if kind == 'pinky':  # pinky raised, naturally
            s.append(shape(capsule((16, 11), (24, 26), 3.4), P['skin'], sw=2.2))
        s.append(shape(capsule((10, -12), (20, -18), 4), P['skin'], sw=2.2))
    elif kind == 'open':
        for a, ln in ((-34, 17), (-11, 20), (11, 19), (32, 15)):
            r = math.radians(a)
            bx, by = 16 + 0 * a, a * 0.3
            s.append(shape(capsule((bx, by), (bx + math.cos(r) * ln, by + math.sin(r) * ln), 4.3), P['skin'], sw=2.2))
        s.append(shape(capsule((6, -11), (12, -27), 4.4), P['skin'], sw=2.2))
        s.append(shape(cr([(-2, -11), (10, -14), (20, -11), (23, 0), (20, 11), (10, 13), (-2, 11)]), P['glove']))
        s.append(line('M5,-11 L5,10', 1.8, INK, ' opacity="0.5"'))
    sc = ' scale(1,-1)' if flip else ''
    return f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}){sc}">' + ''.join(s) + '</g>'


# ---- the reference arms from the art test (kept verbatim: sit / sleep / read)
def rest_a():
    """Viewer-left arm resting on the knee (identical in every pose that uses it)."""
    s = []
    sl = cr([(176, 280), (158, 296), (144, 336), (144, 378), (158, 410), (182, 420), (198, 404),
             (186, 372), (180, 334), (186, 300)])
    s.append(shape(sl, P['coat'], 'M170,330 C180,360 190,390 200,420 L210,420 L210,320 Z', P['coat_s']))
    s.append(elbow_patch(154, 358, -8))
    s.append(line('M162,404 C170,408 180,410 190,404', 2))
    s.append(ref_glove([(172, 410), (196, 404), (212, 416), (210, 430), (190, 434), (172, 426)],
                       [[(206, 418), (216, 420), (216, 430), (207, 431)], [(196, 428), (206, 430), (205, 438), (196, 437)]]))
    return g(''.join(s), gid='arm_right')


def rest_b():
    """Viewer-right arm resting on the knee (mirror of rest_a, no patch)."""
    def m(pts):
        return [(480 - x, y) for x, y in pts]
    s = []
    sl = cr(m([(176, 280), (158, 296), (144, 336), (144, 378), (158, 410), (182, 420), (198, 404),
               (186, 372), (180, 334), (186, 300)]))
    s.append(shape(sl, P['coat'], 'M322,296 C336,330 342,380 330,420 L370,420 L370,290 Z', P['coat_s']))
    s.append(line('M318,404 C310,408 300,410 290,404', 2))
    s.append(ref_glove(m([(172, 410), (196, 404), (212, 416), (210, 430), (190, 434), (172, 426)]),
                       [m([(206, 418), (216, 420), (216, 430), (207, 431)]), m([(196, 428), (206, 430), (205, 438), (196, 437)])]))
    return g(''.join(s), gid='arm_left')


def ref_glove(pts, tips):
    out = shape(cr(pts), P['glove'])
    for t in tips:
        out += shape(cr(t), P['skin'], sw=2.4)
    return out


def sit_b():
    s = []
    sl2 = cr([(304, 280), (326, 296), (342, 330), (350, 366), (346, 390), (328, 399), (306, 392),
              (298, 378), (312, 370), (324, 372), (328, 352), (318, 314)])
    s.append(shape(sl2, P['coat'], 'M330,300 L370,300 L370,410 L320,410 C342,380 340,330 330,300 Z', P['coat_s']))
    s.append(line('M300,384 C306,380 312,380 318,384', 2))
    s.append(shape(cr([(300, 374), (308, 366), (316, 356), (321, 355), (320, 361), (312, 372), (304, 380)]), P['skin'], sw=2.4))
    s.append(ref_glove([(280, 370), (294, 364), (305, 371), (306, 388), (294, 394), (280, 388)],
                       [[(278, 372), (286, 370), (287, 378), (279, 379)], [(278, 380), (286, 379), (287, 387), (279, 388)]]))
    return g(''.join(s), gid='arm_left')


def sleep_arms():
    s = []
    sl = cr([(176, 280), (158, 298), (146, 336), (146, 372), (162, 394), (196, 398), (232, 390),
             (234, 372), (200, 372), (180, 360), (182, 316)])
    s.append('<g id="arm_right">' + shape(sl, P['coat'], 'M150,382 C180,392 210,396 240,390 L240,410 L140,410 Z', P['coat_s']))
    s.append(elbow_patch(156, 352, -8))
    s.append(line('M220,372 C224,380 224,386 222,392', 2))
    s.append('</g>')
    sl2 = cr([(304, 280), (322, 298), (334, 336), (334, 372), (318, 394), (284, 398), (248, 390),
              (246, 372), (280, 372), (300, 360), (298, 316)])
    s.append('<g id="arm_left">' + shape(sl2, P['coat'], 'M300,300 C330,330 340,380 320,400 L360,410 L360,290 Z', P['coat_s']))
    s.append(line('M258,372 C254,380 254,386 256,392', 2))
    s.append(ref_glove([(222, 372), (240, 366), (258, 372), (260, 390), (240, 398), (220, 390)],
                       [[(228, 378), (236, 376), (237, 384), (229, 386)], [(242, 377), (250, 376), (251, 384), (243, 386)]]))
    s.append(line('M240,368 L240,394', 1.8))
    s.append('</g>')
    return ''.join(s)


def read_arms():
    s = []
    sl = cr([(178, 282), (156, 290), (134, 310), (116, 336), (122, 358), (142, 352), (160, 326), (184, 304)])
    s.append('<g id="arm_right">' + shape(sl, P['coat'], 'M120,354 C140,350 160,330 180,300 L190,370 L110,380 Z', P['coat_s']))
    s.append(elbow_patch(140, 314, -40))
    s.append(ref_glove([(106, 336), (124, 330), (136, 340), (134, 362), (118, 368), (104, 358)], []))
    s.append('</g>')
    sl2 = cr([(302, 282), (324, 290), (346, 310), (364, 336), (358, 358), (338, 352), (320, 326), (296, 304)])
    s.append('<g id="arm_left">' + shape(sl2, P['coat'], 'M340,300 C350,330 360,350 370,360 L370,380 L330,380 Z', P['coat_s']))
    s.append(ref_glove([(374, 336), (356, 330), (344, 340), (346, 362), (362, 368), (376, 358)], []))
    s.append('</g>')
    return ''.join(s)


# =========================================================================== held items + effects
def teacup(x=0, y=0, rot=0, steam=True):
    s = []
    s.append(line('M282,362 C294,360 296,378 282,380', 5 + 2 * SW, INK) + line('M282,362 C294,360 296,378 282,380', 5, P['cup']))
    cup = cr([(248, 356), (286, 356), (284, 374), (276, 386), (258, 386), (250, 374)])
    s.append(shape(cup, P['cup'], 'M274,350 L292,350 L292,392 L270,392 Z', P['cup_s'], sw=2.4))
    s.append(line('M250,359 C262,361 274,361 285,359', 2.2, P['gold']))
    s.append(f'<circle cx="266" cy="372" r="3" fill="{P["silk"]}"/>')
    if steam:
        s.append(line('M258,348 c-4,-6 4,-8 0,-14', 1.8, INK, ' opacity="0.45"'))
        s.append(line('M270,346 c-4,-6 4,-8 0,-14', 1.8, INK, ' opacity="0.45"'))
    tf = f'translate({x} {y}) rotate({rot} 267 371)' if (x or y or rot) else None
    return g(''.join(s), tf)


def newspaper():
    s = ['<g transform="rotate(-3 240 360)">']
    page = cr([(130, 296), (186, 293), (240, 296), (294, 292), (350, 296), (352, 360), (350, 426),
               (294, 429), (240, 425), (186, 428), (132, 426), (128, 360)], t=0.6)
    s.append(shape(page, P['paper'], 'M240,280 L370,280 L370,440 L240,440 Z', P['paper_s']))
    s.append(line('M240,298 C241,340 239,384 240,424', 2))
    s.append(f'<path d="M146,306 L226,305 L226,318 L146,319 Z" fill="{P["paper_ink"]}"/>')
    s.append(f'<path d="M254,305 L334,306 L334,318 L254,318 Z" fill="{P["paper_ink"]}"/>')
    s.append(line('M150,388 L172,374 L186,380 L206,352 L222,344', 3, P['paper_ink']))
    s.append(line('M212,342 L223,343 L220,354', 3, P['paper_ink']))
    s.append(line('M150,330 L150,396 L226,396', 2, P['paper_ink']))
    s.append(f'<circle cx="166" cy="346" r="7" fill="{P["gold"]}" stroke="{P["paper_ink"]}" stroke-width="1.8" stroke-dasharray="2 1.4"/>')
    for i, y in enumerate(range(332, 418, 12)):
        w = 66 if i % 3 else 52
        s.append(line(f'M258,{y} c{w*0.25},-2 {w*0.5},2 {w},0', 2, P['paper_ink']))
    s.append(line('M150,410 c18,-2 40,2 64,0', 2, P['paper_ink']))
    s.append('</g>')
    s.append('<g id="thumbs">' + shape(cr([(128, 336), (142, 335), (144, 345), (130, 347)]), P['skin'], sw=2.4) +
             shape(cr([(352, 334), (338, 334), (337, 344), (351, 346)]), P['skin'], sw=2.4) + '</g>')
    return g(''.join(s), gid='prop')


def harmonica():
    s = []
    body = cr([(212, 262), (243, 260), (274, 262), (275, 279), (243, 281), (211, 279)], t=0.4)
    s.append(shape(body, '#D8D2C6', 'M200,273 L290,271 L290,290 L200,290 Z', '#B9B2A4'))
    s.append(f'<path d="M213,265 L273,264 L273,269 L213,270 Z" fill="{P["gold"]}"/>')
    for x in range(218, 272, 8):
        s.append(f'<rect x="{x}" y="272" width="4.6" height="4" rx="1" fill="{INK}"/>')
    return g(''.join(s), gid='prop')


def music_notes():
    s = []
    for (x, y, k) in ((334, 176, 1.0), (366, 142, 0.82)):
        stem = f'M{f(x+9*k)},{f(y)} L{f(x+9*k)},{f(y-26*k)} C{f(x+16*k)},{f(y-22*k)} {f(x+20*k)},{f(y-16*k)} {f(x+18*k)},{f(y-8*k)}'
        s.append(line(stem, 2.6 * k + 1, INK))
        s.append(f'<ellipse cx="{f(x+3*k)}" cy="{f(y+1*k)}" rx="{f(7.4*k)}" ry="{f(5.6*k)}" transform="rotate(-20 {f(x+3*k)} {f(y+1*k)})" fill="{INK}"/>')
    return ''.join(s)


def sandwich():
    """A crustless cucumber finger sandwich. Bite taken. Very proper."""
    s = []
    bread = ('M232,334 L298,318 L272,252 C266,256 260,256 258,262 C252,262 248,266 248,272 '
             'C242,272 238,278 240,284 Z')
    s.append(shape(bread, '#F6E4C0', 'M278,250 L310,250 L310,340 L270,340 Z', '#E5CB9E'))
    s.append(line('M238,320 L292,307', 5.5, '#7FA35A'))
    s.append(line('M240,326 L294,313', 2.6, '#F1D9E1'))
    s.append(line('M244,317 L288,306', 1.6, '#4F7A36', ' stroke-dasharray="4 6"'))
    s.append(line('M262,268 C266,276 268,284 268,292', 1.6, INK, ' opacity="0.35"'))
    return g(''.join(s), gid='prop')


def wave_lines():
    return (line('M386,198 C394,190 396,178 392,168', 2.6) + line('M398,206 C410,194 412,174 404,160', 2.6) +
            line('M322,196 C314,188 312,176 316,166', 2.6))


def swooshes():
    return (line('M388,128 C398,136 402,148 400,160', 2.6) + line('M400,116 C414,128 418,146 414,162', 2.6) +
            line('M330,150 C322,142 320,130 324,120', 2.6))


def heart(x, y, k=1.0):
    d = (f'M{f(x)},{f(y+8*k)} C{f(x-14*k)},{f(y-2*k)} {f(x-10*k)},{f(y-14*k)} {f(x)},{f(y-7*k)} '
         f'C{f(x+10*k)},{f(y-14*k)} {f(x+14*k)},{f(y-2*k)} {f(x)},{f(y+8*k)} Z')
    return shape(d, P['silk'], sw=2.4)


def confetti():
    s = []
    bits = [(120, 120, 20, P['gold']), (360, 108, -30, P['silk']), (392, 210, 40, P['patch']),
            (88, 232, -15, P['sock2']), (300, 70, 60, P['silk']), (176, 66, -40, P['sock2']),
            (420, 150, 10, P['gold']), (60, 160, 70, P['silk'])]
    for x, y, r, c in bits:
        s.append(f'<rect x="{x-6}" y="{y-3.5}" width="12" height="7" rx="1.5" fill="{c}" stroke="{INK}" stroke-width="2" transform="rotate({r} {x} {y})"/>')
    for x, y in ((420, 92), (66, 104), (232, 40)):  # bottle caps: the house currency
        s.append(f'<circle cx="{x}" cy="{y}" r="9" fill="{P["gold"]}" stroke="{INK}" stroke-width="2.2" stroke-dasharray="2.4 1.5"/>'
                 f'<circle cx="{x}" cy="{y}" r="4" fill="{P["gold_s"]}"/>')
    return ''.join(s)


def steam_puff():
    """Sulking: a small indignant puff from under the hat."""
    s = []
    pts = [(352, 150), (364, 140), (380, 142), (390, 132), (404, 138), (406, 152), (396, 162), (378, 164), (362, 162)]
    d = f'M352,150' + scallop(pts + [(352, 150)], 0.35, (380, 150)) + ' Z'
    s.append(shape(d, WHITE, sw=2.4))
    s.append(line('M330,162 C336,160 342,160 348,156', 2.2))
    s.append(line('M334,174 C342,174 350,170 356,166', 2.2))
    return ''.join(s)


def warm_glow():
    s = []
    for x in (226, 240, 254):
        s.append(line(f'M{x},318 c-5,-6 5,-10 0,-16 c-5,-6 5,-10 0,-16', 2.2, '#E07B39', ' opacity="0.8"'))
    return ''.join(s)


RIBBON_RED, RIBBON_RED_S = '#C44536', '#A3362B'
STEEL, STEEL_S = '#C9CED1', '#A9B0B4'


def scissors(x, y, ang, opening=14, k=1.0):
    """Giant ceremonial scissors (founders_scissors): gold finger loops at the pivot side,
    long steel blades along +x from the pivot (x, y). `opening` = half-angle of the blades."""
    s = []
    for sgn in (-1, 1):
        a = sgn * opening
        blade = cr([(0, -3 * sgn), (40, -5 * sgn), (84, -2 * sgn), (90, 0), (80, 3 * sgn), (40, 4 * sgn), (0, 4 * sgn)], t=0.6)
        s.append(f'<g transform="rotate({a})">' + shape(blade, STEEL, 'M0,1 L92,1 L92,12 L0,12 Z' if sgn > 0 else None, STEEL_S, sw=2.6)
                 + line('M10,-1 L74,-1', 1.6, WHITE, ' opacity="0.7"') + '</g>')
        # handle shank + gold finger loop, on the other side of the pivot
        b = -sgn * opening
        s.append(f'<g transform="rotate({180 + b})">'
                 + shape(cr([(0, -4), (16, -5), (18, 5), (0, 4)]), P['gold'], sw=2.6)
                 + f'<path d="M18,-13 a14,13 0 1,0 0.1,0 Z M22,-7 a9,7.5 0 1,0 0.1,0 Z" transform="translate(12 13)" '
                   f'fill="{P["gold"]}" fill-rule="evenodd" stroke="{INK}" stroke-width="2.6"/>'
                 + '</g>')
    s.append(f'<circle cx="0" cy="0" r="5" fill="{P["gold_s"]}" stroke="{INK}" stroke-width="2.4"/>')
    return f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}) scale({k})">' + ''.join(s) + '</g>'


def ribbon_cut():
    """A red ceremonial ribbon in front of the knees with a big bow, freshly snipped on the right."""
    s = []
    left = 'M14,430 C90,446 170,452 240,450 C300,448 360,444 402,438 L404,452 C360,458 300,462 240,464 C170,466 90,460 12,444 Z'
    s.append(shape(left, RIBBON_RED, 'M14,452 C120,466 300,470 404,452 L404,470 L14,470 Z', RIBBON_RED_S, sw=2.6))
    s.append(line('M404,438 l4,4 l-4,3 l4,4 l-4,3', 2.2))  # frayed snip
    right = 'M430,432 C446,430 460,428 474,430 L474,444 C460,442 446,444 432,448 Z'
    s.append(shape(right, RIBBON_RED, None, None, sw=2.6))
    # bow
    for sgn in (-1, 1):
        loop = cr([(240, 456), (240 + sgn * 22, 436), (240 + sgn * 38, 444), (240 + sgn * 34, 466), (240 + sgn * 14, 462)])
        s.append(shape(loop, RIBBON_RED, f'M{240 + sgn * 10},458 L{240 + sgn * 44},458 L{240 + sgn * 44},474 L{240 + sgn * 10},474 Z', RIBBON_RED_S, sw=2.6))
        tail = f'M{240 + sgn * 4},462 L{240 + sgn * 18},500 L{240 + sgn * 24},492 L{240 + sgn * 30},498 L{240 + sgn * 12},460 Z'
        s.append(shape(tail, RIBBON_RED_S, sw=2.4))
    s.append(shape(cr([(232, 448), (248, 448), (250, 462), (230, 462)]), RIBBON_RED_S, sw=2.4))
    # celebratory sparkles at the cut
    for (x, y, r) in ((418, 410, 7), (446, 470, 5), (392, 474, 4)):
        d = (f'M{x},{y - r} Q{x + r * .2},{y - r * .2} {x + r},{y} Q{x + r * .2},{y + r * .2} {x},{y + r} '
             f'Q{x - r * .2},{y + r * .2} {x - r},{y} Q{x - r * .2},{y - r * .2} {x},{y - r} Z')
        s.append(shape(d, P['gold'], sw=1.8))
    return ''.join(s)


# =========================================================================== poses
A_SH, B_SH = (182, 292), (298, 292)

FACES = {  # eyes, brows, mouth
    'sit': ('smug', 'smug', 'smile'), 'sleep': ('sleep', 'sleep', 'o'), 'read': ('open', 'read', 'flat'),
    'play_music': ('happy', 'raised', 'pucker'), 'eat': ('open', 'raised', 'chew'),
    'drink': ('happy', 'raised', 'pucker'), 'wave': ('wink', 'smug', 'smile'),
    'dance': ('wide', 'raised', 'grin'), 'stretch': ('squeeze', 'squeeze', 'yawn'),
    'pet': ('open', 'tender', 'aww'), 'warm_hands': ('happy', 'raised', 'smile'),
    'point': ('wide', 'read', 'o'), 'celebrate': ('wide', 'raised', 'grin'), 'sulk': ('sulk', 'angry', 'frown'),
    'cut_ribbon': ('smug', 'raised', 'grin'),
}
HEAD_TF = {'sleep': 'rotate(9 240 270)', 'play_music': 'rotate(-4 240 270)', 'pet': 'rotate(-7 240 270)',
           'point': 'rotate(5 240 270)', 'sulk': 'rotate(-8 240 270)', 'wave': 'rotate(4 240 270)',
           'celebrate': 'rotate(-3 240 270)', 'stretch': 'rotate(-3 240 270)', 'cut_ribbon': 'rotate(-5 240 270)'}
TORSO_TF = {'dance': 'rotate(-6 240 430)'}
MONOCLE_POPPED = {'sleep', 'dance', 'celebrate', 'cut_ribbon'}


def arms_layers(pose):
    """Returns (behind_head, front) layer lists for the arms and held items."""
    if pose == 'sit':
        return [], [teacup(), rest_a(), sit_b()]
    if pose == 'sleep':
        return [], [sleep_arms()]
    if pose == 'read':
        return [], [read_arms(), newspaper()]
    if pose == 'play_music':
        a = sleeve([A_SH, (150, 350), (194, 300)], patch=True)
        b = sleeve([B_SH, (330, 350), (288, 300)])
        hands = hand(194, 300, -52, 'fist') + hand(288, 300, -128, 'fist', flip=True)
        return [], [g(a, gid='arm_right'), g(b, gid='arm_left'), harmonica(), hands, music_notes()]
    if pose == 'eat':
        b = sleeve([B_SH, (338, 344), (300, 322)])
        return [], [rest_a(), g(b, gid='arm_left'), sandwich(), hand(300, 322, -150, 'pinky', flip=True)]
    if pose == 'drink':
        b = sleeve([B_SH, (340, 340), (306, 300)])
        cup = teacup(-22, -100, -16, steam=False)
        return [], [rest_a(), g(b, gid='arm_left'), cup, hand(306, 300, -140, 'pinky', flip=True)]
    if pose == 'wave':
        b = sleeve([B_SH, (344, 300), (354, 226)])
        return [], [rest_a(), g(b + hand(354, 226, -84, 'open', flip=True), gid='arm_left'), wave_lines()]
    if pose == 'dance':
        a = sleeve([A_SH, (140, 334), (176, 376)], patch=True)
        b = sleeve([B_SH, (338, 264), (364, 200)])
        return [], [g(a + hand(176, 376, 40, 'fist', flip=True), gid='arm_right'),
                    g(b + hand(364, 200, -66, 'point', flip=True), gid='arm_left'), swooshes()]
    if pose == 'stretch':
        a = sleeve([A_SH, (132, 290), (122, 220)], patch=True)
        b = sleeve([B_SH, (348, 290), (358, 220)])
        return [], [g(a + hand(122, 220, -96, 'fist'), gid='arm_right'),
                    g(b + hand(358, 220, -84, 'fist', flip=True), gid='arm_left')]
    if pose == 'pet':
        a = sleeve([A_SH, (148, 346), (116, 398)], patch=True)
        return [], [g(a + hand(116, 398, 118, 'open', flip=True), gid='arm_right'), rest_b(), heart(92, 352, 0.8)]
    if pose == 'warm_hands':
        a = sleeve([A_SH, (158, 352), (206, 366)], patch=True)
        b = sleeve([B_SH, (322, 352), (274, 366)])
        return [], [g(a + hand(206, 366, -70, 'open'), gid='arm_right'),
                    g(b + hand(274, 366, -110, 'open', flip=True), gid='arm_left')]
    if pose == 'point':
        b = sleeve([B_SH, (344, 304), (390, 290)])
        return [], [rest_a(), g(b + hand(390, 290, -6, 'point'), gid='arm_left')]
    if pose == 'celebrate':
        a = sleeve([A_SH, (146, 250), (124, 196)], patch=True)
        b = sleeve([B_SH, (334, 250), (356, 196)])
        return [], [g(a + hand(124, 196, -112, 'open'), gid='arm_right'),
                    g(b + hand(356, 196, -68, 'open', flip=True), gid='arm_left'), confetti()]
    if pose == 'sulk':
        a = sleeve([A_SH, (150, 350), (312, 346)], patch=True)
        b = sleeve([B_SH, (330, 356), (200, 374)])
        return [], [g(a, gid='arm_right'), g(b + hand(200, 374, 186, 'grip', flip=True), gid='arm_left'), steam_puff()]
    if pose == 'cut_ribbon':  # "I declare this bench... open." (founders_scissors)
        a = sleeve([A_SH, (138, 300), (128, 228)], patch=True)
        b = sleeve([B_SH, (346, 352), (370, 404)])
        return [], [g(a + hand(128, 228, -98, 'open'), gid='arm_right'), ribbon_cut(),
                    g(b, gid='arm_left'), hand(370, 404, 46, 'fist', flip=True), scissors(390, 418, 44, 17, 0.8)]
    raise ValueError(pose)


def head(pose):
    e, b, _ = FACES[pose]
    inner = ('%FACE%' + '%BEARD%' + '%NECK_ACC%' + '%NOSE%' + '%HAT%' +
             part('ey', eyes, e) + part('bw', brows, b) + '%FACE_ACC%')
    return g(inner, HEAD_TF.get(pose), 'head')


def pose_svg(pose):
    lg = '%LEGS%'
    bd = '%BODY%'
    hd = head(pose)
    behind, front = part('a' + pose[:3], arms_layers, pose)
    torso = bd + '%BACK_ACC%' + ''.join(behind) + hd + ''.join(front) + '%FRONT_ACC%'
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600">'
            '<g stroke-linejoin="round" stroke-linecap="round">' + lg + g(torso, TORSO_TF.get(pose), 'torso') + '</g></svg>')


# =========================================================================== accessories (per buddy)
def monocle(on_eye):
    if on_eye:
        cx, cy = 264, 210
        string = 'M279,218 C300,236 306,262 300,290 C298,300 290,312 282,322'
    else:
        cx, cy = 300, 352
        string = 'M284,334 C292,336 298,330 300,335'
    ring = (f'<circle cx="{cx}" cy="{cy}" r="14" fill="{P["glass"]}" opacity="0.35"/>'
            f'<path d="M{cx-17},{cy} a17,17 0 1,0 34,0 a17,17 0 1,0 -34,0 Z M{cx-12},{cy} a12,12 0 1,1 24,0 a12,12 0 1,1 -24,0 Z" '
            f'fill="{P["gold"]}" fill-rule="evenodd" stroke="{INK}" stroke-width="2.4"/>'
            + line(f'M{cx-6},{cy-6} C{cx-3},{cy-8} {cx},{cy-8} {cx+2},{cy-7}', 2, WHITE))
    return g(line(string, 1.6) + ring, gid='monocle')


def tie():
    s = []
    blade = cr([(234, 300), (246, 300), (256, 360), (240, 384), (224, 360)], t=0.5)
    s.append(shape(blade, P['gold'], 'M240,290 L270,290 L270,390 L240,390 Z', P['gold_s']))
    for y in (318, 338, 358):
        s.append(line(f'M{230 + (y - 318) * 0.1 - 2},{y + 6} L{250 - (y - 318) * 0.1 + 2},{y - 4}', 3, '#C0392B'))
    s.append(shape(cr([(230, 288), (250, 288), (248, 302), (232, 302)]), P['gold_s'], sw=2.4))
    return ''.join(s)


def anchor_badge():
    s = [f'<ellipse cx="240" cy="142" rx="15" ry="13" fill="{P["gold"]}" stroke="{INK}" stroke-width="2.4"/>']
    s.append(line('M240,134 L240,151 M234,138 L246,138 M232,146 C234,152 246,152 248,146', 2.2))
    s.append(f'<circle cx="240" cy="132" r="2" fill="none" stroke="{INK}" stroke-width="1.8"/>')
    return ''.join(s)


def glasses():
    s = []
    for cx, cy in ((216, 212), (264, 210)):
        s.append(f'<circle cx="{cx}" cy="{cy}" r="15" fill="{P["glass"]}" opacity="0.3"/>')
        s.append(f'<circle cx="{cx}" cy="{cy}" r="15" fill="none" stroke="{INK}" stroke-width="3.4"/>')
        s.append(line(f'M{cx-8},{cy-7} C{cx-5},{cy-10} {cx-1},{cy-10} {cx+2},{cy-9}', 2, WHITE))
    s.append(line('M231,211 C236,206 244,206 249,209', 3))
    s.append(line('M201,210 L184,206 M279,208 L296,203', 3))
    return ''.join(s)


def flower():
    """Lady Marmalade's big fake flower, pinned to the beanie."""
    s = []
    cx, cy = 190, 170
    for i in range(6):
        a = math.radians(i * 60 + 10)
        px, py = cx + math.cos(a) * 14, cy + math.sin(a) * 14
        s.append(f'<ellipse cx="{f(px)}" cy="{f(py)}" rx="11" ry="8" transform="rotate({i*60+10} {f(px)} {f(py)})" fill="#F29BB8" stroke="{INK}" stroke-width="2.4"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="8" fill="{P["gold"]}" stroke="{INK}" stroke-width="2.4"/>')
    s.append(f'<circle cx="{cx-2}" cy="{cy-2}" r="2.4" fill="{WHITE}" opacity="0.7"/>')
    return ''.join(s)


def veil():
    """Duchess Fifi's little net veil, hanging from the top hat brim."""
    s = ['<g transform="rotate(9 258 168)">']
    d = 'M226,174 C250,180 284,180 312,172 C310,190 300,202 290,206 C270,210 244,204 230,196 Z'
    s.append(f'<path d="{d}" fill="{WHITE}" opacity="0.18"/>')
    for x in range(232, 312, 9):
        s.append(line(f'M{x},176 L{x - 6},204', 1, INK, ' opacity="0.3"'))
    for y in (182, 190, 198):
        s.append(line(f'M228,{y} C254,{y + 4} 286,{y + 4} 308,{y - 4}', 1, INK, ' opacity="0.3"'))
    s.append(line(d, 1.6, INK, ' opacity="0.7"'))
    s.append('</g>')
    return ''.join(s)


def pearls():
    """'Pearls' (gumballs), worn with total conviction."""
    s = []
    cols = [WHITE, '#F29BB8', WHITE, '#9ED3CF', WHITE, '#F6D36B', WHITE, '#F29BB8', WHITE]
    for i, col in enumerate(cols):
        t = i / (len(cols) - 1)
        x = 206 + 68 * t
        y = 298 + 14 * math.sin(math.pi * t)
        s.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="5.4" fill="{col}" stroke="{INK}" stroke-width="2"/>')
    return ''.join(s)


def long_hair():
    """Shoulder-length curls behind the head (drawn before the head)."""
    s = []
    for side in (1, -1):
        def X(x):
            return 240 + side * (x - 240)
        pts = [(X(186), 170), (X(168), 190), (X(160), 220), (X(158), 252), (X(164), 280), (X(178), 296),
               (X(196), 290), (X(198), 260), (X(194), 220)]
        d = cr(pts)
        s.append(shape(d, P['hair'], f'M{X(150)},260 L{X(210)},260 L{X(210)},310 L{X(150)},310 Z', P['hair_s']))
        s.append(line(f'M{X(170)},236 c{side * 6},6 {side * 6},14 0,20', 2))
        s.append(line(f'M{X(176)},270 c{side * 5},4 {side * 5},10 0,14', 2))
    return ''.join(s)


def lashes(pose):
    """Two little lash flicks at the outer corner of each eye."""
    e = FACES[pose][0]
    dy = 2 if e == 'sleep' else -2
    s = []
    for (x, y, side) in ((207, 208 + dy, -1), (273, 206 + dy, 1)):
        s.append(line(f'M{x},{y} l{side * 6},-4 M{x - side * 2},{y - 3} l{side * 4},-6', 2.2))
    return ''.join(s)


PINSTRIPE, PIN_LINE = '#4A4E5A', '#C9C2B4'
TARTAN, TARTAN_S = '#8C3B3B', '#6E2E2E'


def waistcoat():
    """Chairman Pemberton's pinstripe waistcoat, sewn from patches, with a watch chain."""
    s = []
    vest = cr([(214, 300), (240, 306), (266, 300), (268, 352), (262, 404), (240, 416), (218, 404), (212, 352)], t=0.7)
    common._cid[0] += 1
    cid = f'{common._pfx[0]}{common._cid[0]}'
    stripes = ''.join(line(f'M{x},296 L{x + 2},420', 1.2, PIN_LINE, ' opacity="0.75"') for x in range(216, 268, 7))
    patch = (f'<path d="M244,350 L266,348 L267,372 L245,374 Z" fill="{TARTAN}"/>'
             + line('M244,357 L267,355 M244,366 L267,364 M252,349 L253,374 M260,348 L261,373', 1.4, TARTAN_S))
    s.append(f'<path d="{vest}" fill="{PINSTRIPE}"/><clipPath id="{cid}"><path d="{vest}"/></clipPath>'
             f'<g clip-path="url(#{cid})">{stripes}{patch}'
             f'<path d="M250,300 L280,300 L280,420 L254,420 Z" fill="{INK}" opacity="0.18"/></g>')
    s.append(line('M244,350 L266,348 L267,372 L245,374 Z', 1.4, INK, ' stroke-dasharray="2.6 2.4"'))
    s.append(f'<path d="{vest}" fill="none" stroke="{INK}" stroke-width="{SW}"/>')
    s.append(line('M240,306 L240,414', 1.8))
    for y in (328, 352, 376, 398):
        s.append(f'<circle cx="236" cy="{y}" r="3.2" fill="{P["gold"]}" stroke="{INK}" stroke-width="1.8"/>')
    # watch chain into the patch pocket
    s.append(line('M236,376 C242,392 254,390 258,372', 2.6, P['gold_s']) + line('M236,376 C242,392 254,390 258,372', 1.4, P['gold']))
    return ''.join(s)


def chain_of_office():
    """A mayoral chain of office (bottle caps on string) with a gold medallion: he IS the Board."""
    s = []
    pts = []
    for i in range(11):
        t = i / 10
        x = 196 + 88 * t
        y = 300 + 46 * math.sin(math.pi * t)
        pts.append((x, y))
    for i, (x, y) in enumerate(pts):
        if i in (0, 10):
            continue
        s.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="5" fill="{P["gold"]}" stroke="{INK}" stroke-width="1.8" stroke-dasharray="2 1.2"/>')
    s.append(f'<circle cx="240" cy="364" r="13" fill="{P["gold"]}" stroke="{INK}" stroke-width="2.6"/>')
    s.append(f'<circle cx="240" cy="364" r="8" fill="none" stroke="{P["gold_s"]}" stroke-width="2"/>')
    s.append(line('M235,366 L245,366 M236,361 L244,361 M237,366 L237,370 M243,366 L243,370', 1.6))  # tiny bench
    s.append(line('M233,358 C235,356 238,355 240,355', 1.6, WHITE, ' opacity="0.8"'))
    return ''.join(s)


def carnation():
    """A red carnation tucked into the top-hat band (follows the hat's tilt)."""
    s = ['<g transform="rotate(9 258 168)">']
    s.append(line('M288,152 L280,166', 2.6, '#5E7F4E'))
    cx, cy = 290, 146
    for i in range(7):
        a = math.radians(i * 360 / 7)
        px, py = cx + math.cos(a) * 6, cy + math.sin(a) * 6
        s.append(f'<circle cx="{f(px)}" cy="{f(py)}" r="5" fill="#D9534F" stroke="{INK}" stroke-width="1.8"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="4.4" fill="#B8403C"/>')
    s.append('</g>')
    return ''.join(s)


def accessories(buddy, pose):
    back = neck = face = front = ''
    if buddy == 'reginald':
        if pose in MONOCLE_POPPED:
            front = monocle(False)
        else:
            face = monocle(True)
    elif buddy == 'tony':
        back = tie()
    elif buddy == 'doug':
        face = anchor_badge()
    elif buddy == 'gus':
        face = glasses()
    elif buddy == 'marmalade':
        back = long_hair()
        face = flower() + lashes(pose)
    elif buddy == 'fifi':
        back = long_hair()
        neck = pearls()
        face = veil() + lashes(pose)
    elif buddy == 'pemberton':
        back = waistcoat() + chain_of_office()
        face = carnation()
    return {'back': back, 'neck': neck, 'face': face, 'front': front}


# =========================================================================== write TS
def main():
    pose_svg_map, beard_map = {}, {}
    for p in POSES:
        pose_svg_map[p] = pose_svg(p)
        beard_map[p] = mouth(FACES[p][2])
    shared = {'LEGS': part('lg', legs), 'BODY': part('bd', body), 'FACE': part('fc', face_base), 'NOSE': part('ns', nose),
              'BEARD_ON': part('bh', beard_layer, '%MOUTH%'), 'BEARD_OFF': part('sv', shaven_layer, '%MOUTH%')}
    hat_map = {h: part('h' + h[:2], HAT_FN[h]) for h in HATS}
    special_hats = {k: part('hx' + str(i), fn) for i, (k, fn) in enumerate(SPECIAL_HAT_FN.items())}
    acc = {}
    for b in BUDDIES:
        base = part('x' + b[:2], accessories, b, 'sit')
        over = {}
        for p in POSES:
            a = part('x' + b[:2], accessories, b, p)
            diff = {k: v for k, v in a.items() if v != base[k]}
            if diff:
                over[p] = diff
        acc[b] = {'all': base, 'poses': over}

    def js(v):
        return json.dumps(v, indent=2, ensure_ascii=False)

    out = [
        '// GENERATED by scripts/art/gen_characters.py — do not edit by hand.',
        '// Re-run: python3 -I scripts/art/gen_characters.py',
        '// Colors like %HAT_C% and slots like %BEARD% are filled in by ./compose.ts.',
        '/* eslint-disable */',
        "import type { HoboPose } from '../../props/types';",
        "import type { HatStyle } from '../../data/buddies';",
        '',
        'export type AccessorySlots = { back: string; neck: string; face: string; front: string };',
        '',
        f'export const COLOR_TOKENS = {js(TOKENS)} as const;',
        '',
        '/** Layers that are the same in every pose (identical paths, ready for animation). */',
        f'export const SHARED_SVG = {js(shared)};',
        '',
        '/** The whole character for each pose (no bench), with slots to fill. */',
        f'export const POSE_SVG: Record<HoboPose, string> = {js(pose_svg_map)};',
        '',
        '/** The mouth for each pose (goes into SHARED_SVG.BEARD_ON or BEARD_OFF). */',
        f'export const MOUTH_SVG: Record<HoboPose, string> = {js(beard_map)};',
        '',
        '/** One hat layer per hat style. It sits inside the head group, so it follows every head tilt. */',
        f'export const HAT_SVG: Record<HatStyle, string> = {js(hat_map)};',
        '',
        '/** Special hats keyed by item id (e.g. Founder Pack "investor_tophat"). Same slot as HAT_SVG; replaces it. */',
        f'export const SPECIAL_HAT_SVG: Record<string, string> = {js(special_hats)};',
        '',
        '/** Signature extras per buddy id (monocle, tie, glasses...): `all` poses, plus per-pose changes. */',
        f'export const ACCESSORY_SVG: Record<string, {{ all: AccessorySlots; poses: Partial<Record<HoboPose, Partial<AccessorySlots>>> }}> = {js(acc)};',
        '',
    ]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as fh:
        fh.write('\n'.join(out))
    print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')


if __name__ == '__main__':
    main()
