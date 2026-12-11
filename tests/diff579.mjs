import fs from 'fs';
const load=f=>{const h=fs.readFileSync(f,'utf8');
 const i=h.indexOf('const PACKS = [');const st=h.indexOf('[',i);let d=0,en=-1,inStr=false,esc=false;
 for(let k=st;k<h.length;k++){const c=h[k];if(inStr){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')inStr=false;continue;}if(c==='"'){inStr=true;continue;}
  if(c==='[')d++;else if(c===']'){d--;if(d===0){en=k+1;break;}}}
 return {packs:JSON.parse(h.slice(st,en)),h};};
const A=load(process.argv[2]), B=load(process.argv[3]);
const out=['# DIFF-579: 578 -> 579',''];
const qa=A.packs.find(p=>p.id==='kinematicsplus'), qb=B.packs.find(p=>p.id==='kinematicsplus');
for (const i of [6,19]) {
  out.push(''); out.push(`### kinematicsplus question ${i+1}`);
  out.push('BEFORE stem: '+qa.questions[i][0]);
  out.push('AFTER  stem: '+qb.questions[i][0]);
  out.push('BEFORE key '+qa.questions[i][2]+' => '+qa.questions[i][1][qa.questions[i][2]]);
  out.push('AFTER  key '+qb.questions[i][2]+' => '+qb.questions[i][1][qb.questions[i][2]]);
  out.push('BEFORE solution: '+qa.questions[i][4]);
  out.push('AFTER  solution: '+qb.questions[i][4]);
}
out.push(''); out.push('### Library card footer');
out.push('BEFORE: ${p.code}  and  ${p.time}+" min guide"');
out.push('AFTER : ${p.subject} · Class ${packKlass(p)}  and  time with a trailing "min" stripped, then " min guide"');
out.push(''); out.push('### Library notice');
out.push('BEFORE: "66 selected Class 11 foundation packs — … — not 66 complete textbook chapters." (typed)');
out.push('AFTER : packCountLine() computed from PACKS: 67 packs, 52 Class 11, 15 Class 12');
console.log(out.join('\n'));
