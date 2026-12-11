/* Batch 551 — solve every fluids key independently. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-fluids.json'), 'utf8'));
const A={1:'10⁴ Pa',2:'2000 N',3:'2 × 10⁴ Pa',4:'2 m/s',5:'0.06 m³/s',6:'10 m/s',7:'1500 Pa',8:'1 N',
9:'0.019 N',10:'1 : 4',11:'0.007 N',12:'28 Pa',13:'2.8 cm',14:'two times',15:'is depressed below the outside level',
16:'140 Pa',17:'7 × 10⁻⁴ J',18:'6.3 × 10⁻⁴ m³/s',19:'the drag plus the buoyancy equals the weight',20:'2 cm',21:'5000 N'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const ok=k.includes(A[n])||A[n].includes(k);
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',A[n]);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
