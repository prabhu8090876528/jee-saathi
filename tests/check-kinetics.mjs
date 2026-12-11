import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-kinetics.json'), 'utf8'));
const EXP={
 'A → 2B':(0.5*(0.4/20)).toFixed(2)+' mol',
 'half-life of 10 s':(0.693/10).toFixed(4)+' s⁻¹',
 'one-eighth of its initial value':String(3*10)+' s',
 'from 0.5 to 0.2 mol L⁻¹':String(Math.round(0.3/0.01))+' s',
 'run 2 with [A] = 0.2 M':'2',
 'the overall order and the units of k':'order 3',
 'the fraction left after 60 minutes is':'1/8',
 'the activation energy is about':(0.693*8.314/1.075e-4/1000).toFixed(1)+' kJ/mol',
 'Doubling [A] while keeping [B] fixed':'2',
 'doubling both concentrations':'8',
 'initial concentration 1.0 mol L⁻¹':'5 s',
 'The temperature coefficient of the reaction is':'4',
 'A catalyst speeds up':'lower activation energy',
 'the half-life is':'independent',
 '90 per cent completion':'332 s',
 'quadrupled, with everything else fixed':'0.5',
 'The rate of the reaction is':'0.02 mol',
 'the rate constant is':'0.1 mol',
 'activation energy 25 kJ/mol':'larger',
 '75 per cent complete':'20 min',
 'halving [B]':'1'};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
  const qs=d.questions.filter(x=>x[0].includes(k));
  const q=qs[0];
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
