/* BATCH 798 — no formula card may ship with an empty Condition, Unit or Example, and no combining mark
   may sit on a whole word instead of a single variable.
   node tests/cards-798.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';

let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const start = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packs = JSON.parse((() => {
  let d = 0, inS = false, es = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return html.slice(start, k + 1); }
  }
  throw new Error('PACKS not parsed');
})());

const COMB = /[\u0300-\u036f\u20d0-\u20ff]/;
/* only lowercase letters count towards "a word": a capital Greek prefix like the delta in Δr⃗ marks one
   vector quantity, not a word, so Δr⃗ stays legal while speed̄ does not */
const LETTER = /[a-z\u03b1-\u03c9]/;

/* ---- empty fields ---- */
const empty = [];
let cards = 0;
for (const p of packs) {
  (p.formulas || []).forEach((f, n) => {
    cards++;
    const field = (idx, name) => {
      const raw = f.length > idx ? f[idx] : '';
      const v = String(raw === undefined || raw === null ? '' : raw).trim();
      if (!v) empty.push(p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): empty ' + name);
    };
    field(2, 'Condition');
    field(3, 'Unit');
    field(4, 'Example');
  });
}
check(empty.length === 0, 'no formula card has an empty Condition, Unit or Example',
  empty.slice(0, 6).join(' | '));

/* ---- combining marks on a whole word ---- */
const marked = [];
for (const p of packs) {
  (p.formulas || []).forEach((f, n) => {
    f.forEach((v, fi) => {
      const t = String(v === undefined || v === null ? '' : v);
      for (let j = 0; j < t.length; j++) {
        if (!COMB.test(t[j])) continue;
        let k = j - 1, letters = 0;
        while (k >= 0 && (LETTER.test(t[k]) || COMB.test(t[k]))) {
          if (!COMB.test(t[k])) letters++;
          k--;
        }
        if (letters >= 2) {
          marked.push(p.id + ' card ' + (n + 1) + ' field ' + fi + ': ' + JSON.stringify(t.slice(0, 40)));
          break;
        }
      }
    });
  });
}
check(marked.length === 0, 'no combining mark sits on a whole word', marked.slice(0, 6).join(' | '));

/* ---- the two cards this batch fixed stay fixed ---- */
const motion = packs.find(p => p.id === 'motion');
const avgSpeed = motion.formulas.find(f => /average speed/i.test(String(f[0])));
check(avgSpeed && !COMB.test(String(avgSpeed[1])), 'the average-speed card carries no stray overline',
  avgSpeed ? String(avgSpeed[1]) : 'card not found');
check(avgSpeed && /average speed/i.test(String(avgSpeed[1])), 'the average-speed formula names the quantity in words',
  avgSpeed ? String(avgSpeed[1]) : 'card not found');

console.log('      formula cards checked: ' + cards + ' across ' + packs.length + ' packs');
console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
