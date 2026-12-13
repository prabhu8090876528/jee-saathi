/* BATCH 759 — mat-11-12 "Introduction to Three-dimensional Geometry", from nothing to a full chapter.
   Checks the pack, its syllabus boundary (no Class 12 lines-and-planes content), the questions,
   and the ledger row that must now describe it honestly, PYQ included.

   node tests/content-759.test.mjs <ROOT> [PAGE] [TAG] */
import { loadBuild } from './lib-build.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const B = loadBuild(ROOT, PAGE);
const PACKS = B.packs || [];
check(!!B.packs, 'the shipped source carries the PACKS array', B.packsFrom || 'not found');
if (B.isSplit) check(B.packsInSplitFile && !B.pageCarriesPacks, 'split build: PACKS was read from an app script, not from the page', 'from ' + (B.packsFrom || 'nothing'));

/* ---------- 1. the pack ---------- */
const pk = PACKS.find(p => p.id === 'intro3d');
check(!!pk, 'pack "intro3d" is present in the app data');
check(!!pk && pk.subject === 'Maths', 'the pack is a Maths pack', pk && pk.subject);
check(!!pk && pk.title === 'Introduction to Three-dimensional Geometry', 'the pack title matches the COVERAGE chapter title, so the ledger maps it by title', pk && pk.title);
check(!!pk && String(pk.subtitle || '').trim().length > 10 && pk.subtitle !== pk.title, 'the pack carries a subtitle of its own', pk && String(pk.subtitle).slice(0, 40));

const secs = (pk && pk.sections) || [], forms = (pk && pk.formulas) || [], qs = (pk && pk.questions) || [];
check(secs.length >= 12, 'notes are 12 sections or more', String(secs.length));
check(forms.length >= 17, 'formulas are 17 entries or more (the honest number for this chapter is 17)', String(forms.length));
check(qs.length === 21, 'questions are 21', String(qs.length));
check(secs.every(s => Array.isArray(s) && s.length === 4 && s.every(x => typeof x === 'string' && x.trim())), 'every section has [title, body, example, note]');
check(forms.every(f => Array.isArray(f) && f.length === 5 && f.every(x => typeof x === 'string' && x.trim())), 'every formula has [name, formula, when, units, worked use]');
check(new Set(secs.map(s => s[0])).size === secs.length, 'no two sections share a title');
check(new Set(forms.map(f => f[0])).size === forms.length, 'no two formulas share a name');

/* ---------- 2. the questions ---------- */
let badOpts = 0, badAns = 0, badText = 0, badSrc = 0, dupOpt = 0;
for (const q of qs) {
  if (!Array.isArray(q) || q.length !== 6 || !Array.isArray(q[1]) || q[1].length !== 4) { badOpts++; continue; }
  if (!(Number.isInteger(q[2]) && q[2] >= 0 && q[2] <= 3)) badAns++;
  if (![q[0], q[3], q[4]].every(x => typeof x === 'string' && x.trim())) badText++;
  if (!/not a PYQ/i.test(String(q[5] || ''))) badSrc++;
  if (new Set(q[1]).size !== 4 || q[1].some(o => typeof o !== 'string' || !o.trim())) dupOpt++;
}
check(badOpts === 0, 'every question has four options', String(badOpts) + ' bad');
check(badAns === 0, 'every answer index is an integer inside 0..3', String(badAns) + ' bad');
check(badText === 0, 'every question has a stem, a hint and a solution', String(badText) + ' bad');
check(dupOpt === 0, 'no question repeats an option value', String(dupOpt) + ' bad');
check(badSrc === 0, 'every question is labelled original and not a PYQ', String(badSrc) + ' bad');
check(new Set(qs.map(q => q[0])).size === qs.length, 'no two questions share a stem');

const counts = { A: 0, B: 0, C: 0, D: 0 };
for (const q of qs) if (Number.isInteger(q[2]) && q[2] >= 0 && q[2] <= 3) counts['ABCD'[q[2]]]++;
check(Object.values(counts).every(v => v >= 4 && v <= 6) && Object.values(counts).filter(v => v > 0).length === 4,
  'the answer letters are spread: no letter above 6 of 21, all four used', JSON.stringify(counts));

/* ---------- 3. the syllabus boundary: Class 11 only ---------- */
const prose = [
  ...secs.flat(), ...forms.flat(), ...qs.flatMap(q => [q[0], q[3], q[4]])
].join(' ').toLowerCase();
const CLASS12 = [
  'shortest distance', 'angle between two lines', 'equation of the plane', 'cartesian equation of a line',
  'vector equation of a line', 'foot of the perpendicular', 'image of a point in a plane', 'coplanarity'
];
const leaked = CLASS12.filter(t => prose.includes(t));
check(leaked.length === 0, 'no Class 12 lines-and-planes content in the pack', leaked.join(' | '));
/* batch 765: every scope note is generated from the NTA unit text */
check(/^NTA 2026 Unit 11: THREE DIMENSIONAL GEOMETRY/i.test(String(pk && pk.scope || '')),
  'the scope note is generated from the NTA unit for this chapter', String(pk && pk.scope).slice(0, 60));
