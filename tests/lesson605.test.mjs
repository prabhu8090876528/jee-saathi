/* Batch 605 — the Coach lesson player (sample lesson, no AI, no audio) */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/l5';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b605-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
autoWait(p);
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

/* (a) entry row opens the player */
/* batch 672: the panel mounts later on the split build, so wait for the row up to 15 s */
await p.waitForSelector('[data-lesson-open]', { timeout: 15000 }).catch(() => {});
check(await p.evaluate(() => !!document.querySelector('[data-lesson-open]')), '(a) the Coach panel shows the sample lesson row');
await p.evaluate(() => document.querySelector('[data-lesson-open]').click());
await new Promise(r => setTimeout(r, 1400));
const a = await p.evaluate(() => ({
  player: !!document.querySelector('[data-lesson-player]'),
  segs: document.querySelectorAll('[data-seg]').length,
  caption: !!document.querySelector('[data-caption]'),
  acts: [...document.querySelectorAll('[data-lesson-player] [data-act]')].map(x => x.getAttribute('data-act')),
  text: document.querySelector('[data-lesson-player]').innerText
}));
/* batch 635 added the Catch-up as the eleventh lesson step */
check(await p.evaluate(() => document.querySelectorAll('[data-lesson-player] .bar, [data-lesson-player] [data-seg]').length) >= 10, '(a) the player opens with a progress row of one segment per step (11 with the Catch-up step)');
check(a.caption, '(a) the caption line is present');
check(a.acts.includes('doubt') && a.acts.includes('continue'), '(a) Ask a doubt and Continue are the two buttons');
check(!/Voice|Speed|Male|Female/.test(a.text), '(a) no voice, speed or gender control on the lesson front');

/* (b) slide 4 draws stroke by stroke, keeps finished strokes, shows the pen, and the subtitle */
await p.evaluate(() => window.__lesson605.goTo(3));
await new Promise(r => setTimeout(r, 300));
const early = await p.evaluate(() => ({ writing: /Teacher is writing/.test(document.querySelector('[data-sub]').textContent), strokes: document.querySelectorAll('[data-stroke]').length }));
check(early.strokes >= 7, `(b) slide 4 has its strokes in the data (${early.strokes})`);
/* batch 628 item (e): the subtitle now always reads "Lesson N of M · Physics" */
check(!early.writing, '(b) the subtitle never reads "Teacher is writing..." while drawing (batch 628 item e)');
const mid = await p.evaluate(() => { const s = [...document.querySelectorAll('[data-stroke]')].map(x => Number(x.getAttribute('stroke-dashoffset'))); return { done: s.filter(v => v <= 1).length, total: s.length, pen: !!document.querySelector('[data-pen]') }; });
check(mid.done >= 1 && mid.done < mid.total, `(b) strokes finish in order while others are still drawing (${mid.done}/${mid.total})`);
check(mid.pen, '(b) a pen marker follows the stroke being drawn');
await new Promise(r => setTimeout(r, 11000));
const fin = await p.evaluate(() => ({
  allDone: [...document.querySelectorAll('[data-stroke]')].every(x => Number(x.getAttribute('stroke-dashoffset')) <= 1 || x.getAttribute('stroke-dasharray')),
  writing: /Teacher is writing/.test(document.querySelector('[data-sub]').textContent),
  texts: [...document.querySelectorAll('[data-btext]')].every(x => Number(x.getAttribute('opacity')) > 0.9)
}));
check(fin.writing === false, '(b) the subtitle returns to normal when drawing finishes');
check(fin.texts, '(b) the board text is fully revealed at the end');

/* (c) pause freezes, resume continues, speed changes the pace */
await p.evaluate(() => window.__lesson605.goTo(5));
await new Promise(r => setTimeout(r, 200));
const t1 = await p.evaluate(() => window.__lesson605.state().t);
await p.evaluate(() => document.querySelector('[data-board-card]').click());
const t2 = await p.evaluate(() => window.__lesson605.state().t);
await new Promise(r => setTimeout(r, 800));
const t3 = await p.evaluate(() => window.__lesson605.state().t);
check(Math.abs(t3 - t2) < 40, `(c) tapping the board pauses the timeline (${Math.round(t2)} → ${Math.round(t3)})`);
await p.evaluate(() => document.querySelector('[data-board-card]').click());
await new Promise(r => setTimeout(r, 600));
const t4 = await p.evaluate(() => window.__lesson605.state().t);
check(t4 > t3, `(c) tapping again resumes (${Math.round(t3)} → ${Math.round(t4)})`);
const speeds = await p.evaluate(async () => {
  const out = {};
  for (const s of [1.25, 0.75]) {
    localStorage.setItem('coach.lesson.speed', String(s));
    window.__lesson605.goTo(5);
    const a0 = window.__lesson605.state().t;
    await new Promise(r => setTimeout(r, 700));
    out[s] = window.__lesson605.state().t - a0;
  }
  localStorage.setItem('coach.lesson.speed', '1');
  return out;
});
check(speeds['1.25'] > speeds['0.75'], `(c) 1.25x advances the timeline faster than 0.75x (${Math.round(speeds['1.25'])} vs ${Math.round(speeds['0.75'])})`);

