/* Batch 570 — currentelec: keys recomputed and matched BY STEM. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-currentelec.json'), 'utf8'));
const EXP={
 'the drift velocity in a wire carrying 1 A':(1/(8.5e28*1e-6*1.6e-19)).toExponential(1).replace('e-5',' × 10⁻⁵').replace('7.4','7.4'),
 'Its resistance is':(1.7e-8*2/1e-6).toFixed(3)+' Ω',
 'joined in parallel. The equivalent resistance is':((4*6)/(4+6)).toFixed(1)+' Ω',
 'joined in series. The equivalent resistance is':'10 Ω',
 'The power dissipated is':String(144/6)+' W',
 'connected to a 1.5 Ω resistor. The current is':'1 A',
 'the terminal voltage is':'1.5 V',
 'connected to a 3 Ω resistor. The current is':'1 A',
 'the fourth arm S is':String(6*2/4)+' Ω',
 'the emf that balances at 40 cm is':(1.5*40/60).toFixed(1)+' V',
 'its resistance at 50 °C is':String(10*(1+0.004*50))+' Ω',
 'it consumes':'1 kWh',
 'The charge that passes is':'10 C',
 'connected to a 1.75 Ω resistor. The current is':'1 A',
 "Doubling the potential difference across it":'doubles the current',
 'The resistivity of a metal on heating':'increases',
 'Its resistance becomes':'four times',
 'the current through each resistor is':'the same',
 'the power delivered is':'24 W',
 'The total current drawn is':'3 A',
 'its terminal voltage':'equals its emf'};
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
