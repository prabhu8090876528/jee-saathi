/* Batch 617 — Coach clearance and the four Featured rows */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/v7';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b617-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
const ROUTES = ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards'];

/* item 1: no action hides under the Coach button at max scroll */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const r of ROUTES) {
    await p.goto(`http://127.0.0.1:${port}/candidate.html#${r}`, { waitUntil: 'domcontentloaded' });
    await new Promise(x => setTimeout(x, 2300));
    const hits = await p.evaluate(() => {
      const c = document.querySelector('#content'); c.scrollTop = c.scrollHeight;
      const btn = document.querySelector('#uc-open'); if (!btn) return 0;
      const bb = btn.getBoundingClientRect();
      return [...c.querySelectorAll('a,button')].filter(x => x.offsetParent !== null).filter(x => {
        const r2 = x.getBoundingClientRect();
        return !(r2.right < bb.left || r2.left > bb.right || r2.bottom < bb.top || r2.top > bb.bottom);
      }).length;
    });
    if (hits) bad.push(r);
  }
  check(bad.length === 0, `(1) ${w}px: no action is covered by the Coach button at max scroll (${bad.join(',') || 'none'})`);
}

/* item 2: the four Featured rows */
await p.setViewport({ width: 390, height: 844 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
await new Promise(x => setTimeout(x, 3000));
const feat = await p.evaluate(() => {
  const panels = [...document.querySelectorAll('[data-panel-row]')];
  const packs = [...document.querySelectorAll('[data-pack-row]')];
  const order = [...document.querySelectorAll('#content > *')].map(x => x.hasAttribute('data-featured') ? 'FEATURED' : (x.getAttribute('class') || x.tagName).slice(0, 12));
  const tabsIdx = order.findIndex(o => /tabs/.test(o));
  const featIdx = order.findIndex(o => o === 'FEATURED');
  return {
    n: panels.length, tabsIdx, featIdx,
    rows: panels.map(x => { const t = x.querySelector('.panel-row-title'), d = x.querySelector('.panel-row-desc'), a = x.querySelector('a');
      const rb = x.getBoundingClientRect(), tb = t.getBoundingClientRect(), db = d.getBoundingClientRect(), ab = a.getBoundingClientRect();
      return { title: t.textContent.trim(), trunc: t.scrollWidth > t.clientWidth + 1, h: Math.round(rb.height),
        left: Math.round(rb.left), dleft: Math.round(db.left), desc: d.textContent.trim(), dh: Math.round(db.height),
        act: a.textContent.trim(), href: a.getAttribute('href'),
        inside: ab.bottom <= rb.bottom + 1 && ab.right <= rb.right + 1, ah: Math.round(ab.height) }; }),
    packLeft: packs.length ? Math.round(packs[0].getBoundingClientRect().left) : null,
    packCount: packs.length
  };
});
check(feat.n === 4, `(2) four Featured rows render (${feat.n})`);
check(feat.featIdx > feat.tabsIdx && feat.tabsIdx >= 0, `(2) they sit below the filter chips (tabs ${feat.tabsIdx}, featured ${feat.featIdx})`);
check(feat.rows.every(r => !r.trunc), `(2) no title is truncated (${feat.rows.filter(r => r.trunc).length} truncated)`);
check(feat.rows.every(r => Math.abs(r.left - feat.packLeft) <= 2), `(2) the rows align with the pack rows (${feat.rows.map(r => r.left).join(',')} vs ${feat.packLeft})`);
check(feat.rows.every(r => r.dh <= 20 && r.desc.length <= 70), `(2) every description is one line of at most 70 characters`);
check(feat.rows.every(r => r.h >= 64 && r.h <= 96), `(2) every row is 64–96 px (${feat.rows.map(r => r.h).join(',')})`);
check(feat.rows.every(r => r.inside && r.ah === 36), `(2) every action is inside its row and 36 px (${feat.rows.map(r => r.ah).join(',')})`);
const dests = feat.rows.map(r => r.act + '→' + r.href).join(' ');
check(/Open→#lesson\/bonding\/0/.test(dests) && /Open→#lesson\/units\/0/.test(dests) && /Open lectures→#lectures/.test(dests) && /Browse→#coverage/.test(dests), `(2) every destination is unchanged (${dests})`);
check(/Electron-pair drawings/.test(feat.rows[0].desc) && /Dimensions, conversions/.test(feat.rows[1].desc) && /video links/.test(feat.rows[2].desc) && /75 chapters/.test(feat.rows[3].desc), '(2) the descriptions are the specified ones');

/* parse check + errors */
const parses = await p.evaluate(() => { let bad = 0; document.querySelectorAll('script').forEach(sc => { if ((sc.type || '').indexOf('json') >= 0) return; try { new Function(sc.textContent); } catch (e) { bad++; } }); return bad; });
check(parses === 0, `(e) every inline script parses (${parses} bad)`);
check(errs.length === 0, `(e) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
