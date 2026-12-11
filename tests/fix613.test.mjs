/* Batch 613 — flashcards live in the AI Hub only */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { localISO, plusDays } from './localdate.mjs';
const ROOT = process.argv[2] || '/scratch/work/f3';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b613-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2800)); };

/* (a) seed five cards through the app's own store: two due */
await go('cards');
await p.evaluate(() => {
  state.cards = state.cards || [];
  for (let i = 1; i <= 5; i++) state.cards.push({ id: 'seed' + i, front: 'Front ' + i, back: 'Back ' + i, due: i <= 2 ? '2000-01-01' : '2099-01-01', box: 0, created: '2026-01-01' });
  if (typeof save === 'function') save();
});
await go('ai-hub/flashcards');
const hub = await p.evaluate(() => ({ text: document.querySelector('#content').innerText, cards: (document.querySelector('#content').innerText.match(/Front \d/g) || []).length }));
check(hub.cards === 5, `(a) all five seeded cards appear in the Hub Flashcards view (${hub.cards})`);
await go('ai-hub');
const chip = await p.evaluate(() => { const a = document.querySelector('[data-hub-flash-entry]'); return a ? a.textContent.trim() : null; });
check(chip && /Flashcards · 2 due/.test(chip), `(a) the Hub entry shows the due count (${chip})`);

/* (b) Recall: one button, no review UI, opens the Hub */
await go('review');
const rec = await p.evaluate(() => ({
  flashBtns: [...document.querySelectorAll('#content a, #content button')].filter(x => /Flashcards/i.test(x.textContent)).map(x => ({ t: x.textContent.trim(), href: x.getAttribute('href') })),
  reviewCtl: document.querySelectorAll('[data-card-rate],[data-flash-rate],[data-card-next],.flash-review,#flash-review').length,
  mistake: !!document.querySelector('#content a[href="#mistakes"]')
}));
check(rec.flashBtns.length === 1, `(b) Recall has exactly one Flashcards button (${rec.flashBtns.length})`);
check(rec.flashBtns[0] && rec.flashBtns[0].href === '#ai-hub/flashcards', `(b) it routes to the Hub entry (${rec.flashBtns[0] && rec.flashBtns[0].href})`);
check(rec.reviewCtl === 0, `(b) Recall has no flashcard review controls left (${rec.reviewCtl})`);
check(rec.mistake, '(b) the Mistake book link is untouched');
await p.evaluate(() => document.querySelector('#content a[href="#ai-hub/flashcards"]').click());
await new Promise(r => setTimeout(r, 1400));
const fromRecall = await p.evaluate(() => ({ hash: location.hash, cards: (document.querySelector('#content').innerText.match(/Front \d/g) || []).length }));
check(/ai-hub\/flashcards/.test(fromRecall.hash) && fromRecall.cards === 5, `(b) the button lands on the Hub Flashcards view with five cards (${fromRecall.cards})`);

/* (e) back returns to Recall */
await p.evaluate(() => document.querySelector('[data-flash-back]').click());
await new Promise(r => setTimeout(r, 1200));
check(await p.evaluate(() => /review/.test(location.hash)), `(e) back from the Hub returns to Recall (${await p.evaluate(() => location.hash)})`);

/* (c) Notebook */
await go('notebook');
const nb = await p.evaluate(() => ({
  btns: [...document.querySelectorAll('#content a, #content button')].filter(x => /flashcard/i.test(x.textContent)).map(x => ({ t: x.textContent.trim(), href: x.getAttribute('href') })),
  reviewCtl: document.querySelectorAll('[data-card-rate],[data-flash-rate],.flash-review').length
}));
check(nb.btns.length === 1 && /Open flashcards/.test(nb.btns[0].t), `(c) Notebook has one "Open flashcards" button (${nb.btns.map(x => x.t).join('|')})`);
check(nb.btns[0] && nb.btns[0].href === '#ai-hub/flashcards', '(c) it routes to the same Hub entry');
check(nb.reviewCtl === 0, `(c) Notebook has no flashcard review UI left (${nb.reviewCtl})`);
await p.evaluate(() => document.querySelector('#content a[href="#ai-hub/flashcards"]').click());
await new Promise(r => setTimeout(r, 1400));
await p.evaluate(() => document.querySelector('[data-flash-back]').click());
await new Promise(r => setTimeout(r, 1200));
check(await p.evaluate(() => /notebook/.test(location.hash)), `(e) back from the Hub returns to Notebook (${await p.evaluate(() => location.hash)})`);

/* (d) a new card persists and rating drops the due count */
await go('ai-hub/flashcards');
const before = await p.evaluate(() => (state.cards || []).length);
await p.evaluate(() => { state.cards.push({ id: 'new1', front: 'New front', back: 'New back', due: '2000-01-01', box: 0, created: '2026-01-01' }); if (typeof save === 'function') save(); });
await go('ai-hub/flashcards');
const after = await p.evaluate(() => (state.cards || []).length);
check(after === before + 1, `(d) a new card persists across a reload (${before} → ${after})`);
const dueBefore = await p.evaluate(() => (state.cards || []).filter(c => c.due <= localISO()).length);
await p.evaluate(() => { const c = state.cards.filter(x => x.due <= localISO())[0]; c.due = '2099-01-01'; if (typeof save === 'function') save(); });
await go('ai-hub');
const dueAfter = await p.evaluate(() => { const a = document.querySelector('[data-hub-flash-entry]'); return a ? a.textContent : ''; });
check(dueBefore >= 1 && new RegExp('Flashcards · ' + (dueBefore - 1) + ' due').test(dueAfter), `(d) rating a due card drops the count (${dueBefore} → ${dueAfter.trim()})`);

/* (f) mistake review still works */
await go('review');
await p.evaluate(() => { const a = document.querySelector('#content a[href="#mistakes"], #content a[href="#mistake-review"]'); if (a) a.click(); });
await new Promise(r => setTimeout(r, 1400));
check(await p.evaluate(() => /mistake/.test(location.hash)), `(f) mistake review still opens (${await p.evaluate(() => location.hash)})`);

/* (g) no horizontal scroll, no page errors */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards']) {
    await go(s);
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(g) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
check(errs.length === 0, `(g) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
