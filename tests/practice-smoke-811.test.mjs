/* BATCH 811 — practice smoke across every pack, not just one.

   Rule (one line): for every pack that has questions, open #learn/<PACK>/practice, press the start
   control, and assert that a question renders with its options and that no "Practice unavailable" or
   "Blocked:" message appears; a failure names the pack (e.g. "practice blocked: rotext").

   practice-763 drives one pack (units). In batch 808 practice was dead across the whole app while that
   single-pack test was the only one looking, so this suite walks all packs on one reused tab.

   node tests/practice-smoke-811.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';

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
const ALL_WITH_Q = packs.filter(p => (p.questions || []).length > 0).map(p => p.id);
const LIMIT = Number(process.env.SMOKE_LIMIT || 0);
const withQuestions = LIMIT ? ALL_WITH_Q.slice(0, LIMIT) : ALL_WITH_Q;
const withoutQuestions = packs.filter(p => !(p.questions || []).length).map(p => p.id);

/* ---- the probe, reusable so a fake page can exercise it ---- */
function smokeProblem(text, optionCount, hasCheck) {
  if (/Practice unavailable|Blocked:/i.test(text)) return 'practice blocked';
  if (optionCount < 2) return 'no question rendered (' + optionCount + ' options)';
  if (!hasCheck) return 'no Check answer control';
  return null;
}
check(smokeProblem('Practice unavailable · Source fingerprint differs', 0, false) !== null,
  'the probe bites: a Practice unavailable page is rejected');
check(smokeProblem('Blocked: reviewed boundary refused', 0, false) !== null,
  'the probe bites: a Blocked page is rejected');
check(smokeProblem('A question stem', 4, true) === null, 'the probe passes a question with four options and a check control');

/* ---- drive the real app on one reused tab ---- */
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 100)));
const results = { ok: [], blocked: [], empty: [], skipped: withoutQuestions.slice() };

for (const id of withQuestions) {
  try {
    await page.goto(`http://127.0.0.1:${port}/${PAGE}#learn/${id}/practice`, { waitUntil: 'domcontentloaded', timeout: 10000 });
    await wait(400);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
      if (b) b.click();
    });
    await wait(450);
    const probe = await page.evaluate(() => ({
      text: (document.body.innerText || '').replace(/\s+/g, ' '),
      options: document.querySelectorAll('[data-option], .option, .quiz-option, input[type="radio"]').length,
      check: [...document.querySelectorAll('button,a')].some(x => /Check answer|Check$/i.test((x.textContent || '').trim()))
    }));
    /* a pack whose practice page is a private preview (motion) has no session to open by design */
    if (/PRIVATE PREVIEW/i.test(probe.text)) { results.skipped.push(id + ' (private preview)'); continue; }
    const problem = smokeProblem(probe.text, probe.options, probe.check);
    if (problem) {
      if (/blocked/i.test(problem)) results.blocked.push(id + ' (' + problem + ')');
      else results.empty.push(id + ' (' + problem + ')');
    } else {
      results.ok.push(id);
    }
  } catch (e) {
    results.empty.push(id + ' (' + String(e).slice(0, 50) + ')');
  }
}
await browser.close();
srv.close();

check(results.blocked.length === 0, 'no pack shows Practice unavailable or Blocked',
  results.blocked.slice(0, 6).join(' | '));
check(results.empty.length === 0, 'every pack with questions renders a question with its options',
  results.empty.slice(0, 6).join(' | '));
check(results.ok.length + results.skipped.length >= withQuestions.length,
  'every pack with questions either opened a practice session or is a declared preview',
  results.ok.length + ' ok + ' + results.skipped.length + ' skipped of ' + withQuestions.length);

console.log('      packs walked: ' + withQuestions.length + ' ok ' + results.ok.length +
  ', skipped (no questions) ' + results.skipped.length);
if (errors.length) console.log('      page errors: ' + errors.slice(0, 3).join(' | '));

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
