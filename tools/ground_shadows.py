"""Give each cut-out car a soft contact shadow, so it sits on the ground instead of floating.

Usage: python3 tools/ground_shadows.py [name ...]   (reads assets/cutouts, writes assets/cars; all cars when no name is given)
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent / 'assets'
for f in sorted((root / 'cutouts').glob('*.webp')):
    if 'wheel' in f.stem or (sys.argv[1:] and f.stem not in sys.argv[1:]): continue
    im = Image.open(f).convert('RGBA'); w, h = im.size
    a = np.array(im)[:, :, 3]
    cols = np.where((a > 140).sum(0) > 4)[0]
    low = np.array([np.where(a[:, x] > 140)[0].max() for x in cols])
    # Lower convex hull of the silhouette: the line where the tires meet the road.
    hull = []
    for x, y in zip(cols, low):
        while len(hull) > 1 and (hull[-1][0]-hull[-2][0])*(y-hull[-2][1]) - (hull[-1][1]-hull[-2][1])*(x-hull[-2][0]) >= 0: hull.pop()
        hull.append((x, y))
    ground = np.interp(cols, *zip(*hull))
    pad, side = int(h*.12), int(w*.05); W, H = w+2*side, h+pad
    tight = np.zeros((H, W), np.float32)
    span = cols[-1]-cols[0]
    for x, top, g in zip(cols, low, ground):
        edge = min(1, (x-cols[0])/(span*.06), (cols[-1]-x)/(span*.06))
        tight[max(0, top-int(h*.05)):int(g + h*.008), x+side] = edge
    t = Image.fromarray((tight*255).astype('uint8'))
    near = np.array(t.filter(ImageFilter.GaussianBlur(h*.012)), np.float32)/255
    far = np.array(t.filter(ImageFilter.GaussianBlur(h*.045)), np.float32)/255
    far = np.roll(far, int(h*.012), 0)
    sh = 1-(1-near*.86)*(1-far*.5)
    base = Image.new('RGBA', (W, H)); base.putalpha(Image.fromarray((np.clip(sh, 0, 1)*255).astype('uint8')))
    base.alpha_composite(im, (side, 0))
    base.save(root / 'cars' / f.name, quality=84, method=6); print(f.name, base.size)
