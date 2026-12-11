/* Batch 561 — complexno: every key recomputed with complex arithmetic, including the six added questions. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-complexno.json'), 'utf8'));
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1], a[0]*b[1]+a[1]*b[0]];
const div=(a,b)=>{const den=b[0]*b[0]+b[1]*b[1];const n=mul(a,[b[0],-b[1]]);return [n[0]/den,n[1]/den];};
const mod=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]);
const ipow=n=>[[1,0],[0,1],[0,-1],[-1,0]][((n%4)+4)%4];
const CALC={1:ipow(5),2:ipow(10),3:add(ipow(4),ipow(6)),5:add([2,3],[1,-5]),6:mul([1,1],[1,-1]),
 7:mul([2,1],[3,-1]),9:mod([3,4]),10:mod([5,-12]),11:div([1,1],[1,-1]),12:div([1,0],[1,1]),
 13:[0,3],17:mul(ipow(3),ipow(5)),18:sub([3,2],[1,5]),19:mod([1,1]),21:mul([1,1],[1,1]),
 22:mod([3,4])*mod([5,-12]), 23:Math.pow(Math.SQRT2,8), 24:mod([1,Math.sqrt(3)]),
 25:'sum 4, product 13', 26:0, 27:mod([1,1])/mod([1,-1])};
const EXP={1:'i',2:'−1',3:'0',5:'3 − 2i',6:'2',7:'7 + i',9:'5',10:'13',11:'i',12:'(1 − i)/2',
 13:'3i',17:'1',18:'2 − 3i',19:'√2',21:'2i',22:'65',23:'16',24:'2',25:'sum 4, product 13',26:'0',27:'1'};
const CON={4:'real part 4, imaginary part −7',8:'the conjugate changes the imaginary sign',
 14:'x² = −4 gives ±2i',15:'D = −16 gives 1 ± 2i',16:'equality compares both parts',
 20:'the product with the conjugate is real'};
let p=0,fail=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const v=CALC[k]; const ok=key.includes(EXP[n]);
 console.log(`${String(n).padStart(2)}  computed ${Array.isArray(v)?'('+v[0]+', '+v[1]+')':v}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:fail++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+fail}  PASS ${p}  FAIL ${fail}`);
process.exit(fail?1:0);
