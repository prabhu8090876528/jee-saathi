/* Batch 570 — solutions: keys recomputed and matched BY STEM. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-solutions.json'), 'utf8'));
const EXP={
 'the molarity of a solution made by dissolving 5.85 g':((5.85/58.5)/0.5).toFixed(1)+' M',
 'Its molality is':'0.1 m',
 'The mole fraction of A is':'0.25',
 'its partial vapour pressure is':'20 mm Hg',
 'the elevation of boiling point':(0.52*0.5).toFixed(2)+' K',
 'the depression of freezing point':(1.86*0.1).toFixed(3)+' K',
 'the osmotic pressure of a 0.1 M solution':(0.1*0.0821*300).toFixed(2)+' atm',
 'its freezing-point depression compared with a non-dissociating solute':'about twice',
 'Its mass percentage of solute is':'10%',
 'has a freezing-point depression of':(2*1.86*0.1).toFixed(3)+' K',
 'The mole fraction of the solute is':'0.1',
 'the dissolved amount':'doubles',
 'on raising the temperature generally':'decreases',
 'the mass of solute needed to make 250 mL':((0.2*0.25)*60).toFixed(0)+' g',
 'Its enthalpy of mixing is':'zero',
 'the solute-solvent interaction is':'weaker',
 'The units of molality are':'mol per kg',
 'Their molalities will differ because':'volume',
 'to find the molar mass of':'large molecules',
 'freezes at':'−1.86',
 'associates into dimers is':'less than one'};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
  const q=d.questions.find(x=>x[0].includes(k));
  if(!q){ console.log('FAIL  stem not found: '+k); f++; continue; }
  const key=String(q[1][q[2]]); const ok=key.includes(v);
  console.log(`${ok?'PASS':'FAIL'}  ${k.slice(0,42)} -> computed ${v} . key ${key}`); ok?p++:f++;
}
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
