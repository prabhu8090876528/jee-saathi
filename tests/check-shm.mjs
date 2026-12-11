/* Batch 550 — solve every shm key independently. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-shm.json'), 'utf8'));
const A={1:'2 Hz',2:'π/2 rad/s',3:'equal to the amplitude',4:'0.5 m/s',5:'5 m/s²',6:'−0.4 m/s²',7:'10 rad/s',
8:'0.63 s',9:'2.0 s',10:'two times',11:'0.5 J',12:'E',13:'3E/4',14:'0.125 J',15:'the angular speed of the particle',
16:'zero',17:'falls exponentially with time',18:'decreases with time',19:'close to the natural frequency',20:'two times',21:'9.87 N/m'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const ok=k.includes(A[n])||A[n].includes(k);
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',A[n]);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
