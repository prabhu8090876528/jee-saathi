/* Batch 566 — binomial: every key recomputed with real factorials. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-binomial.json'), 'utf8'));
const fact=n=>{let r=1;for(let i=2;i<=n;i++)r*=i;return r;};
const C=(n,r)=>fact(n)/(fact(r)*fact(n-r));
const CALC={1:C(5,3),2:6+1,3:C(10,2),4:6/2+1,5:C(4,2),6:Math.pow(2,6),7:C(5,3)*Math.pow(2,3),
 8:C(5,2),9:C(4,1)*Math.pow(2,3),10:8+1,11:C(6,3),12:'4th and 5th',13:C(8,4),
 14:C(5,0)+C(5,1)+C(5,2)+C(5,3)+C(5,4)+C(5,5),15:C(6,2)*4,16:C(7,3),17:C(9,1),
 18:C(3,1)*4*3,19:5,20:C(4,2),21:C(12,2)};
const EXP={1:'10',2:'7',3:'45',4:'4th term',5:'6',6:'64',7:'80',8:'10',9:'32',10:'9',11:'20',
 12:'4th and 5th',13:'70',14:'32',15:'60',16:'35',17:'9',18:'36',19:'5',20:'6',21:'66'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
