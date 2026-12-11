/* Batch 516: no label in either diagram may touch another label, the axis or a drawn line.
 * node tests/notes-label-fix.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const BASE = `http://127.0.0.1:${port}/candidate.html`;

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nl-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const measure = () => {
  const out = [];
  document.querySelectorAll('.nsx svg').forEach((svg, si) => {
    const texts = [...svg.querySelectorAll('text')].map(t => {
      const b = t.getBBox();
      return { txt: t.textContent, x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const segs = [];
    svg.querySelectorAll('line').forEach(l => segs.push({
      k: l.dataset.leg ? 'leg ' + l.dataset.leg : (l.dataset.tmark !== undefined || l.dataset.vmark !== undefined ? 'tick mark' : 'axis'),
      x1: +l.getAttribute('x1'), y1: +l.getAttribute('y1'), x2: +l.getAttribute('x2'), y2: +l.getAttribute('y2')
    }));
    const pl = svg.querySelector('[data-line]');
    if (pl) {
      const pts = pl.getAttribute('points').trim().split(/\s+/).map(q => q.split(',').map(Number));
      for (let i = 0; i < pts.length - 1; i++) segs.push({ k: 'the v–t line', x1: pts[i][0], y1: pts[i][1], x2: pts[i + 1][0], y2: pts[i + 1][1] });
    }
    const vb = svg.viewBox.baseVal, rect = svg.getBoundingClientRect(), scale = rect.width / vb.width;
    const minFont = Math.min(...[...svg.querySelectorAll('text')].map(t => parseFloat(t.getAttribute('font-size')) * scale));
    out.push({ si, texts, segs, minFont: +minFont.toFixed(2) });
  });
  return out;
};
const hits = (t, s) => {
  const minx = Math.min(s.x1, s.x2), maxx = Math.max(s.x1, s.x2), miny = Math.min(s.y1, s.y2), maxy = Math.max(s.y1, s.y2);
  if (maxx < t.x || minx > t.x + t.w || maxy < t.y || miny > t.y + t.h) return false;
  for (let i = 0; i <= 60; i++) {
    const u = i / 60, x = s.x1 + (s.x2 - s.x1) * u, y = s.y1 + (s.y2 - s.y1) * u;
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return true;
  }
  return false;
};

for (const [W, H] of [[390, 900], [1280, 900]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const svgs = await page.evaluate(measure);
  ok(`${W}px: both diagrams render`, svgs.length === 2, String(svgs.length));
  for (const s of svgs) {
    const name = s.si === 0 ? 'number line' : 'v–t graph';
    const overlaps = [];
    for (let i = 0; i < s.texts.length; i++) {
      for (let j = i + 1; j < s.texts.length; j++) {
        const a = s.texts[i], b = s.texts[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlaps.push(`${a.txt} × ${b.txt}`);
      }
    }
    ok(`${W}px ${name}: no two labels overlap`, overlaps.length === 0, overlaps.slice(0, 3).join(' | ') || `${s.texts.length} labels`);
    const lineHits = [];
    s.texts.forEach(t => s.segs.forEach(seg => { if (hits(t, seg)) lineHits.push(`"${t.txt}" on ${seg.k}`); }));
    ok(`${W}px ${name}: no label touches the axis, a tick mark or a drawn line`, lineHits.length === 0, lineHits.slice(0, 3).join(' | ') || 'clear');
    ok(`${W}px ${name}: every label is at least 11 px effective`, s.minFont >= 11, `${s.minFont} px`);
  }
  ok(`${W}px: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '');
  await page.close();
}

/* 360 px still keeps the labels readable (the smallest phone in scope) */
{
  const page = await browser.newPage();
  await page.setViewport({ width: 360, height: 900 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const svgs = await page.evaluate(measure);
  ok('360px: every label is still at least 11 px effective', svgs.every(s => s.minFont >= 11), svgs.map(s => s.minFont).join(', '));
  await page.close();
}

/* other routes unchanged + digest */
{
  const baseline = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'route-baseline-513.json'), 'utf8'));
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  for (const route of Object.keys(baseline)) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' }); await sleep(1400);
    const text = await page.evaluate(() => document.querySelector('#content')?.innerText || '');
    const h = crypto.createHash('sha256').update(text).digest('hex');
    ok(`${route}: rendered text unchanged`, h === baseline[route], h.slice(0, 12));
  }
  await page.close();
}
{
  const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  ok('the full-content digest is still the one pinned in batch 519 (ebd70d68:97651)', html.includes('ebd70d68:97651'), '');
}

await browser.close();
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
