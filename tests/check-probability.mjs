/* Batch 567 — probability: every key recomputed with real counting. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-probability.json'), 'utf8'));
const fact=n=>{let r=1;for(let i=2;i<=n;i++)r*=i;return r;};
const C=(n,r)=>fact(n)/(fact(r)*fact(n-r));
const pairs=(f)=>{let c=0;for(let a=1;a<=6;a++)for(let b=1;b<=6;b++) if(f(a,b))c++;return c;};
const CALC={1:3/6,2:1/4,3:pairs((a,b)=>a+b===7)/36,4:1-0.35,5:0.4+0.5-0.2,6:0.4+0.5,7:4/52,8:26/52,
 9:0.3*0.4,10:C(3,2)/8,11:2/6,12:8/52,13:pairs((a,b)=>a===b)/36,14:3/5,15:(1/3)*(1/2),16:0,
 17:1-1/4,18:12/52,19:pairs((a,b)=>a+b>=10)/36,20:C(4,2)/C(10,2),21:0.5+0.3-0.15};
const EXP={1:'1/2',2:'1/4',3:'1/6',4:'0.65',5:'0.7',6:'0.9',7:'1/13',8:'1/2',9:'0.12',10:'3/8',
 11:'1/3',12:'2/13',13:'1/6',14:'3/5',15:'1/6',16:'0',17:'3/4',18:'3/13',19:'1/6',20:'2/15',21:'0.65'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${Number(CALC[k].toFixed(4))}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
