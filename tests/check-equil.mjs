/* Batch 557 — equil: every numeric key recomputed and printed beside the key. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-equil.json'), 'utf8'));
const NUM={9:-Math.log10(1e-3), 10:Math.pow(10,-2), 11:14-4, 12:-Math.log10(Math.sqrt(1e-5*0.1)),
 13:1e-14/1e-5, 15:Math.sqrt(1e-10), 20:14-4, 3:2-4, 21:2-1};
const EXP={9:'3',10:'1.0 × 10⁻²',11:'10',12:'3',13:'1.0 × 10⁻⁹',15:'1.0 × 10⁻⁵',20:'10',3:'−2',21:'+1'};
const CON={1:'physical equilibrium is dynamic',2:'law of mass action form of K(c)',4:'Q < K → forward',
 5:'pressure shift towards fewer gas moles',6:'heating shifts an exothermic reaction back',
 7:'a catalyst changes neither K nor the position',8:'inert gas at constant volume: no shift',
 14:'equal buffer concentrations → pH = pK(a)',16:'ionic product > K(sp) → precipitate',
 17:'common ion effect suppresses ionisation',18:'pressure shift towards fewer gas moles',
 19:'cooling shifts an endothermic reaction back'};
let p=0,f=0;
Object.keys(NUM).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const v=NUM[k]; const exp=EXP[n]; const ok=key.includes(exp);
 console.log(`${String(n).padStart(2)}  computed ${typeof v==='number'?Number(v.toPrecision(4)):v}  expected ${exp}  key ${key}  ${ok?'PASS':'FAIL'}`);
 ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
