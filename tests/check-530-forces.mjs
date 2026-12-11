/* Batch 530 — self-check for pack-extension-forces.json.
 * Every question is solved here FROM THE EQUATIONS, using the numbers stated in the stem,
 * never by reading the draft's own solution. The computed value is compared with the option
 * at the key index.
 * node tests/check-530-forces.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.EXT_ROOT || path.join(here, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces.json'), 'utf8'));
const g = data.g || 10;
/* the 37° questions state sin 37° = 0.6 and cos 37° = 0.8 in the stem, so the check uses the
   stated values (the exact trig gives 0.6018 and 0.7986, which is the usual Class 11 rounding) */
const SIN37 = 0.6, COS37 = 0.8, TAN37 = 0.75;

/* ---------- solvers: each takes the stem's own numbers and returns a number ---------- */
const S = {
  /* topic 1 — momentum */
  p1q1: () => (4 * 3 + 2 * 0) / (4 + 2),
  p1q2: () => (0.02 * 500) / 5,
  p1q3: () => (3 * 4 + 1 * -4) / (3 + 1),
  /* topic 2 — equilibrium */
  p2q1: () => Math.hypot(6, 8),
  p2q2: () => 24 / (2 * COS37),
  p2q3: () => Math.hypot(3, 4),
  /* topic 3 — tension on a smooth table */
  p3q1: () => 4 * (20 / (4 + 6)),
  p3q2: () => 6 * (20 / (4 + 6)),
  /* topic 4 — pulley */
  p4q1: () => (6 - 4) * g / (6 + 4),
  p4q2: () => 4 * g + 4 * ((6 - 4) * g / (6 + 4)),
  p4q3: () => 2 * g + 2 * ((3 - 2) * g / (3 + 2)),
  /* topic 5 — incline */
  p5q1: () => 2 * g * COS37,
  p5q2: () => g * (SIN37 - 0.5 * COS37),
  p5q3: () => TAN37,
  /* topic 6 — rolling friction: qualitative, checked by the option text */
  p6q1: () => 'rolling',
  p6q2: () => 'deformation',
  /* topic 7 — circular motion */
  p7q1: () => 2 * 36 / 4,
  p7q2: () => Math.sqrt(0.5 * 20 * g),
  p7q3: () => Math.sqrt(120 * g * 0.75),
  p7q4: () => Math.sqrt(20 * g * (0.5 + 0.75) / (1 - 0.5 * 0.75)),
  /* topic 8 — lift */
  p8q1: () => 50 * (g + 2),
  p8q2: () => 50 * (g - 2),
  p8q3: () => 50 * (g - g)
};

/* the option each solver's number should match, as a number pulled from the option text */
function numericOf(text) {
  const m = String(text).match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}
const QUAL = {
  p6q1: /rolling/i,
  p6q2: /deform|do not slide/i
};

let pass = 0, fail = 0;
const rows = [];
data.topics.forEach((t, ti) => {
  t.questions.forEach((q, qi) => {
    const id = `p${ti + 1}q${qi + 1}`;
    const solver = S[id];
    if (!solver) { rows.push({ id, status: 'NO SOLVER' }); fail++; return; }
    const got = solver();
    const keyText = q[1][q[2]];
    let good, shown;
    if (typeof got === 'number') {
      const want = numericOf(keyText);
      good = want !== null && Math.abs(got - want) < 1e-6 * Math.max(1, Math.abs(want));
      shown = `${got.toFixed(4).replace(/\.0+$/, '')} vs key "${keyText}" (index ${q[2]})`;
    } else {
      good = QUAL[id] ? QUAL[id].test(keyText) : false;
      shown = `${got} vs key "${keyText}"`;
    }
    rows.push({ id, topic: t.id, good, shown });
    if (good) pass++; else fail++;
  });
});

console.log('question   result   computed vs key');
rows.forEach(r => {
  if (r.status) { console.log(`${r.id.padEnd(8)}   ERROR    ${r.status}`); return; }
  console.log(`${r.id.padEnd(8)}   ${r.good ? 'PASS' : 'FAIL'}     ${r.shown}`);
});
console.log(`\nTOTAL ${rows.length}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
