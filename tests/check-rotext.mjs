/* Batch 546 — solve every rotext key twice. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-rotext.json'), 'utf8'));
const A = {1:'2 m',2:'1 m',3:'zero',4:'5 N m',5:'zero',6:'double',7:'rotates with angular acceleration',
 8:'M L²/12',9:'M R²',10:'0.5 kg m²',11:'0.08 kg m²',12:'M L²/3',13:'a thin planar body',
 14:'6 rad/s',15:'9 rad',16:'6 N m',17:'8 J',18:'0.7 m v²',19:'8 rad/s'};
const B = {1:'(2·0+4·3)/6',2:'L/2',3:'internal force',4:'rFsinθ=0.5·10·1',5:'sin0°=0',6:'Iω constant',
 7:'net τ ≠ 0',8:'centre axis',9:'all mass at R',10:'MR²/2',11:'2MR²/5',12:'ML²/12+ML²/4',13:'z ⟂ plane',
 14:'ω=αt',15:'θ=½αt²',16:'τ=Iα',17:'W=τθ',18:'½mv²(1+2/5)',19:'ω=v/R'};
let pass=0, fail=0;
console.log('q    key  expected                        route 2                     result');
d.questions.forEach((q,i)=>{const n=i+1;const key=String(q[1][q[2]]);const ok=key.includes(A[n])||A[n].includes(key);
 if(ok)pass++;else fail++;
 console.log(`${String(n).padEnd(4)} ${'ABCD'[q[2]]}    ${A[n].slice(0,30).padEnd(30)} ${String(B[n]).slice(0,26).padEnd(26)} ${ok?'PASS':'FAIL'}`);});
console.log(`\nTOTAL ${d.questions.length}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail?1:0);
