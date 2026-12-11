/* Batch 550 Section A — 549 leftovers. */
import fs from 'fs'; import crypto from 'crypto';
const FILE = process.env.P550 || '/scratch/work/treeF1/candidate.html';
const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
function digestOf(v){const j=JSON.stringify(v);let h=2166136261;for(let i=0;i<j.length;i++){h^=j.charCodeAt(i);h=(h*16777619)>>>0;}return h.toString(16).padStart(8,'0')+':'+j.length;}
function identityDigest(rs){const lines=rs.map(r=>[r.id,r.kind,r.chapterId||'',r.packId||'',r.legacyQuestionId||'',r.legacyRecallKey||'',String(r.legacyIndex==null?'':r.legacyIndex),r.contentFingerprint||'',(r.supportedEditions||[]).slice().sort().join('+'),r.route||'',r.nativeAction?r.nativeAction.function:''].join('\u0001')).sort();let h=2166136261;for(const s of lines)for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=(h*16777619)>>>0;}return lines.length+':'+h.toString(16);}
let html=fs.readFileSync(FILE,'utf8');
const blkText=id=>html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1];
const blk=id=>JSON.parse(blkText(id));
const setBlk=(id,o)=>{const raw=JSON.stringify(o);html=html.replace(new RegExp('(<script id="'+id+'" type="application/json">)[\\s\\S]*?(</script>)'),(m,a,b)=>a+raw+b);return raw;};
const i0=html.indexOf('const PACKS = [');const ps=html.indexOf('[',i0);let d=0,pe=-1;
for(let k=ps;k<html.length;k++){if(html[k]==='[')d++;else if(html[k]===']'){d--;if(d===0){pe=k+1;break;}}}
const packs=JSON.parse(html.slice(ps,pe));
const pc=blk('pack-content'); const rs=blk('review-source');
const rot=packs.find(p=>p.id==='rotext'), work=packs.find(p=>p.id==='work');
const touched=new Set();

/* A1 — rotext-7: exactly one correct option, each grammatical after "The body:" */
const r7=rot.questions[6];
r7[0]="A rigid body is acted on by external forces whose vector sum is zero, but whose torques about its centre of mass do not sum to zero. The body:";
r7[1]=["is in equilibrium","moves with constant velocity and no rotation","has a centre of mass with no acceleration but rotates with angular acceleration","has zero moment of inertia"];
r7[2]=2;
r7[4]="Zero net force means the centre of mass has no acceleration, so it keeps whatever velocity it had; a net torque about the centre of mass gives an angular acceleration, so the body rotates. That is option C.";
touched.add('rotext:6');
const rec7=pc.questions['rotext-6'];
rec7.conditions.en=[r7[0]];
rec7.stemHi="Ek rigid body par aise external forces lagti hain jinka vector sum zero hai, par centre of mass ke about torques ka sum zero nahi hai. Body:";
rec7.conditions.hi=[rec7.stemHi];
rec7.optionsHi=r7[1].slice();
rec7.solution.en=r7[4];
rec7.solution.hi="Net force zero hai, isliye centre of mass ka acceleration zero hai aur woh apni velocity banaye rakhta hai; centre of mass ke about net torque angular acceleration deta hai, to body ghoomti hai.";
rec7.clues.en=["Check the two conditions of equilibrium separately against what the question gives.","Net force zero fixes the acceleration of the centre of mass; look separately at the net torque about it."];
rec7.clues.hi=["Equilibrium ki dono conditions ko question ke diye values se alag-alag check karo.","Net force zero centre of mass ka acceleration tay karta hai; net torque ko alag se dekho."];
rec7.sourceSHA256=sha(JSON.stringify(r7));

