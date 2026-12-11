import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-relfuncplus.json'), 'utf8'));
const EXP=[
 ['3 elements to a set of 4 elements', '2¹²'],
 ['the number of functions from the first to the second is', '4³'],
 ['the value of f⁻¹(11) is', String((11-3)/2)],
 ['the value of f(g(2)) is', String((2+1)**2)],
 ['the composition g(f(2)) is', String(2**2+1)],
 ['f(x) = √(x − 3)', 'x ≥ 3'],
 ['f(x) = 1/(x − 2)', 'except 2'],
 ['f(x) = x² − 4x + 7', 'y ≥ 3'],
 ['restricted to the closed interval from 0 to 5', '3'],
 ['applied to −2.3', '−3'],
 ['f(x) = [x] + [−x]', '−1'],
 ['the two functions are', 'not equal'],
 ['domain has 4 elements while its codomain has 5', 'no inverse'],
 ['f(x) = 3x − 2', '(x + 2)/3'],
 ['g(x) = 1/x', 'except 0'],
 ['the number of one to one functions as the number of arrangements', '6'],
 ['f(x) = −(x + 1)² + 4. Taking the vertex', 'y ≤ 4'],
 ['on the closed interval from 0 to 2', '3'],
 ['a set of 5 elements is a subset', '2²⁵'],
 ['f(x) = |x − 2| + 1', 'y ≥ 1'],
 ['g(x) = x − 4', 'x ≥ 0']];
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
