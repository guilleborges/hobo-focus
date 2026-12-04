"""Generate Hobodoro's Google Play store graphics in the approved art style.

Same parts as the app (common.py style, gen_scene.py park/bench/props, gen_icons.py Sir Reginald),
so the store page looks exactly like the app.

Output:
  assets/store/feature-graphic.png        1024 x 500, no transparency (Play "Feature graphic")
  assets/store/icon-512.png               512 x 512 hi-res icon (Classic icon art, full square)
  assets/store/screenshots/en/01..06.png  1080 x 1920 framed phone screenshots with a caption

Usage (from anywhere):
  python3 -I -B scripts/art/gen_store.py                 # feature graphic + icon
  python3 -I -B scripts/art/gen_store.py --shots RAW_DIR  # also frame RAW_DIR/01.png..06.png
Needs rsvg-convert (librsvg) and ImageMagick `convert`. Fonts: Archivo Black, Poppins (fontconfig).
"""
import base64
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as cm  # noqa: E402
from common import INK, cr  # noqa: E402
import gen_icons as gi  # noqa: E402
import gen_scene as gs  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(ROOT, 'assets', 'store')
PAPER = '#F4ECDD'
CARD = '#FFF8EC'
ACCENT = '#D9663B'
INK_SOFT = '#7A6A58'
CARDBOARD, CARDBOARD_S = '#C9A47A', '#B08A60'

TITLE_FONT = "font-family=\"Archivo Black\""
BODY_FONT = "font-family=\"Poppins\" font-weight=\"700\""

# Screenshot captions (EN). Order = file order 01..06.
CAPTIONS = [
    'Focus. He naps on the job.',
    'Finish sessions, earn loot.',
    'Your to-dos, his business plan.',
    'Decorate his corner of the park.',
    'See where your time went.',
    'Collect the whole crew.',
]


# ---------------------------------------------------------------- helpers
def inner(svg_text):
    """Strip the outer <svg ...> so a generated piece can be nested with its own viewBox."""
    return svg_text[svg_text.index('>') + 1:svg_text.rindex('</svg>')]


def nest(content, vb, x, y, w, h, extra=''):
    return (f'<svg x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" viewBox="{vb}" '
            f'overflow="visible" {extra}>{content}</svg>')


def outlined_text(x, y, text, size, fill=CARD, stroke=INK, sw=None, font=TITLE_FONT, anchor='start', extra=''):
    """Chunky sign-painted lettering: ink outline behind, cream fill on top, soft drop shadow."""
    sw = sw or size * 0.16
    base = f'x="{x}" y="{y}" font-size="{size}" {font} text-anchor="{anchor}" {extra}'
    return (f'<text {base} fill="{INK}" opacity="0.22" transform="translate({size * 0.05:.1f} {size * 0.06:.1f})" '
            f'stroke="{INK}" stroke-width="{sw:.1f}" stroke-linejoin="round">{text}</text>'
            f'<text {base} fill="{fill}" stroke="{stroke}" stroke-width="{sw:.1f}" stroke-linejoin="round" '
            f'paint-order="stroke">{text}</text>')


def zzz(x, y, s=1.0):
    """Three hand-drawn Z letters drifting up-right (same outlined-stroke style as the iron bars)."""
    out = ''
    for i, k in enumerate((1.0, 0.78, 0.6)):
        w = 26 * k * s
        ox, oy = x + i * 30 * s, y - i * 34 * s
        d = f'M{ox:.1f},{oy:.1f} L{ox + w:.1f},{oy:.1f} L{ox:.1f},{oy + w:.1f} L{ox + w:.1f},{oy + w:.1f}'
        out += cm.oline(d, 6 * k * s, CARD)
    return out


def render(svg_text, out_png, w, h, tmp, flatten=None):
    src = os.path.join(tmp, os.path.basename(out_png) + '.svg')
    with open(src, 'w', encoding='utf-8') as fh:
        fh.write(svg_text)
    subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h), '-o', out_png, src], check=True)
    if flatten:  # Play wants no transparency for the feature graphic / screenshots
        subprocess.run(['convert', out_png, '-background', flatten, '-alpha', 'remove', '-alpha', 'off',
                        '-strip', out_png], check=True)


