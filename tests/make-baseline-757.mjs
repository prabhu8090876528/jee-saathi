/* Batch 757 — record the layout baseline from the BASE build (s753) for the drift check.
   node tests/make-baseline-757.mjs <BASE_ROOT> <OUT.json> */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';

const ROOT = process.argv[2];
const OUT = process.argv[3] || 'tests/baseline-757.json';
const ROUTES = ['today', 'library', 'practice'];

const boxer = () => {
  const out = [];
  const root = document.querySelector('#content');
  if (!root) return out;
  const els = [root, ...root.querySelectorAll('*')];
  const seen = new Map();
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 && r.height < 1) continue;
    const txt = (el.textContent || '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 40);
    const par = el.parentElement ? (el.parentElement.textContent || '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 30) : '';
    const base = par + '>' + el.tagName + '|' + txt;
    const n = (seen.get(base) || 0) + 1; seen.set(base, n);
    out.push({ k: base + '|' + n, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
  }
  return out;
};

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b757-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
const res = {};
for (const r of ROUTES) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#${r}`, { waitUntil: 'domcontentloaded' });
  await new Promise(x => setTimeout(x, 3200));
  res[r] = await p.evaluate(boxer);
  console.log(r, 'elements', res[r].length);
}
await b.close(); srv.close();
fs.writeFileSync(OUT, JSON.stringify(res));
console.log('baseline written to', OUT);
