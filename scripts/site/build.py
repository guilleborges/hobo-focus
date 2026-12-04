"""Build the Hobodoro website (plain static HTML for GitHub Pages, no build step on the server).

Run from anywhere:
  python3 -I -B scripts/site/build.py          # pages only (needs nothing but Python 3)
  python3 -I -B scripts/site/build.py --art    # also re-draw the images from scripts/art (needs rsvg-convert,
                                                 ImageMagick `convert`, fontTools `pyftsubset`)

Sources (edit these, never the generated .html):
  docs/store/privacy-policy.md   -> website/privacy.html (English) + website/es/privacy.html (Spanish)
  docs/store/terms*.md           -> website/terms.html + website/es/terms.html (only if the file exists)
  the PAGES text below           -> website/index.html + website/es/index.html
  website/style.css, website/app-ads.txt are hand-written files (not generated).

Markdown files may be one bilingual file ("## English" ... "## Español") or two files (name.md + name.es.md).
"""
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SITE = os.path.join(ROOT, 'website')
STORE_DOCS = os.path.join(ROOT, 'docs', 'store')

# ------------------------------------------------------------------ owner settings (fill before publishing)
CONTACT_EMAIL = ''        # e.g. 'hello@example.com'  -> replaces every [CONTACT EMAIL] in the docs
EFFECTIVE_DATE = ''       # e.g. '15 January 2027'     -> replaces [DATE] (Spanish page gets it as written)
GALAXY_URL = ''           # Galaxy Store page link, once the app is live
PLAY_URL = ''             # Google Play page link, once the app is live
OWNER = 'Guillermo Borges'

