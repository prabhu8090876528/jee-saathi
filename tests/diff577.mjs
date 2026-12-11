import fs from 'fs';
const load=f=>{const h=fs.readFileSync(f,'utf8');
 const i=h.indexOf('const PACKS = [');const st=h.indexOf('[',i);let d=0,en=-1,inStr=false,esc=false;
 for(let k=st;k<h.length;k++){const c=h[k];if(inStr){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')inStr=false;continue;}if(c==='"'){inStr=true;continue;}
  if(c==='[')d++;else if(c===']'){d--;if(d===0){en=k+1;break;}}}
 return {packs:JSON.parse(h.slice(st,en)),h};};
const A=load(process.argv[2]), B=load(process.argv[3]);
const out=['# DIFF-577: 576 -> 577',''];
B.packs.filter(p=>!A.packs.find(x=>x.id===p.id)).forEach(p=>out.push(`### PACKS entry ${p.id} (ADDED: ${p.sections.length} pages, ${p.formulas.length} cards, ${p.questions.length} questions)`));
out.push('packs added: '+(B.packs.length-A.packs.length));
const a=A.packs.find(p=>p.id==='bondplus').questions[3], b=B.packs.find(p=>p.id==='bondplus').questions[3];
out.push(''); out.push('### bondplus question 4 solution (both sides)');
out.push('BEFORE: '+a[4]); out.push('AFTER : '+b[4]);
console.log(out.join('\n'));
