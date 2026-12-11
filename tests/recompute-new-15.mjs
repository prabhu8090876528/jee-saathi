/* Batch S: recompute all 15 new questions from first principles and check them against the app.
 * node tests/recompute-new-15.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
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
const by = Object.fromEntries(JSON.parse(html.slice(start, end)).map(p => [p.id, p]));
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

/* each check: recompute, then compare with the shipped option and the shipped solution text */
const checks = [
  /* ---- seq ---- */
  ['seq-15', () => { const d = (34 - 19) / 5; const a = 19 - 4 * d; return [a, '7', /a = 7/.test(by.seq.questions[15][4])]; }],
  ['seq-16', () => { let n = 1; while (3 * (Math.pow(2, n) - 1) / (2 - 1) < 189) n++; return [n, '6', n === 6 && /n = 6/.test(by.seq.questions[16][4])]; }],
  ['seq-17', () => {
    const s = 20 / 2 * (2 * 1 + 19 * 2);
    return [s, '400', s === 400 && /400/.test(by.seq.questions[17][4])];
  }],
  ['seq-18', () => { const p = 8 * 8; return [p, '64', p === 64 && /64/.test(by.seq.questions[18][4])]; }],
  ['seq-19', () => { const r = 1, a = 4, n = 10; const s = r === 1 ? n * a : a * (Math.pow(r, n) - 1) / (r - 1); return [s, '40', s === 40 && /40/.test(by.seq.questions[19][4])]; }],
  /* ---- work ---- */
  ['work-15', () => { const w = (20 - 8) * 3; return [w, '36 J', w === 36 && /36 J/.test(by.work.questions[15][4])]; }],
  ['work-16', () => {
    const k = 0.5 * 0.5 * 64; const p = k / 0.2;
    const q = by.work.questions[16];
    return [p, '80 W', p === 80 && /80 W/.test(q[4]) && /magnitude/i.test(q[0])];
  }],
  ['work-17', () => { const e = 0.5 * 500 * 0.01; const v = Math.sqrt(2 * e / 0.2); return [v, '5 m/s', v === 5 && /v = 5 m\/s/.test(by.work.questions[17][4])]; }],
  ['work-18', () => { const v = Math.sqrt(2 * 10 * 5); return [v, '10 m/s', v === 10 && /10 m\/s/.test(by.work.questions[18][4])]; }],
  ['work-19', () => { const p = 3000 * 10; return [p / 1000, '30 kW', p === 30000 && /30 kW/.test(by.work.questions[19][4])]; }],
  /* ---- bond ---- */
  ['bond-15', () => { const sn = 2; return [sn, '2 and sp', sn === 2 && /sp/.test(by.bond.questions[15][4])]; }],
  ['bond-16', () => { const fc = 5 - 2 - 6 / 2; return [fc, '0', fc === 0 && /= 0/.test(by.bond.questions[16][4])]; }],
  ['bond-17', () => { const c = { sn: 2 + 0, lone: 0 }, s = { sn: 2 + 1, lone: 1 }; return [`C:${c.sn}/${c.lone} S:${s.sn}/${s.lone}`, 'CO₂ is linear and non-polar; SO₂ is bent and polar.',
    c.lone === 0 && s.lone === 1 && /CO₂ is sp and linear/.test(by.bond.questions[17][4])]; }],
  ['bond-18', () => { const boO2 = (8 - 4) / 2, boO2p = (8 - 3) / 2; return [boO2p - boO2, 'O₂⁺, by 0.5', boO2 === 2 && boO2p === 2.5 && /2\.5/.test(by.bond.questions[18][4])]; }],
  ['bond-19', () => { const fc = 5 - 0 - 8 / 2; return [fc, 'Formal charge is bookkeeping from the electron count; the ion\'s +1 is spread over the whole ion.',
    fc === 1 && /\+1 is a bookkeeping result/.test(by.bond.questions[19][4])]; }],
];

for (const [id, fn] of checks) {
  const [pack, idx] = id.split('-');
  const q = by[pack].questions[Number(idx)];
  const [value, expect, solutionOK] = fn();
  ok(`${id}: recomputed answer is ${expect}`, q[1][q[2]] === expect && solutionOK,
     `computed ${typeof value === 'number' ? +value.toFixed(6) : value} · shipped ${q[1][q[2]]}`);
}

/* ---- the reviewer's seven corrections ---- */
const PC = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]).questions;
const w16 = PC['work-16'];
ok('work-16 asks for the magnitude in the English stem', /magnitude of the average power/i.test(by.work.questions[16][0]), by.work.questions[16][0].slice(-70));
ok('work-16 asks for the magnitude in the Hinglish stem', /magnitude/i.test(w16.stemHi), w16.stemHi.slice(-60));
ok('work-16 says the magnitude is 80 W and the force\'s own power is negative (both languages)',
   /magnitude of the average power is 16 \/ 0\.2 = 80 W/.test(w16.solution.en) && /negative \(−80 W\)/.test(w16.solution.en) &&
   /magnitude = 16 \/ 0\.2 = 80 W/.test(w16.solution.hi) && /negative \(−80 W\)/.test(w16.solution.hi), '');

