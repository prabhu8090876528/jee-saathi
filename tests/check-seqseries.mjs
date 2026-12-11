/* Batch 567 — seqseries: every key recomputed. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-seqseries.json'), 'utf8'));
const apN=(a,dd,n)=>a+(n-1)*dd, apS=(a,dd,n)=>n/2*(2*a+(n-1)*dd);
const gpN=(a,r,n)=>a*Math.pow(r,n-1), gpS=(a,r,n)=>a*(Math.pow(r,n)-1)/(r-1);
const CALC={1:apN(3,4,10),2:apS(3,4,10),3:gpN(2,3,5),4:gpS(2,3,4),5:apN(2,3,10),6:20*21/2,
 7:100,8:1/(1-0.5),9:(4+16)/2,10:Math.sqrt(4*16),11:((43-3)/4)+1,12:100*101/2,13:5+10+20,
 14:17-4*3,15:((35-7)/4+1)*(7+35)/2,16:Math.pow(2,9),17:Math.sqrt(9*25),18:15/2*(2+14*2),
 19:5,20:1-4/8,21:(Math.pow(3,10)-1)/2};
const EXP={1:'39',2:'210',3:'162',4:'80',5:'29',6:'210',7:'100',8:'2',9:'10',10:'8',11:'11th',
 12:'5050',13:'35',14:'5',15:'168',16:'512',17:'15',18:'225',19:'5',20:'1/2',21:'29524'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
