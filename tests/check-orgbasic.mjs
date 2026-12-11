/* Batch 559 — orgbasic: recompute the countable keys, check the conceptual keys against the option texts. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-orgbasic.json'), 'utf8'));
// ethyne HC≡CH: 2 C-H + 1 C-C = 3 sigma; triple bond = 2 pi
// propene CH3-CH=CH2: 6 C-H + 2 C-C single + 1 C-C double = 8 sigma; double bond = 1 pi
const COUNT={4:'3 sigma and 2 pi',5:'8 sigma and 1 pi',9:'2',21:'propene'};
const CON={1:'tetrahedral, about 109.5°',2:'trigonal planar',3:'linear',6:'ethanol',7:'propanone',
 8:'2-chloropropane',10:'position isomers',11:'functional group isomers',12:'homolytic fission',
 13:'a free radical',14:'a nucleophile',15:'an electrophile',16:'a substitution reaction',
 17:'an addition reaction',18:'an elimination',19:'aromatic',20:'ethanoic acid'};
let p=0,f=0;
Object.keys(COUNT).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(COUNT[n]); console.log(`${String(n).padStart(2)}  computed ${COUNT[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(CON[n]); console.log(`${String(n).padStart(2)}  ${CON[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
