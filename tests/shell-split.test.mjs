/* Batch 658 — shell checks for the SPLIT build (the single build keeps shell-643).
   Same intent, split-aware expectations: the worker's version, the split file set, the offline pill. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/v58/dist-split';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const base = `http://127.0.0.1:${port}`;

/* A. the worker file itself */
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const version = (sw.match(/const VERSION = '([^']+)'/) || [])[1] || '';
check(/^\d+$/.test(version), `the split worker declares a version (${version})`);
check(sw.includes('./index.html'), 'the shell list names index.html');
check(/data\/[a-z0-9-]+\.js/.test(sw), 'the shell list includes the data files');
check(/app\/\d+\.js/.test(sw), 'the shell list includes the app scripts');
const cached = (sw.match(/const SHELL = \[([\s\S]*?)\]/) || [])[1] || '';
check(!/groq|openrouter|workers\.dev|api\./i.test(cached), 'no AI or key host is in the cached file list');

/* B. the page boots, paints a shell and then the app */
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'shs-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p); await p.setViewport({ width: 390, height: 900 });
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
await p.goto(`${base}/index.html#today`, { waitUntil: 'domcontentloaded' });
await p.evaluate(async () => { if (window.__dataReady) { try { await window.__dataReady; } catch (e) {} } });
await new Promise(r => setTimeout(r, 2500));
check(await p.evaluate(() => !document.getElementById('boot-cover')), 'the loading cover is removed after the gate');
check(await p.evaluate(() => typeof PACKS !== 'undefined' && PACKS.length > 0), 'the packs are present after the gate');
check(await p.evaluate(() => typeof window.getData === 'function'), 'the getData accessor exists');
check(await p.evaluate(() => { try { window.getData('__nope__'); return false; } catch (e) { return /before the data gate opened/.test(e.message); } }), 'getData throws a clear error for an unknown name');

/* C. the offline pill */
const cdp = await p.target().createCDPSession(); await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await p.evaluate(() => window.dispatchEvent(new Event('offline')));
await new Promise(r => setTimeout(r, 700));
check(await p.evaluate(() => /offline/i.test(document.body.innerText)), 'the offline pill appears when offline');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await p.evaluate(() => window.dispatchEvent(new Event('online')));
await new Promise(r => setTimeout(r, 700));
check(await p.evaluate(() => !/Offline\. Your notes and progress still work/i.test(document.body.innerText)), 'the pill clears when back online');
await ctx.close(); await b.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
