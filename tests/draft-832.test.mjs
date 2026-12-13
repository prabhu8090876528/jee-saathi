/* BATCH 832 — the draft content for the three partial chapters is checked before the owner sees it.

   node tests/draft-832.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const draftPath = path.join(ROOT, 'DRAFT-class11-newcontent.md');
check(fs.existsSync(draftPath), 'the draft file exists');
const d = fs.existsSync(draftPath) ? fs.readFileSync(draftPath, 'utf8') : '';

/* ---- 1. the three chapters and the counts ---- */
for (const id of ['mat-11-10', 'mat-11-13', 'mat-11-15']) {
  check(d.indexOf(id) !== -1, 'the draft covers ' + id);
}
const sections = [...d.matchAll(/^### SECTION: (.+)$/gm)].map(m => m[1].trim());
const cards = d.split('\n').filter(l => /^\|\s*\d+\s*\|/.test(l) && l.split('|').filter(c => c.trim()).length === 7);
const questions = [...d.matchAll(/^\*\*Q(\d+)\.\*\*/gm)].map(m => m[1]);
console.log('      sections ' + sections.length + ', cards ' + cards.length + ', questions ' + questions.length);
check(sections.length === 5, 'five sections', sections.length + '');
check(cards.length === 12, 'twelve formula cards', cards.length + '');
check(questions.length === 24, 'twenty-four questions', questions.length + '');

/* the totals table must agree with the real counts */
check(/\|\s*\*\*total\*\*\s*\|\s*\*\*5\*\*\s*\|\s*\*\*12\*\*\s*\|\s*\*\*24\*\*\s*\|/.test(d),
  'the totals row says 5 / 12 / 24');

/* ---- 2. every section carries five fields ---- */
const blocks = d.split(/^### SECTION: /m).slice(1);
const badSec = [];
for (const b of blocks) {
  const title = b.split('\n')[0].trim();
  for (const field of ['**Body**', '**Worked example**', '**Trap**', '**Recall question**']) {
    if (b.indexOf(field) === -1) badSec.push(title + ' missing ' + field);
  }
  const body = (b.split('**Body**')[1] || '').split('**Worked example**')[0] || '';
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  if (words < 80) badSec.push(title + ' body only ' + words + ' words');
}
check(badSec.length === 0, 'every section has title, body (80+ words), example, trap and recall', badSec.slice(0, 4).join(' | '));

/* ---- 3. every question: 4 options, valid key, clue, solution, no duplicate value ---- */
function optionValue(s) {
  let t = String(s || '').trim()
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '^' + '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
    .replace(/[×*]/g, 'x').replace(/−/g, '-').replace(/\s+/g, '');
  let m = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(t); if (m) return Number(m[1]) / Number(m[2]);
  m = /^(-?\d+(?:\.\d+)?)x10\^?(-?\d+)$/.exec(t); if (m) return Number(m[1]) * Math.pow(10, Number(m[2]));
  m = /^(-?\d+(?:\.\d+)?)\^(-?\d+(?:\.\d+)?)$/.exec(t); if (m) return Math.pow(Number(m[1]), Number(m[2]));
  m = /^-?\d+(?:\.\d+)?$/.exec(t); if (m) return Number(t);
  if (/^√\d+(?:\.\d+)?$/.test(t)) return Math.sqrt(Number(t.slice(1)));
  return null;
}
const qBlocks = d.split(/^\*\*Q\d+\.\*\*/m).slice(1);
const badQ = [];
qBlocks.forEach((b, i) => {
  const n = i + 1;
  const opts = [...b.matchAll(/^- ([A-D])\. (.+)$/gm)].map(m => m[2].trim());
  if (opts.length !== 4) { badQ.push('Q' + n + ': ' + opts.length + ' options'); return; }
  const keyM = /\*\*Key:\*\*\s*([A-D])/.exec(b);
  if (!keyM) { badQ.push('Q' + n + ': no key'); return; }
  if (!/\*\*Clue:\*\*/.test(b)) badQ.push('Q' + n + ': no clue');
  if (!/\*\*Solution:\*\*/.test(b)) badQ.push('Q' + n + ': no solution');
  const vals = opts.map(optionValue).filter(v => v !== null);
  const seen = new Set(); let dup = false;
  for (const v of vals) { if (seen.has(v)) dup = true; seen.add(v); }
  if (dup) badQ.push('Q' + n + ': two options share a value (' + opts.join(' / ') + ')');
});
check(badQ.length === 0, 'every question has 4 options, a key, a clue, a solution and no duplicate option value',
  badQ.slice(0, 4).join(' | '));

/* ---- 4. a numeric question's solution states the keyed value ---- */
const numericBad = [];
qBlocks.forEach((b, i) => {
  const n = i + 1;
  const opts = [...b.matchAll(/^- ([A-D])\. (.+)$/gm)].map(m => m[2].trim());
  const keyM = /\*\*Key:\*\*\s*([A-D])/.exec(b);
  if (!keyM || opts.length !== 4) return;
  const keyText = opts[keyM[1].charCodeAt(0) - 65];
  const v = optionValue(keyText);
  if (v === null) return;                       /* a word answer, nothing to compare */
  const sol = (b.split('**Solution:**')[1] || '');
  /* the solution must state the answer as a number somewhere */
  /* the solution may state the answer as a decimal, a fraction or a surd, so collect all three */
  const nums = [];
  for (const m of sol.matchAll(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g)) nums.push(Number(m[1]) / Number(m[2]));
  for (const m of sol.matchAll(/√\s*(\d+(?:\.\d+)?)/g)) nums.push(Math.sqrt(Number(m[1])));
  for (const m of sol.matchAll(/-?\d+(?:\.\d+)?/g)) nums.push(Number(m[0]));
  if (!nums.some(x => Math.abs(x - v) < 1e-6)) numericBad.push('Q' + n + ': solution never states ' + keyText);
});
check(numericBad.length === 0, 'every numeric question states its keyed answer in the solution',
  numericBad.slice(0, 4).join(' | '));

/* ---- 4b. key distribution: every letter 4..9 times, none over half ---- */
const keyLetters = [...d.matchAll(/\*\*Key:\*\*\s*([A-D])/g)].map(m => m[1]);
const dist = { A: 0, B: 0, C: 0, D: 0 };
for (const L of keyLetters) dist[L] = (dist[L] || 0) + 1;
console.log('      draft key distribution: A ' + dist.A + ' B ' + dist.B + ' C ' + dist.C + ' D ' + dist.D +
  ' of ' + keyLetters.length);

/* batch 834: the band is relative to the number of questions, not a fixed 4..9 count, so a draft of ten
   or forty questions is judged on its own shape. 15%..35% per letter; the app itself sits at 28/25/24/23%. */
function distributionProblems(letters) {
  const c = { A: 0, B: 0, C: 0, D: 0 };
  for (const L of letters) c[L] = (c[L] || 0) + 1;
  const n = letters.length || 1;
  const bad = [];
  for (const L of 'ABCD') {
    const pct = (c[L] / n) * 100;
    if (pct < 15 || pct > 35) bad.push(L + ' is ' + pct.toFixed(1) + '% (need 15..35%)');
  }
  return bad;
}
check(distributionProblems(keyLetters).length === 0,
  'the key is spread across A-D (each letter 15..35% of the questions)', distributionProblems(keyLetters).join('; '));

/* bite-tests: all-A must fail; a small draft of 3/3/2/2 must pass (the old 4..9 rule failed it wrongly) */
check(distributionProblems(Array(24).fill('A')).length > 0,
  'the check bites: twenty-four answers all on A fail');
check(distributionProblems(['A','A','A','B','B','B','C','C','D','D']).length === 0,
  'a ten-question draft spread 3/3/2/2 passes — the band is relative, not a fixed count');

/* ---- 4c. no stem may lean on the question before it ---- */
const LEANING = [/\bfor the same\b/i, /\bthe same X\b/i, /\bprevious question\b/i, /\bas above\b/i,
  /\bfrom Q\d/i, /\bin the previous part\b/i, /\bsame data\b/i, /\bsame distribution\b/i];
function leaningStems(stems) {
  const bad = [];
  stems.forEach((st, i) => {
    for (const re of LEANING) if (re.test(st)) { bad.push('Q' + (i + 1) + ': "' + re.source + '"'); break; }
  });
  return bad;
}
const stems = [...d.matchAll(/^\*\*Q\d+\.\*\* (.+)$/gm)].map(m => m[1]);
const lean = leaningStems(stems);
check(lean.length === 0, 'no stem leans on the question before it', lean.join(' | '));
check(leaningStems(['For the same X, Var(X) is:']).length > 0,
  'the check bites: a stem that says "For the same X" fails');

/* ---- 5. no placeholder ---- */
check(!/\b(TODO|TBD|lorem ipsum|placeholder|coming soon|xxx)\b/i.test(d), 'the draft carries no placeholder text');

/* ---- 6. PACKS untouched ---- */
const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const start = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packsJson = (() => {
  let depth = 0, inS = false, es = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') depth++; else if (c === ']') { depth--; if (depth === 0) return html.slice(start, k + 1); }
  }
  throw new Error('PACKS not parsed');
})();
const packs = JSON.parse(packsJson);
const sectionsNow = packs.reduce((a, p) => a + (p.sections || []).length, 0);
const cardsNow = packs.reduce((a, p) => a + (p.formulas || []).length, 0);
const qsNow = packs.reduce((a, p) => a + (p.questions || []).length, 0);
/* informational: the app's own distribution, for the record */
const allKeys = [];
for (const p2 of packs) for (const q of (p2.questions || [])) allKeys.push('ABCD'[q[2]] || '?');
const appDist = { A: 0, B: 0, C: 0, D: 0 };
for (const L of allKeys) if (appDist[L] !== undefined) appDist[L]++;
console.log('      app key distribution (informational): A ' + appDist.A + ' B ' + appDist.B +
  ' C ' + appDist.C + ' D ' + appDist.D + ' of ' + allKeys.length);

/* informational: how many live stems lean on a previous question */
const liveStems = [];
for (const p3 of packs) for (const q of (p3.questions || [])) liveStems.push({ pack: p3.id, stem: String(q[0] || '') });
const liveLean = liveStems.filter(x => LEANING.some(re => re.test(x.stem)));
console.log('      live stems leaning on a previous question (informational): ' + liveLean.length +
  ' of ' + liveStems.length + (liveLean.length ? ' — e.g. ' + liveLean.slice(0, 5).map(x => x.pack).join(', ') : ''));

console.log('      PACKS now: ' + sectionsNow + ' sections, ' + cardsNow + ' cards, ' + qsNow + ' questions');
check(sectionsNow === 715 && cardsNow === 1144 && qsNow === 1609,
  'PACKS is untouched (715 / 1144 / 1609)', sectionsNow + ' / ' + cardsNow + ' / ' + qsNow);
/* none of the draft's new titles may already be in PACKS */
const drafted = sections.map(s => s.toLowerCase());
const alreadyThere = drafted.filter(t => packs.some(p => (p.sections || []).some(x => String(x[0] || '').toLowerCase() === t)));
check(alreadyThere.length === 0, 'no drafted section title is already in PACKS', alreadyThere.join(', '));

/* ---- the draft says what it is ---- */
check(/PACKS me kuch nahi daala/.test(d), 'the draft states that nothing was added to PACKS');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
