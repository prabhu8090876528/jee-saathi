/* BATCH 839, made small enough to finish in BATCH 845 — a student's progress must survive.

   Why the run is small: the app is an 11 MB page with a service worker, and five full rounds in one browser
   killed Chrome part-way ("browser disconnected", which surfaces as "Navigating frame was detached"). This
   suite now runs ONE page and THREE rounds, in an order where no round is wasted.

   A browser that dies is a failure, not a crash: the suite registers it, and still prints a TOTAL line.

   node tests/progress-persist-839.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const KEY = 'aaroh-integrated-coach-reader-private-v1';
const TZ = 'Asia/Kolkata';

let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

/* ---- PACKS, so the on-screen stem can be matched to its real key ---- */
const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const pStart = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packs = JSON.parse((() => {
  let d = 0, inS = false, es = false;
  for (let k = pStart; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return html.slice(pStart, k + 1); }
  }
  throw new Error('PACKS not parsed');
})());
const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function keyForStem(stem) {
  const want = norm(stem).slice(0, 70);
  for (const p of packs) {
    const i = (p.questions || []).findIndex(q => norm(q[0]).slice(0, 70) === want);
    if (i >= 0) return { pack: p.id, idx: i, key: p.questions[i][2] };
  }
  return null;
}

/* ---- the strict rules, with no escape clause ---- */
function correctStrict(p, today) {
  const a = (p.attempts) || {};
  const ids = Object.keys(a);
  if (!ids.length) return 'no attempt recorded';
  const r = a[ids[0]];
  if (r.lastCorrect !== true) return 'lastCorrect is ' + r.lastCorrect;
  if (!(r.correct >= 1)) return 'correct is ' + r.correct;
  if (!(r.streak >= 1)) return 'streak is ' + r.streak;
  if (!(r.interval >= 1)) return 'interval is ' + r.interval;
  if (!r.due || String(r.due) <= today) return 'due is ' + r.due;
  return null;
}
function wrongStrict(p, today) {
  const a = (p.attempts) || {};
  const ids = Object.keys(a);
  if (!ids.length) return 'no attempt recorded';
  const r = a[ids[0]];
  if (r.lastCorrect !== false) return 'lastCorrect is ' + r.lastCorrect;
  if (r.correct !== 0) return 'correct is ' + r.correct;
  if (r.interval !== 0) return 'interval is ' + r.interval;
  if (!r.due || String(r.due) < today) return 'due is ' + r.due;
  return null;
}

/* ---- bite-tests, on data, so they cannot depend on the browser ---- */
check(correctStrict({ attempts: {} }, '2026-01-01') !== null,
  'the check bites: a profile with no attempts fails the correct-answer check');
