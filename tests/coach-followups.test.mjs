/* Batch AL: related next questions under the Coach answer.
 * node tests/coach-followups.test.mjs  (http and file://, 360 and 1280) */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);

async function open(url, W, H) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'al-')), args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errors = [], net = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  page.on('request', r => { const u = r.url(); if (!u.startsWith('file://') && !u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) net.push(u.slice(0, 80)); });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1700);
  return { browser, page, errors, net };
}
async function ask(page, doubt) {
  await page.evaluate(() => document.querySelector('#uc-open').click()); await sleep(200);
  await page.evaluate(() => { const m = document.querySelector('#uc-menu'); if (m && !m.hidden) document.querySelector('#uc-direct').click(); });
  await sleep(300);
  await page.evaluate(d => { const t = document.querySelector('#uc-question'); t.value = d; document.querySelector('#uc-help').click(); }, doubt);
  await sleep(300);
  return page.evaluate(() => ({
    chips: [...document.querySelectorAll('#uc-followups .uc-chip')].map(b => b.textContent),
    label: (document.querySelector('#uc-followups') || {}).getAttribute ? document.querySelector('#uc-followups').getAttribute('aria-label') : '',
    lang: document.querySelector('#uc-followups') ? document.querySelector('#uc-followups').getAttribute('data-uc-lang') : '',
    answer: document.querySelector('#uc-answer').textContent
  }));
}
async function closePanel(page) {
  await page.evaluate(() => { const c = document.querySelector('#uc-close'); if (c) c.click(); }); await sleep(200);
}

/* ---------- http, 360 ---------- */
{
  const { browser, page, errors, net } = await open(`http://127.0.0.1:${port}/candidate.html`, 360, 640);
  const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));

  const screens = ['#today', '#learn', '#practice', '#formulas', '#settings'];
  const seen = [];
  for (const route of screens) {
    await page.evaluate(r => { location.hash = r; }, route); await sleep(800);
    const r = await ask(page, 'what does the sign convention mean here?');
    seen.push({ route, chips: r.chips.length, label: r.label });
    await closePanel(page);
  }
  ok('chips appear after an answer on five screens', seen.every(s => s.chips >= 1), seen.map(s => `${s.route}:${s.chips}`).join(' '));
  ok('the chip group carries an aria-label', seen.every(s => /Related next questions|Aage ke sawal/.test(s.label)), seen[0].label);

  /* two different doubts on the SAME screen */
  await page.evaluate(() => { location.hash = '#practice'; }); await sleep(800);
  const a = await ask(page, 'what does the sign convention mean here?'); await closePanel(page);
  const b = await ask(page, 'which units should I use?'); await closePanel(page);
  ok('two different doubts on the same screen give different chip sets',
     a.chips.join('|') !== b.chips.join('|') && a.chips.some(c => /sign convention/i.test(c)) && b.chips.some(c => /units/i.test(c)),
     `A: ${a.chips.join(' / ')} || B: ${b.chips.join(' / ')}`);

  /* Batch AM changed the contract: chips must come from the doubt or the displayed content,
     never from the Coach's own boilerplate answer. */
  const c = await ask(page, 'what does the sign convention mean here?');
  const fromDoubt = c.chips.some(ch => /sign convention/i.test(ch));
  const boiler = /explanation|explain answer|\bdoubt\b|\bcontext\b|live|connected|sent to AI/i;
  ok('at least one chip is built from the doubt, and none from the Coach boilerplate',
     fromDoubt && !c.chips.some(ch => boiler.test(ch)), c.chips.join(' / '));

  /* a Practice chip set never contains the correct option text before checking */
  const practiceChips = await page.evaluate(() => {
    const opts = [...document.querySelectorAll('#content .option, #content [data-option]')].map(o => o.textContent.trim()).filter(x => x.length > 2);
    const chips = [...document.querySelectorAll('#uc-followups .uc-chip')].map(b => b.textContent);
    return { opts: opts.slice(0, 4), chips };
  });
  const leak = practiceChips.chips.filter(ch => practiceChips.opts.some(o => ch.toLowerCase().includes(o.toLowerCase())));
  ok('a Practice chip set never contains an option text', leak.length === 0, leak.join(' | ') || `${practiceChips.chips.length} chips, ${practiceChips.opts.length} options`);

  /* tapping a chip goes through the same path, keeps the text, shows the honest limit */
  const tapped = await page.evaluate(() => {
    const chip = document.querySelector('#uc-followups .uc-chip');
    const text = chip.textContent;
    chip.click();
    return { text };
  });
  await sleep(400);
  const after = await page.evaluate(() => ({
    field: document.querySelector('#uc-question').value,
    answer: document.querySelector('#uc-answer').textContent,
    chips: [...document.querySelectorAll('#uc-followups .uc-chip')].map(b => b.textContent),
    status: document.querySelector('#uc-panel .small.muted:last-of-type') ? document.querySelector('#uc-panel .small.muted:last-of-type').textContent : document.querySelector('#uc-panel').textContent.slice(-220)
  }));
  ok('tapping a chip puts its text in the question field and re-renders an answer with no extra Send',
     after.field === tapped.text && after.answer.length > 20, `field="${after.field.slice(0, 40)}"`);
  ok('the answer after a tap stays the honest local guide, with no AI claim',
     /local guide|not connected|not sent to AI|does not/i.test(after.status + ' ' + after.answer) &&
     !/\bAI (answer|generated|reply)\b(?! *is not)/i.test(after.answer), after.status.slice(0, 90));
  ok('new chips appear after the tapped question', after.chips.length >= 1, after.chips.join(' / '));

  /* stale chips disappear on a route change */
  await page.evaluate(() => { location.hash = '#settings'; }); await sleep(900);
  const stale = await page.evaluate(() => document.querySelectorAll('#uc-followups .uc-chip').length);
  ok('stale chips are removed when the route changes', stale === 0, String(stale));

  /* language: a Hinglish doubt gives Hinglish chips */
  await page.evaluate(() => { location.hash = '#practice'; }); await sleep(800);
  const hi = await ask(page, 'sign convention ka matlab kya hai?'); await closePanel(page);
  ok('a Hinglish doubt gives Hinglish chips', hi.lang === 'hi' && hi.chips.some(c => /ka|kyun|matlab|pehchane|samjhao|sawal/.test(c)), hi.chips.join(' / '));

  const keysAfter = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));
  ok('no new localStorage key was created', keysBefore === keysAfter, keysAfter.slice(0, 80));
  ok('no page errors', errors.length === 0, errors.join(' | ') || 'none');
  ok('no outbound network request', net.length === 0, net.join(' | ') || 'none');
  await browser.close();
}

