/* BATCH 810 — pin consistency: a content edit that is not re-stamped cannot ship.

   Rule (one line): every pinned item's hash is rebuilt the way the app builds it, and any item whose
   recomputed hash differs from its pin fails the suite by name (e.g. "JEE SAATHI:motion:question:45").

   Two stores ship in this app, and both are checked:
     - the full-pins block inside candidate.html: per-field pins for the runtime-top-up packs
       (stem = q[0], options = q[1], answer = q[2], solutionEn = q[4])
     - data/review-pins.json: one hash per content item (a section, formula or question serialised whole)

   The hashing function is copied from the app, not invented here: digestOf(v) is FNV-1a over
   JSON.stringify(v), written as "<hex>:<json length>". That is exactly what tools/build-review-763.mjs
   uses when it writes the pins, so a green run means content and pins still agree.

   Pins whose item is not in PACKS are counted and reported, not failed: those are items the runtime tops
   up from pack-content.json, whose text does not live in the PACKS block at all.

   node tests/pins-810.test.mjs <ROOT> [PAGE] [TAG] */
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

/* ---- the app's own hashing function, copied verbatim in behaviour ---- */
function digestOf(v) {
  const json = JSON.stringify(v);
  let h = 2166136261;
  for (let i = 0; i < json.length; i++) { h ^= json.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0') + ':' + json.length;
}

/* ---- the content the app pins ---- */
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

const byId = new Map();
const questions = new Map();
for (const pk of packs) {
  (pk.sections || []).forEach((s, i) => byId.set('JEE SAATHI:' + pk.id + ':page:' + i, s));
  (pk.formulas || []).forEach((f, i) => byId.set('JEE SAATHI:' + pk.id + ':formula:' + i, f));
  (pk.questions || []).forEach((q, i) => {
    byId.set('JEE SAATHI:' + pk.id + ':question:' + i, q);
    questions.set('JEE SAATHI:' + pk.id + ':question:' + i, q);
  });
}

/* ---- the two stores ---- */
function block(id) {
  const m = new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>').exec(html);
  return m ? JSON.parse(m[1]) : null;
}
const fullPins = block('full-pins');
const reviewBlock = block('review-pins');
const reviewPins = fs.existsSync(path.join(ROOT, 'data', 'review-pins.json'))
  ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'review-pins.json'), 'utf8'))
  : reviewBlock;

check(!!fullPins && !!fullPins.pins, 'the full-pins block is present and readable');
check(!!reviewPins && !!reviewPins.pins, 'the review-pins store is present and readable');

const F = (fullPins && fullPins.pins) || {};
const R = (reviewPins && reviewPins.pins) || {};

/* ---- the check, reusable so a fake pin set can exercise it ---- */
const FIELD_OF = { stem: 0, options: 1, answer: 2, solutionEn: 4 };

function fieldProblems(pins, missing) {
  const bad = [];
  for (const id of Object.keys(pins)) {
    const q = questions.get(id);
    if (!q) { missing.push(id); continue; }
    const fields = pins[id];
    for (const f of Object.keys(fields)) {
      const idx = FIELD_OF[f];
      if (idx === undefined) continue;
      const got = digestOf(q[idx]);
      if (got !== fields[f]) bad.push(id + '.' + f + ' (pin ' + fields[f] + ', content ' + got + ')');
    }
  }
  return bad;
}
function itemProblems(pins, missing) {
  const bad = [];
  for (const id of Object.keys(pins)) {
    if (id.indexOf('JEE SAATHI:') !== 0) continue;
    const v = byId.get(id);
    if (v === undefined) { missing.push(id); continue; }
    const got = digestOf(v);
    if (got !== pins[id]) bad.push(id + ' (pin ' + pins[id] + ', content ' + got + ')');
  }
  return bad;
}

/* ---- proof that the suite bites ---- */
const sampleIds = [...questions.keys()].slice(0, 3);
const fakeFull = {};
sampleIds.forEach((id, i) => {
  const q = questions.get(id);
  fakeFull[id] = { stem: i === 1 ? 'deadbeef:1' : digestOf(q[0]), options: digestOf(q[1]), answer: digestOf(q[2]), solutionEn: digestOf(q[4]) };
});
const fakeBad = fieldProblems(fakeFull, []);
check(fakeBad.length === 1 && fakeBad[0].indexOf(sampleIds[1]) === 0,
  'the check bites: one deliberately wrong field pin fails and names that item', JSON.stringify(fakeBad));

const sampleContent = [...byId.keys()].slice(0, 3);
const fakeItem = {};
sampleContent.forEach((id, i) => { fakeItem[id] = i === 1 ? 'deadbeef:1' : digestOf(byId.get(id)); });
const fakeItemBad = itemProblems(fakeItem, []);
check(fakeItemBad.length === 1 && fakeItemBad[0].indexOf(sampleContent[1]) === 0,
  'the item check bites: one deliberately wrong item pin fails and names that item', JSON.stringify(fakeItemBad));

/* ---- the real data ---- */
const missFull = [], missReview = [];
const badFull = fieldProblems(F, missFull);
const badReview = itemProblems(R, missReview);
check(badFull.length === 0, 'every full-pins field matches its recomputed hash', badFull.slice(0, 5).join(' | '));
check(badReview.length === 0, 'every review-pins item matches its recomputed hash', badReview.slice(0, 5).join(' | '));

/* ---- full-pins is the smaller runtime set and must sit inside review-pins ---- */
const fKeys = Object.keys(F);
const rSet = new Set(Object.keys(R));
const onlyF = fKeys.filter(k => !rSet.has(k));
check(onlyF.length === 0, 'every full-pins id also exists in review-pins', onlyF.slice(0, 5).join(', '));
check(fKeys.length <= rSet.size, 'full-pins holds no more ids than review-pins', fKeys.length + ' vs ' + rSet.size);

console.log('      pinned items: full-pins ' + fKeys.length + ', review-pins ' + Object.keys(R).length);
console.log('      pinned with no text in PACKS (runtime top-up): full-pins ' + missFull.length +
  ', review-pins ' + missReview.length);
console.log('      content items walked: ' + byId.size + ' across ' + packs.length + ' packs');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