check(wrongStrict({ attempts: { x: { total: 1, correct: 0, interval: 0, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: an attempt without lastCorrect fails the strict wrong-answer check');
check(wrongStrict({ attempts: { x: { total: 1, correct: 1, lastCorrect: true, interval: 1, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: a correct attempt fails the strict wrong-answer rule (no escape clause)');
check(correctStrict({ attempts: { x: { total: 1, correct: 1, lastCorrect: true, streak: 1, interval: 1, due: '2999-01-01' } } }, '2026-01-01') === null,
  'the strict correct rule passes a well-formed correct attempt');

/* ---- one browser, one page, three rounds ---- */
const { srv, port } = await serve(ROOT);
let browser = null;
let died = false;
const errors = [];

try {
  browser = await puppeteer.launch({
    executablePath: '/usr/local/bin/chromium', headless: true,
    env: { ...process.env, TZ },
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  /* a dead browser must read as a failure, not as a crash with no TOTAL */
  browser.on('disconnected', () => { died = true; console.log('      EVENT browser disconnected'); });

  const page = await browser.newPage();
  page.on('error', e => { console.log('      EVENT page error: ' + String(e).slice(0, 70)); });
  await page.setViewport({ width: 430, height: 900 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const url = h => `http://127.0.0.1:${port}/${PAGE}${h}`;

  async function pageLocalDate(offset) {
    return await page.evaluate(off => {
      const d = new Date();
      d.setDate(d.getDate() + (off || 0));
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }, offset || 0);
  }
  async function profile() {
    return await page.evaluate(k => {
      try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; }
    }, KEY);
  }
  async function dismissFirstRun() {
    await page.evaluate(() => {
      const s = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
      if (s) s.click();
    });
    await wait(450);
  }
  async function resetTo(hash) {
    await page.goto(url(hash || '#today'), { waitUntil: 'domcontentloaded' });
    await wait(700);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(700);
    await dismissFirstRun();
  }
  async function startRound(fromHash) {
    await page.goto(url(fromHash || '#learn/units/practice'), { waitUntil: 'domcontentloaded' });
    await wait(900);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
      if (b) b.click();
    });
    for (let i = 0; i < 25; i++) {
      const h = await page.evaluate(() => location.hash);
      if (h === '#practice/session') break;
      await wait(200);
    }
    await wait(400);
    return (await page.evaluate(() => location.hash)) === '#practice/session';
  }
  async function retryMissed() {
    await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
    await wait(1000);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Retry missed questions/i.test(x.textContent || ''));
      if (b) b.click();
    });
    for (let i = 0; i < 25; i++) {
      const h = await page.evaluate(() => location.hash);
      if (h === '#practice/session') break;
      await wait(200);
    }
    await wait(500);
  }
  async function stemOf() {
    return await page.evaluate(() => {
      const e = document.querySelector('.quiz-q');
      return e ? (e.textContent || '').trim() : '';
    });
  }
  async function optionsOf() {
    return await page.evaluate(() => [...document.querySelectorAll('.option')].map(o => (o.textContent || '').trim()));
  }
  async function clickOption(i) {
    await page.evaluate(k => { const o = [...document.querySelectorAll('.option')][k]; if (o) o.click(); }, i);
    await wait(250);
  }
  async function pressCheck() {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    await wait(900);
  }

  /* ---------- (a) fresh profile: the retry button refuses ---------- */
  await resetTo('#today');
  await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
  await wait(1000);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Retry missed questions/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await wait(1200);
  const freshText = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  console.log('      (a) retry on a fresh profile: ' + freshText.slice(0, 100));
  check(/no questions were selected/i.test(freshText),
    'with a fresh profile the retry button refuses with "no questions were selected"');
  console.log('      (a) done');

  /* ---------- (b) round 1: a correct answer, on the real key ---------- */
  await resetTo('#today');
  const today = await pageLocalDate(0);
  const tomorrow = await pageLocalDate(1);
  console.log('      timezone ' + TZ + ', local today ' + today + ', local tomorrow ' + tomorrow);

  const started1 = await startRound();
  check(started1, 'round 1 started (#practice/session appeared)');
  const stem1 = await stemOf();
  const key1 = keyForStem(stem1);
  const opts1 = await optionsOf();
  console.log('      round 1 stem "' + stem1.slice(0, 50) + '" -> ' + (key1 ? key1.pack + ' key ' + key1.key : 'NO MATCH'));
  check(!!key1, 'the on-screen stem matches a PACKS question',
    'stem "' + stem1.slice(0, 70) + '" did not match any PACKS question');
  check(opts1.length === 4, 'four options are on screen', opts1.length + '');

  if (key1 && opts1.length === 4) {
    await clickOption(key1.key);
    await pressCheck();
    const p1 = await profile();
    const k1 = Object.keys(p1.attempts || {});
    for (const k of k1) console.log('      round 1 attempt ' + k + ': ' + JSON.stringify(p1.attempts[k]));
    const bad1 = correctStrict(p1, today);
    check(bad1 === null, 'round 1: a correct answer records lastCorrect true, correct, streak, interval and a future due', bad1 || '');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(1200);
    const p1b = await profile();
    const k1b = Object.keys(p1b.attempts || {});
    check(k1b.length > 0 && k1b.every(k => k1.includes(k)), 'the attempt survives a reload',
      'before [' + k1.join(',') + '] after [' + k1b.join(',') + ']');
    const rec = k1.length ? p1.attempts[k1[0]] : {};
    const shape = ['total', 'correct', 'lastCorrect', 'interval', 'due', 'choice', 'streak'];
    const missing = shape.filter(f => rec[f] === undefined);
    check(missing.length === 0, 'the attempt carries total, correct, lastCorrect, interval, due, choice and streak', missing.join(', '));
  }
  console.log('      (b) round 1 done');

  /* ---------- (c) round 2: a wrong answer, then the missed pool, then the same question right ---------- */
  await resetTo('#today');
  const started2 = await startRound();
  check(started2, 'round 2 started (#practice/session appeared)');
  const stem2 = await stemOf();
  const key2 = keyForStem(stem2);
  const opts2 = await optionsOf();
  console.log('      round 2 stem "' + stem2.slice(0, 50) + '" -> ' + (key2 ? key2.pack + ' key ' + key2.key : 'NO MATCH'));
  check(!!key2, 'the round-2 stem matches a PACKS question',
    'stem "' + stem2.slice(0, 70) + '" did not match any PACKS question');
  check(opts2.length === 4, 'round 2 has four options', opts2.length + '');

  let retried = false;
  if (key2 && opts2.length === 4) {
    await clickOption(key2.key === 0 ? 1 : 0);
    await pressCheck();
    const p2 = await profile();
    const k2 = Object.keys(p2.attempts || {});
    for (const k of k2) console.log('      round 2 wrong attempt ' + k + ': ' + JSON.stringify(p2.attempts[k]));
    const bad2 = wrongStrict(p2, today);
    check(bad2 === null, 'round 2: a wrong answer records lastCorrect false, correct 0, interval 0 and a due from today', bad2 || '');
    const recallLine = await page.evaluate(() => /recall queue/i.test(document.body.innerText));
    check(recallLine, 'the screen says the answer went to the recall queue');

    /* the round note, read on this session screen where .quiz-q lives */
    const note = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    check(/answers you have already checked stay saved/i.test(note) || /stay saved/i.test(note),
      'the round note still says checked answers stay saved', note.slice(0, 120));

    /* the missed pool: retry opens a 1/1 round with the same question */
    await retryMissed();
    const retryText = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    const retryStem = await stemOf();
    const hasHeader = /RETRY MISSED/i.test(retryText);
    const hasCount = /\b1 \/ 1\b/.test(retryText);
    const hasOrigin = /Origin: Physics · units-0/i.test(retryText);
    const sameStem = retryStem && stem2 && retryStem.slice(0, 40) === stem2.slice(0, 40);
    console.log('      retry: header ' + hasHeader + ', count ' + hasCount + ', origin ' + hasOrigin + ', same stem ' + !!sameStem);
    check(hasHeader, 'after a wrong answer, retry missed opens a RETRY MISSED round');
    check(hasCount, 'the retry round holds exactly the one missed question', retryText.slice(0, 120));
    check(hasOrigin, 'the retry round keeps the same pack origin');
    check(!!sameStem, 'the retry round shows the same question that was answered wrong',
      '"' + retryStem.slice(0, 40) + '" vs "' + stem2.slice(0, 40) + '"');

    /* the same question, answered right: interval 0 -> 1 */
    if (sameStem) {
      const k2b = keyForStem(retryStem);
      const optsB = await optionsOf();
      if (k2b && optsB.length === 4) {
        await clickOption(k2b.key);
        await pressCheck();
        const pb = await profile();
        const kb = Object.keys(pb.attempts || {});
        const rb = kb.length ? pb.attempts[kb[0]] : {};
        console.log('      progression record ' + JSON.stringify(rb));
        const badB = [];
        if (rb.total !== 2) badB.push('total ' + rb.total);
        if (rb.correct !== 1) badB.push('correct ' + rb.correct);
        if (rb.lastCorrect !== true) badB.push('lastCorrect ' + rb.lastCorrect);
        if (rb.interval !== 1) badB.push('interval ' + rb.interval);
        if (rb.streak !== 1) badB.push('streak ' + rb.streak);
        if (String(rb.due) !== tomorrow) badB.push('due ' + rb.due + ' (want ' + tomorrow + ')');
        check(badB.length === 0, 'answering the same question right moves interval 0 -> 1, total 2, correct 1',
          badB.join('; '));
        retried = true;
      }
    }
  }
  console.log('      (c) round 2 done');
  check(retried, 'the progression was driven through the retry path');

} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 100));
} finally {
  check(!died, 'the browser died during the run');
  try { if (browser) await browser.close(); } catch (e) {}
  try { srv.close(); } catch (e) {}
}

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
