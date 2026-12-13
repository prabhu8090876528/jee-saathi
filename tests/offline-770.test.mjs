/* BATCH 770 / 771 — offline has to be true.
   Serves exactly what ships (candidate.html, sw.js, manifest.webmanifest, both icons) and checks:
   the worker controls the page, exactly one cache exists and its name carries the build sha, the app
   still renders offline, the pill appears only once a worker controls the page, every precached URL
   exists, the manifest parses with its icons present, and a second build replaces the first cache.

   Batch 771 fix: the cache assertions now WAIT for the new worker to finish activating. The moment a
   new worker installs, the old cache is still serving and the new one is empty, so an instant
   assertion marks a correct build as failed.

   The "no worker" case is served from a directory that has no sw.js, because Chromium does not route
   a service-worker script fetch through page-level request interception.

   node tests/offline-770.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const SRC = path.resolve(ROOT);
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/* ---------- the files ---------- */
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']) {
  check(fs.existsSync(path.join(SRC, f)), `${f} is in the zip`);
}
const buildSha = sha256(path.join(SRC, PAGE));
const swText = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8');
const swSha = (swText.match(/const BUILD = '([a-f0-9]{64})'/) || [])[1] || '';
check(swSha === buildSha, 'the worker carries the shipped candidate.html sha256', `${swSha.slice(0, 12)} vs ${buildSha.slice(0, 12)}`);

const shell = [...swText.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]).filter(n => /\.(html|webmanifest|png|json|js)$/.test(n));
const shellUnique = [...new Set(shell)];
check(shellUnique.length >= 4, 'the worker precaches a shell', shellUnique.join(', '));
const missingShell = shellUnique.filter(f => !fs.existsSync(path.join(SRC, f)));
check(missingShell.length === 0, 'every precached URL exists in the zip', missingShell.join(', '));

const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.webmanifest'), 'utf8'));
for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'background_color', 'theme_color', 'icons'])
  check(Object.prototype.hasOwnProperty.call(manifest, k), `the manifest carries ${k}`, String(manifest[k]).slice(0, 40));
check(manifest.display === 'standalone', 'the manifest opens standalone', manifest.display);
const iconSizes = (manifest.icons || []).map(i => i.sizes);
check(iconSizes.includes('192x192') && iconSizes.includes('512x512'), 'the manifest names a 192 and a 512 icon', iconSizes.join(', '));
const missingIcons = (manifest.icons || []).map(i => i.src.replace(/^\.\//, '')).filter(f => !fs.existsSync(path.join(SRC, f)));
check(missingIcons.length === 0, 'every icon the manifest names exists in the zip', missingIcons.join(', '));

/* ---------- a copy of the shipped files to serve, so the test can write a second build ---------- */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offline770-'));
for (const f of ['candidate.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'])
  if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(dir, f));

/* and a directory with the app but no worker, for the negative control */
const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'offline770-bare-'));
fs.copyFileSync(path.join(SRC, PAGE), path.join(bare, 'candidate.html'));

const { srv, port } = await serve(dir);
const { srv: srvBare, port: portBare } = await serve(bare);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const url = `http://127.0.0.1:${port}/candidate.html`;

/* poll until the page reports done, or give up after `ms`. The argument goes through evaluate. */
async function until(page, fn, arg, ms = 15000, step = 250) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < ms) {
    try { last = await page.evaluate(fn, arg); } catch (e) { last = { done: false, error: String(e).slice(0, 80) }; }
    if (last && last.done) return last;
    await wait(step);
  }
  return last || { done: false };
}

/* ---------- the pill must not render without a controller ---------- */
const browser2 = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const noSw = await browser2.newPage();
await noSw.setViewport({ width: 430, height: 900 });
await noSw.goto(`http://127.0.0.1:${portBare}/candidate.html#today`, { waitUntil: 'load' });
await wait(1200);
const blind = await noSw.evaluate(async () => ({
  controller: !!navigator.serviceWorker.controller,
  regs: (await navigator.serviceWorker.getRegistrations()).length,
  pill: !!document.querySelector('.status-pill'),
  text: document.body.innerText.includes('Offline-ready')
}));
check(blind.controller === false, 'with no sw.js shipped there is no controller', String(blind.controller));
check(blind.regs === 0, 'no registration exists without the worker file', String(blind.regs));
check(blind.pill === false && blind.text === false, 'the pill does not render without a controller', `pill=${blind.pill}`);
await browser2.close();

/* ---------- the real page: worker, cache, pill ---------- */
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

