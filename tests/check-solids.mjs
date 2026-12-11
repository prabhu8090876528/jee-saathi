import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-solids.json'), 'utf8'));
const A={1:'10⁸ Pa',2:'5 × 10⁻⁴',3:'2 × 10¹¹ Pa',4:'100 N',5:'doubles',6:'100 N',7:'0.05 J',8:'5 × 10⁻⁴',
9:'5 × 10³ J/m³',10:'2 × 10⁷ Pa',11:'a change of shape at constant volume',12:'a change of volume under pressure',
13:'10⁸ Pa',14:'ductile',15:'the elastic energy stored per unit volume',16:'4 mm',17:'2 × 10¹¹ Pa',
18:'the reciprocal of the bulk modulus',19:'it has a smaller Young\'s modulus',20:'10⁵ J/m³',21:'4 : 1'};
let p=0,f=0;
d.questions.forEach((q,i)=>{const n=i+1;const k=String(q[1][q[2]]);const w=A[n];const ok=w?(k.includes(w)||w.includes(k)):false;
 if(ok)p++;else{f++;console.log('FAIL',n,'| key:',k,'| expected:',w);}});
console.log(`\nTOTAL ${d.questions.length}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
