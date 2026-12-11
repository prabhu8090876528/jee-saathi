import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-kinematicsplus.json'), 'utf8'));
const g=10;
const EXP=[
 ['reaches 20 m/s in 5 s with constant acceleration', String(0.5*20*5 + 0.5*20*4)+' m'],
 ['launched at 20 m/s at 30°', Math.round((20*Math.sin(Math.PI/6))**2/(2*g))+' m'],
 ['the time of flight is', Math.round(2*20*Math.sin(Math.PI/6)/g)+' s'],
 ['the horizontal range is', (20*Math.cos(Math.PI/6)*2).toFixed(1)+' m'],
 ['steered straight across a river 100 m wide', '20 s later and 60 m'],
 ['rising uniformly from 4 m/s to 12 m/s over 8 s', '64 m and 1 m/s'],
 ['released from it when the balloon is 75 m', '5 s'],
 ['the distance covered in the fourth second is', String(5+2*(4-0.5))+' m'],
 ['Two trains 120 m and 80 m long', (200/30).toFixed(2)+' s'],
 ['circle of radius 20 m at a constant speed of 10 m/s', '5 m/s² and 0.5 rad/s'],
 ['from the top of a 25 m tower', '5 s'],
 ['range of 40 m with g = 10 m/s²', '20 m/s and 10 m'],
 ['the last second of the upward journey', '5 m'],
 ['Two stones are dropped from the same point 2 s apart', '40 m'],
 ['the first half of a straight journey at 30 m/s', '40 m/s'],
 ['constant angular acceleration of 2 rad/s²', '25 rad and about 4'],
 ['a river 60 m wide flows at 3 m/s', '15 s and 45 m'],
 ['stops in 40 m', '5 m/s²'],
 ['Rain falls vertically at 10 m/s', '45° from the vertical'],
 ['thrown downward from a height of 75 m', '3 s'],
 ['velocity 6 m/s for 4 s and then 2 m/s for 4 s', '4 m/s']];
let p=0,f=0;
for (const [k,v] of EXP) {
  const q=d.questions.find(x=>x[0].includes(k));
  if(!q){ console.log('FAIL  stem not found: '+k); f++; continue; }
  const key=String(q[1][q[2]]); const ok=key.includes(v);
  console.log(`${ok?'PASS':'FAIL'}  ${k.slice(0,40)} -> computed ${v} . key ${key}`); ok?p++:f++;
}

/* numeric check of the two quadratic items: solve the quadratic from the STEM numbers */
const solve=(a,b,c)=>(-b+Math.sqrt(b*b-4*a*c))/(2*a);
{
  const q7=d.questions.find(x=>x[0].includes('released from it when the balloon is'));
  const m7=q7[0].match(/balloon is (\d+) m/); const u7=q7[0].match(/constant (\d+) m\/s/);
  const H=Number(m7[1]), u=Number(u7[1]);
  const t=solve(0.5*g, -u, -H);           // 5t^2 - 10t - H = 0, the stone starts upward
  const ok=String(q7[1][q7[2]]).startsWith(String(Math.round(t)));
  console.log(`${ok?'PASS':'FAIL'}  balloon quadratic: H=${H}, u=${u} -> t=${t.toFixed(2)} s, key ${q7[1][q7[2]]}`);
  ok?p++:f++;
  const q20=d.questions.find(x=>x[0].includes('thrown downward from a height'));
  const m20=q20[0].match(/height of (\d+) m/); const u20=q20[0].match(/initial speed of (\d+) m/);
  const H2=Number(m20[1]), u2=Number(u20[1]);
  const t2=solve(0.5*g, u2, -H2);
  const ok2=String(q20[1][q20[2]]).startsWith(String(Math.round(t2)));
  console.log(`${ok2?'PASS':'FAIL'}  downward quadratic: H=${H2}, u=${u2} -> t=${t2.toFixed(2)} s, key ${q20[1][q20[2]]}`);
  ok2?p++:f++;
}

const keys=d.questions.map(q=>q[2]); const runs=[];
for(let i=0;i<keys.length-2;i++) if(keys[i]===keys[i+1]&&keys[i+1]===keys[i+2]) runs.push(i+1);
console.log(`\nkey spread ${JSON.stringify(keys)}  runs of 3: ${runs.length?runs:'none'}`);
if(runs.length) f++;
console.log(`TOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
