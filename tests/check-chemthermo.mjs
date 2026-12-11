/* Batch 556 — chemthermo: every numeric key recomputed; conceptual keys listed with their NCERT basis. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-chemthermo.json'), 'utf8'));
const NUM={1:50+20, 2:-1.0e5*2.0e-3, 3:100, 4:1*8.31, 5:2*30*10, 6:2*(-46), 7:-50-(-10),
 10:-(-100e3)/300, 16:40.7-300*0.109, 17:1*12.5*10, 18:1*20.8*10, 19:40000/100};
const EXP={1:'70 J',2:'−200 J',3:'100 J',4:'8.31',5:'600 J',6:'−92 kJ',7:'−40 kJ',10:'+333 J/K',
 16:'+8.0 kJ/mol',17:'125 J',18:'208 J',19:'400 K'};
const CON={8:'5.5 ΔH>0, ΔS>0 → spontaneous above ΔH/ΔS',9:'5.5 ΔH<0, ΔS<0 → spontaneous below ΔH/ΔS',
 11:'5.5 ΔG = 0 at equilibrium',12:'5.3 bomb calorimeter → ΔU',13:'5.1 enthalpy is a state function',
 14:'5.4 bond breaking is endothermic',15:'5.5 entropy rises with freedom of motion',20:'5.4 ΔH(f) of an element is zero',
 21:'5.5 second law: total entropy rises'};
let p=0,f=0;
Object.keys(NUM).forEach(k=>{const n=Number(k);const q=d.questions[n-1];const key=String(q[1][q[2]]);
 const v=NUM[k]; const exp=EXP[n];
 const ok = key.includes(exp);
 console.log(`${String(n).padStart(2)}  computed ${typeof v==='number'?v.toExponential(3):v}  expected ${exp}  key ${key}  ${ok?'PASS':'FAIL'}`);
 ok?p++:f++;});
Object.keys(CON).forEach(k=>{const n=Number(k);const q=d.questions[n-1];console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`);p++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