# ------------------------------------------------------------------ page text (EN + ES)
PAGES = {
    'en': {
        'title': 'Hobodoro: you focus, he naps',
        'desc': 'Hobodoro is a cozy, funny focus timer for Android. You focus. Sir Reginald, gentleman of leisure, naps on his bench and brings back his "finds".',
        'skip': 'Skip to content',
        'other_lang': ('Español', 'es/'),
        'tag': 'You focus. He naps. Everyone wins.',
        'pitch': 'Hobodoro is a pomodoro-style focus timer for Android starring <strong>Sir Reginald</strong>: gentleman of leisure, park bench executive, and the most dignified napper in the city.',
        'pitch2': 'Start a session and he dozes off. Finish it and he wakes up with something he "found" on his travels. Give up early and all he brings back is trash. He takes it personally.',
        'soon': 'Coming soon to',
        'get': 'Get it on',
        'hero_alt': 'Sir Reginald asleep on his park bench at sunset, with Kevin the pigeon keeping watch.',
        'how_h': 'How the business works',
        'how': [
            ('Focus', 'Pick a task and start the timer. Countdown or stopwatch, short and long breaks, strict mode if you dare.'),
            ('He naps', 'Sir Reginald sleeps on the job, with great dignity. Leave the app in strict mode and the nap is ruined.'),
            ('Collect', 'Earn bottle caps and his "finds", decorate his corner of the park and collect his bench-side associates.'),
        ],
        'shots_h': 'A look around the office',
        'shots': [('Bench, focus running', 'Sir Reginald napping while the focus timer counts down.'),
                  ('Reward', 'A finished session: Sir Reginald brings back a pizza crust.'),
                  ('Tasks', 'The to-do list with tags, due dates and subtasks.')],
        'faq_h': 'Questions',
        'faq': [
            ('Do I need an account?', 'No. There is no sign-in. Your sessions, tasks and stats stay on your phone.'),
            ('Is it free?', 'Yes. Pro ("Sir Reginald\'s Private Club") and a few cosmetic items are optional extras.'),
            ('Can I move Pro between Galaxy Store and Google Play?', 'Not yet. They\'re separate apps, so purchases and progress stay with the version you paid in.'),
            ('How do I cancel Pro?', 'In Galaxy Store, under your subscriptions (or Google Play > Payments &amp; subscriptions). Sir Reginald won\'t take it personally. Much.'),
            ('Who is the pigeon?', 'That\'s Kevin, head of security. Sir Reginald appointed him. Kevin has not agreed to this.'),
        ],
        'privacy': 'Privacy policy', 'terms': 'Terms', 'contact': 'Contact', 'home': 'Home',
        'policy_note': 'Sir Reginald read this whole policy. Twice. With his monocle.',
        'read_alt': 'Sir Reginald reading the fine print.',
        'toc': 'On this page',
        'footer': 'Made in Montevideo, Uruguay.',
        'fill': 'to be added',
    },
    'es': {
        'title': 'Hobodoro: tú te concentras, él duerme',
        'desc': 'Hobodoro es un temporizador de concentración para Android, acogedor y con humor. Tú te concentras. Sir Reginald, caballero del ocio, duerme en su banco y trae sus "hallazgos".',
        'skip': 'Ir al contenido',
        'other_lang': ('English', '../'),
        'tag': 'Tú te concentras. Él duerme. Todos ganan.',
        'pitch': 'Hobodoro es un temporizador pomodoro para Android protagonizado por <strong>Sir Reginald</strong>: caballero del ocio, ejecutivo de banco de plaza y el dormilón más digno de la ciudad.',
        'pitch2': 'Empieza una sesión y se queda dormido. Termínala y despierta con algo que "encontró" en sus viajes. Si abandonas antes, solo trae basura. Y se lo toma como algo personal.',
        'soon': 'Muy pronto en',
        'get': 'Descárgalo en',
        'hero_alt': 'Sir Reginald dormido en su banco de plaza al atardecer, con Kevin la paloma de guardia.',
        'how_h': 'Cómo funciona el negocio',
        'how': [
            ('Concéntrate', 'Elige una tarea y arranca el temporizador. Cuenta regresiva o cronómetro, descansos cortos y largos, modo estricto si te animas.'),
            ('Él duerme', 'Sir Reginald duerme en horario de trabajo, con mucha dignidad. Si sales de la app en modo estricto, se arruina la siesta.'),
            ('Colecciona', 'Gana tapitas y sus "hallazgos", decora su rincón del parque y colecciona a sus socios del banco.'),
        ],
        'shots_h': 'Un vistazo a la oficina',
        'shots': [('Banco, sesión en curso', 'Sir Reginald durmiendo mientras corre el temporizador.'),
                  ('Recompensa', 'Una sesión terminada: Sir Reginald trae una corteza de pizza.'),
                  ('Tareas', 'La lista de tareas con etiquetas, fechas y subtareas.')],
        'faq_h': 'Preguntas',
        'faq': [
            ('¿Necesito una cuenta?', 'No. No hay que iniciar sesión. Tus sesiones, tareas y estadísticas se quedan en tu teléfono.'),
            ('¿Es gratis?', 'Sí. Pro ("Sir Reginald\'s Private Club") y algunos objetos decorativos son extras opcionales.'),
            ('¿Puedo pasar Pro entre Galaxy Store y Google Play?', 'Todavía no. Son apps separadas, así que las compras y el progreso se quedan en la versión en la que pagaste.'),
            ('¿Cómo cancelo Pro?', 'En Galaxy Store, en tus suscripciones (o en Google Play > Pagos y suscripciones). Sir Reginald no se lo tomará como algo personal. Bueno, casi.'),
            ('¿Quién es la paloma?', 'Es Kevin, jefe de seguridad. Lo nombró Sir Reginald. Kevin nunca aceptó el puesto.'),
        ],
        'privacy': 'Política de privacidad', 'terms': 'Términos', 'contact': 'Contacto', 'home': 'Inicio',
        'policy_note': 'Sir Reginald leyó toda esta política. Dos veces. Con su monóculo.',
        'read_alt': 'Sir Reginald leyendo la letra chica.',
        'toc': 'En esta página',
        'footer': 'Hecho en Montevideo, Uruguay.',
        'fill': 'pendiente',
    },
}


# ------------------------------------------------------------------ tiny markdown (enough for our docs)
def slug(text):
    s = re.sub(r'<[^>]+>', '', text).lower()
    s = re.sub(r'[^\w\s-]', '', s, flags=re.UNICODE)
    return re.sub(r'\s+', '-', s.strip())


