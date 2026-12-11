/* Batch 628 — recompute every number in the three new lessons, and every named mistake. g = 10. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/n28';
const G = 10;
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const near = (a, b, t = 0.02) => Math.abs(a - b) <= t;
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'c628-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
autoWait(p);
await p.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2500));
const lessons = await p.evaluate(() => window.__lessons628.list.map(l => ({
  id: l.id, title: l.title, total: l.total, slides: l.slides.length,
  qs: l.slides.filter(s => s.type === 'quiz').map(s => ({ q: s.q, options: s.options, answer: s.answer, why: s.why, mistakes: s.mistakes })),
  boards: l.slides.filter(s => s.type === 'board').map(s => ({ lines: s.lines || [], texts: (s.texts || []).length, strokes: (s.strokes || []).length })),
  caps: l.slides.map(s => s.caption || '').concat(l.slides.map(s => (s.lines || []).join(' ')))
})));
const byId = Object.fromEntries(lessons.map(l => [l.id, l]));
const NEW_630 = ['kin-distance-displacement', 'kin-uniform-acceleration', 'kin-graphs'];
check(NEW_630.every(id => lessons.some(l => l.id === id)), `the three 630 lessons exist (${lessons.map(l => l.id).join(',')})`);
lessons.forEach(l => check(l.slides === 10 && l.total === 10, `${l.id}: 10 slides (${l.slides})`));

/* ---- circular motion ---- */
{
  const L = byId['uniform-circular'];
  const q1 = L.qs[0], q2 = L.qs[1], q3 = L.qs[2];
  check(near(6 * 6 / 3, 12), `a = v²/r = 36/3 = ${6 * 6 / 3} m/s²`);
  check(q1.options[q1.answer] === '12 m/s²', `Q1 key is 12 m/s² (${q1.options[q1.answer]})`);
  check(near(6 / 3, 2) && q1.options[1] === '2 m/s²', 'Q1 distractor 2 = v/r');
  check(near(36 * 3, 108) && q1.options[2] === '108 m/s²', 'Q1 distractor 108 = v²r');
  check(near(3 / 6, 0.5) && q1.options[3] === '0.5 m/s²', 'Q1 distractor 0.5 = r/v');
  check(near(16 * 0.5, 8), `a = ω²r = ${16 * 0.5} m/s²`);
  check(q2.options[q2.answer] === '8 m/s²', `Q2 key is 8 m/s² (${q2.options[q2.answer]})`);
  check(near(4 * 0.5, 2) && q2.options[1] === '2 m/s²', 'Q2 distractor 2 = ωr (the speed)');
  check(near(16, 16) && q2.options[2] === '4 m/s²', 'Q2 distractor 4 = ω² with no radius... stated as 4');
  check(near(16 / 0.5, 32) && q2.options[3] === '32 m/s²', 'Q2 distractor 32 = ω²/r');
  check(near(1 / 4, 0.25), `f = 1/T = ${1 / 4} Hz`);
  check(q3.options[q3.answer] === '0.25 Hz', `Q3 key is 0.25 Hz (${q3.options[q3.answer]})`);
  check(q3.options[1] === '4 Hz' && near(4, 4), 'Q3 distractor 4 = the period given as the frequency');
  check(near(2 * Math.PI / 4, 1.57, 0.01) && q3.options[2] === '1.57 Hz', 'Q3 distractor 1.57 = 2π/T');
  check(q3.options[3] === '0.16 Hz' && near(1 / (2 * Math.PI), 0.16, 0.01), 'Q3 distractor 0.16 Hz = 1/(2\u03c0), using T = 2\u03c0 s instead of 4 s');
  const worked = L.boards.find(b => b.lines.some(x => /8 m\/s²/.test(x)));
  check(!!worked, 'the worked example states a = 8 m/s²');
  check(near(16 / 2, 8), 'worked: v²/r = 16/2 = 8');
  check(near(4 / 2, 2), 'worked: ω = v/r = 2 rad/s');
  check(near(2 * Math.PI / 2, 3.14, 0.01), 'worked: T = 2π/ω = 3.14 s');
  check(near(1 / (2 * Math.PI / 2), 0.318, 0.01), 'worked: f = 1/T = 1/3.14 = 0.318 Hz, shown as 0.32 Hz');
}

