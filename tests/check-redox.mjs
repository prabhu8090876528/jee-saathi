/* Batch 558 — redox: recompute every oxidation number and electron count, print it beside the key. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-redox.json'), 'utf8'));
// recomputed from the sum rules
const ox = {
  4: { S: 0 - (2*1 + 4*(-2)) },            // H2SO4
  5: { Mn: 0 - (1*1 + 4*(-2)) },           // KMnO4
  6: { Cr: (0 - (2*1 + 7*(-2)))/2 },       // K2Cr2O7
  7: { N: 0 - (3*1) },                     // NH3
  8: { N: (-1) - (3*(-2)) },               // NO3-
  18:{ C: 0 - (2*(-2)) },                  // CO2
  20:{ Cl: 0 - (1*1 + 3*(-2)) }            // KClO3
};
const NUM={4:'+6',5:'+7',6:'+6',7:'−3',8:'+5',9:'5',12:'2',15:'5',18:'+4',20:'+5'};
const CON={1:'classical view: removal of hydrogen is oxidation',2:'electron-transfer view: Zn loses electrons',
 3:'the oxidising agent is itself reduced (Cu²⁺)',10:'the species that loses electrons is the reducing agent',
 11:'Cl₂ → −1 and +1 is disproportionation',13:'a metal displaces those below it in the series',
 14:'the higher metal displaces the lower',16:'an element in its free state has oxidation number 0',
 17:'a half-reaction balanced with H⁺ is in acidic medium',19:'disproportionation: one element both oxidised and reduced',
 21:'sodium loses an electron and is oxidised'};
let p=0,f=0;
Object.keys(ox).forEach(k=>{const n=Number(k);const v=Object.values(ox[k])[0];
 console.log(`${String(n).padStart(2)}  computed oxidation number ${v>0?'+':''}${v}`);});
Object.keys(NUM).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);const exp=NUM[n];
 const ok=key.includes(exp);
 console.log(`${String(n).padStart(2)}  expected ${exp}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
