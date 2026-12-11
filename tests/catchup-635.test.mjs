/* Batch 635 — Catch-up as the last lesson step, honest scoring, real ladder movement */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { localISO, plusDays } from './localdate.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/x35';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'c635-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
await p.setViewport({ width: 390, height: 844 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
await p.evaluate(() => window.__lesson622open('friction', 0));
await new Promise(r => setTimeout(r, 1400));

const shape = await p.evaluate(() => {
  const L = window.__lesson605Data;
  return { n: L.slides.length, last: L.slides[L.slides.length - 1].type, total: L.total,
    items: window.__catchup635.items().length,
    q: window.__catchup635.items().filter(i => i.kind === 'q').length,
    c: window.__catchup635.items().filter(i => i.kind === 'c').length };
});
check(shape.last === 'catchup', `the Catch-up is the last lesson step (slide ${shape.n}, type ${shape.last})`);
check(shape.total === shape.n, `the lesson count includes the new step (${shape.total})`);
check(shape.q > 0 && shape.c > 0, `items come from the lecture (${shape.q} questions, ${shape.c} flashcards)`);

/* reach it with Continue and check it is inside the slide card, aligned with the rest */
await p.evaluate(() => window.__lesson605.goTo(window.__lesson605Data.slides.length - 1));
await new Promise(r => setTimeout(r, 1200));
const box = await p.evaluate(() => {
  const cu = document.querySelector('[data-catchup]');
  const slide = cu ? cu.closest('.card, [class*="card"]') || cu.parentElement : null;
  const r1 = cu ? cu.getBoundingClientRect() : null, r2 = slide ? slide.getBoundingClientRect() : null;
  return { there: !!cu, sameWidth: !!(r1 && r2) && Math.abs(r1.width - r2.width) < 2,
    sameLeft: !!(r1 && r2) && Math.abs(r1.left - r2.left) < 2 };
});
check(box.there, 'the Catch-up renders as a slide');
check(box.sameWidth && box.sameLeft, `it is aligned with the slide card (${box.sameWidth}, ${box.sameLeft})`);

/* all right: the lecture moves one step up the ladder */
await p.evaluate(() => document.querySelector('[data-catchup-start]').click());
await new Promise(r => setTimeout(r, 400));
const allRight = await p.evaluate(async () => {
  const items = window.__catchup635.items();
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.kind === 'q') { const bt = [...document.querySelectorAll('[data-catchup-answer]')]; bt[it.answer].click(); }
    else { const f = document.querySelector('[data-catchup-flip]'); if (f) f.click(); const n = document.querySelector('[data-catchup-next]'); if (n) n.click(); }
    await new Promise(r => setTimeout(r, 60));
  }
  const s = window.__catchup635.state();
  const d = new Date(); d.setDate(d.getDate() + 3);
  return { s, expect3: localISO(d), score: (document.querySelector('[data-catchup-score]') || {}).textContent || '',
    cards: (document.querySelector('[data-catchup-cards]') || {}).textContent || '' };
});
check(allRight.s && allRight.s.wrong === 0, 'an all-correct run records no wrong answers');
/* a first completion lands on step 1 (tomorrow); a second all-correct run climbs to step 2 (3 days) */
const d1 = new Date(); d1.setDate(d1.getDate() + 1);
check(allRight.s && allRight.s.stage === 0 && allRight.s.nextDue === localISO(d1),
  `the first all-correct run lands on ladder step 1 (${allRight.s && allRight.s.nextDue})`);
await p.evaluate(() => { const r = document.querySelector('[data-catchup-restart]'); if (r) r.click(); });
await new Promise(r => setTimeout(r, 300));
const climb = await p.evaluate(async () => {
  const items = window.__catchup635.items();
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.kind === 'q') { const bt = [...document.querySelectorAll('[data-catchup-answer]')]; bt[it.answer].click(); }
    else { const f = document.querySelector('[data-catchup-flip]'); if (f) f.click(); const n = document.querySelector('[data-catchup-next]'); if (n) n.click(); }
    await new Promise(r => setTimeout(r, 60));
  }
  return window.__catchup635.state();
});
const d3 = new Date(); d3.setDate(d3.getDate() + 3);
check(climb && climb.stage === 1 && climb.nextDue === localISO(d3),
  `a second all-correct run climbs one step up to 3 days (${climb && climb.nextDue})`);
check(/^\d+ of \d+ questions right$/.test(allRight.score.trim()), `the score counts questions only (${allRight.score.trim()})`);
check(/flashcards seen/.test(allRight.cards), `flashcards are reported as seen (${allRight.cards.trim()})`);

/* a wrong answer: the lecture comes back tomorrow */
await p.evaluate(() => { const r = document.querySelector('[data-catchup-restart]'); if (r) r.click(); });
await new Promise(r => setTimeout(r, 400));
const withWrong = await p.evaluate(async () => {
  const items = window.__catchup635.items();
  let wrongDone = false;
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.kind === 'q') {
      const bt = [...document.querySelectorAll('[data-catchup-answer]')];
      const pick = (!wrongDone && bt.length > 1) ? (it.answer === 0 ? 1 : 0) : it.answer;
      if (pick !== it.answer) wrongDone = true;
      bt[pick].click();
    } else { const f = document.querySelector('[data-catchup-flip]'); if (f) f.click(); const n = document.querySelector('[data-catchup-next]'); if (n) n.click(); }
    await new Promise(r => setTimeout(r, 60));
  }
  const s = window.__catchup635.state();
  const d = new Date(); d.setDate(d.getDate() + 1);
  return { s, expect1: localISO(d), wrongDone };
});
check(withWrong.s && withWrong.s.wrong > 0, `a wrong answer is recorded (${withWrong.s && withWrong.s.wrong})`);
check(withWrong.s && withWrong.s.nextDue === withWrong.expect1, `a wrong answer brings it back tomorrow (${withWrong.s && withWrong.s.nextDue})`);
check(withWrong.s && withWrong.s.stage === 0, 'a wrong answer resets to the first ladder step');
check(errs.length === 0, `no page errors (${errs.slice(0, 1).join('')})`);
check(reqs.length === 0, 'no network request from our code');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
