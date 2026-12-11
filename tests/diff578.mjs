import fs from 'fs';
const load=f=>{const h=fs.readFileSync(f,'utf8');
 const i=h.indexOf('const PACKS = [');const st=h.indexOf('[',i);let d=0,en=-1,inStr=false,esc=false;
 for(let k=st;k<h.length;k++){const c=h[k];if(inStr){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')inStr=false;continue;}if(c==='"'){inStr=true;continue;}
  if(c==='[')d++;else if(c===']'){d--;if(d===0){en=k+1;break;}}}
 return {packs:JSON.parse(h.slice(st,en)),h};};
const A=load(process.argv[2]), B=load(process.argv[3]);
const out=['# DIFF-578: 577 -> 578',''];
B.packs.filter(p=>!A.packs.find(x=>x.id===p.id)).forEach(p=>out.push(`### PACKS entry ${p.id} (ADDED: ${p.sections.length} pages, ${p.formulas.length} cards, ${p.questions.length} questions)`));
out.push('packs added: '+(B.packs.length-A.packs.length));
out.push(''); out.push('### practice-tabs-565 Physics count assertion');
out.push('BEFORE: check(await count() === 21, `Physics shows 21 chapters ...`)');
out.push('AFTER : expectedPhysics = 22, compared against the rendered count');
console.log(out.join('\n'));
