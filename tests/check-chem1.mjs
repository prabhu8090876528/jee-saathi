/* Batch 553 — solve every chem1 key independently. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-chemi.json'), 'utf8'));
const A={1:'3',2:'20.1',3:'the law of definite proportions',4:'the law of multiple proportions',5:'3.011 × 10²³',
6:'1 mol',7:'4.5 g',8:'4 mol',9:'100 g/mol',10:'27.3%',11:'CH₂O',12:'C₆H₁₂O₆',13:'O₂ limits, 2 mol of water',
14:'34 g',15:'1 M',16:'0.5 m',17:'10%',18:'3 × 10⁻²³ g',19:'2 mol',20:'two significant figures',21:'2 : 1 : 2'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const w=A[n];const ok=w?(k.includes(w)||w.includes(k)):false;
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',w);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
