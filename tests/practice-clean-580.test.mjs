/* Batch 580 — Practice/Today show no internal codes, deep links resolve */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/s';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b580-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
const grab = async (hash) => { await p.goto(`http://127.0.0.1:${port}/candidate.html${hash}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2100)); return p.evaluate(() => document.querySelector('#content').innerText); };
const practice = await grab('#practice');
check(!/\b[PCM]\d{2}\b/.test(practice), 'the Practice list shows no internal pack code');
check(!/\b(MAT|PHY|CHE)-\d/.test(practice), 'the Practice list shows no internal chapter id');
const today = await grab('#today');
check(!/\b[PCM]\d{2}\b/.test(today), 'the Today screen shows no internal pack code');
for (const [route, word] of [['#learn', 'LIBRARY'], ['#recall', 'RECALL'], ['#more', 'MORE']]) {
  const t = await grab(route);
  check(!/That page is not here/.test(t), `${route} resolves instead of showing "That page is not here"`);
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
