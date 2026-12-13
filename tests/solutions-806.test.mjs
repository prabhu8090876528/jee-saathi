/* BATCH 806 — the same unit discipline, now on all 1,609 question solutions.

   Rule (exactly the brief's):
     - the option unit is the last known unit token inside the correct option (q[2] in q[1])
     - the solution unit is the last known unit token anywhere in the solution text — NOT a trailing token,
       because a solution usually ends in prose ("... so 1 mol remains")
     - if either side has no known unit, skip the question (not a flag)
     - the two must be the same quantity: same unit, an SI-prefixed form (J / kJ), or equal dimension
       (J = N m, m/s = m s⁻¹, M = mol/L, cm = m); the cards-802 compatible() is reused
     - incompatible is a flag; a genuinely correct card goes into data/cards-806-baseline.json with its own
       reason, and the same reason guard as cards-802 applies

   The suite proves the check bites: a fake question whose correct option is "24 J" and whose solution ends
   "= 24 W" is flagged. No real data is touched for that.

   node tests/solutions-806.test.mjs <ROOT> [PAGE] [TAG] */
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

/* the same known-unit set the cards check uses */
const KNOWN = new Set([
  'm', 'cm', 'mm', 'km', 'nm', 'µm', 'um', 'Å',
  's', 'ms', 'µs', 'ns', 'min', 'h', 'hr', 'day',
  'kg', 'g', 'mg', 'u', 'amu',
  'mol', 'mmol', 'L', 'mL', 'l', 'ml',
  'm/s', 'm s^-1', 'm s⁻¹', 'km/h', 'cm/s', 'm/s^2', 'm/s²', 'm s^-2', 'm s⁻²', 'rad/s', 'rad/s²',
  'N', 'kN', 'mN', 'J', 'kJ', 'MJ', 'mJ', 'eV', 'W', 'kW', 'MW', 'mW', 'Pa', 'kPa', 'MPa', 'bar', 'atm',
  'V', 'mV', 'kV', 'A', 'mA', 'Ω', 'ohm', 'Hz', 'kHz', 'MHz', 'C', 'µC', 'F', 'µF', 'T', 'Wb', 'H',
  'K', '°C', 'rad', '°', 'degrees', '%', 'mol/L', 'M', 'mol L^-1', 'mol L⁻¹', 'm³', 'm^3', 'm3', 'm³/s', 'm^3/s',
  'kg/m³', 'kg/m^3', 'm²', 'm^2', 'm2', 'cm²', 'N/m', 'N m', 'N·m', 'kg m/s', 'kg·m/s', 'N s', 'N·s',
  'J/K', 'J/mol', 'kJ/mol', 'J/(kg K)', 'J/kg', 'J s', 'J·s', 'N m²/kg²', 'N m^2/kg^2', 'V/m', 'C/m²',
  'mol⁻¹', 'L/mol', 's⁻¹', 's^-1', '1/s', 'mol/kg', 'g/mol', 'kg/mol'
]);

const normTok = t => String(t || '')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
  .replace(/⁻/g, '-')
  .trim();

const isKnownUnit = t => {
  const n = normTok(t);
  if (KNOWN.has(n)) return true;
  for (const k of KNOWN) {
    if (k.length >= 1 && n.length > k.length && n.endsWith(k)) {
      const head = n.slice(0, n.length - k.length);
      if (/^(k|m|µ|u|M|G|c|n|p|d|h|da)$/.test(head)) return true;
    }
  }
  const sl = n.indexOf('/');
  if (sl > 0) {
    const a = n.slice(0, sl), b = n.slice(sl + 1);
    if (KNOWN.has(a) && KNOWN.has(b)) return true;
  }
  return false;
};

/* every known unit token in a text, in order, with its position */
function unitTokens(text) {
  const out = [];
  const t = String(text || '');
  const re = /(-?\d[\d.,\s×^*\-]*)\s*([a-zA-Zµ%°ΩÅ][a-zA-Z0-9µ%°ΩÅ/^·\-⁻²³]*)/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    const unit = m[2].trim().replace(/\s+/g, ' ');
    if (unit && isKnownUnit(unit)) out.push({ at: m.index, unit });
  }
  return out;
}
/* a bare symbol with no number in front, e.g. "in M" or "the unit mol/L" */
function bareTokens(text) {
  const out = [];
  const t = String(text || '');
  for (const m of t.matchAll(/[A-Za-zµ%°ΩÅ][A-Za-z0-9µ%°ΩÅ/^·\-⁻²³]*/g)) {
    if (isKnownUnit(m[0])) out.push({ at: m.index, unit: m[0] });
  }
  return out;
}

