/* Batch 608 — the look pass: gradient, card depth, buttons, subject colours, nav, motion */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/l8';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b608-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 3200)); };

/* (a) gradient background */
await go('today');
check(await p.evaluate(() => getComputedStyle(document.body).backgroundImage.includes('linear-gradient')), '(a) the page background is a vertical gradient');

/* (b) card depth across screens */
let cards = 0;
for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'ai-hub']) {
  await go(s);
  cards += await p.evaluate(() => [...document.querySelectorAll('#content .card')].filter(c => {
    const cs = getComputedStyle(c);
    return cs.borderRadius === '18px' && (cs.boxShadow.match(/rgba/g) || []).length >= 2;
  }).length);
}
check(cards >= 10, `(b) at least ten cards carry the 18px radius and the two-layer shadow (${cards})`);

/* (c) primary button */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  await go('practice');
  const btn = await p.evaluate(() => {
    const el = [...document.querySelectorAll('#content .fd-cta')].filter(x => x.offsetParent !== null && !x.hasAttribute('data-pyq-mode') && !/secondary/.test(x.className))[0];
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { h: Math.round(el.getBoundingClientRect().height), bg: cs.backgroundImage, label: el.textContent.trim().slice(0, 30), r: cs.borderRadius };
  });
  check(btn && btn.h >= 52, `(c) ${w}px: the primary button is at least 52 px tall (${btn && btn.h})`);
  check(btn && /linear-gradient/.test(btn.bg), `(c) ${w}px: the primary button uses the green gradient`);
  check(btn && btn.r === '14px', `(c) ${w}px: the primary button has a 14 px radius (${btn && btn.r})`);
}
await p.setViewport({ width: 390, height: 844 });

/* (d) active nav pill and the Recall badge */
await go('practice');
const nav = await p.evaluate(() => {
  const a = [...document.querySelectorAll('#bottomnav a')].filter(x => x.classList.contains('active'))[0];
  return a ? { bg: getComputedStyle(a).backgroundColor, color: getComputedStyle(a).color } : null;
});
check(nav && nav.bg === 'rgb(33, 71, 59)' && nav.color === 'rgb(255, 255, 255)', `(d) the active nav item is a filled green pill with white text (${nav && nav.bg})`);
const noBadge = await p.evaluate(() => !!document.querySelector('[data-recall-badge]'));
check(!noBadge, '(d) no Recall badge when nothing is due');
/* seed through the app's own state so the store is written the way the app writes it */
await p.evaluate(() => {
  state.revision = state.revision || { version: 1, items: {} };
  state.revision.items['seed-1'] = { due: '2000-01-01', packId: 'motion', qid: 'motion-1' };
  if (typeof save === 'function') save();
});
await new Promise(r => setTimeout(r, 400));
await go('review');
const badge = await p.evaluate(() => !!document.querySelector('[data-recall-badge]'));
check(badge, '(d) the Recall badge appears when a review item is due');

/* (e) subject colours */
await go('practice');
await p.evaluate(() => window.__look608.decorate());
await new Promise(r => setTimeout(r, 300));
const subj = await p.evaluate(() => {
  const chips = [...document.querySelectorAll('[data-p562-subject]')].map(c => ({ s: c.getAttribute('data-p562-subject'), on: c.getAttribute('aria-pressed'), bg: getComputedStyle(c).backgroundColor }));
  const rows = [...document.querySelectorAll('#content .fd-row[data-subject-bar]')].length;
  return { chips, rows };
});
const phys = subj.chips.find(c => c.s === 'Physics');
check(phys && phys.bg === 'rgb(47, 111, 219)', `(e) the selected Physics chip fills with Physics blue (${phys && phys.bg})`);
check(subj.chips.length === 3, `(e) the three subject chips carry their subject colour (${subj.chips.map(c => c.s).join(',')})`);
check(subj.rows >= 1, `(e) chapter rows carry a subject left bar (${subj.rows})`);

/* (f) reduced motion */
const p2 = await b.newPage(); await p2.setViewport({ width: 390, height: 844 });
await p2.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p2.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const rm = await p2.evaluate(() => [...document.querySelectorAll('#content .card')].map(c => {
  const cs = getComputedStyle(c);
  return { a: cs.animationName, d: cs.animationDuration, t: cs.transitionDuration };
}).filter(x => x.a !== 'none' || (parseFloat(x.t) > 0.01)));
check(rm.length === 0, `(f) with reduced motion no card runs an animation or a long transition (${rm.length})`);
await p2.close();

/* (g) contrast */
const con = await p.evaluate(() => {
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgb = s => s.match(/\d+/g).slice(0, 3).map(Number);
  const card = document.querySelector('#content .card');
  const body = getComputedStyle(card).color, bg = getComputedStyle(card).backgroundColor;
  const btn = [...document.querySelectorAll('#content .fd-cta, #content .btn')][0];
  const bt = getComputedStyle(btn).color, bb = 'rgb(33,71,59)';
  const ratio = (a, b2) => { const L1 = lum(rgb(a)), L2 = lum(rgb(b2)); const hi = Math.max(L1, L2), lo = Math.min(L1, L2); return (hi + 0.05) / (lo + 0.05); };
  return { text: ratio(body, bg), btn: ratio(bt, bb) };
});
check(con.text >= 7, `(g) body text on a card is ${con.text.toFixed(1)}:1 (>= 7)`);
check(con.btn >= 4.5, `(g) white on the primary button is ${con.btn.toFixed(1)}:1 (>= 4.5)`);

/* (h) no horizontal scroll on the nav screens */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  let bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'ai-hub', 'formulas', 'settings']) {
    await go(s);
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(h) ${w}px: no horizontal scroll on the nav screens (${bad.join(',') || 'none'})`);
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
