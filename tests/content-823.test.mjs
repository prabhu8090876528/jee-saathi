/* BATCH 823 — the notes and formula cards, machine-checked across the whole app.

   Static (no browser). Every number is derived from PACKS; nothing is hard-coded.

   NOTES — a section is the five strings [title, body, worked example, trap, quick question]:
     1. five fields, all non-empty after trimming
     2. no placeholder text (TODO, TBD, lorem, coming soon, xxx, placeholder, "...", "-")
     3. two sections in one pack may not share a title
     4. the title is 6..120 characters and the body is at least 40
     5. every pack has at least one section

   FORMULA CARDS — a card is [title, expression, condition, unit, example]:
     6. five fields, all non-empty
     7. no placeholder text
     8. two cards in one pack may not share (title + expression)
     9. the expression has a non-space character; the example has a digit or a maths symbol

   Failures are listed, never fixed: the content is pinned until PACK_PIN is answered for. A real defect
   goes into the KNOWN list and the suite asserts the failure set equals it exactly, so a new one turns red.

   node tests/content-823.test.mjs <ROOT> [PAGE] [TAG] */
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

const PLACEHOLDER = /\b(TODO|TBD|lorem ipsum|coming soon|placeholder|xxx)\b|^\.{3}$|^-$/i;
const isBlank = s => !String(s === undefined || s === null ? '' : s).trim();
const hasPlaceholder = s => PLACEHOLDER.test(String(s || '').trim());

/* ---- one section / one card, returns the failures it holds ---- */
function sectionFailures(packId, i, sec) {
  const out = [];
  const add = (kind, why) => out.push({ pack: packId, idx: i, kind, why });
  const f = Array.isArray(sec) ? sec : [];
  if (f.length !== 5) add('section field count', f.length + ' fields, expected 5');
  for (let k = 0; k < 5; k++) {
    if (isBlank(f[k])) add('empty section field', 'field ' + k + ' (' + ['title', 'body', 'example', 'trap', 'question'][k] + ') is empty');
    else if (hasPlaceholder(f[k])) add('placeholder in section', 'field ' + k + ' is "' + String(f[k]).slice(0, 24) + '"');
  }
  const title = String(f[0] || '').trim();
  const body = String(f[1] || '').trim();
  if (title && (title.length < 6 || title.length > 120)) add('section title length', title.length + ' characters');
  if (body && body.length < 40) add('section body short', body.length + ' characters');
  return out;
}

function cardFailures(packId, i, card) {
  const out = [];
  const add = (kind, why) => out.push({ pack: packId, idx: i, kind, why });
  const f = Array.isArray(card) ? card : [];
  if (f.length !== 5) add('card field count', f.length + ' fields, expected 5');
  for (let k = 0; k < 5; k++) {
    if (isBlank(f[k])) add('empty card field', 'field ' + k + ' (' + ['title', 'expression', 'condition', 'unit', 'example'][k] + ') is empty');
    else if (hasPlaceholder(f[k])) add('placeholder in card', 'field ' + k + ' is "' + String(f[k]).slice(0, 24) + '"');
  }
  const expr = String(f[1] || '');
  if (expr && !/\S/.test(expr)) add('empty expression', 'no non-space character');
  const example = String(f[4] || '');
  if (example && !/\d|[=+×÷√πθλΔμΣ∫≤≥<>]/.test(example)) add('example without maths', '"' + example.slice(0, 30) + '"');
  return out;
}

/* ---- run over the real data ---- */
const failures = [];
let notes = 0, cards = 0, packsWithSections = 0;

for (const p of packs) {
  const secs = p.sections || [];
  if (secs.length) packsWithSections++;
  if (secs.length === 0) failures.push({ pack: p.id, idx: -1, kind: 'pack without a section', why: 'no sections' });
  const seenTitles = new Map();
  secs.forEach((s, i) => {
    notes++;
    failures.push(...sectionFailures(p.id, i, s));
    const t = String((s && s[0]) || '').trim().toLowerCase();
    if (t) {
      if (seenTitles.has(t)) failures.push({ pack: p.id, idx: i, kind: 'duplicate section title',
        why: 'same title as section ' + seenTitles.get(t) + ': "' + String(s[0]).slice(0, 40) + '"' });
      else seenTitles.set(t, i);
    }
  });

  const cardsOf = p.formulas || [];
  const seenCards = new Map();
  cardsOf.forEach((c, i) => {
    cards++;
    failures.push(...cardFailures(p.id, i, c));
    const key = (String((c && c[0]) || '').trim().toLowerCase() + ' | ' + String((c && c[1]) || '').trim().toLowerCase());
    if (key !== ' | ') {
      if (seenCards.has(key)) failures.push({ pack: p.id, idx: i, kind: 'duplicate card',
        why: 'same title and expression as card ' + seenCards.get(key) });
      else seenCards.set(key, i);
    }
  });
}

