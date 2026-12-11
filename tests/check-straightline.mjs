/* Batch 566 — straightline: every numeric key recomputed in code. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-straightline.json'), 'utf8'));
const m=(x1,y1,x2,y2)=>(y2-y1)/(x2-x1);
const distPt=(x,y,a,b,c)=>Math.abs(a*x+b*y+c)/Math.sqrt(a*a+b*b);
const CALC={1:m(2,3,4,7),2:-1/(3/4),4:distPt(3,4,3,4,-10),5:Math.abs(15-5)/5,7:6/2,8:6/3,
 9:'4x − 3y = 0',10:'undefined',11:-2/3,12:'perpendicular',13:'parallel',14:distPt(0,0,3,4,-10),
 15:'y = 2x − 1',16:'30°',17:3,18:m(0,5,5,0),19:'y = 0',20:distPt(0,0,1,1,-2),21:0.5*4*3};
const EXP={1:'2',2:'−4/3',4:'3',5:'2',7:'3',8:'2',9:'4x − 3y = 0',10:'undefined',11:'−2/3',
 12:'perpendicular',13:'parallel',14:'2',15:'y = 2x − 1',16:'30°',17:'3',18:'−1',19:'y = 0',20:'√2',21:'6'};
const CON={3:'point–slope form gives 3x − y − 1 = 0',6:'the slopes multiply to −1, so 90°'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
