// Procedural alloy wheels. Outer radius is 1, the axle runs along z, the face points to +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
// Piecewise curve through [t, value] stops, eased between them.
const curve = stops => t => {
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
    const [a, b] = [stops[i - 1], stops[i]];
    return lerp(a[1], b[1], ease((t - a[0]) / (b[0] - a[0])));
  }
  return stops.at(-1)[1];
};

// Rounds the corners of a closed profile so edges catch light.
const chaikin = (pts, n) => {
  for (; n--;) pts = pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return [[lerp(p[0], q[0], .22), lerp(p[1], q[1], .22)], [lerp(p[0], q[0], .78), lerp(p[1], q[1], .78)]];
  });
  return pts;
};
const lathe = (pts, round = 3, seg = 160) => {
  const p = chaikin(pts, round).reverse(); p.push(p[0]);
  const g = new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), seg);
  return g.rotateX(Math.PI / 2).toNonIndexed();
};

// Sweeps a soft-edged bar along a path in polar coordinates.
const bar = ({ r0, r1, a0, da = 0, width, depth, face, steps = 36, sides = 32, square = 7, turn = ease }) => {
  const pos = [], idx = [], at = t => {
    const r = lerp(r0, r1, t), a = a0 + da * turn(t);
    return [r * Math.cos(a), r * Math.sin(a), r];
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, [x, y, r] = at(t), [x2, y2] = at(Math.min(1, t + .01)), [x1, y1] = at(Math.max(0, t - .01));
    const l = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / l, ny = (x2 - x1) / l, w = width(t) / 2, d = depth(t) / 2;
    for (let j = 0; j < sides; j++) {
      const u = j / sides * TAU, c = Math.cos(u), s = Math.sin(u), e = 2 / square;
      const taper = s < 0 ? .72 : 1;
      const sx = Math.sign(c) * Math.abs(c) ** e * w * taper, sz = Math.sign(s) * Math.abs(s) ** e * d;
      pos.push(x + nx * sx, y + ny * sx, face(r) - d + sz);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g.toNonIndexed();
};

const hub = (r, z, depth, lugs = 5, flat = 0) => {
  const s = new THREE.Shape();
  if (flat) for (let i = 0; i <= 120; i++) {
    const a = i / 120 * TAU, k = r * (1 + flat * Math.cos(a * lugs)); s[i ? 'lineTo' : 'moveTo'](k * Math.cos(a), k * Math.sin(a));
  } else s.absarc(0, 0, r, 0, TAU);
  const hole = (x, y, q) => { const h = new THREE.Path(); h.absarc(x, y, q, 0, TAU, true); s.holes.push(h); };
  hole(0, 0, .085);
  for (let i = 0; i < lugs; i++) { const a = (i + .5) / lugs * TAU; hole(.158 * Math.cos(a), .158 * Math.sin(a), .03); }
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - .03, bevelThickness: .015, bevelSize: .012, bevelSegments: 4, curveSegments: 48 });
  return g.translate(0, 0, z - depth + .015);
};

const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU + Math.PI / 2)).flat();

// hubZ: how far the center sits back from the lip. rimZ: where the spokes meet the rim.
// A flat face with round windows cut through it, like an old telephone dial.
const plate = (n, z, depth, at, hole) => {
  const s = new THREE.Shape(); s.absarc(0, 0, .872, 0, TAU);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.PI / 2, h = new THREE.Path(); h.absarc(at * Math.cos(a), at * Math.sin(a), hole, 0, TAU, true); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: depth - .05, bevelThickness: .025, bevelSize: .022, bevelSegments: 6, curveSegments: 72 }).translate(0, 0, z - depth + .025);
};

