/* BATCH 802, precision fixed in BATCH 803 — every formula example's last stated unit must be compatible
   with the card's Unit field.

   803 me parser theek kiya: tail token ko tabhi unit maana jata hai jab wo jaana-mana unit symbol ho. Prose
   ("m an end", "halves the", "left", "g of", "N per", "n R T") ab unit nahi hai — aise example par "koi
   unit nahi likha" maan kar chhod diya jata hai, flag nahi.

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

const stripGloss = u => String(u || '').replace(/\s*\([^)]*\)/g, '').trim();
const WORDY = /^(no unit|same as .*|unit of .*|none|dimensionless|-|—)$/i;
const isRealUnit = u => {
  const t = stripGloss(u);
  if (!t || WORDY.test(t)) return false;
  return t.length <= 24;
};

/* every unit symbol the app actually uses, plus the equal-dimension forms.
   A tail token that is not in here is prose, and prose is not a unit. */
const KNOWN = new Set([
  'm', 'cm', 'mm', 'km', 'nm', 'µm', 'um', 'Å',
  's', 'ms', 'min', 'h', 'hr', 'day',
  'kg', 'g', 'mg', 'u', 'amu',
  'mol', 'mmol', 'L', 'mL', 'l', 'ml',
  'm/s', 'm s^-1', 'm s⁻¹', 'km/h', 'cm/s', 'm/s^2', 'm/s²', 'm s^-2', 'm s⁻²', 'rad/s', 'rad/s²',
  'N', 'kN', 'mN', 'J', 'kJ', 'MJ', 'mJ', 'eV', 'W', 'kW', 'MW', 'mW', 'Pa', 'kPa', 'MPa', 'bar', 'atm',
  'V', 'mV', 'kV', 'A', 'mA', 'Ω', 'ohm', 'Hz', 'kHz', 'MHz', 'C', 'µC', 'F', 'µF', 'T', 'Wb', 'H',
  'K', '°C', 'rad', '°', '%', 'mol/L', 'M', 'mol L^-1', 'mol L⁻¹', 'm³', 'm^3', 'm3', 'm³/s', 'm^3/s',
  'kg/m³', 'kg/m^3', 'm²', 'm^2', 'm2', 'cm²', 'N/m', 'N m', 'N·m', 'kg m/s', 'kg·m/s', 'N s', 'N·s',
  'J/K', 'J/mol', 'kJ/mol', 'J/(kg K)', 'J/kg', 'J s', 'J·s', 'N m²/kg²', 'N m^2/kg^2', 'V/m', 'C/m²',
  'mol⁻¹', 'L/mol', 's⁻¹', 's^-1', '1/s', 'per', 'unit', 'units'
]);

/* normalise a candidate token for the known-unit test: unify superscripts, drop spaces inside a compound */
const normTok = t => String(t || '')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
  .replace(/⁻/g, '-')
  .trim();

const isKnownUnit = t => {
  const n = normTok(t);
  if (KNOWN.has(n)) return true;
  /* allow a known symbol with an SI prefix: kN, mV, µC, kJ/mol */
  for (const k of KNOWN) {
    if (k.length >= 1 && n.length > k.length && n.endsWith(k)) {
      const head = n.slice(0, n.length - k.length);
      if (/^(k|m|µ|u|M|G|c|n|p|d|h|da)$/.test(head)) return true;
    }
  }
  /* allow a compound "A/B" where both sides are known */
  const sl = n.indexOf('/');
  if (sl > 0) {
    const a = n.slice(0, sl), b = n.slice(sl + 1);
    if (KNOWN.has(a) && KNOWN.has(b)) return true;
  }
  return false;
};

/* the trailing token after the last "=", "≈", "→" or "gives"; a prose tail is not a unit */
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
  const m = tail.match(/(-?\d[\d.,\s×^*\-]*)\s*([a-zA-Zµ%°ΩÅ][a-zA-Z0-9µ%°ΩÅ/^·\s\-⁻²³]*)$/);
  if (!m) return null;
  let unit = m[2].trim().replace(/\s+/g, ' ');
  if (!unit) return null;
  /* the whole token must be a known unit, otherwise it is prose and there is no stated unit */
  if (!isKnownUnit(unit)) return null;
  return unit;
}

