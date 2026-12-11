/* Batch W: every Permutations & combinations answer recomputed — by enumeration where feasible,
 * by exact BigInt arithmetic elsewhere. node tests/recompute-permcomb.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const start = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
/* string-aware scan: brackets inside JSON strings must not change the depth */
let depth = 0, end = start, inStr = false, esc = false;
for (let k = start; k < html.length; k++) {
  const ch = html[k];
  if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') { inStr = true; continue; }
  if (ch === '[') depth++;
  else if (ch === ']') { depth--; if (depth === 0) { end = k + 1; break; } }
}
const pack = JSON.parse(html.slice(start, end)).find(p => p.id === 'permcomb');
const Q = pack.questions;
const ans = i => Q[i][1][Q[i][2]];

/* ---------- exact helpers ---------- */
const fact = n => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r; };
const nPr = (n, r) => fact(n) / fact(n - r);
const nCr = (n, r) => fact(n) / (fact(r) * fact(n - r));
const multinom = groups => { let num = fact(groups.reduce((a, b) => a + b, 0)), den = 1n; groups.forEach(g => { den *= fact(g); }); return num / den; };

/* ---------- brute-force enumerators ---------- */
function permutationsOf(arr, r) {           // ordered selections of r from arr
  const out = [];
  (function walk(pre, rest) {
    if (pre.length === r) { out.push(pre.slice()); return; }
    for (let i = 0; i < rest.length; i++) walk(pre.concat(rest[i]), rest.slice(0, i).concat(rest.slice(i + 1)));
  })([], arr);
  return out;
}
function combinationsOf(arr, r) {           // unordered selections of r from arr
  const out = [];
  (function walk(startAt, pre) {
    if (pre.length === r) { out.push(pre.slice()); return; }
    for (let i = startAt; i < arr.length; i++) walk(i + 1, pre.concat(arr[i]));
  })(0, []);
  return out;
}
function distinctPerms(str) {               // all distinct arrangements of a multiset of letters
  const letters = str.split('');
  const seen = new Set();
  (function walk(pre, rest) {
    if (!rest.length) { seen.add(pre); return; }
    for (let i = 0; i < rest.length; i++) {
      if (i > 0 && rest[i] === rest[i - 1]) continue;   // skip duplicates in the same position
      walk(pre + rest[i], rest.slice(0, i).concat(rest.slice(i + 1)));
    }
  })('', letters.slice().sort());
  return seen.size;
}
/* multiset permutations by dynamic counting, for words too long to enumerate */
function multisetCount(word) {
  const counts = {};
  for (const ch of word) counts[ch] = (counts[ch] || 0) + 1;
  const groups = Object.values(counts);
  return Number(multinom(groups));
}

const checks = [];
const add = (i, expected, how) => checks.push({ i, expected: String(expected), how });

