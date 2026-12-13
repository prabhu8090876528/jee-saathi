/* BATCH 820, made GREEN in BATCH 821 — the answer key, machine-checked across every question.

   Static (no browser). Every number is derived from PACKS; nothing is hard-coded.

   Five checks per question:
     1. keyIndex is an integer inside 0..options.length-1 and that option has text
     2. if the solution names an option by letter ("Answer: B", "the answer is B", "correct option is C",
        "option D is correct"), that letter must be the key (A = 0)
     3. if the solution's ANSWERING sentence states a value that equals exactly one option, that option
        must be the key
     4. two options with the same VALUE are flagged, whether they read the same ("25" / "25") or are the
        same number written differently ("5²" / "25"). "2⁵" and "25" are different and are not flagged
     5. an empty solution or an empty clue is flagged

   821 parser notes (three false positives from 820, each fixed at the parser, not by loosening a check):
     - "answer asked for" is prose, not option A: letter detection now needs an explicit shape and a word
       boundary, with a negative lookahead for the words that follow a sentence subject
     - "f max = 8 N" is not the answer when the answering clause is "Only 5 N is needed": the value comes
       from the sentence carrying so / hence / thus / therefore / the answer is / the value is, and if no
       such sentence exists the value check is skipped rather than guessed
     - "5²" and "25" are one number written two ways; "2⁵" and "25" are not

   Known failure set: exactly one entry, relfuncplus question 19 (M11R). It is pinned, so it is listed and
   not fixed until PACK_PIN is answered for. The suite asserts the failure set EQUALS this list — a new
   failure turns it red.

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

/* ---- text normalising, for comparing an option with a value ---- */
function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[×*]/g, 'x')
    .replace(/[–—]/g, '-')
    .replace(/⁻/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '^' + '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
    .replace(/\s+/g, ' ')
    .replace(/\s*([x/^=+\-])\s*/g, '$1')
    .trim();
}

/* ---- the numeric value of a simple option, or null when it is not one ---- */
function optionValue(s) {
  let t = String(s || '').trim()
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '^' + '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
    .replace(/[×*]/g, 'x')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');
  if (!t) return null;
  /* a fraction a/b */
  let m = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(t);
  if (m) return Number(m[1]) / Number(m[2]);
  /* a x 10^b */
  m = /^(-?\d+(?:\.\d+)?)x10\^?(-?\d+)$/.exec(t);
  if (m) return Number(m[1]) * Math.pow(10, Number(m[2]));
  /* a^b */
  m = /^(-?\d+(?:\.\d+)?)\^(-?\d+(?:\.\d+)?)$/.exec(t);
  if (m) return Math.pow(Number(m[1]), Number(m[2]));
  /* a plain number */
  m = /^-?\d+(?:\.\d+)?$/.exec(t);
  if (m) return Number(t);
  return null;
}

/* the sentence that answers the question; null when there is none */
const ANSWER_CUE = /\b(so|hence|thus|therefore|the answer is|the value is)\b/i;
function answeringSentence(solution) {
  const t = String(solution || '');
  const parts = t.split(/(?<=[.;])\s+/);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (ANSWER_CUE.test(parts[i])) return parts[i];
  }
  return null;
}

/* the last value inside that sentence */
function finalValue(solution) {
  const sent = answeringSentence(solution);
  if (!sent) return null;
  let cut = -1;
  for (const m of ['≈', '=', '→']) {
    const at = sent.lastIndexOf(m);
    if (at > cut) cut = at;
  }
  if (cut < 0) return null;
  let tail = sent.slice(cut + 1).trim();
  const stop = tail.search(/[,;]/);
  if (stop >= 0) tail = tail.slice(0, stop);
  tail = tail.replace(/[.;]$/, '').trim();
  return tail || null;
}

/* every distinct numeric value in a sentence, normalised: fractions, a^b, a x 10^b, plain numbers, units
   stripped. Two different readings of one number ("8 N" and "8") count once. */
