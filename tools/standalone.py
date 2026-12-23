"""Pack each sample into one self-contained HTML file (fonts still load from Google).

Usage: python3 tools/standalone.py OUTPUT_DIR
"""
import base64, mimetypes, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
mimetypes.add_type('image/webp', '.webp')

def data(p):
    return f'data:{mimetypes.guess_type(p.name)[0]};base64,{base64.b64encode(p.read_bytes()).decode()}'

for page in sorted(root.glob('[1-4]-*/index.html')):
    html = page.read_text()
    html = re.sub(r'<script src="\.\./(assets/[^"]+)"></script>',
                  lambda m: '<script>' + (root / m[1]).read_text() + '</script>', html)
    # Paths written out in full, in markup.
    html = re.sub(r'\.\./(assets/[\w./-]+\.(?:webp|jpg|mp4))', lambda m: data(root / m[1]), html)
    # Paths assembled in script, such as `../assets/photos/${f}.webp`.
    used = {}
    for folder in re.findall(r'\.\./assets/(\w+)/\$\{', html):
        used[folder] = {p.stem: data(p) for p in (root / 'assets' / folder).glob('*.webp') if f"'{p.stem}'" in html}
    html = re.sub(r'\.\./assets/(\w+)/\$\{([^}]+)\}\.webp', r"${PACK.\1[\2]}", html)
    if used:
        import json
        html = html.replace('</head>', f'<script>const PACK={json.dumps(used)}</script>\n</head>', 1)
    assert '../assets' not in html, re.findall(r'.{30}\.\./assets.{40}', html)
    f = out / f'{page.parent.name}.html'
    f.write_text(html)
    print(f.name, f'{f.stat().st_size / 1e6:.1f} MB')
