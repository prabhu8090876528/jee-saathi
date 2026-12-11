/* Batch 549 Section A — restore the 547 fixes that 548 reverted, keeping every 548 change. */
import fs from 'fs'; import crypto from 'crypto';
const FILE = process.env.P549 || '/scratch/work/treeF1/candidate.html';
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
const work = packs.find(p => p.id === 'work'), fl = packs.find(p => p.id === 'forcelaw');
const changed = { q: new Set(), f: new Set(), s: new Set() };
const need = (got, want, what) => { if (got !== want) throw new Error('mismatch in ' + what + ': ' + got); };

/* A1 — the three collision stems */
need(work.questions[12][0], "A ball moving at 4 m/s hits an identical ball at rest in a perfectly elastic head-on collision. Just after the collision the second ball moves at:", 'work-12');
work.questions[12][0] = "On a smooth horizontal surface, a ball moving at 4 m/s hits an identical ball at rest in a perfectly elastic head-on collision. Just after the collision the second ball moves at:";
need(work.questions[13][0], "A 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. Their common speed is:", 'work-13');
work.questions[13][0] = "On a smooth horizontal surface, a 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. Their common speed is:";
need(work.questions[14][0], "A 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. The kinetic energy lost in the collision is:", 'work-14');
work.questions[14][0] = "On a smooth horizontal surface, a 2 kg body moving at 6 m/s collides with a 4 kg body at rest and they stick together. The kinetic energy converted in the collision is:";
[12, 13, 14].forEach(i => changed.q.add('work:' + i));

/* A2 — the work-13 hint */
need(work.questions[13][3], "Momentum is conserved in every collision.", 'work-13 hint');
work.questions[13][3] = "Momentum is conserved when the net external impulse on the pair is negligible.";

/* A3 — the Learn page title, body and worked example */
need(work.sections[4][0], "Collisions keep momentum, not always energy", 'page 5 title');
work.sections[4][0] = "Collisions keep momentum when external impulse is negligible";
need(work.sections[4][1], "With no outside force, momentum is conserved in every collision. Kinetic energy is conserved only in a perfectly elastic collision. When the bodies stick together the collision is perfectly inelastic and some kinetic energy always leaves.", 'page 5 body');
work.sections[4][1] = "When the net external impulse on the pair is negligible, momentum is conserved in the collision. Kinetic energy is conserved only in a perfectly elastic collision. When the bodies stick together the collision is perfectly inelastic, and the kinetic energy tied to their relative motion is converted into heat, sound and deformation. The total energy of the closed system is not lost; bodies that already move together with no relative velocity convert none.";
need(work.sections[4][2], "A 2 kg body at 6 m/s hits a 4 kg body at rest and they stick: v = (2 × 6)/(2 + 4) = 2 m/s, and K falls from 36 J to ½·6·4 = 12 J.", 'page 5 example');
work.sections[4][2] = "On a smooth horizontal surface, a 2 kg body at 6 m/s hits a 4 kg body at rest and they stick: v = (2 × 6)/(2 + 4) = 2 m/s, and K falls from 36 J to ½·6·4 = 12 J.";
changed.s.add('work:4');

/* A4 — the sticking-collision card condition */
need(work.formulas[5][2], "No external force; the bodies move together afterwards.", 'work card 6');
work.formulas[5][2] = "Perfectly inelastic, along one line; net external impulse on the pair is negligible.";
changed.f.add('work:5');

/* A5 — the forcelaw gun stem, en and hi */
need(fl.questions[1][0], "A 5 kg gun fires a 0.02 kg bullet at 500 m/s to the right. The recoil speed of the gun is:", 'forcelaw-2 stem');
fl.questions[1][0] = "A 5 kg gun, free to recoil on a smooth horizontal surface, fires a 0.02 kg bullet at 500 m/s to the right. The recoil speed of the gun is:";
changed.q.add('forcelaw:1');

html = html.slice(0, ps) + JSON.stringify(packs, null, 2) + html.slice(pe);