/* A2 — work-15: "converted", not "loss" */
const w15=work.questions[14];
const oldSol=w15[4];
if (!/so the loss is 36/.test(oldSol)) throw new Error('work-15 solution changed: '+oldSol);
w15[4]="Before: (1/2) × 2 × 36 = 36 J. After: (1/2) × 6 × 4 = 12 J, so 24 J of kinetic energy is converted to other forms.";
touched.add('work:14');
const rec15=pc.questions['work-14'];
rec15.solution.en=w15[4];
rec15.solution.hi="Pehle: (1/2) × 2 × 36 = 36 J. Baad me: (1/2) × 6 × 4 = 12 J, to 24 J kinetic energy doosre forms me convert ho jaati hai.";
rec15.sourceSHA256=sha(JSON.stringify(w15));

/* A4 — rotext-28 tier 2 becomes a set-up only */
const r28=pc.questions['rotext-28'];
r28.clues.en[1]="Compare k²/R² for the ring and the disc, then use a = g sin θ / (1 + k²/R²).";
r28.clues.hi[1]="Ring aur disc ka k²/R² compare karo, phir a = g sin θ / (1 + k²/R²) use karo.";

html=html.slice(0,ps)+JSON.stringify(packs,null,2)+html.slice(pe);
setBlk('pack-content',pc);
const newPcRaw=blkText('pack-content');
const contentOf=(pid,kind,idx)=>{const p=packs.find(x=>x.id===pid);return kind==='question'?p.questions[idx]:kind==='formula'?p.formulas[idx]:p.sections[idx];};
[rs.catalog,rs.manifest].forEach(b=>b.resources.forEach(r=>{
  if(!r.packId||r.kind!=='question') return;
  if(!touched.has(r.packId+':'+r.legacyIndex)) return;
  const c=contentOf(r.packId,'question',r.legacyIndex);
  r.contentFingerprint=sha(JSON.stringify(c)); if('title' in r) r.title=c[0];
}));
rs.baseline.resources.forEach(r=>{ if(r.kind==='question'&&touched.has(r.packId+':'+r.legacyIndex)) r.fingerprint=digestOf(contentOf(r.packId,'question',r.legacyIndex)); });
rs.manifest.identityDigest=identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256=sha(JSON.stringify(rs.catalog));
setBlk('review-source',rs);
const rp=blk('review-pins');
const fp=blk('full-pins');
const refresh=(pid,idx)=>{
  const q=packs.find(x=>x.id===pid).questions[idx]; const rec=pc.questions[pid+'-'+idx];
  rp.pins['JEE SAATHI:'+pid+':question:'+idx]=digestOf(q); if((pid+'-'+idx) in rp.pins) rp.pins[pid+'-'+idx]=digestOf(q);
  const pin=fp.pins['JEE SAATHI:'+pid+':question:'+idx]; if(!pin) return;
  pin.stem=digestOf(q[0]);pin.options=digestOf(q[1]);pin.answer=digestOf(q[2]);
  pin.solutionEn=digestOf(q[4]);pin.solutionEnPack=digestOf(rec.solution.en);
  pin.stemHi=digestOf(rec.stemHi);pin.optionsHi=digestOf(rec.optionsHi);
  pin.cluesEn=digestOf(rec.clues.en);pin.cluesHi=digestOf(rec.clues.hi);
  pin.solutionHi=digestOf(rec.solution.hi);pin.conditionsEn=digestOf(rec.conditions.en);
  pin.conditionsHi=digestOf(rec.conditions.hi);pin.tags=digestOf(rec.tags);pin.level=digestOf(rec.level);
};
refresh('rotext',6); refresh('work',14); refresh('rotext',28);
setBlk('review-pins',rp); fp.digest=digestOf(fp.pins); setBlk('full-pins',fp);
html=html.replace(/PACK_PIN='[0-9a-f]{64}'/,"PACK_PIN='"+sha(newPcRaw)+"'");
fs.writeFileSync(FILE,html);
console.log('A1/A2/A4 applied | catalogSha256', sha(JSON.stringify(rs.catalog)), '| identity', rs.manifest.identityDigest);
