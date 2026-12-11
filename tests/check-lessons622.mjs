/* Batch 622 — recompute every number in the three new lessons from the stated inputs.
   g = 10 m/s^2 everywhere. Fails if any stored answer or option disagrees. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/l22';
const G = 10;
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'c622-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
autoWait(p);
await p.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2500));
const lessons = await p.evaluate(() => window.__lessons622.list.map(l => ({ id: l.id, title: l.title, total: l.total, slides: l.slides.length, qs: l.slides.filter(s => s.type === 'quiz').map(s => ({ q: s.q, options: s.options, answer: s.answer, why: s.why, mistakes: s.mistakes })), boards: l.slides.filter(s => s.type === 'board').map(s => ({ lines: s.lines || [] })) })));

const BASE_622 = ['newton-laws', 'work-energy-power', 'relative-motion-1d'];
check(BASE_622.every(id => lessons.some(l => l.id === id)), `the three 622 lessons still exist (${lessons.map(l => l.id).join(',')})`);
lessons.forEach(l => check(l.slides === 10 && l.total === 10, `${l.id}: 10 slides and total 10 (${l.slides}/${l.total})`));

const byId = Object.fromEntries(lessons.map(l => [l.id, l]));

/* ---- Newton: 5 kg on 37 deg; 2 kg on 30 deg ---- */
{
  const L = byId['newton-laws'];
  const q1 = L.qs[0];
  const along = 5 * G * Math.sin(37 * Math.PI / 180);   // 30.09 with sin37=0.6018 -> stated sin37=0.6 -> 30
  const stated = 5 * G * 0.6;                            // 30 N, using the given 0.6
  check(near(stated, 30), `newton Q1: mg sin37 with the stated 0.6 = ${stated} N`);
  check(q1.options[q1.answer] === '30 N', `newton Q1 keyed option is 30 N (${q1.options[q1.answer]})`);
  check(q1.options.length === 4 && new Set(q1.options).size === 4, 'newton Q1 has four distinct options');
  check(q1.mistakes && q1.mistakes.length === 3, `newton Q1 names three mistakes (${q1.mistakes && q1.mistakes.length})`);
  check(near(5 * G, 50) && q1.options[0] === '50 N', 'the 50 N distractor is mg (no angle)');
  check(near(5 * G * 0.8, 40) && q1.options[1] === '40 N', 'the 40 N distractor is mg cos37 (normal direction)');
  check(near(5 * G * 0.6 * 0.8, 24) && q1.options[3] === '24 N', 'the 24 N distractor is mg sin37 cos37');
  const q2 = L.qs[1];
  const a = G * Math.sin(30 * Math.PI / 180);            // 5 m/s^2
  check(near(a, 5), `newton Q2: a = g sin30 = ${a} m/s^2`);
  check(q2.options[q2.answer] === '5 m/s²', `newton Q2 keyed option is 5 m/s² (${q2.options[q2.answer]})`);
  check(q2.options.length === 4 && new Set(q2.options).size === 4, 'newton Q2 has four distinct options');
  check(near(G, 10) && q2.options[1] === '10 m/s²', 'the 10 m/s² distractor is g itself');
  check(near(G * Math.cos(30 * Math.PI / 180), 8.66, 0.01) && q2.options[2] === '8.66 m/s²', 'the 8.66 distractor is g cos30');
  const worked = (L.boards || []).find(b => b.lines.some(x => /17\.32/.test(x)));
  check(!!worked, 'the worked example states the normal as 17.32 N');
  check(near(2 * G * Math.cos(30 * Math.PI / 180), 17.32, 0.01), 'normal 2*10*cos30 = 17.32 N');
  check(near(2 * G * Math.sin(30 * Math.PI / 180) / 2, 5), 'acceleration 10/2 = 5 m/s^2');
}

/* ---- Work, energy, power ---- */
{
  const L = byId['work-energy-power'];
  const q1 = L.qs[0];
  check(near(12 * 3, 36), 'work Q1: 12 N x 3 m = 36 J');
  check(q1.options[q1.answer] === '36 J', `work Q1 keyed option is 36 J (${q1.options[q1.answer]})`);
  check(q1.options.length === 4 && new Set(q1.options).size === 4, 'work Q1 has four distinct options');
  check(q1.options[0] === '48 J' && near(12 * 4, 48), 'the 48 J distractor multiplies by the mass');
  check(q1.options[3] === '144 J' && near(12 * 3 * 4, 144), 'the 144 J distractor multiplies force x distance x mass');
  const q2 = L.qs[1];
  const v = Math.sqrt(2 * 100 / 2);                       // 10 m/s
  check(near(v, 10), `work Q2: v = sqrt(2W/m) = ${v} m/s`);
  check(q2.options[q2.answer] === '10 m/s', `work Q2 keyed option is 10 m/s (${q2.options[q2.answer]})`);
  check(q2.options.length === 4 && new Set(q2.options).size === 4, 'work Q2 has four distinct options');
  const q3 = L.qs[2];
  check(near(100 / 4, 25), 'power: 100 J / 4 s = 25 W');
  check(q3.options[q3.answer] === '25 W', `power Q3 keyed option is 25 W (${q3.options[q3.answer]})`);
  check(q3.options[0] === '400 W' && near(100 * 4, 400), 'the 400 W distractor multiplies instead of dividing');
}