export const STYLES = {
  mesh: { hubZ: .1, rimZ: .24, spokes: face => ring(10, a => [
    bar({ r0: .16, r1: .6, a0: a, width: curve([[0, .1], [.55, .07], [.8, .078], [1, .02]]), depth: () => .15, face }),
    ...[-1, 1].map(s => bar({ r0: .47, r1: .87, a0: a, da: s * .165, width: curve([[0, .062], [.6, .05], [1, .075]]), depth: () => .12, face })),
  ]) },
  split: { hubZ: .08, rimZ: .25, spokes: face => ring(8, a => [-1, 1].map(s =>
    bar({ r0: .16, r1: .87, a0: a + s * .1, da: s * .055, width: curve([[0, .085], [.45, .062], [1, .085]]), depth: curve([[0, .2], [1, .12]]), face }))) },
  five: { hubZ: .12, rimZ: .2, flat: .05, spokes: face => ring(5, a => [
    bar({ r0: .1, r1: .88, a0: a, width: curve([[0, .32], [.42, .17], [.75, .17], [1, .3]]), depth: curve([[0, .22], [1, .13]]), face, square: 5 }),
  ]) },
  six: { hubZ: .02, rimZ: .06, spokes: face => ring(6, a => [
    bar({ r0: .1, r1: .88, a0: a, width: curve([[0, .24], [.4, .155], [.72, .165], [1, .31]]), depth: () => .17, face, square: 9 }),
  ]) },
  ten: { hubZ: .06, rimZ: .26, spokes: face => ring(10, a => [
    bar({ r0: .15, r1: .88, a0: a, width: curve([[0, .1], [.5, .085], [1, .125]]), depth: curve([[0, .2], [1, .12]]), face, square: 8 }),
  ]) },
  twist: { hubZ: .1, rimZ: .24, spokes: face => ring(9, a => [
    bar({ r0: .14, r1: .88, a0: a, da: -.62, width: curve([[0, .13], [.45, .1], [1, .19]]), depth: curve([[0, .2], [1, .12]]), face, square: 5 }),
  ]) },
  weave: { hubZ: .12, rimZ: .22, spokes: face => ring(16, a => [-1, 1].map(s =>
    bar({ r0: .2, r1: .875, a0: a, da: s * TAU / 16, width: curve([[0, .05], [.4, .04], [1, .046]]), depth: () => .11, face, sides: 20, turn: t => Math.max(0, (t - .2) / .8) ** 1.2 }))) },
  three: { hubZ: .12, rimZ: .2, spokes: face => ring(3, a => [
    bar({ r0: .06, r1: .88, a0: a, width: curve([[0, .46], [.42, .29], [.7, .34], [1, .66]]), depth: curve([[0, .22], [1, .14]]), face, square: 7 }),
  ]) },
  dial: { hubZ: .2, rimZ: .2, spokes: () => [plate(5, .2, .13, .565, .25)] },
};

export function buildWheel(name) {
  const { hubZ, rimZ, spokes, flat } = STYLES[name];
  const face = r => lerp(hubZ, rimZ, Math.max(0, Math.min(1, (r - .22) / .64)) ** 1.7);
  const seat = rimZ - .01;
  const body = mergeGeometries([
    ...spokes(face), hub(.235, hubZ + .012, .2, 5, flat),
    lathe([[.835, seat - .13], [.838, seat - .02], [.85, seat + .004], [.885, seat + .006], [.9, seat - .01], [.9, -.1], [.935, -.24], [.94, -.55], [1, -.57], [1, -.6], [.97, -.605], [.905, -.56], [.89, -.24], [.835, -.12]]),
  ].map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
  const lip = lathe([[.875, seat - .03], [.885, seat + .012], [.9, .3], [.93, .325], [.972, .34], [1, .345], [1.004, .325], [.99, .3], [.95, .285], [.945, .1], [.9, .06], [.88, .06]]);
  lip.deleteAttribute('uv');
  return { body, lip, capZ: hubZ + .012 };
}

export const tireGeometry = () => {
  const p = [[.955, .27], [1.0, .335], [1.06, .375], [1.14, .385], [1.2, .36], [1.225, .32]];
  for (let z = .26; z > -.52; z -= .13) p.push([1.232, z + .02], [1.232, z - .035], [1.212, z - .045], [1.212, z - .065]);
  p.push([1.225, -.57], [1.2, -.62], [1.14, -.645], [1.06, -.635], [1.0, -.6], [.955, -.53]);
  return lathe(p, 2, 180);
};
