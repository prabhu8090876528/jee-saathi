/* Batch 565 — 0c: known-list parity test. Passes only while the mismatches are exactly these five. */
import fs from 'fs';
const KNOWN = ['forcelaw-1', 'forcelaw-7', 'forcelaw-9', 'rotext-6', 'grav-13'].sort();
const FILE = process.argv[2] || '/scratch/work/treeH0/candidate.html';
const h = fs.readFileSync(FILE, 'utf8');
const pc = JSON.parse(h.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const pi = h.indexOf('const PACKS = [');
const st = h.indexOf('[', pi);
let d = 0, en = -1, inStr = false, esc = false;
for (let k = st; k < h.length; k++) {
  const ch = h[k];
  if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') { inStr = true; continue; }
  if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } }
}
const packs = JSON.parse(h.slice(st, en));
const bad = [];
let checked = 0;
for (const p of packs) {
  p.questions.forEach((q, idx) => {
    const rec = pc.questions[p.id + '-' + idx];
    if (!rec) return;
    checked++;
    if (q[3] !== rec.clues.en[0]) bad.push(p.id + '-' + idx);
  });
}
bad.sort();
const same = bad.length === KNOWN.length && bad.every((x, i) => x === KNOWN[i]);
const newOnes = bad.filter(x => KNOWN.indexOf(x) < 0);
const gone = KNOWN.filter(x => bad.indexOf(x) < 0);
console.log(`checked ${checked} question hints across ${packs.length} packs`);
console.log(`mismatches now: ${bad.length ? bad.join(', ') : 'none'}`);
if (newOnes.length) console.log(`NEW mismatches not on the known list: ${newOnes.join(', ')}`);
if (gone.length) console.log(`known mismatches that are no longer present: ${gone.join(', ')}`);
console.log(`\nTOTAL 1  PASS ${same ? 1 : 0}  FAIL ${same ? 0 : 1}`);
process.exit(same ? 0 : 1);
