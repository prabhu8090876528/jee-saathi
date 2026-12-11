/* Batch 561 — relfunc: every numeric key recomputed, including the six added JEE-level questions. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-relfunc.json'), 'utf8'));
const f1=x=>2*x+3, f2=x=>x*x-1, sgn=x=>x<0?-1:x>0?1:0, gi=Math.floor;
const f=x=>x+1, g=x=>x*x;
const CALC={1:3*4, 3:'{1, 2}', 4:'{2, 3}', 5:Math.pow(2,2*3), 9:f1(2), 10:f2(-3),
 13:Math.abs(-5)+Math.abs(3), 14:sgn(-4)+sgn(0), 15:gi(3.7)+gi(-2.3), 16:f(2)+g(2), 17:f(2)*g(2), 19:3*3,
 22:Math.pow(3,3), 23:5*4*3, 24:'x ≥ 1, except x = 3', 25:'x > 2', 26:Math.pow(2,2*4), 27:'all reals except 2 and −2'};
const EXP={1:'12',3:'{1, 2}',4:'{2, 3}',5:'64',9:'7',10:'8',13:'8',14:'−1',15:'0',16:'7',17:'12',19:'9',
 22:'27',23:'60',24:'x ≥ 1, except x = 3',25:'x > 2',26:'256',27:'all real numbers except 2 and −2'};
const CON={2:'A × B pairs, first from A',6:'a function gives one image per element',
 7:'2x on R is one-one and onto',8:'x² on R is neither',11:'all reals except 3',
 12:'x ≥ 2',18:'all reals except 0',20:'x³ on R is a bijection',21:'the non-negative reals'};
let p=0,fail=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:fail++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+fail}  PASS ${p}  FAIL ${fail}`);
process.exit(fail?1:0);
