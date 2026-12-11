/* FIX-757 — the worked solution of a question lives at q[4] and the single hint at q[3], everywhere.
   No review or history code path may read q[5] as the solution.
   node tests/fix-757.test.mjs <ROOT> [PAGE] [TAG]
   runs on the single file (ROOT=., PAGE=candidate.html) and on the split build (ROOT=dist-split). */
import fs from 'fs'; import path from 'path';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

/* ---------- gather every shipped script: the page, plus app/*.js when the build is split ---------- */
function readAll() {
  const parts = [];
  const pagePath = path.join(ROOT, PAGE);
  check(fs.existsSync(pagePath), `the page is on disk (${pagePath})`);
  if (fs.existsSync(pagePath)) parts.push(fs.readFileSync(pagePath, 'utf8'));
  const appDir = path.join(ROOT, 'app');
  if (fs.existsSync(appDir)) {
    for (const f of fs.readdirSync(appDir).sort()) {
      if (/\.js$/.test(f)) parts.push(fs.readFileSync(path.join(appDir, f), 'utf8'));
    }
  }
  return parts.join('\n');
}
const corpus = readAll();

/* ---------- PACKS, read out of the shipped source, then stripped so code scans see code only ---------- */
function packsText(text) {
  const at = text.indexOf('const PACKS = ');
  if (at < 0) return null;
  const start = at + 'const PACKS = '.length;
  let d = 0, inS = false, es = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return text.slice(start, k + 1); }
  }
  return null;
}
const pj = packsText(corpus);
check(!!pj, 'the shipped source carries the PACKS array');
const PACKS = pj ? JSON.parse(pj) : [];
const code = pj ? corpus.replace(pj, '') : corpus;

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

const five = PACKS.filter(p => p.id !== 'induction').map(p => p.questions.find(q => q.length === 5))[0];
const ind = PACKS.find(p => p.id === 'induction');
const six = ind && ind.questions[0];
check(!!five, 'a five-field pack question exists to test with');
check(!!six && six.length === 6, 'induction carries six-field questions', six ? 'fields ' + six.length : 'missing');

if (rowOf && five) {
  const r = rowOf(five);
  check(r.solution === five[4], 'five-field: the history row keeps the worked solution (q[4])', String(r.solution).slice(0, 40));
  check(r.hint1 === five[3], 'five-field: the history row keeps the single hint (q[3])');
  check(!('hint2' in r), 'five-field: the history row has no hint2 field');
}
if (rowOf && six) {
  const r = rowOf(six);
  check(r.solution === six[4], 'induction: the history row solution is the worked solution (q[4])');
  check(r.solution !== six[5], 'induction: the history row solution is not the source line', String(six[5]).slice(0, 40));
  check(!('hint2' in r), 'induction: the history row has no hint2 field');
}

/* ---------- 3. the review solution expression, evaluated exactly as shipped ---------- */
const solM = /var sol = item \? (String\(item\.q\[(\d)\] \|\| ''\)) : '';/.exec(code);
check(!!solM, 'the exam-review solution expression is found in the shipped source');
const solIdx = solM ? Number(solM[2]) : -1;
check(solIdx === 4, 'the review reads the solution from q[4]', 'index ' + solIdx);
let solOf = null;
if (solM) { try { solOf = new Function('item', 'return item ? ' + solM[1] + " : '';"); } catch (e) { solOf = null; } }
if (solOf && five) {
  const s = solOf({ q: five });
  check(s === five[4], 'five-field: the review solution text equals q[4]', String(s).slice(0, 40));
  check(s !== five[3], 'five-field: the review solution is not the hint');
}
if (solOf && six) {
  const s = solOf({ q: six });
  check(s === six[4], 'induction: the review solution text equals the worked solution');
  check(s !== six[5], 'induction: the review solution is not the source string', String(six[5]).slice(0, 40));
}
check(/Solution: ' \+ esc\(sol\)/.test(code), 'the review list still renders the solution text');

/* ---------- 4. the AI install path obeys the same convention: one hint, solution at index 4 ---------- */
const aiM = /return \[g\.q, g\.options, g\.answer, ([^\]]*)\];/.exec(code);
check(!!aiM, 'the AI install mapping is found in the shipped source');
if (aiM) {
  let arr = null;
  try { arr = new Function('g', 'return [g.q, g.options, g.answer, ' + aiM[1] + '];')({ q: 'stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h1', hint2: 'h2', solution: 'SOL' }); } catch (e) { arr = null; }
  check(Array.isArray(arr) && arr.length === 5, 'an AI question array has five fields', arr ? String(arr.length) : 'did not build');
  check(Array.isArray(arr) && arr[4] === 'SOL', 'an AI question keeps its solution at q[4]');
  check(Array.isArray(arr) && arr[3] === 'h1', 'an AI question keeps its single hint at q[3]');
}

/* ---------- 5. the source line never reaches a screen: no renderer touches index 5 ---------- */
const renders = code.match(/esc\([^)]*\[5\][^)]*\)/g) || [];
check(renders.length === 0, 'no renderer escapes a question field at index 5', renders.join(' '));

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
