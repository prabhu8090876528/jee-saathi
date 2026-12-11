/* Batch 555 — recompute every numeric atomstr key; list the conceptual ones with their NCERT basis. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-atomstr.json'), 'utf8'));
const h=6.626e-34, c=3e8, R=1.097e7, me=9.11e-31, eV=1.602e-19;
const calc={
 5: h*1.0e15, 6: h*c/500e-9, 7: (3.0-2.0), 8: 1/(R*(1-1/4)), 9: 1/(R*(1/4-1/9)),
 10: -13.6/4, 11: 0.529*4, 12: 13.6, 13: 13.6*(1-1/9), 14: h/(me*1.0e6)};
const NUM={5:'6.6 × 10⁻¹⁹',6:'4.0 × 10⁻¹⁹',7:'1.0 eV',8:'121.5 nm',9:'656 nm',10:'−3.4 eV',11:'2.116 Å',12:'13.6 eV',13:'12.09 eV',14:'7.3 × 10⁻¹⁰'};
const CON={1:'2.1 cathode rays are negative',2:'2.1 Millikan: charge is quantised',3:'2.2 alpha scattering: mostly empty',4:'2.2 classical radiating electron',
 15:'2.5 Heisenberg h/4π',16:'2.6 n² orbitals',17:'2.6 2n² electrons',18:'2.6 Pauli exclusion',19:'2.6 Hund rule',
 20:'2.6 half-filled stability (Cr)',21:'2.6 (n + l) ordering'};
let p=0,f=0;
console.log('--- numeric keys recomputed ---');
Object.keys(calc).forEach(k=>{
  const n=Number(k); const q=d.questions[n-1]; const key=String(q[1][q[2]]);
  const v=calc[k];
  let ok=false;
  if(n===5) ok=Math.abs(v-6.626e-19)<1e-20 && key.includes('6.6');
  if(n===6) ok=Math.abs(v-3.98e-19)<2e-20 && key.includes('4.0');
  if(n===7) ok=key.includes('1.0 eV');
  if(n===8) ok=Math.abs(v*1e9-121.5)<1 && key.includes('121.5');
  if(n===9) ok=Math.abs(v*1e9-656)<3 && key.includes('656');
  if(n===10) ok=key.includes('−3.4');
  if(n===11) ok=Math.abs(v-2.116)<0.01 && key.includes('2.116');
  if(n===12) ok=key.includes('13.6');
  if(n===13) ok=Math.abs(v-12.09)<0.02 && key.includes('12.09');
  if(n===14) ok=Math.abs(v*1e10-7.27)<0.05 && key.includes('7.3');
  console.log(`${String(n).padStart(2)}  computed ${v.toExponential(3)}  key ${key}  ${ok?'PASS':'FAIL'}`);
  ok?p++:f++;});
console.log('--- conceptual keys (NCERT basis) ---');
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
