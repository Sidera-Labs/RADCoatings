// Page script for sample 3: scroll drives you down a desert Autobahn past finished cars, then to the exit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import logo from '../assets/logo.webp';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BLUE = '#005b8c', YELLOW = '#f7b500', HAZE = '#efdcc3', FONT = '"Barlow Semi Condensed", sans-serif';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

const drive = $('.drive'), cars = $$('.cars li').map(li => ({ img: $('img', li), name: li.dataset.name, color: li.dataset.color, hex: li.dataset.hex, side: +li.dataset.side, w: +li.dataset.w || 4.9 }));
const GAP = 30, FIRST = 44, BACK = 8.6, carZ = i => -(FIRST + i * GAP), endZ = carZ(cars.length - 1) - 52;
const stops = [0, ...cars.map((_, i) => carZ(i) + BACK), endZ + 15, endZ - 30];
// The exit: a ramp that leaves the road just past the last gantry and bends right.
const RAMP = new THREE.CatmullRomCurve3([[5.3, 14], [5.9, -6], [9.6, -26], [18, -46], [32, -64], [52, -78]].map(([x, z]) => new THREE.Vector3(x, 0, endZ + z)));

function start() {
  const canvas = $('.drive canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(HAZE, 30, 175);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 900);
  scene.add(new THREE.HemisphereLight('#dcecff', '#c99b6a', 2.1));
  const sky = scene.children.at(-1), sun = new THREE.DirectionalLight('#fff1d6', 2.2); sun.position.set(-6, 9, 7); scene.add(sun);
  const LEN = -endZ + 260;

  const paper = (w, h, draw) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const speckle = (x, w, h, n, lo, hi, a) => { for (let i = 0; i < n; i++) { const v = lerp(lo, hi, rnd()) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3); } };

  // Road: 14 m wide, one 12 m tile repeated.
  const road = paper(1024, 1024, (x, w, h) => {
    x.fillStyle = '#6d6b69'; x.fillRect(0, 0, w, h);
    for (const c of [2, 6, 10]) for (const o of [-.75, .75]) { const g = (c + 1 + o) / 14 * w; x.fillStyle = 'rgba(40,38,36,.1)'; x.fillRect(g - 24, 0, 48, h); }
    speckle(x, w, h, 26000, 40, 175, .28);
    x.fillStyle = '#f4f1ea'; const m = w / 14;
    x.fillRect(.35 * m, 0, .24 * m, h); x.fillRect(13.41 * m, 0, .24 * m, h);
    for (const l of [3.7, 10.3]) x.fillRect((l - .08) * m, 0, .16 * m, h / 2); x.fillRect(6.92 * m, 0, .16 * m, h / 2);
  });
  road.wrapT = THREE.RepeatWrapping; road.repeat.set(1, LEN / 12);
  const flat = (w, tex, y, extra) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, LEN).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, ...extra })); m.position.set(0, y, -LEN / 2 + 40); scene.add(m); return m; };
  const tinted = [], roadMesh = flat(14, road, .02); tinted.push([roadMesh.material, '#e2b7b0']);
  const sand = paper(512, 512, (x, w, h) => { x.fillStyle = '#cfa274'; x.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { x.fillStyle = ['rgba(150,104,64,.22)', 'rgba(240,206,160,.3)', 'rgba(120,96,60,.16)'][i % 3]; const s = 1 + rnd() * 5; x.fillRect(rnd() * w, rnd() * h, s, s * .6); } });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(44, LEN / 9); tinted.push([flat(400, sand, -.02).material, '#e8a08a']);
  { // ramp surface with its edge lines
    const N = 60, pos = [], uv = [], ix = [], p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { RAMP.getPointAt(i / N, p); RAMP.getTangentAt(i / N, t); for (const s of [-1, 1]) { pos.push(p.x - t.z * s * 2.4, .03, p.z + t.x * s * 2.4); uv.push((s + 1) / 2, i / N * 16); } if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const tex = paper(256, 256, (x, w, h) => { x.fillStyle = '#6d6b69'; x.fillRect(0, 0, w, h); speckle(x, w, h, 2600, 40, 175, .28); x.fillStyle = '#f4f1ea'; x.fillRect(6, 0, 12, h); x.fillRect(w - 18, 0, 12, h); }); tex.wrapT = THREE.RepeatWrapping;
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); tinted.push([m.material, '#e2b7b0']);
  }
  const clear = (x, z) => x < 7 || z > endZ + 16 || z < endZ - 90; // keep the ramp free of posts and plants

  // Roadside: guard rail, posts, reflector posts, cactus, scrub.
  const steel = new THREE.MeshLambertMaterial({ color: '#c3c8ca' }), box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  for (const s of [-1, 1]) { const L = s > 0 ? 24 - endZ : LEN, g = mergeGeometries([box(.05, .13, L, s * 8.1, .72, 0), box(.09, .06, L, s * 8.08, .63, 0), box(.05, .13, L, s * 8.1, .54, 0)]); const m = new THREE.Mesh(g, steel); m.position.z = -L / 2 + 40; scene.add(m); }
  const many = (geo, mat, all) => { const list = all.filter(p => clear(p[0], p[2])); const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.y = p[4] || 0; o.scale.setScalar(p[3] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; scene.add(m); };
  const along = (step, f) => { const o = []; for (let z = 20; z > -LEN + 60; z -= step) o.push(...f(z)); return o; };
  many(box(.09, .8, .09, 0, .4, 0), steel, along(4, z => [[-8.2, 0, z], [8.2, 0, z]]));
  const post = paper(64, 256, (x, w, h) => { x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h); x.fillStyle = '#161616'; x.beginPath(); x.moveTo(0, 52); x.lineTo(w, 30); x.lineTo(w, 92); x.lineTo(0, 114); x.fill(); x.fillStyle = '#e9e5d6'; x.fillRect(22, 56, 20, 34); });
  many(box(.15, 1.05, .1, 0, .52, 0), new THREE.MeshLambertMaterial({ map: post }), along(12, z => [[-7.45, 0, z - 3], [7.45, 0, z - 3]]));
  const limb = (r, l, x, y, rz) => { const g = new THREE.CapsuleGeometry(r, l, 6, 14); g.rotateZ(rz || 0); return g.translate(x, y, 0); };
  const cactus = mergeGeometries([limb(.3, 4.2, 0, 2.3), limb(.2, .8, .62, 2.2, Math.PI / 2), limb(.2, 1.4, 1.05, 2.95), limb(.18, .6, -.55, 2.9, Math.PI / 2), limb(.18, .9, -.9, 3.4)]);
  const off = (z, a, b) => (rnd() < .5 ? -1 : 1) * lerp(a, b, rnd());
  many(cactus, new THREE.MeshLambertMaterial({ color: '#61733f' }), along(9, z => rnd() < .72 ? [[off(z, 12, 46), -.1, z, .7 + rnd() * .7, rnd() * 3]] : []));
  many(new THREE.IcosahedronGeometry(.7, 1).scale(1, .62, 1).translate(0, .25, 0), new THREE.MeshLambertMaterial({ color: '#94894f', flatShading: true }), along(1.6, z => [[off(z, 9.6, 50), 0, z, .35 + rnd() * .9, rnd() * 3]]));

  // Mountains travel with the camera so they stay on the horizon.
  const far = new THREE.Group(); scene.add(far);
  [[560, 74, '#d9b7a2', 5, 0], [430, 46, '#c98f73', 9, 3], [330, 21, '#b97b58', 14, 8]].forEach(([d, h, c, n, o]) => {
    const s = new THREE.Shape(), W = 2700, at = u => { const p = u * n * 3 + o; return (.5 + .5 * Math.sin(p * 1.7 + Math.sin(p * .6))) * .55 + Math.abs(Math.sin(p * 2.3 + 1)) * .22 + Math.abs(Math.sin(p * 9.1)) * .07 + Math.abs(Math.sin(p * 23)) * .03; };
    s.moveTo(-W / 2, -9); for (let i = 0; i <= 780; i++) s.lineTo(-W / 2 + W * i / 780, h * at(i / 780)); s.lineTo(W / 2, -9);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: c, fog: false })); m.position.z = -d; far.add(m); tinted.push([m.material, ['#b98096', '#93566f', '#6e3b52'][-(d - 560) / 115 | 0] ?? '#6e3b52', c]);
  });

  const disc = new THREE.Mesh(new THREE.CircleGeometry(46, 64), new THREE.MeshBasicMaterial({ color: '#fff3c8', fog: false, transparent: true })); disc.position.set(-70, 200, -620); far.add(disc);

  // Dusk falls over the length of the drive.
  const C = (a, b) => [new THREE.Color(a), new THREE.Color(b)], mixC = ([a, b], t, o = new THREE.Color()) => o.copy(a).lerp(b, t), css = c => '#' + c.getHexString();
  const SKY = [C('#4f9fd6', '#5d6bb4'), C('#a9cfe2', '#ee8f8d'), C(HAZE, '#ffc583')], FOG = C(HAZE, '#f3a884'), LIGHT = C('#fff1d6', '#ff9a5c'), DISC = C('#fff3c8', '#ffdf7a'), view = $('.view'), carMats = [];
  for (const t of tinted) t[3] = C(t[2] || '#ffffff', t[1]);
  const hour = t => {
    const [a, b, c] = SKY.map(k => css(mixC(k, t))); view.style.background = `linear-gradient(${a}, ${b} 34%, ${c} 56%)`;
    view.classList.toggle('dusk', t > .45); mixC(FOG, t, scene.fog.color); mixC(LIGHT, t, sun.color); sky.intensity = lerp(2.1, 1.25, t); for (const k of tinted) mixC(k[3], t, k[0].color);
    for (const m of carMats) m.color.setRGB(1, lerp(1, .87, t), lerp(1, .8, t)); disc.position.y = lerp(250, 44, t); mixC(DISC, t, disc.material.color);
  };

  // Overhead signs
  const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
  const arrow = (x, cx, cy, s, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s); x.beginPath(); for (const [i, j] of [[0, -50], [40, -4], [16, -4], [16, 50], [-16, 50], [-16, -4], [-40, -4]]) x.lineTo(i, j); x.closePath(); x.fill(); x.restore(); };
  const board = (w, h, bg, ink, draw) => { const k = 220, W = w * k, H = h * k; return paper(W, H, x => { x.fillStyle = '#fff'; x.fillStyle = bg; rr(x, 0, 0, W, H, 34); x.fill(); x.strokeStyle = ink; x.lineWidth = 14; rr(x, 16, 16, W - 32, H - 32, 24); x.stroke(); x.fillStyle = ink; draw(x, W, H); }); };
  const text = (x, t, px, py, size, max, weight = 600) => { x.textBaseline = 'alphabetic'; do { x.font = `${weight} ${size}px ${FONT}`; size -= 4; } while (x.measureText(t).width > max); x.fillText(t, px, py); return x.measureText(t).width; };
  const back = new THREE.MeshLambertMaterial({ color: '#8d9497' });
  const hang = (tex, w, h, X, Y, Z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); m.position.set(X, Y, Z + .13); scene.add(m); const b = new THREE.Mesh(new THREE.BoxGeometry(w - .1, h - .1, .1), back); b.position.set(X, Y, Z + .06); scene.add(b); return m; };
  const gantry = z => {
    const p = [box(.36, 7.2, .36, -8.9, 3.6, 0), box(.36, 7.2, .36, 8.9, 3.6, 0), box(18, .16, .16, 0, 7.1, -.25), box(18, .16, .16, 0, 6.2, -.25)];
    for (let i = -8; i < 8; i++) { const g = new THREE.BoxGeometry(.08, 1.35, .08); g.rotateZ(i % 2 ? .82 : -.82).translate(i + .5, 6.65, -.25); p.push(g); }
    const m = new THREE.Mesh(mergeGeometries(p), steel); m.position.z = z; scene.add(m);
  };
  const phone = () => innerWidth < 760;
  const boards = [];
  const narrow = phone();

  gantry(-21);
  const hw = narrow ? 6.4 : 8.6;
  hang(board(hw, narrow ? 3.2 : 2.7, BLUE, '#fff', (x, W, H) => {
    if (narrow) { text(x, 'Custom powder', 70, 210, 190, W - 140); text(x, 'coated wheels', 70, 390, 190, W - 140); text(x, 'Mesa, Arizona', 70, 590, 150, W - 400, 500); arrow(x, W - 160, 530, 2, 0); }
    else { text(x, 'Custom powder', 80, 235, 210, W - 520); text(x, 'coated wheels', 80, 440, 210, W - 520); x.fillRect(W - 420, 60, 8, H - 120); arrow(x, W - 215, 220, 2.7, 0); x.textAlign = 'center'; text(x, 'Mesa, Arizona', W - 215, 490, 90, 340, 500); }
  }), hw, narrow ? 3.2 : 2.7, narrow ? 0 : -2.6, narrow ? 5.6 : 5.75, -21);
  const ask = !narrow && hang(board(3.8, 2.7, YELLOW, '#111', (x, W, H) => { text(x, 'Get a', 70, 235, 200, W - 140); text(x, 'quote', 70, 430, 200, W - 140); arrow(x, W - 150, 170, 1.9, Math.PI / 4); }), 3.8, 2.7, 4.3, 5.75, -21);

  const dirty = () => { need = true; };
  let need = true;
  cars.forEach((c, i) => {
    const z = carZ(i), gz = z - 7; gantry(gz);
    const w = narrow ? 5.2 : 6.4;
    hang(board(w, 2.5, BLUE, '#fff', (x, W, H) => {
      text(x, c.name, 70, 245, 220, W - 340); arrow(x, W - 150, 175, 2, c.side > 0 ? .55 : -.55);
      const tw = (x.font = `600 128px ${FONT}`, x.measureText(c.color).width); x.fillStyle = c.hex; rr(x, 70, 325, tw + 84, 164, 20); x.fill(); x.lineWidth = 10; x.stroke();
      const n = parseInt(c.hex.slice(1), 16), l = (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)); x.fillStyle = l > 135 ? '#111' : '#fff'; text(x, c.color, 112, 450, 128, 900);
    }), w, 2.5, (c.side > 0 ? -1 : 1) * (narrow ? 1.75 : 3.4), 5.7, gz);
    const place = () => {
      const t = new THREE.Texture(c.img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.needsUpdate = true;
      const H = c.w * c.img.naturalHeight / c.img.naturalWidth, m = new THREE.Mesh(new THREE.PlaneGeometry(c.w, H), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
      m.position.set(c.side * 2.35, H / 2 - H * .107 - .06, z); m.renderOrder = 5 + cars.length - i; scene.add(m); carMats.push(m.material); boards.push({ m, side: c.side }); layout(); dirty();
    };
    if (c.img.complete && c.img.naturalWidth) place(); else c.img.addEventListener('load', place, { once: true });
  });

  // Countdown markers, then the exit
  [3, 2, 1].forEach((n, i) => { const z = endZ + 40 - i * 9, t = board(1, 1.9, BLUE, '#fff', (x, W, H) => { for (let k = 0; k < n; k++) { x.save(); x.translate(W / 2, H - 90 - k * 105); x.transform(1, -.45, 0, 1, 0, 0); x.fillRect(-66, -26, 132, 46); x.restore(); } }); hang(t, 1, 1.9, narrow ? 2.6 : 5.9, 1.6, z); const p = new THREE.Mesh(box(.1, 1, .1, narrow ? 2.6 : 5.9, .4, z), steel); scene.add(p); });
  gantry(endZ);
  const ew = narrow ? 6 : 8.4;
  hang(board(ew, 3, BLUE, '#fff', (x, W, H) => { text(x, 'RÄD Coatings', 80, 260, 220, W - 460); text(x, '935 E Lehi Rd', 80, 430, 130, W - 460, 500); text(x, 'Mesa, Arizona', 80, 575, 130, W - 460, 500); arrow(x, W - 220, H / 2, narrow ? 2.6 : 3.8, .6); }), ew, 3, narrow ? 0 : -1.4, 5.5, endZ);
  if (!narrow) hang(board(3.4, 1.3, '#fff', BLUE, (x, W, H) => { text(x, 'Ausfahrt', 60, 195, 165, W - 120); }), 3.4, 1.3, 5.4, 4.65, endZ);

  const ad = new THREE.Vector3();
  { // the shop's own billboard at the end of the ramp
    const p = RAMP.getPointAt(.97), g = new THREE.Group(), leg = new THREE.Mesh(mergeGeometries([box(.4, 6, .4, -4, 3, -.3), box(.4, 6, .4, 4, 3, -.3), box(12.4, 7.4, .3, 0, 6.6, -.2)]), steel); g.add(leg);
    const tex = paper(1500, 880, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); }), face = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.04), new THREE.MeshBasicMaterial({ map: tex, fog: false })); face.position.set(0, 6.6, .02); g.add(face);
    const im = new Image(); im.onload = () => { const x = tex.image.getContext('2d'), w = 1240, h = w * im.naturalHeight / im.naturalWidth; x.drawImage(im, 130, 40, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 104px ${FONT}`; x.fillText('935 E Lehi Rd, Mesa', 750, 815); tex.needsUpdate = true; need = true; }; im.src = logo;
    g.position.set(p.x + 3, 0, p.z - 6); g.lookAt(21, 0, endZ - 42); scene.add(g); ad.set(g.position.x, 4.4, g.position.z);
  }

  function layout() { const k = phone() ? .14 : innerWidth / innerHeight < 1.3 ? .8 : 1; for (const { m, side } of boards) m.position.x = side * 2.35 * k; }
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let at = 0, want = 0, fov = 40;
  const pos = p => { const i = Math.min(stops.length - 2, Math.floor(p)), t = p - i, e = t * t * (3 - 2 * t); return lerp(stops[i], stops[i + 1], lerp(t, e, .72)); };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false); camera.aspect = w / h; const hx = w / h < 1.25 ? (w / h < .8 ? 35 : 46) : 0; fov = hx ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hx / 2)) / camera.aspect)) : 40; layout(); need = true; };
  addEventListener('resize', size); size();
  const quoteBtn = $('.hud .btn'), label = $('.hud p'); let shown = -1;
  const hud = p => { const i = Math.round(p) - 1; if (i === shown) return; shown = i; const c = cars[i]; label.style.opacity = i < 0 ? 1 : 0; quoteBtn.textContent = c ? `Get a quote in ${c.color.toLowerCase()}` : 'Get a quote'; quoteBtn.dataset.color = c ? c.color : ''; };
  const tick = () => {
    requestAnimationFrame(tick);
    const r = drive.getBoundingClientRect(), span = r.height - innerHeight; if (r.bottom < 0) return;
    want = clamp(-r.top / span) * (stops.length - 1); const d = want - at; at += Math.abs(d) < .0005 ? d : d * .16; hud(at);
    if (!need && Math.abs(d) < .0004) return; need = false;
    camera.fov = fov + Math.min(9, Math.abs(d) * 14); camera.updateProjectionMatrix();
    const last = stops.length - 2, up = phone() ? 2.5 : 2.62, out = clamp(at - last), e = out * out * (3 - 2 * out), z = pos(clamp(at, 0, last - .0001 + (out ? .0001 : 0)));
    hour(clamp(at / last) ** 1.3);
    // Ride the ramp for the last stretch, easing from the middle lane onto it.
    if (out) { const q = RAMP.getPointAt(e * .6), f = RAMP.getPointAt(Math.min(1, e * .6 + .2)), b = clamp((e - .45) / .55) ** 1.4, s = Math.min(1, e * 2.2), k = s * s * (3 - 2 * s); eye.set(lerp(0, q.x, k), 1.62, lerp(stops[last], q.z, Math.min(1, e * 3))); aim.set(lerp(0, f.x, k), lerp(up, 3.3, k), lerp(stops[last] - 10, f.z, k)).lerp(ad, b); }
    else { eye.set(0, 1.62, z); aim.set(0, up, z - 10); }
    camera.position.copy(eye); camera.lookAt(aim); far.rotation.y = Math.atan2(eye.x - aim.x, eye.z - aim.z) * .6; far.position.set(eye.x, 0, eye.z);
    renderer.render(scene, camera);
  };
  if (ask) {
    const ray = new THREE.Raycaster(), over = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); return camera.position.z > -20 && ray.intersectObject(ask).length > 0; };
    canvas.addEventListener('pointermove', e => { canvas.style.cursor = over(e) ? 'pointer' : ''; });
    canvas.addEventListener('click', e => { if (over(e)) $('#quote').scrollIntoView(); });
  }
  tick();
}

// Photos opened straight from disk can't be used as textures, and a moving road is a lot for anyone who asked for less motion.
if (matchMedia('(prefers-reduced-motion: reduce)').matches || cars[0].img.src.startsWith('file:')) drive.classList.add('flat');
else document.fonts.load(`600 40px ${FONT}`).then(() => document.fonts.load(`500 40px ${FONT}`)).finally(() => { try { start(); } catch (e) { drive.classList.add('flat'); console.warn('The 3D drive is not available, showing photos instead.', e.message); } });
$('.hud .btn').addEventListener('click', e => { if (e.currentTarget.dataset.color) $('#color').value = e.currentTarget.dataset.color; });
