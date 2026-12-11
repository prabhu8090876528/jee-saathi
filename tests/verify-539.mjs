/* Batch 536 — the two refusal proofs, in one run.
 *   A. the trust anchor still refuses the OLD numbers (696 resources / 11 packs / 75 chapters)
 *   B. eight tampers on the kinext pack, each must be refused
 * node tests/verify-536.mjs
 */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P536_ROOT || path.join(here, '..');
const BASE = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const blockRe = id => new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>');
const getBlock = (html, id) => JSON.parse(html.match(blockRe(id))[1]);
const setBlock = (html, id, obj) => html.replace(blockRe(id), (m, body) => '<script id="' + id + '" type="application/json">' + JSON.stringify(obj) + '</script>');

/* open a build and ask the boundary about the pack */
async function probe(html, chapter) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v536-'));
  for (const f of fs.readdirSync(ROOT)) {
    if (f === 'candidate.html' || f === 'tests' || f === 'shots' || f === 'media') continue;
    const src = path.join(ROOT, f);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(dir, f));
  }
  fs.writeFileSync(path.join(dir, 'candidate.html'), html);
  const { srv, port } = await serve(dir);
  const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'v536b-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
  await p.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  await p.evaluate(() => { location.hash = 'practice'; }); await sleep(400);
  const state = await p.evaluate((ch) => {
    const m = window.AarohReviewWorkspace.membership(ch);
    return { ok: m.ok, reason: m.reason, single: (m.single || []).length };
  }, chapter);
  /* and the question itself, through the real practice path */
  const q = await p.evaluate(() => {
    try { startQuiz(['kinext-0'], 'Single retained question'); } catch (e) { return { err: String(e.message) }; }
    const el = document.querySelector('[data-pilot-qid]');
    return { qid: el ? el.getAttribute('data-pilot-qid') : null, blocked: (document.querySelector('[data-pilot-blocked]') || {}).innerText || '', body: (document.querySelector('#content') || {}).innerText || '' };
  });
  await sleep(600);
  const after = await p.evaluate(() => ({
    qid: (document.querySelector('[data-pilot-qid]') || { getAttribute: () => null }).getAttribute('data-pilot-qid'),
    blocked: (document.querySelector('[data-pilot-blocked]') || {}).innerText || '',
    text: ((document.querySelector('#content') || {}).innerText || '').slice(0, 120)
  }));
  await b.close(); srv.close();
  return { boundary: state, start: q, after };
}

console.log('=== A. the trust anchor still refuses the old numbers ===');
{
  const rs = getBlock(BASE, 'review-source');
  const variants = [
    ['a manifest with 696 resources', (m) => { m.resources = m.resources.slice(0, 696); }],
    ['a manifest with 11 packs', (m) => { m.packs = m.packs.slice(0, 11); }],
    ['a manifest with 75 chapters', (m) => { m.chapters = m.chapters.slice(0, 75); }]
  ];
  for (const [label, mutate] of variants) {
    const rs2 = JSON.parse(JSON.stringify(rs));
    mutate(rs2.manifest);
    const html = setBlock(BASE, 'review-source', rs2);
    const out = await probe(html, 'phy-11-03-ext');
    ok(label + ' is refused', out.boundary.ok === false, String(out.boundary.reason).slice(0, 150));
  }
}

console.log('\n=== B. tampers on the kinext pack ===');
{
  const packs = (() => { const i = BASE.indexOf('const PACKS = ['); const st = BASE.indexOf('[', i); let d = 0, en = -1; for (let k = st; k < BASE.length; k++) { if (BASE[k] === '[') d++; else if (BASE[k] === ']') { d--; if (d === 0) { en = k + 1; break; } } } return JSON.parse(BASE.slice(st, en)); })();
  const packIdx = packs.findIndex(p => p.id === 'kinext');
  const setPacks = (html, arr) => { const i = html.indexOf('const PACKS = ['); const st = html.indexOf('[', i); let d = 0, en = -1, inStr = false, esc = false; for (let k = st; k < html.length; k++) { const ch = html[k]; if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') { inStr = true; continue; } if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } } } return html.slice(0, st) + JSON.stringify(arr) + html.slice(en); };

  const tampers = [
    ['one word of a stem', (P, R) => { P[packIdx].questions[0][0] = P[packIdx].questions[0][0].replace('trains', 'trains'); P[packIdx].questions[0][0] = P[packIdx].questions[0][0].replace('60 km/h and 40', '60 km/h and 41'); }],
    ['one option', (P, R) => { P[packIdx].questions[1][1][0] = P[packIdx].questions[1][1][0].replace('10', '11'); }],
    ['the key', (P, R) => { P[packIdx].questions[2][2] = (P[packIdx].questions[2][2] + 1) % 4; }],
    ['a clue', (P, R) => { R.questions['kinext-3'].clues.en[0] = 'A changed first clue.'; }],
    ['the solution', (P, R) => { R.questions['kinext-4'].solution.en = 'A changed solution.'; }],
    ['the stemHi', (P, R) => { R.questions['kinext-5'].stemHi = 'Ek badla hua Hinglish stem.'; }],
    ['a review-pin', (P, R, RP) => { RP.pins['JEE SAATHI:kinext:page:0'] = 'deadbeef:1'; }],
    ['a removed full-pin', (P, R, RP, FP) => { delete FP.pins['JEE SAATHI:kinext:question:0']; }]
  ];
  for (const [label, mutate] of tampers) {
    const P = JSON.parse(JSON.stringify(packs));
    const R = getBlock(BASE, 'pack-content');
    const RP = getBlock(BASE, 'review-pins');
    const FP = getBlock(BASE, 'full-pins');
    mutate(P, R, RP, FP);
    let html = setPacks(BASE, P);
    html = setBlock(html, 'pack-content', R);
    html = setBlock(html, 'review-pins', RP);
    html = setBlock(html, 'full-pins', FP);
    const out = await probe(html, 'phy-11-03-ext');
    const refused = out.boundary.ok === false || (out.after.qid === null);
    const why = out.boundary.ok === false ? out.boundary.reason : ('question did not open: ' + (out.after.blocked || out.after.text).slice(0, 90));
    ok('tamper: ' + label + ' → refused', refused, String(why).slice(0, 160));
  }

  /* the untampered build still opens the question, so the tampers above are the only difference */
  const clean = await probe(BASE, 'phy-11-03-ext');
  ok('control: the untampered build opens kinext-0', clean.boundary.ok === true && clean.after.qid === 'kinext-0', JSON.stringify({ ok: clean.boundary.ok, qid: clean.after.qid }));
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
