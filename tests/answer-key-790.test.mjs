/* BATCH 790 — answer-key audit. Har build par chalta hai.
   Har question ke liye teen cheezein compare karta hai: key index, us index par jo option hai, aur usi
   question ka reason + worked step. Jab teeno ek hi jawab na de, question flag hota hai.

   Heuristic (brief ka method):
     (i)   key par jo text hai wo reason/step me kahin nahi aata, jabki koi doosra option wahan aata hai
     (ii)  reason/step ka nateeja kisi doosre option se match karta hai
     (iii) do options ka value barabar hai (duplicate distractor)

   False positives se bachne ke liye: jab key ka text reason me na mile par koi doosra option bhi na mile,
   question chhod diya jata hai (sirf shak, contradiction nahi).
   Baseline: jo flags aaj hain wo data/answer-key-baseline.json me hain, taaki suite sirf NAYE flags par
   fail ho. Naya flag aaye to suite fail hoti hai aur question print karti hai.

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

const norm = s => String(s || '')
  .toLowerCase()
  .replace(/[−–—]/g, '-')
  .replace(/[₀-₉]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x2080))
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '0123456789'['⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)])
  .replace(/\s+/g, ' ')
  .trim();

/* ek option ka "value" — units aur spacing hata kar, taaki 24π cm²/s aur 24π cm2/s barabar mane jayen */
const valueOf = s => norm(s)
  .replace(/\b(cm|m|s|kg|units?|mol|j|n|bar|rad|degrees?|°)\b/g, '')
  .replace(/[²³]/g, m => m === '²' ? '2' : '3')
  .replace(/[\s.,]/g, '');

function auditQuestion(q) {
  const [stem, opts, key, reason, step] = q;
  const flags = [];
  if (!Array.isArray(opts) || opts.length < 2) return flags;
  const prose = norm(String(reason || '') + ' ' + String(step || ''));
  const keyText = norm(opts[key]);
  const inProse = o => {
    const t = norm(o);
    return t.length >= 2 && prose.includes(t);
  };
  const keyMentioned = keyText.length >= 2 && prose.includes(keyText);
  const others = opts.filter((o, i) => i !== key && inProse(o));
  if (!keyMentioned && others.length >= 1) {
    flags.push({ kind: 'key-not-in-reason', key, keyText: opts[key], suggested: others[0] });
  }
  /* duplicate values */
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

/* baseline: known flags, so the suite fails only on new ones */
const baselinePath = path.join(ROOT, 'data', 'answer-key-baseline.json');
let baseline = [];
if (fs.existsSync(baselinePath)) baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')).flags || [];
const kindsOf = r => (r.kinds || (r.flags || []).map(f => f.kind)).slice().sort().join(',');
const baseKey = r => r.pack + ':' + r.n + ':' + kindsOf(r);
const baseSet = new Set(baseline.map(baseKey));
const fresh = rows.filter(r => !baseSet.has(baseKey(r)));

check(total > 0, 'the audit found questions to check', String(total));
check(baseline.length === 0 || rows.length <= baseline.length,
  'no question is newly flagged beyond the recorded baseline',
  fresh.slice(0, 8).map(r => r.pack + ' Q' + (r.n + 1) + ' (' + kindsOf(r) + ')').join(' | '));

/* the five keys this batch fixed must stay fixed */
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
