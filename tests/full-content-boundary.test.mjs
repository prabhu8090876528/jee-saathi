/* Batch U: the full-content boundary, tamper by tamper, through the real app in Chrome.
 * node tests/full-content-boundary.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.U_ROOT || path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');

/* ---------- one harness that loads a candidate build and reports what the boundary does ---------- */
async function probe(html, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'u-'));
  for (const f of fs.readdirSync(ROOT)) {
    if (f === 'candidate.html') continue;
    const src = path.join(ROOT, f);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(dir, f));
  }
  fs.writeFileSync(path.join(dir, 'candidate.html'), html);
  const { srv, port } = await serve(dir);
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ub-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' });
  await sleep(1600);
  await page.evaluate(() => { location.hash = 'practice'; }); await sleep(500);
  await page.evaluate(() => { startQuiz(['seq-0'], 'Single retained question'); }); await sleep(800);
  const state = await page.evaluate(() => ({
    qid: (document.querySelector('[data-pilot-qid]') || {}).getAttribute
      ? document.querySelector('[data-pilot-qid]').getAttribute('data-pilot-qid') : null,
    toast: (document.querySelector('.toast') || {}).innerText || '',
    blocked: (document.querySelector('[data-pilot-blocked]') || {}).innerText || ''
  }));
  await browser.close(); srv.close();
  return state;
}
const opens = s => s.qid === 'seq-0';
const refuses = (s, needle) => !s.qid && (s.toast + ' ' + s.blocked).indexOf(needle) >= 0;

/* ---------- helpers that edit one field inside one JSON block ---------- */
function editBlock(html, id, fn) {
  const re = new RegExp('(<script id="' + id + '" type="application/json">)([\\s\\S]*?)(</script>)');
  const m = html.match(re);
  const data = JSON.parse(m[2]);
  fn(data);
  return html.slice(0, m.index) + m[1] + JSON.stringify(data) + m[3] + html.slice(m.index + m[0].length);
}
function editPacks(html, fn) {
  const start = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
  let depth = 0, end = start, inStr = false, esc = false;
  for (let k = start; k < html.length; k++) {
    const ch = html[k];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) { end = k + 1; break; } }
  }
  const packs = JSON.parse(html.slice(start, end));
  fn(packs);
  return html.slice(0, start) + JSON.stringify(packs) + html.slice(end);
}

/* ---------- the control must open ---------- */
const control = await probe(base, 'control');
ok('the untampered build opens the quiz', opens(control), control.toast || control.blocked.slice(0, 60));

/* ---------- the eleven required tampers ---------- */
const tampers = [
  ['one character in stemHi', h => editBlock(h, 'pack-content', d => { d.questions['seq-0'] ? null : null; d.questions['work-15'].stemHi = d.questions['work-15'].stemHi.replace('Ek', 'Ik'); }), 'work:question:15 stemHi'],
  ['one character in one optionsHi entry', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].optionsHi[0] = 'X' + d.questions['work-15'].optionsHi[0]; }), 'work:question:15 optionsHi'],
  ['one character in clue en 1', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].clues.en[0] = d.questions['work-15'].clues.en[0] + '!'; }), 'work:question:15 cluesEn'],
  ['one character in clue en 2', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].clues.en[1] = d.questions['work-15'].clues.en[1] + '.'; }), 'work:question:15 cluesEn'],
  ['one character in clue hi 1', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].clues.hi[0] = d.questions['work-15'].clues.hi[0] + '?'; }), 'work:question:15 cluesHi'],
  ['one character in clue hi 2', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].clues.hi[1] = d.questions['work-15'].clues.hi[1] + '.'; }), 'work:question:15 cluesHi'],
  ['one character in solution.hi', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].solution.hi = d.questions['work-15'].solution.hi.replace('isliye', 'islie'); }), 'work:question:15 solutionHi'],
  ['one character in conditions.en', h => editBlock(h, 'pack-content', d => { d.questions['work-15'].conditions.en[0] = d.questions['work-15'].conditions.en[0].replace('20 N', '20 n'); }), 'work:question:15 conditionsEn'],
  ['the answer key changed in the pack data', h => editPacks(h, p => { const q = p.find(x => x.id === 'work').questions[15]; q[2] = (q[2] + 1) % 4; }), 'work:question:15 answer'],
  ['two options swapped', h => editPacks(h, p => { const q = p.find(x => x.id === 'work').questions[15]; const t = q[1][0]; q[1][0] = q[1][1]; q[1][1] = t; }), 'work:question:15 options'],
  ['the baseline pin for one question dropped', h => editBlock(h, 'review-source', d => { d.baseline.resources = d.baseline.resources.filter(r => r.id !== 'JEE SAATHI:work:question:15'); }), 'resource identities are incomplete']
];

for (const [label, mutate, needle] of tampers) {
  const tampered = mutate(base);
  ok(`${label}: the build differs from the original`, tampered !== base, '');
  const state = await probe(tampered, label);
  ok(`${label} → refused, naming the field`, refuses(state, needle), (state.toast || state.blocked).replace(/\s+/g, ' ').slice(0, 110));
}

/* ---------- the earlier controls still fail closed ---------- */
{
  const h = editPacks(base, p => { const q = p.find(x => x.id === 'seq').questions[0]; q[0] = q[0].replace('AP', 'A P'); });
  const s = await probe(h, 'stem edit');
  ok('a one-character stem edit is still refused (now naming the field)',
     refuses(s, 'full content drift') && refuses(s, 'stem'), (s.toast || s.blocked).replace(/\s+/g, ' ').slice(0, 90));
}
{
  const h = editBlock(base, 'review-source', d => { d.baseline.resources = d.baseline.resources.filter(r => r.id !== 'JEE SAATHI:seq:question:0'); });
  const s = await probe(h, 'dropped baseline');
  ok('a dropped baseline entry is still refused', refuses(s, 'resource identities are incomplete'), (s.toast || s.blocked).replace(/\s+/g, ' ').slice(0, 90));
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
