/* BATCH 758, TASK A — the answer letter must be spread across every pack, not parked on one letter.
   For every pack with 10 or more questions: no single letter may hold more than 60% of the answers,
   and all four letters must be used. The induction pack was 21/21 on A before this batch.

   node tests/spread-758.test.mjs <ROOT> [PAGE] [TAG] */
import { loadBuild } from './lib-build.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const B = loadBuild(ROOT, PAGE);
check(!!B.packs, 'the shipped source carries the PACKS array', B.packsFrom || 'not found');
if (B.isSplit) check(B.packsInSplitFile && !B.pageCarriesPacks, 'split build: PACKS was read from an app script, not from the page', 'from ' + (B.packsFrom || 'nothing'));
const PACKS = B.packs || [];
const L = 'ABCD';

function spread(pack) {
  const n = pack.questions.length;
  const counts = { A: 0, B: 0, C: 0, D: 0 };
  let bad = 0;
  for (const q of pack.questions) {
    const a = q && q[2];
    if (!(Number.isInteger(a) && a >= 0 && a <= 3)) { bad++; continue; }
    counts[L[a]]++;
  }
  const top = Math.max(...Object.values(counts));
  return { n, counts, bad, top, topShare: n ? top / n : 0, used: Object.values(counts).filter(v => v > 0).length };
}

const packs = PACKS.filter(p => Array.isArray(p.questions) && p.questions.length >= 10);
check(packs.length > 0, 'packs with 10 or more questions were found', String(packs.length));

let over = [], unused = [], badIdx = 0;
for (const p of packs) {
  const s = spread(p);
  badIdx += s.bad;
  if (s.topShare > 0.6) over.push(`${p.id} ${s.top}/${s.n} on ${L[Object.values(s.counts).indexOf(s.top)]}`);
  if (s.used < 4) unused.push(`${p.id} uses ${s.used}/4 letters`);
}
check(badIdx === 0, 'every answer index is an integer inside 0..3', badIdx ? badIdx + ' bad' : 'all packs');
check(over.length === 0, 'no pack with 10+ questions parks more than 60% of its answers on one letter', over.slice(0, 6).join(' | '));
check(unused.length === 0, 'every pack with 10+ questions uses all four letters', unused.slice(0, 6).join(' | '));

/* the pack this batch changed, checked by name so a regression is loud */
const ind = PACKS.find(p => p.id === 'induction');
check(!!ind, 'the induction pack is present');
if (ind) {
  const s = spread(ind);
  check(s.n === 21, 'induction still has 21 questions', String(s.n));
  check(s.counts.A === 6 && s.counts.B === 5 && s.counts.C === 5 && s.counts.D === 5,
    'induction answers are spread 6/5/5/5 over A/B/C/D', JSON.stringify(s.counts));
  check(Object.values(s.counts).every(v => v >= 4 && v <= 6), 'induction: every letter holds 4 to 6 of 21', JSON.stringify(s.counts));
  check(s.used === 4, 'induction uses all four letters', String(s.used));
  /* the move is a re-order, never an edit: the correct text must still be one of the four options */
  check(ind.questions.every(q => Array.isArray(q[1]) && q[1].length === 4 && new Set(q[1]).size === 4),
    'induction: every question still has four different options');
  check(ind.questions.every(q => typeof q[1][q[2]] === 'string' && q[1][q[2]].trim()),
    'induction: the stored answer index still points at a real option');
}

/* a one-line census, so the numbers are visible rather than implied */
for (const p of packs) {
  const s = spread(p);
  console.log(`      ${p.id.padEnd(16)} ${s.n.toString().padStart(3)} q   A${s.counts.A} B${s.counts.B} C${s.counts.C} D${s.counts.D}`);
}

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
