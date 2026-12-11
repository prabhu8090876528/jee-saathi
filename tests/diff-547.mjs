/* Batch 547 — full block diff against 546: list every changed or added block by name. */
import fs from 'fs';
const load = (f) => {
  const h = fs.readFileSync(f, 'utf8');
  const blk = id => JSON.parse(h.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1]);
  const i = h.indexOf('const PACKS = ['); const st = h.indexOf('[', i); let d = 0, en = -1;
  for (let k = st; k < h.length; k++) { if (h[k] === '[') d++; else if (h[k] === ']') { d--; if (d === 0) { en = k + 1; break; } } }
  return { pc: blk('pack-content'), rs: blk('review-source'), rp: blk('review-pins'), fp: blk('full-pins'), packs: JSON.parse(h.slice(st, en)) };
};
const a = load(process.argv[2]), b = load(process.argv[3]);
const out = [];
const ids = new Set([...Object.keys(a.pc.questions), ...Object.keys(b.pc.questions)]);
ids.forEach(id => { if (JSON.stringify(a.pc.questions[id]) !== JSON.stringify(b.pc.questions[id])) out.push('pack-content record ' + id); });
a.packs.forEach(p => { if (JSON.stringify(b.packs.find(x => x.id === p.id)) !== JSON.stringify(p)) out.push('PACKS entry ' + p.id); });
a.rs.manifest.resources.forEach(r => { const n = b.rs.manifest.resources.find(x => x.id === r.id); if (!n || JSON.stringify(n) !== JSON.stringify(r)) out.push('manifest resource ' + r.id); });
a.rs.catalog.resources.forEach(r => { const n = b.rs.catalog.resources.find(x => x.id === r.id); if (!n || JSON.stringify(n) !== JSON.stringify(r)) out.push('catalog resource ' + r.id); });
Object.keys(a.rp.pins).forEach(k => { if (a.rp.pins[k] !== b.rp.pins[k]) out.push('review-pin ' + k); });
Object.keys(a.fp.pins).forEach(k => { if (JSON.stringify(a.fp.pins[k]) !== JSON.stringify(b.fp.pins[k])) out.push('full-pin ' + k); });
console.log(out.join('\n'));
console.log('\nCHANGED BLOCKS: ' + out.length);
/* the negative proof: every resource not listed is identical */
const changed = new Set(out.filter(l => l.startsWith('manifest resource ')).map(l => l.replace('manifest resource ', '')));
let same = 0;
a.rs.manifest.resources.forEach(r => { if (!changed.has(r.id) && JSON.stringify(r) === JSON.stringify(b.rs.manifest.resources.find(x => x.id === r.id))) same++; });
console.log('UNCHANGED manifest resources: ' + same + ' of ' + a.rs.manifest.resources.length);
const chq = new Set(out.filter(l => l.startsWith('pack-content record ')).map(l => l.replace('pack-content record ', '')));
let sameQ = 0;
Object.keys(a.pc.questions).forEach(k => { if (!chq.has(k) && JSON.stringify(a.pc.questions[k]) === JSON.stringify(b.pc.questions[k])) sameQ++; });
console.log('UNCHANGED pack-content records: ' + sameQ + ' of ' + Object.keys(a.pc.questions).length);
let sameP = 0;
a.packs.forEach(p => { const n = b.packs.find(x => x.id === p.id); if (JSON.stringify(n) === JSON.stringify(p)) sameP++; });
console.log('UNCHANGED PACKS entries: ' + sameP + ' of ' + a.packs.length);
