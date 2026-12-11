/* Batch 636 — the mixed mock builder uses the existing banks and the existing timed engine */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/y36';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'k636-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
await p.setViewport({ width: 390, height: 844 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/candidate.html#mocktest`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));

const there = await p.evaluate(() => { const e = document.querySelector('[data-mock636]');
  if (!e) return false;
  const cs = getComputedStyle(e), r = e.getBoundingClientRect();
  return e.offsetHeight > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0; });
check(there, 'the builder renders on its own screen and is visible');

const chapters = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('[data-mock-chapter]')];
  const ids = btns.map(x => x.getAttribute('data-mock-chapter'));
  const empty = ids.filter(id => {
    const pk = PACKS.find(x => x.id === id);
    return !pk || !(pk.questions || []).length;
  });
  return { n: btns.length, empty: empty.length, subs: [...document.querySelectorAll('[data-mock-subject]')].map(x => x.textContent) };
});
check(chapters.subs.length === 3, `three subjects offered (${chapters.subs.join(', ')})`);
check(chapters.n > 0, `chapters are offered (${chapters.n})`);
check(chapters.empty === 0, `every offered chapter has questions (${chapters.empty} empty)`);

/* the pool respects the subject filter */
const pool = await p.evaluate(() => {
  window.__mock636.setSubjects(['Physics']);
  const pl = window.__mock636.pool();
  return { n: pl.length, wrongSubject: pl.filter(x => x.subject !== 'Physics').length, av: window.__mock636.available() };
});
check(pool.n > 0 && pool.wrongSubject === 0, `the pool holds only the chosen subject (${pool.n} questions, ${pool.wrongSubject} wrong)`);
check(pool.av === pool.n, `the availability line equals the pool (${pool.av})`);

/* the started test has exactly the chosen count, and each id belongs to the subject */
const started = await p.evaluate(() => {
  window.__mock636.setSubjects(['Physics']);
  document.querySelector('[data-mock-count="10"]').click();
  document.querySelector('[data-mock-start]').click();
  return { run: window.__mock636Running, examActive: !!(window.__aiExam && window.__aiExam.active && window.__aiExam.active()),
    clock: !!document.querySelector('[data-exam-clock]') };
});
check(started.run && started.run.count === 10, `the started test has exactly the chosen count (${started.run && started.run.count})`);
check(started.examActive, 'the existing timed engine is running');
check(started.clock, 'the exam clock is on screen');
const owned = await p.evaluate(() => {
  const run = window.__mock636Running;
  const bad = run.ids.filter(id => { const pk = PACKS.find(x => id.indexOf(x.id + '-') === 0); return !pk || pk.subject !== 'Physics'; });
  return { n: run.ids.length, bad: bad.length, unique: new Set(run.ids).size };
});
check(owned.bad === 0, `every question belongs to the chosen subject (${owned.bad} outside)`);
check(owned.unique === owned.n, `no question repeats (${owned.n} ids, ${owned.unique} unique)`);

/* answer everything and check marks = 4 x right - 1 x wrong from the stored answers */
const marked = await p.evaluate(async () => {
  const n = window.__mock636Running.ids.length;
  /* batch 682: wait for the question to render before clicking it — a fixed 60 ms gap let a slow render swallow
     the click, so 4-5 of the 10 answers were never marked. The assertion is unchanged. */
  const waitFor = async (sel, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (document.querySelector(sel)) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
  for (let i = 0; i < n; i++) {
    await waitFor('[data-exam-pick]', 3000);
    const opts = [...document.querySelectorAll('[data-exam-pick]')];
    if (opts.length) opts[i === 1 ? (opts.length > 1 ? 1 : 0) : 0].click();
    const nx = document.querySelector('[data-exam-next]'); if (nx) nx.click();
    await new Promise(r => setTimeout(r, 120));
  }
  const sub = document.querySelector('[data-exam-submit]'); if (sub) sub.click();
  await new Promise(r => setTimeout(r, 800));
  const res = window.__aiExamResult;
  const rec = window.__mock636.record();
  const done = window.__aiExamDone;
  return { right: res ? res.correct : 0, wrong: res ? res.wrong : 0,
    marks: res ? res.correct * 4 - res.wrong : 0, rec, done: !!res, total: res && res.total };
});
check(marked.done, 'the exam finished and reported');
check(marked.rec && marked.rec.marks === marked.right * 4 - marked.wrong,
  `marks equal 4 x right minus 1 x wrong (${marked.right} x 4 - ${marked.wrong} = ${marked.rec && marked.rec.marks})`);
check(marked.right + marked.wrong === 10, `all ten answers were marked (${marked.right + marked.wrong})`);

/* the attempt lands in the weekly card with the same numbers */
const weekly = await p.evaluate(() => {
  const s = window.__weekly635.summary();
  return { total: s.total, right: s.right, wrong: s.wrong };
});
check(weekly.right === marked.right && weekly.wrong === marked.wrong,
  `the weekly card shows the same right/wrong (${weekly.right}/${weekly.wrong})`);
check(weekly.total === marked.right + marked.wrong, `the weekly total counts the attempt (${weekly.total})`);
check(errs.length === 0, `no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
