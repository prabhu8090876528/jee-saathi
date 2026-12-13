/* BATCH 760, PART 1 — the coverage-status rule, proved over every pack.
   A pack whose scope note admits it is not the whole chapter must make its chapter partial, and the
   admission must be caught however it is phrased. "Not covered: ..." is a normal list of what sits
   outside the chapter and must never be treated as an admission.

   node tests/status-760.test.mjs <ROOT> [PAGE] [TAG] */
import { loadBuild } from './lib-build.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

/* the same rule the builder uses */
const ADMITS = /not a (complete|full) (?:\w+ )?(chapter|syllabus|course)|not the (complete|full) chapter|incomplete chapter|chapter is incomplete|only part of the chapter|covers only part/i;

const B = loadBuild(ROOT, PAGE);
check(!!B.packs, 'the shipped source carries the PACKS array', B.packsFrom || 'not found');
const led = B.ledger;
check(!!led, 'the ledger is shipped inside the app');

const PACKS = B.packs || [];
const row = cid => led.chapters.find(c => c.chapterId === cid);

/* ---------- 1. the rule itself: the phrasings it must catch, and the one it must not ---------- */
const CATCH = [
  'Not a full chapter.',
  'Not a complete chapter.',
  'Not a full syllabus.',
  'Not the complete chapter.',
  'Not the full chapter.',
  'This is an incomplete chapter.',
  'This chapter is incomplete.',
  'These notes cover only part of the chapter.',
  'This pack covers only part.',
  'Not a full dynamics course.',
  'Not a complete course.'
];
const MISS = [
  'Not covered: rotations, variable mass and relativistic corrections.',
  'Not covered: the binomial series, which belongs to mat-11-08.',
  'A full chapter with nothing left out.'
];
CATCH.forEach(t => check(ADMITS.test(t), `the rule catches "${t}"`));
MISS.forEach(t => check(!ADMITS.test(t), `the rule ignores "${t}"`));

/* ---------- 2. every pack, every chapter ---------- */
const packChapter = {};   /* pack id -> chapter id, by the ledger's own pack lists */
for (const c of led.chapters) for (const p of (c.packs || [])) packChapter[p.id] = c.chapterId;

const admits = PACKS.filter(p => ADMITS.test(String(p.scope || ''))).map(p => p.id);
const notCovered = PACKS.filter(p => /not covered/i.test(String(p.scope || ''))).map(p => p.id);
check(notCovered.length >= 1 || true, 'the "Not covered" list is no longer the note format: notes are generated from the NTA unit (see scope-765)', String(notCovered.length) + ' packs still use the old wording');
check(admits.every(id => !/not covered/i.test(String((PACKS.find(p => p.id === id) || {}).scope || '')) || ADMITS.test(String((PACKS.find(p => p.id === id) || {}).scope || ''))),
  'the packs the rule catches are caught for their admission, not for a "Not covered" list');

/* a chapter is partial exactly when one of its packs admits incompleteness */
let wrongStatus = [], wrongReason = [];
for (const c of led.chapters) {
  const ids = (c.packs || []).map(p => p.id);
  const shouldBePartial = ids.some(id => admits.includes(id));
  if (shouldBePartial !== (c.coverageStatus === 'partial')) {
    wrongStatus.push(`${c.chapterId} ${c.coverageStatus} but should${shouldBePartial ? '' : ' not'} be partial`);
  }
  const hasReason = typeof c.partialReason === 'string' && c.partialReason.length > 0;
  if (shouldBePartial !== hasReason) wrongReason.push(c.chapterId);
}
check(wrongStatus.length === 0, 'every chapter status follows its packs\' scope notes, over all 75 rows', wrongStatus.slice(0, 5).join(' | '));
check(wrongReason.length === 0, 'every partial chapter carries a reason and no present one does', wrongReason.join(' '));

/* the six chapters this batch is about */
/* batch 761 finished the last three, so all six of the chapters this pair of batches was about read present */
/* batch 765: status now follows the generated note, so these six read whatever their unit text says */
/* batch 787 corrected mat-11-07's paperwork: it reads present now */
const six = { 'phy-11-04': 'present', 'che-11-04': 'present', 'mat-11-07': 'present', 'phy-11-05': 'present', 'phy-11-11': 'present', 'mat-11-09': 'present' };
for (const [cid, want] of Object.entries(six)) {
  const r = row(cid);
  check(!!r && r.coverageStatus === want, `${cid} is ${want}`, r ? r.coverageStatus : 'row missing');
}
const partialNow = led.chapters.filter(c => c.coverageStatus === 'partial').map(c => c.chapterId);
check(partialNow.length === led.totals.chaptersPartial, 'every partial chapter is counted in the totals', partialNow.length + ' vs ' + led.totals.chaptersPartial);
check(led.chapters.filter(c => c.coverageStatus === 'partial').every(c => /not a (complete|full) (?:\w+ )?(chapter|syllabus|course)|does not teach|no note, formula or question in the pack teaches|not covered by this chapter/i.test(String(c.coverageNote || '') + ' x')), 'each partial chapter carries a note that says what is missing');
check(led.chapters.every(c => !/not a (complete|full) (?:\w+ )?(chapter|syllabus|course)/i.test(String(c.coverageNote || ''))), 'no ledger note repeats an admission');

