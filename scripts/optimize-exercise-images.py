#!/usr/bin/env python3
"""PNG bruts (assets-src/exercises) -> petits WebP carrés embarqués (public/exercises) + manifeste.

Usage : python3 -I scripts/optimize-exercise-images.py
Taille cible : 512 px, qualité 80 (~20-40 Ko par image).
Le fond sort du générateur légèrement grisé et variable d'une image à l'autre : on le remplace par la
couleur exacte de l'application (#F3F3F1) en remplissant depuis les bords (le contour sombre du
mannequin empêche le remplissage d'entrer dans le corps).
"""
import json, os, sys
from collections import deque
from PIL import Image, ImageDraw
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'assets-src', 'exercises')
DST = os.path.join(ROOT, 'public', 'exercises')
SIZE = 512
BG = (243, 243, 241)  # #F3F3F1
MARK = (255, 0, 255)  # couleur repère temporaire
THRESH = 30           # écart max (somme des 3 canaux) au fond pour être considéré comme fond


def border_colour(img):
    """Couleur médiane du pourtour de l'image = fond d'origine du générateur."""
    a = np.asarray(img)
    edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    return tuple(int(v) for v in np.median(edge, axis=0))


def fill_pockets(img, back, min_area=0.004, tol=10):
    """Remplit aussi les poches de fond enfermées dans l'équipement (entre câble et montant par exemple)."""
    a = np.asarray(img).astype(int)
    h, w, _ = a.shape
    cand = (np.abs(a - np.array(back)).sum(axis=2) <= tol)
    seen = np.zeros((h, w), bool)
    out = np.asarray(img).copy()
    filled = 0
    for y0, x0 in zip(*np.nonzero(cand)):
        if seen[y0, x0]:
            continue
        comp, q = [], deque([(y0, x0)])
        seen[y0, x0] = True
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) >= min_area * h * w:
            for y, x in comp:
                out[y, x] = BG
            filled += len(comp)
    return Image.fromarray(out), filled / (h * w)


def normalise_background(img):
    """Remplit le fond connecté aux bords avec BG ; renvoie la part de pixels remplis (0 à 1)."""
    w, h = img.size
    px = img.load()
    seeds = []
    for i in range(0, w, max(1, w // 16)):
        seeds += [(i, 0), (i, h - 1)]
    for j in range(0, h, max(1, h // 16)):
        seeds += [(0, j), (w - 1, j)]
    for xy in seeds:
        if px[xy] == MARK:
            continue
        # n'amorce que sur un pixel clair : un équipement qui touche le bord reste intact
        if sum(px[xy]) < 3 * 190:
            continue
        # couleur repère très éloignée de tout : PIL ne remplit pas si la cible est proche du fond d'origine
        ImageDraw.floodfill(img, xy, MARK, thresh=THRESH)
    filled = 0
    for y in range(h):
        for x in range(w):
            if px[x, y] == MARK:
                px[x, y] = BG
                filled += 1
    return filled / (w * h)


os.makedirs(DST, exist_ok=True)
MANIFEST = os.path.join(DST, 'manifest.json')
only = None
if '--only' in sys.argv:  # --only a,b : ne retraite que ces images, garde le reste du manifeste
    only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
manifest = json.load(open(MANIFEST)) if only and os.path.exists(MANIFEST) else {}
for name in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
    if not name.endswith('.png'):
        continue
    slug = name[:-4]
    if only is not None and slug not in only:
        continue
    img = Image.open(os.path.join(SRC, name)).convert('RGB')
    back = border_colour(img)
    ratio = normalise_background(img)
    img, pockets = fill_pockets(img, back)
    ratio += pockets
    if ratio < 0.35 or ratio > 0.97:
        print(f'ATTENTION {slug}: fond remplacé sur {ratio:.0%} de l image (à vérifier)', file=sys.stderr)
    w, h = img.size
    side = min(w, h)  # recadrage carré centré
    img = img.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2)).resize((SIZE, SIZE), Image.LANCZOS)
    out = os.path.join(DST, slug + '.webp')
    img.save(out, 'WEBP', quality=80, method=6)
    manifest[slug] = {'file': slug + '.webp', 'bytes': os.path.getsize(out)}
with open(MANIFEST, 'w') as f:
    json.dump(manifest, f, indent=1, sort_keys=True)
total = sum(v['bytes'] for v in manifest.values())
print(f'{len(manifest)} images, {total // 1024} Ko au total', file=sys.stderr)
