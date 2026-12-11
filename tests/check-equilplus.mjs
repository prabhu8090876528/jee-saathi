import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-equilplus.json'), 'utf8'));
const EXP=[
 ['products over reactants, Kc is', (0.04/0.06).toFixed(2)],
 ['fraction of A that has reacted', (0.04/0.10).toFixed(1)],
 ['Kp = Kc(RT)^Δn, Kp is about', (0.5/(0.0831*500)).toFixed(3)],
 ['Taking [H⁺] = √(Ka C), the hydrogen ion concentration', '1 × 10⁻³ M'],
 ['the pH of the solution is', '3'],
 ['the degree of dissociation is', String(Math.sqrt(1e-5/0.1))],
 ['with the acid and the salt at equal concentrations', '5'],
 ['the acid concentration is doubled', 'falls by about 0.3'],
 ['Taking Ksp = s², the molar solubility', '1.3 × 10⁻⁵'],
 ['Taking the common ion effect', 'falls well below'],
 ['A reaction mixture has Q greater than K', 'shifts backwards'],
 ['N₂ + 3H₂ ⇌ 2NH₃ the pressure on the system is increased', 'towards the products'],
 ['the forward reaction is exothermic', 'towards the reactants'],
 ['the equilibrium concentration of B is', '1.41 M'],
 ['Taking [H⁺] = √(Ka C) and then pH', '4'],
 ['Taking Ksp as the product of the ion concentrations', '4s³'],
 ['taking Ksp = 4s³, the value is', '4 × 10⁻⁹'],
 ['is 1 per cent dissociated', '1 × 10⁻⁵'],
 ['the acid concentration ten times the salt', '3'],
 ['2SO₂ + O₂ ⇌ 2SO₃ the pressure is lowered', 'towards the reactants'],
 ['Kc = 100 at a given temperature', 'far more product']];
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
