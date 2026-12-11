/* Batch 592 — three PYQ browser defects: one screen per branch, newest-first, persistent score */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/pp';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b592-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3000));

const original = await p.evaluate(() => ({
  cards: [...document.querySelectorAll('#content > .card')].filter(e => e.offsetParent !== null).length,
  bar: !!document.querySelector('[data-pyq-bar]')
}));
check(original.cards >= 3, `the Original branch shows its own cards (${original.cards})`);
check(original.bar, 'the branch selector is visible in Original mode');

await p.evaluate(() => document.querySelector('[data-pyq-mode="pyq"]').click());
await new Promise(r => setTimeout(r, 1300));

const pyq = await p.evaluate(() => {
  const vis = el => el && el.offsetParent !== null;
  const originalCards = [...document.querySelectorAll('#content > .card')].filter(vis).length;
  const first = document.querySelector('[data-pyq-card]');
  return { originalCards, browser: vis(document.querySelector('[data-pyq-browser]')),
    bar: vis(document.querySelector('[data-pyq-bar]')),
    firstShift: first ? first.innerText.split('\n')[0] : '',
    score: (document.querySelector('[data-pyq-score]') || {}).innerText || '' };
});
check(pyq.originalCards === 0, `no Original-branch card is visible in PYQ mode (${pyq.originalCards})`);
check(pyq.browser, 'the PYQ browser is visible in PYQ mode');
check(pyq.bar, 'the selector stays visible in PYQ mode');
check(/8 Apr 2026 Shift 2/.test(pyq.firstShift), `the first unfiltered card is the newest shift (${pyq.firstShift.trim()})`);
check(/^Checked 0 · Score \+0$/.test(pyq.score.trim()), `the score line starts at zero (${pyq.score.trim()})`);

const q = await p.evaluate(() => {
  const card = document.querySelector('[data-pyq-card]');
  const key = card.getAttribute('data-pyq-card');
  const raw = JSON.parse(document.getElementById('pyq2026').textContent).find(x => (x.shift + '#' + x.n) === key);
  return { key, type: raw.type, ans: raw.ans };
});
if (q.type === 'MCQ') {
  await p.evaluate((k, a) => document.querySelector('[data-pyq-card="' + k + '"] [data-pyq-pick="' + a + '"]').click(), q.key, q.ans);
  await new Promise(r => setTimeout(r, 500));
}
await p.evaluate(k => document.querySelector('[data-pyq-check="' + k + '"]').click(), q.key);
await new Promise(r => setTimeout(r, 800));
const after = await p.evaluate(() => (document.querySelector('[data-pyq-score]') || {}).innerText || '');
check(/Checked 1/.test(after), `the score line counts the checked question (${after.trim()})`);
check(/Score \+4/.test(after), `the score line adds +4 for a correct answer (${after.trim()})`);

await p.evaluate(() => document.querySelector('[data-pyq-mode="original"]').click());
await new Promise(r => setTimeout(r, 1300));
const back = await p.evaluate(() => ({
  cards: [...document.querySelectorAll('#content > .card')].filter(e => e.offsetParent !== null).length,
  pyq: !!(document.querySelector('[data-pyq-browser]') && document.querySelector('[data-pyq-browser]').offsetParent !== null)
}));
check(back.cards >= 3, `the Original cards come back in Original mode (${back.cards})`);
check(!back.pyq, 'the PYQ browser is hidden in Original mode');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