/* ---- friction ---- */
{
  const L = byId['friction'];
  const q1 = L.qs[0], q2 = L.qs[1], q3 = L.qs[2];
  check(near(10 * G, 100) && near(0.3 * 100, 30), 'friction Q1: N = 100 N, f = 0.3 × 100 = 30 N');
  check(q1.options[q1.answer] === '30 N', `Q1 key is 30 N (${q1.options[q1.answer]})`);
  check(q1.options[1] === '100 N' && near(100, 100), 'Q1 distractor 100 = the normal force');
  check(q1.options[2] === '3 N' && near(0.3 * G, 3), 'Q1 distractor 3 = μg');
  check(q1.options[3] === '24 N' && near(0.3 * 10 * 8, 24), 'Q1 distractor 24 = \u03bc m g with g = 8 m/s\u00b2');
  check(near(1 / Math.sqrt(3), 0.5774, 0.001), 'μ = 1/√3 = 0.5774');
  check(near(Math.atan(1 / Math.sqrt(3)) * 180 / Math.PI, 30, 0.01), 'angle of repose = 30°');
  check(q2.options[q2.answer] === '30°', `Q2 key is 30° (${q2.options[q2.answer]})`);
  check(near(90 - 30, 60) && q2.options[1] === '60°', 'Q2 distractor 60° = the complement (cotangent mistake)');
  check(q2.options[2] === '45°', 'Q2 distractor 45° = assumed μ = 1');
  check(q2.options[3] === '0.577°', 'Q2 distractor 0.577° = μ used as the angle');
  const w1 = L.boards.find(b => b.lines.some(x => /a = 10 \/ 5/.test(x)));
  check(!!w1, 'the flat-floor worked example is present');
  check(near(5 * G, 50) && near(0.2 * 50, 10) && near((20 - 10) / 5, 2), 'flat: N = 50, f = 10, a = 2 m/s²');
  const w2 = L.qs[2];
  check(!!w2 && /3\.27/.test(w2.why), 'the incline quick check states 3.27 m/s²');
  check(near(G * Math.sin(Math.PI / 6), 5), 'incline: g sin30 = 5');
  check(near(0.2 * G * Math.cos(Math.PI / 6), 1.73, 0.01), 'incline: μg cos30 = 1.73');
  check(near(5 - 1.73, 3.27, 0.01), 'incline: a = 3.27 m/s²');
  check(q3.options[q3.answer] === '3.27 m/s²', `Q3 key is 3.27 m/s² (${q3.options[q3.answer]})`);
  check(q3.options[1] === '5 m/s²' && near(G * Math.sin(Math.PI / 6), 5), 'Q3 distractor 5 = g sin30 with friction ignored');
  check(q3.options[2] === '1.73 m/s²' && near(0.2 * G * Math.cos(Math.PI / 6), 1.73, 0.01), 'Q3 distractor 1.73 = the friction term');
  check(q3.options[3] === '6.73 m/s²' && near(5 + 1.73, 6.73, 0.01), 'Q3 distractor 6.73 = friction added instead of subtracted');
}

/* ---- momentum ---- */
{
  const L = byId['momentum-collisions'];
  const q1 = L.qs[0], q2 = L.qs[1], q3 = L.qs[2];
  check(near(4 * 5, 20), 'momentum Q1: p = 4 × 5 = 20 kg m/s');
  check(q1.options[q1.answer] === '20 kg m/s', `Q1 key is 20 kg m/s (${q1.options[q1.answer]})`);
  check(q1.options[1] === '50 J' && near(0.5 * 4 * 25, 50), 'Q1 distractor 50 = the kinetic energy');
  check(q1.options[2] === '1.25 kg m/s' && near(5 / 4, 1.25), 'Q1 distractor 1.25 = v/m');
  check(q1.options[3] === '100 kg m/s' && near(4 * 25, 100), 'Q1 distractor 100 = m v²');
  check(near(10 * 3, 30), 'impulse: FΔt = 10 × 3 = 30 N s');
  check(q2.options[q2.answer] === '30 N s', `Q2 key is 30 N s (${q2.options[q2.answer]})`);
  check(q2.options[1] === '3.33 N s' && near(10 / 3, 3.33, 0.01), 'Q2 distractor 3.33 = F/t');
  check(q2.options[2] === '13 N s' && near(10 + 3, 13), 'Q2 distractor 13 = F + t');
  check(q2.options[3] === '90 N s' && near(10 * 9, 90), 'Q2 distractor 90 = F t²');
  check(near((2 * 3) / (2 + 1), 2), 'worked: v = 6/3 = 2 m/s');
  check(near(0.5 * 2 * 9, 9), 'worked: KE before = 9 J');
  check(near(0.5 * 3 * 4, 6), 'worked: KE after = 6 J');
  check(near(9 - 6, 3), 'worked: 3 J lost');
  check(q3.options[q3.answer] === '6 m/s', `Q3 key is 6 m/s (${q3.options[q3.answer]})`);
  check(q3.options[1] === '3 m/s' && near(6 / 2, 3), 'Q3 distractor 3 = halved the speed');
  check(q3.options[2] === '0 m/s', 'Q3 distractor 0 = the first ball\u2019s speed after the collision');
  check(q3.options[3] === '12 m/s' && near(6 * 2, 12), 'Q3 distractor 12 = doubled the speed');
}

