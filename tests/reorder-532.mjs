/* Batch 532 — deterministic option reorder so the correct answer is not always first.
 * node tests/reorder-532.mjs [--write]
 * The four option texts of every question are moved, never edited; only their order and the key
 * index change. Target positions cycle A,B,C,D and end 6/6/6/5 across 23 questions.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P532_ROOT || path.join(here, '..');
const FILE = path.join(ROOT, 'pack-extension-forces.json');
const write = process.argv.includes('--write');

const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const all = [];
data.topics.forEach((t, ti) => t.questions.forEach((q, qi) => all.push({ t, ti, qi, q })));

const dist = (arr) => {
  const c = [0, 0, 0, 0];
  arr.forEach(x => c[x.q[2]]++);
  return c;
};
const before = dist(all);

/* deterministic target sequence: 0,1,2,3 repeating, which gives 6/6/6/5 over 23 items */
const targets = all.map((x, i) => i % 4);

let moved = 0;
all.forEach((x, i) => {
  const q = x.q;
  const from = q[2];
  const to = targets[i];
  if (from === to) return;
  const options = q[1].slice();
  const correct = options[from];
  const rest = options.filter((_, k) => k !== from);
  rest.splice(to, 0, correct);
  /* the option list must be a permutation of the old one */
  const sameSet = JSON.stringify(rest.slice().sort()) === JSON.stringify(options.slice().sort());
  if (!sameSet) throw new Error('option texts changed for ' + x.t.id + ' q' + x.qi);
  q[1] = rest;
  q[2] = to;
  moved++;
});

/* Part B.2: the incline question that uses sin/cos must state them in the stem */
const inc = data.topics.find(t => t.id === 'incline');
let stemFixed = 0;
inc.questions.forEach(q => {
  if (/μk = 0\.5/.test(q[0]) && !/sin 37°/.test(q[0])) {
    q[0] = q[0].replace('g = 10 m/s².', 'g = 10 m/s² (sin 37° = 0.6, cos 37° = 0.8).');
    stemFixed++;
  }
});

const after = dist(all);
console.log('key distribution BEFORE  A/B/C/D: ' + before.join('/'));
console.log('key distribution AFTER   A/B/C/D: ' + after.join('/'));
console.log('questions reordered: ' + moved + ' of ' + all.length);
console.log('stems given sin/cos values: ' + stemFixed);
console.log('every question still has 4 options: ' + all.every(x => x.q[1].length === 4));
console.log('every key still in range: ' + all.every(x => x.q[2] >= 0 && x.q[2] < 4));
/* case-sensitive: a lowercase "a)" inside a formula is not an option reference */
const letters = all.filter(x => /\boption [A-D]\b|\b[A-D]\)/.test(x.q[3] + ' ' + x.q[4]));
console.log('hint/solution mentioning an option letter: ' + letters.length + (letters.length ? ' (' + letters.map(x => x.t.id).join(',') + ')' : ''));

if (write) {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 1));
  console.log('\nwritten: ' + FILE);
} else {
  console.log('\n(dry run — pass --write to save)');
}
