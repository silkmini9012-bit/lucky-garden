#!/usr/bin/env python3
"""Build the single-file game (dist/index.html) with CSS/JS/title art inlined."""
import base64, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()

html = read('src/template.html')
html = html.replace('/*__CSS__*/', read('src/style.css'))
html = html.replace('/*__ENGINE__*/', read('src/engine.js'))
html = html.replace('/*__AUDIO__*/', read('src/audio.js'))
html = html.replace('/*__UI__*/', read('src/ui.js'))

art = open(os.path.join(ROOT, 'assets/title.jpg'), 'rb').read()
b64 = base64.b64encode(art).decode('ascii')
css = 'assets/title.jpg'
# replace the CSS url with an inline data uri
html = html.replace('url("assets/title.jpg")', 'url("data:image/jpeg;base64,' + b64 + '")')

# remove the separate art reference note and any dev-only tags
out = os.path.join(ROOT, 'dist')
os.makedirs(out, exist_ok=True)
path = os.path.join(out, 'index.html')
root_path = os.path.join(ROOT, 'index.html')
with open(path, 'w', encoding='utf-8') as f:
    f.write(html)
with open(root_path, 'w', encoding='utf-8') as f:
    f.write(html)
print('built', path, 'and root index.html', len(html), 'chars')
