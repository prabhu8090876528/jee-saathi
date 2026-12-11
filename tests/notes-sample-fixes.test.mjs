/* Batch 515: the v–t graph, its label sizes, the breadcrumb and the number-line legs.
 * node tests/notes-sample-fixes.test.mjs */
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
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nf-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

/* ---------- 1. the v–t line and the two shaded areas ---------- */
{
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const g = await page.evaluate(() => {
    const svg = document.querySelector('[data-vt-graph]');
    if (!svg) return null;
    const num = el => parseFloat(el.getAttribute('font-size'));
    const pts = svg.querySelector('[data-line="1"]').getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
    const tt = [...svg.querySelectorAll('[data-tmark]')].map(e => ({ v: +e.getAttribute('data-tmark'), x: +e.getAttribute('x1') }));
    const vt = [...svg.querySelectorAll('[data-vmark]')].map(e => ({ v: +e.getAttribute('data-vmark'), y: +e.getAttribute('y1') }));
    const areas = [...svg.querySelectorAll('[data-area]')].map(p => ({ id: p.getAttribute('data-area'), pts: p.getAttribute('points').trim().split(/\s+/).map(q => q.split(',').map(Number)) }));
    return { pts, tt, vt, areas };
  });
  ok('the v–t graph is present', !!g, g ? '' : 'missing');
  if (g) {
    /* linear maps recovered from the tick positions the drawing itself uses */
    const tx = t => { const a = g.tt[0], b = g.tt[g.tt.length - 1]; return a.x + (t - a.v) * (b.x - a.x) / (b.v - a.v); };
    const vy = v => { const a = g.vt.find(k => k.v === 4), b = g.vt.find(k => k.v === -4); return a.y + (v - 4) * (b.y - a.y) / (-4 - 4); };
    const xOf = t => { const a = g.tt[0], b = g.tt[g.tt.length - 1]; return (t - a.v) / (b.v - a.v); };
    ok('the line has three points at t = 0, 2, 4', g.pts.length === 3, JSON.stringify(g.pts));
    const want = [[0, 4], [2, 0], [4, -4]];
    let worst = 0;
    g.pts.forEach((p, i) => {
      /* invert: find t from the t-ticks, v from the v-ticks */
      const a = g.tt[0], b = g.tt[g.tt.length - 1];
      const t = a.v + (p[0] - a.x) * (b.v - a.v) / (b.x - a.x);
      const va = g.vt.find(k => k.v === 4), vb = g.vt.find(k => k.v === -4);
      const v = 4 + (p[1] - va.y) * (-4 - 4) / (vb.y - va.y);
      worst = Math.max(worst, Math.abs(t - want[i][0]), Math.abs(v - want[i][1]));
    });
    ok('the drawn points are (0,+4), (2,0), (4,−4) — i.e. v = 4 − 2t at t = 0, 2, 4', worst < 0.15, `worst deviation ${worst.toFixed(2)} in axis units`);
    /* the line must be straight: equal slopes over both halves */
    const slope1 = (g.pts[1][1] - g.pts[0][1]) / (g.pts[1][0] - g.pts[0][0]);
    const slope2 = (g.pts[2][1] - g.pts[1][1]) / (g.pts[2][0] - g.pts[1][0]);
    ok('the line is one straight segment (equal slopes)', Math.abs(slope1 - slope2) < 0.02, `${slope1.toFixed(3)} vs ${slope2.toFixed(3)}`);
    /* areas from the shaded polygons, converted through the same axis maps */
    const toTV = p => {
      const a = g.tt[0], b = g.tt[g.tt.length - 1];
      const va = g.vt.find(k => k.v === 4), vb = g.vt.find(k => k.v === -4);
      return [a.v + (p[0] - a.x) * (b.v - a.v) / (b.x - a.x), 4 + (p[1] - va.y) * (-4 - 4) / (vb.y - va.y)];
    };
    const areas = g.areas.map(a => {
      const P = a.pts.map(toTV);
      const ar = 0.5 * Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]));
      const sign = P.reduce((s, q, i) => s + q[1] * (P[(i + 1) % P.length][0] - q[0]), 0) > 0 ? 1 : -1;
      return { id: a.id, area: ar, sign, tMin: Math.min(...P.map(q => q[0])), tMax: Math.max(...P.map(q => q[0])) };
    });
    ok('two shaded areas exist, one above the axis (t 0–2) and one below (t 2–4)',
       areas.length === 2 && areas[0].tMin < 0.2 && Math.abs(areas[0].tMax - 2) < 0.2 && Math.abs(areas[1].tMin - 2) < 0.2 && Math.abs(areas[1].tMax - 4) < 0.2,
       JSON.stringify(areas.map(a => [a.id, a.tMin.toFixed(1), a.tMax.toFixed(1)])));
    ok('the first area is +4 m and the second is −4 m',
       Math.abs(areas[0].area - 4) < 0.2 && Math.abs(areas[1].area - 4) < 0.2 && areas[0].sign === 1 && areas[1].sign === -1,
       JSON.stringify(areas.map(a => ({ id: a.id, area: +a.area.toFixed(2), sign: a.sign }))));
    const cap2 = await page.evaluate(() => document.querySelectorAll('.nsx figcaption')[1].textContent);
    ok('the approved caption still states the same areas (+4 m and −4 m)',
       /area \+4 m/.test(cap2) && /area −4 m/.test(cap2) && /Displacement 0, distance 8 m/.test(cap2), cap2.slice(0, 90));
  }
  await page.close();
}

