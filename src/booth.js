// Page script for sample 1: wires the booth's controls, the scroll story and the quote card to the 3D stage.
import { createStage } from './stage.js';
import cap from '../assets/logo-mark.webp';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const POWDERS = [
  ['Candy red', '#c1101d', 'candy'], ['Orange', '#ec5410', 'gloss'], ['Gold', '#b58227', 'metallic'], ['Lime', '#a2da14', 'gloss'],
  ['Teal', '#0b8c8a', 'metallic'], ['Blue', '#124bc4', 'candy'], ['Purple', '#74109b', 'candy'], ['Hot pink', '#ee1f6b', 'gloss'],
  ['Bronze', '#7b4c26', 'metallic'], ['Gunmetal', '#4b5056', 'metallic'], ['Black', '#0f0f11', 'gloss'], ['Silver', '#b6babd', 'metallic'], ['White', '#efeeea', 'gloss'],
];
const STYLE_NAMES = { mesh: 'Mesh', split: 'Split spoke', five: 'Five spoke', six: 'Six spoke', ten: 'Ten spoke' };
const LIPS = { match: 'Same color', polished: 'Polished', black: 'Black', gold: 'Gold' };
const pick = { style: 'mesh', name: 'Candy red', color: '#c1101d', finish: 'candy', lip: 'match' };
const FINISHES = ['gloss', 'satin', 'textured', 'metallic', 'candy'], SHINE = { gloss: .85, satin: .4, textured: .22, metallic: .7, candy: .8 };
// Finished jobs in the rack. Some carry a powder Riley has named in a post, which loads under its own name.
const jobs = $$('.rack li'), rack = $('.rack');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let ownFinish = false;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${c.map(Math.round)})`;
const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const hsl = c => { const [r, g, b] = c.map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; };
const ink = c => lum(c) > .19 ? '#141414' : '#fff';
// The wall behind the wheel comes from the stripes in RÄD's logo and always opposes the powder: light behind dark powders,
// dark behind light ones, on the other side of the color wheel. The two are never closer than 3:1 in brightness.
const SKY = '#8ad6f5', YELLOW = '#ffdf3d', ORANGE = '#ff9b3d', NIGHT = '#1f1b57', PLUM = '#430d57';
const backdrop = hex => {
  const c = rgb(hex), [h, s] = hsl(c), L = lum(c), grey = s < .16, green = h > 65 && h <= 205;
  if (L > .16) return rgb(green && !grey ? PLUM : NIGHT);
  return rgb(grey ? (L > .1 ? YELLOW : ORANGE) : h > 65 && h < 330 ? YELLOW : SKY);
};
// On the cars a black tire already frames the wheel, and the wall has to suit white, grey and black paint, so it is a middle tone.
const carWall = hex => { const [h, s] = hsl(rgb(hex)); return rgb(s < .16 ? '#e2501a' : h <= 65 || h >= 320 ? '#0a7db0' : h <= 205 ? '#c8157f' : '#e2501a'); };

const root = document.documentElement.style, booth = $('.booth'), set = $('.set'), nameEl = $('.powder-name');
// Walls for the scroll story: hero, arrives, stripped, powdered, baked, done. Empty ones use the powder's own backdrop.
const OVEN = rgb('#2a0f06'), HOT = rgb('#f2691c'), WALLS = [null, rgb('#26282e'), rgb('#35309a'), null, OVEN, null];
let stage, touched = false, bg = backdrop(pick.color), road = carWall(pick.color);

const stacked = () => innerWidth <= 760 || innerWidth / innerHeight < .95; // phones and upright tablets: wheel above, words below
const fit = () => { // the color name, as large as the space beside the wheel allows
  const box = set.getBoundingClientRect(), phone = stacked(); nameEl.style.fontSize = '100px';
  const w = nameEl.scrollWidth, h = nameEl.scrollHeight, room = box.height - bench;
  nameEl.style.fontSize = Math.min(box.width * (phone ? .91 : box.width / box.height < 1.5 ? .49 : .53) / w, room * (phone ? .2 : .6) / h) * 100 + 'px';
};
const words = () => `${pick.name}, ${pick.finish}`;
// The whole wheel fits in the address, so a link or a quote text reopens exactly what was built.
const linkTo = () => { const u = new URL(location.href); u.hash = ''; u.search = new URLSearchParams({ wheel: [pick.style, pick.color.slice(1), pick.finish, pick.lip].join('-') }); return u.href; };
const fromLink = () => {
  const [style, color, finish, lip] = (new URLSearchParams(location.search).get('wheel') || '').split('-');
  if (!STYLE_NAMES[style] || !/^[0-9a-f]{6}$/i.test(color) || !FINISHES.includes(finish) || !LIPS[lip]) return {};
  const hex = '#' + color.toLowerCase(), known = POWDERS.find(p => p[1] === hex)?.[0] || jobs.find(j => j.dataset.color === hex)?.dataset.job; ownFinish = true;
  return { style, color: '#' + color.toLowerCase(), finish, lip, name: known || 'Your color' };
};
// Tints the grey wheel layer on the car photos: shadows stay dark, the middle tone is the powder, highlights go toward white.
let tint = null, tintRun = 0;
const setTint = (c, shine) => $$('#tint > feComponentTransfer > *').forEach((f, i) => f.setAttribute('tableValues', [...Array(11)].map((_, n) => {
  const x = n / 10, v = c[i] / 255; return (x <= .55 ? v * (x / .55) ** 1.15 : v + (1 - v) * ((x - .55) / .45) ** 1.3 * shine).toFixed(3); }).join(' ')));
const tintTo = anim => {
  const to = [...rgb(pick.color), SHINE[pick.finish]], from = tint || to, run = ++tintRun, t0 = performance.now(); if (!anim || calm) { tint = to; return setTint(to, to[3]); }
  const go = now => { if (run !== tintRun) return; const t = Math.min(1, (now - t0) / 550); tint = mix(from, to, t); setTint(tint, tint[3]); if (t < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
};
const paint = () => {
  bg = backdrop(pick.color); root.setProperty('--set', css(bg)); root.setProperty('--on-set', ink(bg));
  road = carWall(pick.color); root.setProperty('--road', css(road)); root.setProperty('--on-road', ink(road));
  WALLS[4] = lum(rgb(pick.color)) > .1 ? OVEN : HOT; // dark powders bake against the glow, so they don't vanish into the oven
  root.setProperty('--powder', pick.color); root.setProperty('--on-powder', ink(rgb(pick.color)));
  nameEl.innerHTML = pick.name.split(' ').map(w => `<span>${w}</span>`).join(' '); fit(); story();
  for (const b of $$('[data-powder]')) b.setAttribute('aria-pressed', b.dataset.powder === pick.name);
  for (const row of $$('.chips')) { const b = $('[aria-pressed=true]', row); if (b && row.scrollWidth > row.clientWidth) row.scrollTo({ left: b.offsetLeft - row.clientWidth / 2 + 22, behavior: calm ? 'auto' : 'smooth' }); }
  for (const [k, sel] of [['finish', '[name=finish]'], ['style', '[name=style]'], ['lip', '[name=lip]']]) for (const i of $$(sel)) i.checked = i.value === pick[k];
  for (const e of $$('.pick-words')) e.textContent = words(); for (const e of $$('.own input')) e.value = pick.color;
  $('#f-color').value = words() + (pick.lip === 'match' ? '' : `, ${LIPS[pick.lip].toLowerCase()} lip`); $('#f-style').value = STYLE_NAMES[pick.style];
  syncJob(); if (location.protocol !== 'file:') { $('#f-link').value = linkTo(); if (touched) history.replaceState(null, '', linkTo()); }
  $('.spec').innerHTML = `<div><dt>Powder</dt><dd>${pick.name}</dd></div><div><dt>Finish</dt><dd>${pick.finish[0].toUpperCase() + pick.finish.slice(1)}</dd></div><div><dt>Lip</dt><dd>${LIPS[pick.lip]}</dd></div><div><dt>Closest style</dt><dd>${STYLE_NAMES[pick.style]}</dd></div>`;
};
const choose = (o, anim = true) => {
  touched ||= anim; const restyle = o.style && o.style !== pick.style; Object.assign(pick, o);
  if (restyle || !anim) stage?.setStyle(pick.style); stage?.setPowder(pick, anim); tintTo(anim); paint(); card.stale = true; if (card.seen) card.draw();
};

// Swatches are drawn as the metal sample chips powder makers hand out.
for (const row of $$('.chips')) {
  row.innerHTML = POWDERS.map(([n, c, f]) => `<button type="button" class="chip ${f}" style="--c:${c}" data-powder="${n}" aria-label="${n}" title="${n}"></button>`).join('')
    + '<label class="chip own" title="Pick your own"><input type="color" value="#2e6f57" aria-label="Pick your own color"></label>';
  row.addEventListener('click', e => { const b = e.target.closest('[data-powder]'); if (!b) return; const p = POWDERS.find(p => p[0] === b.dataset.powder); choose({ name: p[0], color: p[1], ...(ownFinish ? {} : { finish: p[2] }) }); });
  $('.own input', row).addEventListener('input', e => choose({ name: 'Your color', color: e.target.value }));
}
for (const i of $$('.bench input[type=radio]')) i.addEventListener('change', () => { if (i.name === 'finish') ownFinish = true; choose({ [i.name]: i.value }); });
$('#tire').addEventListener('change', e => { stage?.setTire(e.target.checked); });

// The rack: one job open at a time. Click, tap or use the arrow keys.
let open = -1;
const strip = () => innerWidth <= 760, band = $('.band');
band.innerHTML = jobs.map(j => `<i style="--c:${j.dataset.color}"></i>`).join('');
const show = (n, scroll = true) => {
  if (n === open) return; open = n;
  jobs.forEach((j, i) => { const on = i === n, b = $('.see', j); j.classList.toggle('on', on); b.setAttribute('aria-expanded', on); b.tabIndex = on ? 0 : -1; band.children[i].classList.toggle('on', on); });
  if (scroll && strip()) rack.scrollTo({ left: jobs[n].offsetLeft - jobs[0].offsetLeft, behavior: 'instant' });
};
jobs.forEach((j, n) => {
  $('.see', j).addEventListener('click', () => show(n));
  $('.load', j).addEventListener('click', () => { const d = j.dataset; choose({ name: d.job, color: d.color, finish: d.finish, lip: 'match' }); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); });
});
rack.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !e.target.matches('.see')) return; e.preventDefault(); const n = (open + d + jobs.length) % jobs.length; show(n); $('.see', jobs[n]).focus({ preventScroll: true }); });
rack.addEventListener('scroll', () => { if (strip()) show(Math.max(0, Math.min(jobs.length - 1, Math.round((rack.scrollLeft) / (jobs[1].offsetLeft - jobs[0].offsetLeft)))), false); }, { passive: true });
band.addEventListener('click', e => { const b = band.getBoundingClientRect(); show(Math.min(jobs.length - 1, Math.floor((e.clientX - b.left) / b.width * jobs.length))); });
// The job that best matches the wheel on screen: same named powder first, then the same chip.
const chipOf = () => (jobs.find(j => j.dataset.job === pick.name)?.dataset.chip) || pick.name;
const fits = j => j && j.dataset.job === pick.name && j.dataset.finish === pick.finish;
const match = () => { if (fits(jobs[open])) return jobs[open]; const same = jobs.filter(j => j.dataset.chip === chipOf()); return same.find(fits) || same.find(j => j.dataset.job === pick.name) || same[0]; };
const proof = $('.proof'), syncJob = () => {
  const j = match(); proof.hidden = !j; if (!j) return;
  if (!strip()) $('img', proof).src = $('img', j).getAttribute('src'); $('img', proof).style.objectPosition = getComputedStyle(j).getPropertyValue('--f') + ' 60%'; $('b', proof).textContent = $('strong', j).textContent; if (touched) show(jobs.indexOf(j));
};

// Powder that bakes: each part starts raw, heats up once as it comes into view, and can be switched by hand after that.
const ovens = $$('.oven'), bake = (b, on) => { b.classList.toggle('baked', on); b.setAttribute('aria-pressed', on); $('.state span', b).textContent = on ? 'baked' : 'before the oven'; };
for (const b of ovens) b.addEventListener('click', () => { b.done = true; bake(b, !b.classList.contains('baked')); });
const oven = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { oven.unobserve(e.target); const b = e.target, wait = strip() ? 700 : 600 + ovens.indexOf(b) * 420; setTimeout(() => { if (!b.done) bake(b, true); }, wait); } }, { threshold: .55 });
if (!calm) ovens.forEach(b => oven.observe(b));

// Scroll story: one screen per step after the first.
const sign = $('.sign'), mark = $('.sign svg'), blocks = [...$$('main > *'), $('footer')], barMeta = $('meta[name=theme-color]');
const drive = $('.try'), lineup = $('.lineup'), steps = $$('.step'), ticks = $$('.ticks li');
let vh = innerHeight, bench = 0;
const lerpN = (a, b, t) => a + (b - a) * t, measure = () => { vh = set.clientHeight; bench = $('.bench').offsetHeight; root.setProperty('--bench', bench + 'px'); };
function story() {
  const y = Math.max(0, scrollY - booth.offsetTop), v = y / vh, at = Math.min(5, Math.max(0, v)), i = Math.min(4, Math.floor(at)), t = at - i;
  const wall = k => WALLS[k] ?? bg, k = Math.max(0, Math.min(1, (t - .3) / .5));
  const now = mix(wall(i), wall(i + 1), k * k * (3 - 2 * k));
  root.setProperty('--wall', css(now)); root.setProperty('--on-wall', ink(now));
  const phone = stacked(), away = Math.min(1, v / .6), e = away * away * (3 - 2 * away);
  nameEl.style.opacity = 1 - Math.min(1, v / .4); nameEl.style.transform = `translateY(${-v * 40}%)`;
  if (stage) {
    // Stacked: the wheel fills what is left between the bottom of the color name and the controls, and never covers either.
    const asp = innerWidth / vh, tail = /[gjpqy]/.test(pick.name) ? 0 : .13 * parseFloat(nameEl.style.fontSize), from = nameEl.offsetTop + nameEl.offsetHeight - tail + 4, room = vh - bench - 18 - from;
    const tall = .784 / Math.max(1, .784 / asp), size = Math.min(room, innerWidth * .8) / vh / tall;
    stage.frame({ offX: phone ? 0 : lerpN(.235, .2, e), offY: phone ? lerpN((from + room / 2) / vh - .49, -.15, e) : lerpN(-bench / 2 / vh + .036, 0, e), zoom: phone ? lerpN(size, innerWidth * .9 / vh / tall, e) : lerpN(.84 * Math.min(1, (vh - bench) / vh / .75), 1.04, e), roll: at * .9 });
    stage.state.turn = Math.sin(at / 5 * Math.PI) * .3; stage.setStory(v < .04 ? 0 : at);
  }
  steps.forEach((s, n) => { s.firstElementChild.style.opacity = 1 - Math.min(1, Math.max(0, (Math.abs(v - n - 1) - .22) / .26)); });
  if (!calm) { const p = Math.max(0, Math.min(1, (drive.getBoundingClientRect().top - vh * .12) / (vh * .75))); lineup.style.transform = p ? `translateX(${p * p * 90}vw)` : ''; }
  const on = Math.round(at) - 1; ticks.forEach((l, n) => l.classList.toggle('on', n === on)); booth.classList.toggle('running', at > .55 && v < 5.4);
  pullBack();
  // Safari tints its bars with the page color, so that follows whatever is at the top of the screen.
  const top = scrollY < booth.offsetTop + booth.offsetHeight - 1 ? 'booth' : blocks.find(b => b.getBoundingClientRect().bottom > 1)?.className || '';
  const bar = { booth: css(now), try: css(road), sign: '#000', about: '#141414', quote: css(bg) }[top] || '#fff';
  if (bar !== story.bar) { story.bar = bar; document.body.style.backgroundColor = bar; barMeta.content = bar; }
}
// The logo section opens so close that its stripes fill the screen, then backs away until the whole logo fits.
function pullBack() {
  const r = sign.getBoundingClientRect(), W = mark.clientWidth, H = mark.clientHeight; if (r.top > innerHeight || r.bottom < 0 || !W) return;
  const a = W / H, far = Math.max(1728 * 1.1, 855 * 1.2 * a), near = Math.min(620, 640 * a), p = calm ? 1 : Math.min(1, Math.max(0, -r.top / ((r.height - H) * .8)));
  const w = near * (far / near) ** (p * p * (3 - 2 * p)), k = (w - near) / (far - near), x = lerpN(1000, 864, k), y = lerpN(330, 427.5, k);
  mark.setAttribute('viewBox', `${x - w / 2} ${y - w / a / 2} ${w} ${w / a}`);
}
addEventListener('scroll', story, { passive: true });
addEventListener('resize', () => { if (Math.abs(innerHeight - vh) > 120 || innerWidth > 760) measure(); fit(); story(); });

const card = { stale: true, seen: false, draw() { if (stage && this.stale) { $('.card-wheel').src = stage.snapshot(); this.stale = false; } } };
new IntersectionObserver(([e]) => { card.seen = e.isIntersecting; if (card.seen) card.draw(); }, { rootMargin: '300px' }).observe($('.card'));

try {
  stage = createStage($('.set canvas'), { cap, onSpin: () => booth.classList.add('spun') });
  window.booth = { stage, pick };
} catch (err) { booth.classList.add('flat'); console.warn('3D is not available, showing a photo instead.'); }
$('.set canvas').addEventListener('keydown', e => { const d = { ArrowLeft: -.06, ArrowRight: .06 }[e.key]; if (d) { e.preventDefault(); stage?.nudge(d); } });
for (const i of $$('[name=car]')) i.addEventListener('change', () => { for (const c of $$('.ride')) c.hidden = c.dataset.car !== i.value; });
$('.copy-link').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(linkTo()); b.textContent = 'Link copied'; } catch { prompt('Copy this link', linkTo()); } setTimeout(() => { b.textContent = 'Copy a link to this wheel'; }, 2500); });
if (location.protocol === 'file:') $('.copy-link').hidden = true;
show(jobs.findIndex(j => $('img', j).src.includes('porsche-gold'))); measure(); choose(fromLink(), false);
document.fonts.ready.then(() => { measure(); fit(); story(); });
