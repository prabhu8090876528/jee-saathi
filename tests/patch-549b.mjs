/* Batch 549 Section B — grav and rotext defect fixes. */
import fs from 'fs'; import crypto from 'crypto';
const FILE = process.env.P549B || '/scratch/work/treeF1/candidate.html';
const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
function digestOf(v) { const j = JSON.stringify(v); let h = 2166136261; for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = (h * 16777619) >>> 0; } return h.toString(16).padStart(8, '0') + ':' + j.length; }
function identityDigest(rs) { const lines = rs.map(r => [r.id, r.kind, r.chapterId || '', r.packId || '', r.legacyQuestionId || '', r.legacyRecallKey || '', String(r.legacyIndex == null ? '' : r.legacyIndex), r.contentFingerprint || '', (r.supportedEditions || []).slice().sort().join('+'), r.route || '', r.nativeAction ? r.nativeAction.function : ''].join('\u0001')).sort(); let h = 2166136261; for (const s of lines) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; } return lines.length + ':' + h.toString(16); }
let html = fs.readFileSync(FILE, 'utf8');
const blkText = id => html.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1];
const blk = id => JSON.parse(blkText(id));
const setBlk = (id, o) => { const raw = JSON.stringify(o); html = html.replace(new RegExp('(<script id="' + id + '" type="application/json">)[\\s\\S]*?(</script>)'), (m, a, b) => a + raw + b); return raw; };
const i0 = html.indexOf('const PACKS = ['); const ps = html.indexOf('[', i0); let d = 0, pe = -1;
for (let k = ps; k < html.length; k++) { if (html[k] === '[') d++; else if (html[k] === ']') { d--; if (d === 0) { pe = k + 1; break; } } }
const packs = JSON.parse(html.slice(ps, pe));
const pc = blk('pack-content'); const rs = blk('review-source');
const grav = packs.find(p => p.id === 'grav'), rot = packs.find(p => p.id === 'rotext');
const changed = new Set();

/* B1 — grav-14: a two-burn transfer to a larger circular orbit, not a speed boost */
const b1 = grav.questions[13];
b1[0] = "A satellite is moved from a circular orbit of radius r to a circular orbit of radius 4r about the Earth by two engine burns. Compared with the first orbit, in the second circular orbit its speed and period are:";
b1[4] = "For a circular orbit v = √(GM/r) falls as r grows, and T = 2π√(r³/GM) grows as r^1.5, so the speed is smaller and the period larger. Two burns are needed because a single speed boost makes the orbit elliptical, not circular.";
changed.add('grav:13');
/* B2 — grav-15: clean derivation of h = R/3 */
const b2 = grav.questions[14];
b2[4] = "With v = v(escape)/2, the kinetic energy is ½m v² = GMm/(4R). Energy conservation between the surface and the highest point gives GMm/(4R) − GMm/R = −GMm/(R + h), so −3GMm/(4R) = −GMm/(R + h), which gives R + h = 4R/3 and so h = R/3.";
changed.add('grav:14');

html = html.slice(0, ps) + JSON.stringify(packs, null, 2) + html.slice(pe);

/* B1/B2 records */
const g13 = pc.questions['grav-13'], g14 = pc.questions['grav-14'];
g13.conditions.en = [b1[0]];
g13.stemHi = "Ek satellite ko Earth ke around radius r ki circular orbit se radius 4r ki circular orbit me do engine burns se bheja jaata hai. Pehli orbit ki tulna me doosri circular orbit me uski speed aur period?";
g13.conditions.hi = [g13.stemHi];
g13.solution.en = b1[4];
g13.solution.hi = "Circular orbit me v = √(GM/r) radius badhne par ghatti hai aur T = 2π√(r³/GM) badhta hai, isliye speed chhoti aur period bada hota hai. Do burns isliye chahiye ki ek hi speed boost orbit ko circular nahi, elliptical bana deta hai.";
g13.clues.en = ["For a circular orbit, speed and period both follow from the radius.", "Use v = √(GM/r) and T ∝ r^1.5 with the new radius."];
g13.clues.hi = ["Circular orbit me speed aur period dono radius se aate hain.", "v = √(GM/r) aur T ∝ r^1.5 use karo, naye radius ke saath."];
g13.sourceSHA256 = sha(JSON.stringify(b1));
g14.conditions.en = [b2[0]];
g14.solution.en = b2[4];
g14.solution.hi = "v = v(escape)/2 ke saath kinetic energy ½m v² = GMm/(4R) hoti hai. Surface aur highest point ke beech energy conservation se GMm/(4R) − GMm/R = −GMm/(R + h), yaani −3GMm/(4R) = −GMm/(R + h), to R + h = 4R/3 aur h = R/3.";
g14.clues.en = ["Use energy conservation with the full −GMm/r potential.", "Set the kinetic energy at launch equal to the change in potential energy."];
g14.clues.hi = ["Energy conservation use karo, poore −GMm/r potential ke saath.", "Launch ki kinetic energy ko potential energy ke change ke barabar rakho."];
g14.sourceSHA256 = sha(JSON.stringify(b2));

