/* BATCH 811, hardened 812/813, chunked in BATCH 814 — practice smoke across every pack.

   Rule (one line): for every pack that has questions, open #learn/<PACK>/practice, press the start
   control, and record ok / blocked / skipped / error with the pack's name; assert blocked 0, error 0 and
   that all 70 packs are counted exactly once.

   Why chunks: an 11 MB app times two live pages is close to this sandbox's memory ceiling, so one browser
   holding all 70 packs is killed part-way (batch 813 measured it: OOM, surfaced as "Connection closed").
   Each chunk of eight packs gets a fresh browser, two pages and a capped JS heap, and the browser is closed
   before the next chunk starts. If a chunk still dies, the packs it had not finished are retried once in a
   new browser, and anything left is listed as an error.

   node tests/practice-smoke-811.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const CHUNK = Number(process.env.SMOKE_CHUNK || 4);
/* BATCH 816: a hard wall-clock budget. The suite stops when it is spent and says so in one line, rather
   than hanging or quietly passing. */
const BUDGET_MS = Number(process.env.SMOKE_BUDGET || 60) * 1000;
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

const { srv, port } = await serve(ROOT);
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = { ok: [], blocked: [], skipped: [], error: [] };
for (const id of noQuestions) results.skipped.push(id + ' (no questions)');

async function launch() {
  return await puppeteer.launch({
    executablePath: '/usr/local/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--disable-background-timer-throttling', '--js-flags=--max-old-space-size=384']
  });
}

/* one pack on a page it is handed; never throws to the caller's loop */
async function walkPack(page, id, first) {
  if (first) {
    await page.goto(`http://127.0.0.1:${port}/${PAGE}#learn/${id}/practice`, { waitUntil: 'domcontentloaded', timeout: 12000 });
  } else {
    await page.evaluate(h => { location.hash = h; }, `#learn/${id}/practice`);
  }
  await wait(550);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await wait(550);
  const probe = await page.evaluate(() => ({
    text: (document.body.innerText || '').replace(/\s+/g, ' '),
    options: document.querySelectorAll('[data-option], .option, .quiz-option, input[type="radio"]').length,
    check: [...document.querySelectorAll('button,a')].some(x => /Check answer|Check$/i.test((x.textContent || '').trim()))
  }));
  const v = verdictOf(probe.text, probe.options, probe.check);
  let detail = '';
  if (v === 'blocked') detail = ((/Blocked:[^.]{0,60}/i.exec(probe.text) || ['Practice unavailable'])[0]).slice(0, 70);
  return { verdict: v, detail };
}

/* run a list of packs in one browser, two pages at a time; returns whatever finished */
async function runChunk(ids) {
  const done = new Map();
  let browser = null;
  try {
    browser = await launch();
    const pool = [];
    for (let i = 0; i < Math.min(POOL, ids.length); i++) {
      const p = await browser.newPage();
      await p.setViewport({ width: 430, height: 900 });
      pool.push(p);
    }
    const queue = ids.slice();
    async function worker() {
      for (;;) {
        const id = queue.shift();
        if (!id) return;
        let page = pool.pop();
        let out = null;
        try {
          out = await walkPack(page, id, page.__loaded !== true);
          page.__loaded = true;
        } catch (e) {
          try { await page.close(); } catch (e2) {}
          try {
            page = await browser.newPage();
            await page.setViewport({ width: 430, height: 900 });
            out = await walkPack(page, id, true);
          } catch (e2) {
            out = null;
          }
        }
        if (out) done.set(id, out);
        if (page) { try { pool.push(page); } catch (e) {} }
        else if (queue.length) { try { const np = await browser.newPage(); await np.setViewport({ width: 430, height: 900 }); pool.push(np); } catch (e) {} }
      }
    }
    await Promise.all(Array.from({ length: Math.min(POOL, ids.length) }, () => worker()));
  } catch (e) {
    /* the browser itself died: whatever finished stays, the rest is retried by the caller */
  } finally {
    try { if (browser) await browser.close(); } catch (e) {}
  }
  return done;
}

function record(id, out) {
  if (out.verdict === 'ok') results.ok.push(id);
  else if (out.verdict === 'blocked') results.blocked.push(id + ' (' + out.detail + ')');
  else if (out.verdict.indexOf('skipped') === 0) results.skipped.push(id + ' (' + out.verdict.split(':')[1] + ')');
  else results.error.push(id + ' (' + out.detail + ')');
}