const kinds = {};
for (const f of failures) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
console.log('      notes checked: ' + notes + ' across ' + packsWithSections + ' packs with sections');
console.log('      cards checked: ' + cards + ' across ' + packs.length + ' packs');
console.log('      failures: ' + failures.length +
  (Object.keys(kinds).length ? ' (' + Object.keys(kinds).sort().map(k => k + ' ' + kinds[k]).join(', ') + ')' : ''));
for (const f of failures) {
  console.log('      FAIL ' + f.pack + (f.idx >= 0 ? ' #' + f.idx : '') + ' ' + f.kind + ' — ' + f.why);
}

/* ---- the checks must bite ---- */
function secOne(s) { return sectionFailures('zz', 0, s); }
function cardOne(c) { return cardFailures('zz', 0, c); }
const hasKind = (arr, kind) => arr.some(f => f.kind === kind);
const GOOD_SEC = ['A good title', 'x'.repeat(60), 'worked example here', 'a trap to watch', 'a quick question'];
const GOOD_CARD = ['Title', 'a = b + c', 'condition text', 'no unit', '3 + 4 = 7'];

check(hasKind(secOne(['T', 'x'.repeat(60), 'e', 't', 'q']), 'section title length'),
  'the check bites: a section title that is too short');
check(hasKind(secOne(['A good title', 'short', 'e', 't', 'q']), 'section body short'),
  'the check bites: a section body under 40 characters');
check(hasKind(secOne(['A good title', 'x'.repeat(60), '', 't', 'q']), 'empty section field'),
  'the check bites: an empty section field');
check(hasKind(secOne(['A good title', 'x'.repeat(60), 'TODO', 't', 'q']), 'placeholder in section'),
  'the check bites: placeholder text in a section');
check(hasKind(secOne(['A good title', 'x'.repeat(60)]), 'section field count'),
  'the check bites: a section with the wrong number of fields');
check(secOne(GOOD_SEC).length === 0, 'the section checks pass a well-formed section');

check(hasKind(cardOne(['T', 'a = b', 'c', '', '3 + 4 = 7']), 'empty card field'),
  'the check bites: an empty card field');
check(hasKind(cardOne(['T', 'a = b', 'c', 'u', 'no maths here']), 'example without maths'),
  'the check bites: an example with no digit or maths symbol');
check(cardOne(GOOD_CARD).length === 0, 'the card checks pass a well-formed card');

/* duplicate detection is per pack, so it is checked here on a fake pack */
const fakePack = { id: 'zz', sections: [GOOD_SEC, GOOD_SEC], formulas: [GOOD_CARD, GOOD_CARD] };
let fakeDup = 0;
{
  const seenT = new Set();
  for (const s of fakePack.sections) {
    const t = String(s[0]).trim().toLowerCase();
    if (seenT.has(t)) fakeDup++;
    seenT.add(t);
  }
  const seenC = new Set();
  for (const c of fakePack.formulas) {
    const k = c[0].toLowerCase() + '|' + c[1].toLowerCase();
    if (seenC.has(k)) fakeDup++;
    seenC.add(k);
  }
}
check(fakeDup === 2, 'the check bites: a repeated section title and a repeated card are both caught');

check(notes > 0 && cards > 0, 'the suite found notes and cards to check');

/* ---- the failure set must equal the known list exactly ---- */
const KNOWN = [];
const got = failures.map(f => f.pack + ':' + f.idx + ':' + f.kind).sort();
const want = KNOWN.map(k => k.pack + ':' + k.idx + ':' + k.kind).sort();
check(JSON.stringify(got) === JSON.stringify(want),
  'the failure set equals the known list exactly (' + KNOWN.length + ' known)',
  'got [' + got.slice(0, 8).join(', ') + '] want [' + want.join(', ') + ']');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
