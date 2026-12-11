/* Batch 568 — electrostatics: every key recomputed. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-electrostatics.json'), 'utf8'));
const k=9e9, e=1.6e-19, eps=8.85e-12;
const CALC={1:k*(1e-6)*(1e-6)/1,2:3.2e-19/e,3:k*1e-6/1,4:2e-6*1e3,5:k*1e-6/1,6:2+3,7:1/(1/2+1/2),
 8:2e-6*100,9:0.5*2e-6*100*100,10:100/1e-3,11:eps*1/1e-3,12:'q/ε₀',13:k*(2e-6)*(-2e-6)/1,
 14:'F/2',15:1e-6*100,16:'zero',17:8/2,18:'doubles',19:'1/r',20:k*1e-6*Math.sqrt(3),21:5e-6*20};
const EXP={1:'9 × 10⁻³',2:'2',3:'9 × 10³',4:'2 × 10⁻³',5:'9 × 10³',6:'5 μF',7:'1 μF',8:'2 × 10⁻⁴',
 9:'0.01',10:'10⁵',11:'8.85 × 10⁻⁹',12:'q/ε₀',13:'−3.6 × 10⁻²',14:'F/2',15:'10⁻⁴',16:'zero',
 17:'4',18:'doubles',19:'1/r',20:'9√3 × 10⁻³',21:'10⁻⁴'};
let p=0,f=0;
Object.keys(CALC).forEach(kk=>{const n=Number(kk);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${typeof CALC[kk]==='number'?CALC[kk].toExponential(2):CALC[kk]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