await page.goto(url + '#today', { waitUntil: 'load' });
await page.evaluate(() => navigator.serviceWorker.ready);
await wait(1200);
await page.reload({ waitUntil: 'load' });

/* wait for the worker to be in control with exactly the cache this build names */
const settled = await until(page, async (sha) => {
  const keys = await caches.keys();
  const want = 'jee-saathi-' + sha;
  const controlled = !!navigator.serviceWorker.controller;
  return { done: controlled && keys.length === 1 && keys[0] === want, keys, controlled };
}, buildSha, 15000);
const live = await page.evaluate(async () => ({
  controller: !!navigator.serviceWorker.controller,
  regs: (await navigator.serviceWorker.getRegistrations()).length,
  caches: await caches.keys(),
  pill: !!document.querySelector('.status-pill'),
  pillText: (document.querySelector('.status-pill') || {}).textContent || '',
  doc: !!(await caches.match(location.origin + '/candidate.html'))
}));
check(live.controller === true, 'a service worker controls the page', String(live.controller));
check(live.regs === 1, 'exactly one registration', String(live.regs));
check(live.caches.length === 1, 'exactly one cache exists', `${live.caches.join(', ')} (waited: ${settled.done})`);
check(live.caches[0] === 'jee-saathi-' + buildSha, 'the cache name carries the build sha', live.caches[0]);
check(live.pill === true && /Offline-ready/.test(live.pillText), 'the pill renders once a worker controls the page', live.pillText.trim());
check(live.doc === true, 'the app document is in the cache');

/* ---------- offline ---------- */
await page.setOfflineMode(true);
await page.reload({ waitUntil: 'load' }).catch(() => {});
await wait(1400);
const offline = await page.evaluate(() => {
  const c = document.querySelector('#content');
  const text = c ? c.innerText : '';
  return { text: text.slice(0, 200), hasHome: /tasks done today|This week|Practise/i.test(text), pill: !!document.querySelector('.status-pill') };
});
check(offline.hasHome, 'the app still renders Home with the network off', offline.text.replace(/\s+/g, ' ').slice(0, 70));
check(offline.pill === true, 'the pill still shows offline, because the cache is serving the page');
await page.setOfflineMode(false);

/* ---------- a second build replaces the first cache ---------- */
const htmlB = fs.readFileSync(path.join(dir, 'candidate.html'), 'utf8').replace('</body>', '<!-- BUILD-B-MARKER --></body>');
fs.writeFileSync(path.join(dir, 'candidate.html'), htmlB);
const shaB = crypto.createHash('sha256').update(htmlB).digest('hex');
fs.writeFileSync(path.join(dir, 'sw.js'), swText.replace(swSha, shaB));

/* one reload lets the browser fetch sw.js and install the new worker; the assertion below waits for
   its activate step to finish and the old cache to be gone — the real sequence is: old cache plus a
   new empty one first, then only the new cache with its files. */
await page.reload({ waitUntil: 'load' });
let swapped = await until(page, async (sha) => {
  const keys = await caches.keys();
  const want = 'jee-saathi-' + sha;
  const marker = document.documentElement.outerHTML.includes('BUILD-B-MARKER');
  return { done: keys.length === 1 && keys[0] === want && marker, keys, marker };
}, shaB, 15000);
if (!swapped.done) {
  await page.reload({ waitUntil: 'load' });
  swapped = await until(page, async (sha) => {
    const keys = await caches.keys();
    const want = 'jee-saathi-' + sha;
    const marker = document.documentElement.outerHTML.includes('BUILD-B-MARKER');
    return { done: keys.length === 1 && keys[0] === want && marker, keys, marker };
  }, shaB, 15000);
}

const after = await page.evaluate(async () => ({
  caches: await caches.keys(),
  marker: document.documentElement.outerHTML.includes('BUILD-B-MARKER'),
  controller: !!navigator.serviceWorker.controller
}));
check(after.caches.length === 1, 'after the second build exactly one cache remains', `${after.caches.join(', ')} (waited: ${swapped.done})`);
check(after.caches[0] === 'jee-saathi-' + shaB, 'the old cache is gone and the new one is in its place',
  `${live.caches[0].slice(0, 20)}… -> ${(after.caches[0] || '').slice(0, 20)}…`);
check(after.marker === true, 'the page now serves the second build, not the first', String(after.marker));

check(errors.length === 0, 'no page errors across the whole run', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
srvBare.close();
fs.rmSync(dir, { recursive: true, force: true });
fs.rmSync(bare, { recursive: true, force: true });
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
