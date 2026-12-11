/* Batch 566 — permcomb: every count recomputed with real combinatorics. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-counting.json'), 'utf8'));
const fact=n=>{let r=1;for(let i=2;i<=n;i++)r*=i;return r;};
const C=(n,r)=>fact(n)/(fact(r)*fact(n-r));
const P=(n,r)=>fact(n)/fact(n-r);
const CALC={1:4*6,2:P(5,3),3:C(5,3),4:Math.pow(10,4),5:fact(5)/(fact(2)*fact(2)),6:fact(3),7:C(9,3)-C(5,3),
 8:C(8,3),9:C(6,2)-6,10:C(5,2)*C(4,1),11:fact(5)/fact(2),12:P(6,2),13:fact(3)*fact(3),
 14:C(5,2)*C(4,1),15:C(8,2),16:P(5,3),17:C(10,2),18:fact(4),19:C(6,2),20:Math.pow(2,4)-1-4,21:P(5,4)};
const EXP={1:'24',2:'60',3:'10',4:'10000',5:'30',6:'6',7:'74',8:'56',9:'9',10:'40',11:'60',12:'30',
 13:'36',14:'40',15:'28',16:'60',17:'45',18:'24',19:'15',20:'11',21:'120'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
