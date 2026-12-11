/* Batch 757 — mat-11-04 "Principle of Mathematical Induction" content and wiring.
   node tests/content-757.test.mjs <ROOT> [PAGE] [TAG] */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';

const ROOT = process.argv[2];
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

/* ---------- 1. the pack, read out of the shipped source ---------- */
function sourceText() {
  const cand = path.join(ROOT, PAGE);
  let t = fs.existsSync(cand) ? fs.readFileSync(cand, 'utf8') : '';
  if (t.includes('const PACKS = [')) return t;
  const dirs = [path.join(ROOT, 'app')];
  for (const d of dirs) if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) {
    if (!/\.js$/.test(f)) continue;
    const s = fs.readFileSync(path.join(d, f), 'utf8');
    if (s.includes('const PACKS = [')) return t + '\n' + s;
  }
  return t;
}
const src = sourceText();
check(src.includes('const PACKS = ['), 'the shipped source carries the PACKS array');

function packsArray(text) {
  const st = text.indexOf('const PACKS = [') + 'const PACKS = '.length;
  let d = 0, en = null, inS = false, es = false;
  for (let k = st; k < text.length; k++) {
    const c = text[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } }
  }
  return JSON.parse(text.slice(st, en));
}
const PACKS = packsArray(src);
const pk = PACKS.find(p => p.id === 'induction');
check(!!pk, 'pack "induction" is present in the app data');
check(pk && pk.title === 'Principle of Mathematical Induction', 'pack title matches the chapter', pk && pk.title);
check(pk && /DRAFT/.test(String(pk.status || pk.subtitle || '')), 'pack carries its DRAFT status', pk && pk.subtitle);

const secs = (pk && pk.sections) || [], forms = (pk && pk.formulas) || [], qs = (pk && pk.questions) || [];
check(secs.length >= 9, 'sections >= 9', String(secs.length));
check(forms.length >= 16, 'formulas >= 16', String(forms.length));
check(qs.length >= 21, 'questions >= 21', String(qs.length));
check(secs.every(s => Array.isArray(s) && s.length === 4 && s.every(x => typeof x === 'string' && x.trim())), 'every section has [title, body, example, note]');
check(forms.every(f => Array.isArray(f) && f.length === 5 && f.every(x => typeof x === 'string' && x.trim())), 'every formula has [name, formula, when, units, worked use]');

let bad4 = 0, badAns = 0, badHint = 0, badSol = 0, badSrc = 0, badOpts = 0;
qs.forEach(q => {
  if (!Array.isArray(q) || q.length !== 6) { bad4++; return; }
  const [stem, opts, ans, hint, sol, source] = q;
  if (!Array.isArray(opts) || opts.length !== 4) bad4++;
  if (!(Number.isInteger(ans) && ans >= 0 && ans <= 3)) badAns++;
  if (typeof hint !== 'string' || !hint.trim()) badHint++;
  if (typeof sol !== 'string' || !sol.trim()) badSol++;
  if (typeof source !== 'string' || !source.trim()) badSrc++;
  if (new Set(opts.map(o => String(o).trim())).size !== 4) badOpts++;
});
check(bad4 === 0, 'every question has 4 options', String(qs.length - bad4) + '/' + qs.length);
check(badAns === 0, 'every answer index is an integer inside 0..3');
check(badHint === 0, 'every question has a non-empty hint');
check(badSol === 0, 'every question has a non-empty solution');
check(badSrc === 0, 'every question has a source line');
check(badOpts === 0, 'no question repeats an option value');
const stems = qs.map(q => String(q[0]).trim());
check(new Set(stems).size === stems.length, 'no duplicate stems inside the pack', `${new Set(stems).size}/${stems.length}`);

/* ---------- 2. the ledger, rebuilt from the shipped data ---------- */
const ledPath = path.join(ROOT, 'coverage-ledger.json');
const led = fs.existsSync(ledPath) ? JSON.parse(fs.readFileSync(ledPath, 'utf8')) : null;
check(!!led, 'coverage-ledger.json is present');
const row = led && led.chapters.find(c => c.chapterId === 'mat-11-04');
check(!!row, 'the ledger has a mat-11-04 row');
check(row && row.notesStatus === 'present', 'ledger: notesStatus present', row && row.notesStatus);
check(row && row.formulasStatus === 'present', 'ledger: formulasStatus present', row && row.formulasStatus);
check(row && row.questionsStatus === 'present', 'ledger: questionsStatus present', row && row.questionsStatus);
check(row && row.notesSections >= 9, 'ledger notes >= 9', row && String(row.notesSections));
check(row && row.formulaEntries >= 16, 'ledger formulas >= 16', row && String(row.formulaEntries));
check(row && row.questions >= 21, 'ledger questions >= 21', row && String(row.questions));
check(row && row.coverageStatus === 'present', 'mat-11-04 is no longer EMPTY', row && row.coverageStatus);

