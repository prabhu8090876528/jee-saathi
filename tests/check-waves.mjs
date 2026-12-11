/* Batch 550 — solve every waves key independently. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-waves.json'), 'utf8'));
const A={1:'100 m/s',2:'2 m',3:'π rad/m',4:'10π rad/s',5:'100 m/s',6:'two times',7:'4 Hz',8:'0.25 s',
9:'a longitudinal wave',10:'inverted, with a phase change of π',11:'upright, with no phase change',
12:'constructive, giving maximum amplitude',13:'destructive',14:'567 Hz',15:'559 Hz',16:'447 Hz',
17:'the tension and the mass per unit length',18:'four times',19:'342 m/s',20:'twice the amplitude of one wave',21:'1.47 ms',22:'100 Hz',23:'200 Hz',24:'1 m',25:'340 Hz',26:'170 Hz',27:'only odd multiples of the fundamental',
28:'50 Hz',29:'4'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const want=A[n];const ok=want?(k.includes(want)||want.includes(k)):false;
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',A[n]);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
