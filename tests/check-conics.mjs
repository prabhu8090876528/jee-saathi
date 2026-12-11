import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-conics.json'), 'utf8'));
const EXP={
 'y² = 8x has focus and directrix':'(2, 0) and x = −2',
 'the length of the latus rectum is':String(4*2),
 'x²/25 + y²/16 = 1 has a = 5 and b = 4':String(Math.sqrt(25-16)),
 'the same ellipse (a = 5, c = 3), the eccentricity is':'3/5',
 'the latus rectum as 2b²/a':'32/5',
 'x² + y² − 4x + 6y − 12 = 0':String(Math.sqrt(4+9+12)),
 'x²/9 − y²/16 = 1 has a = 3 and b = 4':String(Math.sqrt(9+16)),
 'the same hyperbola (a = 3, c = 5), the eccentricity is':'5/3',
 'the asymptotes are':'y = ±(4/3)x',
 'the sum of its distances from the two foci as 2a':'10',
 'the difference of its distances from the two foci as 2a':'6',
 'x² = 4y has its focus at':'(0, 1)',
 'passes through (3, 4)':'5',
 'x²/16 + y²/9 = 1 has a = 4 and b = 3':String(2*Math.sqrt(16-9)).replace('5.291502622129181','2√7'),
 'eccentricity exactly one':'a parabola',
 'the point (3, 4) lies':'on the circle',
 'transverse axis along the':'x-axis',
 'a = 5 and e = 3/5':String(5*3/5),
 'passes through the point (1, 2)':String(4/4),
 'A circle and a parabola are compared':'0 and 1',
 'its centre becomes (2, 3)':'5'};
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