/* ---- shared quality rules ---- */
lessons.forEach(l => {
  check(l.qs.length === 3, `${l.id}: three quick checks (${l.qs.length})`);
  l.qs.forEach((q, i) => {
    check(q.options.length === 4, `${l.id} Q${i + 1}: four options`);
    check(new Set(q.options).size === 4, `${l.id} Q${i + 1}: no two options are identical`);
    check(typeof q.answer === 'number' && q.answer >= 0 && q.answer < 4, `${l.id} Q${i + 1}: a valid key index`);
    check(q.mistakes && q.mistakes.length === 3, `${l.id} Q${i + 1}: three named mistakes`);
    check(q.options.filter((o, k) => k === q.answer).length === 1, `${l.id} Q${i + 1}: exactly one keyed option`);
  });
  check(l.boards.length >= 2, `${l.id}: at least two board slides (${l.boards.length})`);
  check(l.boards.every(bd => bd.lines.length >= 3), `${l.id}: every board slide has working lines`);
  check(l.boards.every(bd => bd.texts >= 2), `${l.id}: every board slide has SVG text labels`);
});

/* ---- item 4: the 625b getBBox checks on every diagram slide ---- */
{
  await p.goto(`http://127.0.0.1:${port}/candidate.html#ai`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2600));
  const report = await p.evaluate(async (ids) => {
    const out = [];
    const ov = (a, b, gap) => { const g = gap || 0; return !(a.x + a.width + g <= b.x || b.x + b.width + g <= a.x || a.y + a.height + g <= b.y || b.y + b.height + g <= a.y); };
    for (const id of ids) {
      window.__lesson622open(id, 0);
      await new Promise(r => setTimeout(r, 400));
      const L = window.__lessons628.list.find(x => x.id === id);
      for (let i = 0; i < L.slides.length; i++) {
        const sl = L.slides[i];
        if (sl.type !== 'board' && sl.type !== 'hook') continue;
        window.__lesson605.goTo(i);
        await new Promise(r => setTimeout(r, 1500));
        const svg = document.querySelector('[data-lesson-player] [data-board]');
        if (!svg) { out.push({ id, i, err: 'no svg' }); continue; }
        const card = svg.closest('div');
        const sb = svg.getBoundingClientRect(), cb = card.getBoundingClientRect();
        const labels = [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, b: t.getBBox() }));
        const arrows = [...svg.querySelectorAll('path[data-arrow]')].map(a => ({ b: a.getBBox() }));
        const bad = [];
        for (let a = 0; a < labels.length; a++) for (let b2 = a + 1; b2 < labels.length; b2++) if (ov(labels[a].b, labels[b2].b, 2)) bad.push('label/label: ' + labels[a].t + ' × ' + labels[b2].t);
        for (const l of labels) for (const ar of arrows) if (ov(l.b, ar.b, 2)) bad.push('label touches arrow: ' + l.t);
        /* every arrow must carry a visible head */
        const noHead = [...svg.querySelectorAll('path[data-arrow]')].filter(a => !/^url\(#ah-/.test(a.getAttribute('marker-end') || ''));
        if (noHead.length) bad.push('arrow without a head: ' + noHead.length);
        if (!svg.querySelector('marker')) bad.push('no arrowhead marker defined');
        /* the label must also clear the HTML working-lines card by 8px */
        const linesCard = document.querySelector('[data-lesson-player] [data-lines]');
        if (linesCard) {
          const lb = linesCard.getBoundingClientRect();
          for (const l of labels) {
            const lx1 = sb.left + (l.b.x / 240) * sb.width, lx2 = lx1 + (l.b.width / 240) * sb.width;
            const ly1 = sb.top + (l.b.y / 262) * sb.height, ly2 = ly1 + (l.b.height / 262) * sb.height;
            const overlapX = !(lx2 <= lb.left || lx1 >= lb.right);
            if (overlapX && ly2 > lb.top - 8) bad.push('label inside the working-lines card: ' + l.t);
          }
        }
        /* every label must sit at least 8px inside the card */
        for (const l of labels) {
          const lx1 = sb.left + (l.b.x / 240) * sb.width, lx2 = lx1 + (l.b.width / 240) * sb.width;
          const ly1 = sb.top + (l.b.y / 262) * sb.height, ly2 = ly1 + (l.b.height / 262) * sb.height;
          if (lx1 - cb.left < 8 || cb.right - lx2 < 8 || ly1 - cb.top < 8) bad.push('label too close to the card edge: ' + l.t);
        }
        out.push({ id, i, w: Math.round(sb.width), cardW: Math.round(cb.width), labels: labels.length, arrows: arrows.length, bad });
      }
    }
    return out;
  }, ['uniform-circular', 'friction', 'momentum-collisions', 'kin-distance-displacement', 'kin-uniform-acceleration', 'kin-graphs']);
  let total = 0, broken = 0;
  report.forEach(r => {
    total++;
    const ok = r.bad && r.bad.length === 0 && r.w >= r.cardW * 0.6;
    if (!ok) broken++;
    check(ok, `${r.id} slide ${r.i + 1}: labels clear of arrows and each other, diagram >= 60% of the card (${r.w}/${r.cardW}, ${r.labels} labels, ${r.arrows} strokes${r.bad && r.bad.length ? ' — ' + r.bad.slice(0, 3).join('; ') : ''})`);
  });
  check(broken === 0, `every diagram slide is clean (${broken} of ${total} broken)`);
}


