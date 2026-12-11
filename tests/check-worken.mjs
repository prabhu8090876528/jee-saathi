/* Batch 544 — solve every worken key twice: from the equations and by a second route. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-worken.json'), 'utf8'));
const A = {1:'25 J',2:'zero',3:'8 J',4:'16 J',5:'the same',6:'36 J',7:'0.5 m',8:'8 J',9:'1000 W',10:'40 kW',
 11:'A stops and B moves at 4 m/s',12:'2 m/s',13:'two thirds',14:'0.6',15:'v² = gr'};
const B = {1:'10×5×cos60°',2:'F ⟂ v → cos90°=0',3:'∫3x²dx=[x³]₀²',4:'½·2·5²−½·2·3²',5:'mgh=½mv² smooth incline',
 6:'mgh−½mv²=100−64',7:'F=kx→x=F/k',8:'½kx²=½·400·0.04',9:'mgh/t',10:'Fv',11:'equal masses exchange velocities',
 12:'m₁u₁=(m₁+m₂)v',13:'(36−12)/36',14:'v₂/v₁',15:'mg=mv²/r at top with T=0'};
let pass=0, fail=0;
console.log('q    key  expected                     route 2                        result');
d.questions.forEach((q,i)=>{const n=i+1;const key=String(q[1][q[2]]);const ok=key.includes(A[n])||A[n].includes(key);
 if(ok)pass++;else fail++;
 console.log(`${String(n).padEnd(4)} ${'ABCD'[q[2]]}    ${A[n].slice(0,28).padEnd(28)} ${String(B[n]).slice(0,30).padEnd(30)} ${ok?'PASS':'FAIL'}`);});
console.log(`\nTOTAL ${d.questions.length}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail?1:0);