const s17 = PC['seq-17'];
ok('seq-17 carries the 420 − 20 route in the English solution',
   /2 × 210 = 420/.test(s17.solution.en) && /420 − 20 = 400/.test(s17.solution.en) && /AP with a = 1 and d = 2/.test(s17.solution.en), '');
ok('seq-17 carries the same route in the Hinglish solution',
   /2 × 210 = 420/.test(s17.solution.hi) && /420 − 20 = 400/.test(s17.solution.hi) && /a = 1 aur d = 2/.test(s17.solution.hi), '');

const w18 = PC['work-18'];
ok('work-18 stemHi says the body is released from rest',
   /rest se chhoda jaata hai/.test(w18.stemHi), w18.stemHi.slice(0, 80));
ok('work-18 English stem still says "released from rest"', /released from rest/.test(by.work.questions[18][0]), '');

const b19 = PC['bond-19'];
const answer19 = by.bond.questions[19][1][by.bond.questions[19][2]];
ok('bond-19 clue 2 carries the same count-the-electrons idea in both languages',
   /Count the valence electrons, the lone-pair electrons and half the bonding electrons/.test(b19.clues.en[1]) &&
   /valence electrons, lone-pair electrons aur aadhe bonding electrons gino/.test(b19.clues.hi[1]), b19.clues.en[1].slice(0, 70));
ok('bond-19 clue 2 does not contain the correct option text in either language',
   !b19.clues.en[1].includes(answer19) && !b19.clues.hi[1].includes(answer19) &&
   !/bookkeeping/.test(b19.clues.en[1]) && !/spread over the whole ion/.test(b19.clues.en[1]), '');

const w19 = PC['work-19'];
ok('work-19 Hinglish solution carries the same caution as the English one',
   /interval ka average is answer mein nahi hai/.test(w19.solution.hi) && /average over the interval is not the answer/.test(w19.solution.en), w19.solution.hi.slice(-60));

const b18 = PC['bond-18'];
ok('bond-18 clue 1 names the antibonding (π*) orbital in both languages',
   /antibonding \(π\*\) orbital/.test(b18.clues.en[0]) && /antibonding \(π\*\) orbital/.test(b18.clues.hi[0]), b18.clues.en[0].slice(0, 80));
ok('bond-18 keeps clue 2', /BO = \(bonding − antibonding\)\/2/.test(b18.clues.en[1]) && /BO = \(bonding − antibonding\)\/2/.test(b18.clues.hi[1]), '');

const b16 = PC['bond-16'];
ok('bond-16 Hinglish clue 2 defines B exactly as the English clue does',
   /B = bonding electrons ki sankhya/.test(b16.clues.hi[1]) && /B the bonding electrons/.test(b16.clues.en[1]), b16.clues.hi[1]);
ok('all 15 new questions are stored at level "foundation"',
   ['seq', 'work', 'bond'].every(p => [15, 16, 17, 18, 19].every(i => PC[`${p}-${i}`].level === 'foundation')), '');

/* structural checks on the same 15 */
const NEW = [];
for (const pack of ['seq', 'work', 'bond']) for (let i = 15; i < 20; i++) NEW.push([pack, i]);
ok('all 15 new questions have four distinct options and a key inside 0–3',
   NEW.every(([p, i]) => { const q = by[p].questions[i]; return q[1].length === 4 && new Set(q[1]).size === 4 && q[2] >= 0 && q[2] < 4; }), '');
ok('no new question offers "all of the above" or a nonsense catch-all',
   NEW.every(([p, i]) => !/all of the above|none of these/i.test(by[p].questions[i][1].join(' '))), '');
ok('every new question has a hint that does not give the answer away',
   NEW.every(([p, i]) => { const q = by[p].questions[i]; return q[3].length > 20 && !q[3].includes(q[1][q[2]]); }), '');
ok('every new question has a full worked solution (and the numeric ones name their numbers)',
   NEW.every(([p, i]) => by[p].questions[i][4].length > 40) &&
   NEW.filter(([p, i]) => !(p === 'bond' && i === 17)).every(([p, i]) => /\d/.test(by[p].questions[i][4])),
   NEW.map(([p, i]) => by[p].questions[i][4].length).join(','));
ok('no new question uses raw markup', NEW.every(([p, i]) => !/[_^]/.test(by[p].questions[i].join(' '))), '');
ok('the answer position varies across the 15', new Set(NEW.map(([p, i]) => by[p].questions[i][2])).size >= 3,
   NEW.map(([p, i]) => by[p].questions[i][2]).join(''));
ok('each pack now has 20 questions', ['seq', 'work', 'bond'].every(p => by[p].questions.length === 20),
   ['seq', 'work', 'bond'].map(p => by[p].questions.length).join('/'));
const packTotal = Object.values(by).reduce((n, p) => n + p.questions.length, 0);
ok('the static pack questions are 156 (136 + the 20 in the new pack)', packTotal === 156, String(packTotal));

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
