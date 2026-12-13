/* BATCH 802 — every formula example's last stated unit must be compatible with the card's Unit field.

   Rule (exactly as the brief states it):
     - only cards whose Unit field is a real unit are checked; wordy fields ("no unit", "same as data",
       "unit of the data", "same as a and b") are skipped
     - the example's unit is the trailing unit token after the last "=", "≈", "→" or "gives", with any
       explanation clause after a comma dropped
     - an example that states no unit at all is not a flag
     - compatible means the same unit, the same base with an SI prefix (J / kJ / MJ), or an equal
       dimension (J = N m = kg m²/s², W = J/s, N = kg m/s², Pa = N/m², V = J/C, Ω = V/A, Hz = s⁻¹,
       m/s = m s⁻¹); a prefix mismatch in magnitude is not a flag
     - incompatible is a flag

   The suite also proves the check bites: it injects a fake card in memory whose example says "J/g" while
   its Unit field says "kJ/mol", and asserts the check fails on it. No real pack is touched for that.

   node tests/cards-802.test.mjs <ROOT> [PAGE] [TAG] */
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

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/* strip a parenthetical gloss: "W (watt)" -> "W", "J (joule)" -> "J" */
const stripGloss = u => String(u || '').replace(/\s*\([^)]*\)/g, '').trim();

const WORDY = /^(no unit|same as .*|unit of .*|none|dimensionless|-|—)$/i;
const isRealUnit = u => {
  const t = stripGloss(u);
  if (!t || WORDY.test(t)) return false;
  return t.length <= 24;
};

/* the trailing unit token after the last "=", "≈", "→" or "gives", clause after a comma dropped */
function statedUnit(example) {
  const t = String(example || '');
  const marks = ['gives', '→', '≈', '='];
  let cut = -1;
  for (const m of marks) {
    const at = t.lastIndexOf(m);
    if (at > cut) cut = at;
  }
  if (cut < 0) return null;
  let tail = t.slice(cut + 1);
  const comma = tail.indexOf(',');
  if (comma >= 0) tail = tail.slice(0, comma);
  tail = tail.trim().replace(/\.$/, '');
  if (!tail) return null;
  const m = tail.match(/(-?\d[\d.,\s×^*\-]*)\s*([a-zµ%°Ω][a-z0-9µ%°Ω/^·\s\-]*)$/i);
  if (!m) return null;
  let unit = m[2].trim().replace(/\s+/g, ' ');
  if (!unit) return null;
  /* drop trailing prose words: "m/s downward" -> "m/s", "m from an end" -> "m" */
  unit = unit.split(' ').filter((w, i) => i === 0 || /[\/^0-9]/.test(w) || /^[a-zµ%°Ω]{1,3}$/i.test(w)).join(' ');
  if (!unit) return null;
  if (/^[a-z]{4,}$/.test(unit) && !/^(joule|newton|watt|pascal|volt|ohm|hertz|rad|mol|kg|amp|ampere)$/.test(unit)) return null;
  return unit;
}

const DIM = {
  'j': 'M L^2 T^-2', 'n m': 'M L^2 T^-2', 'kg m^2/s^2': 'M L^2 T^-2', 'kg m2/s2': 'M L^2 T^-2',
  'n': 'M L T^-2', 'kg m/s^2': 'M L T^-2', 'kg m s^-2': 'M L T^-2',
  'w': 'M L^2 T^-3', 'j/s': 'M L^2 T^-3',
  'pa': 'M L^-1 T^-2', 'n/m^2': 'M L^-1 T^-2',
  'v': 'M L^2 T^-3 A^-1', 'j/c': 'M L^2 T^-3 A^-1',
  'ohm': 'M L^2 T^-3 A^-2', 'Ω': 'M L^2 T^-3 A^-2', 'v/a': 'M L^2 T^-3 A^-2',
  'hz': 'T^-1', 's^-1': 'T^-1', '1/s': 'T^-1',
  'm/s': 'L T^-1', 'm s^-1': 'L T^-1',
  'kg m/s': 'M L T^-1', 'n s': 'M L T^-1',
  'n/m': 'M T^-2',
  'j/k': 'M L^2 T^-2 K^-1',
  'f': 'M^-1 L^-2 T^4 A^2',
  'c': 'T A',
  'rad': 'rad', 'rad/s': 'rad T^-1',
  '%': '%'
};
const PREFIXES = ['k', 'm', 'µ', 'u', 'M', 'G', 'c', 'n', 'p', 'd'];
/* units a textbook writes as a symbol of the same quantity */
const SAME = { 'm': 'mol/l', 'min': 's', 'hr': 's', 'h': 's', 'km/h': 'm/s' };

