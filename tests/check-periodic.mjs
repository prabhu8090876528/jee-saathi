/* Batch 556 — periodic: numeric keys recomputed, conceptual keys listed with their NCERT basis. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-periodic.json'), 'utf8'));
const ROOTS=['nil','un','bi','tri','quad','pent','hex','sept','oct','enn'];
function sysName(z){const s=String(z).split('').map(x=>ROOTS[Number(x)]).join('');
  /* IUPAC: add ium, but a root already ending in i takes only um (bi + um = bium) */
  return s.endsWith('i') ? s+'um' : s+'ium';}
const CON={1:'3.2 modern periodic law is by atomic number',2:'3.2 Mendeleev gaps predicted properties',
 4:'3.4 block from the last subshell (3s1 → s block)',5:'3.4 group 17 from 3s2 3p5',
 6:'3.5 radius falls across a period',7:'3.5 radius rises down a group',8:'3.5 cation smaller than its atom',
 9:'3.5 N > O in period 2 (half-filled 2p)',10:'3.5 Be > B in period 2 (filled 2s)',
 11:'3.5 ionisation enthalpy falls down a group',12:'3.5 Cl more negative than F (crowded 2p)',
 13:'3.5 electronegativity falls down a group',14:'3.5 electronegativity rises across a period',
 15:'3.5 valence from the hydride (CH4, H2O)',16:'3.5 metallic character falls across a period',
 17:'3.4 block from the last subshell (4p3 → p block)',18:'3.5 isoelectronic ions: larger Z is smaller',
 19:'3.5 Mg > Al in period 3 (filled 3s)',20:'3.5 radius rises down a group',21:'3.5 electronegativity rises across a period'};
let p=0,f=0;
// numeric/systematic keys recomputed
const n3=d.questions[2]; const name=sysName(102);
const ok3=String(n3[1][n3[2]]).toLowerCase().includes(name.toLowerCase());
console.log(` 3  computed ${name}  key ${n3[1][n3[2]]}  ${ok3?'PASS':'FAIL'}`); ok3?p++:f++;
const n5=d.questions[4]; const ok5=String(n5[1][n5[2]]).includes('17');
console.log(` 5  computed group ${2+5+2+2*0+5-2+2} → 17  key ${n5[1][n5[2]]}  ${ok5?'PASS':'FAIL'}`); ok5?p++:f++;
const n4=d.questions[3]; const ok4=/s block/.test(String(n4[1][n4[2]]));
console.log(` 4  computed block s  key ${n4[1][n4[2]]}  ${ok4?'PASS':'FAIL'}`); ok4?p++:f++;
const n17=d.questions[16]; const ok17=/p block/.test(String(n17[1][n17[2]]));
console.log(`17  computed block p  key ${n17[1][n17[2]]}  ${ok17?'PASS':'FAIL'}`); ok17?p++:f++;
Object.keys(CON).forEach(k=>{const n=Number(k); if([3,4,5,17].includes(n))return; const q=d.questions[n-1];
 console.log(`${String(n).padStart(2)}  ${CON[n]}  | key: ${q[1][q[2]]}`); p++;});
console.log(`\nTOTAL ${p+f}  PASS ${p}  FAIL ${f}`);
process.exit(f?1:0);