check(/coordinates of a point in space/i.test(String(pk && pk.scope || '')), 'the scope note states the Class 11 chapter it covers');

/* ---------- 4. the ledger row ---------- */
const led = B.ledger;
check(!!led, 'the ledger is shipped inside the app');
const row = led && led.chapters.find(c => c.chapterId === 'mat-11-12');
check(!!row, 'the ledger has a mat-11-12 row');
if (row) {
  check(row.notesSections === secs.length, 'ledger notes equal the pack sections', row.notesSections + ' vs ' + secs.length);
  check(row.formulaEntries === forms.length, 'ledger formulas equal the pack formulas', row.formulaEntries + ' vs ' + forms.length);
  check(row.questions === qs.length, 'ledger questions equal the pack questions', row.questions + ' vs ' + qs.length);
  check(row.notesStatus === 'present' && row.formulasStatus === 'present' && row.questionsStatus === 'present', 'notes, formulas and questions are all present');
  check(row.coverageStatus === 'present' && row.partialReason === null, 'coverage is present with no partial reason', String(row.coverageStatus));
  check(row.pyqRecords === 0 && row.pyqStatus === 'EMPTY', 'PYQ is honestly zero and marked EMPTY', row.pyqRecords + ' / ' + row.pyqStatus);
  check(/PYQ records: 0/.test(String(row.coverageNote || '')), 'the ledger note says the PYQ column is empty', String(row.coverageNote || '').slice(0, 60));
  check(Array.isArray(row.packs) && row.packs.length === 1 && row.packs[0].id === 'intro3d', 'the row carries exactly one pack, intro3d');
  check(row.packs[0].mappedBy === 'title', 'the pack mapped by title, not by an override', row.packs[0].mappedBy);
}

/* ---------- 5. nothing else moved ---------- */
if (led) {
  const others = led.chapters.filter(c => c.chapterId !== 'mat-11-12');
  check(others.length === 74, 'the other 74 chapters are still there', String(others.length));
  const totals = led.totals;
  const sumNotes = led.chapters.reduce((a, c) => a + c.notesSections, 0);
  const sumForms = led.chapters.reduce((a, c) => a + c.formulaEntries, 0);
  const sumQs = led.chapters.reduce((a, c) => a + c.questions, 0);
  check(sumNotes === totals.notesSections && sumForms === totals.formulaEntries && sumQs === totals.questions,
    'the totals block adds up from the rows', `${sumNotes}/${sumForms}/${sumQs}`);
  check(totals.chaptersWithAPack === 52, '52 chapters now carry a pack (51 before this batch)', String(totals.chaptersWithAPack));
  check(led.chapters.filter(c => c.packs.some(p => p.id === 'intro3d')).length === 1, 'the new pack maps to one chapter only');
  /* batch 762: the owner approved raising the chapters that sit at 9 notes and 16 formulas, so the
     count falls by four each time a batch raises a group. It was 32 before 762 and is 28 after. */
  const nineAndSixteen = led.chapters.filter(c => c.notesSections === 9 && c.formulaEntries === 16);
  /* batch 774 moved phy-11-12 off this list, so the count of chapters still at 9/16 is 27 of the original 32 */
/* batch 775 moved phy-11-13 off this list too: 26 of the original 32 remain at 9/16 */
/* batch 776 moved che-11-03 off this list: 25 of the original 32 remain at 9/16 */
/* batch 777 moved che-11-05 off this list: 24 of the original 32 remain at 9/16 */
/* batch 778 moved che-11-08 off this list: 23 of the original 32 remain at 9/16 */
/* batch 780 moved che-11-09 off this list: 22 of the original 32 remain at 9/16 */
/* batch 788 moved mat-11-13 off this list: 21 of the original 32 remain at 9/16 */
/* batch 791 moved mat-11-10 off this list: 20 of the original 32 remain at 9/16 */
/* batch 792 moved mat-11-15 off this list: 19 of the original 32 remain at 9/16 */
/* batch 793 moved mat-11-14 off this list: 18 of the original 32 remain at 9/16 */
/* batch 794 moved mat-11-11 off this list: 17 of the original 32 remain at 9/16 */
check(nineAndSixteen.length === 17, 'the chapters still at 9 notes and 16 formulas: 17 left of the original 32', String(nineAndSixteen.length));
  check(!nineAndSixteen.some(c => c.chapterId === 'mat-11-12'), 'the new chapter is not one of them');
  check(['phy-11-07', 'phy-11-08', 'phy-11-09', 'phy-11-10'].every(id => !nineAndSixteen.some(c => c.chapterId === id)),
    'the four chapters raised in batch 762 have left that group');
}

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