/* ---------- 3. the app still boots, and the 14 routes still render ---------- */
const ROUTES = ['today', 'library', 'practice', 'review', 'notebook', 'ai', 'books', 'ai-hub', 'mistake-review',
  'settings', 'mocktest', 'learn/motion', 'planner', 'chapter/phy-11-06'];
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'c757-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
const errs = [];
p.on('pageerror', e => errs.push(String(e.message || e)));
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });

let rendered = 0;
for (const r of ROUTES) {
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`, { waitUntil: 'domcontentloaded' });
  /* ready wait, not a fixed delay: the split build fetches its chunks */
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) {
    await new Promise(x => setTimeout(x, 150));
    ok = await p.evaluate(() => {
      const c = document.querySelector('#content');
      return !!c && (c.textContent || '').trim().length > 60;
    });
  }
  if (ok) rendered++;
}
check(rendered === ROUTES.length, 'all 14 routes render content', `${rendered}/${ROUTES.length}`);
check(errs.length === 0, 'the app boots with no page errors', errs.slice(0, 2).join(' | '));

/* ---------- 4. the new pack is reachable in the library, and layout did not drift ---------- */
await p.goto(`http://127.0.0.1:${port}/${PAGE}#library`, { waitUntil: 'domcontentloaded' });
await new Promise(x => setTimeout(x, 1500));
const inLib = await p.evaluate(() => (document.querySelector('#content').textContent || '').includes('Principle of Mathematical Induction'));
check(inLib, 'the new chapter appears on the Library route');

const boxer = () => {
  const out = [];
  const root = document.querySelector('#content');
  if (!root) return out;
  const seen = new Map();
  for (const el of [root, ...root.querySelectorAll('*')]) {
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
const basePath = path.join(path.dirname(new URL(import.meta.url).pathname), 'baseline-757.json');
const baseline = fs.existsSync(basePath) ? JSON.parse(fs.readFileSync(basePath, 'utf8')) : null;
check(!!baseline, 'the s753 layout baseline is available');
for (const route of ['today', 'library', 'practice']) {
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${route}`, { waitUntil: 'domcontentloaded' });
  await new Promise(x => setTimeout(x, 3200));
  const now = await p.evaluate(boxer);
  const was = (baseline && baseline[route]) || [];
  const count = list => { const m = new Map(); for (const e of list) m.set(e.k, (m.get(e.k) || 0) + 1); return m; };
  const cw = count(was), cn = count(now);
  const wasMap = new Map(was.filter(e => cw.get(e.k) === 1).map(e => [e.k, e]));
  const nowMap = new Map(now.filter(e => cn.get(e.k) === 1).map(e => [e.k, e]));
  /* the pack's own new text is allowed to change its own card; everything else must sit exactly where it sat */
  const OWN = /mathematical induction/i;
  let dx = 0, dw = 0, dy = 0, common = 0, own = 0, worst = '';
  for (const [k, e] of nowMap) {
    const o = wasMap.get(k);
    if (!o) continue;
    if (OWN.test(k)) { own++; continue; }
    common++;
    if (Math.abs(e.x - o.x) > dx) { dx = Math.abs(e.x - o.x); worst = k.slice(0, 60); }
    dw = Math.max(dw, Math.abs(e.w - o.w));
    dy = Math.max(dy, Math.abs(e.y - o.y));
  }
  const added = now.filter(e => !wasMap.has(e.k)).length;
  const gone = was.filter(e => !nowMap.has(e.k)).length;
  check(common > 0 && dx <= 2 && dw <= 8, `#${route}: no horizontal drift against s753`,
    `unique ${common}, maxDx ${dx}px, maxDw ${dw}px, maxDy ${dy}px, own-text ${own}, new ${added}, gone ${gone}` + (dx > 2 ? ', worst ' + worst : ''));
  const scroll = await p.evaluate(() => document.documentElement.scrollWidth);
  check(scroll <= 391, `#${route}: the page does not scroll sideways at 390px`, `scrollWidth ${scroll}px`);
}
await b.close(); srv.close();

console.log(`\n${TAG.toUpperCase()} TOTAL ${pass + fail} PASS ${pass} FAIL ${fail}`);
process.exit(fail ? 1 : 0);
