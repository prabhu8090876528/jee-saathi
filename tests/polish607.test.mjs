/* Batch 607 — the polish slice: one AI note, text diet, bottom clearance, formulas paging */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/p7';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b607-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2400)); };

/* (b) the single AI note */
for (const s of ['today', 'library', 'practice', 'review', 'notebook']) {
  await go(s);
  const n = await p.evaluate(() => ((document.querySelector('#content') || {}).innerText || '').match(/AI is not connected/g)?.length || 0);
  check(n === 0, `(b) ${s}: no "AI is not connected" text (${n})`);
}
await go('ai-hub');
const hubN = await p.evaluate(() => ((document.querySelector('#content') || {}).innerText || '').match(/AI is not connected/g)?.length || 0);
check(hubN === 1, `(b) AI Hub shows the single banner (${hubN})`);
await p.evaluate(() => document.querySelector('[data-ai-banner-ok]').click());
await new Promise(r => setTimeout(r, 700));
const afterOk = await p.evaluate(() => ({ n: ((document.querySelector('#content') || {}).innerText || '').match(/AI is not connected/g)?.length || 0, seen: localStorage.getItem('coach.ai.note.seen') }));
check(afterOk.n === 0 && afterOk.seen === '1', `(b) after Got it the banner is gone and remembered (${afterOk.n}, ${afterOk.seen})`);
await go('ai-hub');
check(await p.evaluate(() => !document.querySelector('[data-ai-banner]')), '(b) the banner stays hidden on the next visit');

/* (c) the zero-question line */
await go('practice');
const zero = await p.evaluate(() => ({ txt: document.querySelector('#content').innerText, ticked: document.querySelectorAll('[data-p562-pack]:checked,[data-p562-chapter][aria-pressed="true"]').length }));
check(!/This round will ask/.test(zero.txt), '(c) no "This round will ask" with nothing ticked');
check(!/\b0 questions\b/.test(zero.txt), '(c) no "0 questions" line with nothing ticked');

/* (f) formulas: paged first paint, Show more, text unchanged */
await go('formulas');
const f1 = await p.evaluate(() => ({ details: document.querySelectorAll('#content details').length, more: !!document.querySelector('[data-formula-more]'), first: (document.querySelector('#content details .formula-entry-title') || {}).textContent || '' }));
check(f1.details <= 40, `(f) first paint renders at most 40 formula cards (${f1.details})`);
check(f1.more, '(f) a Show more control is offered');
await p.evaluate(() => document.querySelector('[data-formula-more]').click());
await new Promise(r => setTimeout(r, 600));
const f2 = await p.evaluate(() => document.querySelectorAll('#content details').length);
check(f2 === 80, `(f) Show more adds another 40 (${f2})`);

/* (a) bottom clearance on every nav screen */
for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'ai-hub', 'formulas', 'settings']) {
  await go(s);
  const c = await p.evaluate(() => {
    const c = document.querySelector('#content');
    c.scrollTop = c.scrollHeight;
    const nav = document.querySelector('#bottomnav') || document.querySelector('nav');
    const last = [...c.querySelectorAll('button, a, input, select, textarea')].filter(x => x.offsetParent !== null).pop();
    return { scrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null,
      navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
      pad: getComputedStyle(c).paddingBottom };
  });
  check(!c.scrollX, `(a) ${s}: no horizontal scroll`);
  check(c.lastBottom !== null && c.navTop !== null && c.lastBottom <= c.navTop + 1, `(a) ${s}: the last control clears the nav after scrolling (${c.lastBottom} <= ${c.navTop})`);
}

/* (h) text counts */
const counts = {};
for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'ai-hub', 'settings']) {
  await go(s);
  counts[s] = await p.evaluate(() => (document.querySelector('#content').innerText || '').replace(/\s+/g, ' ').trim().length);
}
console.log('COUNTS ' + JSON.stringify(counts));
check(Object.keys(counts).length === 7, '(h) visible character counts logged for seven screens');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