# ---------------------------------------------------------------- feature graphic (1024 x 500)
FW, FH = 1024, 500


def feature():
    # Park at sunset (warm, cozy), bottom-aligned and filling the width.
    # 1 px = 1 background unit, left part of the park: the lamp lands just right of the bench.
    top = gs.BG_H - FH
    park = nest(inner(gs.background('sunset')), f'0 {top} {FW} {FH}', 0, 0, FW, FH,
                'preserveAspectRatio="xMinYMax slice"')

    # Bench + sleeping Sir Reginald on the right, feet on the grass.
    fh_px = 430
    fw_px = fh_px * 480 / 600
    fx, fy = 548, 490 - fh_px
    bench = nest(inner(gs.bench_svg()), '0 0 480 600', fx, fy, fw_px, fh_px)
    cm._cid[0] = 0
    cm._pfx[0] = 'fgh'
    hobo = nest(gi.reginald('sleep'), '0 0 480 600', fx, fy, fw_px, fh_px)
    ground_shadow = f'<ellipse cx="{fx + fw_px / 2:.1f}" cy="{fy + fh_px - 6:.1f}" rx="{fw_px * 0.46:.1f}" ry="14" fill="{INK}" opacity="0.16"/>'
    z = zzz(fx + fw_px * 0.74, fy + 30, 1.1)

    # Kevin the pigeon keeps watch on the ground (he's the security team).
    gs.reset('fgk')
    gs.W['o'], gs.W['d'] = 4.0, 2.6
    kevin = nest(gs.pigeon(), '0 0 160 160', fx - 96, 490 - 124, 124, 124)
    # The financial pages, propped on the bench end (his morning briefing).
    gs.reset('fgp')
    paper = nest(gs.fin_idle(), '0 0 160 160', fx + 2, fy + fh_px * 0.5, 104, 104)

    # Left: title + tagline on a cardboard strip.
    title = outlined_text(58, 196, 'Hobodoro', 112, sw=17)
    sx, sy, sw_, sh = 62, 236, 440, 70
    strip_d = gs.poly([(sx, sy), (sx + sw_, sy + 4), (sx + sw_ - 6, sy + sh), (sx + 4, sy + sh - 3)], r=8)
    strip = (f'<g transform="rotate(-1.6 {sx + sw_ / 2} {sy + sh / 2})">'
             f'<path d="{strip_d}" fill="{INK}" opacity="0.18" transform="translate(6 7)"/>'
             + gs.S(strip_d, CARDBOARD, CARDBOARD_S, dx=-5, dy=-5, sw=4)
             + ''.join(f'<path d="M{sx + 14},{sy + 12 + i * 10} L{sx + sw_ - 14},{sy + 14 + i * 10}" stroke="{INK}" '
                       f'stroke-width="1.4" opacity="0.08"/>' for i in range(5))
             + f'<text x="{sx + sw_ / 2}" y="{sy + 46}" font-size="29" {BODY_FONT} fill="{INK}" text-anchor="middle">'
               "Focus. He'll guard the bench.</text></g>")
    sub = (f'<text x="66" y="350" font-size="19" {BODY_FONT} fill="{CARD}" stroke="{INK}" stroke-width="5" '
           f'stroke-linejoin="round" paint-order="stroke">A cozy focus timer with a very dignified napper.</text>')

    body = park + ground_shadow + kevin + bench + hobo + paper + z + title + strip + sub
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {FW} {FH}" width="{FW}" height="{FH}">'
            f'<rect width="{FW}" height="{FH}" fill="#E89F86"/>'
            f'<g stroke-linejoin="round" stroke-linecap="round">{body}</g></svg>')


# ---------------------------------------------------------------- hi-res icon (512 x 512)
def icon():
    cm._cid[0] = 0
    back, fg, _ = gi.classic()
    return gi.doc(back + fg)


