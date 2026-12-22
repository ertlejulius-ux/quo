"""Builds the public pages (privacy, terms, support) from docs/legal into website/pages.

python3 scripts/build-pages.py
No cookies, no scripts, nothing loaded from other servers.
"""
import html, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'website/pages'
PAGES = [('datenschutz', 'datenschutz', 'Datenschutz', 'Privacy'),
         ('nutzungsbedingungen', 'agb', 'AGB', 'Terms'),
         ('support', 'support', 'Hilfe', 'Help')]
CSS = """:root{color-scheme:light dark;--bg:#FAF9F6;--text:#161615;--muted:#60605C;--line:#DEDFDA;--accent:#13513C}
@media(prefers-color-scheme:dark){:root{--bg:#111312;--text:#F4F4EF;--muted:#A9AAA4;--line:#30332F;--accent:#8CC9AE}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;overflow-wrap:break-word}
main,header,footer{max-width:680px;margin:0 auto;padding:0 20px}
header{padding-top:28px}nav{display:flex;flex-wrap:wrap;gap:4px 20px}nav a{padding:8px 0}
h1{font-size:28px;line-height:1.2;margin:28px 0 16px}h2{font-size:22px;line-height:1.3;margin:40px 0 8px}h3{font-size:17px;margin:26px 0 4px}
p,ul,ol{margin:0 0 14px}ul,ol{padding-left:22px}li{margin-bottom:8px}a{color:var(--accent)}a[aria-current]{color:var(--text);text-decoration:none;font-weight:600}
section+section{border-top:1px solid var(--line);margin-top:56px;padding-top:8px}
footer{color:var(--muted);font-size:14px;padding-top:32px;padding-bottom:48px}"""


def inline(text):
    text = html.escape(text, quote=False)
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', text)
    text = re.sub(r'[\w.]+@[\w.]+\.\w+', lambda m: f'<a href="mailto:{m[0]}">{m[0]}</a>', text)
    return re.sub(r'(?<![\w@.])www\.[\w.]+\w', lambda m: f'<a href="https://{m[0]}">{m[0]}</a>', text)


def convert(md):
    out = []
    for block in re.split(r'\n\s*\n', md.strip()):
        # A heading may be followed directly by its text.
        while m := re.match(r'(#{1,3}) (.+)(?:\n|$)', block):
            out.append(f'<h{len(m[1])}>{inline(m[2].replace(" (ENTWURF)", ""))}</h{len(m[1])}>')
            block = block[m.end():]
        lines = block.splitlines()
        if not lines or lines[0].startswith('>'):  # notes for us, not for the public page
            continue
        if lines[0].startswith('- '):
            out.append('<ul>' + ''.join(f'<li>{inline(l[2:])}</li>' for l in lines) + '</ul>')
        elif re.match(r'\d+\. ', lines[0]):
            out.append('<ol>' + ''.join(f'<li>{inline(l.split(". ", 1)[1])}</li>' for l in lines) + '</ol>')
        else:
            out.append('<p>' + '<br>'.join(map(inline, lines)) + '</p>')
    return '\n'.join(out)


def page(title, body, current):
    nav = ''.join(f'<a href="{slug}.html"{" aria-current=page" if slug == current else ""}>{de}</a>' for _, slug, de, _ in PAGES)
    return f"""<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Obliko</title>
<style>{CSS}</style>
</head>
<body>
<header><nav aria-label="Seiten">{nav}</nav></header>
<main>
{body}
</main>
<footer>Obliko · Julius Ertle, Villach</footer>
</body>
</html>
"""


OUT.mkdir(parents=True, exist_ok=True)
for source, slug, de, en in PAGES:
    german, english = ((ROOT / f'docs/legal/{source}{x}.md').read_text() for x in ('', '.en'))
    body = f"""<p><a href="#en" lang="en">English version</a></p>
<section id="de">
{convert(german)}
</section>
<section id="en" lang="en">
{convert(english)}
</section>"""
    (OUT / f'{slug}.html').write_text(page(de, body, slug))
links = ''.join(f'<li><a href="{slug}.html">{de}</a> · <a href="{slug}.html#en" lang="en">{en}</a></li>' for _, slug, de, en in PAGES)
(OUT / 'index.html').write_text(page('Hilfe und Rechtliches', f'<h1>Obliko</h1>\n<p>Jeden Tag eine Quest. Ab 18.</p>\n<ul>{links}</ul>', ''))
print('built', sorted(p.name for p in OUT.iterdir()))
