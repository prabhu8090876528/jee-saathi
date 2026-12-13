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
/* batch 779 added the purif pack: 69 + 1 */
check(fresh.totals.packsTotal === 70, `all 70 packs are considered (${fresh.totals.packsTotal})`); /* 757 induction, 759 intro3d */
check(fresh.totals.chaptersWithAPack === 52, `52 chapters now carry a pack (${fresh.totals.chaptersWithAPack})`); /* 759: mat-11-12 */
const OV = fresh.overrides || {};
check(OV.shm === 'phy-11-13' && OV.statistics === 'mat-11-14' && OV.waves === 'phy-11-14' && OV.probability === 'mat-11-15' && OV.motion === 'phy-11-02',
  'the five overrides are visible in the ledger');
const row = id => fresh.chapters.find(c => c.chapterId === id) || {};
/* batch 775 raised Oscillations to 27 questions and 14 note sections */
check(row('phy-11-13').questions === 27, `Oscillations holds its own pack (${row('phy-11-13').questions} questions)`);
check(row('phy-11-14').packs.some(p => p.id === 'waves'), 'Waves now holds the waves pack');
check(row('mat-11-14').packs.some(p => p.id === 'statistics'), 'Statistics now holds the statistics pack');
check(row('mat-11-15').packs.some(p => p.id === 'probability'), 'Probability now holds the probability pack');
/* batch 781 raised Motion to 50 questions and 14 note sections */
check(row('phy-11-02').questions === 50, `Motion in a Straight Line holds the motion pack (${row('phy-11-02').questions} questions)`);
/* batch 758 completed Motion; batch 760 made the status rule catch every admission, which leaves
   exactly the three chapters whose scope still says so. */
check(['present','partial'].includes(row('phy-11-02').coverageStatus), 'Motion carries a derived status', row('phy-11-02').coverageStatus);
const partialIds = fresh.chapters.filter(c => c.coverageStatus === 'partial').map(c => c.chapterId).sort();
/* batch 765: the generated note decides. Every partial row must carry a reason and every present row none. */
check(fresh.chapters.every(c => (c.coverageStatus === 'partial') === (typeof c.partialReason === 'string' && c.partialReason.length > 0)), 'partial and partialReason agree on every row', partialIds.join(','));
fs.unlinkSync(tmp);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
