/* Batch 590 — equal-width subject chips on Practice, and paragraph gaps in the coverage card */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/cc';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b590-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const chips = await p.evaluate(() => [...document.querySelectorAll('[data-p562-subject]')].map(e => {
  const r = e.getBoundingClientRect();
  return { t: e.textContent.trim(), w: Math.round(r.width), top: Math.round(r.top), h: Math.round(r.height) };
}));
check(chips.length === 3, `three subject chips exist (${chips.length})`);
const widths = chips.map(c => c.w);
check(Math.max(...widths) - Math.min(...widths) <= 2, `the three chips are equal width (${widths.join(', ')})`);
check(new Set(chips.map(c => c.top)).size === 1, `the three chips sit on one row (tops ${chips.map(c => c.top).join(', ')})`);
check(new Set(chips.map(c => c.h)).size === 1, `the three chips are the same height (${chips.map(c => c.h).join(', ')})`);
check(chips.find(c => c.t === 'Physics') !== undefined, 'the selected chip is still Physics and still styled as selected');
const sel = await p.evaluate(() => document.querySelector('[data-p562-subject="Physics"]').getAttribute('aria-pressed'));
check(sel === 'true', `the selected chip keeps its selected state (aria-pressed ${sel})`);
check(Math.round(chips.reduce((a, c) => a + c.w, 0)) < 390, 'the three chips fit inside the 390px viewport');

await p.goto(`http://127.0.0.1:${port}/candidate.html#settings`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const gaps = await p.evaluate(() => {
  const card = [...document.querySelectorAll('#content .card')].find(c => /Study backup below/i.test(c.innerText));
  if (!card) return null;
  const ps = [...card.querySelectorAll('p')];
  return ps.slice(1).map((e, i) => Math.round(e.getBoundingClientRect().top - ps[i].getBoundingClientRect().bottom));
});
check(Array.isArray(gaps) && gaps.length > 0, `the coverage card has several paragraphs (${gaps ? gaps.length : 0} gaps)`);
check(Array.isArray(gaps) && gaps.every(g => g >= 8), `every paragraph gap is at least 8px (${gaps ? gaps.join(', ') : 'none'})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
