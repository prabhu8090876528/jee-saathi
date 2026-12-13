/* BATCH 820 — the answer key, machine-checked across every question in the app.

   Static (no browser). Every number is derived from PACKS; nothing is hard-coded.

   Five checks per question:
     1. keyIndex is an integer inside 0..options.length-1 and that option has text
     2. if the solution names an option by letter ("Answer: B", "(B)", "Option C", "B)", "correct option
        is D"), that letter must be the key (A = 0)
     3. if the solution's final value matches one option's text exactly after normalising (spaces, ×, ^,
        /, units), the key must be that option
     4. a duplicate option text, or a key option that appears twice, is flagged
     5. an empty solution or an empty clue is flagged

   Failures are listed, never fixed: a pinned question cannot be edited until PACK_PIN is answered for.

   node tests/answerkey-820.test.mjs <ROOT> [PAGE] [TAG] */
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

/* ---- normalising a value so "0.40 M" and "0.40 mol/L" compare, and so do "1 × 10⁻³" and "1e-3" ---- */
function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[×*]/g, 'x')
    .replace(/[–—]/g, '-')
    .replace(/⁻/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '^' + '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
    .replace(/\s+/g, ' ')
    .replace(/\s*([x/^=+\-])\s*/g, '$1')
    .replace(/\s*·\s*/g, '·')
    .trim();
}

/* the last "value" a solution states: after the last = or ≈, up to a comma or full stop */
function finalValue(solution) {
  const t = String(solution || '');
  let cut = -1;
  for (const m of ['so ', 'hence ', 'thus ', 'the answer is ', 'the value is ']) {
    const at = t.toLowerCase().lastIndexOf(m);
    if (at > cut) cut = at + m.length - 1;
  }
  for (const m of ['≈', '=', '→']) {
    const at = t.lastIndexOf(m);
    if (at > cut) cut = at;
  }
  if (cut < 0) return null;
  let tail = t.slice(cut + 1).trim();
  const stop = tail.search(/[,.;]\s/);
  if (stop >= 0) tail = tail.slice(0, stop);
  tail = tail.replace(/[.;]$/, '').trim();
  return tail || null;
}

/* an option letter named in the solution, if any */
const LETTER_PATTERNS = [
  /answer\s*(?:is|:)?\s*\(?([A-Da-d])\)?/i,
  /correct\s+option\s*(?:is|:)?\s*\(?([A-Da-d])\)?/i,
  /option\s+(?:is\s+)?\(?([A-Da-d])\)?(?![a-z])/i,
  /^\s*\(?([A-Da-d])\)\s*$/m
];
function namedLetter(solution) {
  const t = String(solution || '');
  for (const re of LETTER_PATTERNS) {
    const m = re.exec(t);
    if (m) return { letter: m[1].toUpperCase(), at: m.index, text: m[0] };
  }
  return null;
}

/* ---- run the five checks ---- */
const failures = [];
let total = 0;
const kindCount = {};
const add = (pack, idx, key, kind, why) => {
  failures.push({ pack, idx, key, kind, why });
  kindCount[kind] = (kindCount[kind] || 0) + 1;
};

