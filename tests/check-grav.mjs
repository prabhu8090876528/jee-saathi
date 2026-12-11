/* Batch 548 — solve every grav key independently. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-grav.json'), 'utf8'));
const A={1:'2.67 × 10⁻⁹ N',2:'8',3:'the gravitational force is along the line to the Sun',4:'2.5 m/s²',5:'half',
6:'one quarter of the surface value',7:'11.2 km/s',8:'√(GM/r)',9:'negative and equal to half its potential energy',
10:'orbit in the equatorial plane with a period of 24 h',11:'the satellite and the astronaut fall together',
12:'−6.67 × 10⁻¹⁰ J',13:'the same',14:'speed smaller, period larger',15:'R/3',16:'1 : 8',17:'−GMm/R',18:'K',
19:'scanning a different strip',20:'−6.25 × 10⁷ J/kg',21:'4'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const ok=k.includes(A[n])||A[n].includes(k);
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',A[n]);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
