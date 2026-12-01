"""Generate Hobodoro's app icons (Classic, Night Shift, Sunday Best, The Doorman).

Same approved style as the rest of the art (common.py: warm ink outline, flat fill,
one shade tone, light from the top-left). Sir Reginald is built from the very same
character parts as the app (gen_characters.py); Kevin the pigeon comes from gen_scene.py.

Output (all 1024 x 1024 PNG, Android adaptive icon layers; 1024 px = 108 dp):
  assets/icons/<id>-foreground.png   the character, kept inside the 66 dp safe circle
  assets/icons/<id>-background.png   full-bleed backdrop (the launcher crops it to its shape)
  assets/icons/<id>-monochrome.png   one-color version for Android 13+ "themed icons"
  assets/icons/<id>.png              both layers flattened (legacy icon, review)
  assets/icons/<id>-thumb.png        168 px preview for the Settings > Looks > App icon tiles
Classic is also the app's main icon (app.json "icon" + "android.adaptiveIcon").

Usage (from anywhere):  python3 -I -B scripts/art/gen_icons.py [--sheet /path/sheet.png]
Needs rsvg-convert (librsvg) and ImageMagick `convert` on the PATH.
"""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as cm  # noqa: E402
from common import INK, C, cr  # noqa: E402
import gen_characters as gc  # noqa: E402
import gen_scene as gs  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(ROOT, 'assets', 'icons')
SIZE = 1024
CX = SIZE / 2

# Icon ids match settings.appIcon in src/state/appIcon.ts.
ICONS = ['classic', 'night', 'sunday', 'doorman']

# ---------------------------------------------------------------- character (mirror of src/art/characters/compose.ts)
REGINALD = dict(hatStyle='beanie', hatColor='#c44536', coatColor='#6b5440', beardColor='#9a9184', skinTone='#e9b98f')


def _rgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def _hex(c):
    return '#' + ''.join(f'{max(0, min(255, round(v))):02x}' for v in c)


def mix(a, b, k):
    x, y = _rgb(a), _rgb(b)
    return _hex([x[i] + (y[i] - x[i]) * k for i in range(3)])


def shade(c):
    r, g, b = _rgb(c)
    return _hex([r * 0.83, g * 0.8, b * 0.78])


def palette(look):
    hair, hat = look['beardColor'], look['hatColor']
    nose = mix(look['skinTone'], '#D9604A', 0.35)
    mus = mix(hair, '#FFFFFF', 0.45)
    return dict(HAT=hat, HAT_S=shade(hat), COAT=look['coatColor'], COAT_S=shade(look['coatColor']),
                SKIN=look['skinTone'], SKIN_S=shade(look['skinTone']), NOSE=nose, NOSE_S=shade(nose),
                BLUSH=mix(look['skinTone'], '#D9604A', 0.45), BEARD=hair, BEARD_S=shade(hair),
                MUS=mus, MUS_S=shade(mus), HAIR=hair, HAIR_S=shade(hair))


def reginald(pose='sit', hat='beanie', hat_color=None):
    """Sir Reginald's whole figure (480 x 600 frame) as an SVG fragment, colors filled in."""
    look = dict(REGINALD, hatStyle=hat)
    if hat_color:
        look['hatColor'] = hat_color
    acc = gc.part('x' + pose[:2], gc.accessories, 'reginald', pose)
    layers = {
        'LEGS': gc.part('lg', gc.legs), 'BODY': gc.part('bd', gc.body), 'FACE': gc.part('fc', gc.face_base),
        'NOSE': gc.part('ns', gc.nose),
        'BEARD': gc.part('bh', gc.beard_layer, '%MOUTH%').replace('%MOUTH%', gc.mouth(gc.FACES[pose][2])),
        'HAT': gc.part('h' + hat[:2], gc.HAT_FN[hat]),
        'BACK_ACC': acc['back'], 'NECK_ACC': acc['neck'], 'FACE_ACC': acc['face'], 'FRONT_ACC': acc['front'],
    }
    s = gc.pose_svg(pose)
    for k, v in layers.items():
        s = s.replace(f'%{k}%', v)
    for k, v in palette(look).items():
        s = s.replace(f'%{k}_C%', v)
    # strip the outer <svg> so it can be nested with our own viewBox
    inner = s[s.index('>') + 1:s.rindex('</svg>')]
    return inner


