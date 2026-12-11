import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-emi.json'), 'utf8'));
const EXP={
 '50 turns has its flux changed':Math.round(50*(0.06-0.02)/0.1)+' V',
 'A rod of length 1 m moves at 2 m/s':String(0.5*1*2)+' V',
 'in a circuit of resistance 2 Ω':'0.5 A',
 'held still inside it':'zero',
 'self-inductance 2 H and the current changes at 3 A/s':'6 V',
 'An inductor of 2 H carries 1 A':'1 J',
 '100 turns in the primary and 200 in the secondary':'440 V',
 'drawing 2 A in the secondary':'4 A',
 'resistance 5 Ω. Taking q = N':'0.2 C',
 'L = 1 H and C = 1 F':'1 rad/s',
 'The eddy currents produced':'heat',
 'doubling the angular speed':'2',
 "Lenz's law is a consequence of":'conservation of energy',
 'A rod moves parallel to a uniform magnetic field':'zero',
 'changes from 2 A to 6 A':'8 J',
 'A metal ring is dropped over a magnet':'opposes the motion',
 'The unit of magnetic flux is':'weber',
 'The self-inductance of a coil depends on':'geometry',
 'A transformer cannot be used with direct current':'no changing flux',
 'area 0.5 m²':'0.2 Wb',
 'draws 1 A at 220 V':'220 W'};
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
