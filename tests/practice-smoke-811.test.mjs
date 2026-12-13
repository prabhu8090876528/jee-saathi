/* BATCH 811, hardened in 812, made to finish in BATCH 813 — practice smoke across every pack.

   Rule (one line): for every pack that has questions, open #learn/<PACK>/practice, press the start
   control, and record ok / blocked / skipped / error with the pack's name; assert blocked 0 and error 0.

   practice-763 drives one pack (units). In batch 808 practice was dead across the whole app while that
   single-pack test was the only one looking, so this suite walks all packs.

   813: the harness used to open a new page per pack, and after about seven the browser dropped its
   connection. Now one browser holds a small fixed pool of pages, each pack runs inside its own try/catch,
   and a page that dies is replaced before a single retry. The whole walk finishes inside 90 seconds.

   node tests/practice-smoke-811.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const LIMIT = Number(process.env.SMOKE_LIMIT || 0);
const POOL = Number(process.env.SMOKE_TABS || 2);

let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

/* ---- which packs carry questions ---- */
const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const start = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packs = JSON.parse((() => {
  let d = 0, inS = false, es = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return html.slice(start, k + 1); }
  }
  throw new Error('PACKS not parsed');
})());
const ALL = packs.filter(p => (p.questions || []).length > 0).map(p => p.id);
const withQuestions = LIMIT ? ALL.slice(0, LIMIT) : ALL;
const noQuestions = packs.filter(p => !(p.questions || []).length).map(p => p.id);

/* ---- the verdict, reusable so a fake page can exercise it ---- */
function verdictOf(text, optionCount, hasCheck) {
  if (/PRIVATE PREVIEW/i.test(text)) return 'skipped:private preview';
  if (/Practice unavailable|Blocked:/i.test(text)) return 'blocked';
  if (optionCount < 2) return 'error:no question rendered';
  if (!hasCheck) return 'error:no check control';
  return 'ok';
}
check(verdictOf('Practice unavailable · Source fingerprint differs', 0, false) === 'blocked',
  'the verdict bites: a Practice unavailable page is blocked');
check(verdictOf('Blocked: reviewed boundary refused', 0, false) === 'blocked',
  'the verdict bites: a Blocked page is blocked');
check(verdictOf('PRIVATE PREVIEW · NOT APPLIED TO YOUR APP', 0, false) === 'skipped:private preview',
  'a private-preview page is skipped, not failed');
check(verdictOf('A question stem', 4, true) === 'ok', 'a question with four options and a check control is ok');

/* ---- drive the real app: one browser, a fixed pool of pages ---- */
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--js-flags=--max-old-space-size=384']
});
const wait = ms => new Promise(r => setTimeout(r, ms));

async function newPage() {
  const p = await browser.newPage();
  await p.setViewport({ width: 430, height: 900 });
  return p;
}

/* one pack, on a page it is handed; returns { verdict, detail } and never throws */
async function walkPack(page, id, first) {
  if (first) {
    await page.goto(`http://127.0.0.1:${port}/${PAGE}#learn/${id}/practice`, { waitUntil: 'domcontentloaded', timeout: 12000 });
  } else {
    /* the page is already loaded; only the route changes, which is a hash change inside the app */
    await page.evaluate(h => { location.hash = h; }, `#learn/${id}/practice`);
  }
  await wait(600);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await wait(600);
  const probe = await page.evaluate(() => ({
    text: (document.body.innerText || '').replace(/\s+/g, ' '),
    options: document.querySelectorAll('[data-option], .option, .quiz-option, input[type="radio"]').length,
    check: [...document.querySelectorAll('button,a')].some(x => /Check answer|Check$/i.test((x.textContent || '').trim()))
  }));
  const v = verdictOf(probe.text, probe.options, probe.check);
  const detail = v === 'blocked' ? (/Blocked:[^.]{0,60}/i.exec(probe.text) || ['Practice unavailable'])[0].slice(0, 70) : '';
  return { verdict: v, detail };
}

const results = { ok: [], blocked: [], skipped: [], error: [] };
for (const id of noQuestions) results.skipped.push(id + ' (no questions)');

/* a pool of pages, refilled whenever one dies */
let pool = [];
for (let i = 0; i < Math.min(POOL, withQuestions.length); i++) pool.push(await newPage());

async function takePage() {
  while (pool.length) {
    const p = pool.pop();
    try { if (!p.isClosed()) { await p.evaluate(() => 1); return p; } } catch (e) { try { await p.close(); } catch (e2) {} }
  }
  return await newPage();
}

const queue = withQuestions.slice();
async function worker() {
  for (;;) {
    const id = queue.shift();
    if (!id) return;
    let page = await takePage();
    let out = null;
    try {
      out = await walkPack(page, id, page.__loaded !== true);
      page.__loaded = true;
    } catch (e) {
      /* the page or its browser died: drop it, take a fresh page, retry once */
      try { await page.close(); } catch (e2) {}
      page = null;
      try {
        page = await newPage();
        out = await walkPack(page, id, true);
      } catch (e2) {
        out = { verdict: 'error', detail: String(e2).slice(0, 60) };
      }
    }
    if (out.verdict === 'ok') results.ok.push(id);
    else if (out.verdict === 'blocked') results.blocked.push(id + ' (' + out.detail + ')');
    else if (out.verdict.indexOf('skipped') === 0) results.skipped.push(id + ' (' + out.verdict.split(':')[1] + ')');
    else results.error.push(id + ' (' + out.detail + ')');
    if (page) pool.push(page);
  }
}

const started = Date.now();
await Promise.all(Array.from({ length: Math.min(POOL, withQuestions.length) }, () => worker()));
const elapsed = ((Date.now() - started) / 1000).toFixed(1);
for (const p of pool) { try { await p.close(); } catch (e) {} }
await browser.close();
srv.close();

check(results.blocked.length === 0, 'no pack is blocked', results.blocked.join(' | '));
check(results.error.length === 0, 'no pack errored', results.error.slice(0, 8).join(' | '));
check(results.ok.length + results.skipped.length === withQuestions.length + noQuestions.length,
  'every pack is accounted for', results.ok.length + ' ok + ' + results.skipped.length + ' skipped of ' +
  (withQuestions.length + noQuestions.length));

console.log('      walked in ' + elapsed + 's');
console.log('      ok (' + results.ok.length + '): ' + results.ok.join(' '));
console.log('      blocked (' + results.blocked.length + '): ' + (results.blocked.join(' ') || 'none'));
console.log('      skipped (' + results.skipped.length + '): ' + (results.skipped.join(' ') || 'none'));
console.log('      error (' + results.error.length + '): ' + (results.error.join(' | ') || 'none'));

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