# ---------------------------------------------------------------- framed screenshots (1080 x 1920)
SW_, SH_ = 1080, 1920


def frame(raw_png, caption, idx):
    with open(raw_png, 'rb') as fh:
        data = base64.b64encode(fh.read()).decode()
    pw = 800                      # phone screen width on the canvas
    ph = pw * 16 / 9
    bezel = 22
    px = (SW_ - pw) / 2
    py = 400                      # below the caption
    cm._cid[0] = 0
    gs.reset(f'sh{idx}')
    # Paper background with a soft park hill at the bottom (same greens as the scene).
    hill = (f'<path d="M0,{SH_ - 430} C260,{SH_ - 500} 520,{SH_ - 380} 760,{SH_ - 450} C900,{SH_ - 490} 1000,{SH_ - 470} 1080,{SH_ - 455} '
            f'L1080,{SH_} L0,{SH_} Z" fill="#8BAA6A"/>'
            f'<path d="M0,{SH_ - 250} C300,{SH_ - 300} 700,{SH_ - 220} 1080,{SH_ - 280} L1080,{SH_} L0,{SH_} Z" fill="#7E9C5E"/>')
    # Caption: two balanced lines, hand-painted look.
    words = caption.split(' ')
    best = min(range(1, len(words)), key=lambda i: abs(len(' '.join(words[:i])) - len(' '.join(words[i:]))))
    lines = [' '.join(words[:best]), ' '.join(words[best:])]
    size = 82
    cap = ''.join(outlined_text(SW_ / 2, 150 + i * 104, ln.replace("'", '&#8217;'), size,
                                fill=CARD if i == 0 else '#FFE3B0', sw=15, anchor='middle')
                  for i, ln in enumerate(lines))
    # Phone: ink body with rounded corners, screenshot clipped inside.
    r = 54
    phone = (f'<rect x="{px - bezel + 10}" y="{py - bezel + 14}" width="{pw + 2 * bezel}" height="{ph + 2 * bezel}" rx="{r + bezel}" fill="{INK}" opacity="0.22"/>'
             f'<rect x="{px - bezel}" y="{py - bezel}" width="{pw + 2 * bezel}" height="{ph + 2 * bezel}" rx="{r + bezel}" fill="{INK}"/>'
             f'<clipPath id="scr{idx}"><rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="{r}"/></clipPath>'
             f'<image x="{px}" y="{py}" width="{pw}" height="{ph}" preserveAspectRatio="xMidYMin slice" clip-path="url(#scr{idx})" '
             f'href="data:image/png;base64,{data}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {SW_} {SH_}" '
            f'width="{SW_}" height="{SH_}"><rect width="{SW_}" height="{SH_}" fill="{ACCENT}"/>'
            f'<rect width="{SW_}" height="{SH_}" fill="{PAPER}" opacity="0"/>{hill}{cap}{phone}</svg>')


def main():
    if not shutil.which('rsvg-convert') or not shutil.which('convert'):
        sys.exit('needs rsvg-convert and ImageMagick convert')
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        render(feature(), os.path.join(OUT_DIR, 'feature-graphic.png'), FW, FH, tmp, flatten='#E89F86')
        render(icon(), os.path.join(OUT_DIR, 'icon-512.png'), 512, 512, tmp, flatten=PAPER)
        print('wrote assets/store/feature-graphic.png, assets/store/icon-512.png')
        if '--shots' in sys.argv:
            raw = sys.argv[sys.argv.index('--shots') + 1]
            out = os.path.join(OUT_DIR, 'screenshots', 'en')
            os.makedirs(out, exist_ok=True)
            for i, cap in enumerate(CAPTIONS, start=1):
                src = os.path.join(raw, f'{i:02d}.png')
                if not os.path.exists(src):
                    print('missing', src)
                    continue
                render(frame(src, cap, i), os.path.join(out, f'{i:02d}.png'), SW_, SH_, tmp, flatten=PAPER)
            print('wrote assets/store/screenshots/en/01..06.png')


if __name__ == '__main__':
    main()
