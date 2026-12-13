/* BATCH 835 — every numeric answer's solution must show that answer.

   Rule (one line): take the numeric tokens of the keyed option; each must appear in the solution as the
   same number, a rounded form within 1%, a power-of-ten scaling, or a word form.

   This is a read-only audit: PACKS is not touched.

   node tests/solutions-working-835.test.mjs <ROOT> [PAGE] [TAG] */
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

/* ---- normalising: NFKC, unify minus and the multiplication sign ---- */
const normText = s => String(s || '').normalize('NFKC')
  .replace(/[−–—]/g, '-').replace(/[×*]/g, 'x').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,
    c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c));

/* every numeric token in a string, with its position */
function numbers(s) {
  const t = normText(s);
  const out = [];
  for (const m of t.matchAll(/-?\d+(?:\.\d+)?/g)) out.push({ v: Number(m[0]), raw: m[0] });
  return out;
}

/* the word forms that stand in for a number */
const WORDS = {
  0: ['zero', 'none'], 1: ['one', 'unchanged', 'same', 'single'],
  2: ['two', 'doubles', 'double', 'twice', 'halves', 'half'],
  3: ['three', 'triples', 'triple', 'thrice'], 4: ['four'], 5: ['five'], 6: ['six'],
  7: ['seven'], 8: ['eight'], 9: ['nine'], 10: ['ten']
};

/* ---- the check, reusable so the bite-tests can exercise it ---- */
function tokenAllowed(token, solution, buckets) {
  const sol = normText(solution);
  const solNums = numbers(solution).map(x => x.v);
  const v = token.v;
  /* (a) the same token, on a numeric boundary — "1" must not match inside "10" */
  const bounded = new RegExp('(?<![\\d.])' + token.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\d.])');
  if (bounded.test(sol)) { buckets.same++; return true; }
  /* (a') the same value written differently (2.40 vs 2.4) */
  if (solNums.some(x => Math.abs(x - v) < 1e-12)) { buckets.same++; return true; }
  /* (b) a rounded form within 1% */
  if (solNums.some(x => v !== 0 && Math.abs(x - v) / Math.abs(v) <= 0.01)) { buckets.round++; return true; }
  /* (c) a power-of-ten scaling, e.g. 11.2 km/s against 1.12 x 10^4 m/s, or 2.8 cm against 0.028 m */
  if (v !== 0 && solNums.some(x => {
    if (x === 0) return false;
    const ratio = Math.abs(x / v);
    for (let k = -9; k <= 9; k++) {
      if (k === 0) continue;
      if (Math.abs(ratio - Math.pow(10, k)) < 1e-6 * Math.pow(10, k)) return true;
    }
    return false;
  })) { buckets.scale++; return true; }
  /* (d) a word form */
  const words = WORDS[Math.round(v)] || [];
  const solLower = sol.toLowerCase();
  const wordHit = words.some(w => new RegExp('\\b' + w + '\\b').test(solLower)) ||
    (Math.round(v) === 0 && /\bno\b/.test(solLower));
  if (Math.abs(v - Math.round(v)) < 1e-9 && wordHit) { buckets.word++; return true; }
  return false;
}

/* ---- bite-tests ---- */
const b1 = { same: 0, round: 0, scale: 0, word: 0 };
check(!tokenAllowed({ v: 0.2, raw: '0.2' }, 'Multiply q, v, B and sin 30 deg.', b1),
  'the check bites: an answer of 0.2 N whose solution never reaches 0.2');
const b2 = { same: 0, round: 0, scale: 0, word: 0 };
check(tokenAllowed({ v: 11.2, raw: '11.2' }, 'v = sqrt(2 x 6.4e6 x 9.8) = 1.12 x 10^4 m/s', b2),
  'the check passes a scaled form: 11.2 km/s against 1.12 x 10^4 m/s');
const b3 = { same: 0, round: 0, scale: 0, word: 0 };
check(tokenAllowed({ v: 2.46, raw: '2.46' }, 'the value works out to 2.463 m', b3),
  'the check passes a rounded form: 2.46 against 2.463');

/* batch 836: the clue must not stand in for the solution */
const b4 = { same: 0, round: 0, scale: 0, word: 0 };
check(!tokenAllowed({ v: 7, raw: '7' }, 'The expression is negative strictly between its two roots.', b4),
  'the check bites: an answer whose numbers appear only in the clue fails');

/* batch 836: a token matches on a boundary, never as a substring */
const b5 = { same: 0, round: 0, scale: 0, word: 0 };
check(!tokenAllowed({ v: 3, raw: '3' }, 'The force is 34 N here.', b5),
  'the check bites: an answer of 3 is not found inside "34"');

/* ---- run over the real questions ---- */
const found = [];
const buckets = { same: 0, round: 0, scale: 0, word: 0 };
let numeric = 0;
for (const p of packs) {
  (p.questions || []).forEach((q, i) => {
    const opts = Array.isArray(q[1]) ? q[1] : [];
    const key = q[2];
    const keyed = String(opts[key] === undefined ? '' : opts[key]);
    const toks = numbers(keyed);
    if (!toks.length) return;                    /* this rule is for numeric answers only */
    numeric++;
    /* batch 836: only the solution counts — the clue must not stand in for it */
    const sol = String(q[4] || '');
    for (const t of toks) {
      if (!tokenAllowed(t, sol, buckets)) {
        found.push({ pack: p.id, n: i + 1, token: t.raw, keyed, solution: String(q[4] || '') });
        break;                                   /* one entry per question */
      }
    }
  });
}

console.log('      numeric questions ' + numeric + ', pass ' + (numeric - found.length) +
  ', allowed by rounding ' + buckets.round + ', by scaling ' + buckets.scale + ', by words ' + buckets.word);

/* ---- the known list ---- */
const knownPath = path.join(ROOT, 'tests', 'known-solutions-thin.json');
let known = [];
if (fs.existsSync(knownPath)) {
  const j = JSON.parse(fs.readFileSync(knownPath, 'utf8'));
  known = j.entries || [];
}
const got = found.map(f => f.pack + ':' + f.n + ':' + f.token).sort();
const want = known.map(k => k.pack + ':' + k.n + ':' + k.token).sort();
console.log('      known list: ' + known.length + ' entries');
for (const f of found) console.log('      THIN ' + f.pack + ' q' + f.n + ' — keyed "' + f.keyed +
  '" but the solution never shows ' + f.token);

check(JSON.stringify(got) === JSON.stringify(want),
  'the failures equal the known list exactly (' + known.length + ' entries)',
  'got ' + got.length + ', want ' + want.length + '; first extra: ' +
  (got.find(x => want.indexOf(x) === -1) || 'none'));

/* batch 836 guard: no question may ship with an empty solution */
const emptySol = [];
for (const p2 of packs) (p2.questions || []).forEach((q, i) => {
  if (!String(q[4] || '').trim()) emptySol.push(p2.id + ' q' + (i + 1));
});
check(emptySol.length === 0, 'no question ships with an empty solution', emptySol.slice(0, 5).join(', '));

/* every known entry carries a reason */
check(known.every(k => k.reason && String(k.reason).trim()), 'every known entry carries a reason');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
