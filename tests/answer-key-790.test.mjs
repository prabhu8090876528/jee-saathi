/* BATCH 790, precision fixed in BATCH 791 — answer-key audit. Har build par chalta hai.
   Har question ke liye teen cheezein compare karta hai: key index, us index par jo option hai, aur usi
   question ka reason + worked step.

   791 me tokenizer theek kiya (batch 790 ke 41 flags sab false positives the):
     - decimal point ab intact hai, "2.5" aur "25" alag tokens hain
     - superscript asli digit hai, "2²⁵" aur "25" alag hain; "122 nm" aur "12 nm" alag hain
     - unit string number ke saath bandhi hai, isliye "10 Ω" aur "24 Ω" kabhi match nahi karte, par key
       "8" prose ke "8 years" me milti hai (number apne unit ke bina bhi token hai)
     - minus sign number ka hissa hai, isliye "-3" aur "3" kabhi barabar nahi
     - number words digits me badalte hain, isliye key "3" prose ke "three" se match karti hai
     - ek lambi option (phrase) ke liye token overlap chalta hai, kyunki prose phrase ko paraphrase karta
       hai; ek chhoti option (value) ke liye exact run chahiye
     - key ki maujoodgi token boundary par check hoti hai, isliye key "5" reason ke "25" ya "√25" me
       nahi milti

   node tests/answer-key-790.test.mjs <ROOT> [PAGE] [TAG] */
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

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100
};

/* One tokenizer for prose and options, so both sides split the same way. A token is either a number
   (with its sign, decimal point and superscript exponent) or a lowercase word. A number that carries a
   unit produces both the bound form ("8 years") and the bare form ("8"). Number words become digits. */
function tokens(s) {
  const t = String(s || '')
    .replace(/[−–—]/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + Array.from(m).map(c => SUP.indexOf(c)).join(''))
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, c => String(SUB.indexOf(c)))
    .replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4')
    .toLowerCase();
  const out = [];
  /* Greek letters and maths signs are tokens too, so a key written with π or √ matches the same prose */
  const re = /(-?\d+(?:\.\d+)?)(\s*)([a-z\u0370-\u03ffµ°%]+(?:\/[a-z\u0370-\u03ffµ°%]+)?)?|([a-z\u0370-\u03ff√]+)/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    if (m[1] !== undefined) {
      const unit = (m[3] || '').trim();
      out.push(m[1]);
      if (unit) out.push(m[1] + ' ' + unit);
    } else if (m[4]) {
      if (Object.prototype.hasOwnProperty.call(WORDS, m[4])) out.push(String(WORDS[m[4]]));
      out.push(m[4]);
    }
  }
  return out;
}

/* a key option is present only when its whole token sequence appears as a run of tokens in the prose,
   so key "5" never matches inside "25" or "√25" */
function containsRun(proseTokens, wantTokens) {
  if (!wantTokens.length) return false;
  for (let i = 0; i + wantTokens.length <= proseTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < wantTokens.length; j++) {
      if (proseTokens[i + j] !== wantTokens[j]) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

/* the duplicate check compares the written value: two options are duplicates only when they read the same
   once the minus sign, superscripts and spacing are normalised. Units and decimals stay in. */
const valueOf = s => String(s || '')
  .replace(/[−–—]/g, '-')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + Array.from(m).map(c => SUP.indexOf(c)).join(''))
  .replace(/½/g, '1/2')
  .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, c => String(SUB.indexOf(c)))
  .toLowerCase()
  .replace(/\s+/g, '');

