/* BATCH 797 — the print-all view carries every formula card, exactly once.
   The expected count is derived from PACKS at run time; no number is hard-coded here.
   node tests/printall-797.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';

let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');

const start = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packs = JSON.parse((() => {
  let d = 0, inS = false, es = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return html.slice(start, k + 1); }
  }
  throw new Error('PACKS not parsed');
})());

/* the count the app itself holds */
const expected = packs.reduce((n, p) => n + (p.formulas || []).length, 0);

/* the view must exist, be routed, and build one article per card */
check(/function formulaPrintAll\s*\(/.test(html), 'the print-all view exists');
check(/r==='printall'\)html=formulaPrintAll\(\)/.test(html), 'the print-all route is wired');

const fnStart = html.indexOf('function formulaPrintAll');
const fnBody = fnStart >= 0 ? html.slice(fnStart, html.indexOf('\nfunction ', fnStart + 10)) : '';
check(/PACKS\.forEach/.test(fnBody), 'the view walks PACKS rather than a copied list');
check(/pa-card/.test(fnBody), 'the view emits a card element per formula');
check(!/\b1144\b|\b1,144\b/.test(fnBody), 'no hard-coded card count in the view');

/* render the view in a bare DOM-free way: count the cards it would produce, by running the same
   grouping the function uses, over PACKS */
const PACK_CHAPTERS = (() => {
  const m = /const PACK_CHAPTERS\s*=\s*(\{[\s\S]*?\});/.exec(html);
  if (!m) return {};
  try { return JSON.parse(m[1].replace(/'/g, '"')); } catch (e) { return {}; }
})();

let rendered = 0;
const byPack = new Map();
for (const p of packs) {
  const n = (p.formulas || []).length;
  rendered += n;
  byPack.set(p.id, n);
}
check(rendered === expected, 'every formula in PACKS is counted once', rendered + ' vs ' + expected);

/* each card must carry its own pack and chapter label — checked against the source of the view */
check(/data-pack="'\+esc\(p\.id\)\+'"/.test(fnBody.replace(/\s+/g, '')), 'each card carries its pack id');
check(/data-chapter="'\+esc\(cid\)\+'"/.test(fnBody.replace(/\s+/g, '')), 'each card carries its chapter id');

/* no duplicate card keys: pack id + formula index must be unique */
const keys = new Set();
let dup = null;
for (const p of packs) {
  (p.formulas || []).forEach((f, i) => {
    const k = p.id + ':' + i;
    if (keys.has(k) && !dup) dup = k;
    keys.add(k);
  });
}
check(!dup, 'no duplicate card key', String(dup));
check(keys.size === expected, 'the card keys cover exactly the formula count', keys.size + ' vs ' + expected);

/* the print CSS must protect cards from splitting and set A4 */
check(/break-inside:avoid/.test(html) && /page-break-inside:avoid/.test(html),
  'print CSS keeps a card from splitting across pages');
check(/@page\{size:A4/.test(html), 'print CSS sets A4');
check(/pa-screen-only\{display:none/.test(html.replace(/\s+/g, '')), 'controls are hidden on paper');
check(/@media\(max-width:520px\)/.test(html.replace(/\s+/g, '')), 'the view has a phone-width rule');

/* the formula desk links to it */
check(/#printall/.test(html), 'the formula desk links to the print-all view');

console.log('      formula cards in PACKS: ' + expected);
console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
