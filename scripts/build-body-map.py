"""Le corps entier des écrans « mois » et « choisir ses muscles » : un tracé par muscle (src/ui/body-map.json) et le dessin au trait (src/ui/body-lines.webp).
Usage : node scripts/build-body-parts.mjs <dossier> puis python3 scripts/build-body-map.py <dossier>   (pip install scikit-image pillow)
"""
import os, sys, json
import numpy as np
from PIL import Image
from skimage.measure import find_contours, approximate_polygon
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'build-body-parts.py')).read()
exec(src[:src.index("G={'back'")])  # mêmes photos, mêmes masques, mêmes traits que les filtres
TOP, BOTTOM = 84, 1184

def area(p):
    return abs(np.dot(p[:, 0], np.roll(p[:, 1], 1)) - np.dot(p[:, 1], np.roll(p[:, 0], 1))) / 2

def path(a, tol, least):
    out = ''
    for c in find_contours(np.pad(a, 2), 0.5):
        c = c - 2
        if area(c) < least: continue
        p = approximate_polygon(c, tol)[:-1]
        if len(p) < 3: continue
        out += 'M' + 'L'.join(f'{round(x)} {round(y - TOP)}' for y, x in p) + 'Z'
    return out

paths = {m: path(blur(mask[m], 1.5), 1.1, 160) for m in M}
json.dump({'box': [body.shape[1], BOTTOM - TOP], 'body': path(blur(body, 1), 1, 400), 'muscles': paths}, open(os.path.join(HERE, '../src/ui/body-map.json'), 'w'), separators=(',', ':'))
z = np.zeros(line.shape + (4,), 'uint8'); z[..., 3] = (line * 255 * .85).astype('uint8')
im = Image.fromarray(z, 'RGBA').crop((0, TOP, body.shape[1], BOTTOM))
im.resize((900, round(900 * im.height / im.width)), Image.LANCZOS).save(os.path.join(HERE, '../src/ui/body-lines.webp'), quality=40, alpha_quality=60, method=6)
