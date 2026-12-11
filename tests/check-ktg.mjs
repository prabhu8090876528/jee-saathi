import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-ktg.json'), 'utf8'));
const A={1:'1.20 × 10²⁴',2:'doubles',3:'9.97 × 10⁴ Pa',4:'6.21 × 10⁻²¹ J',5:'doubles',6:'5/3',7:'5R/2',8:'R',
9:'the lighter molecules',10:'doubles',11:'1.50 × 10⁴ J',12:'decreasing the pressure',13:'2.4 × 10²⁵ m⁻³',
14:'k(B) = R / N(A)',15:'equal',16:'1.0 × 10⁵ Pa',17:'twice',18:'the temperature only',19:'√2 times',
20:'20.8 J/(mol K)',21:'10⁻⁷ m'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const w=A[n];const ok=w?(k.includes(w)||w.includes(k)):false;
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',w);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