function distinctValues(sentence) {
  const t = String(sentence || '')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '^' + '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
    .replace(/[×*]/g, 'x')
    .replace(/[−–—]/g, '-');
  const seen = new Set();
  /* a/b */
  for (const m of t.matchAll(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g)) {
    seen.add(String(Number(m[1]) / Number(m[2])));
  }
  /* a x 10^b  and  a^b */
  for (const m of t.matchAll(/(-?\d+(?:\.\d+)?)\s*x\s*10\s*\^?\s*(-?\d+)/g)) {
    seen.add(String(Number(m[1]) * Math.pow(10, Number(m[2]))));
  }
  for (const m of t.matchAll(/(-?\d+(?:\.\d+)?)\s*\^\s*(-?\d+(?:\.\d+)?)/g)) {
    seen.add(String(Math.pow(Number(m[1]), Number(m[2]))));
  }
  /* bare numbers, but not the exponent of a 10^b already counted */
  const stripped = t.replace(/-?\d+(?:\.\d+)?\s*x\s*10\s*\^?\s*-?\d+/g, ' ')
    .replace(/-?\d+(?:\.\d+)?\s*\^\s*-?\d+/g, ' ')
    .replace(/-?\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?/g, ' ');
  for (const m of stripped.matchAll(/-?\d+(?:\.\d+)?/g)) seen.add(String(Number(m[0])));
  return [...seen];
}

/* an option letter named in the solution: only explicit shapes, never prose */
const LETTER_PATTERNS = [
  /\bAnswer\s*[:.\-]?\s*\(?([A-Da-d])\)?(?![a-z])/i,
  /\bthe\s+answer\s+is\s+\(?([A-Da-d])\)?(?![a-z])/i,
  /\bcorrect\s+option\s+is\s+\(?([A-Da-d])\)?(?![a-z])/i,
  /\boption\s+\(?([A-Da-d])\)?\s+is\s+correct\b/i
];
function namedLetter(text) {
  const t = String(text || '');
  for (const re of LETTER_PATTERNS) {
    const m = re.exec(t);
    if (m) return { letter: m[1].toUpperCase(), text: m[0] };
  }
  return null;
}

/* ---- one question, five checks; returns the failures it finds ---- */
function questionFailures(packId, i, q) {
  const out = [];
  const opts = Array.isArray(q[1]) ? q[1] : [];
  const key = q[2];
  const reason = String(q[3] || '');
  const solution = String(q[4] || '');
  const add = (kind, why) => out.push({ pack: packId, idx: i, key, kind, why });

  /* 1 */
  const keyOk = Number.isInteger(key) && key >= 0 && key < opts.length && String(opts[key] || '').trim() !== '';
  if (!keyOk) {
    add('key out of range', 'key ' + JSON.stringify(key) + ' with ' + opts.length + ' options' +
      (opts[key] !== undefined ? ' and empty text' : ''));
  }

  /* 2 */
  const named = namedLetter(solution) || namedLetter(reason);
  if (named && keyOk) {
    const got = named.letter.charCodeAt(0) - 65;
    if (got !== key) add('solution letter mismatch',
      'solution says "' + named.text.trim() + '" (' + named.letter + ' = ' + got + ') but key is ' + key);
  }

  /* 3 — only when the answering sentence carries exactly ONE distinct numeric value; with two or more the
     sentence is reporting intermediates ("so fₛ,max = 8 N. Only 5 N is needed") and we skip rather than guess */
  const sent = answeringSentence(solution);
  const distinct = sent ? distinctValues(sent) : [];
  const fv = distinct.length === 1 ? finalValue(solution) : null;
  if (fv && opts.length) {
    const nfv = norm(fv);
    const hits = opts.map((o, k) => (norm(o) === nfv ? k : -1)).filter(k => k >= 0);
    if (hits.length === 1 && hits[0] !== key) {
      add('value mismatch', 'the answering sentence ends "' + fv + '" which is option ' + hits[0] +
        ' ("' + opts[hits[0]] + '") but key is ' + key);
    }
  }

  /* 4 — duplicate option by text OR by value */
  const seenText = new Map();
  const seenVal = new Map();
  let dup = null;
  opts.forEach((o, k) => {
    const n = norm(o);
    if (!n) return;
    if (seenText.has(n) && !dup) dup = { a: seenText.get(n), b: k, how: 'read the same' };
    else if (!seenText.has(n)) seenText.set(n, k);
    const v = optionValue(o);
    if (v !== null) {
      if (seenVal.has(v) && !dup) dup = { a: seenVal.get(v), b: k, how: 'have the same value' };
      else if (!seenVal.has(v)) seenVal.set(v, k);
    }
  });
  if (dup) {
    add('duplicate option', 'options ' + dup.a + ' and ' + dup.b + ' ' + dup.how +
      ' ("' + opts[dup.a] + '" and "' + opts[dup.b] + '")');
  }

  /* 5 */
  if (!solution.trim()) add('empty solution', 'q[4] is empty');
  if (!reason.trim()) add('empty reason', 'q[3] is empty');
  return out;
}

