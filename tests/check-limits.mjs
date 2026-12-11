import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-limits.json'), 'utf8'));
const EXP={
 'x tends to 1 of (x² − 1)':'2',
 'x tends to 2 of (x² − 4)':'4',
 'lim(x→0) sin x / x':'1',
 'lim(x→0) tan x / x':'1',
 'lim(x→0) (1 − cos x)/x²':'1/2',
 'lim(x→∞) (3x² + 2x + 1)':'3',
 'lim(x→∞) (2x + 1)/(x² + 3)':'0',
 'lim(x→∞) (1 + 1/x)^x':'e',
 'lim(x→∞) (1 + 2/x)^x':'e²',
 'lim(x→3) (x² − 9)':'6',
 'lim(x→0) (√(1 + x) − 1)/x':'1/2',
 'left limit 3 and right limit 5':'does not exist',
 'lim(x→∞) (5x³ + 2)':'5/2',
 'The form 0/0 at a point':'simplifying',
 'lim(x→0) (sin 3x)/x':'3',
 'lim(x→∞) (x + 1)/(x − 1)':'1',
 'lim(x→1) (x³ − 1)':'3',
 'continuous at a point, the limit there':'equals the value',
 'lim(x→0) (tan 2x)/(sin 2x)':'1',
 'lim(x→∞) (4x² + 1)':'2',
 'lim(x→0) x·sin(1/x)':'0'};
let p=0,f=0;
for (const [k,v] of Object.entries(EXP)) {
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