/* ---------- 2. no SVG text below 11 px effective at 390 and 360 ---------- */
for (const W of [390, 360]) {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: 900 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1400);
  const r = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.nsx svg').forEach(svg => {
      const vb = svg.viewBox.baseVal, rect = svg.getBoundingClientRect(), scale = rect.width / vb.width;
      const sizes = [...svg.querySelectorAll('text')].map(t => ({ eff: parseFloat(t.getAttribute('font-size')) * scale, txt: t.textContent.slice(0, 16) }));
      out.push({ scale: +scale.toFixed(3), min: +Math.min(...sizes.map(s => s.eff)).toFixed(2), smallest: sizes.sort((a, b) => a.eff - b.eff)[0], n: sizes.length });
    });
    return out;
  });
  ok(`${W}px: every SVG label is at least 11 px effective`, r.length === 2 && r.every(s => s.min >= 11), JSON.stringify(r.map(s => ({ min: s.min, n: s.n, txt: s.smallest.txt }))));
  ok(`${W}px: no horizontal scroll`, (await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)), '');
  await page.close();
}

/* ---------- 3. breadcrumb ---------- */
{
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1400);
  const crumb = await page.evaluate(() => document.querySelector('#fd-screen').textContent);
  ok('the breadcrumb carries exactly one separator', (crumb.match(/\//g) || []).length === 1 && /^\/ \S/.test(crumb), JSON.stringify(crumb));
  await page.goto(`${BASE}#revision`, { waitUntil: 'domcontentloaded' }); await sleep(1200);
  const other = await page.evaluate(() => document.querySelector('#fd-screen').textContent);
  ok('other routes keep their own single separator', (other.match(/\//g) || []).length === 1, JSON.stringify(other));
  await page.close();
}

/* ---------- 4. the number-line legs map to the four (start, end) pairs ---------- */
for (const W of [390, 360]) {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: 900 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1400);
  const nl = await page.evaluate(() => {
    const svg = document.querySelector('.nsx figure svg');
    const ticks = [...svg.querySelectorAll('[data-tmark]')].map(e => ({ v: +e.getAttribute('data-tmark'), x: +e.getAttribute('x1') }));
    const legs = [...svg.querySelectorAll('[data-leg]')].map(g => {
      const line = g.querySelector('line');
      return { leg: +g.getAttribute('data-leg'), from: +g.getAttribute('data-from'), to: +g.getAttribute('data-to'),
               x1: +line.getAttribute('x1'), x2: +line.getAttribute('x2') };
    });
    const legend = document.querySelector('.nsx-legend')?.textContent || '';
    const cap = document.querySelectorAll('.nsx figcaption')[0].textContent;
    return { ticks, legs, legend, cap };
  });
  const xOf = m => { const a = nl.ticks.find(t => t.v === 0), b = nl.ticks.find(t => t.v === 3); return a.x + m * (b.x - a.x) / 3; };
  const want = [[0, 3], [3, -1], [-1, 0], [0, 2]];
  ok(`${W}px: four legs are drawn, numbered 1–4`, nl.legs.length === 4 && nl.legs.map(l => l.leg).join('') === '1234', nl.legs.map(l => l.leg).join(','));
  const pairsOk = nl.legs.every((l, i) => l.from === want[i][0] && l.to === want[i][1]);
  ok(`${W}px: the legs are 0→+3, +3→−1, −1→0 and 0→+2`, pairsOk, JSON.stringify(nl.legs.map(l => [l.from, l.to])));
  const drawnOk = nl.legs.every((l, i) => Math.abs(l.x1 - xOf(want[i][0])) < 0.6 && Math.abs(l.x2 - xOf(want[i][1])) <= 6);
  ok(`${W}px: the drawn arrow ends sit on those axis positions`, drawnOk,
     JSON.stringify(nl.legs.map(l => [l.x1.toFixed(1), l.x2.toFixed(1)])));
  ok(`${W}px: the approved caption and legend still say legs 1–3 are one closed trip and leg 4 is the final run`,
     /Legs 1–3 are one closed trip/i.test(nl.cap) && /Repeated 3 times/i.test(nl.cap) && /Leg 4: 0 → \+2 m/.test(nl.cap) &&
     /one trip, ×3/.test(nl.legend) && /final 0 → \+2 m/.test(nl.legend), nl.legend.slice(0, 60));
  await page.close();
}

/* ---------- 5. other routes unchanged (513 baseline), and the pins ---------- */
{
  const baseline = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'route-baseline-513.json'), 'utf8'));
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  for (const route of Object.keys(baseline)) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' }); await sleep(1400);
    const text = await page.evaluate(() => document.querySelector('#content')?.innerText || '');
    const h = crypto.createHash('sha256').update(text).digest('hex');
    ok(`${route}: rendered text unchanged`, h === baseline[route], `${h.slice(0, 12)} vs ${baseline[route].slice(0, 12)}`);
  }
  await page.close();
}
{
  const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  ok('the full-content digest is still the one pinned in batch 519 (ebd70d68:97651)', html.includes('ebd70d68:97651'), '');
  ok('the CSP is unchanged (media-src self, connect-src none)', /media-src 'self'/.test(html) && /connect-src 'none'/.test(html), '');
}

await browser.close();
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