def place(inner, vb, box):
    """Draw a fragment drawn in viewBox `vb` (x, y, w, h) into `box` (x, y, w, h) on the icon."""
    x, y, w, h = box
    return (f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="{" ".join(map(str, vb))}" '
            f'overflow="visible">{inner}</svg>')


# ---------------------------------------------------------------- little helpers (icon scale)
def S(d, fill, shade_=None, dx=-14, dy=-12, sw=8):
    out = ''
    if shade_:
        cm._cid[0] += 1
        cid = f'ic{cm._cid[0]}'
        out += (f'<clipPath id="{cid}"><path d="{d}"/></clipPath><g clip-path="url(#{cid})">'
                f'<path d="{d}" fill="{shade_}"/><path d="{d}" fill="{fill}" transform="translate({dx} {dy})"/></g>')
    else:
        out += f'<path d="{d}" fill="{fill}"/>'
    if sw:
        out += f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round"/>'
    return out


def star(cx, cy, r, fill='#FFE7A3', sw=5):
    d = (f'M{cx},{cy - r} Q{cx + r * .18},{cy - r * .18} {cx + r},{cy} Q{cx + r * .18},{cy + r * .18} {cx},{cy + r} '
         f'Q{cx - r * .18},{cy + r * .18} {cx - r},{cy} Q{cx - r * .18},{cy - r * .18} {cx},{cy - r} Z')
    return S(d, fill, sw=sw)


def circ(cx, cy, r, fill, op=1):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" opacity="{op}"/>'


def wobble_circle(cx, cy, r, n=14, jit=0.02, seed=3):
    rnd = random.Random(seed)
    pts = [(cx + math.cos(2 * math.pi * i / n) * r * (1 + rnd.uniform(-jit, jit)),
            cy + math.sin(2 * math.pi * i / n) * r * (1 + rnd.uniform(-jit, jit))) for i in range(n)]
    return cr(pts)


def doc(body, bg=None):
    rect = f'<rect width="{SIZE}" height="{SIZE}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" width="{SIZE}" height="{SIZE}">'
            f'{rect}<g stroke-linejoin="round" stroke-linecap="round">{body}</g></svg>')


# Head-and-shoulders crop of the 480 x 600 character frame (beanie feather to chest).
BUST_VB = (110, 70, 270, 270)
# Where the bust goes on the 1024 icon: inside the 66 dp safe circle (diameter ~626 px).
BUST_BOX = (CX - 340, 200, 680, 680)


def bust(pose='sit', hat='beanie', hat_color=None, vb=BUST_VB, box=BUST_BOX):
    return place(reginald(pose, hat, hat_color), vb, box)


# ---------------------------------------------------------------- the four icons
def classic():
    bg = '#F4ECDD'
    back = [f'<rect width="{SIZE}" height="{SIZE}" fill="#9CC4D3"/>',
            # soft park: hedge hill and a green lawn under him
            f'<path d="M0,700 C200,640 360,690 520,660 C700,628 860,690 1024,650 L1024,1024 L0,1024 Z" fill="#8FB07A"/>',
            f'<path d="M0,790 C260,760 760,760 1024,790 L1024,1024 L0,1024 Z" fill="#7A9C66"/>',
            circ(770, 270, 70, '#FFF1C2', 0.9)]
    return ''.join(back), bust(), bg


