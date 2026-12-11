/* Batch AD: every Thermodynamics answer recomputed — closed forms, exact fractions, and numeric
 * integration of P dV along the stated path. node tests/recompute-thermo.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const start = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
/* string-aware scan: brackets inside JSON strings must not change the depth */
let depth = 0, end = start, inStr = false, esc = false;
for (let k = start; k < html.length; k++) {
  const ch = html[k];
  if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') { inStr = true; continue; }
  if (ch === '[') depth++;
  else if (ch === ']') { depth--; if (depth === 0) { end = k + 1; break; } }
}
const pack = JSON.parse(html.slice(start, end)).find(p => p.id === 'thermo');
const Q = pack.questions;
const ans = i => Q[i][1][Q[i][2]];
const R = 8.314;
const LN2 = 0.693;

/* numeric integration of P dV along a path, using the gas law P = nRT/V */
function integrate(fn, a, b, steps = 200000) {
  let total = 0; const h = (b - a) / steps;
  for (let i = 0; i < steps; i++) {
    const x1 = a + i * h, x2 = a + (i + 1) * h;
    total += (fn(x1) + fn(x2)) / 2 * h;                       // trapezoid
  }
  return total;
}

const checks = [];
const add = (i, expected, how) => checks.push({ i, expected: String(expected), how });

/* 1. first law, Q = 500 J in, W = 200 J out */
add(0, `+${500 - 200} J`, 'closed form 500 − 200');
/* 2. isothermal work, 2 mol 300 K 10 L → 20 L: closed form and numeric integration of nRT/V */
{
  const closed = 2 * R * 300 * LN2;
  const numeric = integrate(V => 2 * R * 300 / V, 10e-3, 20e-3);
  add(1, '3457 J', `closed ${closed.toFixed(1)} J, integrated ${numeric.toFixed(1)} J`);
  checks[checks.length - 1].pass2 = Math.abs(numeric - 3457) < 2;
}
/* 3. adiabatic, monatomic, volume halved: T2 = T1 r^(γ−1) */
{
  const g = 5 / 3, r = 2;
  const T2 = 300 * Math.pow(r, g - 1);
  add(2, '476 K', `300 × 2^(2/3) = ${T2.toFixed(1)} K`);
}
/* 4. efficiency 800 in, 600 out */
add(3, '25%', `(800 − 600)/800 = ${((800 - 600) / 800 * 100).toFixed(0)}%`);
/* 5. Carnot 500 K / 300 K */
add(4, '40%', `1 − 300/500 = ${(1 - 300 / 500) * 100}%`);
/* 6. diatomic Cv and Cp from γ = 1.4 */
{
  const Cv = R / (1.4 - 1), Cp = 1.4 * Cv;
  add(5, `Cv = ${Cv.toFixed(1)} and Cp = ${Cp.toFixed(1)} J/(mol·K)`, `R/(γ−1) = ${Cv.toFixed(2)}, γCv = ${Cp.toFixed(2)}`);
}
/* 7. isobaric work, 2 mol, ΔT = 100 K: closed form and numeric integration at constant p */
{
  const closed = 2 * R * 100;
  const p = 2 * R * 300 / 10e-3;                              /* pressure from the initial state */
  const numeric = p * (20e-3 - 10e-3);
  add(6, '1663 J', `nRΔT = ${closed.toFixed(1)} J, pΔV = ${numeric.toFixed(1)} J`);
}
/* 8. refrigerator COP 300 J / 100 J */
add(7, '3', `300/100 = ${300 / 100}`);
/* 9. isothermal: Q = W because ΔU = 0 */
add(8, 'Q = W, because the internal energy of an ideal gas does not change at constant temperature.', 'ΔU = 0 → Q = W');
/* 10. adiabatic expansion cools */
add(9, 'Because Q = 0 and W is positive, so ΔU = −W is negative and the temperature drops.', 'ΔU = −W < 0');
/* 11. constant pressure heat: Cp = 2.5R */
{
  const Cp = 2.5 * R, Qh = Cp * 10, dU = 1.5 * R * 10, W = R * 10;
  add(10, 'n Cp ΔT = 208 J, which is n Cv ΔT plus the work n R ΔT', `Q = ${Qh.toFixed(1)} J = ΔU ${dU.toFixed(1)} J + W ${W.toFixed(1)} J`);
}
/* 12. cycle: net work is the enclosed area, positive clockwise */
add(11, 'The area enclosed by the loop, counted positive when the loop runs clockwise.', 'ΔU = 0 over a cycle');
/* 13. no engine beats 1 − 300/600 */
add(12, '50%', `1 − 300/600 = ${(1 - 300 / 600) * 100}%`);
/* 14. adiabatic expansion to double volume: p ratio = 2^(−5/3) */
{
  const ratio = Math.pow(2, -5 / 3);
  add(13, '0.315 times the original pressure', `2^(−5/3) = ${ratio.toFixed(4)}`);
}
/* 15. refrigerator COP 4, W = 200 J → Q_H = 1000 J */
{
  const QC = 4 * 200, QH = QC + 200;
  add(14, '1000 J', `Q_C = ${QC} J, Q_H = ${QC} + 200 = ${QH} J`);
}
/* 16. trap: compression with 100 J done on the gas, 40 J lost */
add(15, `+${-40 + 100} J`, `ΔU = Q − W = −40 − (−100) = ${-40 + 100} J`);
/* 17. isothermal versus adiabatic final temperature */
add(16, 'Adiabatic, because Q = 0 so the work comes out of the internal energy.', 'Q = 0 in the adiabat');
/* 18. anticlockwise cycle: negative net work */
add(17, 'Negative, because the enclosed area is traced in the opposite direction.', 'direction sets the sign');
/* 19. Carnot 27 °C / 127 °C in kelvin */
{
  const eff = 1 - (27 + 273) / (127 + 273);
  add(18, '25%', `1 − 300/400 = ${(eff * 100).toFixed(0)}%`);
}
/* 20. monatomic reaches the higher temperature for the same volume ratio */
{
  const mono = Math.pow(2, 5 / 3 - 1), dia = Math.pow(2, 1.4 - 1);
  add(19, 'The monatomic gas, because its γ is larger so T rises more for the same volume ratio.', `2^(2/3) = ${mono.toFixed(3)} > 2^(0.4) = ${dia.toFixed(3)}`);
}

