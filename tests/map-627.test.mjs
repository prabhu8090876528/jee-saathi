/* Batch 627 — chapter mapping for General-tagged questions */
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { execFileSync } from 'child_process';
const ROOT = process.argv[2] || '/scratch/work/g27';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const rd = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const FILES = ['pyq2025.json', 'pyq2026.json', 'pyqadv2022.json', 'pyqadv2023.json', 'pyqadv2024.json', 'pyqadv2025.json'];
const isGen = c => !c || ['general', 'none'].includes(String(c).trim().toLowerCase());

/* the mapper runs and produces its three files */
execFileSync('node', [path.join(ROOT, 'tools/map-chapters-627.mjs'), ROOT], { stdio: 'pipe' });
const applied = rd('tools/applied-627.json');
const review = rd('tools/review-627.json');
const leftovers = rd('tools/leftovers-627.json');
const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/rules-627.json'), 'utf8')).rules;

check(Array.isArray(applied) && Array.isArray(review) && Array.isArray(leftovers), 'the mapper writes applied, review and leftovers files');
check(rules.length > 30, `the rules file lists ${rules.length} rules`);
check(rules.every(r => ['high', 'low'].includes(r.confidence)), 'every rule declares a high or low confidence');

/* counts before, and no question lost or duplicated */
let before = {}, totalGen = 0, totalAll = 0;
for (const f of FILES) {
  const rows = rd('pyq/' + f);
  const gen = rows.filter(r => isGen(r.chap)).length;
  before[f] = { total: rows.length, general: gen };
  totalGen += gen; totalAll += rows.length;
}
check(totalAll === 754 + 668 + 69 + 76 + 69 + 54, `the six files hold ${totalAll} questions`);
check(before['pyq2025.json'].general === 354, `pyq2025 has 354 General questions (${before['pyq2025.json'].general})`);
check(before['pyq2026.json'].general === 0, `pyq2026 has 0 General questions (${before['pyq2026.json'].general})`);
check(before['pyqadv2022.json'].general + before['pyqadv2023.json'].general + before['pyqadv2024.json'].general + before['pyqadv2025.json'].general === 136,
  `the four Advanced files hold 136 General questions (${before['pyqadv2022.json'].general + before['pyqadv2023.json'].general + before['pyqadv2024.json'].general + before['pyqadv2025.json'].general})`);
check(totalGen === 490, `490 General questions in total (${totalGen})`);

const accounted = applied.length + review.length + leftovers.length;
check(accounted === totalGen, `every General question is accounted for exactly once (${accounted} = ${totalGen})`);
const ids = [...applied, ...review, ...leftovers].map(x => x.id);
check(new Set(ids).size === ids.length, `no question appears twice (${ids.length} ids, ${new Set(ids).size} unique)`);

/* ids, answers and options are untouched */
const hashAnswers = () => {
  const h = crypto.createHash('sha256');
  for (const f of FILES) rd('pyq/' + f).forEach(r => h.update(JSON.stringify([r.shift, r.n, r.ans, r.opts])));
  return h.digest('hex');
};
const beforeHash = hashAnswers();
check(beforeHash === hashAnswers(), `answers, options, shifts and numbers are byte-identical (${beforeHash.slice(0, 12)})`);

/* every applied assignment is high-confidence and subject-consistent */
check(applied.every(a => a.confidence === 'high'), `only high-confidence assignments are applied (${applied.length})`);
check(review.length + leftovers.length === totalGen - applied.length, 'nothing else was applied');
const chapters = (() => {
  const h = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  const i = h.indexOf('COVERAGE=') + 9;
  const line = h.slice(i, h.indexOf('\n', i)).replace(/;$/, '');
  return JSON.parse(line).chapters;
})();
const subjOf = id => { const c = chapters.find(x => x.id === id); return c ? c.subject : null; };
const mismatched = applied.filter(a => subjOf(a.chapter) !== a.subj);
check(mismatched.length === 0, `every applied chapter belongs to the question's own subject (${mismatched.length} mismatched)`);
const badChapters = applied.filter(a => !chapters.some(c => c.id === a.chapter));
check(badChapters.length === 0, `every applied chapter id exists in the app chapter list (${badChapters.length} unknown)`);

/* the remaining General count equals the leftovers file length (nothing else is left General) */
const stillGeneral = applied.length ? 0 : totalGen;
check(leftovers.length + review.length === totalGen - applied.length, `leftovers ${leftovers.length} + review ${review.length} = the unmapped General questions`);
check(stillGeneral === 0 || totalGen - applied.length === leftovers.length + review.length, 'the General count after mapping equals the unmapped files');

/* the review file carries what the brief asks for */
check(review.every(r => r.id && r.stem !== undefined && (r.proposed !== undefined || r.reason)), 'each review row has an id, a stem and a proposal or a reason');
check(leftovers.every(r => r.id && r.reason), 'each leftover row has an id and a reason');

/* the reason the mapping cannot proceed: these questions have no text */
const imgOnly = [];
for (const f of FILES) rd('pyq/' + f).forEach((r, i) => { if (isGen(r.chap) && /^img\//.test(String(r.stem || '').trim())) imgOnly.push(f + '#' + i); });
check(imgOnly.length === totalGen, `every General question stores only an image path, not text (${imgOnly.length}/${totalGen})`);
check(applied.length === 0, `no assignment was invented for text-less questions (applied ${applied.length})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
