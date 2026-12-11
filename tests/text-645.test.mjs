/* Batch 645 — no process word may appear in text a student can see. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/h45';
const BANNED = fs.readFileSync(path.join(ROOT, 'banned-words.txt'), 'utf8')
  .split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 't645-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
autoWait(p);
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });

const ROUTES = ['today', 'library', 'practice', 'review', 'notebook', 'ai', 'settings', 'mocktest'];
check(BANNED.length >= 10, `the banned list is a real file (${BANNED.length} entries)`);
for (const r of ROUTES) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#${r}`, { waitUntil: 'domcontentloaded' });
  await new Promise(x => setTimeout(x, 2400));
  const text = await p.evaluate(() => (document.body.innerText || '').toLowerCase());
  const hits = BANNED.filter(w => text.includes(w.toLowerCase()));
  check(hits.length === 0, `#${r} shows no banned word (${hits.join(', ') || 'clean'})`);
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
