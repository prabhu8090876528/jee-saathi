import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-vectors.json'), 'utf8'));
const mag=v=>Math.sqrt(v.reduce((a,x)=>a+x*x,0));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const EXP={
 'Taking a = 3i + 4j, the magnitude':String(mag([3,4])),
 'the unit vector along a is':'(3i + 4j)/5',
 'Taking a = i + 2j + 2k, the magnitude is':String(mag([1,2,2])),
 'the dot product a·b is':String(dot([1,2],[2,-1])),
 'Two non-zero vectors have dot product zero':'90°',
 'cross product zero. They are':'parallel or antiparallel',
 'the magnitude of a × b is':'2√2',
 'the area is':String(6/2),
 'the scalar projection of a on b is':'14/√17',
 'the sum of the squares of its direction cosines is':'1',
 'scalar triple product equal to zero':'coplanar',
 'the work done is':String(dot([3,4],[2,1]))+' J',
 'the angle between them is':'90°',
 'position vectors a and b is':'(a + b)/2',
 'Two vectors are parallel. Their cross product':'zero vector',
 'the value of a·b is':String(dot([2,1],[1,2])),
 'The vector i × j is':'k',
 'the value of a·a is':String(dot([1,1,1],[1,1,1])),
 'the cross product a × b is':'i − j',
 'the squares to add to one, n² is':'1/2',
 'The magnitude of the vector 2i − 2j + k is':String(mag([2,-2,1]))};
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
