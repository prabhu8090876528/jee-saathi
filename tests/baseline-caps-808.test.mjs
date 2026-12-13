/* BATCH 808 — every baseline carries a frozen cap, so a baseline cannot quietly grow.

   Three times now a real check has been kept but its baseline filled with untrue reasons. This suite freezes
   the size of each baseline:
     data/cards-802-baseline.json   25
     data/cards-806-baseline.json    8
     data/answer-key-baseline.json   1   (motion Q46's reason cannot be changed while the fingerprint guard pins it)

   A cap may only rise if the file itself records the rise: a line of the form
     "cap raised <date> by owner-approved batch <NNN> because <reason>"
   Without that line the suite fails, so raising a cap is a deliberate, written act.

   node tests/baseline-caps-808.test.mjs <ROOT> [TAG] */
import fs from 'fs';
import path from 'path';

const ROOT = process.argv[2] || '.';
const TAG = process.argv[3] || 'build';

let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const CAPS = [
  { file: 'cards-802-baseline.json', cap: 25 },
  { file: 'cards-806-baseline.json', cap: 8 },
  { file: 'answer-key-baseline.json', cap: 1 }
];

/* a cap raise is only honoured when the file says who, when and why */
const RAISE = /cap raised (\d{4}-\d{2}-\d{2}) by owner-approved batch (\d+) because (.+)/i;

function readBaseline(rel) {
  const p = path.join(ROOT, 'data', rel);
  if (!fs.existsSync(p)) return null;
  const raw = fs.readFileSync(p, 'utf8');
  const json = JSON.parse(raw);
  const raise = RAISE.exec(raw);
  return { json, raw, raise, count: (json.flags || []).length };
}

/* ---- the cap bites: a fake baseline one entry over its cap is rejected ---- */
function capProblem(count, cap, raise) {
  if (count <= cap) return null;
  if (raise) return null;                       /* a written raise is allowed */
  return count + ' entries against a cap of ' + cap;
}
check(capProblem(26, 25, null) !== null, 'the cap bites: one entry over the cap is rejected');
check(capProblem(25, 25, null) === null, 'the cap passes a baseline exactly at the cap');
check(capProblem(26, 25, ['2026-12-13', '809', 'a new genuine gap']) !== null === false,
  'a written cap raise with who, when and why is honoured');
check(capProblem(26, 25, null) !== null && capProblem(30, 25, ['2026-12-13', '809', 'more real gaps']) === null,
  'the cap bites only without a written raise');

/* ---- the real baselines ---- */
for (const c of CAPS) {
  const b = readBaseline(c.file);
  if (!b) { check(false, c.file + ' exists'); continue; }
  const problem = capProblem(b.count, c.cap, b.raise);
  check(problem === null, c.file + ' stays within its frozen cap of ' + c.cap, problem || '');
  console.log('      ' + c.file + ': ' + b.count + ' entries, cap ' + c.cap +
    (b.raise ? ' (raised: ' + b.raise[2] + ' on ' + b.raise[1] + ')' : ''));
}

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
