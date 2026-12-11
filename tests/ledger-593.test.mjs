/* Batch 593 — the shipped ledger must match a fresh count from the data files */
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const ROOT = process.argv[2] || '/scratch/work/led';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };

/* re-derive into a temp file with the same script, then compare */
const tmp = path.join(ROOT, '.ledger-recheck.json');
execFileSync('node', [path.join(ROOT, 'tests', 'build-ledger-593.mjs'), ROOT, tmp], { stdio: 'pipe' });
const fresh = JSON.parse(fs.readFileSync(tmp, 'utf8'));
const shipped = JSON.parse(fs.readFileSync(path.join(ROOT, 'coverage-ledger.json'), 'utf8'));
const inPage = (() => {
  const h = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  const m = h.match(/window\.__COVERAGE_LEDGER=(\{[\s\S]*?\});<\/script>/);
  return m ? JSON.parse(m[1]) : null;
})();
check(!!inPage, 'the ledger is shipped inside the app');
check(JSON.stringify(inPage) === JSON.stringify(shipped), 'the ledger inside the app equals coverage-ledger.json');
check(JSON.stringify(fresh.chapters) === JSON.stringify(shipped.chapters), 'the shipped ledger matches a fresh count from the data files');
check(fresh.totals.chapters === 75, `the ledger covers the 75 chapters in scope (${fresh.totals.chapters})`);
const ids = new Set(fresh.chapters.map(c => c.chapterId));
check(ids.size === fresh.chapters.length, 'every chapter appears once');
check(fresh.chapters.every(c => /^[a-z]{3}-1[12]-\d{2}$/.test(c.chapterId)), 'only real NCERT chapter ids are in the ledger');

/* the PYQ column must equal the records in pyq2026.json, split by chapter tag */
const PYQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2026.json'), 'utf8'));
check(PYQ.length === 668, `the PYQ pack still holds 668 records (${PYQ.length})`);
const pyqTotal = fresh.chapters.reduce((a, c) => a + c.pyqRecords, 0);
const outside = fresh.totals.pyqRecordsOutsideScope;
/* batch 595: a second PYQ pack (2025) is now in scope, counted by chapConf: ok in the total,
   uncertain as approximate, untagged ignored */
const PYQ25 = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2025.json'), 'utf8'));
const y25ok = PYQ25.filter(q => q.chap && (q.chapConf === 'ok')).length;
/* batch 596: the Advanced 2022-2025 sets are in scope too, counted by chapConf the same way */
const ADV = ['2022', '2023', '2024', '2025'].flatMap(y => JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyqadv' + y + '.json'), 'utf8')));
const advOk = ADV.filter(q => q.chap && (q.chapConf === 'ok')).length;
check(pyqTotal === PYQ.length - outside + y25ok + advOk,
  `ledger PYQ counts add up to all three sets (${pyqTotal} = ${PYQ.length - outside} 2026 + ${y25ok} 2025 + ${advOk} Advanced)`);
check(fresh.chapters.every(c => c.pyqApproximate ===
  PYQ.filter(q => q.chap === c.chapterId && q.chap_uncertain).length +
  PYQ25.filter(q => q.chap === c.chapterId && q.chapConf === 'uncertain').length +
  ADV.filter(q => q.chap === c.chapterId && q.chapConf === 'uncertain').length),
  'approximate PYQ tags are counted as approximate, across all three sets');

/* every count is derived, and an empty chapter says EMPTY rather than a made-up number */
check(fresh.chapters.every(c => (c.notesSections === 0 ? c.notesStatus === 'EMPTY' : c.notesStatus === 'present')), 'notes status is derived, not typed');
check(fresh.chapters.every(c => (c.questions === 0 ? c.questionsStatus === 'EMPTY' : c.questionsStatus === 'present')), 'question status is derived, not typed');
const empties = fresh.chapters.filter(c => c.questions === 0).length;
check(empties > 0, `chapters with no practice pack are recorded as EMPTY (${empties})`);

/* the numbers in the ledger must equal what the app data actually holds */
const h = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
check(/ledgerLine\(c\)/.test(h), 'the Coverage screen renders the ledger line per chapter');

/* batch 594: the mapping must account for every pack, and the five overrides must be visible */
const PACKS = (() => {
  const st = h.indexOf('const PACKS = [') + 'const PACKS = '.length;
  let d = 0, en = -1, inS = false, es = false;
  for (let k = st; k < h.length; k++) { const c = h[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } }
  return JSON.parse(h.slice(st, en));
})();
const packQuestions = PACKS.reduce((a, p) => a + (p.questions || []).length, 0);
const inLedger = fresh.chapters.reduce((a, c) => a + c.questions, 0);
const unmapped = (fresh.unmappedPacks || []).reduce((a, p) => a + p.questions, 0);
check(inLedger + unmapped === packQuestions, `every pack question is accounted for (${inLedger} in the ledger + ${unmapped} unmapped = ${packQuestions} in PACKS)`);
check(fresh.totals.packsTotal === 68, `all 68 packs are considered (${fresh.totals.packsTotal})`); /* batch 757 added the induction pack for mat-11-04 */
check(fresh.totals.chaptersWithAPack === 51, `51 chapters now carry a pack (${fresh.totals.chaptersWithAPack})`); /* batch 757: mat-11-04 now carries the induction pack */
const OV = fresh.overrides || {};
check(OV.shm === 'phy-11-13' && OV.statistics === 'mat-11-14' && OV.waves === 'phy-11-14' && OV.probability === 'mat-11-15' && OV.motion === 'phy-11-02',
  'the five overrides are visible in the ledger');
const row = id => fresh.chapters.find(c => c.chapterId === id) || {};
check(row('phy-11-13').questions === 21, `Oscillations now holds its own pack (${row('phy-11-13').questions} questions)`);
check(row('phy-11-14').packs.some(p => p.id === 'waves'), 'Waves now holds the waves pack');
check(row('mat-11-14').packs.some(p => p.id === 'statistics'), 'Statistics now holds the statistics pack');
check(row('mat-11-15').packs.some(p => p.id === 'probability'), 'Probability now holds the probability pack');
check(row('phy-11-02').questions === 46, `Motion in a Straight Line now holds the motion pack (${row('phy-11-02').questions} questions)`);
/* batch 758: phy-11-02 was brought to full coverage, so nothing is partial any more and the
   Motion row must say so. The derivation is unchanged: the status still follows the pack's scope. */
check(row('phy-11-02').coverageStatus === 'present', 'Motion is marked present: its scope no longer says it is not a complete chapter');
check(row('phy-11-02').partialReason === null, 'Motion carries no partial reason', String(row('phy-11-02').partialReason));
check(row('phy-11-02').notesSections >= 12 && row('phy-11-02').formulaEntries >= 18, 'Motion has at least 12 notes and 18 formulas', `${row('phy-11-02').notesSections}/${row('phy-11-02').formulaEntries}`);
check(fresh.chapters.filter(c => c.coverageStatus === 'partial').length === 0, 'no chapter is marked partial any more');
check(fresh.chapters.every(c => c.coverageStatus === 'EMPTY' || c.coverageStatus === 'present' || c.coverageStatus === 'partial'), 'every chapter has a known coverage status');
fs.unlinkSync(tmp);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
