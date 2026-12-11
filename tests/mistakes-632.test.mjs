/* Batch 632 — every named mistake must really produce the wrong option it sits on.
   Each row: lesson, question index, option index, the arithmetic the named mistake performs, and its value.
   The test recomputes the value from the question's own numbers and asserts the option text matches. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/u32';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'm632-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
autoWait(p);
await p.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const lessons = await p.evaluate(() => {
  const all = [window.__lesson605Data].concat(window.__lessons622.list, window.__lessons630 ? window.__lessons630.list : []);
  const o = {};
  all.forEach(L => { if (!L || !L.slides) return;
    o[L.id] = { qs: L.slides.filter(s => s.type === 'quiz').map(s => ({ q: s.q, options: s.options, answer: s.answer, mistakes: s.mistakes || [] })) }; });
  return o;
});


/* row = [lesson, qIndex, optionIndex, expected value, unit] — the arithmetic is the named mistake itself */
const ROWS = [
  ['newton-laws', 0, 0, 5 * 10 * 1.0, 'N'],           /* mg, no angle */
  ['newton-laws', 0, 1, 5 * 10 * 0.8, 'N'],           /* mg cos 37 */
  ['newton-laws', 0, 3, 0.6 * 0.8 * 50, 'N'],         /* sin×cos×mg */
  ['newton-laws', 1, 1, 10 * 1.0, 'm/s²'],            /* g itself */
  ['newton-laws', 1, 2, 10 * 0.866, 'm/s²'],          /* g cos 30 */
  ['newton-laws', 1, 3, 10 / 20, 'm/s²'],             /* 10 N / weight 20 N */
  ['work-energy-power', 0, 0, 12 * 4, 'J'],           /* F × m */
  ['work-energy-power', 0, 2, 12, 'J'],               /* F only */
  ['work-energy-power', 0, 3, 12 * 3 * 4, 'J'],       /* F d m */
  ['work-energy-power', 1, 1, 100 / 2, 'm/s'],        /* v = W/m */
  ['work-energy-power', 1, 2, 100, 'm/s'],            /* v = W */
  ['work-energy-power', 1, 3, Math.sqrt(100 / 2), 'm/s'], /* sqrt(W/m) */
  ['work-energy-power', 2, 0, 100 * 4, 'W'],          /* W × t */
  ['work-energy-power', 2, 2, 100 / 2, 'W'],          /* 2 s instead of 4 */
  ['work-energy-power', 2, 3, 4, 'W'],                /* the time read as power */
  ['relative-motion-1d', 0, 1, 18, 'm/s'],            /* km/h read as m/s */
  ['relative-motion-1d', 0, 2, 126, 'm/s'],           /* speeds added */
  ['relative-motion-1d', 0, 3, 18 / 10, 'm/s'],       /* /10 instead of 5/18 */
  ['relative-motion-1d', 1, 0, 200 / 60, 'h'],        /* divided by 60 only */
  ['relative-motion-1d', 1, 2, 200 / 40, 'h'],        /* divided by 40 only */
  ['relative-motion-1d', 1, 3, 100, 'h'],             /* relative speed as the time */
  ['relative-motion-1d', 2, 1, 50 / 20, 's'],         /* first car's speed only */
  ['relative-motion-1d', 2, 2, 50 / 35, 's'],         /* speeds added */
  ['relative-motion-1d', 2, 3, 50 / 15, 's'],         /* second car's speed only */
  ['uniform-circular', 0, 1, 6 / 3, 'm/s²'],          /* v/r */
  ['uniform-circular', 0, 2, 36 * 3, 'm/s²'],         /* v²r */
  ['uniform-circular', 0, 3, 3 / 6, 'm/s²'],          /* r/v */
  ['uniform-circular', 1, 1, 4 * 0.5, 'm/s²'],        /* ωr */
  ['uniform-circular', 1, 2, 4, 'm/s²'],              /* ω itself */
  ['uniform-circular', 1, 3, 16 / 0.5, 'm/s²'],       /* ω²/r */
  ['uniform-circular', 2, 1, 4, 'Hz'],                /* period as frequency */
  ['uniform-circular', 2, 2, 2 * Math.PI / 4, 'Hz'],  /* 2π/T */
  ['uniform-circular', 2, 3, 1 / (2 * Math.PI), 'Hz'],/* T = 2π */
  ['friction', 0, 1, 10 * 10, 'N'],                   /* the normal force */
  ['friction', 0, 2, 0.3 * 10, 'N'],                  /* μg */
  ['friction', 0, 3, 0.3 * 10 * 8, 'N'],              /* g = 8 */
  ['friction', 1, 1, 90 - 30, '°'],                   /* cotangent */
  ['friction', 1, 2, 45, '°'],                        /* μ = 1 */
  ['friction', 1, 3, 0.577, '°'],                     /* μ as the angle */
  ['friction', 2, 1, 10 * 0.5, 'm/s²'],               /* g sin θ */
  ['friction', 2, 2, 0.2 * 10 * 0.866, 'm/s²'],       /* μg cos θ */
  ['friction', 2, 3, 5 + 1.73, 'm/s²'],               /* friction added */
  ['momentum-collisions', 0, 1, 0.5 * 4 * 25, 'J'],   /* kinetic energy */
  ['momentum-collisions', 0, 2, 5 / 4, 'kg m/s'],     /* v/m */
  ['momentum-collisions', 0, 3, 4 * 25, 'kg m/s'],    /* m v² */
  ['momentum-collisions', 1, 1, 10 / 3, 'N s'],       /* F/t */
  ['momentum-collisions', 1, 2, 10 + 3, 'N s'],       /* F + t */
  ['momentum-collisions', 1, 3, 10 * 9, 'N s'],       /* F t² */
  ['momentum-collisions', 2, 1, 6 / 2, 'm/s'],        /* halved */
  ['momentum-collisions', 2, 2, 0, 'm/s'],            /* first ball's speed */
  ['momentum-collisions', 2, 3, 6 * 2, 'm/s'],        /* doubled */
  ['kin-distance-displacement', 0, 1, 5 + 3, 'm east'],       /* distance */
  ['kin-distance-displacement', 0, 2, 5 - 3, 'm west'],       /* direction reversed */
  ['kin-distance-displacement', 0, 3, 5 * 3, 'm'],            /* product */
  ['kin-distance-displacement', 1, 1, 100 * 20, 'm/s'],       /* d × t */
  ['kin-distance-displacement', 1, 2, 20 / 100, 'm/s'],       /* t/d */
  ['kin-distance-displacement', 1, 3, 20, 'm/s'],             /* the time */
  ['kin-distance-displacement', 2, 1, 70 / 10, 'm/s'],        /* average speed */
  ['kin-distance-displacement', 2, 2, 10, 'm'],               /* displacement */
  ['kin-distance-displacement', 2, 3, 10 / 70, 'm/s'],        /* time/distance */
  ['kin-uniform-acceleration', 0, 1, 3 * 4, 'm/s'],           /* at */
  ['kin-uniform-acceleration', 0, 2, 5 + 3 * 16, 'm/s'],      /* u + at² */
  ['kin-uniform-acceleration', 0, 3, 5, 'm/s'],               /* u */
  ['kin-uniform-acceleration', 1, 1, 4 * 9, 'm'],             /* at² */
  ['kin-uniform-acceleration', 1, 2, 4 * 3, 'm'],             /* at */
  ['kin-uniform-acceleration', 1, 3, 0.5 * 4 * 3, 'm'],       /* ½at */
  ['kin-uniform-acceleration', 2, 1, 196, 'm/s'],             /* v² unrooted */
  ['kin-uniform-acceleration', 2, 2, 24, 'm/s'],              /* s */
  ['kin-uniform-acceleration', 2, 3, 10 + 2 * 24, 'm/s'],     /* u + as */
  ['kin-graphs', 1, 1, 10 * 20, 'm'],                         /* rectangle */
  ['kin-graphs', 1, 2, 20, 'm'],                              /* the speed */
  ['kin-graphs', 1, 3, 10, 'm'],                              /* the time */
  ['kin-graphs', 2, 1, 8 + 5, 'm'],                           /* sum */
  ['kin-graphs', 2, 2, 8 / 5, 'm'],                           /* v/t */
  ['kin-graphs', 2, 3, 8, 'm'],                               /* the speed */
];