/* ---------- 1280 ---------- */
{
  const { browser, page, errors, net } = await open(`http://127.0.0.1:${port}/candidate.html#practice`, 1280, 800);
  const r = await ask(page, 'why does the checked answer save?');
  for (let i = 0; i < 6 && r.chips.length === 0; i++) { await sleep(300); const again = await page.evaluate(() => [...document.querySelectorAll('#uc-followups .uc-chip')].map(b => b.textContent)); if (again.length) { r.chips = again; break; } }
  const geo = await page.evaluate(() => {
    const box = document.querySelector('#uc-followups');
    const chips = [...document.querySelectorAll('#uc-followups .uc-chip')];
    const nav = document.querySelector('#uc-dock');
    const b = box ? box.getBoundingClientRect() : null;
    const n = nav ? nav.getBoundingClientRect() : null;
    const small = chips.filter(c => c.getBoundingClientRect().height < 40).length;
    return { chips: chips.length, overlap: !!(b && n && b.bottom > n.top && b.top < n.bottom), small, focusable: chips.every(c => c.tabIndex >= 0) };
  });
  ok('1280x800: chips render, do not overlap the bottom nav, meet the touch size and are focusable',
     geo.chips >= 1 && !geo.overlap && geo.small === 0 && geo.focusable,
     `chips ${geo.chips}, overlap ${geo.overlap}, undersized ${geo.small}, focusable ${geo.focusable}`);
  ok('1280x800: no page errors and no network', errors.length === 0 && net.length === 0, errors.concat(net).join(' | ') || 'none');
  await browser.close();
}

/* ---------- file:// ---------- */
{
  const { browser, page, errors, net } = await open('file://' + path.join(ROOT, 'candidate.html') + '#practice', 360, 640);
  const r = await ask(page, 'what does the sign convention mean here?');
  ok('file:// 360x640: chips appear with no errors and no network',
     r.chips.length >= 1 && errors.length === 0 && net.length === 0, `${r.chips.length} chips; ${errors.concat(net).join(' | ') || 'clean'}`);
  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