/* ---- Relative motion ---- */
{
  const L = byId['relative-motion-1d'];
  const q1 = L.qs[0];
  check(near(72 - 54, 18), 'relative Q1: 72 - 54 = 18 km/h');
  check(near(18 * 5 / 18, 5), 'relative Q1: 18 km/h = 5 m/s');
  check(q1.options[q1.answer] === '5 m/s' && /m\/s/.test(q1.q), `relative Q1 asks for m/s and keys 5 m/s (${q1.options[q1.answer]})`);
  check(q1.options.length === 4 && new Set(q1.options).size === 4, 'relative Q1 has four distinct options');
  check(q1.options[2] === '126 m/s' && near(72 + 54, 126), 'the 126 m/s distractor adds the speeds');
  const q2 = L.qs[1];
  check(near(200 / (60 + 40), 2), 'relative Q2: 200 / 100 = 2 h');
  check(q2.options[q2.answer] === '2 h', `relative Q2 keyed option is 2 h (${q2.options[q2.answer]})`);
  check(q2.options.length === 4 && new Set(q2.options).size === 4, 'relative Q2 has four distinct options');
  const q3 = L.qs[2];
  check(near(50 / (18 * 5 / 18), 10), 'relative Q3: 50 m / 5 m/s = 10 s');
  check(q3.options[q3.answer] === '10 s', `relative Q3 keyed option is 10 s (${q3.options[q3.answer]})`);
  check(q3.options.length === 4 && new Set(q3.options).size === 4, 'relative Q3 has four distinct options');
}


/* ---- every wrong option must equal the value its named mistake would give ---- */
const MISTAKES = [
  // [lesson, quizIndex, optionIndex, label, computed value, formatted option]
  ['newton-laws',0,0,'mg with no angle', 5*G, '50 N'],
  ['newton-laws',0,1,'mg cos 37 (normal direction)', 5*G*0.8, '40 N'],
  ['newton-laws',0,3,'mg sin37 x cos37', 5*G*0.6*0.8, '24 N'],
  ['newton-laws',1,1,'g itself', G, '10 m/s²'],
  ['newton-laws',1,2,'g cos 30', G*Math.cos(30*Math.PI/180), '8.66 m/s²'],
  ['newton-laws',1,3,'along-slope force / weight', (2*G*Math.sin(30*Math.PI/180))/(2*G), '0.5 m/s²'],
  ['work-energy-power',0,0,'force x mass', 12*4, '48 J'],
  ['work-energy-power',0,2,'force only', 12, '12 J'],
  ['work-energy-power',0,3,'force x distance x mass', 12*3*4, '144 J'],
  ['work-energy-power',1,1,'v = W/m', 100/2, '50 m/s'],
  ['work-energy-power',1,2,'v = W', 100, '100 m/s'],
  ['work-energy-power',1,3,'sqrt(W/m)', Math.sqrt(100/2), '7.07 m/s'],
  ['work-energy-power',2,0,'W x t', 100*4, '400 W'],
  ['work-energy-power',2,2,'2 s instead of 4 s', 100/2, '50 W'],
  ['work-energy-power',2,3,'time read as power', 4, '4 W'],
  ['relative-motion-1d',0,1,'18 km/h read as 18 m/s', 18, '18 m/s'],
  ['relative-motion-1d',0,2,'sum 126 km/h read as m/s', 72+54, '126 m/s'],
  ['relative-motion-1d',0,3,'18/10 instead of x5/18', 18/10, '1.8 m/s'],
  ['relative-motion-1d',1,0,'divided by the 60 km/h train', 200/60, '3.33 h'],
  ['relative-motion-1d',1,2,'divided by the 40 km/h train', 200/40, '5 h'],
  ['relative-motion-1d',1,3,'relative speed given as the time', 60+40, '100 h'],
  ['relative-motion-1d',2,1,'first car 20 m/s only', 50/20, '2.5 s'],
  ['relative-motion-1d',2,2,'sum 35 m/s', 50/35, '1.43 s'],
  ['relative-motion-1d',2,3,'second car 15 m/s only', 50/15, '3.33 s'],
];
for (const [id, qi, oi, label, value, shown] of MISTAKES) {
  const q = byId[id].qs[qi];
  const num = parseFloat(String(q.options[oi]));
  check(near(num, value, 0.02), `${id} Q${qi + 1}: "${label}" gives ${value.toFixed(2)} and the option is ${q.options[oi]}`);
  check(q.options[oi] === shown, `${id} Q${qi + 1}: option ${oi} reads "${shown}" (${q.options[oi]})`);
  check(q.mistakes[oi - (oi > q.answer ? 1 : 0)] !== undefined, `${id} Q${qi + 1}: option ${oi} has a named mistake`);
}

/* every quiz: exactly one keyed option, and every mistake is named */
lessons.forEach(l => l.qs.forEach((q, i) => {
  check(typeof q.answer === 'number' && q.answer >= 0 && q.answer < 4, `${l.id} Q${i + 1}: the key is a valid option index`);
  check(q.mistakes && q.mistakes.length === 3, `${l.id} Q${i + 1}: three wrong options each carry a named mistake`);
}));
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
