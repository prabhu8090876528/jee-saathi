/* Batch 667 — worker update on the split build: A installed, B served in its place, reload, then offline.
   Run: node tests/worker-update-667.mjs   (expects a sibling dist-split/) */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { execSync } from 'child_process';
const ROOT = process.cwd();
const SWAP = path.join(ROOT, 'swap');
execSync(`rm -rf ${SWAP} && cp -r ${path.join(ROOT, 'dist-split')} ${SWAP}`);
const { srv, port } = await serve(SWAP);
const base = `http://127.0.0.1:${port}`;
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'u667-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
let pass = 0, fail = 0;
const check = (ok, l) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${l}`); ok ? pass++ : fail++; };

/* (a) build A online for 20 s */
await p.goto(`${base}/index.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 20000));
const before = await p.evaluate(async () => {
  const names = await caches.keys(); let n = 0;
  for (const k of names) { const c = await caches.open(k); n += (await c.keys()).length; }
  return { names, entries: n, controller: !!navigator.serviceWorker.controller };
});
console.log('A: caches', JSON.stringify(before.names), 'entries', before.entries, 'controller', before.controller);
check(before.names.length > 0 && before.entries > 0, `build A installed a cache (${before.names.join(',')} · ${before.entries} entries)`);

/* (b) build B: one visible string changed + bumped worker version, served in place of A */
const B = path.join(ROOT, 'buildB');
execSync(`rm -rf ${B} && cp -r ${path.join(ROOT, 'dist-split')} ${B} && sed -i 's/Your next clear step./Your next clear step. UPDATED667/' ${B}/app/04.js && sed -i "s/const VERSION = '[0-9]*'/const VERSION = '667'/" ${B}/sw.js`);
check(fs.readFileSync(path.join(B, 'sw.js'), 'utf8') !== fs.readFileSync(path.join(ROOT, 'dist-split', 'sw.js'), 'utf8'),
  'build B has a different worker file and cache version');
execSync(`rm -rf ${SWAP} && cp -r ${B} ${SWAP}`);

/* (c) reload online, then offline */
async function reload() { await p.reload({ waitUntil: 'domcontentloaded' }).catch(() => {}); await new Promise(r => setTimeout(r, 10000)); }
await reload(); await reload();
const ctl = await p.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration();
  return { controlled: !!navigator.serviceWorker.controller, state: reg && reg.active && reg.active.state }; });
console.log('controller after reloads:', JSON.stringify(ctl));
check(ctl.controlled && ctl.state === 'activated', `the new worker controls the page after the reloads (${ctl.state})`);
const after = await p.evaluate(async () => { const names = await caches.keys(); let n = 0;
  for (const k of names) { const c = await caches.open(k); n += (await c.keys()).length; } return { names, entries: n }; });
console.log('B: caches', JSON.stringify(after.names), 'entries', after.entries);
check(after.names.every(n => n.includes('667')), `the old cache was deleted (${after.names.join(',')})`);

const cdp = await p.target().createCDPSession(); await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await p.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
await new Promise(r => setTimeout(r, 4000));
const off = await p.evaluate(() => ({ len: (document.querySelector('#content') || document.body).innerText.length }));
console.log('offline:', JSON.stringify(off));
check(off.len > 500, `home screen appears offline (${off.len} chars)`);
const cachedScript = await p.evaluate(async () => {
  const names = await caches.keys();
  for (const n of names) { const c = await caches.open(n); const r = await c.match('./app/04.js'); if (r) { const t = await r.text(); return { name: n, hasNew: t.includes('UPDATED667') }; } }
  return { name: 'none', hasNew: false };
});
console.log('cached app/04.js:', JSON.stringify(cachedScript));
check(cachedScript.hasNew, `the cache holds the NEW app script (${cachedScript.name})`);

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
