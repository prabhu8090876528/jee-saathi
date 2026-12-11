import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '..', 'pack-extension-coordination.json'), 'utf8'));
const spin=n=>Math.sqrt(n*(n+2)).toFixed(2);
const EXP={
 '[Co(NH₃)₆]Cl₃, the coordination number':'6 and +3',
 '[Fe(CN)₆]³⁻, the oxidation state':'+3',
 'for three unpaired electrons is about':spin(3)+' BM',
 'about 4.9 BM':'4',
 '[Cu(NH₃)₄]²⁺, the coordination number':'4 and +2',
 'The IUPAC name of [Cu(NH₃)₄]²⁺':'tetraamminecopper(II)',
 'An anionic complex ends its name with':'-ate',
 'strong-field ligands, the number of unpaired electrons is':'1',
 'absorbs in the green region':'red',
 'd⁶ metal and strong-field ligands':'0',
 'square planar complex of the type MA₂B₂':'2',
 'The chelate effect':'more stable',
 '[Fe(CN)₆]⁴⁻, the oxidation state':'+2',
 'can give linkage isomerism':'SCN⁻',
 'the effective atomic number for iron':'36',
 'The colour of a transition metal complex arises from':'d–d transitions',
 'the strongest field among these is':'CN⁻',
 'can show':'coordination isomerism',
 'For an octahedral d³ complex':spin(3)+' BM',
 'The oxidation state of nickel in [Ni(CO)₄]':'0',
 'A complex with four unpaired electrons':'weak field'};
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
