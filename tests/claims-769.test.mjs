/* BATCH 769 / 770 — the build must not claim more than it does.
   Batch 769 made the "Offline-ready" pill conditional; batch 770 shipped the worker and the manifest,
   so the copy may now say the app opens without a network after the first visit. What must still hold:
   no standing "Offline-ready" pill element in the static markup, no "opens like an app, offline", no
   "Works offline", and the pill must not render on a page with no service worker.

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
check(/data-offline-slot="1"/.test(html), 'the header keeps a slot for the pill instead of a standing claim');
const staticHead = html.slice(0, html.indexOf('<script'));
check(!/class="status-pill"/.test(staticHead), 'no status pill element is written into the static markup');
check(/After the first visit it opens without a network|opens without a network after the first visit/i.test(html),
  'the install sentence says the app opens without a network after the first visit');
check(/serviceWorker/.test(html), 'the page still registers a worker');

/* ---------- and nothing renders without a worker ----------
   Served from a directory with the page alone: no sw.js, so no controller can exist. */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claims769-'));
fs.copyFileSync(path.join(ROOT, PAGE), path.join(tmp, PAGE));
check(!fs.existsSync(path.join(tmp, 'sw.js')), 'the served directory has no service worker');

const { srv, port } = await serve(tmp);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

for (const route of ['#today', '#settings', '#chapter/phy-11-01']) {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}${route}`, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 900));
  const seen = await page.evaluate(() => ({
    controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
    pill: !!document.querySelector('.status-pill'),
    text: document.body.innerText.includes('Offline-ready')
  }));
  check(seen.controller === false, `${route}: no service worker controls the page`, String(seen.controller));
  check(seen.pill === false && seen.text === false, `${route}: the Offline-ready pill does not render without a worker`,
    `pill=${seen.pill} text=${seen.text}`);
}

/* the pill is reachable in code, so the shipped worker is what turns it on */
const ready = await page.evaluate(() => typeof window.caches !== 'undefined' && !!document.querySelector('[data-offline-slot="1"]'));
check(ready === true, 'the header slot and the Cache API are both there for the worker to fill');

check(errors.length === 0, 'no page errors while checking the claims', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
