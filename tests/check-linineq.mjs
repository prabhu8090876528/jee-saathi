import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-linineq.json'), 'utf8'));
const EXP={
 '3x − 5 < 7':'(−∞, 4)',
 '−2x > 6':'x < −3',
 '−1 ≤ 2x + 3 ≤ 7':'−2 ≤ x ≤ 2',
 '|x − 1| < 3':'(−2, 4)',
 '|x| > 2':'x < −2 or x > 2',
 '1 < x ≤ 4':'3',
 'x ≥ 2 is written in interval notation':'[2, ∞)',
 'the point (4, 0) is':'corner point',
 'the number of corner points':'3',
 '5 − 2x ≥ 1':'x ≤ 2',
 'needs at least 60 marks':'x ≥ 15',
 '−3 < x ≤ 5 contains how many integers':'8',
 'the origin (0, 0)':'satisfies the inequality',
 '2(x − 1) > 4':'x > 3',
 '|x + 2| ≤ 1':'−3 ≤ x ≤ −1',
 'x + y ≥ 6. The feasible region':'is empty',
 '7x + 3 ≤ 24':'x ≤ 3',
 'at least 2 items of type A':'2 ≤ n ≤ 5',
 'x < 3 or x > 7':'∪',
 'the point (2, 3)':'does not satisfy',
 '−4 ≤ 3x − 1 ≤ 8':'−1 ≤ x ≤ 3'};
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