def inline(text, lang):
    t = html.escape(text, quote=False)
    if CONTACT_EMAIL:
        t = t.replace('[CONTACT EMAIL]', f'<a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>')
    if EFFECTIVE_DATE:
        t = t.replace('[DATE]', EFFECTIVE_DATE)
    t = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+|mailto:[^)\s]+|#[^)\s]*)\)',
               lambda m: f'<a href="{html.escape(m.group(2))}">{m.group(1)}</a>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<em>\1</em>', t)
    t = re.sub(r'(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)', r'<em>\1</em>', t)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    # Owner to-dos stay visible (highlighted) until they are filled in the markdown.
    t = re.sub(r'\[(CHECK[^\]]*|CONTACT EMAIL|DATE)\]', r'<mark class="todo">[\1]</mark>', t)
    return t


def md_to_html(md, lang):
    """Markdown subset: #-######, paragraphs, '- ' and '1. ' lists, '---', **bold**, *em*, [links](url), `code`."""
    md = re.sub(r'<!--.*?-->', '', md, flags=re.S)
    out, para, items, kind, toc = [], [], [], None, []

    def flush():
        nonlocal para, items, kind
        if para:
            out.append(f'<p>{inline(" ".join(para), lang)}</p>')
            para = []
        if items:
            out.append(f'<{kind}>' + ''.join(f'<li>{inline(i, lang)}</li>' for i in items) + f'</{kind}>')
            items, kind = [], None

    for raw in md.splitlines():
        line = raw.rstrip()
        m_h = re.match(r'^(#{1,6})\s+(.*)$', line)
        m_ul = re.match(r'^\s*[-*]\s+(.*)$', line)
        m_ol = re.match(r'^\s*\d+[.)]\s+(.*)$', line)
        if not line.strip():
            flush()
        elif re.match(r'^\s*(-{3,}|\*{3,})\s*$', line):
            flush()
            out.append('<hr>')
        elif m_h:
            flush()
            level, text = len(m_h.group(1)), inline(m_h.group(2), lang)
            hid = slug(text)
            if level == 3:
                toc.append((hid, text))
            out.append(f'<h{level} id="{hid}">{text}</h{level}>')
        elif m_ul or m_ol:
            new = 'ul' if m_ul else 'ol'
            if para or (kind and kind != new):
                flush()
            kind = new
            items.append((m_ul or m_ol).group(1))
        elif items and raw.startswith((' ', '\t')):
            items[-1] += ' ' + line.strip()
        else:
            if items:
                flush()
            para.append(line.strip())
    flush()
    return '\n'.join(out), toc


def load_bilingual(base):
    """Return {'en': md, 'es': md or None} for docs/store/<base>.md (+ optional <base>.es.md)."""
    path = os.path.join(STORE_DOCS, base + '.md')
    if not os.path.exists(path):
        return None
    text = open(path, encoding='utf-8').read()
    es_path = os.path.join(STORE_DOCS, base + '.es.md')
    if os.path.exists(es_path):
        return {'en': text, 'es': open(es_path, encoding='utf-8').read()}
    m_en = re.search(r'^## English\s*$', text, flags=re.M)
    m_es = re.search(r'^## Espa(ñ|n)ol\s*$', text, flags=re.M)
    if m_en and m_es:
        en = text[m_en.end():m_es.start()]
        es = text[m_es.end():]
        return {'en': re.sub(r'\n-{3,}\s*$', '\n', en.rstrip() + '\n'), 'es': es}
    return {'en': text, 'es': None}


def doc_title(base, lang):
    names = {'privacy-policy': ('Privacy Policy', 'Política de privacidad'), 'terms': ('Terms of Use', 'Términos de uso')}
    en, es = names.get(base, (base.title(), base.title()))
    return en if lang == 'en' else es


