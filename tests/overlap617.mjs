/* Batch 617 item 3 — overlapping-element audit. Reports distinct selector pairs. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/v7';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ov617-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
const ROUTES = ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards'];
/* deliberate stacks: each is intended and excluded by selector */
const EXCLUDED = [
  ['#uc-dock', 'the Coach button is fixed above the content by design'],
  ['[data-recall-badge]', 'a badge sits on the nav tab corner by design'],
  ['[data-subject-dot]', 'a dot sits inside its row by design'],
];
const sel = el => el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ').filter(Boolean).slice(0, 2).join('.') : '');
const found = new Map();
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  for (const r of ROUTES) {
    await p.goto(`http://127.0.0.1:${port}/candidate.html#${r}`, { waitUntil: 'domcontentloaded' });
    await new Promise(x => setTimeout(x, 2400));
    const pairs = await p.evaluate(() => {
      const c = document.querySelector('#content');
      const els = [...c.querySelectorAll('p, h1, h2, h3, span, strong, a, button, input, select, .card')]
        .filter(x => x.offsetParent !== null && x.getBoundingClientRect().width > 0);
      const out = [];
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        const A = els[i], B = els[j];
        if (A.contains(B) || B.contains(A)) continue;
        const a = A.getBoundingClientRect(), b2 = B.getBoundingClientRect();
        const ox = Math.min(a.right, b2.right) - Math.max(a.left, b2.left);
        const oy = Math.min(a.bottom, b2.bottom) - Math.max(a.top, b2.top);
        if (ox > 2 && oy > 2) out.push([A, B].map(x => (x.id ? '#' + x.id : x.tagName.toLowerCase() + (x.className ? '.' + String(x.className).split(' ').filter(Boolean).slice(0, 2).join('.') : ''))).join(' | '));
      }
      return out;
    });
    pairs.forEach(k => { if (!found.has(k)) found.set(k, new Set()); found.get(k).add(`${w}:${r}`); });
  }
}
const keys = [...found.keys()].filter(k => !EXCLUDED.some(([sel]) => k.includes(sel)));
console.log('DISTINCT PAIRS ' + keys.length);
keys.slice(0, 40).forEach(k => console.log('  ' + k + '   [' + [...found.get(k)].slice(0, 3).join(', ') + ']'));
console.log('EXCLUDED ' + EXCLUDED.map(([s2, r]) => s2 + ' (' + r + ')').join('; '));
await b.close(); srv.close();
