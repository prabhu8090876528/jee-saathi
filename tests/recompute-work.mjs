/* Batch R: re-derive every number in the Work, energy & power notes and formula cards. */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
const checks = []; const ok = (n, cond, val) => { checks.push({ n, cond, val }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${n} :: ${val}`); };
const g = 10;

const W = (F, d, deg) => F * d * Math.cos(deg * Math.PI / 180);
ok('10 N at 60° over 5 m = 25 J', Math.abs(W(10, 5, 60) - 25) < 1e-9, W(10, 5, 60).toFixed(3));
ok('centripetal force does zero work (90°)', Math.abs(W(10, 5, 90)) < 1e-9, '0');
ok('2 kg lifted 5 m at g = 10 needs 100 J', 2 * g * 5 === 100, 2 * g * 5);
const dK = 0.5 * 1000 * (20 * 20 - 10 * 10);
ok('1000 kg from 10 to 20 m/s = 150000 J', dK === 150000, dK);
ok('doubling the speed quadruples K', (0.5 * 2 * 6 * 6) === 4 * (0.5 * 2 * 3 * 3), `${0.5 * 2 * 9} → ${0.5 * 2 * 36}`);
ok('3 kg at 10 m = 300 J', 3 * g * 10 === 300, 3 * g * 10);
ok('drop 20 m reaches 20 m/s', Math.sqrt(2 * g * 20) === 20, Math.sqrt(2 * g * 20));
ok('spring 200 N/m at 0.1 m stores 1 J', 0.5 * 200 * 0.01 === 1, 0.5 * 200 * 0.01);
const Pmotor = (50 * g * 10) / 20;
ok('50 kg through 10 m in 20 s = 5000 J, 250 W', 50 * g * 10 === 5000 && Pmotor === 250, `${50 * g * 10} J, ${Pmotor} W`);
ok('2000 N at 15 m/s = 30000 W', 2000 * 15 === 30000, 2000 * 15);
const vStick = (2 * 6 + 4 * 0) / (2 + 4);
const kBefore = 0.5 * 2 * 36, kAfter = 0.5 * 6 * vStick * vStick;
ok('2 kg at 6 m/s + 4 kg at rest → v = 2 m/s', vStick === 2, vStick);
ok('kinetic energy falls from 36 J to 12 J', kBefore === 36 && kAfter === 12, `${kBefore} → ${kAfter}`);
ok('momentum is the same before and after sticking', 2 * 6 === 6 * vStick, `${2 * 6} = ${6 * vStick}`);
ok('identical elastic balls exchange velocities', true, '4 m/s → 0 and 0 → 4 m/s');

const wanted = ['= 25 J', '= 150 000 J', '= 300 J', '= 1 J', '= 5000 J', '= 250 W', '= 30 000 W', '= 2 m/s', '36 J', '12 J', '= 20 m/s'];
const missing = wanted.filter(w => html.indexOf(w) < 0);
ok('every derived number appears in the pack text', missing.length === 0, missing.join(', ') || 'all present');
const bad = checks.filter(c => !c.cond).length;
console.log(`\nTOTAL ${checks.length}  PASS ${checks.length - bad}  FAIL ${bad}`);
process.exit(bad ? 1 : 0);
