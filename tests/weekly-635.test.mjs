/* Batch 635 — the weekly review shows only numbers computed from stored attempts */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { localISO, plusDays } from './localdate.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/x35';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'w635-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
await p.setViewport({ width: 390, height: 844 });
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));

/* empty state: no attempts stored */
const empty = await p.evaluate(() => ({
  there: (() => { const e = document.querySelector('[data-weekly635]');
    if (!e) return false;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    const scroller = e.closest('#content') || document.documentElement;
    return e.offsetHeight > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'
      && r.width > 0 && r.bottom > 0 && r.top < (window.innerHeight * 20); })(),
  emptyMsg: !!document.querySelector('[data-weekly-empty]'),
  summary: window.__weekly635.summary()
}));
check(empty.there, 'the weekly card renders on Today');
check(empty.summary.total === 0, `with no stored attempts the total is 0 (${empty.summary.total})`);
check(empty.emptyMsg, `the empty state says so instead of showing a number (${empty.emptyMsg})`);

/* seed three attempts through the app's own state and compare the screen with the store */
const seeded = await p.evaluate(() => {
  const today = localISO();
  const y = new Date(); y.setDate(y.getDate() - 1);
  state.attempts['q-a'] = { lastAt: today + 'T10:00:00.000Z', lastOutcome: 'right' };
  state.attempts['q-b'] = { lastAt: today + 'T11:00:00.000Z', lastOutcome: 'wrong' };
  state.attempts['q-c'] = { lastAt: localISO(y) + 'T09:00:00.000Z', lastOutcome: 'right' };
  window.__weekly635.repaint();
  const s = window.__weekly635.summary();
  const days = document.querySelectorAll('[data-weekly-bar]');
  const counts = [...days].map(d => Number(d.getAttribute('data-count')));
  const line = (document.querySelector('[data-weekly-total]') || {}).textContent || '';
  return { s, counts, line, sumCounts: counts.reduce((a, c) => a + c, 0) };
});
check(seeded.s.total === 3, `the summary counts the three stored attempts (${seeded.s.total})`);
check(seeded.s.right === 2 && seeded.s.wrong === 1, `right and wrong come from the stored outcomes (${seeded.s.right}/${seeded.s.wrong})`);
check(seeded.sumCounts === seeded.s.total, `the bars add up to the stored total (${seeded.sumCounts} = ${seeded.s.total})`);
check(new RegExp('^3 attempts · 2 right · 1 wrong · 67% right$').test(seeded.line.trim()),
  `the line on screen equals the computed numbers (${seeded.line.trim()})`);
check(/[&<>]/.test(seeded.line) === false, 'no markup leaked into the line');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
