/* Batch 611 Part 1 — the band pseudo-element, the primary button height, the blue left bar */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/h1';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b611-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2900)); };

/* 1. the dead band is gone */
await go('today');
check(await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#uc-dock'), '::after').content; return c === 'none' || c === 'normal'; }),
  '(1) #uc-dock::after paints nothing');
for (const s of ['today', 'practice', 'review', 'books']) {
  await go(s);
  const probes = await p.evaluate(() => {
    const nav = document.querySelector('#bottomnav').getBoundingClientRect();
    const at = d => { const el = document.elementFromPoint(40, nav.top - d); return el ? (el.id === 'uc-dock' ? 'uc-dock' : (el.tagName === 'BODY' ? 'body' : 'content')) : 'null'; };
    return [at(10), at(40), at(70)];
  });
  check(probes.every(x => x === 'content'), `(1) ${s}: content shows through at 10/40/70 px above the nav (${probes.join(',')})`);
}

/* 2. primary buttons are 52 px on phones, mode pills may stay 44 */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  await go('today');
  const prim = await p.evaluate(() => {
    const el = document.querySelector('[data-hero] [data-p563-practise]') || [...document.querySelectorAll('#content .btn')].filter(x => x.offsetParent !== null)[0];
    return el ? Math.round(el.getBoundingClientRect().height) : null;
  });
  check(prim >= 52, `(2) ${w}px: the primary action is at least 52 px (${prim})`);
  await go('practice');
  const start = await p.evaluate(() => { const el = [...document.querySelectorAll('#content .fd-cta')].filter(x => x.offsetParent !== null && !x.hasAttribute('data-pyq-mode'))[0]; return el ? Math.round(el.getBoundingClientRect().height) : null; });
  check(start === null || start >= 52, `(2) ${w}px: a .fd-cta primary is at least 52 px (${start})`);
}
await p.setViewport({ width: 390, height: 844 });

/* 3. no blue left bar on info or empty rows; selected keeps green */
await go('today');
const bars = await p.evaluate(() => [...document.querySelectorAll('#content .card, #content .fd-row')].map(x => {
  const cs = getComputedStyle(x);
  return { w: parseFloat(cs.borderLeftWidth), c: cs.borderLeftColor };
}).filter(x => x.w > 1 && !/33, 71, 59/.test(x.c)));
check(bars.length === 0, `(3) no info or empty card carries a coloured left bar (${bars.length})`);
const blueAnywhere = await p.evaluate(() => [...document.querySelectorAll('#content *')].filter(x => {
  const cs = getComputedStyle(x);
  return parseFloat(cs.borderLeftWidth) > 1 && /47, 127, 208/.test(cs.borderLeftColor);
}).length);
check(blueAnywhere === 0, `(3) the blue 4px accent is gone from Today (${blueAnywhere})`);

/* 4. no horizontal scroll */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai-hub', 'formulas', 'settings']) {
    await go(s);
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(4) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
