/* Batch 543 — heuristic: clue tier 2 must not hand over the key. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.C543_ROOT || path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const pc = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const packs = (() => { const i = html.indexOf('const PACKS = ['); const st = html.indexOf('[', i); let d = 0, en = -1, inStr = false, esc = false; for (let k = st; k < html.length; k++) { const ch = html[k]; if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') { inStr = true; continue; } if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } } } return JSON.parse(html.slice(st, en)); })();
const un = packs.find(p => p.id === 'units');
const results = [];
const ok = (n, p, d) => { results.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const we = packs.find(p => p.id === 'worken');
const ids = un.questions.map((q, i) => 'units-' + i);
const leaks = [];
ids.forEach((id, i) => {
  const key = String(un.questions[i][1][un.questions[i][2]]).trim();
  ['en', 'hi'].forEach(l => {
    const t2 = pc.questions[id].clues[l][1] || '';
    /* whole-token match, so the digit 3 inside 0.00230 is not a leak */
    const re = new RegExp('(^|[^0-9A-Za-z])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^0-9A-Za-z])');
    if (re.test(t2)) leaks.push(id + '.' + l + ' → ' + key);
  });
});
ok('no clue tier 2 contains the key option text', leaks.length === 0, leaks.slice(0, 3).join(', ') || `${ids.length * 2} clues checked`);
const same = ids.filter(id => pc.questions[id].clues.en[1] === pc.questions[id].solution.en);
ok('no clue tier 2 is a copy of the solution', same.length === 0, same.slice(0, 3).join(',') || 'none');
const frag = [];
ids.forEach(id => { ['en', 'hi'].forEach(l => pc.questions[id].clues[l].forEach(t => { if (!/[.?!]$/.test(String(t).trim())) frag.push(id + '.' + l); })); });
ok('every clue is a complete sentence', frag.length === 0, frag.slice(0, 3).join(',') || 'none');
const tiers = ids.filter(id => pc.questions[id].clues.en.length === 2 && pc.questions[id].clues.hi.length === 2);
ok('every record has exactly two tiers in both languages', tiers.length === ids.length, `${tiers.length} of ${ids.length}`);
/* heuristic: the Hinglish tiers must carry the same numbers and symbols as the English tiers */
const misaligned = [];
we.questions.forEach((q, i) => {
  const id = 'worken-' + i;
  const en = pc.questions[id].clues.en, hi = pc.questions[id].clues.hi;
  const nums = t => (String(t).match(/[0-9]+(?:\.[0-9]+)?/g) || []).join(',');
  [0, 1].forEach(t => { if (nums(en[t]) !== nums(hi[t])) misaligned.push(id + ' tier ' + (t + 1)); });
});
ok('worken Hinglish tiers carry the same numbers as their English tiers', misaligned.length === 0, misaligned.slice(0, 4).join(', ') || `${we.questions.length} records checked`);
const fails = results.filter(x => !x).length;
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails}  FAIL ${fails}`);
process.exit(fails ? 1 : 0);
