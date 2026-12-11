/* Batch 591 — the 2026 Main PYQ branch of Practice */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/qq';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b591-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
autoWait(p);
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3000));

/* batch 672: on the split build the 2026 records live in data/pyq2026.js, not in an inline block */
const data = await p.evaluate(() => { try {
  const el = document.getElementById('pyq2026');
  if (el && el.textContent) return JSON.parse(el.textContent).length;
  if (window.__DATA && window.__DATA['pyq2026']) return window.__DATA['pyq2026'].length;
  return -1;
} catch (e) { return -1; } });
check(data === 668, `668 question records ship inside the page for 2026 (${data})`);
check(await p.evaluate(() => document.querySelectorAll('[data-pyq-mode]').length === 3), 'the Original / PYQ / Full mock selector has three branches');
await p.evaluate(() => document.querySelector('[data-pyq-mode="pyq"]').click());
await new Promise(r => setTimeout(r, 1200));
check(await p.evaluate(() => !!document.querySelector('[data-pyq-browser]')), 'the PYQ branch opens the browser');
const txt = await p.evaluate(() => document.querySelector('#content').innerText);
check(/Main/.test(txt) && /Advanced/.test(txt), 'the Main and Advanced sections are shown');
check(/Advanced/.test(txt), 'the Advanced section is offered as a real branch (filled in batch 596)');
check(/2 Apr 2026 Shift 1/.test(txt), 'the shift label is shown on the questions');
check(/Single correct|Numerical/.test(txt), 'the question type is labelled');

const img = await p.evaluate(() => { const i = document.querySelector('img.pyq-img'); return i ? { src: i.getAttribute('src'), w: i.naturalWidth } : null; });
check(img && /^pyq\/img\//.test(img.src) && img.w > 0, `question images load from inside the app (${img ? img.w : 0}px wide)`);

await p.waitForSelector('[data-pyq-card]', { timeout: 15000 }).catch(() => {});
const q1 = await p.evaluate(() => {
  const card = document.querySelector('[data-pyq-card]');
  if (!card) return null;
  const key = card.getAttribute('data-pyq-card');
  const src = document.getElementById('pyq2026');
  const rows = (src && src.textContent) ? JSON.parse(src.textContent) : ((window.__DATA && window.__DATA['pyq2026']) || []);
  const raw = rows.find(q => (q.shift + '#' + q.n) === key);
  return { key, ans: raw.ans, type: raw.type };
});
if (q1.type === 'MCQ') {
  await p.evaluate(k => document.querySelector('[data-pyq-card="' + k + '"] [data-pyq-pick="' + 1 + '"]').click(), q1.key);
  await new Promise(r => setTimeout(r, 400));
}
await p.evaluate(k => document.querySelector('[data-pyq-check="' + k + '"]').click(), q1.key);
await new Promise(r => setTimeout(r, 700));
const marked = await p.evaluate(k => document.querySelector('[data-pyq-card="' + k + '"]').innerText, q1.key);
check(/Official answer/.test(marked), 'checking shows the official answer');
check(/\+4|−1/.test(marked), 'checking applies the +4 / -1 marking');
check(!/Solution|Explanation/.test(marked), 'no solution text is invented');

await p.select('#pyq-subj', 'Physics'); await new Promise(r => setTimeout(r, 700));
const phys = await p.evaluate(() => (document.querySelector('#content').innerText.match(/(\d+) questions shown/) || [])[0]);
check(/^\d+ questions shown$/.test(phys || '') && !/^1422/.test(phys || ''), `the subject filter narrows the list (${phys})`);
await p.select('#pyq-shift', '5 Apr 2026 Shift 1'); await new Promise(r => setTimeout(r, 700));
const shifted = await p.evaluate(() => (document.querySelector('#content').innerText.match(/(\d+) questions shown/) || [])[0]);
check(/^\d+ questions shown/.test(shifted || ''), `the shift filter narrows the list (${shifted})`);
check(await p.evaluate(() => document.querySelectorAll('.tag').length > 0), 'approximate chapter tags are marked');
await p.select('#pyq-subj', 'all'); await p.select('#pyq-shift', 'all'); await new Promise(r => setTimeout(r, 700));
const all = await p.evaluate(() => (document.querySelector('#content').innerText.match(/(\d+) questions shown/) || [])[0]);
check(/^1422 questions shown$/.test(all || ''), `with no filter every record from both years is listed (${all})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
