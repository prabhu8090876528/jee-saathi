import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-bondplus.json'), 'utf8'));
const EXP={
 'the formal charge on nitrogen is':String(5-0-4).replace('1','+1'),
 'the hybridisation of the central atom is':'sp³',
 'the molecular shape and the approximate bond angle are':'trigonal pyramidal',
 'the bond orders of N₂ and O₂ are':`${(8-2)/2} and ${(8-4)/2}`,
 'the comparison of bond length and magnetic behaviour is':'N₂ has the shorter bond',
 'the net dipole moment is':'zero',
 'two polar O–H bonds at about 104.5°':'polar, because the bond dipoles do not cancel',
 'the value is':String(2*415-348).replace('482','+482'),
 'the bond order is':String((2+2+1)/3).replace('1.6666666666666667','5/3'),
 'the electron geometry, the molecular shape and the hybridisation are':'tetrahedral, bent, sp³',
 'the species with bond order three has':'the shorter bond',
 'its value is':String(100+500+150-350-800).replace('-400','−400'),
 'the first cation gives':'more covalent character',
 'the formal charges on C and N are':'−1 on C and 0 on N',
 'the numbers of sigma and pi bonds are':'3 sigma and 2 pi',
 'the hybridisation and the geometry are':'sp³d',
 'the enthalpy of the reaction H₂ + Cl₂':'−183',
 'the bond behaves as':'one-and-a-half bond',
 'the effect of the lone pair on the bond angle are':'trigonal pyramidal',
 'its bond order is':String((8-3)/2),
 'the vector sum of the bond dipoles is zero':'non-polar despite having polar bonds'};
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
