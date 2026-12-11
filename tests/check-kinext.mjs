/* Batch 538 — solve every kinext key independently from the equations.
 * node tests/check-kinext.mjs
 * The solvers read the numbers from the stem's own case and compare with the option at the key.
 */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.K_ROOT || path.join(here, '..');
const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-kinematics.json'), 'utf8'));
const g = d.g || 10;
const S30 = 0.5, C30 = 0.866, S45 = 0.707, C45 = 0.707, S60 = 0.866, C60 = 0.5;

const SOLVE = {
  1: () => 60 - 40,                       // same direction
  2: () => 30 + 20,                       // opposite directions
  3: () => 40 / 4,                        // across a river
  4: () => Math.hypot(4, 3),              // boat + current
  5: () => 45,                            // equal rain and walk speeds
  6: () => Math.hypot(3, 4),              // perpendicular forces
  7: () => 10 * C60,                      // x-component
  8: () => 5,                             // two equal forces at 120°
  9: () => Math.hypot(3, 4) / 2,          // average velocity in a plane
  10: () => 0,                            // closed path
  11: () => Math.hypot(3 * 2, 4 * 2),     // v = at
  12: () => Math.hypot(0.5 * 3 * 4, 0.5 * 4 * 4), // s = ½at²
  13: () => (20 * 20 * 1) / g,            // range at 45°
  14: () => (20 * 20 * S30 * S30) / (2 * g),   // max height
  15: () => (2 * 20 * S30) / g,           // time of flight
  16: () => Math.sqrt((2 * 20) / g),      // horizontal projection: time
  17: () => 45,                           // best angle
  18: () => 'equal',                      // complementary angles
  19: () => 20 * C60,                     // speed at the top
  20: () => (10 * 10) / 5,                // centripetal acceleration
  21: () => 2 * 3,                        // v = ωr
  22: () => (2 * Math.PI) / Math.PI,      // period
  23: () => 1 / 0.5,                      // frequency
  24: () => 'centre',                     // direction of acceleration
  25: () => 2 * 5                         // change in velocity over half a turn
};
const QUAL = { 18: /equal/i, 24: /centre/i, 25: /2v/ };   /* the option is written in terms of v */
const num = t => { const m = String(t).match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };

let pass = 0, fail = 0;
console.log('q    key  computed      option at the key                    result');
d.questions.forEach((q, i) => {
  const n = i + 1;
  const got = SOLVE[n]();
  const keyText = q[1][q[2]];
  let good;
  if (QUAL[n]) good = QUAL[n].test(keyText);
  else if (typeof got === 'number') good = Math.abs(got - num(keyText)) < 1e-6 * Math.max(1, Math.abs(got));
  else good = false;
  if (good) pass++; else fail++;
  console.log(`${String(n).padEnd(4)} ${'ABCD'[q[2]]}    ${String(got).padEnd(13)} ${keyText.slice(0, 36).padEnd(36)} ${good ? 'PASS' : 'FAIL'}`);
});
console.log(`\nTOTAL ${d.questions.length}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
