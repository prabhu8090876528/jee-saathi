/* Batch 585 — one display name per chapter in the Library, and a counter that matches the badges */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/x';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b585-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2400));
const lib = await p.evaluate(() => {
  const t = document.querySelector('#content').innerText;
  return { ext: (t.match(/: extension/g) || []).length, jee: (t.match(/: JEE-level set/g) || []).length,
    titles: [...document.querySelectorAll('.pack-card h3')].slice(0, 3).map(e => e.innerText) };
});
check(lib.ext === 0, `the Library list shows no ": extension" string (${lib.ext} found)`);
check(lib.jee === 0, `the Library list shows no ": JEE-level set" string (${lib.jee} found)`);
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 4200));
const hub = await p.evaluate(() => ({
  badges: document.querySelectorAll('[data-works-no-ai]').length,
  counter: Number((document.querySelector('[data-working-count]') || {}).textContent),
  line: (document.querySelector('#content').innerText.match(/helpers listed[^\n]*/) || [''])[0]
}));
check(hub.badges > 0, `working tool cards carry a visible "Works without AI" badge (${hub.badges})`);
check(hub.counter === hub.badges, `the counter equals the visible badge count (${hub.counter} vs ${hub.badges})`);
check(/work without AI/.test(hub.line), `the line still reads as a sentence: ${hub.line}`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