function baseOf(u) {
  const t = String(u || '').trim();
  if (DIM[t] || DIM[t.toLowerCase()]) return { dim: DIM[t] || DIM[t.toLowerCase()], base: t.toLowerCase() };
  for (const p of PREFIXES) {
    if (t.startsWith(p) && t.length > p.length) {
      const rest = t.slice(p.length).toLowerCase();
      if (DIM[rest]) return { dim: DIM[rest], base: rest };
    }
  }
  const slash = t.indexOf('/');
  if (slash > 0) {
    const num = t.slice(0, slash), den = t.slice(slash + 1);
    const nb = baseOf(num);
    if (nb) return { dim: nb.dim + ' / ' + den.toLowerCase(), base: nb.base + '/' + den.toLowerCase() };
  }
  return { dim: t.toLowerCase(), base: t.toLowerCase() };
}

function compatible(cardUnit, exUnit) {
  if (!cardUnit || !exUnit) return true;
  const cu = stripGloss(cardUnit), eu = String(exUnit).trim();
  const cl = cu.toLowerCase(), el = eu.toLowerCase();
  if (SAME[cl] && SAME[cl] === SAME[el]) return true;
  if (SAME[el] && SAME[el] === SAME[cl]) return true;
  const a = baseOf(cu), b = baseOf(eu);
  if (a.base === b.base) return true;
  if (a.dim === b.dim) return true;
  return false;
}

/* ---------------- the check, reusable so the fake cards can exercise it ---------------- */
function unitFlags(list) {
  const out = [];
  for (const p of list) {
    (p.formulas || []).forEach((f, n) => {
      const unit = String(f[3] || '');
      if (!isRealUnit(unit)) return;
      const ex = String(f[4] || '');
      const got = statedUnit(ex);
      if (!got) return;
      if (!compatible(unit, got)) {
        out.push({ pack: p.id, n: n + 1, name: String(f[0] || ''), unit, got,
          text: p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): Unit says "' + unit + '" but the example ends in "' + got + '"' });
      }
    });
  }
  return out;
}

/* ---- proof that the check bites, with fake cards built in memory ---- */
const fake = [{ id: 'zz-fake', formulas: [['Fake enthalpy card', 'ΔH = q/n', 'Ionic solid.', 'kJ/mol', 'Dissolving 5 g gives 2 kJ, so ΔH = +400 J/g.']] }];
const fakeFlags = unitFlags(fake);
check(fakeFlags.length === 1 && /J\/g/.test(fakeFlags[0].got),
  'the check bites: a fake card with a J/g example under a kJ/mol unit is flagged',
  JSON.stringify(fakeFlags[0] || {}));
const fakeOk = [{ id: 'zz-ok', formulas: [['Fake enthalpy card', 'ΔH = q/n', 'Ionic solid.', 'kJ/mol', 'Dissolving 5 g gives ΔH = +40 kJ/mol.']] }];
check(unitFlags(fakeOk).length === 0, 'the check passes a fake card whose example ends in the right unit');
const fakeNoUnit = [{ id: 'zz-none', formulas: [['Fake count card', 'n = m/M', 'Any.', 'mol', 'Moles = 6']] }];
check(unitFlags(fakeNoUnit).length === 0, 'an example that states no unit at all is not a flag');

/* ---- the real packs ---- */
const flagged = unitFlags(packs);
let checkedCards = 0;
for (const p of packs) for (const f of (p.formulas || [])) if (isRealUnit(String(f[3] || ''))) checkedCards++;

console.log('      cards with a real unit field: ' + checkedCards);
console.log('      flagged: ' + flagged.length);
for (const f of flagged.slice(0, 20)) console.log('      FLAG ' + f.text);

const basePath = path.join(ROOT, 'data', 'cards-802-baseline.json');
let baseFlags = [];
if (fs.existsSync(basePath)) baseFlags = JSON.parse(fs.readFileSync(basePath, 'utf8')).flags || [];
const baseSet = new Set(baseFlags.map(f => f.card));
const fresh = flagged.filter(f => !baseSet.has(f.pack + ':' + f.n));

check(fresh.length === 0, 'no example states a unit incompatible with its card, beyond the recorded baseline',
  fresh.slice(0, 8).map(f => f.text).join(' | '));
console.log('      baseline: ' + baseFlags.length);

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
