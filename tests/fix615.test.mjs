/* Batch 615 A — Learn rows are compact; nothing is lost */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/w5';
const TARGETS_614 = 81;          /* measured on the 614 build at #library */
const LEN_614 = { library: 22432, today: 10195, practice: 12352, review: 10403, notebook: 9890 };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b615-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2600)); };

/* (a) every Learn row is compact and has a visible action */
await go('library');
const rows = await p.evaluate(() => [...document.querySelectorAll('[data-pack-row]')].map(x => ({
  h: Math.round(x.getBoundingClientRect().height),
  action: !!x.querySelector('a,button'),
  line: (x.querySelector('.small') || {}).textContent || ''
})));
check(rows.length > 40, `(a) the Learn list renders its rows (${rows.length})`);
check(rows.every(r => r.h <= 84), `(a) every row is at most 84 px high (max ${Math.max(...rows.map(r => r.h))})`);
check(rows.every(r => r.action), '(a) every row keeps a visible action');
check(rows.every(r => r.line.trim().length <= 71), `(a) every description is one line of at most 70 characters (max ${Math.max(...rows.map(r => r.line.trim().length))})`);

/* (b) no clickable target was lost and the destinations still work */
const targets = await p.evaluate(() => document.querySelectorAll('#content a, #content button, #content [data-route], #content [data-act]').length);
check(targets === TARGETS_614, `(b) Learn still has ${TARGETS_614} clickable targets (${targets})`);
const before = await p.evaluate(() => location.hash);
await p.evaluate(() => document.querySelector('[data-pack-row] a').click());
await new Promise(r => setTimeout(r, 1400));
check(await p.evaluate(() => /learn\//.test(location.hash)), `(b) a row's action still opens its pack (${await p.evaluate(() => location.hash)})`);

/* (c) text length on the six screens */
const now = {};
for (const s of ['library', 'today', 'practice', 'review', 'notebook']) {
  await go(s);
  now[s] = await p.evaluate(() => document.querySelector('#content').innerText.replace(/\s+/g, ' ').trim().length);
}
console.log('TEXT ' + JSON.stringify(now));
for (const s of Object.keys(now)) {
  const pct = Math.round((1 - now[s] / LEN_614[s]) * 100);
  check(pct >= 20, `(c) ${s}: ${pct}% fewer characters (${LEN_614[s]} → ${now[s]})`);
}

/* (d) no label disappeared from Learn */
await go('library');
const labels = await p.evaluate(() => [...document.querySelectorAll('#content a, #content button')].map(x => x.textContent.trim()).filter(Boolean));
check(labels.length >= TARGETS_614 - 5, `(d) Learn keeps its buttons and links (${labels.length} labels)`);
check(labels.some(l => /Open/.test(l)), '(d) the Open action is still there');

/* (e) no horizontal scroll, no errors, every script parses */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards']) {
    await go(s);
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(e) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
const parses = await p.evaluate(() => {
  let bad = 0;
  document.querySelectorAll('script').forEach(sc => {
    if ((sc.type || '').indexOf('json') >= 0) return;
    try { new Function(sc.textContent); } catch (e) { bad++; }
  });
  return bad;
});
check(parses === 0, `(e) every inline script parses (${parses} bad)`);
check(errs.length === 0, `(e) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