# ------------------------------------------------------------------ page shell
def head(lang, title, desc, prefix, canonical_path):
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta name="theme-color" content="#D9663B">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:image" content="{prefix}img/og.png">
<meta property="og:type" content="website">
<link rel="alternate" hreflang="en" href="{prefix}{canonical_path or './'}">
<link rel="alternate" hreflang="es" href="{prefix}es/{canonical_path}">
<link rel="icon" href="{prefix}img/icon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="{prefix}img/icon-180.png">
<link rel="preload" href="{prefix}fonts/archivo-black.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="{prefix}style.css">
</head>
'''


def header(t, prefix, here):
    other_name, other_href = t['other_lang']
    # other_href is relative to the language root; keep the same page when switching
    target = other_href + (here if here != 'index.html' else '')
    lang_code = 'es' if other_name == 'Español' else 'en'
    return f'''<body>
<a class="skip" href="#main">{t['skip']}</a>
<header class="top">
  <a class="brand" href="./">
    <img src="{prefix}img/icon-96.png" width="48" height="48" alt="">
    <span>Hobodoro</span>
  </a>
  <a class="lang" href="{target}" hreflang="{lang_code}" lang="{lang_code}">{other_name}</a>
</header>
'''


def footer(t, prefix, lang_root, has_terms):
    contact = (f'<a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>' if CONTACT_EMAIL
               else f'<mark class="todo">[CONTACT EMAIL]</mark>')
    terms = f'<a href="{lang_root}terms.html">{t["terms"]}</a>' if has_terms else ''
    return f'''<footer class="foot">
  <nav aria-label="Footer">
    <a href="{lang_root}./">{t['home']}</a>
    <a href="{lang_root}privacy.html">{t['privacy']}</a>
    {terms}
  </nav>
  <p>{t['contact']}: {contact}</p>
  <p>&copy; 2026 {OWNER}. {t['footer']}</p>
</footer>
</body>
</html>
'''


def badges(t):
    out = []
    for store, url in (('Galaxy Store', GALAXY_URL), ('Google Play', PLAY_URL)):
        if url:
            out.append(f'<a class="badge" href="{html.escape(url)}"><small>{t["get"]}</small><b>{store}</b></a>')
        else:
            out.append(f'<span class="badge is-soon"><small>{t["soon"]}</small><b>{store}</b></span>')
    return '<div class="badges">' + ''.join(out) + '</div>'


def home(lang, has_terms):
    t = PAGES[lang]
    prefix = '' if lang == 'en' else '../'
    how = ''.join(f'<li class="card"><span class="step" aria-hidden="true">{i}</span><h3>{h}</h3><p>{p}</p></li>'
                  for i, (h, p) in enumerate(t['how'], start=1))
    shots = ''.join(
        f'<figure class="shot"><img src="{prefix}img/shot-{i}.webp" width="540" height="1080" loading="lazy" '
        f'alt="{html.escape(cap + ": " + alt)}"></figure>'
        for i, (cap, alt) in enumerate(t['shots'], start=1))
    faq = ''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q, a in t['faq'])
    return (head(lang, t['title'], t['desc'], prefix, '') + header(t, prefix, 'index.html') + f'''
<main id="main">
  <section class="hero">
    <div class="hero-head">
      <h1 class="logo">Hobodoro</h1>
      <p class="sign">{t['tag']}</p>
    </div>
    <figure class="postcard">
      <picture>
        <source type="image/webp" srcset="{prefix}img/hero-800.webp 800w, {prefix}img/hero-1600.webp 1600w" sizes="(min-width: 900px) 52vw, 94vw">
        <img src="{prefix}img/hero-800.jpg" width="1600" height="1000" alt="{html.escape(t['hero_alt'])}" fetchpriority="high">
      </picture>
    </figure>
    <div class="hero-body">
      <p class="lead">{t['pitch']}</p>
      <p>{t['pitch2']}</p>
      {badges(t)}
    </div>
  </section>

  <section aria-labelledby="how">
    <h2 id="how">{t['how_h']}</h2>
    <ol class="cards">{how}</ol>
  </section>

  <section aria-labelledby="shots">
    <h2 id="shots">{t['shots_h']}</h2>
    <div class="shots">{shots}</div>
  </section>

  <section aria-labelledby="faq" class="faq">
    <h2 id="faq">{t['faq_h']}</h2>
    {faq}
  </section>
