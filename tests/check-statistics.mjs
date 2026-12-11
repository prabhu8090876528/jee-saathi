import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-statistics.json'), 'utf8'));
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const variance=a=>{const m=mean(a);return a.reduce((s,x)=>s+(x-m)**2,0)/a.length;};
const md=a=>{const m=mean(a);return a.reduce((s,x)=>s+Math.abs(x-m),0)/a.length;};
const fr=(num,den)=>`${num}/${den}`;
const EXP={
 'the observations 2, 4, 6, the mean is 4. The variance':fr(8,3),
 'with variance 8/3, the standard deviation is':'√(8/3)',
 'the observations 2, 4 and 9 is':String(9-2),
 'the variance of 1, 3 and 5 is':fr(8,3),
 'the coefficient of variation is':'20%',
 'the mean deviation about the mean for 2, 4 and 6':fr(4,3),
 'standard deviations 2 and 5':'more dispersed',
 'deviations of all observations from their mean is':'zero',
 'the observations 1, 2, 3, 4, the median is':String((2+3)/2),
 'the observations 5, 7, 9, taking the mean':'7',
 'with mean 7, the variance is':fr(8,3),
 'sizes 10 and 20 have means 5 and 8':'7',
 'The standard deviation has the same units as':'the observations',
 'coefficient of variation 25 per cent and mean 40':String(0.25*40),
 'For grouped data, the class mark':'midpoint',
 'The observations 3, 3, 3, 3 have variance':'0',
 'A data set with a larger standard deviation':'wider spread',
 'the observations 4, 8, 6, 2, the mean is':String(mean([4,8,6,2])),
 'with mean 5, the variance is':String(variance([4,8,6,2])),
 'The mean deviation about the median':'never larger',
 'coefficients of variation 10 per cent and 30 per cent':'more consistent'};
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
