import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-atomplus.json'), 'utf8'));
const EXP={
 '11 protons and 12 neutrons':String(11+12),
 'mass number 23 and atomic number 11':String(23-11),
 'energy of the n = 2 level':(-13.6/4).toFixed(1).replace('-','−')+' eV',
 'transition from n = 2 to n = 1':(13.6*(1-1/4)).toFixed(1)+' eV',
 'n = 3 can hold is':String(2*9),
 'allowed values of the azimuthal':('0, 1, 2'),
 'azimuthal number l = 1':String(2*(2*1+1)),
 'ground-state configuration ends with':'3s¹',
 'the wavelength for a 10.2 eV photon':Math.round(1240/10.2)+' nm',
 'Na⁺ is formed':'10',
 'the element further to the right':('higher ionisation energy'),
 'Down a group, the atomic radius':'increases',
 'the cation is':'smaller',
 'the largest negative charge has':'the largest radius',
 'has 17 protons. Its number of electrons':'17',
 'first two shells is':String(2+8),
 'l = 2, the number of orbitals':'5',
 'Cl⁻ is formed':'18',
 '12 protons and 12 neutrons':'24 and 12',
 'the second is below the first':'lower ionisation energy',
 'the inverse wavelength for the transition':(0.75*1.097e7/1e6).toFixed(1)+' × 10⁶'};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
  const q=d.questions.find(x=>x[0].includes(k));
  if(!q){ console.log('FAIL  stem not found: '+k); f++; continue; }
  const key=String(q[1][q[2]]); const ok=key.includes(v);
  console.log(`${ok?'PASS':'FAIL'}  ${k.slice(0,40)} -> computed ${v} . key ${key}`); ok?p++:f++;
}
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
