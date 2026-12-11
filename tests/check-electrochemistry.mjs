/* Batch 569 — electrochemistry: every key recomputed and matched BY STEM. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-electrochemistry.json'), 'utf8'));
const F=96500;
const EXP={
 'standard cell potential of the Daniell cell':(0.34-(-0.76)).toFixed(2)+' V',
 'the cell potential is about':(1.10+0.0295).toFixed(2)+' V',
 'charge needed to deposit 1 mole of copper':'193000 C',
 'mass of silver deposited':'108 g',
 'the conductivity is':'0.01 S/cm',
 'its molar conductivity is':'100 S cm²/mol',
 'standard Gibbs energy change':'−212',
 'the order of the equilibrium constant':'10³⁷',
 'Kohlrausch':'126',
 'the number of moles of electrons passed':'2',
 'the Gibbs energy change is':'negative',
 'The combined standard potential is':'1.56 V',
 '0.5 mol of aluminium':'144750 C',
 'On dilution, the molar conductivity of a weak electrolyte':'increases',
 'the limiting molar conductivity is':'500',
 'the salt bridge is used to':'complete the circuit',
 'the number of electrons transferred per formula unit':'2',
 'the maximum work obtainable':'212',
 'log K is about':'7.8',
 'At equilibrium in a galvanic cell':'zero',
 'the mass of copper deposited by 96500 C':'31.75 g'};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
  const q=d.questions.find(x=>x[0].includes(k));
  if(!q){ console.log('FAIL  stem not found: '+k); f++; continue; }
  const key=String(q[1][q[2]]); const ok=key.includes(v);
  console.log(`${ok?'PASS':'FAIL'}  ${k.slice(0,44)} -> computed ${v} . key ${key}`); ok?p++:f++;
}
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
