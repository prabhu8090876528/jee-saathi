/* Batch 532 — the four required self-checks on the FINAL files.
 * node tests/check-532.mjs
 *  1. solve every numeric question from the equations and compare with the key after the reorder
 *  2. assert the option text at the key index equals the solved value
 *  3. assert no stem, hint or solution mentions an option letter
 *  4. print the key distribution
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P532_ROOT || path.join(here, '..');
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces.json'), 'utf8'));
const records = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces-records.json'), 'utf8'));
const g = draft.g || 10;
const SIN37 = 0.6, COS37 = 0.8, TAN37 = 0.75;   /* the values the stems state */

const SOLVE = {
  p1q1: () => (4 * 3 + 2 * 0) / (4 + 2),
  p1q2: () => (0.02 * 500) / 5,
  p1q3: () => (3 * 4 + 1 * -4) / (3 + 1),
  p2q1: () => Math.hypot(6, 8),
  p2q2: () => 24 / (2 * COS37),
  p2q3: () => Math.hypot(3, 4),
  p3q1: () => 4 * (20 / (4 + 6)),
  p3q2: () => 6 * (20 / (4 + 6)),
  p4q1: () => (6 - 4) * g / (6 + 4),
  p4q2: () => 4 * g + 4 * ((6 - 4) * g / (6 + 4)),
  p4q3: () => 2 * g + 2 * ((3 - 2) * g / (3 + 2)),
  p5q1: () => 2 * g * COS37,
  p5q2: () => g * (SIN37 - 0.5 * COS37),
  p5q3: () => TAN37,
  p6q1: () => 'rolling',
  p6q2: () => 'deformation',
  p7q1: () => 2 * 36 / 4,
  p7q2: () => Math.sqrt(0.5 * 20 * g),
  p7q3: () => Math.sqrt(120 * g * TAN37),
  p7q4: () => Math.sqrt(20 * g * (0.5 + TAN37) / (1 - 0.5 * TAN37)),
  p8q1: () => 50 * (g + 2),
  p8q2: () => 50 * (g - 2),
  p8q3: () => 50 * (g - g)
};
const QUAL = { p6q1: /rolling/i, p6q2: /deform|do not slide/i };
const num = t => { const m = String(t).match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };

const rows = [];
let pass = 0, fail = 0;
const dist = [0, 0, 0, 0];
let letterHits = [];

draft.topics.forEach((t, ti) => {
  t.questions.forEach((q, qi) => {
    const id = `p${ti + 1}q${qi + 1}`;
    const solve = SOLVE[id];
    const got = solve();
    const keyIdx = q[2];
    const keyText = q[1][keyIdx];
    dist[keyIdx]++;
    let okNum, okText;
    if (typeof got === 'number') {
      okNum = Math.abs(got - num(keyText)) < 1e-6 * Math.max(1, Math.abs(got));
      okText = num(keyText) === num(keyText) && Math.abs(num(keyText) - got) < 1e-6 * Math.max(1, Math.abs(got));
    } else {
      okNum = QUAL[id] ? QUAL[id].test(keyText) : false;
      okText = okNum;
    }
    /* 3. no option letters in stem, hint, solution — or in the record text */
    const recId = 'forcelaw-' + String(ti === 0 ? qi + 1 : draft.topics.slice(0, ti).reduce((a, x) => a + x.questions.length, 0) + qi + 1).padStart(2, '0');
    const rec = records.questions[recId];
    const texts = [q[0], q[3], q[4], rec.conditions.en[0], rec.solution.en, rec.stemHi, rec.solution.hi, ...rec.clues.en, ...rec.clues.hi];
    const hit = texts.filter(s => /\boption [A-D]\b|\b[A-D]\)|\b(?:A|B|C|D) is correct\b/.test(String(s)));
    if (hit.length) letterHits.push(id + ': ' + hit[0].slice(0, 40));
    const good = okNum && okText;
    if (good) pass++; else fail++;
    rows.push({ id, keyIdx, letter: 'ABCD'[keyIdx], got: typeof got === 'number' ? got.toFixed(4).replace(/\.0+$/, '') : got, keyText, good });
  });
});

console.log('question  key  computed        option text at that key              result');
rows.forEach(r => console.log(`${r.id.padEnd(8)}  ${r.letter}    ${String(r.got).padEnd(14)}  ${r.keyText.slice(0, 40).padEnd(40)}  ${r.good ? 'PASS' : 'FAIL'}`));

console.log('\n1+2. solved vs key text: PASS ' + pass + '  FAIL ' + fail);
console.log('3.   option-letter mentions in any stem, hint, solution or record text: ' + letterHits.length + (letterHits.length ? ' → ' + letterHits.join(' | ') : ''));
console.log('4.   key distribution A/B/C/D: ' + dist.join('/') + '  (of ' + rows.length + ')');
const okDist = dist.every(x => x >= 5 && x <= 6);
console.log('     spread is 6/6/6/5 or better: ' + okDist);

const failed = fail || letterHits.length || !okDist;
console.log('\nTOTAL ' + rows.length + '  PASS ' + (rows.length - fail) + '  FAIL ' + fail + (failed ? '  (checks 3/4 must also pass)' : ''));
process.exit(failed ? 1 : 0);
