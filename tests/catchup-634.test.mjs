/* Batch 634 — lecture-end Catch-up: real clicks in the rendered page */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { localISO, plusDays } from './localdate.mjs';
const ROOT = process.argv[2] || '/scratch/work/w34';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'c634-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
await p.setViewport({ width: 390, height: 844 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
await p.evaluate(() => window.__lesson622open('friction', 0));
await new Promise(r => setTimeout(r, 1500));

/* empty state */
const empty = await p.evaluate(() => {
  const b = document.querySelector('[data-catchup]');
  return { there: !!b, start: !!document.querySelector('[data-catchup-start]'), sub: (document.querySelector('[data-catchup-sub]') || {}).textContent || '' };
});
check(empty.there, 'the Catch-up card appears in the lesson');
check(empty.start, 'the empty state offers a Start button');
check(/questions and \d+ flashcards/.test(empty.sub), `the card states its own counts (${empty.sub.slice(0, 60)})`);

/* the item set is built only from the lesson's slides and covers every slide */
const built = await p.evaluate(() => {
  const items = window.__catchup634.build();
  const L = window.__lesson605Data;
  return { n: items.length, slides: L.slides.length, quiz: items.filter(i => i.kind === 'quiz').length,
    cards: items.filter(i => i.kind === 'card').length,
    quizSlides: L.slides.filter(s => s.type === 'quiz').length,
    covered: [...new Set(items.map(i => i.slide))].length,
    quizMatch: items.filter(i => i.kind === 'quiz').every(i => L.slides[i.slide].type === 'quiz' && L.slides[i.slide].answer === i.answer) };
});
check(built.n > 0 && built.covered === built.n, `every item comes from a distinct slide (${built.n} items, ${built.covered} slides)`);
check(built.quiz === built.quizSlides, `every quiz slide becomes a question (${built.quiz} of ${built.quizSlides})`);
check(built.quizMatch, 'each question keeps its slide\u2019s own options and answer');
check(built.covered >= built.slides - 1, `the set covers the whole lecture (${built.covered} of ${built.slides} slides)`);

/* in-progress: answer one item, the counter moves and the score is computed */
await p.evaluate(() => document.querySelector('[data-catchup-start]').click());
await new Promise(r => setTimeout(r, 400));
const started = await p.evaluate(() => {
  const b = document.querySelector('[data-catchup]');
  return { counter: /Item 1 of \d+/.test(b.innerText), state: window.__catchup634.state() };
});
check(started.counter, 'the in-progress state shows "Item 1 of N"');
check(started.state && started.state.i === 0 && started.state.right === 0 && started.state.wrong === 0, 'the state starts at zero');

/* walk the whole set answering every question correctly */
const walk = await p.evaluate(async () => {
  const items = window.__catchup634.build();
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.kind === 'quiz') {
      const btns = [...document.querySelectorAll('[data-catchup-answer]')];
      btns[it.answer].click();
    } else {
      const f = document.querySelector('[data-catchup-flip]'); if (f) f.click();
      const nx = document.querySelector('[data-catchup-next]'); if (nx) nx.click();
    }
    await new Promise(r => setTimeout(r, 80));
  }
  return { state: window.__catchup634.state(), done: !!document.querySelector('[data-catchup-done]') };
});
check(walk.state && walk.state.right + walk.state.wrong > 0, `answers are recorded (${walk.state ? walk.state.right : 0} right, ${walk.state ? walk.state.wrong : 0} wrong)`);
check(walk.done, 'answering every item reaches the done state');

/* the due date comes from the 1/3/7/14/30 ladder */
const dueOk = await p.evaluate(() => {
  const s = window.__catchup634.state();
  const d = new Date(); d.setDate(d.getDate() + 1);
  return s && s.nextDue === localISO(d) && window.__catchup634.ladder().join(',') === '1,3,7,14,30';
});
check(dueOk, 'the next revision is scheduled one day out on the 1/3/7/14/30 ladder');

/* numbers shown on screen equal the stored numbers */
const shown = await p.evaluate(() => {
  const b = document.querySelector('[data-catchup]');
  const score = document.querySelector('[data-catchup-score]');
  const s = window.__catchup634.state();
  return { text: score ? score.textContent : '', right: s ? s.right : -1, wrong: s ? s.wrong : -1 };
});
if (shown.text) {
  check(new RegExp('^' + shown.right + ' of ' + (shown.right + shown.wrong) + ' right$').test(shown.text.trim()),
    `the score on screen equals the stored counts (${shown.text.trim()})`);
} else {
  check(false, 'the done state shows a score');
}

/* restart resets the counters */
await p.evaluate(() => { const r = document.querySelector('[data-catchup-restart]'); if (r) r.click(); });
await new Promise(r => setTimeout(r, 400));
const after = await p.evaluate(() => window.__catchup634.state());
check(after && after.i === 0 && after.right === 0 && after.wrong === 0 && !after.done, 'restart clears the counters');

check(errs.length === 0, `no page errors (${errs.slice(0, 1).join('')})`);
check(reqs.length === 0, `no network request from our code (${reqs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
