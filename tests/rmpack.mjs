/* remove every trace of an integrated pack so it can be re-integrated with corrected data */
import fs from 'fs';
const FILE=process.argv[2], PACK=process.argv[3];
let h=fs.readFileSync(FILE,'utf8');
const grab=id=>JSON.parse(h.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);
const put=(id,obj)=>{const raw=h.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1];h=h.replace(raw, JSON.stringify(obj));};
const rs=grab('review-source'), pc=grab('pack-content'), rp=grab('review-pins'), fp=grab('full-pins');
const pi=h.indexOf('const PACKS = [');const st=h.indexOf('[',pi);let d=0,en=-1,inStr=false,esc=false;
for(let k=st;k<h.length;k++){const ch=h[k];
 if(inStr){if(esc)esc=false;else if(ch==='\\')esc=true;else if(ch==='"')inStr=false;continue;}
 if(ch==='"'){inStr=true;continue;}
 if(ch==='[')d++;else if(ch===']'){d--;if(d===0){en=k+1;break;}}}
let packs=JSON.parse(h.slice(st,en));
packs=packs.filter(p=>p.id!==PACK);
h=h.slice(0,st)+JSON.stringify(packs)+h.slice(en);
Object.keys(pc.questions).forEach(k=>{ if(k.indexOf(PACK+'-')===0) delete pc.questions[k]; });
if(pc.packs&&pc.packs[PACK]) delete pc.packs[PACK];
const keepId=id=>String(id).indexOf(':'+PACK+':')<0;
Object.keys(rp.pins).forEach(k=>{ if(k.indexOf(':'+PACK+':')>=0) delete rp.pins[k]; });
Object.keys(fp.pins).forEach(k=>{ if(k.indexOf(':'+PACK+':')>=0) delete fp.pins[k]; });
rs.manifest.resources=rs.manifest.resources.filter(r=>keepId(r.id));
rs.catalog.resources=rs.catalog.resources.filter(r=>keepId(r.id));
if(rs.manifest.packs) rs.manifest.packs=rs.manifest.packs.filter(x=>(typeof x==='string'?x:x.id)!==PACK);
if(rs.catalog.packs) rs.catalog.packs=rs.catalog.packs.filter(x=>(typeof x==='string'?x:x.id)!==PACK);
if(rs.baseline&&rs.baseline.byId) Object.keys(rs.baseline.byId).forEach(k=>{ if(k.indexOf(':'+PACK+':')>=0) delete rs.baseline.byId[k]; });
if(rs.baseline&&rs.baseline.resources) rs.baseline.resources=rs.baseline.resources.filter(r=>keepId(r.id));
if(rs.baseline&&rs.baseline.packIds) rs.baseline.packIds=rs.baseline.packIds.filter(x=>x!==PACK);
put('review-source',rs); put('pack-content',pc); put('review-pins',rp); put('full-pins',fp);
fs.writeFileSync(FILE,h);
const q=rs.catalog.counts.questions, r=rs.catalog.counts.resources, pk=rs.catalog.packs.length;
const ch=(rs.manifest.chapters||[]).length;
console.log(`removed ${PACK}: packs=${packs.length} pc=${Object.keys(pc.questions).length} counts=${q}/${r}/${pk} chapters=${ch}`);
