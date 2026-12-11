/* Batch 517: the "No-time relation" HOW line. node tests/notes-wording-fix.test.mjs */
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
const WANT = 'Pick it when t is neither given nor asked. Check signs and a = 0.';   /* the approved short-point wording */
const GONE = 'the two of u, v, a, s';

/* 1. the source carries the new sentence and nothing of the old one */
{
  const src = fs.readFileSync(path.join(ROOT, 'notes-sample.js'), 'utf8');
  ok('the module contains the new sentence exactly', src.includes(WANT), WANT.slice(0, 40) + '…');
  ok('the module no longer contains the old wording', !src.includes(GONE), GONE);
  ok('the module has no other "solve for the third" claim', !/solve for the third/.test(src), '');
}

/* 2. the rendered card shows it, and no other file repeats the wrong idea */
{
  const { srv, port } = await serve(ROOT);
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'w7-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  await page.goto(`http://127.0.0.1:${port}/candidate.html#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const card = await page.evaluate(() => {
    const c = [...document.querySelectorAll('[data-nsx-card]')].find(e => e.getAttribute('data-nsx-card') === 'No-time relation');
    if (!c) return null;
    const rows = [...c.querySelectorAll('.nsx-row')].map(r => ({ k: r.querySelector('b').textContent, v: r.querySelector('span').textContent }));
    return { text: c.innerText, rows, formula: c.querySelector('[data-nsx-formula]').textContent };
  });
  ok('the No-time relation card renders', !!card, card ? '' : 'missing');
  ok('the card shows the corrected sentence', !!card && card.rows.some(r => r.v === WANT), card ? (card.rows.find(r => r.k === 'Note') || {}).v : '');
  ok('the page no longer shows the old wording', !!card && !card.text.includes(GONE), GONE);
  ok('the formula itself is unchanged', !!card && card.formula === 'v² = u² + 2as', card ? card.formula : '');
  ok('no page errors', errors.length === 0, errors[0] || 'none');

  /* the other files: look for the same "two known, solve for the third" idea */
  const files = [];
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    if (d.name === 'tests' || d.name === 'media' || d.name === 'shots' || d.name.startsWith('.')) return;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p); else if (/\.(html|js|mjs|json|md)$/.test(d.name)) files.push(p);
  });
  walk(ROOT);
  const hits = [];
  for (const f of files) {
    if (path.basename(f) === 'notes-sample.js') continue;
    const t = fs.readFileSync(f, 'utf8');
    ['solve for the third', 'two of u, v, a, s', 'the two of u', 'two known'].forEach(pat => { if (t.includes(pat)) hits.push(`${path.relative(ROOT, f)}: "${pat}"`); });
  }
  ok('no other file repeats the "two known, solve for the third" idea', hits.length === 0, hits.slice(0, 4).join(' | ') || `scanned ${files.length} files`);

  /* other routes unchanged */
  const baseline = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'route-baseline-513.json'), 'utf8'));
  for (const route of Object.keys(baseline)) {
    await page.goto(`http://127.0.0.1:${port}/candidate.html${route}`, { waitUntil: 'domcontentloaded' }); await sleep(1300);
    const text = await page.evaluate(() => document.querySelector('#content')?.innerText || '');
    const h = crypto.createHash('sha256').update(text).digest('hex');
    ok(`${route}: rendered text unchanged`, h === baseline[route], h.slice(0, 12));
  }
  await browser.close();
  await srv.close?.();
}
{
  const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  ok('the full-content digest is still the one pinned in batch 519 (ebd70d68:97651)', html.includes('ebd70d68:97651'), '');
}
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
