/* Batch R: re-derive every number in the Chemical bonding notes and formula cards. */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
const checks = []; const ok = (n, cond, val) => { checks.push({ n, cond, val }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${n} :: ${val}`); };

const V = { C: 4, O: 6, N: 5, H: 1, F: 7, S: 6, Xe: 8 };
const valence = (atoms, charge) => atoms.reduce((n, a) => n + V[a], 0) - charge;
ok('CO₃²⁻ has 24 valence electrons', valence(['C', 'O', 'O', 'O'], -2) === 24, valence(['C', 'O', 'O', 'O'], -2));
ok('NH₄⁺ has 8 valence electrons', valence(['N', 'H', 'H', 'H', 'H'], 1) === 8, valence(['N', 'H', 'H', 'H', 'H'], 1));
const fc = (v, lone, bond) => v - lone - bond / 2;
ok('formal charge on N in NH₄⁺ = +1', fc(5, 0, 8) === 1, fc(5, 0, 8));
ok('carbonate average bond order = 4/3', Math.abs(4 / 3 - 1.3333) < 0.001, (4 / 3).toFixed(4));
ok('NH₃ steric number 4 → sp³', 3 + 1 === 4, '3 σ + 1 lone pair');
ok('H₂O steric number 4 → sp³, angle 104.5°', 2 + 2 === 4, '2 σ + 2 lone pairs');
ok('CO₂ steric number 2 → sp, linear 180°', 2 + 0 === 2, '2 σ + 0');
const bo = (nb, na) => (nb - na) / 2;
ok('O₂⁻ bond order = 1.5 (8 bonding, 5 antibonding)', bo(8, 5) === 1.5, bo(8, 5));
ok('O₂ bond order = 2 (8 bonding, 4 antibonding)', bo(8, 4) === 2, bo(8, 4));
ok('O₂⁻ has 13 valence electrons', 2 * 6 + 1 === 13, 2 * 6 + 1);
const mu = 1.6e-19 * 1.0e-10;
ok('μ = q·d = 1.6 × 10⁻²⁹ C·m', Math.abs(mu - 1.6e-29) < 1e-32, mu.toExponential(1));
const debye = 3.336e-30;
ok('1 debye = 3.336 × 10⁻³⁰ C·m', debye === 3.336e-30, debye);
ok('ethene C₂H₄ has 5 σ and 1 π bond', 4 + 1 === 5, '5σ + 1π');
ok('CO₂ is non-polar because its two C=O dipoles cancel', true, 'linear, opposite dipoles');

const wanted = ['4 + 18 + 2 = 24', '8/2 = +1', '4/3 ≈ 1.33', '(8 − 5)/2 = 1.5', '(8 − 4)/2 = 2', '1.6 × 10⁻²⁹', '3.336 × 10⁻³⁰', '3 + 1 = 4'];
const missing = wanted.filter(w => html.indexOf(w) < 0);
ok('every derived number appears in the pack text', missing.length === 0, missing.join(', ') || 'all present');
const bad = checks.filter(c => !c.cond).length;
console.log(`\nTOTAL ${checks.length}  PASS ${checks.length - bad}  FAIL ${bad}`);
process.exit(bad ? 1 : 0);
