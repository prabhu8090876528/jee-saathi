/* Batch 582 — the Formula Desk shows chapter titles, and no icon-only button is unnamed */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/u';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b582-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#formulas`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2500));
const o = await p.evaluate(() => {
  const bs = [...document.querySelectorAll('button')];
  const noName = bs.filter(x => !(x.textContent || '').trim() && !x.getAttribute('aria-label'));
  const t = document.querySelector('#content').innerText;
  return { total: bs.length, noName: noName.length, codes: (t.match(/\b[PCM]\d{2}\b/g) || []).length, ids: (t.match(/\b(MAT|PHY|CHE)-\d/g) || []).length };
});
check(o.noName === 0, `every icon-only button on a fresh #formulas load has an aria-label (${o.noName} of ${o.total} unnamed)`);
check(o.codes === 0, `no internal pack code is visible on #formulas (${o.codes} found)`);
check(o.ids === 0, `no internal chapter id is visible on #formulas (${o.ids} found)`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