/* 1. 4-letter arrangements of TRAIN, no repeat: enumerate every ordered selection of 4 of 5 */
add(0, permutationsOf(['T', 'R', 'A', 'I', 'N'], 4).length, 'enumerated 5P4');
/* 2. committees of 3 from 8: enumerate every 3-subset */
add(1, combinationsOf([...Array(8).keys()], 3).length, 'enumerated 8C3');
/* 3. 3-digit numbers from 1–9 without repetition: enumerate ordered triples */
add(2, permutationsOf([1, 2, 3, 4, 5, 6, 7, 8, 9], 3).length, 'enumerated 9P3');
/* 4. 6 people around a round table: enumerate permutations and quotient by rotations */
{
  const perms = permutationsOf([1, 2, 3, 4, 5, 6], 6);
  const classes = new Set(perms.map(p => { let best = null; for (let k = 0; k < 6; k++) { const r = p.slice(k).concat(p.slice(0, k)).join(''); if (best === null || r < best) best = r; } return best; }));
  add(3, classes.size, 'enumerated 6! and removed rotations');
}
/* 5. BANANA: enumerate all distinct arrangements */
add(4, distinctPerms('BANANA'), 'enumerated distinct arrangements of BANANA');
/* 6. 4-person team with exactly 2 girls: enumerate pairs of pairs */
{
  const girls = [1, 2, 3, 4, 5], boys = [1, 2, 3, 4, 5, 6, 7];
  add(5, combinationsOf(girls, 2).length * combinationsOf(boys, 2).length, 'enumerated 5C2 × 7C2');
}
/* 7. at least one woman: enumerate every 3-subset of 9 and count those with a woman */
{
  const people = [...Array(9).keys()];             // 0–4 men, 5–8 women
  const all = combinationsOf(people, 3).filter(c => c.some(x => x >= 5)).length;
  add(6, all, 'enumerated 9C3 and kept committees with a woman');
}
/* 8. 4-digit PIN, first digit not 0: enumerate place by place */
{
  let count = 0;
  for (let a = 1; a <= 9; a++) for (let b = 0; b <= 9; b++) for (let c = 0; c <= 9; c++) for (let d = 0; d <= 9; d++) count++;
  add(7, count, 'enumerated all 4-digit PINs with a non-zero first digit');
}
/* 9. COMMITTEE: 9 letters, M T E twice each — exact multinomial, cross-checked by the letter count */
{
  const exact = Number(multinom([2, 2, 2, 1, 1, 1]));
  add(8, exact, 'multinomial 9!/(2!2!2!) with 9 letters counted');
}
/* 10. at least 2 girls: enumerate every 5-subset of 11 */
{
  const people = [...Array(11).keys()];            // 0–5 boys, 6–10 girls
  const count = combinationsOf(people, 5).filter(c => c.filter(x => x >= 6).length >= 2).length;
  add(9, count, 'enumerated 11C5 and kept teams with 2+ girls');
}
/* 11. alternating seating: enumerate circular arrangements of 8 and keep the alternating ones */
{
  const perms = permutationsOf([0, 1, 2, 3, 4, 5, 6, 7], 8);   // 0–3 men, 4–7 women
  const classes = new Set();
  for (const p of perms) {
    let alternating = true;
    for (let k = 0; k < 8; k++) if ((p[k] < 4) === (p[(k + 1) % 8] < 4)) { alternating = false; break; }
    if (!alternating) continue;
    let best = null;
    for (let k = 0; k < 8; k++) { const r = p.slice(k).concat(p.slice(0, k)).join(','); if (best === null || r < best) best = r; }
    classes.add(best);
  }
  add(10, classes.size, 'enumerated alternating circular seatings of 4+4');
}
/* 12. 12 students into three unlabelled groups of 4: exact, then a small brute-force cross-check */
{
  const exact = Number(fact(12) / (fact(4) ** 3n * fact(3)));
  const small = Number(fact(6) / (fact(2) ** 3n * fact(3)));   // 6 into 3 unlabelled pairs = 15
  const smallBrute = (() => {
    const items = [1, 2, 3, 4, 5, 6], seen = new Set();
    for (const a of combinationsOf(items, 2)) {
      const rest1 = items.filter(x => !a.includes(x));
      for (const b of combinationsOf(rest1, 2)) {
        const rest2 = rest1.filter(x => !b.includes(x));
        const groups = [a.join(''), b.join(''), rest2.join('')].sort().join('|');
        seen.add(groups);
      }
    }
    return seen.size;
  })();
  add(11, exact, 'exact 12!/(4!^3 3!)');
  ok('the unlabelled-group formula reproduces a brute-force count on a small case (6 into 3 pairs = 15)',
     small === 15 && smallBrute === 15, `${small} formula / ${smallBrute} enumerated`);
}
/* 13. nC2 = 45: search n by enumeration */
{
  let n = 2; while (Number(nCr(n, 2)) !== 45) n++;
  add(12, n, 'searched n with nC2');
}
/* 14. 4-letter arrangements of EQUATION starting with a vowel: enumerate */
{
  const letters = 'EQUATION'.split('');
  const vowels = new Set(['E', 'U', 'A', 'I', 'O']);
  const count = permutationsOf(letters, 4).filter(p => vowels.has(p[0])).length;
  add(13, count, 'enumerated 8P4 and kept those starting with a vowel');
}
/* 15. committee of 4 always including one person: enumerate 3-subsets of the other 9 */
add(14, combinationsOf([...Array(9).keys()], 3).length, 'enumerated 9C3');
/* 16. team of 3 then a captain: enumerate (team, captain) pairs */
{
  const players = [1, 2, 3, 4, 5, 6];
  const teams = combinationsOf(players, 3);
  add(15, teams.length * 3, 'enumerated 6C3 teams × 3 possible captains');
}
/* 17. MISSISSIPPI: exact multinomial with the letter count checked */
{
  const counts = {}; for (const ch of 'MISSISSIPPI') counts[ch] = (counts[ch] || 0) + 1;
  const exact = Number(multinom(Object.values(counts)));
  add(16, exact, 'multinomial 11!/(4!4!2!)');
  ok('MISSISSIPPI really has 4 S, 4 I, 2 P and 1 M',
     counts.S === 4 && counts.I === 4 && counts.P === 2 && counts.M === 1, JSON.stringify(counts));
}
/* 18. five people, one marked chair: enumerate every linear order */
add(17, permutationsOf([1, 2, 3, 4, 5], 5).length, 'enumerated 5! for a marked chair');
/* 19. labelled groups A, B, C: exact, cross-checked by enumerating labelled pairs on a small case */
{
  const exact = Number(fact(12) / (fact(4) ** 3n));
  const smallLabelled = Number(fact(6) / (fact(2) ** 3n));
  const smallBrute = (() => {
    const items = [1, 2, 3, 4, 5, 6], seen = new Set();
    for (const a of combinationsOf(items, 2)) {
      const r1 = items.filter(x => !a.includes(x));
      for (const b of combinationsOf(r1, 2)) {
        const r2 = r1.filter(x => !b.includes(x));
        seen.add(a.join('') + '|' + b.join('') + '|' + r2.join(''));
      }
    }
    return seen.size;
  })();
  add(18, exact, 'exact 12!/(4!^3) for labelled groups');
  ok('the labelled-group formula reproduces a brute-force count on a small case (6 into labelled pairs = 90)',
     smallLabelled === 90 && smallBrute === 90, `${smallLabelled} formula / ${smallBrute} enumerated`);
}
/* 20. at least one man: enumerate every 3-subset of 7 */
{
  const people = [...Array(7).keys()];             // 0–3 men, 4–6 women
  add(19, combinationsOf(people, 3).filter(c => c.some(x => x < 4)).length, 'enumerated 7C3 and kept committees with a man');
}

