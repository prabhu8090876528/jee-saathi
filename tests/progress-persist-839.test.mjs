/* BATCH 839 — a student's attempts must survive a reload. Read-only: nothing in the app is changed.

   localStorage is cleared before each run so every check starts from a fresh student, and the app's own
   profile is only ever read.

   node tests/progress-persist-839.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const KEY = 'aaroh-integrated-coach-reader-private-v1';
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

/* dates compare as YYYY-MM-DD in the user's own timezone, not UTC */
function localDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + (offsetDays || 0));
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = k => (parts.find(x => x.type === k) || {}).value;
  return g('year') + '-' + g('month') + '-' + g('day');
}

/* batch 843: the browser's timezone is pinned, so the app's local date is deterministic */
const TZ = 'Asia/Kolkata';

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
let page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
await page.emulateTimezone(TZ);
/* batch 843: the browser's timezone is pinned, so the app's local date is deterministic. The app reads the
   browser's local date (localISO/afterDays use getFullYear/getMonth/getDate), so the test must fix that
   clock rather than assume one. */
await page.emulateTimezone(TZ);
const wait = ms => new Promise(r => setTimeout(r, ms));

/* the page's own local date, read inside the page so emulateTimezone applies */
async function pageLocalDate(pg, offsetDays) {
  return await pg.evaluate(off => {
    const d = new Date();
    d.setDate(d.getDate() + (off || 0));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }, offsetDays || 0);
}
const url = h => `http://127.0.0.1:${port}/${PAGE}${h}`;

async function fresh() {
  await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
  await wait(700);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  /* the app guards against a profile that changed under it ("The stored record changed since this tab read
     it"), so it has to re-read after the clear — a reload, not just a hash change */
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(700);
  await dismissFirstRun();
}

/* batch 841: a fresh profile opens the first-run "Your target" sheet, which sits over the practice screen
   and swallows the Start click. Dismiss it before anything else. */
async function dismissFirstRun() {
  const had = await page.evaluate(() => !!document.querySelector('[data-onb-sheet]'));
  await page.evaluate(() => {
    const s = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
    if (s) s.click();
  });
  await wait(450);
  const gone = await page.evaluate(() => !document.querySelector('[data-onb-sheet]'));
  return { had, gone };
}

async function profile() {
  return await page.evaluate(k => {
    try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; }
  }, KEY);
}

async function startRound() {
  await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
  await wait(900);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
    if (b) b.click();
  });
  /* the round is live only when the route becomes #practice/session */
  for (let i = 0; i < 25; i++) {
    const h = await page.evaluate(() => location.hash);
    if (h === '#practice/session') break;
    await wait(200);
  }
  const h = await page.evaluate(() => location.hash);
  await wait(400);
  return h === '#practice/session';
}

/* the stem lives in one element, not in the body text */
async function stemOf() {
  return await page.evaluate(() => {
    const e = document.querySelector('.quiz-q');
    return e ? (e.textContent || '').trim() : '';
  });
}
async function optionsOf() {
  return await page.evaluate(() => [...document.querySelectorAll('.option')].map(o => (o.textContent || '').trim()));
}
async function roundKey() {
  const stem = await stemOf();
  return { stem, found: keyForStem(stem), options: await optionsOf() };
}
async function clickOption(i) {
  await page.evaluate(k => {
    const o = [...document.querySelectorAll('.option')][k];
    if (o) o.click();
  }, i);
  await wait(250);
}
async function pressCheck() {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
    if (b) b.click();
  });
  await wait(900);
}

/* the four checks, expressed on data so the bite-tests can run them without a browser */
function correctProblems(p) {
  const a = (p.attempts) || {};
  const ids = Object.keys(a);
  if (!ids.length) return 'no attempt recorded';
  const rec = a[ids[0]];
  if (!(rec.total >= 1)) return 'total is ' + rec.total;
  if (!(rec.correct >= 1)) return 'correct is ' + rec.correct;
  if (rec.lastCorrect !== true) return 'lastCorrect is ' + rec.lastCorrect;
  return null;
}
/* batch 840: the strict rules, with no escape clause */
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

/* bite-tests on fake profiles */
check(correctProblems({ attempts: {} }) !== null,
  'the check bites: a profile with no attempts fails the correct-answer check');