</main>
''' + footer(t, prefix, '', has_terms))


def doc_page(base, lang, md, has_terms, out_name):
    t = PAGES[lang]
    prefix = '' if lang == 'en' else '../'
    body, toc = md_to_html(md, lang)
    title = doc_title(base, lang)
    toc_html = ''
    if len(toc) > 3:
        toc_html = (f'<nav class="toc" aria-label="{t["toc"]}"><h2>{t["toc"]}</h2><ol>'
                    + ''.join(f'<li><a href="#{hid}">{re.sub(r"^[0-9]+[.] ", "", txt)}</a></li>' for hid, txt in toc)
                    + '</ol></nav>')
    return (head(lang, f'{title} | Hobodoro', f'Hobodoro {title}', prefix, out_name)
            + header(t, prefix, out_name) + f'''
<main id="main" class="doc">
  <div class="doc-head">
    <img src="{prefix}img/reginald-read.webp" width="200" height="250" alt="{html.escape(t['read_alt'])}">
    <div>
      <h1>{title}</h1>
      <p class="aside">{t['policy_note'] if base == 'privacy-policy' else ''}</p>
    </div>
  </div>
  {toc_html}
  <article class="prose">
{body}
  </article>
</main>
''' + footer(t, prefix, '', has_terms))


# ------------------------------------------------------------------ art (optional)
def build_art():
    sys.path.insert(0, os.path.join(ROOT, 'scripts', 'art'))
    import common as cm
    from common import INK
    import gen_icons as gi
    import gen_scene as gs
    import gen_store as st

    img = os.path.join(SITE, 'img')
    os.makedirs(img, exist_ok=True)
    W, H = 1600, 1000
    with tempfile.TemporaryDirectory() as tmp:
        # Hero postcard: sunset park, bench, sleeping Sir Reginald, Kevin on guard, the financial pages.
        vb_w, vb_h = 1120, 700
        park = st.nest(st.inner(gs.background('sunset')), f'40 {gs.BG_H - vb_h} {vb_w} {vb_h}', 0, 0, W, H,
                       'preserveAspectRatio="xMidYMax slice"')
        k = W / vb_w
        bh = 560 * k * 0.78
        bw = bh * 480 / 600
        bx, by = W * 0.52 - bw / 2, H - 40 - bh
        bench = st.nest(st.inner(gs.bench_svg()), '0 0 480 600', bx, by, bw, bh)
        cm._cid[0] = 0
        cm._pfx[0] = 'wh'
        hobo = st.nest(gi.reginald('sleep'), '0 0 480 600', bx, by, bw, bh)
        shadow = f'<ellipse cx="{bx + bw / 2:.1f}" cy="{by + bh - 34:.1f}" rx="{bw * 0.44:.1f}" ry="20" fill="{INK}" opacity="0.16"/>'
        gs.reset('whk')
        gs.W['o'], gs.W['d'] = 4.0, 2.6
        kevin = st.nest(gs.pigeon(), '0 0 160 160', bx - 190, H - 40 - 200, 200, 200)
        gs.reset('whp')
        paper = st.nest(gs.fin_idle(), '0 0 160 160', bx + 4, by + bh * 0.5, 165, 165)
        z = st.zzz(bx + bw * 0.74, by + 50, 1.6)
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
               f'<rect width="{W}" height="{H}" fill="#E89F86"/>'
               f'<g stroke-linejoin="round" stroke-linecap="round">{park}{shadow}{kevin}{bench}{hobo}{paper}{z}</g></svg>')
        hero_png = os.path.join(tmp, 'hero.png')
        st.render(svg, hero_png, W, H, tmp, flatten='#E89F86')
        for w in (1600, 800):
            subprocess.run(['convert', hero_png, '-resize', f'{w}x', '-quality', '80', os.path.join(img, f'hero-{w}.webp')], check=True)
        subprocess.run(['convert', hero_png, '-resize', '800x', '-quality', '80', '-strip', os.path.join(img, 'hero-800.jpg')], check=True)

        # Sir Reginald reading the fine print (privacy page).
        cm._cid[0] = 0
        cm._pfx[0] = 'wr'
        rd = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 60 400 500" width="400" height="500">{gi.reginald("read")}</svg>'
        rd_png = os.path.join(tmp, 'read.png')
        st.render(rd, rd_png, 400, 500, tmp)
        subprocess.run(['convert', rd_png, '-quality', '85', '-define', 'webp:alpha-quality=90', os.path.join(img, 'reginald-read.webp')], check=True)

        # Icons (same Classic icon as the launcher and the store listing).
        icon_png = os.path.join(tmp, 'icon.png')
        st.render(st.icon(), icon_png, 512, 512, tmp, flatten=st.PAPER)
        for s in (32, 96, 180):
            subprocess.run(['convert', icon_png, '-resize', f'{s}x{s}', '-strip', os.path.join(img, f'icon-{s}.png')], check=True)

    # Social preview = Play feature graphic. Screenshots = first 3 Galaxy screenshots (English).
    shutil.copy(os.path.join(ROOT, 'assets', 'store', 'feature-graphic.png'), os.path.join(img, 'og.png'))
    shots = os.path.join(ROOT, 'assets', 'store', 'galaxy', 'screenshots', 'en')
    for i in (1, 2, 3):
        subprocess.run(['convert', os.path.join(shots, f'{i:02d}.png'), '-resize', '540x', '-quality', '78',
                        os.path.join(img, f'shot-{i}.webp')], check=True)

    # Title font: Archivo Black (OFL), subset to Latin + Spanish letters, self-hosted (no Google Fonts requests).
    fonts = os.path.join(SITE, 'fonts')
    os.makedirs(fonts, exist_ok=True)
    src = subprocess.run(['fc-match', '-f', '%{file}', 'Archivo Black'], capture_output=True, text=True).stdout
    subprocess.run(['pyftsubset', src, '--unicodes=U+0020-007E,U+00A1,U+00BF,U+00C1,U+00C9,U+00CD,U+00D1,U+00D3,U+00DA,'
                    'U+00DC,U+00E1,U+00E9,U+00ED,U+00F1,U+00F3,U+00FA,U+00FC,U+2019,U+201C,U+201D',
                    '--flavor=woff', '--no-hinting', '--layout-features=kern,liga',
                    f'--output-file={os.path.join(fonts, "archivo-black.woff")}'], check=True)
    ofl = os.path.join(os.path.dirname(src), 'OFL.txt')
    if os.path.exists(ofl):
        shutil.copy(ofl, os.path.join(fonts, 'ArchivoBlack-OFL.txt'))
    print('art: website/img/*, website/fonts/archivo-black.woff')


# ------------------------------------------------------------------ main
def write(rel, text):
    path = os.path.join(SITE, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text)
    print('wrote website/' + rel)


def main():
    if '--art' in sys.argv:
        build_art()
    terms = load_bilingual('terms')
    has_terms = bool(terms)
    for lang in ('en', 'es'):
        pre = '' if lang == 'en' else 'es/'
        write(pre + 'index.html', home(lang, has_terms))
        for base, out in (('privacy-policy', 'privacy.html'), ('terms', 'terms.html')):
            docs = load_bilingual(base)
            if not docs:
                continue
            md = docs[lang] or docs['en']
            write(pre + out, doc_page(base, lang, md, has_terms, out))
    if not os.path.exists(os.path.join(SITE, '.nojekyll')):
        write('.nojekyll', '')
    todo = []
    for name in sorted(os.listdir(STORE_DOCS)):
        if name.startswith(('privacy-policy', 'terms')) and name.endswith('.md'):
            text = re.sub(r'<!--.*?-->', '', open(os.path.join(STORE_DOCS, name), encoding='utf-8').read(), flags=re.S)
            n = len(re.findall(r'\[(?:CHECK[^\]]*|CONTACT EMAIL|DATE)\]', text))
            if n:
                todo.append(f'{name}: {n}')
    if not CONTACT_EMAIL:
        todo.append('CONTACT_EMAIL in scripts/site/build.py')
    if todo:
        print('NOT READY TO PUBLISH, still to fill (highlighted in yellow on the pages): ' + '; '.join(todo))


if __name__ == '__main__':
    main()
