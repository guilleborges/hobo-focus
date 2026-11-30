"""Shared art style for Hobodoro placeholder art: ink color, stroke widths,
palette and drawing helpers. Every art generator imports from here so the
whole app keeps one consistent hand-drawn look.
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


