/* BATCH 769, PART D — the build must not claim to be offline-ready while it is not.
   Serves exactly what ships (the page alone, no sw.js, no manifest) and fails if the "Offline-ready"
   pill renders when navigator.serviceWorker.controller is absent. Also fails if the words
   "opens like an app, offline" or "Works offline" appear anywhere in the HTML.

   node tests/claims-769.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import os from 'os';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');

/* ---------- the source carries no standing claim ---------- */
check(!/opens like an app,\s*offline/i.test(html), 'the HTML does not say "opens like an app, offline"');
check(!/works offline/i.test(html), 'the HTML does not say "Works offline"');
check(/Offline use needs the service worker/i.test(html), 'the Settings install sentence says what offline use needs');
check(/data-offline-slot="1"/.test(html), 'the header keeps a slot for the pill instead of a standing claim');

/* ---------- and nothing renders without a worker ----------
   The workset carries a sw.js for later batches; the shipped zip and the branch do not. So this test
   serves a directory holding only the page, which is exactly what a student downloads today. */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claims769-'));
fs.copyFileSync(path.join(ROOT, PAGE), path.join(tmp, PAGE));
check(!fs.existsSync(path.join(tmp, 'sw.js')), 'the served directory has no service worker, as shipped');

const { srv, port } = await serve(tmp);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

for (const route of ['#today', '#settings', '#chapter/phy-11-01']) {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}${route}`, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 900));
  const seen = await page.evaluate(async () => {
    let regs = -1;
    try { regs = (await navigator.serviceWorker.getRegistrations()).length; } catch (e) {}
    return {
      controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      regs,
      pill: !!document.querySelector('.status-pill'),
      text: document.body.innerText.includes('Offline-ready'),
      slot: !!document.querySelector('[data-offline-slot="1"]')
    };
  });
  check(seen.controller === false, `${route}: no service worker controls the page`, String(seen.controller));
  check(seen.pill === false && seen.text === false, `${route}: the Offline-ready pill does not render without a worker`,
    `pill=${seen.pill} text=${seen.text}`);
}

/* the pill is still reachable in code, so the batch that ships sw.js needs no new markup */
const ready = await page.evaluate(() => typeof window.caches !== 'undefined' && !!document.querySelector('[data-offline-slot="1"]'));
check(ready === true, 'the header slot and the Cache API are both there for the batch that ships the worker');

check(errors.length === 0, 'no page errors while checking the claims', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
