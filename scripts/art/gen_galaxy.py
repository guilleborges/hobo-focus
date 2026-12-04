"""Generate Hobodoro's Samsung Galaxy Store graphics (spec: docs/specs/galaxy-store.md, section 4).

Same art and helpers as gen_store.py (Play), so both stores look alike. Title on the store: "Hobodoro".

Output (assets/store/galaxy/):
  icon-512.png                    512 x 512 PNG, same Classic icon as the launcher (Samsung: must match the phone)
  screenshots/en/01..07.png       1080 x 2160 (2:1, Samsung max ratio) framed phone screenshots, English captions
  screenshots/es/01..07.png       same screens, Spanish captions (for the es listing)

Captions are read from docs/store/listing.md section 4 (rows 1-7; row 8 "Widget + blocker" can't be shot on web).
Raw screens (1080 x 2160, web export at 360x720 @3x) come from the capture script, file names 01..07.png in this order:
  01 Bench focusing, 02 reward modal, 03 Tasks, 04 Log, 05 Spot, 06 Business Plan, 07 Buddies

Usage:
  python3 -I -B scripts/art/gen_galaxy.py                 # icon only
  python3 -I -B scripts/art/gen_galaxy.py --shots RAW_DIR  # icon + framed screenshots
Needs rsvg-convert, ImageMagick `convert`, fonts Archivo Black + Poppins. Pillow (optional) measures caption width.
"""
import base64
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as cm  # noqa: E402
from common import INK  # noqa: E402
import gen_scene as gs  # noqa: E402
import gen_store as st  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(ROOT, 'assets', 'store', 'galaxy')
LISTING = os.path.join(ROOT, 'docs', 'store', 'listing.md')
W, H = 1080, 2160
N_SHOTS = 7


def captions():
    """Rows of the section-4 table in listing.md -> {'en': [...], 'es': [...]}."""
    text = open(LISTING, encoding='utf-8').read()
    sec = text[text.index('## 4.'):]
    sec = sec[:sec.index('\n## ', 5)]
    rows = [r for r in sec.splitlines() if re.match(r'^\|\s*\d+\s*\|', r)]
    out = {'en': [], 'es': []}
    for r in rows[:N_SHOTS]:
        cells = [c.strip() for c in r.strip('|').split('|')]
        out['en'].append(cells[2])
        out['es'].append(cells[3])
    return out


def _measure():
    try:
        from PIL import ImageFont
        path = subprocess.run(['fc-match', '-f', '%{file}', 'Archivo Black'], capture_output=True, text=True).stdout
        font = ImageFont.truetype(path, 100)
        return lambda s: font.getlength(s) / 100.0      # width per 1 px of font size
    except Exception:
        return lambda s: len(s) * 0.68


WIDTH_OF = _measure()


def split2(text):
    words = text.split(' ')
    best = min(range(1, len(words)), key=lambda i: max(WIDTH_OF(' '.join(words[:i])), WIDTH_OF(' '.join(words[i:]))))
    return [' '.join(words[:best]), ' '.join(words[best:])]


def esc(s):
    s = s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    s = re.sub(r'"([^"]*)"', '“\\1”', s)
    return s.replace("'", '’')


def frame(raw_png, caption, tag):
    with open(raw_png, 'rb') as fh:
        data = base64.b64encode(fh.read()).decode()
    pw, ph, bezel, r = 820, 1640, 22, 56
    px, py = (W - pw) / 2, 430
    cm._cid[0] = 0
    gs.reset(f'gx{tag}')
    hill = (f'<path d="M0,{H - 470} C260,{H - 540} 520,{H - 420} 760,{H - 490} C900,{H - 530} 1000,{H - 510} 1080,{H - 495} '
            f'L1080,{H} L0,{H} Z" fill="#8BAA6A"/>'
            f'<path d="M0,{H - 270} C300,{H - 320} 700,{H - 240} 1080,{H - 300} L1080,{H} L0,{H} Z" fill="#7E9C5E"/>')
    lines = split2(caption)
    size = min(84, 960 / max(WIDTH_OF(ln) for ln in lines))      # fit the widest line in 960 px
    cap = ''.join(st.outlined_text(W / 2, 175 + i * size * 1.24, esc(ln), round(size, 1),
                                   fill=st.CARD if i == 0 else '#FFE3B0', sw=size * 0.18, anchor='middle')
                  for i, ln in enumerate(lines))
    phone = (f'<rect x="{px - bezel + 10}" y="{py - bezel + 14}" width="{pw + 2 * bezel}" height="{ph + 2 * bezel}" rx="{r + bezel}" fill="{INK}" opacity="0.22"/>'
             f'<rect x="{px - bezel}" y="{py - bezel}" width="{pw + 2 * bezel}" height="{ph + 2 * bezel}" rx="{r + bezel}" fill="{INK}"/>'
             f'<clipPath id="scr{tag}"><rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="{r}"/></clipPath>'
             f'<image x="{px}" y="{py}" width="{pw}" height="{ph}" preserveAspectRatio="xMidYMin slice" clip-path="url(#scr{tag})" '
             f'href="data:image/png;base64,{data}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
            f'<rect width="{W}" height="{H}" fill="{st.ACCENT}"/>{hill}{cap}{phone}</svg>')


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        st.render(st.icon(), os.path.join(OUT_DIR, 'icon-512.png'), 512, 512, tmp, flatten=st.PAPER)
        print('wrote assets/store/galaxy/icon-512.png')
        if '--shots' in sys.argv:
            raw = sys.argv[sys.argv.index('--shots') + 1]
            for lang, caps in captions().items():
                out = os.path.join(OUT_DIR, 'screenshots', lang)
                os.makedirs(out, exist_ok=True)
                for i, cap in enumerate(caps, start=1):
                    src = os.path.join(raw, f'{i:02d}.png')
                    if not os.path.exists(src):
                        print('missing', src)
                        continue
                    dst = os.path.join(out, f'{i:02d}.png')
                    st.render(frame(src, cap, f'{lang}{i}'), dst, W, H, tmp, flatten=st.PAPER)
                    # Samsung: PNG/JPG; keep files small for upload
                    subprocess.run(['convert', dst, '-strip', '-define', 'png:compression-level=9', dst], check=True)
                print(f'wrote assets/store/galaxy/screenshots/{lang}/01..{len(caps):02d}.png')


if __name__ == '__main__':
    main()
