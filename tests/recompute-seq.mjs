/* Batch R: re-derive every number used in the Sequences & series notes and formula cards.
 * Run: node tests/recompute-seq.mjs   (fails if a number in the pack text disagrees) */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
const checks = []; const ok = (n, cond, val) => { checks.push({ n, cond, val }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${n} :: ${val}`); };

const apNth = (a, d, n) => a + (n - 1) * d;
const apSum = (a, d, n) => (n / 2) * (2 * a + (n - 1) * d);
const gpNth = (a, r, n) => a * Math.pow(r, n - 1);
const gpSum = (a, r, n) => (r === 1 ? n * a : a * (Math.pow(r, n) - 1) / (r - 1));
const gpInf = (a, r) => a / (1 - r);

ok('AP 3,7,11,… 5th term = 19', apNth(3, 4, 5) === 19, apNth(3, 4, 5));
ok('AP 2,5,8,… sum of 10 terms = 155', apSum(2, 3, 10) === 155, apSum(2, 3, 10));
ok('1+2+…+50 = 1275', apSum(1, 1, 50) === 1275, apSum(1, 1, 50));
const n99 = (99 - 4) / 5 + 1;
ok('99 is term 20 of 4,9,14,…', n99 === 20 && apNth(4, 5, 20) === 99, `${n99}`);
ok('GP 1,2,4,… sum of 5 terms = 31', gpSum(1, 2, 5) === 31, gpSum(1, 2, 5));
ok('GP 2,6,18,… 6th term = 486', gpNth(2, 3, 6) === 486, gpNth(2, 3, 6));
ok('8,4,2,… sums to 16', gpInf(8, 0.5) === 16, gpInf(8, 0.5));
const rFromSum = 1 - 8 / 12;
ok('S∞ = 12 with a = 8 gives r = 1/3', Math.abs(rFromSum - 1 / 3) < 1e-12 && Math.abs(gpInf(8, 1 / 3) - 12) < 1e-9, rFromSum);
const minVal = 2 * Math.sqrt(9);
ok('x + 9/x ≥ 6, reached at x = 3', minVal === 6 && 3 + 9 / 3 === 6, minVal);
const sumSq = n => n * (n + 1) * (2 * n + 1) / 6;
ok('1²+…+10² = 385', sumSq(10) === 385, sumSq(10));
ok('first 12 odd numbers = 144', Math.pow(12, 2) === 144, 144);
const threeGp = (() => { for (let r = 1; r < 10; r += 0.5) { const a = Math.cbrt(64); const t = [a / r, a, a * r]; if (Math.abs(t[0] + t[1] + t[2] - 14) < 1e-9) return t; } return null; })();
ok('three positive numbers in GP: product 64, sum 14 → 2, 4, 8', !!threeGp && Math.abs(threeGp[2] - 8) < 1e-9, JSON.stringify(threeGp));
const gp36 = (() => { const r = Math.cbrt(96 / 12); return { r, a: 12 / (r * r) }; })();
ok('GP with 3rd term 12 and 6th term 96 has first term 3', Math.abs(gp36.a - 3) < 1e-9, JSON.stringify(gp36));

const wanted = ['= 19', '= 155', '= 1275', '= 31', '= 486', '= 16', 'r = 1/3', '2√9 = 6', '= 385', '= 144', 'n = 20'];
const missing = wanted.filter(w => html.indexOf(w) < 0);
ok('every derived number appears in the pack text', missing.length === 0, missing.join(', ') || 'all present');
const bad = checks.filter(c => !c.cond).length;
console.log(`\nTOTAL ${checks.length}  PASS ${checks.length - bad}  FAIL ${bad}`);
process.exit(bad ? 1 : 0);
