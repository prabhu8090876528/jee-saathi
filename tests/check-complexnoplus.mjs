import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-complexnoplus.json'), 'utf8'));
const EXP=[
 ['z = 3 + 4i is given', '5'],
 ['the product of the number and its conjugate is', '25'],
 ['(1 + i)² is expanded', '2i'],
 ['(1 + i)/(1 − i)', 'i'],
 ['the value of ω¹⁰⁰ is', 'ω'],
 ['1 + ω + ω² + ω³ is', '1'],
 ['one root is 2 + 3i', '2 − 3i'],
 ['the sum of the roots as minus the coefficient ratio', '4'],
 ['taking the product as the constant ratio', '13'],
 ['|z − 3| = |z + 3i|', 'perpendicular bisector'],
 ['modulus 2 and argument 60°', '8 and 180°'],
 ['|z₁z₂| is', '5√2'],
 ['|z₁/z₂| is', '√2/5'],
 ['z = 1 + i. Taking the polar form', '45°'],
 ['i¹⁷ is simplified', 'i'],
 ['z + z̄ = 6 and z z̄ = 25', '5 and 3'],
 ['the imaginary part is', '4'],
 ['x² − 4x + 13 = 0', '√13'],
 ['z = 2 + 2i is written in polar form', '2√2 at 45°'],
 ['z₁ = 1 + i and z₂ = 1 − i. Taking the product', '2'],
 ['|z| = 5 and its argument is 90°', '5i']];
let p=0,f=0;
for (const [k,v] of EXP) {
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
