/* A3 — recompute the pins that the page-5 example edit touched. */
import fs from 'fs'; import crypto from 'crypto';
const FILE='/scratch/work/treeQ5/candidate.html';
const sha=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
function digestOf(v){const json=JSON.stringify(v);let h=2166136261;for(let i=0;i<json.length;i++){h^=json.charCodeAt(i);h=(h*16777619)>>>0;}return h.toString(16).padStart(8,'0')+':'+json.length;}
function identityDigest(resources){const lines=resources.map(r=>[r.id,r.kind,r.chapterId||'',r.packId||'',r.legacyQuestionId||'',r.legacyRecallKey||'',String(r.legacyIndex==null?'':r.legacyIndex),r.contentFingerprint||'',(r.supportedEditions||[]).slice().sort().join('+'),r.route||'',r.nativeAction?r.nativeAction.function:''].join('\u0001')).sort();let h=2166136261;for(const s of lines)for(let j=0;j<s.length;j++){h^=s.charCodeAt(j);h=(h*16777619)>>>0;}return lines.length+':'+h.toString(16);}
let html=fs.readFileSync(FILE,'utf8');
const blkText=id=>html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1];
const blk=id=>JSON.parse(blkText(id));
const setBlk=(id,o)=>{const raw=JSON.stringify(o);html=html.replace(new RegExp('(<script id="'+id+'" type="application/json">)[\\s\\S]*?(</script>)'),(m,a,b)=>a+raw+b);return raw;};
const i0=html.indexOf('const PACKS = [');const ps=html.indexOf('[',i0);let d=0,pe=-1;
for(let k=ps;k<html.length;k++){if(html[k]==='[')d++;else if(html[k]===']'){d--;if(d===0){pe=k+1;break;}}}
const packs=JSON.parse(html.slice(ps,pe));
const work=packs.find(p=>p.id==='work');
const sec=work.sections[4];
const rs=blk('review-source');
[rs.catalog,rs.manifest].forEach(b=>{
  const r=b.resources.find(x=>x.id==='JEE SAATHI:work:page:4');
  if(r) r.contentFingerprint=sha(JSON.stringify(sec));
});
const br=rs.baseline.resources.find(x=>x.id==='JEE SAATHI:work:page:4');
if(br) br.fingerprint=digestOf(sec);
rs.manifest.identityDigest=identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256=sha(JSON.stringify(rs.catalog));
setBlk('review-source',rs);
const rp=blk('review-pins');
rp.pins['JEE SAATHI:work:page:4']=digestOf(sec);
setBlk('review-pins',rp);
fs.writeFileSync(FILE,html);
console.log('page-4 pins recomputed | catalogSha256', sha(JSON.stringify(rs.catalog)), '| identity', rs.manifest.identityDigest);