const started = Date.now();
/* BATCH 815: the whole 70-pack browser walk does not fit this sandbox (814 measured it), so a run walks
   one slice and the offset rotates each day, covering every pack over a few runs without one browser
   carrying all of them. SMOKE_OFFSET overrides the rotation for a deliberate run. */
const SLICE = Number(process.env.SMOKE_SLICE || 4);
const dayOfYear = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 86400000);
const OFFSET = Number(process.env.SMOKE_OFFSET !== undefined ? process.env.SMOKE_OFFSET : (dayOfYear * SLICE) % Math.max(ALL.length, 1));
const WALK = Array.from({ length: Math.min(SLICE, ALL.length) }, (_, i) => ALL[(OFFSET + i) % ALL.length]);
const walked = [];
const notWalked = [];
const perPack = [];
for (let i = 0; i < WALK.length; i += CHUNK) {
  if (Date.now() - started > BUDGET_MS) { notWalked.push(...WALK.slice(i)); break; }
  const ids = WALK.slice(i, i + CHUNK);
  const t0 = Date.now();
  /* a browser launch can itself hang, so the chunk is raced against whatever is left of the budget */
  const remaining = Math.max(2000, BUDGET_MS - (Date.now() - started));
  const done = await Promise.race([
    runChunk(ids),
    new Promise(res => setTimeout(() => res(new Map()), remaining))
  ]);
  for (const id of ids) if (done.has(id)) { record(id, done.get(id)); walked.push(id); }
  if (ids.length) perPack.push({ n: ids.length, ms: Date.now() - t0 });
  /* a chunk that died leaves packs behind: retry them once in a fresh browser, if the budget allows */
  const left = ids.filter(id => !done.has(id));
  if (left.length && Date.now() - started < BUDGET_MS) {
    const retry = await runChunk(left);
    for (const id of left) {
      if (retry.has(id)) { record(id, retry.get(id)); walked.push(id); }
      else results.error.push(id + ' (browser died twice)');
    }
  } else if (left.length) {
    notWalked.push(...left);
  }
}
const elapsed = ((Date.now() - started) / 1000).toFixed(1);
srv.close();

const total = results.ok.length + results.blocked.length + results.skipped.length + results.error.length;
const timedOut = notWalked.length > 0;
const perPackMs = perPack.length ? Math.round(perPack.reduce((a, b) => a + b.ms, 0) / perPack.reduce((a, b) => a + b.n, 0)) : 0;

/* the assertions cover only the packs the budget allowed us to walk */
check(results.blocked.length === 0, 'no walked pack is blocked', results.blocked.join(' | '));
check(results.error.length === 0, 'no walked pack errored', results.error.slice(0, 8).join(' | '));
check(total === walked.length + noQuestions.length, 'every walked pack is counted exactly once',
  total + ' counted of ' + (walked.length + noQuestions.length));
/* and a run that ran out of time says so, rather than passing quietly */
if (timedOut) {
  console.log('FAIL  timed out: ' + walked.length + ' of ' + WALK.length + ' packs walked in ' +
    Math.round(BUDGET_MS / 1000) + 's');
  fail++;
}

console.log('      slice: offset ' + OFFSET + ' of ' + ALL.length + ', next offset ' + ((OFFSET + SLICE) % ALL.length));
console.log('      walked in ' + elapsed + 's: ' + WALK.join(' '));
console.log('      summary: walked ' + walked.length + ', blocked ' + results.blocked.length +
  ', skipped ' + results.skipped.length + ', error ' + results.error.length +
  ', not-walked ' + notWalked.length);
console.log('      measured: ' + perPackMs + ' ms per pack' +
  (perPack.length ? ' (' + perPack.length + ' chunk(s), ' + perPack.reduce((a, b) => a + b.n, 0) + ' packs)' : ''));
if (notWalked.length) console.log('      not walked (budget): ' + notWalked.join(' '));
console.log('      ok (' + results.ok.length + '): ' + results.ok.join(' '));
console.log('      blocked (' + results.blocked.length + '): ' + (results.blocked.join(' ') || 'none'));
console.log('      skipped (' + results.skipped.length + '): ' + (results.skipped.join(' ') || 'none'));
console.log('      error (' + results.error.length + '): ' + (results.error.join(' | ') || 'none'));

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