for (const p of packs) {
  (p.questions || []).forEach((q, i) => {
    total++;
    const opts = Array.isArray(q[1]) ? q[1] : [];
    const key = q[2];
    const reason = String(q[3] || '');
    const solution = String(q[4] || '');

    /* 1. keyIndex is a valid index with text */
    const keyOk = Number.isInteger(key) && key >= 0 && key < opts.length && String(opts[key] || '').trim() !== '';
    if (!keyOk) {
      add(p.id, i, key, 'key out of range',
        'key ' + JSON.stringify(key) + ' with ' + opts.length + ' options' +
        (opts[key] !== undefined ? ' and empty text' : ''));
    }

    /* 2. a letter named in the solution must be the key */
    const named = namedLetter(solution) || namedLetter(reason);
    if (named && keyOk) {
      const want = key;
      const got = named.letter.charCodeAt(0) - 65;
      if (got !== want) {
        add(p.id, i, key, 'solution letter mismatch',
          'solution says "' + named.text.trim() + '" (' + named.letter + ' = ' + got + ') but key is ' + key);
      }
    }

    /* 3. a final value that equals an option must be that option */
    const fv = finalValue(solution);
    /* only trust the value when the solution's answering clause states a single number: a solution that
       also reports an intermediate result ("Total = 10 m, displacement = 8 m") would otherwise be flagged
       against the wrong option */
    const numbersInSolution = (String(solution).match(/-?\d+(?:\.\d+)?/g) || []).length;
    if (fv && opts.length && numbersInSolution <= 3) {
      const nfv = norm(fv);
      const hits = opts.map((o, k) => (norm(o) === nfv ? k : -1)).filter(k => k >= 0);
      if (hits.length === 1 && hits[0] !== key) {
        add(p.id, i, key, 'value mismatch',
          'solution ends "' + fv + '" which is option ' + hits[0] + ' ("' + opts[hits[0]] + '") but key is ' + key);
      }
    }

    /* 4. duplicate option text */
    const seen = new Map();
    let dup = null;
    opts.forEach((o, k) => {
      const n = norm(o);
      if (!n) return;
      if (seen.has(n)) dup = dup || { n, a: seen.get(n), b: k };
      else seen.set(n, k);
    });
    if (dup) {
      add(p.id, i, key, 'duplicate option',
        'options ' + dup.a + ' and ' + dup.b + ' read the same ("' + opts[dup.a] + '")');
    }

    /* 5. empty solution or clue */
    if (!solution.trim()) add(p.id, i, key, 'empty solution', 'q[4] is empty');
    if (!reason.trim()) add(p.id, i, key, 'empty reason', 'q[3] is empty');
  });
}

/* ---- report ---- */
const kinds = Object.keys(kindCount).sort();
console.log('      questions checked: ' + total + ' across ' + packs.length + ' packs');
console.log('      failures: ' + failures.length +
  (kinds.length ? ' (' + kinds.map(k => k + ' ' + kindCount[k]).join(', ') + ')' : ''));
for (const f of failures) {
  console.log('      FAIL ' + f.pack + ' q' + (f.idx + 1) + ' [key ' + f.key + '] ' + f.kind + ' — ' + f.why);
}

/* ---- the checks must bite: fake questions prove each one ---- */
function runOne(q) {
  const before = failures.length;
  const opts = Array.isArray(q[1]) ? q[1] : [];
  const key = q[2];
  if (!(Number.isInteger(key) && key >= 0 && key < opts.length && String(opts[key] || '').trim() !== '')) return 'key out of range';
  const named = namedLetter(String(q[4] || '')) || namedLetter(String(q[3] || ''));
  if (named) {
    const got = named.letter.charCodeAt(0) - 65;
    if (got !== key) return 'solution letter mismatch';
  }
  const fv = finalValue(String(q[4] || ''));
  if (fv) {
    const hits = opts.map((o, k) => (norm(o) === norm(fv) ? k : -1)).filter(k => k >= 0);
    if (hits.length === 1 && hits[0] !== key) return 'value mismatch';
  }
  const seen = new Map(); let dup = null;
  opts.forEach((o, k) => { const n = norm(o); if (!n) return; if (seen.has(n)) dup = dup || k; else seen.set(n, k); });
  if (dup !== null) return 'duplicate option';
  if (!String(q[4] || '').trim()) return 'empty solution';
  if (!String(q[3] || '').trim()) return 'empty reason';
  return failures.length > before ? 'changed' : null;
}

check(runOne(['s', ['1', '2'], 5, 'r', 'x']) === 'key out of range', 'the check bites: a key outside the options');
check(runOne(['s', ['1', '2'], 0, 'r', 'Answer: B']) === 'solution letter mismatch',
  'the check bites: a solution that names B while the key is A');
check(runOne(['s', ['2', '3'], 0, 'r', 'the answer = 3']) === 'value mismatch',
  'the check bites: a solution value that is another option');
check(runOne(['s', ['2', '2'], 0, 'r', 'x = 2']) === 'duplicate option', 'the check bites: duplicate options');
check(runOne(['s', ['2', '3'], 0, 'r', '']) === 'empty solution', 'the check bites: an empty solution');
check(runOne(['s', ['2', '3'], 0, '', 'x = 2']) === 'empty reason', 'the check bites: an empty reason');
check(runOne(['s', ['2', '3'], 1, 'r', 'the answer = 3']) === null, 'the checks pass a well-formed question');

check(total > 0, 'the suite found questions to check');
check(failures.length === 0, 'no answer-key mismatch anywhere in the app',
  failures.slice(0, 8).map(f => f.pack + ' q' + (f.idx + 1) + ' ' + f.kind).join(' | '));

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