/* mirror into pack-content */
const contentOf = (pid, kind, idx) => { const p = packs.find(x => x.id === pid); return kind === 'question' ? p.questions[idx] : kind === 'formula' ? p.formulas[idx] : p.sections[idx]; };
for (const key of changed.q) {
  const [pid, idx] = key.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)];
  const rec = pc.questions[pid + '-' + idx];
  if (!rec) continue;
  rec.conditions.en = [q[0]]; rec.clues.en = [q[3], rec.clues.en[1]];
  rec.sourceSHA256 = sha(JSON.stringify(q));
  if (pid === 'forcelaw' && idx === '1') {
    rec.clues.en = ["Before firing the gun and the bullet are at rest, so their total momentum is zero.", rec.clues.en[1]];
    rec.clues.hi = ["Firing se pehle gun aur bullet dono rest me hain, isliye unka total momentum zero hai.", rec.clues.hi[1]];
    rec.stemHi = 'Ek 5 kg ki gun smooth horizontal surface par free recoil kar sakti hai aur 0.02 kg ki bullet ko 500 m/s se right ki taraf fire karti hai. Gun ki recoil speed kitni hai?';
    rec.conditions.hi = [rec.stemHi];
  }
}
setBlk('pack-content', pc);
const newPcRaw = blkText('pack-content');

/* fingerprints, titles, pins */
const touched = (pid, kind, idx) => (kind === 'question' ? changed.q : kind === 'formula' ? changed.f : changed.s).has(pid + ':' + idx);
[rs.catalog, rs.manifest].forEach(b => {
  b.resources.forEach(r => {
    if (!r.packId || !['work', 'forcelaw'].includes(r.packId) || !touched(r.packId, r.kind, r.legacyIndex)) return;
    const c = contentOf(r.packId, r.kind, r.legacyIndex);
    r.contentFingerprint = sha(JSON.stringify(c));
    if ('title' in r) r.title = c[0];
  });
});
rs.baseline.resources.forEach(r => { if (r.packId && ['work', 'forcelaw'].includes(r.packId) && touched(r.packId, r.kind, r.legacyIndex)) r.fingerprint = digestOf(contentOf(r.packId, r.kind, r.legacyIndex)); });
rs.manifest.identityDigest = identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256 = sha(JSON.stringify(rs.catalog));
setBlk('review-source', rs);
const rp = blk('review-pins');
changed.q.forEach(k => { const [pid, idx] = k.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)];
  rp.pins['JEE SAATHI:' + pid + ':question:' + idx] = digestOf(q); if ((pid + '-' + idx) in rp.pins) rp.pins[pid + '-' + idx] = digestOf(q); });
changed.f.forEach(k => { const [pid, idx] = k.split(':'); rp.pins['JEE SAATHI:' + pid + ':formula:' + idx] = digestOf(packs.find(x => x.id === pid).formulas[Number(idx)]); });
changed.s.forEach(k => { const [pid, idx] = k.split(':'); rp.pins['JEE SAATHI:' + pid + ':page:' + idx] = digestOf(packs.find(x => x.id === pid).sections[Number(idx)]); });
setBlk('review-pins', rp);
const fp = blk('full-pins');
changed.q.forEach(k => {
  const [pid, idx] = k.split(':'); const q = packs.find(x => x.id === pid).questions[Number(idx)]; const rec = pc.questions[pid + '-' + idx];
  const pin = fp.pins['JEE SAATHI:' + pid + ':question:' + idx]; if (!pin) return;
  pin.stem = digestOf(q[0]); pin.options = digestOf(q[1]); pin.answer = digestOf(q[2]);
  pin.solutionEn = digestOf(q[4]); pin.solutionEnPack = digestOf(rec.solution.en);
  pin.stemHi = digestOf(rec.stemHi); pin.optionsHi = digestOf(rec.optionsHi);
  pin.cluesEn = digestOf(rec.clues.en); pin.cluesHi = digestOf(rec.clues.hi);
  pin.solutionHi = digestOf(rec.solution.hi); pin.conditionsEn = digestOf(rec.conditions.en);
  pin.conditionsHi = digestOf(rec.conditions.hi); pin.tags = digestOf(rec.tags); pin.level = digestOf(rec.level);
});
fp.digest = digestOf(fp.pins);
setBlk('full-pins', fp);
html = html.replace(/PACK_PIN='[0-9a-f]{64}'/, "PACK_PIN='" + sha(newPcRaw) + "'");
fs.writeFileSync(FILE, html);
console.log('A1-A5 applied to:', [...changed.q].join(', '), '| formulas:', [...changed.f].join(', '), '| pages:', [...changed.s].join(', '));
console.log('catalogSha256:', sha(JSON.stringify(rs.catalog)), '| identity:', rs.manifest.identityDigest);