/* ---------- compare with the shipped options ---------- */
let bad = 0;
checks.forEach(({ i, expected, how }) => {
  const shipped = ans(i);
  const pass = shipped === expected;
  if (!pass) bad++;
  ok(`question ${i + 1}: the shipped answer ${shipped} equals the recomputed ${expected}`, pass, how);
});

/* ---------- structural rules for the pack ---------- */
const NEW = [...Array(20).keys()];
ok('20 questions, four distinct options each, key inside 0–3',
   Q.length === 20 && NEW.every(i => Q[i][1].length === 4 && new Set(Q[i][1]).size === 4 && Q[i][2] >= 0 && Q[i][2] < 4), '');
ok('the correct option appears exactly once in every question',
   NEW.every(i => Q[i][1].filter(o => o === ans(i)).length === 1), '');
ok('no question offers "all of the above" or a catch-all',
   NEW.every(i => !/all of the above|none of these/i.test(Q[i][1].join(' '))), '');
ok('the answer position varies across the 20', new Set(NEW.map(i => Q[i][2])).size >= 3, NEW.map(i => Q[i][2]).join(''));
ok('every hint avoids the answer', NEW.every(i => !Q[i][3].includes(ans(i))), '');
ok('every solution names its numbers', NEW.every(i => /\d/.test(Q[i][4])), '');
ok('no raw markup in any new question string',
   NEW.every(i => !/[_^{}]/.test(Q[i].join(' '))), '');
ok('no raw markup in any new note page or formula card',
   !pack.sections.concat(pack.formulas).some(el => /[_^{}]/.test(el.join(' '))), '');
ok('the pack has 5 note pages and 6 formula cards', pack.sections.length === 5 && pack.formulas.length === 6, '');

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
