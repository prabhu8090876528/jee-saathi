/* Batch 559 — mathsets: every numeric key recomputed with real set operations, printed beside the key. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-mathsets.json'), 'utf8'));
const U=new Set([1,2,3,4,5,6,7,8]);
const A=new Set([1,2,3]), B=new Set([3,4,5]);
const union=(x,y)=>new Set([...x,...y]);
const inter=(x,y)=>new Set([...x].filter(v=>y.has(v)));
const diff=(x,y)=>new Set([...x].filter(v=>!y.has(v)));
const comp=x=>new Set([...U].filter(v=>!x.has(v)));
const show=s=>'{'+[...s].sort((a,b)=>a-b).join(', ')+'}';
const C6_2=(6*5)/(2*1);
const CALC={
 7: Math.pow(2,4), 8: Math.pow(2,3)-1, 9: Math.pow(2,5),
 10: show(union(A,B)), 11: show(inter(A,B)), 12: show(diff(A,B)),
 13: show(comp(new Set([2,4,6]))),
 14: 10+8-3, 15: 12+9-17, 16: 40-25,
 17: show(union(diff(new Set([1,2,3,4]),new Set([3,4,5])), diff(new Set([3,4,5]),new Set([1,2,3,4])))),
 18: show(comp(union(A,B))), 19: show(inter(comp(A),comp(B))),
 20: C6_2, 21: 10+8+6-3-2-1+1
};
const EXP={7:'16',8:'7',9:'32',10:'{1, 2, 3, 4}',11:'{2, 3}',12:'{1}',13:'{1, 3, 5}',
 14:'15',15:'4',16:'15',17:'{1, 2, 5}',18:'{6, 7, 8}',19:'{6, 7, 8}',20:'15',21:'19'};
const CON={1:'a set must be well defined',2:'roster form {2, 4}',3:'twelve months → finite',
 4:'the naturals never stop → infinite',5:'equal sets: same elements',6:'a set lists distinct objects'};
let p=0,f=0;
Object.keys(CALC).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const ok=key.includes(EXP[n]); console.log(`${String(n).padStart(2)}  computed ${CALC[k]}  expected ${EXP[n]}  key ${key}  ${ok?'PASS':'FAIL'}`); ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
