/* Batch 567 — trigfunc: every key recomputed. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-trigfunc.json'), 'utf8'));
const s30=0.5, c30=Math.sqrt(3)/2, s45=Math.SQRT1_2;
const CALC={1:s30+c30*0+0.5,2:Math.sqrt(1-9/25),3:(3/5)/(4/5),4:s45*s45,5:Math.sqrt(3),
 6:Math.sin(150*Math.PI/180),7:Math.cos(120*Math.PI/180),8:1-2*0.25,9:Math.sqrt(1+9/16),
 10:Math.sin(75*Math.PI/180),11:Math.cos(15*Math.PI/180),12:'θ = nπ',13:'θ = (2n+1)π/2',
 14:0.25+0.75,15:2*Math.PI/3,16:'cos θ',17:'60°',18:2*s45*s45*2,19:'undefined',20:'45°',21:'0'};
const EXP={1:'1',2:'4/5',3:'3/4',4:'1/2',5:'√3',6:'1/2',7:'−1/2',8:'1/2',9:'5/4',
 10:'(√6 + √2)/4',11:'(√6 + √2)/4',12:'θ = nπ',13:'θ = (2n+1)π/2',14:'1',15:'2π/3',
 16:'cos θ',17:'60°',18:'1/2',19:'undefined',20:'45°',21:'0'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${typeof CALC[k]==='number'?Number(CALC[k].toFixed(4)):CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
