/* BATCH 811, hardened in BATCH 812 — practice smoke across every pack.

   Rule (one line): for every pack that has questions, open #learn/<PACK>/practice on a fresh page, press
   the start control, and assert that a question renders with its options and that no "Practice unavailable"
   or "Blocked:" message appears; a product refusal is listed as blocked, a crash as error, and both name
   the pack.

   practice-763 drives one pack (units). In batch 808 practice was dead across the whole app while that
   single-pack test was the only one looking, so this suite walks all packs, four at a time.

   node tests/practice-smoke-811.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const LIMIT = Number(process.env.SMOKE_LIMIT || 0);
const TABS = Number(process.env.SMOKE_TABS || 4);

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

/* ---- the probe, reusable so a fake page can exercise it ---- */
function smokeProblem(text, optionCount, hasCheck) {
  if (/Practice unavailable|Blocked:/i.test(text)) return 'blocked';
  if (optionCount < 2) return 'no question';
  if (!hasCheck) return 'no check control';
  return null;
}
check(smokeProblem('Practice unavailable · Source fingerprint differs', 0, false) === 'blocked',
  'the probe bites: a Practice unavailable page is reported as blocked');
check(smokeProblem('Blocked: reviewed boundary refused', 0, false) === 'blocked',
  'the probe bites: a Blocked page is reported as blocked');
check(smokeProblem('A question stem', 4, true) === null, 'the probe passes a question with four options and a check control');

/* ---- drive the real app, four tabs at a time ---- */
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const res = { ok: [], blocked: [], skipped: noQuestions.slice(), error: [] };

async function probePack(id) {
  /* a fresh page per pack: reusing one tab detaches the frame when the app reloads mid-route */
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900 });
  page.on('pageerror', e => errors.push(id + ': ' + String(e).slice(0, 80)));
  try {
    await page.goto(`http://127.0.0.1:${port}/${PAGE}#learn/${id}/practice`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await wait(500);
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
    return probe;
  } finally {
    try { await page.close(); } catch (e) {}
  }
}

for (let i = 0; i < withQuestions.length; i += TABS) {
  const batch = withQuestions.slice(i, i + TABS);
  const out = await Promise.all(batch.map(async id => {
    let probe = null, err = null;
    try { probe = await probePack(id); } catch (e) { err = String(e).slice(0, 60); }
    if ((err || !probe) && !err) err = 'no page';
    /* one retry, because a cold load can time out on a big page */
    if (err) {
      try { probe = await probePack(id); err = null; } catch (e) { err = String(e).slice(0, 60); }
    }
    return { id, probe, err };
  }));
  for (const r of out) {
    if (r.err) { res.error.push(r.id + ' (' + r.err + ')'); continue; }
    if (/PRIVATE PREVIEW/i.test(r.probe.text)) { res.skipped.push(r.id + ' (private preview)'); continue; }
    const problem = smokeProblem(r.probe.text, r.probe.options, r.probe.check);
    if (problem === 'blocked') res.blocked.push(r.id);
    else if (problem) res.error.push(r.id + ' (' + problem + ')');
    else res.ok.push(r.id);
  }
}
await browser.close();
srv.close();

check(res.blocked.length === 0, 'no pack shows Practice unavailable or Blocked', res.blocked.join(', '));
check(res.error.length === 0, 'no pack crashed or rendered without a question', res.error.slice(0, 8).join(' | '));
check(res.ok.length + res.skipped.length >= withQuestions.length,
  'every pack with questions either opened a practice session or is a declared preview',
  res.ok.length + ' ok + ' + res.skipped.length + ' skipped of ' + withQuestions.length);

console.log('      ok (' + res.ok.length + '): ' + res.ok.join(' '));
console.log('      blocked (' + res.blocked.length + '): ' + (res.blocked.join(' ') || 'none'));
console.log('      skipped (' + res.skipped.length + '): ' + (res.skipped.join(' ') || 'none'));
console.log('      error (' + res.error.length + '): ' + (res.error.join(' | ') || 'none'));

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
