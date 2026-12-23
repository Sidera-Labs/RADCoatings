"""Split each car photo into a base with neutral wheels and a grey, shaded wheel layer that the page tints.

Usage: python3 tools/wheel_layers.py   (reads assets/cars, writes assets/try)
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parent.parent / 'assets'
# car: hue range in degrees, lowest saturation and brightness that count as paint, then ellipses (cx, cy, rx, ry)
CARS = {
    'audi-lime':    ((48, 105), .34, .16, [(667, 558, 134, 162), (103, 368, 40, 94)]),
    'bmw-x5-pink':  ((318, 366), .30, .22, [(640, 699, 134, 146), (118, 405, 42, 92), (915, 724, 46, 40)]),
    'porsche-gold': ((21, 56), .20, .27, [(780, 537, 134, 146), (1399, 342, 56, 102)]),
}
step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)

for name, ((h0, h1), smin, vmin, spots) in CARS.items():
    im = Image.open(root / 'cars' / f'{name}.webp').convert('RGBA')
    a = np.asarray(im).astype(float) / 255; rgb = a[..., :3]
    mx, mn = rgb.max(2), rgb.min(2); d = mx - mn; sat = d / np.maximum(mx, 1e-6)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; dd = np.maximum(d, 1e-6)
    hue = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
    hue = np.where(hue < h1 - 360, hue + 360, hue)
    zone = Image.new('L', im.size, 0); dr = ImageDraw.Draw(zone)
    for cx, cy, rx, ry in spots: dr.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    zone = np.asarray(zone.filter(ImageFilter.GaussianBlur(1.5))) / 255
    if name == 'porsche-gold': zone[:505, :706] = 0  # the side marker light sits inside the wheel's circle
    near = np.minimum(step(hue, h0 - 8, h0 + 3), 1 - step(hue, h1 - 3, h1 + 8))
    paint = near * step(sat, smin * .55, smin * 1.15) * step(mx, vmin * .5, vmin * 1.1) * zone
    # Glints on the paint are nearly white, so take in small bright gaps the paint surrounds.
    grown = np.asarray(Image.fromarray((paint * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(.6))) / 255
    alpha = np.maximum(paint, grown * step(mx, .5, .75)) * a[..., 3]
    lum = rgb @ [.35, .5, .15] if name != 'bmw-x5-pink' else rgb @ [.6, .25, .15]
    mid = np.median(lum[alpha > .8]); shade = np.clip(.55 * (lum / mid) ** .95, 0, 1)
    w = (np.dstack([shade] * 3 + [alpha]) * 255).round().astype('uint8')
    Image.fromarray(w).save(root / 'try' / f'{name}-wheels.webp', quality=88, method=6)
    # Base: drain the old color from anything near the paint, including its spill on tire and brake.
    spill = np.asarray(Image.fromarray((alpha * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))) / 255
    k = (np.maximum(spill * near, alpha) * zone)[..., None]
    grey = (rgb.mean(2) * .8)[..., None]
    base = np.dstack([rgb * (1 - k) + grey * k, a[..., 3]])
    Image.fromarray((base * 255).round().astype('uint8')).save(root / 'try' / f'{name}.webp', quality=86, method=6)
    print(name, im.size, round(float((alpha > .5).mean()), 3), [p.stat().st_size // 1024 for p in sorted((root / 'try').glob(name + '*'))])
