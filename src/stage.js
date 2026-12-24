// The booth: one wheel, studio lights, a floor, and powder in the air.
import * as THREE from 'three';
import { buildWheel, tireGeometry } from './wheel.js';
import { FINISH, RAW, powderMaterial, setSide, lerpSide } from './powder.js';

const LIP = { black: ['#0c0c0d', 'gloss'], gold: ['#b88428', 'metallic'], bronze: ['#7a5733', 'metallic'], gunmetal: ['#4d5257', 'metallic'], white: ['#ecebe6', 'gloss'], red: ['#b5101c', 'gloss'] };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function studio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(.1, .1, .11);
  const box = (x, y, z, w, h, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(-5, 3.5, 4.5, 3.2, 5, 9);      // key softbox, front left
  box(6, 2, 2.5, 1.1, 6, 10);        // strip, right
  box(1, 7, 0, 7, 3, 7);             // overhead
  box(-6.5, .5, -3, 1.4, 6, 8);      // rim light, back left
  box(4.5, -1, 7, 3, 1.2, 1.6);      // low fill
  box(0, -6, 0, 14, 14, .35);        // floor bounce
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture;
  g.dispose(); return t;
}

export function createStage(canvas, { cap, onSpin } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene(); scene.environment = studio(renderer); scene.environmentIntensity = 1.15;
  const camera = new THREE.PerspectiveCamera(24, 1, .1, 60);

  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3.2, 5.5, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 14; sun.shadow.blurSamples = 20; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 14 });
  scene.add(sun);
  const oven = new THREE.PointLight('#ff6a1a', 0, 12, 1.6); oven.position.set(.6, 2.6, 2.2); scene.add(oven);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .3 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const blobC = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), bx = blobC.getContext('2d');
  const gr = bx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.35, 'rgba(0,0,0,.36)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  bx.fillStyle = gr; bx.fillRect(0, 0, 256, 256);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobC), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; scene.add(blob);

  const shared = { uSweep: { value: 3 }, uHeat: { value: 0 }, uDust: { value: 0 } };
  const bodyMat = powderMaterial(shared), lipMat = powderMaterial(shared);
  const wheel = new THREE.Group(), pivot = new THREE.Group(); pivot.add(wheel); scene.add(pivot);
  const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat), lip = new THREE.Mesh(new THREE.BufferGeometry(), lipMat);
  const tire = new THREE.Mesh(tireGeometry(), new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .82 })); tire.visible = false;
  for (const m of [body, lip, tire]) { m.castShadow = m.receiveShadow = true; wheel.add(m); }
  const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(.084, .084, .05, 64).rotateX(Math.PI / 2), [
    new THREE.MeshStandardMaterial({ color: '#111', roughness: .3 }), new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: .3, clearcoat: 1 }), new THREE.MeshStandardMaterial({ color: '#111' })]);
  wheel.add(capMesh);
  if (cap) new THREE.TextureLoader().load(cap, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(.13, .13 * t.image.height / t.image.width), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .4 }));
    p.position.z = .0262; capMesh.add(p); dirty = true;
  });

  // Powder in the air
  const N = 2600, pg = new THREE.BufferGeometry(), seed = new Float32Array(N * 4), land = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.05; land.set([Math.cos(a) * r, Math.sin(a) * r, .2 - Math.random() * .5], i * 3);
  }
  pg.setAttribute('position', new THREE.BufferAttribute(land, 3)); pg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const pu = { t: { value: 0 }, amt: { value: 0 }, col: { value: new THREE.Color() }, px: { value: 1 }, sweep: shared.uSweep };
  const dust = new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: pu,
    vertexShader: `attribute vec4 seed; uniform float t, amt, px, sweep; varying float a;
      void main(){ float k = fract(seed.x + t * (.35 + seed.y * .35)); vec3 to = position; to.x = mix(to.x, sweep * .9, .55);
        vec3 from = vec3(-3.4, .75 + (seed.z - .5) * .3, 1.6 + (seed.w - .5) * .3);
        vec3 p = mix(from, to, k); p += (vec3(seed.y, seed.z, seed.w) - .5) * (.15 + k * 1.05) + vec3(0., sin(t * 2. + seed.x * 40.) * .05, 0.);
        a = amt * smoothstep(0., .12, k) * (1. - smoothstep(.72, 1., k)) * (.3 + .7 * seed.w);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * (6. + 26. * seed.z * seed.z) / -mv.z; }`,
    fragmentShader: `uniform vec3 col; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(col, a * smoothstep(.5, .1, d)); 
      #include <colorspace_fragment>
    }`,
  }));
  dust.position.y = 1; dust.visible = false; dust.frustumCulled = false; scene.add(dust);

  const st = { yaw: -.62, tilt: 0, vel: 0, offX: 0, offY: 0, zoom: 1, drag: null, visible: true };
  let spec = null, target = null, sweepT = 1, dirty = true, story = 0, W = 0, H = 0, enter = calm ? 0 : -2.4;

  const resolve = p => {
    const f = { color: p.color, ...FINISH[p.finish] };
    const c = new THREE.Color(p.color), hsl = c.getHSL({});
    if (p.finish === 'candy') f.color = '#' + c.setHSL(hsl.h, Math.min(1, hsl.s * 1.08), Math.min(hsl.l * 1.12, .62)).getHexString();
    return { body: f, lip: p.lip === 'match' ? f : p.lip === 'polished' ? RAW.polished : { color: LIP[p.lip][0], ...FINISH[LIP[p.lip][1]] } };
  };
  const both = (side, s) => { setSide(bodyMat, side, s.body); setSide(lipMat, side, s.lip); };

  function setStyle(name) {
    const w = buildWheel(name); body.geometry.dispose(); lip.geometry.dispose();
    body.geometry = w.body; lip.geometry = w.lip; capMesh.position.z = w.capZ - .012; dirty = true;
  }
  function setPowder(p, animate = true) {
    const next = resolve(p);
    if (spec && animate && !calm && story === 0) {
      both('A', sweepT < 1 && shared.uSweep.value < 0 ? spec : (target ?? spec)); both('B', next); target = next; sweepT = 0;
    } else { both('A', next); both('B', next); target = next; sweepT = 1; shared.uSweep.value = 3; }
    spec = next; pu.col.value.set(next.body.color); dirty = true;
  }

  // story: 0 = finished wheel in the booth. 1..5 = arrives, stripped, powdered, baked, done.
  function setStory(v) {
    if (v === story) return;
    const was = story; story = v; dirty = true;
    const flat = s => ({ body: s, lip: s });
    if (v <= 0) { if (was > 0) { both('A', spec); both('B', spec); shared.uSweep.value = 3; shared.uHeat.value = shared.uDust.value = 0; dust.visible = false; oven.intensity = 0; sun.intensity = 1.6; scene.environmentIntensity = 1.15; } return; }
    sweepT = 1;
    const seg = (a, b) => clamp((v - a) / (b - a)), sweep = t => lerp(-1.75, 1.75, ease(t));
    let sprayed = 0; shared.uHeat.value = 0; shared.uDust.value = 0;
    if (v < 1) { both('A', spec); both('B', flat(RAW.tired)); shared.uSweep.value = sweep(seg(.35, 1)); }
    else if (v < 2) { both('A', flat(RAW.tired)); both('B', flat(RAW.bare)); shared.uSweep.value = sweep(seg(1.3, 1.95)); }
    else if (v < 3) { both('A', flat(RAW.bare)); both('B', { body: spec.body, lip: spec.body }); shared.uSweep.value = sweep(seg(2.3, 2.95)); shared.uDust.value = 1; sprayed = Math.sin(seg(2.15, 3) * Math.PI) ** .5; }
    else {
      both('A', spec); both('B', spec); shared.uSweep.value = 3;
      shared.uDust.value = 1 - ease(seg(3.5, 4.1)); shared.uHeat.value = ease(seg(3.2, 3.8)) * (1 - ease(seg(4.2, 4.75)));
    }
    pu.amt.value = (sprayed || 0) * .75; oven.intensity = shared.uHeat.value * 26; sun.intensity = 1.6 - shared.uHeat.value * 1.1; scene.environmentIntensity = 1.15 - shared.uHeat.value * .62; dust.visible = sprayed > .01;
  }

  function frame(o) { Object.assign(st, o); dirty = true; }
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return;
    W = r.width; H = r.height; const dpr = Math.min(devicePixelRatio, W < 700 ? 2 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); pu.px.value = dpr * H / 340; dirty = true;
  }
  new ResizeObserver(resize).observe(canvas.parentElement); resize();
  new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; dirty = true; }).observe(canvas);

  canvas.addEventListener('pointerdown', e => { st.drag = { x: e.clientX, y: e.clientY }; st.vel = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
  canvas.addEventListener('pointermove', e => {
    if (!st.drag) return;
    const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y; st.drag = { x: e.clientX, y: e.clientY };
    st.yaw += dx * .0085; st.vel = dx * .0085; if (e.pointerType === 'mouse') st.tilt = clamp(st.tilt + dy * .003, -.12, .42); dirty = true; onSpin?.();
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { st.drag = null; canvas.classList.remove('held'); });
  const nudge = d => { st.vel += d; onSpin?.(); };

  function draw(now) {
    const c = pivot, dist = 6.6 / (st.zoom * (tire.visible ? .77 : 1)), asp = W / H;
    c.rotation.y = st.yaw + st.turn + enter;
    c.position.y = tire.visible ? 1.235 : 1.004;
    wheel.rotation.z = st.roll ?? 0;
    blob.position.set(0, .002, 0); blob.scale.set(1.5, .75, 1); blob.rotation.z = c.rotation.y; blob.material.opacity = 1;
    blob.scale.set(.62, 1.35, 1);
    camera.aspect = asp; const fit = asp < .8 ? .8 / asp : 1;
    const y = 1.0 + st.tilt * 3; camera.position.set(0, y + .42, dist * Math.max(1, fit * .98)); camera.lookAt(0, 1.0, 0);
    camera.setViewOffset(W, H, -st.offX * W, -st.offY * H, W, H);
    pu.t.value = now / 1000; pu.sweep.value = shared.uSweep.value;
    renderer.render(scene, camera);
  }
  st.turn = 0;
  let last = 0, began = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!st.visible || !spec) return;
    let live = dirty; dirty = false;
    if (enter) { began ||= now; const k = Math.min(1, (now - began) / 1500); enter = -2.4 * (1 - k) ** 3; live = true; }
    if (!st.drag && Math.abs(st.vel) > .0004) { st.yaw += st.vel; st.vel *= .94 ** (dt * 60); live = true; }
    if (sweepT < 1) {
      sweepT = Math.min(1, sweepT + dt / 1.05); shared.uSweep.value = lerp(-1.75, 1.75, ease(sweepT));
      pu.amt.value = Math.sin(sweepT * Math.PI) * .55; dust.visible = sweepT < 1; live = true;
      if (sweepT === 1) { both('A', target); both('B', target); shared.uSweep.value = 3; }
    }
    if (dust.visible) live = true;
    if (live) draw(now);
  }
  requestAnimationFrame(tick);

  return {
    setStyle, setPowder, setStory, frame, nudge, state: st,
    warm() { if (!began) draw(performance.now()); }, // first draw is the slow one, so it happens while the logo is still on screen
    setTire(on) { tire.visible = on; dirty = true; },
    snapshot(w = 900, h = 900, view = {}) { // current wheel on a transparent square, for the quote card
      const keep = { ...st }, [ow, oh] = [W, H]; Object.assign(st, { offX: -.05, offY: 0, zoom: .96, tilt: .02, yaw: -.62, turn: 0, roll: 0, ...view }); const en = enter; enter = 0; W = w; H = h;
      const s = story; if (s) setStory(0);
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); draw(0); const url = canvas.toDataURL('image/webp', .9);
      W = ow; H = oh; enter = en; Object.assign(st, keep); if (s) setStory(s); resize(); draw(performance.now()); return url;
    },
  };
}
