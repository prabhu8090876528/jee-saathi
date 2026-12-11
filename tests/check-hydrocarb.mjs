/* Batch 559 — hydrocarb: recompute the countable keys and print each beside its key. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-hydrocarb.json'), 'utf8'));
const SUB={1:'₁',2:'₂',3:'₃',4:'₄',5:'₅',6:'₆',7:'₇',8:'₈',9:'₉',0:'₀'};
const sub=x=>String(x).split('').map(c=>SUB[c]).join('');
const alkane=n=>'C'+sub(n)+'H'+sub(2*n+2);
const alkene=n=>'C'+sub(n)+'H'+sub(2*n);
const alkyne=n=>'C'+sub(n)+'H'+sub(2*n-2);
const COUNT={1:alkane(5),2:alkene(3),3:alkyne(2),4:'3',5:'8 sigma and 1 pi',6:'2',13:'1',17:'12',18:'4'};
const CON={7:'1,2-dibromoethane, and the bromine colour is discharged',8:'2-bromopropane',9:'1-bromopropane',10:'ethene',
 11:'ethanal',12:'easily replaced by a metal such as sodium',14:'nitrobenzene',
 15:'electrophilic substitution giving chlorobenzene',16:'anhydrous aluminium chloride',
 19:'free-radical substitution',20:'ethane',21:'associated with some aromatic compounds such as benzene'};
let p=0,f=0;
Object.keys(COUNT).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(COUNT[n]); console.log(`${String(n).padStart(2)}  computed ${COUNT[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(CON[n]); console.log(`${String(n).padStart(2)}  ${CON[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