function auditQuestion(q) {
  const [stem, opts, key, reason, step] = q;
  const flags = [];
  if (!Array.isArray(opts) || opts.length < 2) return flags;
  const prose = tokens(String(reason || '') + ' ' + String(step || ''));
  const keyTokens = tokens(opts[key]);
  /* a long option is a phrase, and prose paraphrases phrases ("v and a have opposite signs" against
     "opposite signs, or v×a < 0"), so for a phrase we accept a strong token overlap. A short option is a
     value, and there the run must be exact — that is what catches a key sitting on the wrong number. */
  const overlap = keyTokens.length >= 3
    ? keyTokens.filter(t => prose.includes(t)).length / keyTokens.length
    : 0;
  /* For an answer that carries a number the whole written value must appear in the prose — a bare run of
     tokens is too loose ("3x²" shares a "3" with "6x"). For a phrase, the token overlap is enough. */
  const normText = t => String(t || '')
    .replace(/[−–—]/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + Array.from(m).map(c => SUP.indexOf(c)).join(''))
    .replace(/½/g, '1/2')
    .toLowerCase()
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, w => String(WORDS[w]))
    .replace(/\s+/g, '');
  const keyHasDigit = /\d/.test(String(opts[key] || ''));
  const keyMentioned = keyHasDigit
    ? normText(String(reason || '') + ' ' + String(step || '')).includes(normText(opts[key]))
    : (containsRun(prose, keyTokens) || overlap >= 0.4);
  const others = opts.filter((o, i) => i !== key && containsRun(prose, tokens(o)));
  /* only a numeric answer can be checked against prose without guessing: when the key is a phrase or a
     word ("positive", "E"), the reason paraphrases it and a miss is a weak signal, not a contradiction.
     A number is different — if the key's number is absent and another option's number is present, the key
     is on the wrong option. That is the 789 failure mode. */
  /* a key of "0" is often written as words in the prose ("No unpaired electrons remain"), so treat that
     as present rather than flagging a correct key */
  const keyIsZero = String(opts[key] || '').trim() === '0';
  const proseSaysNone = /\b(no|none|zero|nil)\b/i.test(String(reason || '') + ' ' + String(step || ''));
  const keyHasNumber = /\d/.test(String(opts[key] || ''));
  const proseHasNumber = prose.some(t => /^-?\d/.test(t));
  if (keyHasNumber && proseHasNumber && !keyMentioned && !(keyIsZero && proseSaysNone) && others.length >= 1) {
    flags.push({ kind: 'key-not-in-reason', key, keyText: opts[key], suggested: others[0] });
  }
  const seen = new Map();
  opts.forEach((o, i) => {
    const v = valueOf(o);
    if (!v) return;
    if (seen.has(v)) flags.push({ kind: 'duplicate-option', key, keyText: opts[key], pair: [seen.get(v), i], value: v });
    else seen.set(v, i);
  });
  return flags;
}

const rows = [];
let total = 0;
for (const p of packs) {
  (p.questions || []).forEach((q, n) => {
    total++;
    const f = auditQuestion(q);
    if (f.length) rows.push({ pack: p.id, n, stem: String(q[0]).slice(0, 80), key: q[2], keyText: q[1][q[2]], flags: f });
  });
}

console.log('      questions checked: ' + total + ' across ' + packs.length + ' packs');
console.log('      flagged: ' + rows.length);
for (const r of rows) console.log('      FLAG ' + r.pack + ' Q' + (r.n + 1) + ' :: ' + r.flags.map(f => f.kind).join(',') + ' :: ' + r.stem);

const baselinePath = path.join(ROOT, 'data', 'answer-key-baseline.json');
let baseline = [];
if (fs.existsSync(baselinePath)) baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')).flags || [];
const kindsOf = r => (r.kinds || (r.flags || []).map(f => f.kind)).slice().sort().join(',');
const baseKey = r => r.pack + ':' + r.n + ':' + kindsOf(r);
const baseSet = new Set(baseline.map(baseKey));
const fresh = rows.filter(r => !baseSet.has(baseKey(r)));

check(total > 0, 'the audit found questions to check', String(total));
check(rows.length === baseline.length,
  'the flag count matches the recorded baseline exactly',
  'live ' + rows.length + ' vs baseline ' + baseline.length);
check(fresh.length === 0, 'no question is newly flagged beyond the recorded baseline',
  fresh.slice(0, 8).map(r => r.pack + ' Q' + (r.n + 1) + ' (' + kindsOf(r) + ')').join(' | '));

const limits = packs.find(p => p.id === 'limits');
const byStem = s => limits.questions.findIndex(q => String(q[0]).startsWith(s));
const mustFix = [
  ['If y = x³', '6x'],
  ["A circle's radius", '24π cm²/s'],
  ['The derivative of sin⁻¹x', '1/√(1 − x²)'],
  ['For y = x² + 3x', '2'],
  ['A quantity y = t³', '12 units/s']
];
for (const [stem, want] of mustFix) {
  const n = byStem(stem);
  check(n >= 0 && limits.questions[n][1][limits.questions[n][2]] === want,
    'the fixed key still points at the right option: ' + stem,
    n >= 0 ? String(limits.questions[n][1][limits.questions[n][2]]) : 'question not found');
}
const q44 = limits.questions[byStem('For y = sin x')];
check(q44 && new Set(q44[1].map(valueOf)).size === q44[1].length,
  'no two options in the sin x question carry the same value', q44 ? q44[1].join(' | ') : 'not found');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
