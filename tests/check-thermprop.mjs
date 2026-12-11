import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-thermprop.json'), 'utf8'));
const A={1:'300.15 K',2:'1.2 × 10⁻⁴ m',3:'γ = 3α',4:'8.37 × 10⁴ J',5:'3.34 × 10⁵ J',6:'9.97 × 10⁴ Pa',
7:'598 J/(kg K)',8:'400 W',9:"the excess of the body's temperature over the surroundings",10:'at 60 °C',
11:'1 : 2',12:'the pressure of a fixed amount of ideal gas would extrapolate to zero',13:'contracts and then expands',
14:'3.55 × 10⁵ J',15:'2 mol',16:'their temperatures are equal',17:'doubles',18:'sixteen times',19:'2 : 1',
20:'298.15 K',21:'4 °C per minute'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const w=A[n];const ok=w?(k.includes(w)||w.includes(k)):false;
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',w);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
