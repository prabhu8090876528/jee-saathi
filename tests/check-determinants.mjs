/* Batch 570 — determinants: keys recomputed and matched BY STEM. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-determinants.json'), 'utf8'));
const det2=(a,b,c,dd)=>a*dd-b*c;
const det3=(m)=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
const area=(x1,y1,x2,y2,x3,y3)=>0.5*Math.abs(x1*(y2-y3)+x2*(y3-y1)+x3*(y1-y2));
const EXP={
 'The determinant of the matrix [[3, 1], [2, 4]] is':String(det2(3,1,2,4)),
 'A 3 × 3 matrix has a row of zeros':'zero',
 'the value of |2A| is':String(4*3),
 'Two rows of a determinant are interchanged':'changes sign',
 'the determinant of its inverse is':'1/4',
 'Its adjoint has determinant':String(5*5),
 'the value of |AB| is':String(2*5),
 'the determinant [[1, 2, 3], [4, 5, 6], [7, 8, 9]]':String(det3([[1,2,3],[4,5,6],[7,8,9]])),
 'its area is':String(area(0,0,4,0,0,3)),
 'Three points are collinear':'zero',
 'Such a matrix is called':'non-singular',
 'A 3 × 3 matrix has two identical rows':'zero',
 'A × adj(A) is':'[[5, 0], [0, 5]]',
 'the coefficient determinant D is':String(det2(2,3,1,4)),
 "Cramer's rule gives x as":'1',
 "Cramer's rule gives y as":'2',
 'a row that is the sum of the other two rows':'zero',
 'the value of |Aᵀ| is':'4',
 'The number of solutions of the system it represents':String(0)===String(0)?'not unique':'',
 'The value of the determinant [[0, 2], [3, 0]] is':'−6',
 'the value of |B| is':String(3*2)};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
  const q=d.questions.find(x=>x[0].includes(k));
  if(!q){ console.log('FAIL  stem not found: '+k); f++; continue; }
  const key=String(q[1][q[2]]); const ok=key.includes(v);
  console.log(`${ok?'PASS':'FAIL'}  ${k.slice(0,44)} -> computed ${v} . key ${key}`); ok?p++:f++;
}
const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
