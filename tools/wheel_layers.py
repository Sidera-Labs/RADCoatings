"""Split each car photo into a base with neutral wheels and a grey, shaded wheel layer that the page tints.

Usage: python3 tools/wheel_layers.py [name ...]   (reads assets/cars, writes assets/try; all cars when no name is given)
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parent.parent / 'assets'
# car: hue range in degrees, lowest saturation and brightness that count as paint, then ellipses (cx, cy, rx, ry)
CARS = {
    'audi-lime':    ((48, 105), .34, .16, [(667, 558, 134, 162), (103, 368, 40, 94)]),
    'bmw-x5-pink':  ((318, 366), .30, .22, [(640, 699, 134, 146), (118, 405, 42, 92), (915, 724, 46, 40)]),
    'porsche-gold': ((21, 56), .20, .27, [(780, 537, 134, 146), (1399, 342, 56, 102)]),
}
wanted = lambda name: not sys.argv[1:] or name in sys.argv[1:]
step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)

for name, ((h0, h1), smin, vmin, spots) in CARS.items():
    if not wanted(name): continue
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

# The M3's bronze spokes sit in front of near-black gaps, so the whole wheel face can be tinted: black stays black.
# Only the brake parts and the hub cap, which are wide neutral areas, are left out.
def m3():
    im = Image.open(root / 'cars' / 'm3-bronze.webp').convert('RGBA'); k = 4
    a = np.asarray(im).astype(float) / 255; rgb = a[..., :3]; mx, mn = rgb.max(2), rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1e-6)
    zone = np.zeros(mx.shape)
    for cx, cy, rx, ry, deg in [(849.5, 443, 116.5, 170, -2), (1432, 387, 24.5, 79, 3)]:
        e = Image.new('L', (im.width * k // 2, im.height * k // 2), 0); ImageDraw.Draw(e).ellipse([(cx - rx) * 2, (cy - ry) * 2, (cx + rx) * 2, (cy + ry) * 2], fill=255)
        zone = np.maximum(zone, np.asarray(e.rotate(deg, center=(cx * 2, cy * 2)).filter(ImageFilter.GaussianBlur(1.6)).resize(im.size, Image.LANCZOS)) / 255)
    pic = lambda m: Image.fromarray((m * 255).astype('uint8')); arr = lambda i: np.asarray(i) / 255
    brake = arr(pic((sat < .33) & (mx > .24)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(1.2)))
    hub = Image.new('L', im.size, 0); ImageDraw.Draw(hub).ellipse([809, 412, 846, 460], fill=255); brake = np.maximum(brake, arr(hub.filter(ImageFilter.GaussianBlur(1))))
    yy, xx = np.mgrid[:im.height, :im.width]; brake *= ((xx - 849) / 92) ** 2 + ((yy - 443) / 136) ** 2 < 1  # never on the rim itself
    alpha = zone * (1 - brake) * a[..., 3]; lum = rgb @ [.4, .45, .15]
    soft = arr(pic(np.clip(lum, 0, 1)).filter(ImageFilter.MedianFilter(3))); lum = lum * .4 + soft * .6
    mid = np.median(lum[(alpha > .8) & (sat > .5) & (mx > .3)]); shade = np.clip(.58 * (lum / mid) ** 1.05, 0, 1)
    Image.fromarray((np.dstack([shade] * 3 + [alpha]) * 255).round().astype('uint8')).save(root / 'try' / 'm3-bronze-wheels.webp', quality=90, method=6)
    im.save(root / 'try' / 'm3-bronze.webp', quality=86, method=6); print('m3-bronze', im.size, round(float((alpha > .5).mean()), 3))

if wanted('m3-bronze'): m3()

# These cars came in with black wheels, where color can't tell metal from shadow. Their grey layers were made by
# tracing each rim, leaving out brakes, hub caps and the road, and lifting the black metal so it holds a light powder.
# They're kept next to the cut-outs; here they only get the same margins as the car with its ground shadow.
for name in ('lexus-lc', 'mercedes-sl', 'audi-sq5', 'bmw-m3-sedan', 'ford-expedition'):
    if not wanted(name): continue
    car = Image.open(root / 'cars' / f'{name}.webp').convert('RGBA'); w = Image.open(root / 'cutouts' / f'{name}-wheels.webp').convert('RGBA')
    layer = Image.new('RGBA', car.size); layer.paste(w, ((car.width - w.width) // 2, 0))
    layer.save(root / 'try' / f'{name}-wheels.webp', quality=88, method=6); car.save(root / 'try' / f'{name}.webp', quality=86, method=6); print(name, car.size)