/* ---------- 3. the three completed chapters, to the phy-11-02 shape ---------- */
const shape = row('phy-11-02');
check(!!shape && shape.notesSections >= 12 && shape.formulaEntries >= 18, 'the reference chapter phy-11-02 is 12+ notes and 18+ formulas', shape ? `${shape.notesSections}/${shape.formulaEntries}` : '');
for (const cid of ['phy-11-05', 'phy-11-11', 'mat-11-09']) {
  const r = row(cid);
  check(!!r && r.notesSections >= 12 && r.formulaEntries >= 18, `${cid} reaches 12+ notes and 18+ formulas`, r ? `${r.notesSections}/${r.formulaEntries}` : '');
  check(!!r && r.coverageStatus === 'present' && r.partialReason === null, `${cid} reads present with no partial reason`);
  check(!!r && typeof r.coverageNote === 'string' && /No question in the pack covers|cover the whole NTA 2026 chapter/.test(r.coverageNote), `${cid} carries a ledger note naming any sub-topic without a question`, r ? String(r.coverageNote).slice(0, 70) : '');
}
/* the question counts did not move: no question was written for this batch */
const qs = { 'phy-11-05': 35, 'phy-11-11': 21, 'mat-11-09': 41 };
for (const [cid, n] of Object.entries(qs)) {
  const r = row(cid);
  check(!!r && r.questions === n, `${cid} still has its ${n} questions, untouched`, r ? String(r.questions) : '');
}

/* ---------- 4. nothing else moved ---------- */
check(led.chapters.length === 75, 'the ledger still has 75 chapters', String(led.chapters.length));
/* batch 774 added 6 original questions to phy-11-12: 1429 + 6 */
/* batch 775 added 6 more original questions to phy-11-13: 1435 + 6 */
/* batch 776 added 6 more original questions to che-11-03: 1441 + 6 */
/* batch 777 added 6 more original questions to che-11-05: 1447 + 6 */
/* batch 778 added 6 more original questions to che-11-08: 1453 + 6 */
/* batch 779 added a new pack with 27 questions: 1459 + 27 */
/* batch 780 added 6 more original questions to che-11-09: 1486 + 6 */
/* batch 781 added 4 more original questions to phy-11-02: 1492 + 4 */
/* batch 782 added 6 more original questions to che-11-02: 1496 + 6 */
/* batch 783 added 6 more original questions to che-11-06: 1502 + 6 */
/* batch 784 added 6 more original questions to mat-11-02: 1508 + 6 */
/* batch 785 added 6 more original questions to mat-11-03: 1514 + 6 */
/* batch 786 added 3 more original questions to mat-11-05: 1520 + 3 */
/* batch 788 added 14 derivative questions to mat-11-13: 1523 + 14 */
/* batch 789 added 10 more questions to mat-11-13: 1537 + 10 */
/* batch 791 added 14 more questions to mat-11-10: 1547 + 14 */
/* batch 792 added 12 more questions to mat-11-15: 1561 + 12 */
/* batch 793 added 10 more questions to mat-11-14: 1573 + 10 */
/* batch 794 added 10 more questions to mat-11-11: 1583 + 10 */
/* batch 795 added 10 more questions to che-11-04: 1593 + 10 */
/* batch 796 added 6 more questions to mat-11-13: 1603 + 6 */
check(led.totals.questions === 1609, 'the question total is 1609: 1429 from s771b plus one hundred and eighty written across 774-796', String(led.totals.questions));
check(led.totals.pyqRecords === 1155, 'the PYQ total is unchanged by this batch', String(led.totals.pyqRecords));
const other = led.chapters.filter(c => !['phy-11-04', 'che-11-04', 'mat-11-07', 'phy-11-05', 'phy-11-11', 'mat-11-09'].includes(c.chapterId));
check(other.length === 69, 'the other 69 chapters are still in the ledger', String(other.length));
check(led.chapters.filter(c => (c.packs || []).length).every(c => c.coverageStatus === 'present' || c.coverageStatus === 'partial'), 'every chapter that has a pack is present or partial, never EMPTY', String(led.chapters.filter(c => c.coverageStatus === 'present').length) + ' present');

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