/* the last known unit in a text: a numbered token if there is one, else a bare symbol */
function lastUnit(text) {
  const withNum = unitTokens(text);
  if (withNum.length) return withNum[withNum.length - 1].unit;
  return null;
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
const SAME = { 'M': 'mol/l', 'min': 's', 'hr': 's', 'h': 's', 'km/h': 'm/s', 'cm': 'm', 'mm': 'm', 'km': 'm', 'degrees': '°', 'ms': 's', 'µs': 's', 'ns': 's' };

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

function compatible(a, b) {
  if (!a || !b) return true;
  const al = a.toLowerCase(), bl = b.toLowerCase();
  if (SAME[a] && SAME[a] === SAME[b]) return true;
  if (SAME[b] && SAME[b] === SAME[a]) return true;
  const x = baseOf(a), y = baseOf(b);
  if (x.base === y.base) return true;
  if (x.dim === y.dim) return true;
  return false;
}

/* ---------------- the check ---------------- */
function solutionFlags(list) {
  const out = [];
  for (const p of list) {
    (p.questions || []).forEach((q, n) => {
      const opts = q[1] || [];
      const key = q[2];
      const right = String(opts[key] === undefined ? '' : opts[key]);
      const solution = String(q[3] || '') + ' ' + String(q[4] || '');
      const optUnit = lastUnit(right);
      const solUnit = lastUnit(solution);
      if (!optUnit || !solUnit) return;              /* either side silent: not a flag */
      if (!compatible(optUnit, solUnit)) {
        out.push({ pack: p.id, n: n + 1, optUnit, solUnit, right,
          text: p.id + ' Q' + (n + 1) + ' (' + String(q[0] || '').slice(0, 48) + '): the correct option "' + right +
            '" carries ' + optUnit + ' but the solution ends on ' + solUnit });
      }
    });
  }
  return out;
}

/* ---- proof that the check bites ---- */
const fake = [{ id: 'zz-fake', questions: [['A fake work question', ['24 J', '24 W', '24 N', '24 Pa'], 0,
  'Work is force times distance.', 'W = F d = 6 × 4 = 24 W.']] }];
const fakeFlags = solutionFlags(fake);
check(fakeFlags.length === 1 && fakeFlags[0].optUnit === 'J' && fakeFlags[0].solUnit === 'W',
  'the check bites: a fake question whose correct option is 24 J and whose solution ends 24 W is flagged',
  JSON.stringify(fakeFlags[0] || {}));
const fakeOk = [{ id: 'zz-ok', questions: [['A fake work question', ['24 J', '24 W', '24 N', '24 Pa'], 0,
  'Work is force times distance.', 'W = F d = 6 × 4 = 24 J.']] }];
check(solutionFlags(fakeOk).length === 0, 'the check passes a fake question whose units agree');
const fakeSilent = [{ id: 'zz-silent', questions: [['A fake count question', ['2', '3', '4', '5'], 0,
  'Divide the mass by the molar mass.', 'The answer is 2.']] }];
check(solutionFlags(fakeSilent).length === 0, 'a question with no unit on either side is not a flag');
/* a chemical symbol is not a unit: "Mg has 3s2 filled" must not read as seconds */
const fakeChem = [{ id: 'zz-chem', questions: [['A fake orbital question', ['3s', '3p', '4s', '4p'], 0,
  'Count the electrons.', 'Mg has 3s2 filled.']] }];
check(solutionFlags(fakeChem).length === 0, 'a chemical symbol in the solution is not read as a unit');

/* ---- the real questions ---- */
const flagged = solutionFlags(packs);
let qs = 0;
for (const p of packs) qs += (p.questions || []).length;

console.log('      questions checked: ' + qs + ' across ' + packs.length + ' packs');
console.log('      flagged: ' + flagged.length);
for (const f of flagged) console.log('      FLAG ' + f.text);

const basePath = path.join(ROOT, 'data', 'cards-806-baseline.json');
let baseFlags = [];
if (fs.existsSync(basePath)) baseFlags = JSON.parse(fs.readFileSync(basePath, 'utf8')).flags || [];
const baseSet = new Set(baseFlags.map(f => f.card));
const fresh = flagged.filter(f => !baseSet.has(f.pack + ':' + f.n));

check(fresh.length === 0, 'no solution states a unit incompatible with its correct option, beyond the recorded baseline',
  fresh.slice(0, 8).map(f => f.text).join(' | '));
console.log('      baseline: ' + baseFlags.length);

/* ---- the same reason guard as cards-802 ---- */
function reasonGuard(list, flags) {
  const bad = [];
  for (const f of flags) {
    const p = list.find(x => x.id === f.pack);
    if (!p) { bad.push(f.card + ': pack not found'); continue; }
    const q = (p.questions || [])[f.n - 1];
    if (!q) { bad.push(f.card + ': question not found'); continue; }
    const opt = String(f.optUnit || ''), sol = String(f.solUnit || '');
    const reason = String(f.reason || '').toLowerCase();
    if (!opt || !reason.includes(opt.toLowerCase()) || !sol || !reason.includes(sol.toLowerCase())) {
      bad.push(f.card + ': reason does not name the option unit "' + opt + '" and the solution unit "' + sol + '"');
    }
  }
  return bad;
}
const fakeGuardPack = [{ id: 'zz-g', questions: [['Fake', ['24 J'], 0, 'r', 's = 24 W']] }];
const fakeGuardFlag = [{ pack: 'zz-g', n: 1, optUnit: 'J', solUnit: 'W', reason: 'the solution talks about joules' }];
check(reasonGuard(fakeGuardPack, fakeGuardFlag).length === 1,
  'the guard bites: a reason that omits the option unit and the solution unit is rejected');
const fakeGuardGood = [{ pack: 'zz-g', n: 1, optUnit: 'J', solUnit: 'W', reason: 'the option is in J while the solution ends in W' }];
check(reasonGuard(fakeGuardPack, fakeGuardGood).length === 0, 'the guard passes a reason that names both units');
check(reasonGuard(packs, baseFlags).length === 0, 'every baseline reason names its option unit and its solution unit',
  reasonGuard(packs, baseFlags).slice(0, 6).join(' | '));

/* ---- BATCH 807 structural guard: no two baseline entries may share one reason text ---- */
function templateGuard(flags) {
  const seen = new Map();
  const bad = [];
  for (const f of flags) {
    const key = String(f.reason || '').trim().toLowerCase();
    if (!key) { bad.push(f.card + ': empty reason'); continue; }
    if (seen.has(key)) bad.push(f.card + ' repeats the reason of ' + seen.get(key));
    else seen.set(key, f.card);
  }
  return bad;
}
const fakeBase = [{ card: 'a:1', reason: 'same sentence' }, { card: 'b:2', reason: 'same sentence' }];
check(templateGuard(fakeBase).length === 1, 'the structural guard bites: two entries with one reason are rejected');
check(templateGuard([{ card: 'a:1', reason: 'first reason' }, { card: 'b:2', reason: 'second reason' }]).length === 0,
  'the structural guard passes two entries with their own reasons');
check(templateGuard(baseFlags).length === 0, 'no two solutions baseline entries share a reason text',
  templateGuard(baseFlags).slice(0, 4).join(' | '));
/* the same structural guard covers the formula-card baseline, so a template sentence cannot creep back there */
const cardsBasePath = path.join(ROOT, 'data', 'cards-802-baseline.json');
let cardsFlags = [];
if (fs.existsSync(cardsBasePath)) cardsFlags = JSON.parse(fs.readFileSync(cardsBasePath, 'utf8')).flags || [];
check(templateGuard(cardsFlags).length === 0, 'no two formula-card baseline entries share a reason text',
  templateGuard(cardsFlags).slice(0, 4).join(' | '));
console.log('      card baseline entries checked: ' + cardsFlags.length);

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