def night():
    back = [f'<rect width="{SIZE}" height="{SIZE}" fill="#2E3557"/>',
            circ(CX, 420, 380, '#3A4270'),
            f'<path d="M0,760 C240,720 780,720 1024,760 L1024,1024 L0,1024 Z" fill="#273050"/>']
    for x, y, r in ((190, 230, 26), (300, 140, 16), (820, 190, 22), (880, 330, 14), (150, 420, 14), (690, 120, 12)):
        back.append(star(x, y, r))
    # moon
    back.append(S('M772,250 a78,78 0 1,0 64,130 a62,62 0 1,1 -64,-130 Z', '#FFE7A3', '#F0CF73', sw=7))
    fg = [bust('sleep')]
    # Z z z
    for i, (x, y, s_) in enumerate(((700, 250, 0.8), (752, 196, 0.6), (792, 152, 0.45))):
        k = 34 * s_
        d = f'M{x - k},{y - k} L{x + k},{y - k} L{x - k},{y + k} L{x + k},{y + k}'
        fg.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{24 * s_ + 6}"/>'
                  f'<path d="{d}" fill="none" stroke="#FFF8EC" stroke-width="{24 * s_ - 6}"/>')
    return ''.join(back), ''.join(fg), '#2E3557'


def sunday():
    gold, gold_s = C['gold'], C['gold_s']
    back = [f'<rect width="{SIZE}" height="{SIZE}" fill="{gold}"/>']
    # sunburst rays
    for i in range(16):
        a0 = 2 * math.pi * i / 16
        a1 = a0 + math.pi / 16
        p = lambda a, r: f'{CX + math.cos(a) * r:.1f},{CX + math.sin(a) * r:.1f}'
        back.append(f'<path d="M{CX},{CX} L{p(a0, 900)} L{p(a1, 900)} Z" fill="#D9B43A"/>')
    back.append(circ(CX, CX, 330, '#E7C653'))
    # top hat: black silk with the gold band
    fg = [bust('sit', 'tophat', '#3A3236', vb=(110, 46, 270, 270), box=(CX - 340, 190, 680, 680))]
    return ''.join(back), ''.join(fg), gold


def doorman():
    back = [f'<rect width="{SIZE}" height="{SIZE}" fill="#5E3A4E"/>',
            # velvet rope + brass posts of the Club
            f'<path d="M0,760 L1024,760 L1024,1024 L0,1024 Z" fill="#4A2D3D"/>',
            f'<path d="M140,700 C300,800 724,800 884,700" fill="none" stroke="{INK}" stroke-width="44" stroke-linecap="round"/>',
            f'<path d="M140,700 C300,800 724,800 884,700" fill="none" stroke="#B23A2E" stroke-width="28" stroke-linecap="round"/>']
    for x in (140, 884):
        back.append(S(f'M{x - 22},700 L{x + 22},700 L{x + 26},1024 L{x - 26},1024 Z', C['gold'], C['gold_s'], -8, 0, 7))
        back.append(S(cm.cr([(x - 34, 690), (x, 650), (x + 34, 690), (x, 712)]), C['gold'], C['gold_s'], -8, -6, 7))
    # Kevin, very strict: pigeon scaled up, monocle-free dignity, tiny doorman cap
    gs.reset('kv')
    gs._rng[0] = random.Random(7)
    gs.W['o'], gs.W['d'] = 4.0, 2.6
    kevin = gs.pigeon_body(bow=True)
    cap = (f'<path d="M30,40 C32,22 66,20 70,38 Z" fill="#B23A2E" stroke="{INK}" stroke-width="3.2"/>'
           f'<path d="M24,40 L72,40 L74,46 L26,46 Z" fill="#3A3236" stroke="{INK}" stroke-width="3"/>'
           f'<path d="M20,46 C30,52 44,50 52,46" fill="#3A3236" stroke="{INK}" stroke-width="3"/>'
           f'<circle cx="50" cy="33" r="4" fill="{C["gold"]}" stroke="{INK}" stroke-width="2"/>')
    # stern brow
    brow = f'<path d="M38,43 L56,47" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    fg = place(kevin + brow + cap, (4, 8, 156, 156), (CX - 370, 150, 740, 740))
    return ''.join(back), fg, '#5E3A4E'