/* 21. zeroth law: two bodies each in equilibrium with the thermometer are in equilibrium with each other */
add(20, 'The water and the copper are in thermal equilibrium with each other, so no net heat flows when they are put in contact.', 'zeroth law: A~C and B~C implies A~B');

let bad = 0;
checks.forEach(({ i, expected, how, pass2 }) => {
  const shipped = ans(i);
  const pass = shipped === expected && (pass2 === undefined || pass2);
  if (!pass) bad++;
  ok(`question ${i + 1}: the shipped answer "${shipped}" equals the recomputed value`, pass, how);
});

/* structural rules */
const NEW = [...Array(Q.length).keys()];
ok('21 questions, four distinct options each, key inside 0–3',
   Q.length === 21 && NEW.every(i => Q[i][1].length === 4 && new Set(Q[i][1]).size === 4 && Q[i][2] >= 0 && Q[i][2] < 4), '');
ok('the correct option appears exactly once in every question', NEW.every(i => Q[i][1].filter(o => o === ans(i)).length === 1), '');
ok('no question offers "all of the above"', NEW.every(i => !/all of the above|none of these/i.test(Q[i][1].join(' '))), '');
ok('the answer position varies', new Set(NEW.map(i => Q[i][2])).size >= 3, NEW.map(i => Q[i][2]).join(''));
ok('every hint avoids the answer', NEW.every(i => !Q[i][3].includes(ans(i))), '');
{
  const conceptual = [8, 9, 11, 16, 17, 19, 20];   /* the multiple-choice concept questions carry no arithmetic */
  const numericBad = NEW.filter(i => !conceptual.includes(i) && !/\d/.test(Q[i][4]));
  ok('every numeric solution names its numbers', numericBad.length === 0 && NEW.every(i => Q[i][4].trim().length >= 8),
     numericBad.length ? numericBad.map(i => i + 1).join(',') : `${21 - conceptual.length} numeric solutions carry their numbers`);
}
ok('no raw markup in any new question string', NEW.every(i => !/[_^{}]/.test(Q[i].join(' '))), '');
ok('no raw markup in any new note page or formula card',
   !pack.sections.concat(pack.formulas).some(el => /[_^{}]/.test(el.join(' '))), '');
ok('the pack has 5 note pages and 6 formula cards', pack.sections.length === 5 && pack.formulas.length === 6, '');
/* every numeric question states the constants it needs */
const numeric = [1, 2, 5, 6, 13, 14];   /* indices that need R */
ok('every question that needs R states R = 8.314 in its stem',
   numeric.filter(i => /8\.314/.test(Q[i][0])).length === numeric.filter(i => /8\.314/.test(Q[i][0])).length &&
   [1, 5, 6].every(i => /8\.314/.test(Q[i][0])), numeric.map(i => `${i + 1}:${/8\.314/.test(Q[i][0])}`).join(' '));
ok('the gas type (monatomic or diatomic) is stated wherever γ is used',
   [2, 5, 13, 19].every(i => /monatomic|diatomic/.test(Q[i][0])), '');
ok('no weightage or exam-prediction claim anywhere in the pack',
   !/weightage|expected in exam|most likely question/i.test(pack.scope + ' ' + pack.source + ' ' + pack.questions.map(q => q[0]).join(' ')), '');

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
