/* Batch 547 — make the negligible-external-impulse assumption explicit in the shipped packs.
 * Edits the PACKS array and pack-content in place, then recomputes every derived value.
 * node tests/patch-547.mjs
 */
import fs from 'fs'; import crypto from 'crypto';
const FILE = '/scratch/work/treeQ3/candidate.html';
const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
function digestOf(v) { const json = JSON.stringify(v); let h = 2166136261; for (let i = 0; i < json.length; i++) { h ^= json.charCodeAt(i); h = (h * 16777619) >>> 0; } return h.toString(16).padStart(8, '0') + ':' + json.length; }
function identityDigest(resources) {
  const lines = resources.map(r => [r.id, r.kind, r.chapterId || '', r.packId || '', r.legacyQuestionId || '', r.legacyRecallKey || '', String(r.legacyIndex == null ? '' : r.legacyIndex), r.contentFingerprint || '', (r.supportedEditions || []).slice().sort().join('+'), r.route || '', r.nativeAction ? r.nativeAction.function : ''].join('\u0001')).sort();
  let h = 2166136261; for (const s of lines) for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = (h * 16777619) >>> 0; }
  return lines.length + ':' + h.toString(16);
}
let html = fs.readFileSync(FILE, 'utf8');
const blkText = id => html.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1];
const blk = id => JSON.parse(blkText(id));
const setBlk = (id, obj) => { const raw = JSON.stringify(obj); html = html.replace(new RegExp('(<script id="' + id + '" type="application/json">)[\\s\\S]*?(</script>)'), (m, a, b) => a + raw + b); return raw; };
const packStart = html.indexOf('const PACKS = ['); const ps = html.indexOf('[', packStart);
let d = 0, pe = -1; for (let k = ps; k < html.length; k++) { if (html[k] === '[') d++; else if (html[k] === ']') { d--; if (d === 0) { pe = k + 1; break; } } }
const packs = JSON.parse(html.slice(ps, pe));
const pc = blk('pack-content');
const rs = blk('review-source');

/* ---------- the edits: [pack, kind, index, field, old, new] ---------- */
const EDITS = [
  ['work', 'section', 4, 0, 'Collisions keep momentum, not always energy', 'Collisions keep momentum when external impulse is negligible'],
  ['work', 'section', 4, 1, 'With no outside force, momentum is conserved in every collision. Kinetic energy is conserved only in a perfectly elastic collision. When the bodies stick together the collision is perfectly inelastic and some kinetic energy always leaves.', 'When the net external impulse on the pair is negligible, momentum is conserved in the collision. Kinetic energy is conserved only in a perfectly elastic collision. When the bodies stick together the collision is perfectly inelastic, and the kinetic energy tied to their relative motion is converted into heat, sound and deformation. The total energy of the system is not lost.'],
  ['work', 'formula', 5, 2, null, null],
  ['work', 'question', 12, 0, 'A ball moving at 4 m/s hits an identical ball at rest in a perfectly elastic head-on collision. Just after the collision the second ball moves at:', 'On a smooth horizontal surface, a ball moving at 4 m/s hits an identical ball at rest in a perfectly elastic head-on collision. Just after the collision the second ball moves at:'],
  ['work', 'question', 13, 0, 'A 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. Their common speed is:', 'On a smooth horizontal surface, a 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. Their common speed is:'],
  ['work', 'question', 14, 0, 'A 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. The kinetic energy lost in the collision is:', 'On a smooth horizontal surface, a 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. The kinetic energy lost in the collision is:'],
  ['work', 'question', 13, 3, 'Momentum is conserved in every collision.', 'Momentum is conserved when the net external impulse on the pair is negligible.'],
  ['forcelaw', 'question', 1, 0, 'A 5 kg gun fires a 0.02 kg bullet at 500 m/s to the right. The recoil speed of the gun is:', 'A 5 kg gun, free to recoil on a smooth horizontal surface, fires a 0.02 kg bullet at 500 m/s to the right. The recoil speed of the gun is:'],
];
const changed = { section: new Set(), formula: new Set(), question: new Set() };
for (const [pid, kind, idx, field, oldS, newS] of EDITS) {
  const p = packs.find(x => x.id === pid);
  if (kind === 'section') { const s = p.sections[idx]; if (s[field] !== oldS) throw new Error('section mismatch ' + pid + idx + ': ' + s[field]); s[field] = newS; changed.section.add(pid + ':' + idx); }
  if (kind === 'question') { const q = p.questions[idx]; if (q[field] !== oldS) throw new Error('question mismatch ' + pid + idx + ': ' + q[field]); q[field] = newS; changed.question.add(pid + ':' + idx); }
}
/* formula 5 of work (sticking collision): condition field gets the impulse clause */
const wf = packs.find(x => x.id === 'work').formulas[5];
if (!/external impulse/.test(wf[2])) { wf[2] = wf[2].replace(/\.?$/, '') + '. Net external impulse on the pair is negligible.'; changed.formula.add('work:5'); }
/* the forcelaw conservation card and recoil card: state the condition */
const fl = packs.find(x => x.id === 'forcelaw');
if (!/external impulse/.test(fl.formulas[0][2])) { fl.formulas[0][2] = fl.formulas[0][2].replace(/\.?$/, '') + ' Net external impulse on the system is negligible.'; changed.formula.add('forcelaw:0'); }
/* worken cards 9 and 10: same clause */
const we = packs.find(x => x.id === 'worken');
[9, 10].forEach(i => { if (!/external impulse/.test(we.formulas[i][2])) { we.formulas[i][2] = we.formulas[i][2].replace(/\.?$/, '') + ' Net external impulse on the pair is negligible.'; changed.formula.add('worken:' + i); } });