BUILD = {'classic': classic, 'night': night, 'sunday': sunday, 'doorman': doorman}
NAMES = {'classic': 'Classic', 'night': 'Night Shift', 'sunday': 'Sunday Best', 'doorman': 'The Doorman'}


# ---------------------------------------------------------------- rendering
def render(svg_text, out_png, tmp):
    src = os.path.join(tmp, os.path.basename(out_png) + '.svg')
    with open(src, 'w', encoding='utf-8') as fh:
        fh.write(svg_text)
    subprocess.run(['rsvg-convert', '-w', str(SIZE), '-h', str(SIZE), '-o', out_png, src], check=True)


def monochrome(fg_png, out_png):
    """One-color themed icon (Android 13+ tints it): ink lines solid, pale fills see-through."""
    subprocess.run(['convert', fg_png, '-channel', 'A',
                    '-fx', 'a * min(1, max(0.32, 1.25 - 1.1 * intensity))', '+channel',
                    '-fill', 'white', '-colorize', '100', out_png], check=True)


def main():
    if not shutil.which('rsvg-convert') or not shutil.which('convert'):
        sys.exit('needs rsvg-convert and ImageMagick convert')
    sheet = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else None
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for i, icon in enumerate(ICONS):
            cm._cid[0] = 0
            back, fg, _ = BUILD[icon]()
            base = os.path.join(OUT_DIR, icon)
            render(doc(back), base + '-background.png', tmp)
            render(doc(fg), base + '-foreground.png', tmp)
            render(doc(back + fg), base + '.png', tmp)
            monochrome(base + '-foreground.png', base + '-monochrome.png')
            subprocess.run(['convert', base + '.png', '-resize', '168x168', '-strip', base + '-thumb.png'], check=True)
            print('wrote', os.path.relpath(base, ROOT) + '{,-foreground,-background,-monochrome}.png')
        if sheet:
            make_sheet(sheet, tmp)


def _masked(src, size, draw, out, bg=None):
    flat = ['-background', bg, '-flatten'] if bg else []
    subprocess.run(['convert', src, '-resize', f'{size}x{size}', *flat,
                    '(', '-size', f'{size}x{size}', 'xc:black', '-fill', 'white', '-draw', draw, ')',
                    '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', out], check=True)


def make_sheet(path, tmp):
    """Review sheet: each icon as a circle, a rounded square, at real phone size, and its themed version."""
    rows = []
    for icon in ICONS:
        base = os.path.join(OUT_DIR, icon)
        t = os.path.join(tmp, icon)
        _masked(base + '.png', 300, 'circle 150,150 150,2', t + '-a.png')
        _masked(base + '.png', 300, 'roundrectangle 6,6 294,294 70,70', t + '-b.png')
        _masked(base + '.png', 96, 'circle 48,48 48,1', t + '-c.png')
        subprocess.run(['convert', t + '-c.png', '-background', 'none', '-gravity', 'center', '-extent', '300x300', t + '-c.png'], check=True)
        # themed: the launcher paints the shape in a pale tint and the monochrome layer in a dark tint
        subprocess.run(['convert', base + '-monochrome.png', '-fill', '#1F3B63', '-colorize', '100',
                        '-background', '#D8E2F0', '-flatten', t + '-m.png'], check=True)
        _masked(t + '-m.png', 300, 'circle 150,150 150,2', t + '-d.png')
        row = t + '-row.png'
        subprocess.run(['convert', '-background', '#EFE8DA', t + '-a.png', t + '-b.png', t + '-c.png', t + '-d.png',
                        '-gravity', 'west', '-splice', '24x0', '+append', '-gravity', 'northwest',
                        '-splice', '0x50', '-pointsize', '32', '-fill', '#3B2F25', '-annotate', '+24+8', NAMES[icon], row],
                       check=True)
        rows.append(row)
    subprocess.run(['convert', '-background', '#EFE8DA', *rows, '-append', '-bordercolor', '#EFE8DA', '-border', '20', path],
                   check=True)
    print('sheet', path)


if __name__ == '__main__':
    main()
