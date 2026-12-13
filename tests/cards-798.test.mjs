/* BATCH 798, extended in BATCH 799 — no formula card may ship with an empty Condition, Unit or Example,
   no combining mark may sit on a whole word, no example may be a verbatim copy of its own formula, and
   every example must name at least one variable the formula uses.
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

/* ---- BATCH 799 A and B ---- */
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u03b1-\u03c9\u03c0]+/g, ' ').trim().split(/\s+/).filter(Boolean);
/* a variable worth checking is a capital Latin letter, a Greek letter, or a letter with a subscript;
   lowercase single letters are skipped because a, t, x, m are also English words and units */
const VAR = /(?<![A-Za-z])([A-Z][\u2080-\u2089]?|[\u0391-\u03a9\u03b1-\u03c9][\u2080-\u2089]?)(?![A-Za-z])/g;

const flagged = [];
for (const p of packs) {
  (p.formulas || []).forEach((f, n) => {
    const key = p.id + ':' + (n + 1);
    const formula = String(f[1] || '');
    const example = String(f[4] || '');
    const a = words(formula), b = words(example);
    if (a.length && b.length) {
      const setA = new Set(a);
      const shared = b.filter(w => setA.has(w)).length;
      const ratio = shared / b.length;
      if (a.join(' ') === b.join(' ') || ratio >= 0.9) {
        flagged.push({ card: key, kind: 'copy', text: p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): ' + Math.round(ratio * 100) + '% of the formula' });
      }
    }
    const fv = new Set(formula.match(VAR) || []);
    const ev = new Set(example.match(VAR) || []);
    if (fv.size && ![...fv].some(v => ev.has(v))) {
      flagged.push({ card: key, kind: 'no-variable', text: p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): none of [' + [...fv].slice(0, 6).join(' ') + ']' });
    }
  });
}

/* the cards written before this check existed are recorded, so the suite fails on a NEW regression and
   never on the recorded ones. The recorded list is for a later content batch. */
const basePath = path.join(ROOT, 'data', 'cards-798-baseline.json');
let baseFlags = [];
if (fs.existsSync(basePath)) baseFlags = JSON.parse(fs.readFileSync(basePath, 'utf8')).flags || [];
const baseSet = new Set(baseFlags.map(f => f.card + '|' + f.kind));
const fresh = flagged.filter(f => !baseSet.has(f.card + '|' + f.kind));
const copies = flagged.filter(f => f.kind === 'copy');
const noVar = flagged.filter(f => f.kind === 'no-variable');
const baseCopies = baseFlags.filter(f => f.kind === 'copy').length;
const baseNoVar = baseFlags.filter(f => f.kind === 'no-variable').length;

check(copies.length === baseCopies, 'no NEW example is a verbatim copy of its own formula',
  fresh.filter(f => f.kind === 'copy').slice(0, 5).map(f => f.text).join(' | '));
check(noVar.length === baseNoVar, 'no NEW example fails to name a variable from its formula',
  fresh.filter(f => f.kind === 'no-variable').slice(0, 5).map(f => f.text).join(' | '));
check(fresh.length === 0, 'no card is newly flagged beyond the recorded baseline',
  fresh.slice(0, 5).map(f => f.text).join(' | '));
console.log('      recorded before this batch: ' + baseFlags.length
  + ' (copies ' + baseCopies + ', no-variable ' + baseNoVar + ')');

/* ---- the cards this batch fixed stay fixed ---- */
const motion = packs.find(p => p.id === 'motion');
const avgSpeed = motion.formulas.find(f => /average speed/i.test(String(f[0])));
check(avgSpeed && !COMB.test(String(avgSpeed[1])), 'the average-speed card carries no stray overline',
  avgSpeed ? String(avgSpeed[1]) : 'card not found');

const ktg = packs.find(p => p.id === 'ktg');
const work = ktg.formulas[16];
check(/-\s?506|\u2212\s?506/.test(String(work[4])), 'the constant-pressure work example carries the expansion sign',
  String(work[4]));
const meanSpeed = ktg.formulas[18];
check(/v\(mean\)/.test(String(meanSpeed[4])), 'the mean-speed card gives the mean speed, not the rms',
  String(meanSpeed[4]));

console.log('      formula cards checked: ' + cards + ' across ' + packs.length + ' packs');
console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
