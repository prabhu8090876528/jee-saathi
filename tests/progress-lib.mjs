/* BATCH 846 — shared helpers for the three small progress suites.

   Batch 845 kept everything in one suite; it was green here but ~110 s long, and a smaller machine killed
   Chrome part-way. The work is now split so each file runs one short path.
*/
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

export const KEY = 'aaroh-integrated-coach-reader-private-v1';
export const TZ = 'Asia/Kolkata';

export function makeChecker() {
  let pass = 0, fail = 0;
  const check = (ok, label, detail) => {
    if (ok) { pass++; console.log('PASS  ' + label); }
    else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
  };
  const finish = (tag) => {
    console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + tag + ']');
    process.exit(fail ? 1 : 0);
  };
  return { check, finish };
}

export function loadPacks(root, page) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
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
  const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const keyForStem = (stem) => {
    const want = norm(stem).slice(0, 70);
    for (const p of packs) {
      const i = (p.questions || []).findIndex(q => norm(q[0]).slice(0, 70) === want);
      if (i >= 0) return { pack: p.id, idx: i, key: p.questions[i][2] };
    }
    return null;
  };
  return { packs, keyForStem };
}

export const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function correctStrict(p, today) {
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
export function wrongStrict(p, today) {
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

/* one browser, one page, with the death guard every file shares */
export async function openBrowser(root, pageFile, check) {
  const { srv, port } = await serve(root);
  let browser = null, died = false;
  browser = await puppeteer.launch({
    executablePath: '/usr/local/bin/chromium', headless: true,
    env: { ...process.env, TZ },
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  browser.on('disconnected', () => { died = true; console.log('      EVENT browser disconnected'); });
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const url = h => `http://127.0.0.1:${port}/${pageFile}${h}`;
  return {
    srv, browser, page, wait, url,
    died: () => died,
    close: async () => { try { await browser.close(); } catch (e) {} try { srv.close(); } catch (e) {} },
    checkDeath: () => check(!died, 'the browser did not die during the run', 'the browser died during the run')
  };
}

export async function pageLocalDate(page, offset) {
  return await page.evaluate(off => {
    const d = new Date();
    d.setDate(d.getDate() + (off || 0));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }, offset || 0);
}
export async function profile(page) {
  return await page.evaluate(k => {
    try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; }
  }, KEY);
}
export async function resetTo(page, wait, url, hash) {
  await page.goto(url(hash || '#today'), { waitUntil: 'domcontentloaded' });
  await wait(700);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(700);
  await page.evaluate(() => {
    const s = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
    if (s) s.click();
  });
  await wait(450);
}
export async function startRound(page, wait, url) {
  await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
  await wait(900);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
    if (b) b.click();
  });
  for (let i = 0; i < 25; i++) {
    if ((await page.evaluate(() => location.hash)) === '#practice/session') break;
    await wait(200);
  }
  await wait(400);
  return (await page.evaluate(() => location.hash)) === '#practice/session';
}
export async function retryMissed(page, wait, url) {
  await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
  await wait(700);
  /* a cold load can land on the chapter page instead of the practice desk; a reload settles the route */
  if (!(await page.evaluate(() => /Retry missed questions/i.test(document.body.innerText)))) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(900);
  }
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Retry missed questions/i.test(x.textContent || ''));
    if (b) b.click();
  });
  for (let i = 0; i < 25; i++) {
    if ((await page.evaluate(() => location.hash)) === '#practice/session') break;
    await wait(200);
  }
  /* the refusal line renders after the click settles; 1200 ms is what the 845 run used */
  await wait(1200);
}
export async function stemOf(page) {
  return await page.evaluate(() => {
    const e = document.querySelector('.quiz-q');
    return e ? (e.textContent || '').trim() : '';
  });
}
export async function optionsOf(page) {
  return await page.evaluate(() => [...document.querySelectorAll('.option')].map(o => (o.textContent || '').trim()));
}
export async function clickOption(page, wait, i) {
  await page.evaluate(k => { const o = [...document.querySelectorAll('.option')][k]; if (o) o.click(); }, i);
  await wait(250);
}
export async function pressCheck(page, wait) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Check answer|Check$/i.test((x.textContent || '').trim()));
    if (b) b.click();
  });
  await wait(900);
}
