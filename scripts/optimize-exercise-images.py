#!/usr/bin/env python3
"""PNG bruts (assets-src/exercises) -> petits WebP carrés embarqués (public/exercises) + manifeste.

Usage : python3 -I scripts/optimize-exercise-images.py
Taille cible : 512 px, qualité 80 (~20-40 Ko par image).
"""
import json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'assets-src', 'exercises')
DST = os.path.join(ROOT, 'public', 'exercises')
SIZE = 512

os.makedirs(DST, exist_ok=True)
manifest = {}
for name in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
    if not name.endswith('.png'):
        continue
    slug = name[:-4]
    img = Image.open(os.path.join(SRC, name)).convert('RGB')
    w, h = img.size
    side = min(w, h)  # recadrage carré centré
    img = img.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2)).resize((SIZE, SIZE), Image.LANCZOS)
    out = os.path.join(DST, slug + '.webp')
    img.save(out, 'WEBP', quality=80, method=6)
    manifest[slug] = {'file': slug + '.webp', 'bytes': os.path.getsize(out)}
with open(os.path.join(DST, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=1, sort_keys=True)
total = sum(v['bytes'] for v in manifest.values())
print(f'{len(manifest)} images, {total // 1024} Ko au total', file=sys.stderr)
