/* Batch 681 — every shipped pack must map to a chapter, and the motion pack must map to its own chapter. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2]; const PAGE = process.argv[3] || 'candidate.html'; const TAG = process.argv[4] || 'build';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'cm681-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, l) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${l}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`, { waitUntil: 'domcontentloaded' });
await p.evaluate(async()=>{ if(window.__dataReady){try{await window.__dataReady;}catch(e){}} }).catch(()=>{});
await new Promise(r => setTimeout(r, 4000));
const r = await p.evaluate(() => {
  const map = packChapterMap();
  const unmapped = PACKS.filter(pk => !map[pk.id]).map(pk => pk.id);
  return { total: PACKS.length, mapped: PACKS.length - unmapped.length, unmapped, motion: map['motion'] || '' };
});
check(r.unmapped.length === 0, `every shipped pack maps to a chapter (${r.mapped}/${r.total}, unmapped: ${r.unmapped.join(', ') || 'none'})`);
check(r.motion === 'phy-11-03', `the motion pack maps to its own chapter (${r.motion})`);
check(await p.evaluate(() => { const m = packChapterMap(); const ids = Object.keys(m).map(k => m[k]); return ids.every(v => typeof v === 'string' && v.length > 0); }), 'no chapter id is empty');
check(await p.evaluate(() => packKlass(PACKS.find(x => x.id === 'motion')) === 11), 'the motion pack resolves to Class 11');
check(await p.evaluate(() => { const m = packChapterMap(); const v = Object.values(m); return new Set(v).size > 1; }), 'packs are not all mapped to one chapter');
console.log(`\n${TAG} TOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
