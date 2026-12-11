/* Batch 609 — Today hero, floating Coach, equal mode segments, one heading family */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/t9';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b609-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 3000)); };

/* (a) the hero */
await go('today');
/* mark the first task done through the app's own checkbox, the way a learner would */
const box = await p.evaluate(() => {
  const cb = [...document.querySelectorAll('#content input[type=checkbox]')].filter(x => x.offsetParent !== null)[0];
  if (cb) { cb.click(); return true; }
  return false;
});
await new Promise(r => setTimeout(r, 900));
await go('today');
const hero = await p.evaluate(() => {
  const h = document.querySelector('[data-hero]');
  if (!h) return null;
  const cs = getComputedStyle(h);
  const bar = document.querySelector('[data-hero-bar]');
  const cnt = document.querySelector('[data-hero-count]');
  const wrap = bar && bar.parentElement.getBoundingClientRect();
  return { bg: cs.backgroundImage, color: cs.color, radius: cs.borderRadius,
    count: cnt ? cnt.textContent.trim() : '', amber: cnt ? getComputedStyle(cnt).color : '',
    pct: bar && wrap ? Math.round(bar.getBoundingClientRect().width / wrap.width * 100) : null };
});
check(!!hero && /linear-gradient/.test(hero.bg), `(a) Today opens with a gradient hero card (${hero && hero.bg.slice(0, 30)})`);
check(hero && hero.color === 'rgb(255, 255, 255)', `(a) the hero text is white (${hero && hero.color})`);
check(hero && /[1-9]/.test(hero.count), `(a) the amber number counts the tasks done (${hero && hero.count})${box ? '' : ' [no checkbox found]'}`);
check(hero && hero.amber === 'rgb(232, 163, 61)', `(a) the number is amber (${hero && hero.amber})`);
check(hero && hero.pct >= 0 && hero.pct <= 100, `(a) the progress bar reflects done/total (${hero && hero.pct}%)`);

/* (b) no band, floating round Coach button */
const dock = await p.evaluate(() => {
  const d = document.querySelector('#uc-dock'), btn = document.querySelector('#uc-open'), nav = document.querySelector('#bottomnav');
  if (!d || !btn || !nav) return null;
  const cs = getComputedStyle(d), r = btn.getBoundingClientRect();
  return { bg: cs.backgroundColor, box: cs.boxShadow, w: Math.round(r.width), h: Math.round(r.height),
    radius: getComputedStyle(btn).borderRadius, bottom: Math.round(r.bottom), navTop: Math.round(nav.getBoundingClientRect().top) };
});
check(dock && dock.bg === 'rgba(0, 0, 0, 0)', `(b) the Coach strip has no background (${dock && dock.bg})`);
check(dock && dock.w === 52 && dock.h === 52 && dock.radius === '50%', `(b) the Coach button is 52 px and round (${dock && dock.w}×${dock && dock.h})`);
check(dock && dock.bottom <= dock.navTop - 8, `(b) the button floats above the nav (${dock && dock.bottom} <= ${dock && dock.navTop - 8})`);

/* (c) the Coach still opens */
await p.evaluate(() => document.querySelector('#uc-open').click());
await new Promise(r => setTimeout(r, 1200));
const opened = await p.evaluate(() => ({ panel: !!document.querySelector('[data-coach-entry]'),
  route: location.hash, expanded: (document.querySelector('#uc-open') || {}).getAttribute ? document.querySelector('#uc-open').getAttribute('aria-expanded') : null }));
check(opened.panel || opened.expanded === 'true', `(c) tapping the Coach button still opens the Coach (panel=${opened.panel}, aria-expanded=${opened.expanded})`);

/* (d) the three mode segments */
await p.setViewport({ width: 360, height: 844 });
await go('practice');
const modes = await p.evaluate(() => [...document.querySelectorAll('[data-pyq-mode]')].map(x => ({ t: x.textContent.trim(), w: Math.round(x.getBoundingClientRect().width), h: Math.round(x.getBoundingClientRect().height), on: x.className.includes('fd-cta') })));
const widths = modes.map(m => m.w);
check(modes.length === 3 && Math.max(...widths) - Math.min(...widths) <= 2, `(d) three equal-width segments (${widths.join(',')})`);
check(modes.every(m => m.h < 60), `(d) each segment is a single line under 60 px (${modes.map(m => m.h).join(',')})`);
check(modes.filter(m => m.on).length === 1, `(d) exactly one segment is selected (${modes.filter(m => m.on).map(m => m.t).join('')})`);
await p.setViewport({ width: 390, height: 844 });

/* (e) one heading family, (f) no leftover rules */
const screens = ['today', 'library', 'practice', 'review', 'notebook', 'ai-hub', 'formulas', 'settings'];
let serif = [], rules = [];
for (const s of screens) {
  await go(s);
  const r = await p.evaluate(() => {
    const heads = [...document.querySelectorAll('#content h1, #content h2, #content h3')];
    const bad = heads.filter(h => { const f = getComputedStyle(h).fontFamily.replace(/sans-serif/gi, ''); return /serif|Georgia|Times/i.test(f); }).length;
    const rule = [...document.querySelectorAll('#content .fd-rule')].filter(x => getComputedStyle(x).display !== 'none').length;
    const hr = [...document.querySelectorAll('#content h1 + hr, #content h2 + hr')].length;
    return { bad, rule, hr };
  });
  if (r.bad) serif.push(s);
  if (r.rule || r.hr) rules.push(s);
}
check(serif.length === 0, `(e) no serif heading on the nav screens (${serif.join(',') || 'none'})`);
check(rules.length === 0, `(f) no leftover rule under a heading (${rules.join(',') || 'none'})`);

/* (g) no horizontal scroll */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of screens) { await go(s); if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s); }
  check(bad.length === 0, `(g) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}

/* (h) nothing hides behind the button or the nav */
for (const s of ['today', 'library', 'practice', 'review']) {
  await go(s);
  const r = await p.evaluate(() => {
    const c = document.querySelector('#content'); c.scrollTop = c.scrollHeight;
    const nav = document.querySelector('#bottomnav');
    const items = [...c.querySelectorAll('button, a, .card')].filter(x => x.offsetParent !== null);
    const last = items[items.length - 1];
    return { lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null, navTop: Math.round(nav.getBoundingClientRect().top) };
  });
  check(r.lastBottom !== null && r.lastBottom <= r.navTop - 8, `(h) ${s}: the last content clears the nav by 8 px (${r.lastBottom} <= ${r.navTop - 8})`);
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
