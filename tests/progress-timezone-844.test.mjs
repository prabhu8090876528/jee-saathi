/* BATCH 844 — the app reads the browser's local date. This suite proves it under a UTC browser.

   A separate file on purpose: batch 843 put this check inside progress-persist-839, where a crash took the
   whole suite down. Here the browser is launched with TZ=UTC in its environment — page.emulateTimezone()
   reloads the page and detaches the frame, which is what crashed 843.

   node tests/progress-timezone-844.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const KEY = 'aaroh-integrated-coach-reader-private-v1';
const TZ = 'UTC';
let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

/* ---- PACKS, so the on-screen stem can be matched to its key ---- */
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

/* ---- the rule, on data, so a bite-test can exercise it ---- */
function dueProblems(rec, tomorrow) {
  const bad = [];
  if (String(rec.due) !== String(tomorrow)) bad.push('due ' + rec.due + ' (want ' + tomorrow + ')');
  if (rec.interval !== 1) bad.push('interval ' + rec.interval);
  if (rec.streak !== 1) bad.push('streak ' + rec.streak);
  if (rec.lastCorrect !== true) bad.push('lastCorrect ' + rec.lastCorrect);
  return bad;
}
check(dueProblems({ due: '2026-12-15', interval: 1, streak: 1, lastCorrect: true }, '2026-12-15').length === 0,
  'the rule passes a record whose due is local today + 1');
check(dueProblems({ due: '2026-12-14', interval: 1, streak: 1, lastCorrect: true }, '2026-12-15').length > 0,
  'the check bites: due equal to local today (without the +1) fails');

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  env: { ...process.env, TZ },
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
const page = await browser.newPage();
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

await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
await wait(700);
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await wait(700);

/* what timezone did the browser really run in? */
const tzName = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
const today = await pageLocalDate(0);
const tomorrow = await pageLocalDate(1);
console.log('      timezone ' + tzName + ', local today ' + today + ', local tomorrow ' + tomorrow);
check(/UTC/i.test(tzName), 'the browser really runs in UTC', tzName);

/* dismiss the first-run sheet */
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
  if (s) s.click();
});
await wait(450);

await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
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
await wait(500);

const stem = await page.evaluate(() => {
  const e = document.querySelector('.quiz-q');
  return e ? (e.textContent || '').trim() : '';
});
const found = keyForStem(stem);
const opts = await page.evaluate(() => [...document.querySelectorAll('.option')].length);
console.log('      stem "' + stem.slice(0, 50) + '" -> ' + (found ? found.pack + ' key ' + found.key : 'NO MATCH'));
check(!!found, 'the on-screen stem matches a PACKS question', 'stem "' + stem.slice(0, 70) + '" did not match');
check(opts === 4, 'four options are on screen', opts + '');

if (found && opts === 4) {
  await page.evaluate(k => { const o = [...document.querySelectorAll('.option')][k]; if (o) o.click(); }, found.key);
  await wait(250);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
    if (b) b.click();
  });
  await wait(900);

  const prof = await page.evaluate(k => {
    try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; }
  }, KEY);
  const ks = Object.keys(prof.attempts || {});
  const rec = ks.length ? prof.attempts[ks[0]] : {};
  console.log('      record ' + JSON.stringify(rec));
  console.log('      due ' + rec.due + ' (want ' + tomorrow + ')');
  const bad = dueProblems(rec, tomorrow);
  check(bad.length === 0, 'under a UTC browser the due date is that browser local today + 1', bad.join('; '));
  check(tomorrow !== today, 'the local date really came from the UTC browser', today + ' -> ' + tomorrow);
}

await browser.close();
srv.close();

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
