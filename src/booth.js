// Page script for sample 1: wires the booth's controls, the scroll story and the quote card to the 3D stage.
import { createStage } from './stage.js';
import cap from '../assets/logo-mark.webp';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const POWDERS = [
  ['Race red', '#c1101d', 'candy'], ['Orange', '#ec5410', 'gloss'], ['Gold', '#b58227', 'metallic'], ['Lime', '#a2da14', 'gloss'],
  ['Teal', '#0b8c8a', 'metallic'], ['Blue', '#124bc4', 'candy'], ['Purple', '#74109b', 'candy'], ['Hot pink', '#ee1f6b', 'gloss'],
  ['Bronze', '#7b4c26', 'metallic'], ['Gunmetal', '#4b5056', 'metallic'], ['Black', '#0f0f11', 'gloss'], ['Silver', '#b6babd', 'metallic'], ['White', '#efeeea', 'gloss'],
];
const STYLE_NAMES = { mesh: 'Mesh', split: 'Split spoke', five: 'Five spoke', six: 'Six spoke', ten: 'Ten spoke' };
const LIPS = { match: 'Same color', polished: 'Polished', black: 'Black', gold: 'Gold' };
const pick = { style: 'mesh', name: 'Race red', color: '#c1101d', finish: 'candy', lip: 'match' };
let ownFinish = false;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${c.map(Math.round)})`;
const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const hsl = c => { const [r, g, b] = c.map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; };
const fromHsl = (h, s, l) => { const a = s * Math.min(l, 1 - l); return [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }); };
// The paper backdrop behind each powder: same hue, a step lighter, so the wheel stands off it.
export const backdrop = hex => { const [h, s, l] = hsl(rgb(hex)); return fromHsl(h, Math.min(.86, s * .86), l < .1 ? .3 : l > .85 ? .7 : Math.min(.66, l + .17)); };

const root = document.documentElement.style, booth = $('.booth'), set = $('.set'), nameEl = $('.powder-name');
let stage, bg = backdrop(pick.color);

const fit = () => { // color name fills the wall
  nameEl.style.fontSize = '100px'; const box = set.getBoundingClientRect(), w = nameEl.scrollWidth, phone = box.width < 760;
  nameEl.style.fontSize = Math.min(box.width * (phone ? .92 : .95) / w * 100, box.height * (phone ? .3 : .56)) + 'px';
};
const paint = () => {
  bg = backdrop(pick.color); root.setProperty('--set', css(bg)); root.setProperty('--on-set', lum(bg) > .36 ? '#141414' : '#fff');
  root.setProperty('--powder', pick.color); story();
  nameEl.textContent = pick.name; fit();
  for (const b of $$('[data-powder]')) b.setAttribute('aria-pressed', b.dataset.powder === pick.name);
  for (const [k, sel] of [['finish', '[name=finish]'], ['style', '[name=style]'], ['lip', '[name=lip]']]) for (const i of $$(sel)) i.checked = i.value === pick[k];
  const words = `${pick.name}, ${pick.finish}`; for (const e of $$('.pick-words')) e.textContent = words;
  $('#f-color').value = words + (pick.lip === 'match' ? '' : `, ${LIPS[pick.lip].toLowerCase()} lip`); $('#f-style').value = STYLE_NAMES[pick.style];
  $('.spec').innerHTML = `<div><dt>Powder</dt><dd>${pick.name}</dd></div><div><dt>Finish</dt><dd>${pick.finish[0].toUpperCase() + pick.finish.slice(1)}</dd></div><div><dt>Lip</dt><dd>${LIPS[pick.lip]}</dd></div><div><dt>Closest style</dt><dd>${STYLE_NAMES[pick.style]}</dd></div>`;
};
const choose = (o, anim = true) => {
  const restyle = o.style && o.style !== pick.style; Object.assign(pick, o);
  if (restyle || !anim) stage?.setStyle(pick.style); stage?.setPowder(pick, anim); paint(); card.stale = true; if (card.seen) card.draw();
};

// Swatches are drawn as the metal sample chips powder makers hand out.
$('.chips').innerHTML = POWDERS.map(([n, c, f]) => `<button type="button" class="chip ${f}" style="--c:${c}" data-powder="${n}" aria-label="${n}" title="${n}"></button>`).join('')
  + '<label class="chip own" title="Pick your own"><input type="color" value="#2e6f57" aria-label="Pick your own color"></label>';
$('.chips').addEventListener('click', e => { const b = e.target.closest('[data-powder]'); if (!b) return; const p = POWDERS.find(p => p[0] === b.dataset.powder); choose({ name: p[0], color: p[1], ...(ownFinish ? {} : { finish: p[2] }) }); });
$('.own input').addEventListener('input', e => choose({ name: 'Your color', color: e.target.value }));
for (const i of $$('.bench input[type=radio]')) i.addEventListener('change', () => { if (i.name === 'finish') ownFinish = true; choose({ [i.name]: i.value }); });
$('#tire').addEventListener('change', e => { stage?.setTire(e.target.checked); });
for (const b of $$('[data-load]')) b.addEventListener('click', () => { const p = POWDERS.find(p => p[0] === b.dataset.load); choose({ name: p[0], color: p[1], finish: b.dataset.finish || p[2], lip: 'match' }); scrollTo({ top: 0, behavior: 'smooth' }); });

// Scroll story: one screen per step after the first.
const WALLS = [null, '#8b8880', '#aab3b8', '#3b4246', '#2a0f06', null].map(h => h && rgb(h)), INK = '#fff';
const steps = $$('.step'), ticks = $$('.ticks li');
let vh = innerHeight, bench = 0;
const lerpN = (a, b, t) => a + (b - a) * t, measure = () => { vh = set.clientHeight; bench = $('.bench').offsetHeight; root.setProperty('--bench', bench + 'px'); };
function story() {
  const y = Math.max(0, scrollY - booth.offsetTop), v = y / vh, at = Math.min(5, Math.max(0, v)), i = Math.min(4, Math.floor(at)), t = at - i;
  const wall = k => WALLS[k] ?? bg, k = Math.max(0, Math.min(1, (t - .3) / .5));
  const now = mix(wall(i), wall(i + 1), k * k * (3 - 2 * k));
  root.setProperty('--wall', css(now)); root.setProperty('--on-wall', lum(now) > .36 ? '#141414' : INK);
  const phone = innerWidth < 760, away = Math.min(1, v / .6), e = away * away * (3 - 2 * away);
  nameEl.style.opacity = 1 - Math.min(1, v / .4); nameEl.style.transform = `translate(-50%, ${-50 - v * 30}%)`;
  if (stage) {
    stage.frame({ offX: phone ? 0 : .2 * e, offY: phone ? lerpN(-bench / 2 / vh + .062, -.15, e) : lerpN(-bench / 2 / vh + .03, 0, e), zoom: phone ? .74 + .16 * e : .84 + .2 * e, roll: at * .9 });
    stage.state.turn = Math.sin(at / 5 * Math.PI) * .3; stage.setStory(v < .04 ? 0 : at);
  }
  steps.forEach((s, n) => { s.firstElementChild.style.opacity = 1 - Math.min(1, Math.max(0, (Math.abs(v - n - 1) - .22) / .26)); });
  const on = Math.round(at) - 1; ticks.forEach((l, n) => l.classList.toggle('on', n === on)); booth.classList.toggle('running', at > .55 && v < 5.4);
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
measure(); choose({}, false);
document.fonts.ready.then(() => { measure(); fit(); story(); });
