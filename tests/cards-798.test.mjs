/* BATCH 798, extended in BATCH 799, precision fixed in BATCH 800 — no formula card may ship with an
   empty Condition, Unit or Example; no combining mark may sit on a whole word; no example may repeat its
   own formula verbatim; and an example that carries no number at all must still name a symbol the formula
   uses.

   800 me dono naye checks ki precision theek ki:
     - copy check sirf tab fail karta hai jab example formula ka hi text ho (normalise karke barabar). Ek
       chhote formula par asli worked use (jaise "i³ = −i" for "i² = −1") ab pass hota hai.
     - variable check sirf tab chalta hai jab formula kam se kam teen maths naam de AUR example me koi
       number na ho — kyunki numbers se substitute karna bhi asli worked use hai. Naam me Greek, underscore
       wale, subscript wale aur single capital letters aate hain (v_AB, V₁, ΔH, i, ω).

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

const flat = s => String(s || '').toLowerCase()
  .replace(/[\u2080-\u2089]/g, m => String(m.charCodeAt(0) - 0x2080))
  .replace(/\s+/g, ' ').trim();
const hasNumber = s => /[0-9]/.test(flat(s));

/* a symbol is a maths name, not a word: a Greek letter, a letter with an underscore or a subscript, or a
   single capital Latin letter standing alone. Ordinary words are never symbols. */
function symbolsOf(s) {
  const out = new Set();
  for (const m of String(s || '').matchAll(/[\u0391-\u03c9][A-Za-z0-9\u2080-\u2089]*|[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9]+|[A-Za-z][\u2080-\u2089]+|[A-Z](?![A-Za-z])/g)) {
    out.add(m[0]);
  }
  return out;
}

const flagged = [];
for (const p of packs) {
  (p.formulas || []).forEach((f, n) => {
    const key = p.id + ':' + (n + 1);
    const formula = String(f[1] || '');
    const example = String(f[4] || '');

    /* A: only an exact repeat of the formula is a copy */
    if (formula.trim() && flat(formula) === flat(example)) {
      flagged.push({ card: key, kind: 'copy', text: p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): the example repeats the formula verbatim' });
    }

    /* B: a numberless example must still name a symbol the formula uses */
    const fsym = [...symbolsOf(formula)];
    if (fsym.length >= 3 && !hasNumber(example)) {
      const esym = symbolsOf(example);
      const flatEx = flat(example);
      const hit = fsym.some(s => esym.has(s) || flatEx.includes(flat(s)));
      if (!hit) {
        flagged.push({ card: key, kind: 'no-variable', text: p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): none of [' + fsym.slice(0, 6).join(' ') + ']' });
      }
    }
  });
}

const basePath = path.join(ROOT, 'data', 'cards-798-baseline.json');
let baseFlags = [];
if (fs.existsSync(basePath)) baseFlags = JSON.parse(fs.readFileSync(basePath, 'utf8')).flags || [];
const baseSet = new Set(baseFlags.map(f => f.card + '|' + f.kind));
const fresh = flagged.filter(f => !baseSet.has(f.card + '|' + f.kind));
const copies = flagged.filter(f => f.kind === 'copy');
const noVar = flagged.filter(f => f.kind === 'no-variable');
const baseCopies = baseFlags.filter(f => f.kind === 'copy').length;
const baseNoVar = baseFlags.filter(f => f.kind === 'no-variable').length;

check(copies.length === baseCopies, 'no NEW example repeats its own formula verbatim',
  fresh.filter(f => f.kind === 'copy').slice(0, 5).map(f => f.text).join(' | '));
check(noVar.length === baseNoVar, 'no NEW numberless example fails to name a symbol from its formula',
  fresh.filter(f => f.kind === 'no-variable').slice(0, 5).map(f => f.text).join(' | '));
check(fresh.length === 0, 'no card is newly flagged beyond the recorded baseline',
  fresh.slice(0, 5).map(f => f.text).join(' | '));
console.log('      baseline: ' + baseFlags.length + ' (copies ' + baseCopies + ', no-variable ' + baseNoVar + ')');
console.log('      live flags: ' + flagged.length + ' (copies ' + copies.length + ', no-variable ' + noVar.length + ')');

/* ---- the cards fixed in 798, 799 and 800 stay fixed ---- */
const motion = packs.find(p => p.id === 'motion');
const avgSpeed = motion.formulas.find(f => /average speed/i.test(String(f[0])));
check(avgSpeed && !COMB.test(String(avgSpeed[1])), 'the average-speed card carries no stray overline',
  avgSpeed ? String(avgSpeed[1]) : 'card not found');

const ktg = packs.find(p => p.id === 'ktg');
check(/-\s?506|\u2212\s?506/.test(String(ktg.formulas[16][4])), 'the constant-pressure work example carries the expansion sign',
  String(ktg.formulas[16][4]));
check(/v\(mean\)/.test(String(ktg.formulas[18][4])), 'the mean-speed card gives the mean speed, not the rms',
  String(ktg.formulas[18][4]));

const integrals = packs.find(p => p.id === 'integrals');
const expCard = integrals.formulas[2];
check(flat(expCard[1]) !== flat(expCard[4]), 'the exponential-integral card no longer repeats its formula',
  String(expCard[4]));
check(hasNumber(expCard[4]), 'the exponential-integral example carries real numbers', String(expCard[4]));

console.log('      formula cards checked: ' + cards + ' across ' + packs.length + ' packs');
console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