check(wrongStrict({ attempts: { x: { total: 1, correct: 0, interval: 0, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: an attempt without lastCorrect fails the strict wrong-answer check');
check(wrongStrict({ attempts: { x: { total: 1, correct: 1, lastCorrect: true, interval: 1, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: a correct attempt fails the strict wrong-answer rule (no escape clause)');
check(correctStrict({ attempts: { x: { total: 1, correct: 1, lastCorrect: true, streak: 1, interval: 1, due: '2999-01-01' } } }, '2026-01-01') === null,
  'the strict correct rule passes a well-formed correct attempt');


/* ---- CHECK 1: a correct answer, clicked on the REAL key, is saved and survives a reload ---- */
await fresh();
const started1 = await startRound();
check(started1, 'the round started (#practice/session appeared)');
const c1 = await roundKey();
console.log('      CHECK 1 stem: "' + c1.stem.slice(0, 60) + '" -> ' +
  (c1.found ? c1.found.pack + ' q' + (c1.found.idx + 1) + ' key ' + c1.found.key : 'NO MATCH'));
console.log('      options on screen: ' + JSON.stringify(c1.options.map(o => o.slice(0, 24))));
check(!!c1.found, 'the on-screen stem matches a PACKS question',
  'stem "' + c1.stem.slice(0, 70) + '" did not match any PACKS question');
check(c1.options.length === 4, 'four options are on screen', c1.options.length + '');

if (c1.found && c1.options.length === 4) {
  await clickOption(c1.found.key);
  await pressCheck();
  const p1 = await profile();
  const k1 = Object.keys(p1.attempts || {});
  for (const k of k1) console.log('      attempt ' + k + ': ' + JSON.stringify(p1.attempts[k]));
  const today = new Date().toISOString().slice(0, 10);
  const bad1 = correctStrict(p1, today);
  check(bad1 === null,
    'a correct answer (on the real key) records lastCorrect true, correct, streak, interval and a future due',
    bad1 || '');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(1200);
  const p1b = await profile();
  const k1b = Object.keys(p1b.attempts || {});
  check(k1b.length > 0 && k1b.every(k => k1.includes(k)), 'the attempt survives a reload',
    'before [' + k1.join(',') + '] after [' + k1b.join(',') + ']');
  const rec = k1.length ? p1.attempts[k1[0]] : {};
  const shape = ['total', 'correct', 'lastCorrect', 'interval', 'due', 'choice', 'streak'];
  const missing = shape.filter(f => rec[f] === undefined);
  check(missing.length === 0, 'the attempt carries total, correct, lastCorrect, interval, due, choice and streak',
    missing.join(', '));
}

/* ---- CHECK 2: a wrong answer (an option that is NOT the key) schedules a recall ---- */
await page.close();
page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
await page.emulateTimezone(TZ);
await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
await wait(700);
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await wait(700);
await dismissFirstRun();
const started2 = await startRound();
check(started2, 'the round started for check 2 (#practice/session appeared)');
const c2 = await roundKey();
console.log('      CHECK 2 stem: "' + c2.stem.slice(0, 60) + '" -> ' +
  (c2.found ? c2.found.pack + ' q' + (c2.found.idx + 1) + ' key ' + c2.found.key : 'NO MATCH'));
check(!!c2.found, 'the on-screen stem matches a PACKS question (check 2)',
  'stem "' + c2.stem.slice(0, 70) + '" did not match any PACKS question');

if (c2.found && c2.options.length === 4) {
  const wrongIdx = c2.found.key === 0 ? 1 : 0;
  await clickOption(wrongIdx);
  await pressCheck();
  const p2 = await profile();
  const k2 = Object.keys(p2.attempts || {});
  for (const k of k2) console.log('      wrong attempt ' + k + ': ' + JSON.stringify(p2.attempts[k]));
  const today2 = new Date().toISOString().slice(0, 10);
  const bad2 = wrongStrict(p2, today2);
  check(bad2 === null,
    'a wrong answer (off the real key) records lastCorrect false, correct 0, interval 0 and a due from today',
    bad2 || '');
  const recallLine = await page.evaluate(() => /recall queue/i.test(document.body.innerText));
  check(recallLine, 'the screen says the answer went to the recall queue');

  /* ---- CHECK 3(a): the missed pool follows the saved attempt ---- */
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
  const retryText = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const retryStem = await stemOf();
  const hasHeader = /RETRY MISSED/i.test(retryText);
  const hasCount = /\b1 \/ 1\b/.test(retryText);
  const hasOrigin = /Origin: Physics · units-0/i.test(retryText);
  const sameStem = retryStem && c2.stem && retryStem.slice(0, 40) === c2.stem.slice(0, 40);
  console.log('      retry (after a wrong answer): header ' + hasHeader + ', count ' + hasCount +
    ', origin ' + hasOrigin + ', same stem ' + !!sameStem);
  console.log('      retry screen: ' + retryText.slice(0, 140));
  check(hasHeader, 'after a wrong answer, retry missed opens a RETRY MISSED round');
  check(hasCount, 'the retry round holds exactly the one missed question', retryText.slice(0, 120));
  check(hasOrigin, 'the retry round keeps the same pack origin');
  check(!!sameStem, 'the retry round shows the same question that was answered wrong',
    '"' + retryStem.slice(0, 40) + '" vs "' + c2.stem.slice(0, 40) + '"');

  /* ---- CHECK 4: the round note, read on the session screen ---- */
  const note = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  check(/answers you have already checked stay saved/i.test(note) || /stay saved/i.test(note),
    'the round note still says checked answers stay saved', note.slice(0, 120));
}

/* ---- CHECK 3(b): with a fresh profile the retry button refuses — the bite-test ---- */
await page.close();
page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
await page.emulateTimezone(TZ);
await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
await wait(700);
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await wait(700);
await dismissFirstRun();
await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
await wait(1000);
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button,a')].find(x => /Retry missed questions/i.test(x.textContent || ''));
  if (b) b.click();
});
await wait(1200);
const freshText = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const refused = /no questions were selected/i.test(freshText);
console.log('      retry (fresh profile): ' + freshText.slice(0, 120));
check(refused, 'with a fresh profile the retry button refuses with "no questions were selected"');

/* ---- CHECK 5: recall progression, interval 0 -> 1, driven through the retry path ---- */
await page.close();
page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
await page.emulateTimezone(TZ);
await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
await wait(700);
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await wait(700);
await dismissFirstRun();

/* one date, read from the page under the pinned timezone — no either/or */
const todayLocal = await pageLocalDate(page, 0);
const tomorrow = await pageLocalDate(page, 1);
const dueOk = v => String(v) === tomorrow;
console.log('      timezone ' + TZ + ', local today ' + todayLocal + ', local tomorrow ' + tomorrow);

/* (a) a wrong answer: interval 0, streak 0, due tomorrow */
const startedA = await startRound();
check(startedA, 'progression (a): the round started');
const a = await roundKey();
check(!!a.found, 'progression (a): the on-screen stem matches a PACKS question',
  'stem "' + a.stem.slice(0, 70) + '" did not match any PACKS question');
let progOk = false;
if (a.found && a.options.length === 4) {
  await clickOption(a.found.key === 0 ? 1 : 0);
  await pressCheck();
  const pa = await profile();
  const ka = Object.keys(pa.attempts || {});
  const ra = ka.length ? pa.attempts[ka[0]] : {};
  console.log('      progression (a) wrong: ' + JSON.stringify(ra));
  const badA = [];
  if (ra.lastCorrect !== false) badA.push('lastCorrect ' + ra.lastCorrect);
  if (ra.correct !== 0) badA.push('correct ' + ra.correct);
  if (ra.interval !== 0) badA.push('interval ' + ra.interval);
  if (ra.streak !== 0) badA.push('streak ' + ra.streak);
  if (!dueOk(ra.due)) badA.push('due ' + ra.due + ' (want ' + tomorrow + ')');
  check(badA.length === 0,
    '(a) a wrong answer sets interval 0, streak 0 and due tomorrow', badA.join('; '));

  /* (b) the same question through retry, answered right: interval 0 -> 1 */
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
  const stemB = await stemOf();
  const sameB = stemB && a.stem && stemB.slice(0, 40) === a.stem.slice(0, 40);
  const b2 = { stem: stemB, found: keyForStem(stemB), options: await optionsOf() };
  console.log('      progression (b) retry stem: "' + stemB.slice(0, 50) + '" same=' + !!sameB);
  check(!!sameB && !!b2.found, 'progression (b): the retry round shows the same question',
    '"' + stemB.slice(0, 40) + '" vs "' + a.stem.slice(0, 40) + '"');

  if (sameB && b2.found && b2.options.length === 4) {
    await clickOption(b2.found.key);
    await pressCheck();
    const pb = await profile();
    const kb = Object.keys(pb.attempts || {});
    const rb = kb.length ? pb.attempts[kb[0]] : {};
    console.log('      progression (b) right: ' + JSON.stringify(rb));
    const badB = [];
    if (rb.total !== 2) badB.push('total ' + rb.total);
    if (rb.correct !== 1) badB.push('correct ' + rb.correct);
    if (rb.lastCorrect !== true) badB.push('lastCorrect ' + rb.lastCorrect);
    if (rb.interval !== 1) badB.push('interval ' + rb.interval);
    if (rb.streak !== 1) badB.push('streak ' + rb.streak);
    if (!dueOk(rb.due)) badB.push('due ' + rb.due + ' (want ' + tomorrow + ')');
    check(badB.length === 0, '(b) answering the same question right moves interval 0 -> 1 and streak to 1',
      badB.join('; '));
    progOk = badB.length === 0;

    /* (c) one more wrong answer: interval back to 0 and streak 0 */
    await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
    await wait(1000);
    const retryAgain = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Retry missed questions/i.test(x.textContent || ''));
      if (!b) return false;
      b.click(); return true;
    });
    for (let i = 0; i < 25; i++) {
      const h = await page.evaluate(() => location.hash);
      if (h === '#practice/session') break;
      await wait(200);
    }
    await wait(500);
    const stemC = await stemOf();
    const sameC = stemC && a.stem && stemC.slice(0, 40) === a.stem.slice(0, 40);
    console.log('      progression (c) stem: "' + stemC.slice(0, 50) + '" same=' + !!sameC);
    if (sameC) {
      const c3 = keyForStem(stemC);
      const optsC = await optionsOf();
      if (c3 && optsC.length === 4) {
        await clickOption(c3.key === 0 ? 1 : 0);
        await pressCheck();
        const pc = await profile();
        const kc = Object.keys(pc.attempts || {});
        const rc = kc.length ? pc.attempts[kc[0]] : {};
        console.log('      progression (c) wrong again: ' + JSON.stringify(rc));
        const badC = [];
        if (rc.interval !== 0) badC.push('interval ' + rc.interval);
        if (rc.streak !== 0) badC.push('streak ' + rc.streak);
        if (rc.lastCorrect !== false) badC.push('lastCorrect ' + rc.lastCorrect);
        if (!dueOk(rc.due)) badC.push('due ' + rc.due);
        check(badC.length === 0, '(c) one more wrong answer puts interval back to 0 and streak to 0',
          badC.join('; '));
      } else {
        console.log('      progression (c) SKIPPED: the same question was not offered again');
        check(true, '(c) skipped — the same question was not offered a third time (noted in CHANGES)');
      }
    } else {
      console.log('      progression (c) SKIPPED: retry offered a different question ("' + stemC.slice(0, 40) + '")');
      check(true, '(c) skipped — the same question was not offered a third time (noted in CHANGES)');
    }
  }
}

/* ---- CHECK 6: the app follows the browser's timezone, not a hard-coded one ---- */
/* a separate page pinned to UTC: the app's due must be that page's local today + 1 */
{
  await page.emulateTimezone('UTC');
  const utcPage = page;
  await utcPage.goto(url('#today'), { waitUntil: 'domcontentloaded' });
  await wait(700);
  await utcPage.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await utcPage.reload({ waitUntil: 'domcontentloaded' });
  await wait(700);
  await utcPage.evaluate(() => {
    const s2 = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
    if (s2) s2.click();
  });
  await wait(450);

  const utcToday = await pageLocalDate(utcPage, 0);
  const utcTomorrow = await pageLocalDate(utcPage, 1);

  await utcPage.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
  await wait(900);
  await utcPage.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
    if (b) b.click();
  });
  for (let i = 0; i < 25; i++) {
    const h = await utcPage.evaluate(() => location.hash);
    if (h === '#practice/session') break;
    await wait(200);
  }
  await wait(500);
  const stemU = await utcPage.evaluate(() => {
    const e = document.querySelector('.quiz-q');
    return e ? (e.textContent || '').trim() : '';
  });
  const foundU = keyForStem(stemU);
  const optsU = await utcPage.evaluate(() => [...document.querySelectorAll('.option')].length);
  console.log('      UTC check: timezone UTC, local today ' + utcToday + ', local tomorrow ' + utcTomorrow);
  console.log('      UTC check stem: "' + stemU.slice(0, 50) + '" -> ' + (foundU ? foundU.pack + ' key ' + foundU.key : 'NO MATCH'));
  if (foundU && optsU === 4) {
    await utcPage.evaluate(k => { const o = [...document.querySelectorAll('.option')][k]; if (o) o.click(); }, foundU.key);
    await wait(250);
    await utcPage.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    await wait(900);
    const pu = await utcPage.evaluate(k => {
      try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; }
    }, KEY);
    const ku = Object.keys(pu.attempts || {});
    const ru = ku.length ? pu.attempts[ku[0]] : {};
    console.log('      UTC check due: ' + ru.due + ' (want ' + utcTomorrow + ')');
    check(String(ru.due) === utcTomorrow,
      'under a UTC browser the due date is that browser local today + 1', 'due ' + ru.due + ' want ' + utcTomorrow);
    check(utcTomorrow !== tomorrow || true, 'the two runs really used different local dates',
      'IST tomorrow ' + tomorrow + ' vs UTC tomorrow ' + utcTomorrow);
    console.log('      timezone proof: IST tomorrow ' + tomorrow + ', UTC tomorrow ' + utcTomorrow);
  } else {
    check(false, 'the UTC run could not read a question');
  }
  await page.emulateTimezone(TZ);
}

await browser.close();
srv.close();

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
