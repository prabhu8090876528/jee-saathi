/* Batch 533 — byte-identity proof: compare the shipped candidate.html with the same file after the
 * integration script runs, and assert every existing piece of content is untouched.
 * node tests/byte-identity-533.mjs <old.html> <new.html>
 */
import fs from 'fs';
const [oldFile, newFile] = process.argv.slice(2);
const oldH = fs.readFileSync(oldFile, 'utf8');
const newH = fs.readFileSync(newFile, 'utf8');
const block = (h, id) => JSON.parse(h.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1]);
const packs = (h) => { const i = h.indexOf('const PACKS = ['); const st = h.indexOf('[', i); let d = 0, en = -1; for (let k = st; k < h.length; k++) { if (h[k] === '[') d++; else if (h[k] === ']') { d--; if (d === 0) { en = k + 1; break; } } } return JSON.parse(h.slice(st, en)); };

const a = { pc: block(oldH, 'pack-content'), pil: block(oldH, 'pilot-content'), rs: block(oldH, 'review-source'), rp: block(oldH, 'review-pins'), fp: block(oldH, 'full-pins'), packs: packs(oldH) };
const b = { pc: block(newH, 'pack-content'), pil: block(newH, 'pilot-content'), rs: block(newH, 'review-source'), rp: block(newH, 'review-pins'), fp: block(newH, 'full-pins'), packs: packs(newH) };

const rows = [];
const ok = (n, p, d) => { rows.push(p); console.log((p ? 'PASS  ' : 'FAIL  ') + n + (d ? ' :: ' + d : '')); };

/* the 252 existing pack-content question records */
const oldQ = Object.keys(a.pc.questions);
const changedQ = oldQ.filter(id => JSON.stringify(a.pc.questions[id]) !== JSON.stringify(b.pc.questions[id]));
ok('all ' + oldQ.length + ' existing pack-content question records are byte-identical', changedQ.length === 0, changedQ.slice(0, 3).join(','));
const newQ = Object.keys(b.pc.questions).filter(id => !a.pc.questions[id]);
ok('the only new pack-content records are the 23 forcelaw ones', newQ.length === 23 && newQ.every(id => id.startsWith('forcelaw-')), newQ.slice(0, 3).join(','));

/* the existing packs in pack-content */
const changedPacks = Object.keys(a.pc.packs).filter(id => JSON.stringify(a.pc.packs[id]) !== JSON.stringify(b.pc.packs[id]));
ok('every existing pack-content pack row is identical', changedPacks.length === 0, changedPacks.join(','));

/* the pilot block: untouched */
ok('the pilot-content block is byte-identical', JSON.stringify(a.pil) === JSON.stringify(b.pil), '');

/* the 696 existing manifest rows */
const oldRes = a.rs.manifest.resources;
const byId = new Map(b.rs.manifest.resources.map(r => [r.id, r]));
const changedRes = oldRes.filter(r => JSON.stringify(byId.get(r.id)) !== JSON.stringify(r));
ok('all ' + oldRes.length + ' existing manifest resource rows are byte-identical', changedRes.length === 0, changedRes.slice(0, 3).map(r => r.id).join(','));
const addedRes = b.rs.manifest.resources.filter(r => !oldRes.some(o => o.id === r.id));
ok('the only new manifest rows belong to forcelaw', addedRes.length === 53 && addedRes.every(r => r.packId === 'forcelaw'), addedRes.length + ' rows');

/* review-pins: untouched */
const oldRp = a.rp.pins, newRp = b.rp.pins;
const changedRp = Object.keys(oldRp).filter(k => newRp[k] !== oldRp[k]);
ok('every one of the ' + Object.keys(oldRp).length + ' existing review-pins is identical', changedRp.length === 0, changedRp.slice(0, 3).join(','));
const addedRp = Object.keys(newRp).filter(k => !(k in oldRp));
ok('the only new review-pins belong to forcelaw', addedRp.length > 0 && addedRp.every(k => k.indexOf('forcelaw') >= 0), addedRp.length + ' added');

/* full-pins: existing identical, only forcelaw added */
const oldFp = a.fp.pins, newFp = b.fp.pins;
const changedFp = Object.keys(oldFp).filter(k => JSON.stringify(oldFp[k]) !== JSON.stringify(newFp[k]));
ok('every existing full-pin is identical', changedFp.length === 0, changedFp.slice(0, 3).join(','));
const addedFp = Object.keys(newFp).filter(k => !oldFp[k]);
ok('the only new full-pins are the 23 forcelaw ones', addedFp.length === 23 && addedFp.every(k => k.includes(':forcelaw:')), addedFp.length + ' pins');

/* the existing PACKS entries */
const oldPacks = a.packs;
const changedPackEntries = oldPacks.filter(p => JSON.stringify(b.packs.find(x => x.id === p.id)) !== JSON.stringify(p));
ok('every existing PACKS entry is identical', changedPackEntries.length === 0, changedPackEntries.map(p => p.id).join(','));
ok('exactly one pack was added', b.packs.length === oldPacks.length + 1, oldPacks.length + ' -> ' + b.packs.length);

const fails = rows.filter(x => !x).length;
console.log('\nTOTAL ' + rows.length + '  PASS ' + (rows.length - fails) + '  FAIL ' + fails);
process.exit(fails ? 1 : 0);
