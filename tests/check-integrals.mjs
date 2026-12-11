/* Batch 570 — integrals: keys recomputed with real quadrature. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-integrals.json'), 'utf8'));
// numeric quadrature (Simpson) to check the definite integrals independently of my algebra
const simp=(f,a,b,n=2000)=>{const h=(b-a)/n;let s=f(a)+f(b);for(let i=1;i<n;i++)s+=f(a+i*h)*(i%2?4:2);return s*h/3;};
const EXP={
 'The value of ∫₀² x dx is':String(Math.round(simp(x=>x,0,2))),
 'The value of ∫₀² x² dx is':'8/3',
 'The value of ∫₀^(π/2) cos x dx is':String(Math.round(simp(Math.cos,0,Math.PI/2))),
 'The value of ∫₀^(π/2) sin x dx is':String(Math.round(simp(Math.sin,0,Math.PI/2))),
 'the indefinite integral ∫x² dx is':'x³/3 + C',
 'The value of ∫₁^e (1/x) dx is':String(Math.round(simp(x=>1/x,1,Math.E))),
 'Reversing the limits of a definite integral':'changes its sign',
 'For an odd function f':'0',
 'The area under the line y = x':'2',
 'The area enclosed between y = x and y = x²':'1/6',
 'The value of ∫₀³ 2 dx is':String(simp(()=>2,0,3)),
 'The value of ∫₋₁¹ x³ dx is':String(Math.round(simp(x=>x**3,-1,1))),
 'The value of ∫₋₁¹ x² dx is':'2/3',
 'The value of ∫₁² (2x + 1) dx is':String(Math.round(simp(x=>2*x+1,1,2))),
 'the integral ∫2x cos(x²) dx becomes':'∫cos u du',
 'The value of ∫x eˣ dx is':'x eˣ − eˣ + C',
 'can be checked by':'differentiating',
 'The value of ∫₀¹ (x² + x) dx is':'5/6',
 'The definite integral of a function that is negative':'negative',
 'The value of ∫₀¹ 3x² dx is':String(Math.round(simp(x=>3*x*x,0,1))),
 'The area under y = x² from x = 0 to x = 3 is':String(Math.round(simp(x=>x*x,0,3)))};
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