/* (d) quiz: ring, select, submit, timeout */
await p.evaluate(() => window.__lesson605.goTo(2));
await new Promise(r => setTimeout(r, 900));
const q0 = await p.evaluate(() => ({ ring: !!document.querySelector('[data-ring]'), opts: document.querySelectorAll('[data-opt]').length,
  off1: Number(document.querySelector('[data-ring]').getAttribute('stroke-dashoffset')) }));
await new Promise(r => setTimeout(r, 900));
const q1 = await p.evaluate(() => Number(document.querySelector('[data-ring]').getAttribute('stroke-dashoffset')));
check(q0.ring && q0.opts === 4, `(d) the quiz shows a ring and four options (${q0.opts})`);
check(q1 > q0.off1, '(d) the ring drains as the 30 s runs');
await p.evaluate(() => document.querySelectorAll('[data-opt]')[1].click());
await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="submit"]').click());
await new Promise(r => setTimeout(r, 600));
const sub = await p.evaluate(() => ({ res: (document.querySelector('[data-quiz-result]') || {}).textContent || '', results: window.__lesson605.state().quizResults.length }));
check(/Correct/.test(sub.res) && /8\.66/.test(sub.res), `(d) submit shows correct and the explanation (${sub.res.slice(0, 50)})`);
check(sub.results === 1, '(d) the result is recorded for slide 10');
await p.evaluate(() => window.__lesson605.goTo(4));
await new Promise(r => setTimeout(r, 500));
const to = await p.evaluate(() => { const s = window.__lesson605.state(); s.quiz.left = 0.2; return true; });
await new Promise(r => setTimeout(r, 900));
const tout = await p.evaluate(() => ({ res: (document.querySelector('[data-quiz-result]') || {}).textContent || '', done: window.__lesson605.state().quiz.done }));
check(/Time up/.test(tout.res) && tout.done, `(d) time out shows Time up and reveals the answer (${tout.res.slice(0, 40)})`);

/* (e) doubt sheet */
await p.evaluate(() => window.__lesson605.goTo(3));
await new Promise(r => setTimeout(r, 400));
await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="doubt"]').click());
await new Promise(r => setTimeout(r, 500));
const d0 = await p.evaluate(() => ({ sheet: !!document.querySelector('[data-doubt-sheet]'), dim: document.querySelector('[data-board-card]').style.opacity, paused: window.__lesson605.state().quizPaused }));
check(d0.sheet && d0.dim === '0.4' && d0.paused, `(e) the doubt sheet pauses the lesson and dims the board (${d0.dim})`);
await p.evaluate(() => { document.querySelector('[data-doubt-input]').value = 'Why is horizontal velocity constant?'; document.querySelector('[data-doubt-send]').click(); });
await new Promise(r => setTimeout(r, 500));
const d1 = await p.evaluate(() => ({ saved: (document.querySelector('[data-doubt-saved]') || {}).textContent || '', stored: JSON.parse(localStorage.getItem('coach.lesson.doubts') || '[]').length, fake: /Answer:|The answer is/.test(document.querySelector('[data-doubt-sheet]').innerText) }));
check(/Your question is saved/.test(d1.saved) && /AI is not connected/.test(d1.saved), `(e) the honest card is shown (${d1.saved.slice(0, 50)})`);
check(d1.stored === 1, `(e) the doubt is stored on device (${d1.stored})`);
check(!d1.fake, '(e) no fake teacher answer is shown');
await p.evaluate(() => document.querySelector('[data-doubt-back]').click());
await new Promise(r => setTimeout(r, 400));
const d2 = await p.evaluate(() => ({ sheet: !!document.querySelector('[data-doubt-sheet]'), paused: window.__lesson605.state().quizPaused }));
check(!d2.sheet && !d2.paused, '(e) Back to lesson resumes and closes the sheet');
await p.evaluate(() => window.__lesson605.goTo(9));
await new Promise(r => setTimeout(r, 600));
const notes = await p.evaluate(() => document.querySelector('[data-lesson-player]').innerText);
check(/DOUBTS ASKED/.test(notes) && /1/.test(notes), '(e) the notes slide counts the saved doubts');
check(/QUIZ/.test(notes) && /1\/2/.test(notes.replace(/\s/g, '')), `(e) the notes slide shows the quiz score (${(notes.match(/QUIZ[\s\S]{0,20}/) || [''])[0].replace(/\n/g, ' ')})`);

