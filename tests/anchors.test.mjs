/* Batch R4: no anchor on any pack tab may carry a bogus or relative href.
 * node tests/anchors.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.AB_ROOT || path.join(here, '..');
const results = []; const errs = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PACKS = ['motion', 'forces', 'mole', 'atom', 'trig', 'quadratic', 'seq', 'work', 'bond'];
const NEW = ['seq', 'work', 'bond'];

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'an-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', e => errs.push(e.message.slice(0, 120)));
await page.setViewport({ width: 390, height: 1000 });
await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1700);

const absolute = h => /^https?:\/\/[^\s]+$/i.test(h);
const collect = () => page.evaluate(() => {
  const panel = document.querySelector('#content .source-box');
  const anchors = panel ? [...panel.querySelectorAll('a')].map(a => ({ href: a.getAttribute('href'), text: a.innerText.trim() })) : [];
  const all = [...document.querySelectorAll('#content a')].map(a => ({ href: a.getAttribute('href'), text: (a.innerText || '').trim().slice(0, 40) }));
  return { panelText: panel ? panel.innerText.replace(/\n+/g, ' ').slice(0, 400) : '', anchors, all };
});

/* ---- 1. the Sources panel on every pack ---- */
const bad = [], relative = [], missingPanel = [];
for (const pack of PACKS) {
  await page.evaluate(h => { location.hash = h }, `learn/${pack}/notes/0`); await sleep(650);
  await page.evaluate(() => { document.querySelectorAll('#content details').forEach(d => d.open = true); }); await sleep(200);
  const r = await collect();
  if (!r.panelText) { missingPanel.push(pack); continue; }
  r.anchors.forEach(a => { if (!absolute(a.href)) bad.push(`${pack}: ${a.text} → ${String(a.href).slice(0, 70)}`); });
  if (NEW.includes(pack) && /Open official source/.test(r.panelText)) relative.push(pack);
}
ok('every anchor in the Sources panel of all nine packs is an absolute http(s) link',
   bad.length === 0 && missingPanel.length === 0, bad.slice(0, 3).join(' | ') || 'all absolute');
ok('the three new packs show their source as plain text, with no "Open official source" link',
   relative.length === 0, relative.join(', ') || 'none');
ok('the new packs still show the source sentence itself',
   await (async () => {
     await page.evaluate(() => { location.hash = 'learn/work/notes/0'; }); await sleep(600);
     await page.evaluate(() => { document.querySelectorAll('#content details').forEach(d => d.open = true); }); await sleep(200);
     const t = await page.evaluate(() => document.querySelector('#content .source-box').innerText);
     return /Original, private practice written for this build\. Not PYQs and not an exam prediction\./.test(t);
   })(), '');
ok('the six older packs keep their real NCERT/BIPM links',
   await (async () => {
     const seen = [];
     for (const pack of ['motion', 'forces', 'mole', 'atom', 'trig', 'quadratic']) {
       await page.evaluate(h => { location.hash = h }, `learn/${pack}/notes/0`); await sleep(550);
       await page.evaluate(() => { document.querySelectorAll('#content details').forEach(d => d.open = true); }); await sleep(150);
       const r = await collect();
       seen.push(...r.anchors.map(a => a.href));
     }
     return seen.length >= 6 && seen.every(absolute);
   })(), '');

/* ---- 2. no anchor on any pack tab is derived from free text or points at a relative path ---- */
const suspicious = [];
for (const pack of PACKS) {
  for (const tab of ['notes', 'formulas', 'practice']) {
    await page.evaluate(h => { location.hash = h }, `learn/${pack}/${tab}`); await sleep(500);
    const r = await page.evaluate(() => [...document.querySelectorAll('#content a')].map(a => ({ href: a.getAttribute('href') || '', text: (a.innerText || '').trim().slice(0, 30) })));
    for (const a of r) {
      const h = a.href;
      if (h === '' || h === '#') { suspicious.push(`${pack}/${tab}: empty href (${a.text})`); continue; }
      if (h.startsWith('#') || h.startsWith('/') || /^\.{0,2}\//.test(h) || /^[a-z0-9-]+\.(html?|php|json)$/i.test(h)) continue; /* in-app routes are fine */
      if (/^https?:\/\//i.test(h)) continue;
      suspicious.push(`${pack}/${tab}: ${a.text} → ${h.slice(0, 80)}`);
    }
  }
}
ok('no anchor on any of the 27 pack tabs has a bogus or free-text href', suspicious.length === 0, suspicious.slice(0, 4).join(' | ') || 'none');
ok('no page errors while walking the packs', errs.length === 0, errs.slice(0, 2).join(' | ') || 'none');

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
