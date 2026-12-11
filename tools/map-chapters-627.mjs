/* Batch 627 — deterministic chapter mapping for General-tagged PYQ questions.
   No AI, no network. Rules live in tools/rules-627.json. */
import fs from 'fs'; import path from 'path';
const ROOT = process.argv[2] || process.cwd();
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/rules-627.json'), 'utf8')).rules;
const FILES = ['pyq2025.json', 'pyq2026.json', 'pyqadv2022.json', 'pyqadv2023.json', 'pyqadv2024.json', 'pyqadv2025.json'];
const isGeneral = c => !c || ['general', 'none'].includes(String(c).trim().toLowerCase());

const applied = [], review = [], leftovers = [];
let counts = {};

for (const f of FILES) {
  const p = path.join(ROOT, 'pyq', f);
  if (!fs.existsSync(p)) continue;
  const rows = JSON.parse(fs.readFileSync(p, 'utf8'));
  counts[f] = { total: rows.length, general: 0, mapped: 0 };
  rows.forEach((r, idx) => {
    if (!isGeneral(r.chap)) return;
    counts[f].general++;
    const subj = String(r.subj || '').trim();
    const text = [r.stem || '', ...(r.opts || []), r.topic || ''].join(' \n ');
    const fires = RULES.filter(rule => rule.subject === subj && rule.match.some(rx => new RegExp(rx, 'i').test(text)));
    const high = fires.filter(x => x.confidence === 'high');
    const uniq = [...new Set(high.map(x => x.chapter))];
    const rec = { file: f, index: idx, id: `${f}#${idx}`, shift: r.shift, n: r.n, subj, stem: String(r.stem || '').slice(0, 120) };
    if (uniq.length === 1) { applied.push({ ...rec, chapter: uniq[0], rule: high.find(x => x.chapter === uniq[0]).why, confidence: 'high' }); counts[f].mapped++; }
    else if (uniq.length > 1) review.push({ ...rec, reason: 'two rules conflict', proposed: uniq.join(' | '), rules: high.map(x => x.chapter + ':' + x.why) });
    else if (fires.length) review.push({ ...rec, reason: 'low-confidence rule only', proposed: fires.map(x => x.chapter).join(' | '), rules: fires.map(x => x.chapter + ':' + x.why) });
    else leftovers.push({ ...rec, reason: 'no rule fired' });
  });
}
fs.writeFileSync(path.join(ROOT, 'tools/applied-627.json'), JSON.stringify(applied, null, 1));
fs.writeFileSync(path.join(ROOT, 'tools/review-627.json'), JSON.stringify(review, null, 1));
fs.writeFileSync(path.join(ROOT, 'tools/leftovers-627.json'), JSON.stringify(leftovers, null, 1));
console.log('COUNTS ' + JSON.stringify(counts));
console.log(`applied ${applied.length} · review ${review.length} · leftovers ${leftovers.length}`);
const byCh = {};
applied.forEach(a => byCh[a.chapter] = (byCh[a.chapter] || 0) + 1);
console.log('CHAPTERS ' + JSON.stringify(byCh));
