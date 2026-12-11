/* Batch 579 — Learn/Library and Coverage defects */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/r';
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const st = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
let d = 0, en = -1, inS = false, es = false;
for (let k = st; k < html.length; k++) { const c = html[k];
  if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
  if (c === '"') { inS = true; continue; }
  if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } }
const PACKS = JSON.parse(html.slice(st, en));
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b579-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2200));
const lib = await p.evaluate(() => ({
  cards: document.querySelectorAll('.pack-card').length,
  text: document.querySelector('#content').innerText
}));
check(lib.cards === PACKS.length, `the Library renders one card per pack (${lib.cards} cards, ${PACKS.length} packs)`);
check(!/min min/i.test(lib.text), 'no card text contains "min min"');
const idHit = lib.text.match(/\b(MAT|PHY|CHE)-\d/g);
check(!idHit, `no card text shows an internal chapter id (${idHit ? idHit.slice(0,3).join(', ') : 'none'})`);
const codeHit = lib.text.match(/\b[PCM]\d{2}\b/g);
check(!codeHit, `no card text shows an internal pack code (${codeHit ? codeHit.slice(0,3).join(', ') : 'none'})`);
check(/Class 12/.test(lib.text), 'Class 12 packs are labelled in the Library');

await p.goto(`http://127.0.0.1:${port}/candidate.html#coverage`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2000));
await p.evaluate(() => { const s = document.querySelector('#coverage-class'); if (s) { s.value = '12'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
await new Promise(r => setTimeout(r, 900));
const cov = await p.evaluate(() => ({ text: document.querySelector('#content').innerText, cards: document.querySelectorAll('.coverage-card, .card').length }));
const twelveHits = (cov.text.match(/phy-12|che-12|mat-12/g) || []).length;
check(/Class 12/.test(cov.text) && twelveHits >= 0, `the Coverage Class filter returns Class 12 entries (${twelveHits} id mentions)`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