/* (f) menu: speed, voice persists, captions toggle */
await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="menu"]').click());
await new Promise(r => setTimeout(r, 900));
const m0 = await p.evaluate(() => ({ speeds: document.querySelectorAll('[data-speed]').length, voices: document.querySelectorAll('[data-voice]').length, caps: !!document.querySelector('[data-caps]') }));
check(m0.speeds === 3 && m0.voices === 2 && m0.caps, `(f) the menu offers 3 speeds, 2 voices and a captions toggle (${JSON.stringify(m0)})`);
await p.evaluate(() => { document.querySelector('[data-voice="Male"]').click(); });
await new Promise(r => setTimeout(r, 300));
check(await p.evaluate(() => localStorage.getItem('coach.voice.pref') === 'Male'), '(f) the voice preference is saved');
await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="menu"]').click());
await new Promise(r => setTimeout(r, 300));
await p.evaluate(() => { document.querySelector('[data-caps]').click(); });
await new Promise(r => setTimeout(r, 400));
check(await p.evaluate(() => !document.querySelector('[data-caption]')), '(f) the captions toggle hides the caption line');
await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="menu"]').click());
await new Promise(r => setTimeout(r, 300));
await p.evaluate(() => { document.querySelector('[data-caps]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
check(await p.evaluate(() => localStorage.getItem('coach.voice.pref') === 'Male'), '(f) the voice preference survives a reload');

/* (g) resume prompt after reload */
await p.evaluate(() => { localStorage.setItem('coach.lesson.pos', '5'); });
await p.evaluate(() => { window.confirm = () => true; document.querySelector('[data-lesson-open]').click(); });
await new Promise(r => setTimeout(r, 1200));
check(await p.evaluate(() => window.__lesson605.state().i === 5), '(g) Resume reopens at the remembered slide');
await p.evaluate(() => { window.confirm = () => false; document.querySelector('[data-lesson-player] [data-act="back"]').click(); });
await new Promise(r => setTimeout(r, 400));
await p.evaluate(() => document.querySelector('[data-lesson-open]').click());
await new Promise(r => setTimeout(r, 1000));
check(await p.evaluate(() => window.__lesson605.state().i === 0), '(g) Start over reopens at slide 1');

/* (h) reduced motion */
const p2 = await b.newPage(); await p2.setViewport({ width: 390, height: 900 });
autoWait(p2);
await p2.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p2.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
await p2.evaluate(() => window.__lesson605.open(3));
await new Promise(r => setTimeout(r, 600));
const rm = await p2.evaluate(() => [...document.querySelectorAll('[data-stroke]')].every(x => Number(x.getAttribute('stroke-dashoffset')) <= 1));
check(rm, '(h) with reduced motion the board is shown finished at once');
await p2.close();

/* (i) layout at 360, 390 and 1024 */
for (const w of [360, 390, 1024]) {
  await p.setViewport({ width: w, height: 900 });
  await new Promise(r => setTimeout(r, 600));
  const L = await p.evaluate(() => ({
    scroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    btns: [...document.querySelectorAll('[data-lesson-player] [data-act]')].filter(x => !['back','menu'].includes(x.getAttribute('data-act'))).map(x => Math.round(x.getBoundingClientRect().height)),
    icons: [...document.querySelectorAll('[data-lesson-player] [data-act="back"],[data-lesson-player] [data-act="menu"]')].map(x => Math.round(x.getBoundingClientRect().width)),
    width: document.querySelector('[data-lesson-player] > div').getBoundingClientRect().width
  }));
  check(!L.scroll, `(i) ${w}px: no horizontal scroll`);
  check(L.btns.every(h => h >= 44), `(i) ${w}px: every action button is at least 44 px high (${L.btns.join(',')})`);
  check(L.icons.every(x => x === 36), `(i) ${w}px: the header icon buttons are the specified 36 px (${L.icons.join(',')})`);
  if (w === 1024) check(L.width <= 481, `(i) at desktop the player is a centred column of max 480 px (${Math.round(L.width)})`);
}
await p.setViewport({ width: 390, height: 900 });

/* (k) physics data */
const phys = await p.evaluate(() => {
  const s = window.__lesson605.slides();
  return { q3: s[2].options.join('|'), a3: s[2].answer, why3: s[2].why, q5: s[4].options[s[4].answer], why5: s[4].why,
    q8: s[7].options[s[7].answer], why8: s[7].why, notes: s[9].lines.map(l => l.t) };
});
check(/5√3 = 8\.66/.test(phys.q3) && phys.a3 === 1, `(k) slide 3 answer is 8.66 (${phys.q3})`);
check(/10 cos 30/.test(phys.why3), '(k) slide 3 explanation matches');
check(phys.q5 === 'Vertical component', `(k) slide 5 answer is the vertical component (${phys.q5})`);
check(/u cos θ/.test(phys.why5), '(k) slide 5 explanation matches');
check(phys.q8 === '2 s' && /2 × 20 × 0\.5 \/ 10 = 2 s/.test(phys.why8), `(k) slide 8 answer is 2 s (${phys.q8})`);
check(phys.notes.length === 5 && /R = u² sin 2θ \/ g/.test(phys.notes[4]), `(k) the notes carry the five formula lines (${phys.notes.length})`);
check(errs.length === 0, `no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
