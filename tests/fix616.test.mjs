/* Batch 616 — Learn rows repaired: nothing overflows, four panels are rows too */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/r6';
const TARGETS_614 = 81;
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b616-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3000));

const rows = await p.evaluate(() => {
  const list = [...document.querySelectorAll('[data-pack-row], .panel-row')];
  return list.map(r => {
    const rb = r.getBoundingClientRect();
    const act = r.querySelector('a,button');
    const ab = act ? act.getBoundingClientRect() : null;
    const title = r.querySelector('.pack-row-title,h3');
    const desc = r.querySelector('.pack-row-desc,p');
    const tb = title ? title.getBoundingClientRect() : null;
    const db = desc ? desc.getBoundingClientRect() : null;
    let outside = 0;
    [...r.querySelectorAll('*')].forEach(c => { const cb = c.getBoundingClientRect();
      if (cb.bottom > rb.bottom + 1 || cb.right > rb.right + 1 || cb.top < rb.top - 1) outside++; });
    return { h: Math.round(rb.height), rb: { t: Math.round(rb.top), b: Math.round(rb.bottom), r: Math.round(rb.right) },
      ab: ab ? { t: Math.round(ab.top), b: Math.round(ab.bottom), r: Math.round(ab.right), h: Math.round(ab.height) } : null,
      tb: tb ? { l: Math.round(tb.left), r: Math.round(tb.right) } : null,
      db: db ? { l: Math.round(db.left), r: Math.round(db.right), h: Math.round(db.height), txt: desc.textContent.trim() } : null,
      outside, label: act ? act.textContent.trim() : '' };
  });
});
check(rows.length >= 40, `(a) rows found on Learn (${rows.length})`);

/* (a) nothing escapes its row */
const badBox = rows.filter(x => !x.ab || x.ab.t < x.rb.t - 1 || x.ab.b > x.rb.b + 1 || x.ab.r > x.rb.r + 1 ||
  (x.tb && x.ab && x.tb.r > x.ab.l + 0) || x.outside > 0);
check(badBox.length === 0, `(a) no child escapes its row and the action sits inside it (${badBox.length} bad)`);

/* (b) height band */
const badH = rows.filter(x => x.h < 64 || x.h > 84);
check(badH.length === 0, `(b) every row is between 64 and 84 px (${rows.map(r => r.h).filter(h => h < 64 || h > 84).join(',') || 'ok'})`);

/* (c) consistent left alignment */
const lefts = rows.map(r => r.tb && r.tb.l).filter(v => v != null);
check(Math.max(...lefts) - Math.min(...lefts) <= 2, `(c) titles share one left edge (${Math.min(...lefts)}–${Math.max(...lefts)})`);
const dlefts = rows.map(r => r.db && r.db.l).filter(v => v != null);
check(Math.max(...dlefts) - Math.min(...dlefts) <= 2, `(c) descriptions share the same left edge (${Math.min(...dlefts)}–${Math.max(...dlefts)})`);

/* (d) one line, ≤ 70 chars */
const badD = rows.filter(r => r.db && (r.db.h > 20 || r.db.txt.length > 70));
check(badD.length === 0, `(d) every description is one line of at most 70 characters (${badD.length} bad)`);

/* (e) the action is 36 px and labelled */
const badA = rows.filter(r => !r.ab || r.ab.h !== 36 || !r.label);
check(badA.length === 0, `(e) every action is 36 px tall with a visible label (${rows.filter(r => r.ab).map(r => r.ab.h).filter(h => h !== 36).join(',') || 'all 36'})`);

/* (f) primaries elsewhere are still 52 px */
await p.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const hero = await p.evaluate(() => { const b2 = document.querySelector('[data-hero] [data-p563-practise]'); return b2 ? Math.round(b2.getBoundingClientRect().height) : null; });
check(hero === null || hero >= 52, `(f) the Today hero primary is still at least 52 px (${hero})`);
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const prim = await p.evaluate(() => { const el = [...document.querySelectorAll('#content .fd-cta')].filter(x => !x.hasAttribute('data-pyq-mode'))[0]; return el ? Math.round(el.getBoundingClientRect().height) : null; });
check(prim === null || prim >= 52, `(f) a Practice primary is still at least 52 px (${prim})`);

/* (g) targets and destinations */
await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2800));
const targets = await p.evaluate(() => document.querySelectorAll('#content a, #content button, #content [data-route], #content [data-act]').length);
check(targets === TARGETS_614, `(g) Learn still has ${TARGETS_614} clickable targets (${targets})`);
await p.evaluate(() => document.querySelector('[data-pack-row] a').click());
await new Promise(r => setTimeout(r, 1300));
check(await p.evaluate(() => /learn\//.test(location.hash)), `(g) a pack row still opens its pack (${await p.evaluate(() => location.hash)})`);
for (const [label, expect] of [['Open lectures', 'lectures'], ['Browse', 'coverage']]) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2600));
  const ok = await p.evaluate(l => { const a = [...document.querySelectorAll('.panel-row a')].filter(x => x.textContent.trim() === l)[0]; if (!a) return null; a.click(); return a.getAttribute('href'); }, label);
  await new Promise(r => setTimeout(r, 1200));
  const hash = await p.evaluate(() => location.hash);
  check(ok !== null && hash.indexOf(expect) >= 0, `(g) the "${label}" action still goes to #${expect} (${hash})`);
}

/* (h) no horizontal scroll, no errors, every script parses */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards']) {
    await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 2400));
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(h) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
const parses = await p.evaluate(() => { let bad = 0; document.querySelectorAll('script').forEach(sc => { if ((sc.type || '').indexOf('json') >= 0) return; try { new Function(sc.textContent); } catch (e) { bad++; } }); return bad; });
check(parses === 0, `(h) every inline script parses (${parses} bad)`);
check(errs.length === 0, `(h) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
