"""Redraw the RÄD logo as a vector: python3 tools/trace_logo.py ORIGINAL.png  (writes assets/logo.svg)

ORIGINAL is the 2000 px logo from radcoatingsaz.com. Needs numpy and opencv-python-headless.
"""
import sys
from pathlib import Path
import cv2
import numpy as np

im = cv2.cvtColor(cv2.imread(sys.argv[1]), cv2.COLOR_BGR2RGB).astype(np.float32)
im = im[60:-60, 60:-60]  # leave the white border out
K, peak = 6, im.max(2)
# COATINGS is one even line with round ends, so it is drawn, not traced. Measured from the original, from the logo's top left.
WORD = ('M131.8 722A73.9 76.6 0 1 0 131.8 828.2M245.6 774a73.9 75.7 0 1 0 147.8 0a73.9 75.7 0 1 0 -147.8 0M506.6 849.7L567.2 698.3L627.8 849.7'
        'M742.5 697.6H864.1M803.3 697.6V849.5M977.5 698.3V849.7M1090.7 849.7V698.3L1208.6 849.7V698.3'
        'M1448.6 721A73.9 75.7 0 1 0 1448.6 827V773.5H1379.5M1651.5 698.3H1599.8a37.9 37.85 0 0 0 0 75.7H1623a37.9 37.85 0 0 1 0 75.7H1562.6')
rows = np.nonzero((peak > 110).sum(1) > 30)[0]
bands = [b for b in np.split(rows, np.nonzero(np.diff(rows) > 4)[0] + 1) if len(b) > 12]


def outline(cover):
    """Polygons around everything more than half covered, in source pixels, with curves smoothed and corners kept."""
    big = cv2.resize(cover, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
    found, _ = cv2.findContours((big > .5).astype('uint8'), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in found:
        if cv2.contourArea(c) < 40 * K * K:
            continue
        p = cv2.approxPolyDP(c, .2 * K, True)[:, 0].astype(float)
        p = (p + .5) / K
        q, n, d = p, len(p), ''
        a, b = q - np.roll(q, 1, 0), np.roll(q, -1, 0) - q
        la, lb = np.hypot(*a.T), np.hypot(*b.T)
        turn = np.degrees(np.arccos(np.clip((a * b).sum(1) / (la * lb), -1, 1)))
        soft = (turn < 32) & (la < 70) & (lb < 70)
        f = lambda v: f'{v[0]:.1f} {v[1]:.1f}'
        for i in range(n):
            before, after = (q[i - 1] + q[i]) / 2, (q[i] + q[(i + 1) % n]) / 2
            d += ('M' if i == 0 else 'L') + (f'{f(before)}Q{f(q[i])} {f(after)}' if soft[i] else f(q[i]))
        out.append(d + 'Z')
    return ''.join(out)


stops, parts = [], []
for b in bands:
    y0, y1 = b[0] - 3, b[-1] + 4
    cut = im[y0:y1]
    if len(b) > 100:  # COATINGS
        continue
    solid = {}
    for y in range(4, len(cut) - 4):  # the stripe's own color, line by line
        line = cut[y][cut[y].max(1) > .85 * cut[y].max()]
        solid[y] = np.median(line, 0)
    ys = sorted(solid)
    fill = np.array([solid[min(max(y, ys[0]), ys[-1])] for y in range(len(cut))])
    parts.append((y0, outline((cut * fill[:, None]).sum(2) / (fill ** 2).sum(1)[:, None])))
    stops += [(y0 + y, solid[y]) for y in (ys[0], ys[len(ys) // 2], ys[-1])]

x = np.nonzero((peak > 110).any(0))[0]
top, end, left, right = bands[0][0], bands[-1][-1] + 1, x[0], x[-1] + 1
h = end - top
grad = ''.join(f'<stop offset="{(y - top) / h:.4f}" stop-color="#{"".join(f"{int(round(v)):02x}" for v in c)}"/>' for y, c in stops)
body = ''.join(f'<path transform="translate({-left} {y - top})" fill="url(#rad{i})" d="{d}"/>' for i, (y, d) in enumerate(parts))
# Each stripe is moved into place, so its gradient has to be shifted back by the same amount.
defs = f'<linearGradient id="rad" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="{h}">{grad}</linearGradient>' + ''.join(
    f'<linearGradient id="rad{i}" href="#rad" gradientTransform="translate(0 {top - y})"/>' for i, (y, _) in enumerate(parts))
body += f'<path d="{WORD}" fill="none" stroke="#fff" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>'
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {right - left} {h}"><defs>{defs}</defs>{body}</svg>'
out = Path(__file__).resolve().parent.parent / 'assets' / 'logo.svg'
out.write_text(svg)
print(len(parts), 'stripes', right - left, 'x', h, len(svg) // 1024, 'KB')
