import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-continuity.json'), 'utf8'));
const EXP={
 '(x² − 4)/(x − 2)':String((2+2)),
 '(x² − 1)/(x − 1)':String((1+1)),
 'f(x) = |x| at x = 0':'continuous but not differentiable',
 'f(x) = [x], the greatest integer function':'every integer',
 'f(x) = kx + 1 for x ≤ 2':'1',
 'A function is differentiable at a point':'continuous at that point',
 'f(x) = x² is checked for continuity':'continuous, since the limit equals f(3) = 9',
 'f(1) = −2 and f(4) = 5':'at least one',
 'f differentiable at x = 1':'(2, −1)',
 'signum function sgn(x) at x = 0':'discontinuous',
 "Rolle's theorem then guarantees":'derivative is zero',
 'f(x) = x³ is examined at x = 0':'continuous and differentiable',
 'the derivative of f(x) = x² at x = 3':'6',
 'A function is continuous at a point':'not necessarily differentiable',
 'f(x) = 1/x is examined at x = 0':'not defined',
 'f(x) = x + 1 for x < 0':'continuous but not differentiable',
 'The composition of two continuous functions':'continuous',
 'f(x) = 2x + k for x ≤ 1':'2',
 'f(x) = sin x is examined':'continuous and differentiable everywhere',
 'A function has a jump at a point':'cannot remove',
 'f(x) = |x − 2| is examined at x = 2':'continuous but not differentiable'};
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
