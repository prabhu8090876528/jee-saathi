/* Batch 570 — magnetic: keys recomputed and matched BY STEM. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-magnetic.json'), 'utf8'));
const mu0=4*Math.PI*1e-7;
const EXP={
 'The magnetic force on it is':(2e-6*1e5*2).toFixed(1)+' N',
 'The force on it is':String(2*3*0.5)+' N',
 'The work done by the magnetic force is':'zero',
 'A proton moves along the direction of a uniform magnetic field':'zero',
 'the field at 0.1 m from a long straight wire':(mu0*5/(2*Math.PI*0.1)).toExponential(1).replace('1.0e-5','10⁻⁵'),
 'The field inside it is':(mu0*1000*2).toExponential(1).replace('2.5e-3','2.5 × 10⁻³'),
 'the radius of the circle':'doubles',
 'doubling the speed changes the period by a factor of':'1 (unchanged)',
 'makes the central field':'half',
 'the torque is':String(100*2*0.02*0.5)+' N m',
 'The force between them is':'attractive',
 'The force per metre is':(mu0*10*10/(2*Math.PI*0.1)).toExponential(1).replace('2.0e-4','2 × 10⁻⁴'),
 'Its path is':'a circle',
 'does not change its kinetic energy because':'perpendicular',
 'deflection proportional to the current because':'balances',
 'the field at the centre of a circular loop':(mu0*2/(2*0.1)).toExponential(1).replace('1.3e-5','4π × 10⁻⁶'),
 'A charge moves parallel to a uniform magnetic field':'a straight line',
 'The magnetic moment of a coil':'2 A m²',
 "Ampere's law is most useful when":'symmetry',
 'A wire carries current along the direction of a uniform magnetic field':'zero',
 'at 30° to a field of 2 T':'0.2 N'};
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