const DIM = {
  'j': 'E', 'n m': 'E', 'n·m': 'E', 'kg m^2/s^2': 'E',
  'n': 'F', 'kg m/s^2': 'F', 'kg m s^-2': 'F',
  'w': 'P', 'j/s': 'P',
  'pa': 'PR', 'n/m^2': 'PR',
  'v': 'V', 'j/c': 'V',
  'hz': 'T-1', 's^-1': 'T-1', 's⁻¹': 'T-1',
  'm/s': 'L/T', 'm s^-1': 'L/T', 'm s⁻¹': 'L/T',
  'kg m/s': 'P2', 'kg·m/s': 'P2', 'n s': 'P2', 'n·s': 'P2',
  'n/m': 'ST', 'rad': 'R', 'rad/s': 'R/T', '%': '%'
};
const PREFIXES = ['k', 'm', 'µ', 'u', 'M', 'G', 'c', 'n', 'p', 'd'];
const SAME = { 'M': 'mol/l', 'min': 's', 'hr': 's', 'h': 's', 'km/h': 'm/s', 'cm': 'm', 'mm': 'm', 'km': 'm' };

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
    const nb = baseOf(t.slice(0, slash));
    if (nb) return { dim: nb.dim + '/' + t.slice(slash + 1).toLowerCase(), base: nb.base + '/' + t.slice(slash + 1).toLowerCase() };
  }
  return { dim: t.toLowerCase(), base: t.toLowerCase() };
}

function compatibleOne(cardUnit, exUnit) {
  const cu = stripGloss(cardUnit), eu = String(exUnit).trim();
  const cl = cu.toLowerCase(), el = eu.toLowerCase();
  if (SAME[cl] && SAME[cl] === SAME[el]) return true;
  if (SAME[el] && SAME[el] === SAME[cl]) return true;
  const a = baseOf(cu), b = baseOf(eu);
  if (a.base === b.base) return true;
  if (a.dim === b.dim) return true;
  return false;
}
/* a Unit field may list several units ("m, m/s²", "s and Hz"): the example may state any of them */
function compatible(cardUnit, exUnit) {
  if (!cardUnit || !exUnit) return true;
  const parts = stripGloss(cardUnit).split(/\s*(?:,|;|\band\b|\bor\b)\s*/).filter(Boolean);
  if (parts.length > 1) return parts.some(x => compatibleOne(x, exUnit));
  return compatibleOne(cardUnit, exUnit);
}

function unitFlags(list) {
  const out = [];
  for (const p of list) {
    (p.formulas || []).forEach((f, n) => {
      const unit = String(f[3] || '');
      if (!isRealUnit(unit)) return;
      const got = statedUnit(String(f[4] || ''));
      if (!got) return;
      if (!compatible(unit, got)) {
        out.push({ pack: p.id, n: n + 1, name: String(f[0] || ''), unit, got,
          text: p.id + ' card ' + (n + 1) + ' (' + (f[0] || '?') + '): Unit says "' + unit + '" but the example ends in "' + got + '"' });
      }
    });
  }
  return out;
}

/* ---- proof that the check bites ---- */
const fake = [{ id: 'zz-fake', formulas: [['Fake enthalpy card', 'ΔH = q/n', 'Ionic solid.', 'kJ/mol', 'Dissolving 5 g gives 2 kJ, so ΔH = +400 J/g.']] }];
const fakeFlags = unitFlags(fake);
check(fakeFlags.length === 1 && /J\/g/.test(fakeFlags[0].got),
  'the check bites: a fake card with a J/g example under a kJ/mol unit is flagged',
  JSON.stringify(fakeFlags[0] || {}));
const fakeOk = [{ id: 'zz-ok', formulas: [['Fake enthalpy card', 'ΔH = q/n', 'Ionic solid.', 'kJ/mol', 'Dissolving 5 g gives ΔH = +40 kJ/mol.']] }];
check(unitFlags(fakeOk).length === 0, 'the check passes a fake card whose example ends in the right unit');
const fakeProse = [{ id: 'zz-prose', formulas: [['Fake force card', 'F = qE', 'Any.', 'N', 'Doubling K halves the force.']] }];
check(unitFlags(fakeProse).length === 0, 'an example that ends in prose is not flagged: prose is not a unit');
const fakeNoUnit = [{ id: 'zz-none', formulas: [['Fake count card', 'n = m/M', 'Any.', 'mol', 'Moles = 6']] }];
check(unitFlags(fakeNoUnit).length === 0, 'an example that states no unit at all is not a flag');

/* ---- the real packs ---- */
const flagged = unitFlags(packs);
let checkedCards = 0;
for (const p of packs) for (const f of (p.formulas || [])) if (isRealUnit(String(f[3] || ''))) checkedCards++;

console.log('      cards with a real unit field: ' + checkedCards);
console.log('      flagged: ' + flagged.length);
for (const f of flagged) console.log('      FLAG ' + f.text);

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