/* B3 — tier 2 must not give the answer */
const T2 = {
  'grav-15': ["Use T ∝ r^(3/2) and take the ratio of the two radii.", "T ∝ r^(3/2) me dono radii ka ratio rakho."],
  'grav-17': ["In orbit the total energy equals minus the kinetic energy.", "E = −K likho, phir infinity par energy zero chahiye."],
  'grav-20': ["Use a³ ∝ T² and take the cube root of the square.", "a³ ∝ T² me T ka ratio rakho, phir cube root lo."],
  'rotext-28': ["Compare k²/R² for the ring and the disc.", "Ring aur disc ka k²/R² compare karo, chhota k²/R² tez chalega."]
};
Object.keys(T2).forEach(k => { pc.questions[k].clues.en[1] = T2[k][0]; pc.questions[k].clues.hi[1] = T2[k][1]; });
['grav-15', 'grav-17', 'grav-20'].forEach(k => { pc.questions[k].sourceSHA256 = pc.questions[k].sourceSHA256; });

setBlk('pack-content', pc);
const newPcRaw = blkText('pack-content');
/* the rotext-28 clue edit changes a pinned field too */
const rotextClueFix = ['rotext:27'];   /* legacyIndex 27 → pin key question:28 */
const contentOf = (pid, kind, idx) => { const p = packs.find(x => x.id === pid); return kind === 'question' ? p.questions[idx] : kind === 'formula' ? p.formulas[idx] : p.sections[idx]; };
const touchedQ = new Set(['grav:13', 'grav:14']);
[rs.catalog, rs.manifest].forEach(b => b.resources.forEach(r => {
  if (r.packId !== 'grav' || !touchedQ.has('grav:' + r.legacyIndex) || r.kind !== 'question') return;
  const c = contentOf('grav', 'question', r.legacyIndex);
  r.contentFingerprint = sha(JSON.stringify(c)); if ('title' in r) r.title = c[0];
}));
rs.baseline.resources.forEach(r => { if (r.packId === 'grav' && r.kind === 'question' && touchedQ.has('grav:' + r.legacyIndex)) r.fingerprint = digestOf(contentOf('grav', 'question', r.legacyIndex)); });
rs.manifest.identityDigest = identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256 = sha(JSON.stringify(rs.catalog));
setBlk('review-source', rs);
const rp = blk('review-pins');
touchedQ.forEach(k => { const [pid, idx] = k.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)];
  rp.pins['JEE SAATHI:' + pid + ':question:' + idx] = digestOf(q); if ((pid + '-' + idx) in rp.pins) rp.pins[pid + '-' + idx] = digestOf(q); });
setBlk('review-pins', rp);
const fp = blk('full-pins');
/* refresh the pins of every question this patch touched, using the 1-based record id */
const refresh = (pid, legacyIdx) => {
  const q = packs.find(x => x.id === pid).questions[legacyIdx];
  const rec = pc.questions[pid + '-' + legacyIdx];
  const pin = fp.pins['JEE SAATHI:' + pid + ':question:' + legacyIdx];
  if (!pin || !rec) return;
  pin.stem = digestOf(q[0]); pin.options = digestOf(q[1]); pin.answer = digestOf(q[2]);
  pin.solutionEn = digestOf(q[4]); pin.solutionEnPack = digestOf(rec.solution.en);
  pin.stemHi = digestOf(rec.stemHi); pin.optionsHi = digestOf(rec.optionsHi);
  pin.cluesEn = digestOf(rec.clues.en); pin.cluesHi = digestOf(rec.clues.hi);
  pin.solutionHi = digestOf(rec.solution.hi); pin.conditionsEn = digestOf(rec.conditions.en);
  pin.conditionsHi = digestOf(rec.conditions.hi); pin.tags = digestOf(rec.tags); pin.level = digestOf(rec.level);
};
refresh('grav', 13); refresh('grav', 14); refresh('grav', 15); refresh('grav', 17); refresh('grav', 20); refresh('rotext', 28);
fp.digest = digestOf(fp.pins);
setBlk('full-pins', fp);
html = html.replace(/PACK_PIN='[0-9a-f]{64}'/, "PACK_PIN='" + sha(newPcRaw) + "'");
fs.writeFileSync(FILE, html);
console.log('B1-B3 applied: grav-13, grav-14, and tier-2 clues for grav-15/17/20 and rotext-28');
console.log('catalogSha256:', sha(JSON.stringify(rs.catalog)), '| identity:', rs.manifest.identityDigest);