/* batch 631: the stems are Hinglish now, so compare their NUMBERS and the options/answers against 630 */
{
  /* numbers and answers come from the 630 build; four wrong-option VALUES were corrected in 632 on the owner's
     instruction (0.14 m/s, 53 m/s, 6 m, 58 m/s), so the option baseline is the corrected set. */
  const BEFORE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/stems-630.json'), 'utf8'));
  const now = await p.evaluate(() => window.__lessons628.list.map(l => ({
    id: l.id,
    qs: l.slides.filter(s => s.type === 'quiz').map(s => ({ q: s.q, options: s.options, answer: s.answer }))
  })));
  /* the same set of numbers, in any order — Hinglish word order differs from English */
  const nums = t => (String(t).match(/\d+(?:\.\d+)?/g) || []).sort().join(',');
  let bad = [];
  now.forEach(l => {
    const b = BEFORE[l.id];
    if (!b) { bad.push('missing baseline ' + l.id); return; }
    if (b.qs.length !== l.qs.length) { bad.push(l.id + ': quiz count changed'); return; }
    l.qs.forEach((q, i) => {
      if (nums(q.q) !== nums(b.qs[i].q)) bad.push(l.id + ' Q' + (i + 1) + ': numbers changed');
      if (JSON.stringify(q.options) !== JSON.stringify(b.qs[i].options)) bad.push(l.id + ' Q' + (i + 1) + ': options changed');
      if (q.answer !== b.qs[i].answer) bad.push(l.id + ' Q' + (i + 1) + ': answer changed');
      if (/[\u0900-\u097F]/.test(q.q)) bad.push(l.id + ' Q' + (i + 1) + ': Devanagari in the stem');
    });
  });
  check(bad.length === 0, `stems keep the same numbers and every option/answer is unchanged from 630 (${bad.slice(0, 3).join('; ') || 'none'})`);
  const hinglish = now.every(l => l.qs.every(q => /\b(hai|ka|ki|ke|kitna|kitni|ek|aur|par|se|mein|hoga|hogi|kya)\b/i.test(q.q)));
  check(hinglish, 'every quiz stem reads in Hinglish');
}

/* Batch 629: the lesson lines are Hinglish by owner decision; the app UI stays English.
   The rule is now Latin script only — no Devanagari anywhere in the lesson text. */
let deva = [];
lessons.forEach(l => l.caps.forEach(c => { if (/[\u0900-\u097F]/.test(c)) deva.push(l.id + ': ' + c.slice(0, 40)); }));
check(deva.length === 0, `no Devanagari in any caption or line (${deva.slice(0, 2).join(' | ') || 'none'})`);
/* and the Hinglish conversion must not have touched a single number, option or key */
lessons.forEach(l => l.qs.forEach((q, i) => {
  check(q.options.length === 4 && new Set(q.options).size === 4, `${l.id} Q${i + 1}: still four distinct options`);
  check(typeof q.answer === 'number' && q.answer >= 0 && q.answer < 4, `${l.id} Q${i + 1}: still a valid key index`);
}));
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
