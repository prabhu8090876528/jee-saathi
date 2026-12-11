import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-mathsetsplus.json'), 'utf8'));
const C=(n,r)=>{let x=1;for(let i=0;i<r;i++)x=x*(n-i)/(i+1);return Math.round(x);};
const EXP=[
 ['40 students, 25 play chess', String(25+18-10)],
 ['the number who play neither is', String(40-(25+18-10))],
 ['play chess but not debate', String(25-10)],
 ['the number of subsets of A is', String(2**4)],
 ['the number of proper subsets is', String(2**4-1)],
 ['exactly 3 of them', String(C(5,3))],
 ['the number of its subsets is 64', '6'],
 ['60 like tea, 40 like coffee and 25 like both', String(100-(60+40-25))],
 ['like tea but not coffee', String(60-25)],
 ['10 study neither', String(30+25-(50-10))],
 ['exactly one of the two', String(35+25-2*15)],
 ['the number who read neither paper is', String(60-(35+25-15))],
 ['the number of elements outside A is', String(40-25)],
 ['their union has 17', String(12+9-17)],
 ['6 like neither', String(18+14-(30-6))],
 ['the sets disjoint', String(2**5)],
 ['the number who use neither is', String(50-(28+22-12))],
 ['use the website only is', String(22-12)],
 ['the two counts are', '64 and 15'],
 ['the number who play both is', String(45-(20+15))],
 ['the number who play chess in total is', String(20+(45-(20+15)))]];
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
