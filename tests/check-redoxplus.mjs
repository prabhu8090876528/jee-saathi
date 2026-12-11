import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-redoxplus.json'), 'utf8'));
const EXP=[
 ['sum of the oxidation numbers as the ion charge', '+7'],
 ['M(KMnO₄) = 158 g/mol, the equivalent mass', (158/5).toFixed(1)+' g/eq'],
 ['n-factor 5 as the oxidant', (0.1*5).toFixed(1)+' eq'],
 ['the reductant has an n-factor of 2', (0.5/2).toFixed(2)],
 ['copper as the cathode, the EMF is', (0.34+0.76).toFixed(2)+' V'],
 ['the standard Gibbs energy change is about', '−212 kJ/mol'],
 ['the number of electrons per formula unit is', '2'],
 ['each hydrogen is +1', '−1'],
 ['chlorine in cold alkali gives chloride', 'disproportionation'],
 ['the number of Fe²⁺ ions needed per permanganate', '5'],
 ['reduction potentials +1.36 V and +0.80 V', '+1.36 V'],
 ['dichromate with an n-factor of 6', (0.02*6).toFixed(2)+' eq'],
 ['the iron(II) solution has an n-factor of 1', (0.12).toFixed(2)],
 ['molar mass is 65 g/mol', (65/2).toFixed(1)+' g/eq'],
 ['log K = nE°/0.059 at 298 K', (0.46/0.059).toFixed(1)],
 ['seven oxygen atoms', '14'],
 ['the oxidant has an n-factor of 5', (0.5/5).toFixed(1)],
 ['oxidation states +2, +4 and +6', 'disproportionation'],
 ['2Fe³⁺ + Sn²⁺', '2'],
 ['n-factor is 3', (0.06/3).toFixed(2)],
 ['one of −0.44 V', (0.80+0.44).toFixed(2)+' V']];
let p=0,f=0;
for (const [k,v] of EXP) {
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
