import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-matrices.json'), 'utf8'));
const EXP={
 'A matrix has order 2 × 3':'6',
 'the sum A + B is':'[[6, 8], [10, 12]]',
 'The determinant of the matrix [[2, 3], [1, 4]] is':'5',
 'its inverse is':'(1/5)[[4, −3], [−1, 2]]',
 'The order of AB is':'2 × 4',
 'Taking the product AB, it is':'not defined',
 'is of order':'3 × 2',
 'Such a matrix is called':'symmetric',
 'The diagonal entries of a skew-symmetric matrix are':'all zero',
 'The matrix is':'singular',
 'the value of |AB| is':'6',
 'The value of the determinant [[1, 2], [2, 4]] is':'0',
 'the product AB is':'[[2, 1], [4, 3]]',
 'the determinant is':'9',
 'then |2A| is':'20',
 'It must be':'the zero matrix',
 'The value of the determinant [[0, 1], [1, 0]] is':'−1',
 'The matrix AᵀA has order':'2 × 2',
 'the value of |A| + |Aᵀ| is':'−4',
 'The matrix [[1, 2], [2, 1]] is':'symmetric',
 'The value of |A⁻¹| is':'1/3'};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
  const q=d.questions.find(x=>x[0].includes(k));
  if(!q){ console.log('FAIL  stem not found: '+k); f++; continue; }
  const key=String(q[1][q[2]]); const ok=key.includes(v);
  console.log(`${ok?'PASS':'FAIL'}  ${k.slice(0,46)} -> computed ${v} . key ${key}`); ok?p++:f++;
}
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
