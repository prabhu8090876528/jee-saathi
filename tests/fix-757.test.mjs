/* FIX-757 — the worked solution of a question lives at q[4] and the single hint at q[3], everywhere.
   No review or history code path may read q[5] as the solution.

   node tests/fix-757.test.mjs <ROOT> [PAGE] [TAG]

   Runs on the single file (ROOT=., PAGE=candidate.html) and on a split build (ROOT=dist-split).
   In split mode the scans read the split app scripts, and the suite PROVES it did: it fails if the
   page still carries PACKS, or if PACKS was read from anywhere other than an app script.
   Every check runs on every build, so the TOTAL count is the same everywhere. */
import { loadBuild } from './lib-build.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const B = loadBuild(ROOT, PAGE);
const code = B.code;
const PACKS = B.packs || [];

/* ---------- 0. what was actually read ---------- */
check(B.pageExists, `the page is on disk (${PAGE})`);
check(!B.isSplit || B.splitScripts.length > 0, 'split build: app scripts were found and read', B.isSplit ? B.splitScripts.length + ' scripts' : 'single file');
check(!!B.packs, 'the shipped source carries the PACKS array', B.packsFrom || 'not found');
if (B.isSplit) {
  check(B.packsInSplitFile && !B.pageCarriesPacks, 'split build: PACKS was read from an app script, not from the page', 'from ' + (B.packsFrom || 'nothing'));
} else {
  check(B.packsFrom === PAGE, 'single file: PACKS was read from the page itself', 'from ' + (B.packsFrom || 'nothing'));
}

/* ---------- 1. no code path still treats q[5] as the solution, and no phantom hint2 ---------- */
check(!/q\[5\]/.test(code), 'no shipped code reads index 5 of a question (the source line stays unshown)');
check(!/solution:\s*q\[5\]/.test(code), 'no mapping sets solution from q[5]');
check(!/hint2:\s*q\[4\]/.test(code), 'the phantom hint2: q[4] mapping is gone');
check(!/\.q\[5\]/.test(code), 'the review list no longer renders item.q[5]');

/* ---------- 2. the history-row mapping, evaluated exactly as shipped ---------- */
const mapM = /return (\{ q: q\[0\], options: q\[1\][^}]*\})/.exec(code);
check(!!mapM, 'the pack history-row mapping is found in the shipped source');
let rowOf = null;
if (mapM) { try { rowOf = new Function('q', 'return ' + mapM[1]); } catch (e) { rowOf = null; } }
check(typeof rowOf === 'function', 'the history-row mapping compiles');

const five = PACKS.filter(p => p.id !== 'induction').map(p => p.questions.find(q => q.length === 5))[0] || null;
const ind = PACKS.find(p => p.id === 'induction') || null;
const six = ind && ind.questions[0] ? ind.questions[0] : null;
check(!!five, 'a five-field pack question exists to test with');
check(!!six && six.length === 6, 'induction carries six-field questions', six ? 'fields ' + six.length : 'missing');

const r5 = (rowOf && five) ? rowOf(five) : {};
check(!!five && r5.solution === five[4], 'five-field: the history row keeps the worked solution (q[4])', String(r5.solution).slice(0, 40));
check(!!five && r5.hint1 === five[3], 'five-field: the history row keeps the single hint (q[3])');
check(!!five && !('hint2' in r5), 'five-field: the history row has no hint2 field');
const r6 = (rowOf && six) ? rowOf(six) : {};
check(!!six && r6.solution === six[4], 'induction: the history row solution is the worked solution (q[4])');
check(!!six && r6.solution !== six[5], 'induction: the history row solution is not the source line', String(r6.solution).slice(0, 40));
check(!!six && !('hint2' in r6), 'induction: the history row has no hint2 field');

/* ---------- 3. the review solution expression, evaluated exactly as shipped ---------- */
const solM = /var sol = item \? (String\(item\.q\[(\d)\] \|\| ''\)) : '';/.exec(code);
check(!!solM, 'the exam-review solution expression is found in the shipped source');
const solIdx = solM ? Number(solM[2]) : -1;
check(solIdx === 4, 'the review reads the solution from q[4]', 'index ' + solIdx);
let solOf = null;
if (solM) { try { solOf = new Function('item', 'return item ? ' + solM[1] + " : '';"); } catch (e) { solOf = null; } }
const s5 = (solOf && five) ? solOf({ q: five }) : '';
const s6 = (solOf && six) ? solOf({ q: six }) : '';
check(!!five && s5 === five[4], 'five-field: the review solution text equals q[4]', String(s5).slice(0, 40));
check(!!five && s5 !== five[3], 'five-field: the review solution is not the hint');
check(!!six && s6 === six[4], 'induction: the review solution text equals the worked solution');
check(!!six && s6 !== six[5], 'induction: the review solution is not the source string', String(s6).slice(0, 40));
check(/Solution: ' \+ esc\(sol\)/.test(code), 'the review list still renders the solution text');

/* ---------- 4. the AI install path obeys the same convention: one hint, solution at index 4 ---------- */
const aiM = /return \[g\.q, g\.options, g\.answer, ([^\]]*)\];/.exec(code);
check(!!aiM, 'the AI install mapping is found in the shipped source');
let arr = null;
if (aiM) {
  try { arr = new Function('g', 'return [g.q, g.options, g.answer, ' + aiM[1] + '];')({ q: 'stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h1', hint2: 'h2', solution: 'SOL' }); } catch (e) { arr = null; }
}
check(Array.isArray(arr) && arr.length === 5, 'an AI question array has five fields', arr ? String(arr.length) : 'did not build');
check(Array.isArray(arr) && arr[4] === 'SOL', 'an AI question keeps its solution at q[4]');
check(Array.isArray(arr) && arr[3] === 'h1', 'an AI question keeps its single hint at q[3]');

/* ---------- 5. the source line never reaches a screen: no renderer touches index 5 ---------- */
const renders = code.match(/esc\([^)]*\[5\][^)]*\)/g) || [];
check(renders.length === 0, 'no renderer escapes a question field at index 5', renders.join(' '));

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