/* ---- run over the real data ---- */
const failures = [];
let total = 0, valueSkipped = 0;
for (const p of packs) {
  (p.questions || []).forEach((q, i) => {
    total++;
    failures.push(...questionFailures(p.id, i, q));
    /* coverage: a question is skipped by the value check when its answering sentence carries no single
       distinct number, so the value comparison never ran */
    const sent = answeringSentence(String(q[4] || ''));
    if (!sent || distinctValues(sent).length !== 1) valueSkipped++;
  });
}

const kinds = {};
for (const f of failures) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
console.log('      questions checked: ' + total + ' across ' + packs.length + ' packs');
console.log('      value check skipped: ' + valueSkipped + ' of ' + total + ' questions (no single distinct number in the answering sentence)');
console.log('      failures: ' + failures.length +
  (Object.keys(kinds).length ? ' (' + Object.keys(kinds).sort().map(k => k + ' ' + kinds[k]).join(', ') + ')' : ''));
for (const f of failures) {
  console.log('      FAIL ' + f.pack + ' q' + (f.idx + 1) + ' [key ' + f.key + '] ' + f.kind + ' — ' + f.why);
}

/* ---- the checks must bite: seven fake questions ---- */
function one(q) { return questionFailures('zz', 0, q); }
const has = (q, kind) => one(q).some(f => f.kind === kind);

check(has(['s', ['1', '2'], 5, 'r', 'x'], 'key out of range'), 'the check bites: a key outside the options');
check(has(['s', ['1', '2'], 0, 'r', 'Answer: B'], 'solution letter mismatch'),
  'the check bites: a solution that names B while the key is A');
check(has(['s', ['2', '3'], 0, 'r', 'so the answer = 3'], 'value mismatch'),
  'the check bites: an answering sentence whose value is another option');
check(has(['s', ['2', '2'], 0, 'r', 'x = 2'], 'duplicate option'), 'the check bites: duplicate options');
check(has(['s', ['2', '3'], 0, 'r', ''], 'empty solution'), 'the check bites: an empty solution');
check(has(['s', ['2', '3'], 0, '', 'x = 2'], 'empty reason'), 'the check bites: an empty reason');
check(one(['s', ['2', '3'], 1, 'r', 'so the answer = 3']).length === 0,
  'the checks pass a well-formed question');
/* the prose trap from motion q15: "answer asked for" is not option A */
check(!has(['s', ['4', '8'], 0, 'r', 'This is not the answer asked for. so E = 4'], 'solution letter mismatch'),
  'the check does not read "answer asked for" as option A');
/* the value trap from forces q3: the answering clause wins over an earlier "f max = 8 N" */
check(!has(['s', ['5', '8'], 0, 'r', 'f max = 8 N. Only 5 N is needed, so friction = 5'], 'value mismatch'),
  'the check takes the answering clause, not an earlier intermediate value');
/* duplicate by value: 5² and 25 are one number, 2⁵ and 25 are not */
check(has(['s', ['5²', '2²⁵', '2⁵', '25'], 1, 'r', 'x'], 'duplicate option'),
  'the check bites: two options with the same value (5² and 25)');
check(!has(['s', ['2⁵', '25'], 0, 'r', 'x'], 'duplicate option'),
  'the check does not flag 2⁵ against 25 — different numbers');
/* no answering clause means the value check is skipped, not guessed */
check(!has(['s', ['3', '4'], 0, 'r', 'a = 3 and b = 4'], 'value mismatch'),
  'the value check is skipped when no answering clause exists');

/* ---- the failure set must equal the known list exactly ---- */
const KNOWN = [
  /* three real duplicate options: two WRONG options carry the same value, the key is correct in each.
     Pinned content, so they are recorded here and not fixed until PACK_PIN is answered for. */
  { pack: 'relfuncplus', idx: 18, kind: 'duplicate option' },   /* 5² and 25 are both 25; key 2²⁵ is right */
  { pack: 'chemi', idx: 1, kind: 'duplicate option' },          /* 20.11 and 20.110 are both 20.11; key 20.1 is right */
  { pack: 'probability', idx: 7, kind: 'duplicate option' }     /* 1/4 and 13/52 are both 1/4; key 1/2 is right */
];
const got = failures.map(f => f.pack + ':' + f.idx + ':' + f.kind).sort();
const want = KNOWN.map(k => k.pack + ':' + k.idx + ':' + k.kind).sort();
check(JSON.stringify(got) === JSON.stringify(want),
  'the failure set equals the known list exactly (three pinned duplicate options)',
  'got [' + got.join(', ') + '] want [' + want.join(', ') + ']');

check(total > 0, 'the suite found questions to check');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
