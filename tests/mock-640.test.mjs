/* Batch 640 — the builder driven ONLY by real clicks, end to end. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { localISO, plusDays } from './localdate.mjs';
import { autoWait, waitForData } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/c40';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'm640-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
await p.setViewport({ width: 390, height: 900 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/candidate.html#mocktest`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3000));

const visible = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false;
  const cs = getComputedStyle(e), r = e.getBoundingClientRect();
  return e.offsetHeight > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0; }, sel);

check(await visible('[data-mock636]'), 'the builder is on screen');
check(await visible('[data-mock-start]'), 'Start timed test is on screen');

/* 1. click the Physics chip with a real click */
await p.click('[data-mock-subject="Physics"]');
await new Promise(r => setTimeout(r, 700));
check(await visible('[data-mock636]'), 'after tapping the Physics chip the builder is still on screen');
check(await visible('[data-mock-start]'), 'after tapping the Physics chip Start is still on screen');
check((await p.$$('[data-mock-count]')).length === 3, 'the count buttons are still there after the chip tap');

/* 2. pick one chapter with a real click */
const chap = await p.evaluate(() => { const c = document.querySelector('[data-mock-chapter]'); return c ? c.getAttribute('data-mock-chapter') : null; });
check(!!chap, `a chapter chip is offered (${chap})`);
if (chap) { await p.click(`[data-mock-chapter="${chap}"]`); await new Promise(r => setTimeout(r, 600)); }
check(await visible('[data-mock636]'), 'after tapping a chapter the builder is still on screen');

/* 3. count 10, then start */
await p.click('[data-mock-count="10"]');
await new Promise(r => setTimeout(r, 600));
await p.click('[data-mock-start]');
await new Promise(r => setTimeout(r, 1500));
check(await visible('[data-exam-clock]'), 'the timed test is running with its clock');

/* 4. answer three questions with real option clicks, then submit */
for (let i = 0; i < 3; i++) {
  const opts = await p.$$('[data-exam-pick]');
  if (opts.length) await opts[i === 1 && opts.length > 1 ? 1 : 0].click();
  const next = await p.$('[data-exam-next]'); if (next) await next.click();
  await new Promise(r => setTimeout(r, 250));
}
const sub = await p.$('[data-exam-submit]'); if (sub) await sub.click();
await new Promise(r => setTimeout(r, 2000));

const res = await p.evaluate(() => { const r = window.__aiExamResult; return r ? { correct: r.correct, wrong: r.wrong, skipped: r.skipped, score: r.score, total: r.total } : null; });
check(!!res, 'the exam finished and published its result');
check(res && res.score === res.correct * 4 - res.wrong, `marks equal 4 x right minus 1 x wrong (${res && res.correct} x 4 - ${res && res.wrong} = ${res && res.score})`);
check(res && res.correct + res.wrong + res.skipped === res.total, `right + wrong + skipped equals the total (${res && res.total})`);
const resultsText = await p.evaluate(() => (document.body.innerText || '').slice(0, 400));
check(/TIMED EXAM RESULT/i.test(resultsText) && /Skipped/i.test(resultsText), 'the results page shows score, right, wrong and skipped');

/* 5. the weekly card on Today must show the same numbers */
await p.evaluate(() => { location.hash = 'today'; });
await new Promise(r => setTimeout(r, 2500));
const weekly = await p.evaluate(() => { const s = window.__weekly635.summary(); return { total: s.total, right: s.right, wrong: s.wrong,
  shown: (document.querySelector('[data-weekly635]') || {}).innerText || '' }; });
check(weekly.right === (res && res.correct) && weekly.wrong === (res && res.wrong),
  `the weekly card shows the same right/wrong (${weekly.right}/${weekly.wrong})`);
check(weekly.total === (res && res.correct + res.wrong), `the weekly total counts only answered questions (${weekly.total})`);

/* 6. the attempt reaches the Mistake book, Recall and survives a reload */
const after = await p.evaluate(() => {
  const due = allQuestions().filter(it => state.attempts[it.id] && state.attempts[it.id].due <= today()).length;
  const wrongIds = Object.keys(state.attempts).filter(id => state.attempts[id].lastCorrect === false);
  return { due, wrongIds: wrongIds.length, stored: Object.keys(state.attempts).length };
});
check(after.stored === 3, `three answered questions are stored, skipped ones are not (${after.stored})`);
check(after.wrongIds === (res && res.wrong), `the wrong answers are marked wrong in the store (${after.wrongIds} of ${res && res.wrong})`);

await p.evaluate(() => { location.hash = 'review'; });
await new Promise(r => setTimeout(r, 2000));
const recall = await p.evaluate(() => (document.body.innerText || ''));
check(/Recall/i.test(recall), 'the Recall screen opens');
/* a wrong answer is scheduled for tomorrow, so nothing is due today — check the dates instead */
const tomorrow = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1);
  const key = localISO(d);
  return Object.keys(state.attempts).filter(id => state.attempts[id].due === key).length; });
check(tomorrow >= 1, `wrong answers are scheduled for tomorrow in the app's own queue (${tomorrow})`);

await p.evaluate(() => { location.hash = 'practice'; });
await new Promise(r => setTimeout(r, 1500));
const mistakes = await p.evaluate(() => (document.body.innerText || ''));
check((await p.$$('[data-p562-photo]')).length >= 0 && /Practice/i.test(mistakes), 'the Practice screen still renders');

/* the stored record must still pass the loader's own validate() */
const valid = await p.evaluate(() => {
  const raw = localStorage.getItem(window.__reviewNative.getStore());
  if (!raw) return { ok: false, why: 'nothing stored' };
  let parsed = null; try { parsed = JSON.parse(raw); } catch (e) { return { ok: false, why: 'unparseable' }; }
  const v = window.__reviewNative.validate(parsed);
  return { ok: v === true || (v && v.ok !== false), why: v === true ? 'true' : JSON.stringify(v).slice(0, 80) };
});
check(valid.ok, `the stored record passes validate() (${valid.why})`);

/* reload keeps the numbers */
await p.reload({ waitUntil: 'domcontentloaded' });
await waitForData(p);
await new Promise(r => setTimeout(r, 3000));
const kept = await p.evaluate(() => {
  const s = window.__weekly635.summary();
  return { total: s.total, right: s.right, wrong: s.wrong,
    stored: Object.keys(state.attempts).length,
    banner: !!document.querySelector('[data-storage-banner], .storage-warning, [data-storage-paused]') };
});
check(kept.stored === 3, `after a reload state.attempts still holds three entries (${kept.stored})`);
check(kept.total === 3 && kept.wrong === (res && res.wrong), `after a reload the weekly card still shows 3 attempts and the same wrong count (${kept.total} / ${kept.wrong})`);
check(!kept.banner, 'no storage banner is shown after the reload');

check(errs.length === 0, `no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