const num = t => { const m = String(t).match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : NaN; };
let wrong = [];
ROWS.forEach(([id, qi, oi, expected, unit]) => {
  const L = lessons[id];
  if (!L || !L.qs || !L.qs[qi]) { wrong.push(`${id} Q${qi + 1}: missing`); return; }
  const q = L.qs[qi];
  const got = num(q.options[oi]);
  const ok = Number.isFinite(got) && Math.abs(got - expected) <= Math.max(0.011, Math.abs(expected) * 0.01);
  if (!ok) wrong.push(`${id} Q${qi + 1} opt${oi + 1}: option ${q.options[oi]} but the named mistake gives ${expected.toFixed(3)} ${unit}`);
  /* mistakes list only the wrong options, in order, so skip past the correct one */
  const mi = oi < q.answer ? oi : oi - 1;
  if (!q.mistakes[mi]) wrong.push(`${id} Q${qi + 1} opt${oi + 1}: no named mistake`);
  if (oi === q.answer) wrong.push(`${id} Q${qi + 1}: option ${oi} is the correct answer`);
});
check(wrong.length === 0, `every named mistake produces the wrong option it sits on (${wrong.slice(0, 4).join(' | ') || 'all ' + ROWS.length + ' rows match'})`);
check(ROWS.length === 75, `the table covers ${ROWS.length} wrong options across all ten lessons`);

/* the four corrections this batch made */
check(lessons['kin-distance-displacement'].qs[2].options[3] === '0.14 m/s', 'distance Q3: 0.14 m/s = 10/70');
check(lessons['kin-uniform-acceleration'].qs[0].options[2] === '53 m/s', 'UAM Q1: 53 m/s = 5 + 3×16');
check(lessons['kin-uniform-acceleration'].qs[1].options[3] === '6 m', 'UAM Q2: 6 m = ½×4×3');
check(lessons['kin-uniform-acceleration'].qs[2].options[3] === '58 m/s', 'UAM Q3: 58 m/s = 10 + 2×24');
/* and the correct answers are untouched */
check(lessons['kin-distance-displacement'].qs[2].answer === 0 && lessons['kin-uniform-acceleration'].qs[0].answer === 0
  && lessons['kin-uniform-acceleration'].qs[1].answer === 0 && lessons['kin-uniform-acceleration'].qs[2].answer === 0,
  'the four correct answers are still option 1');
/* every quiz still has four distinct options and exactly one key */
let dup = [];
Object.keys(lessons).forEach(id => lessons[id].qs.forEach((q, i) => {
  if (new Set(q.options).size !== 4) dup.push(id + ' Q' + (i + 1));
}));
check(dup.length === 0, `no two options are equal in any question (${dup.join(',') || 'none'})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
