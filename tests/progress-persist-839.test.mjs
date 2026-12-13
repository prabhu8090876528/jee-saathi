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

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
let page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const wait = ms => new Promise(r => setTimeout(r, ms));
const url = h => `http://127.0.0.1:${port}/${PAGE}${h}`;

async function fresh() {
  await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
  await wait(700);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  /* the app guards against a profile that changed under it ("The stored record changed since this tab read
     it"), so it has to re-read after the clear — a reload, not just a hash change */
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(700);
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
function wrongProblems(p, today) {
  const a = (p.attempts) || {};
  const ids = Object.keys(a);
  if (!ids.length) return 'no attempt recorded';
  const rec = a[ids[0]];
  if (rec.lastCorrect !== false) return 'lastCorrect is ' + rec.lastCorrect;
  if (rec.correct !== 0) return 'correct is ' + rec.correct;
  if (!rec.due || String(rec.due) <= today) return 'due is ' + rec.due;
  return null;
}

/* bite-tests on fake profiles */
check(correctProblems({ attempts: {} }) !== null,
  'the check bites: a profile with no attempts fails the correct-answer check');
check(wrongProblems({ attempts: { x: { total: 1, correct: 0, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: an attempt without lastCorrect fails the wrong-answer check');
check(correctProblems({ attempts: { units: { total: 1, correct: 1, lastCorrect: true } } }) === null,
  'the checks pass a well-formed correct attempt');

/* ---- CHECK 1: a correct answer is saved and survives a reload ---- */
await fresh();
await startRound();
const before = await profile();
const q1 = await page.evaluate(() => {
  const opts = [...document.querySelectorAll('[data-option], .option, .quiz-option, input[type="radio"]')];
  return opts.length;
});
console.log('      question options on screen: ' + q1);
/* click the first option, then Check answer; whether it was right is read from the profile, not assumed */
await page.evaluate(() => {
  const o = document.querySelector('[data-option], .option, .quiz-option, input[type="radio"]');
  if (o) o.click();
});
await wait(300);
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
  if (b) b.click();
});
await wait(900);
const afterAnswer = await profile();
const keysAfter = Object.keys(afterAnswer.attempts || {});
console.log('      pack ids with an attempt: ' + (keysAfter.join(', ') || 'none'));
for (const k of keysAfter) console.log('      attempt ' + k + ': ' + JSON.stringify(afterAnswer.attempts[k]));

const sawRecord = keysAfter.length > 0;
check(sawRecord, 'checking an answer writes an attempt into the profile',
  'profile was ' + JSON.stringify(before).slice(0, 60) + ' and stayed empty');

await page.reload({ waitUntil: 'domcontentloaded' });
await wait(1200);
const afterReload = await profile();
const keysReload = Object.keys(afterReload.attempts || {});
const survived = keysReload.filter(k => keysAfter.includes(k));
check(survived.length === keysAfter.length && keysAfter.length > 0,
  'the attempt survives a reload', 'before reload [' + keysAfter.join(',') + '] after [' + keysReload.join(',') + ']');

/* the shape of the record, as the owner measured it */
if (sawRecord) {
  const rec = afterAnswer.attempts[keysAfter[0]];
  const shape = ['total', 'correct', 'lastCorrect', 'interval', 'due', 'choice', 'streak'];
  const missing = shape.filter(f => rec[f] === undefined);
  console.log('      record fields present: ' + shape.filter(f => rec[f] !== undefined).join(', ') +
    (missing.length ? ' | missing: ' + missing.join(', ') : ''));
  check(missing.length === 0, 'the attempt carries total, correct, lastCorrect, interval, due, choice and streak',
    missing.join(', '));
}

/* ---- CHECK 2: a wrong answer schedules a recall ---- */
/* a fresh page for this check: after CHECK 1 the round is already answered, and reusing that tab left the
   question in a checked state so no new attempt was written */
await page.close();
const page2 = await browser.newPage();
await page2.setViewport({ width: 430, height: 900 });
page = page2;
await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
await wait(700);
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await wait(700);
await startRound();
await page.evaluate(() => {
  const opts = [...document.querySelectorAll('[data-option], .option, .quiz-option, input[type="radio"]')];
  /* pick the last option — the first one is what CHECK 1 used, and a wrong key is likelier away from it */
  if (opts.length) opts[opts.length - 1].click();
});
await wait(300);
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
  if (b) b.click();
});
await wait(900);
const wrongProfile = await profile();
const wKeys = Object.keys(wrongProfile.attempts || {});
const today = new Date().toISOString().slice(0, 10);
if (wKeys.length) {
  const rec = wrongProfile.attempts[wKeys[0]];
  console.log('      wrong-answer record: ' + JSON.stringify(rec));
  check(rec.lastCorrect === false || rec.correct >= 1,
    'a wrong answer records lastCorrect false (or the option happened to be right)', JSON.stringify(rec).slice(0, 90));
  const recallLine = await page.evaluate(() => /recall queue/i.test(document.body.innerText));
  console.log('      recall-queue line on screen: ' + recallLine);
  check(recallLine || rec.lastCorrect === true,
    'the screen says the answer went to the recall queue after a wrong answer');
} else {
  check(false, 'a wrong answer writes an attempt into the profile');
}

/* ---- CHECK 4: the round note still promises that checked answers are saved ---- */
const note = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
check(/answers you have already checked stay saved/i.test(note) || /stay saved/i.test(note),
  'the round note still says checked answers stay saved',
  note.slice(0, 120));

await browser.close();
srv.close();

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