/* ---------- write the PACKS array back ---------- */
html = html.slice(0, ps) + JSON.stringify(packs, null, 2) + html.slice(pe);

/* ---------- pack-content: mirror the question stems/hints into the records ---------- */
for (const key of changed.question) {
  const [pid, idx] = key.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)];
  const rec = pc.questions[pid + '-' + idx];
  if (rec) { rec.conditions.en = [q[0]]; rec.clues.en = [q[3], rec.clues.en[1]]; rec.sourceSHA256 = sha(JSON.stringify(q)); }
}
/* the forcelaw gun question's Hinglish stem must carry the same clause */
const gunRec = pc.questions['forcelaw-1'];
if (gunRec && !/smooth/.test(gunRec.stemHi)) {
  gunRec.stemHi = 'Ek 5 kg ki gun smooth horizontal surface par free recoil kar sakti hai aur 0.02 kg ki bullet ko 500 m/s se right ki taraf fire karti hai. Gun ki recoil speed kitni hai?';
  gunRec.conditions.hi = [gunRec.stemHi];
}
setBlk('pack-content', pc);
const newPcRaw = blkText('pack-content');

/* ---------- catalog + manifest + baseline fingerprints ---------- */
const contentOf = (pid, kind, idx) => { const p = packs.find(x => x.id === pid); return kind === 'question' ? p.questions[idx] : kind === 'formula' ? p.formulas[idx] : p.sections[idx]; };
const touched = (pid, kind, idx) => (kind === 'question' ? changed.question : kind === 'formula' ? changed.formula : changed.section).has(pid + ':' + idx);
let nRes = 0;
/* the catalog keeps its own copy of every resource, with the title too */
rs.catalog.resources.forEach(r => {
  if (!r.packId || !['work', 'forcelaw', 'worken'].includes(r.packId)) return;
  if (!touched(r.packId, r.kind, r.legacyIndex)) return;
  const c = contentOf(r.packId, r.kind, r.legacyIndex);
  r.contentFingerprint = sha(JSON.stringify(c));
  if (r.kind === 'question') r.title = c[0];
  if (r.kind === 'formula') r.title = c[0];
  if (r.kind === 'page') r.title = c[0];
});
rs.manifest.resources.forEach(r => {
  if (!r.packId || !['work', 'forcelaw', 'worken'].includes(r.packId)) return;
  if (!touched(r.packId, r.kind, r.legacyIndex)) return;
  const c = contentOf(r.packId, r.kind, r.legacyIndex);
  r.contentFingerprint = sha(JSON.stringify(c)); nRes++;
  if ('title' in r) r.title = c[0];
  const b = rs.baseline && rs.baseline.resources.find(x => x.id === r.id);
  if (b) b.fingerprint = digestOf(c);
});
rs.manifest.identityDigest = identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256 = sha(JSON.stringify(rs.catalog));
setBlk('review-source', rs);

/* ---------- review-pins and full-pins for the changed items ---------- */
const rp = blk('review-pins');
for (const key of changed.question) { const [pid, idx] = key.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)];
  rp.pins['JEE SAATHI:' + pid + ':question:' + idx] = digestOf(q); if ((pid + '-' + idx) in rp.pins) rp.pins[pid + '-' + idx] = digestOf(q); }
for (const key of changed.formula) { const [pid, idx] = key.split(':'); rp.pins['JEE SAATHI:' + pid + ':formula:' + idx] = digestOf(packs.find(x => x.id === pid).formulas[Number(idx)]); }
for (const key of changed.section) { const [pid, idx] = key.split(':'); rp.pins['JEE SAATHI:' + pid + ':page:' + idx] = digestOf(packs.find(x => x.id === pid).sections[Number(idx)]); }
rp.count = Object.keys(rp.pins).length;
setBlk('review-pins', rp);

const fp = blk('full-pins');
for (const key of changed.question) {
  const [pid, idx] = key.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)];
  const rec = pc.questions[pid + '-' + idx];
  const pin = fp.pins['JEE SAATHI:' + pid + ':question:' + idx];
  if (!pin) continue;
  pin.stem = digestOf(q[0]); pin.options = digestOf(q[1]); pin.answer = digestOf(q[2]);
  pin.solutionEn = digestOf(q[4]); pin.solutionEnPack = digestOf(rec.solution.en);
  pin.stemHi = digestOf(rec.stemHi); pin.optionsHi = digestOf(rec.optionsHi);
  pin.cluesEn = digestOf(rec.clues.en); pin.cluesHi = digestOf(rec.clues.hi);
  pin.solutionHi = digestOf(rec.solution.hi); pin.conditionsEn = digestOf(rec.conditions.en);
  pin.conditionsHi = digestOf(rec.conditions.hi); pin.tags = digestOf(rec.tags); pin.level = digestOf(rec.level);
}
fp.digest = digestOf(fp.pins);
setBlk('full-pins', fp);

/* ---------- the two block hashes ---------- */
html = html.replace(/PACK_PIN='[0-9a-f]{64}'/, "PACK_PIN='" + sha(newPcRaw) + "'");
fs.writeFileSync(FILE, html);
console.log('changed questions:', [...changed.question].join(', '));
console.log('changed formulas :', [...changed.formula].join(', '));
console.log('changed sections :', [...changed.section].join(', '));
console.log('resource fingerprints recomputed:', nRes);
console.log('review-pins:', rp.count, '| full-pins digest:', fp.digest);
console.log('catalogSha256:', sha(JSON.stringify(rs.catalog)));
console.log('identityDigest:', rs.manifest.identityDigest);
console.log('PACK_PIN:', sha(newPcRaw));
