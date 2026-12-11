import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-optics.json'), 'utf8'));
const mirror=(f,u)=>1/(1/f-1/u), lens=(f,u)=>1/(1/f+1/u);
const EXP={
 'placed 20 cm from a concave mirror':'−20 cm',
 'giving v = −20 cm, the magnification is':'−1',
 'object placed 15 cm away':Math.round(lens(10,-15))+' cm',
 'giving v = 30 cm, the magnification is':'−2',
 'its power is':String(1/0.5)+' D',
 'The power of the combination is':'5 D',
 'the focal length is':'0.2 m',
 'the critical angle for total internal reflection':(Math.asin(1/1.5)*180/Math.PI).toFixed(1)+'°',
 'the refractive index is about':(Math.sin(Math.PI/4)/Math.sin(Math.PI/6)).toFixed(2),
 'its magnification is':String(100/5),
 'the fringe width becomes':'1 mm',
 'the speed of light in the glass':(3e8/1.5).toExponential(0).replace('2e+8','2 × 10⁸')+' m/s',
 'the object is placed':'beyond 2f',
 'The object must be placed':'between the pole and the focus',
 'The focal length of the combination is':'infinite',
 'strikes a plane mirror at 30°':'120°',
 'The eyepiece then acts as':'simple magnifier',
 'The colour deviated most is':'violet',
 'The focal length of a plane mirror is':'infinite',
 'forms an image at infinity':'at the focus',
 "the combination's focal length is":(1/(1/15+1/30)).toFixed(0)+' cm'};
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
