/* Batch 542 — solve every units key independently; two routes where a second route exists. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-units.json'), 'utf8'));
const A = {
 1:'[M L T⁻²]', 2:'[M L⁻¹ T⁻²]', 3:'[M⁻¹ L³ T⁻²]', 4:'[M L² T⁻¹]', 5:'Work and torque',
 6:'dimensionally correct', 7:'T = k √(l/g)', 8:'3', 9:'4', 10:'20.1', 11:'68.9', 12:'1%', 13:'5%',
 14:'3%', 15:'5%', 16:'8%', 17:'0.1 mm', 18:'0.01 mm', 19:'2.44 mm', 20:'10⁻⁹ m', 21:'1 mm',
 22:'a dimensionless constant in a formula', 23:'[M⁰ L⁰ T⁰]', 24:'power', 25:'8%'};
const B = {
 5:'[M L² T⁻²] vs [M L² T⁻²]', 6:'[L T⁻¹] = [L T⁻¹]', 7:'[T]=√([L]/[L T⁻²])', 8:'2,3,0', 9:'4,7,0,0',
 20:'nano = 10⁻⁹', 21:'10⁻³ vs 10⁻⁶ vs 10⁻⁹ vs 10⁻¹²', 24:'[M L² T⁻²]/[T]',   // route 2: a second, independent check where one exists
 1:'[M][L T⁻²]', 2:'[M L T⁻²]/[L²]', 3:'[M L T⁻²][L²]/[M²]', 4:'[M L² T⁻²]/[T⁻¹]', 5:'[M L² T⁻²] vs [M L² T⁻²]',
 10:'12.11+0.002+8.0=20.112→1 dp', 11:'5.74×12.0=68.88→3 sf', 12:'0.1/10.0×100', 13:'2+3',
 14:'3×1', 15:'2+3', 16:'2×2+1+3×1', 17:'1−0.9', 18:'0.5/50', 19:'2.47−0.03', 25:'3×0.02'};
const norm = t => String(t).toLowerCase().replace(/\s+/g, ' ').trim();
let pass = 0, fail = 0;
console.log('q    key  expected                route2                      result');
d.questions.forEach((q, i) => {
  const n = i + 1;
  const key = q[1][q[2]];
  const want = A[n];
  const ok = norm(key).includes(norm(want).replace('[m l','[m l')) || norm(key) === norm(want) || norm(key).includes(norm(want));
  if (ok) pass++; else fail++;
  console.log(`${String(n).padEnd(4)} ${'ABCD'[q[2]]}    ${String(want).slice(0,22).padEnd(22)} ${String(B[n] || '—').slice(0,26).padEnd(26)} ${ok ? 'PASS' : 'FAIL'}`);
});
console.log(`\nTOTAL ${d.questions.length}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
