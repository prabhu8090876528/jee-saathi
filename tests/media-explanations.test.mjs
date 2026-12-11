/* Batch AR: the two recorded video explanations.
 * node tests/media-explanations.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const URL = `http://127.0.0.1:${port}/candidate.html`;

async function open(W = 390, H = 844) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mx-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errors = [], net = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  page.on('request', r => { const u = r.url(); if (!u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:') && !u.startsWith('blob:')) net.push(u.slice(0, 70)); });
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await sleep(1700);
  return { browser, page, errors, net };
}
async function startRound(page, id) {
  await page.evaluate(() => { location.hash = '#practice'; }); await sleep(400);
  await page.evaluate(qid => startQuiz([qid], 'Single retained question'), id); await sleep(700);
}
async function answerIt(page) {
  await page.evaluate(() => { const o = document.querySelector('.option'); if (o) o.click(); }); await sleep(250);
  await page.evaluate(() => { const c = document.querySelector('[data-act="quiz-check"]'); if (c && !c.disabled) c.click(); }); await sleep(450);
}

/* 1. the bundled files are byte-identical to the delivered recordings */
{
  const want = {
    'proof-motion-q17-b967958b.mp4': '83a4053e08a084b4e42db4a7cf02084ce461385e31eecee68dd77b40ff983ae9',
    'proof-forces-q2-38fe1813.mp4': '7076ab2dfae21d914094d19ab66e544e9102468a2f467cf74842d35b84d88cb3'
  };
  for (const [f, h] of Object.entries(want)) {
    const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'media', f))).digest('hex');
    ok(`media/${f} is byte-identical (sha256)`, got === h, got.slice(0, 16));
  }
  const map = fs.readFileSync(path.join(ROOT, 'media-explanations.js'), 'utf8');
  ok('the module maps exactly two questions and no more', (map.match(/'(motion|forces|seq|work|bond|permcomb|thermo|mole|atom|trig|quadratic)-?\d*':\s*\{/g) || []).length === 2, 'two entries');
}

/* 2. before and after, on both questions */
for (const [qid, src] of [['motion-16', 'media/proof-motion-q17-b967958b.mp4'], ['forces-1', 'media/proof-forces-q2-38fe1813.mp4']]) {
  const { browser, page, errors, net } = await open();
  await startRound(page, qid);
  const before = await page.evaluate(() => ({ btn: !!document.querySelector('[data-vx-open]'), media: document.querySelectorAll('video').length }));
  ok(`${qid}: no control before the answer is out`, !before.btn && before.media === 0, JSON.stringify(before));
  await answerIt(page);
  const after = await page.evaluate(() => ({ btn: !!document.querySelector('[data-vx-open]'), label: document.querySelector('[data-vx-open]')?.textContent }));
  ok(`${qid}: the control appears after the answer is checked`, after.btn && after.label === 'Watch the video explanation', after.label || 'missing');
  const clicked = await page.evaluate(() => { document.querySelector('[data-vx-open]').click(); return true; });
  await sleep(350);
  const v = await page.evaluate(() => { const vs = document.querySelectorAll('video'); const v0 = vs[0]; return { n: vs.length, src: v0 && v0.getAttribute('src'), autoplay: v0 && v0.autoplay, preload: v0 && v0.preload, controls: v0 && v0.controls, inline: v0 && v0.hasAttribute('playsinline'), cap: document.querySelector('.vx-media figcaption')?.textContent }; });
  ok(`${qid}: tapping creates exactly one video with the right src, no autoplay`,
     clicked && v.n === 1 && v.src === src && v.autoplay === false && v.preload === 'none' && v.controls === true && v.inline === true, JSON.stringify(v));
  ok(`${qid}: the caption says it is a recorded explanation, not AI`,
     v.cap === 'Recorded explanation for this question. Not AI.', v.cap || 'missing');
  await page.evaluate(() => { document.querySelector('[data-vx-close]').click(); }); await sleep(250);
  ok(`${qid}: hide removes the video element`, (await page.evaluate(() => document.querySelectorAll('video').length)) === 0, '');
  await page.evaluate(() => { document.querySelector('[data-vx-open]').click(); }); await sleep(300);
  await page.evaluate(() => { location.hash = '#today'; }); await sleep(700);
  ok(`${qid}: a route change removes the video element`, (await page.evaluate(() => document.querySelectorAll('video').length)) === 0, '');
  ok(`${qid}: no page errors and no external request`, errors.length === 0 && net.length === 0, errors.concat(net).join(' | ') || 'clean');
  await browser.close();
}

/* 3. a different question gets nothing */
{
  const { browser, page } = await open();
  await startRound(page, 'motion-15');
  await answerIt(page);
  const r = await page.evaluate(() => ({ btn: !!document.querySelector('[data-vx-open]'), media: !!document.querySelector('[data-vx-media]') }));
  ok('another question gets no control even after answering', !r.btn && !r.media, JSON.stringify(r));
  await browser.close();
}

/* 4. revealing the solution without answering also shows the control */
{
  const { browser, page } = await open();
  await startRound(page, 'motion-16');
  const before = await page.evaluate(() => !!document.querySelector('[data-vx-open]'));
  await page.evaluate(() => { document.querySelector('[data-pilot-solution]').click(); }); await sleep(400);
  const after = await page.evaluate(() => ({ btn: !!document.querySelector('[data-vx-open]'), worked: !!document.querySelector('[data-pilot-solution-text]') }));
  ok('showing the worked solution without answering also reveals the control', !before && after.btn && after.worked, JSON.stringify(after));
  await browser.close();
}

/* 5. the mistake book carries it inside the collapsed solution panel */
{
  const { browser, page } = await open();
  await startRound(page, 'forces-1');
  await answerIt(page);
  await page.evaluate(() => { location.hash = '#mistakes'; }); await sleep(900);
  const r = await page.evaluate(() => {
    const d = document.querySelector('details.recall');
    const inside = d ? !!d.querySelector('[data-vx-open]') : false;
    const btn = d ? d.querySelector('[data-vx-open]') : null;
    const shown = btn ? (btn.checkVisibility ? btn.checkVisibility() : btn.getBoundingClientRect().height > 0) : false;
    return { hasDetails: !!d, inside, open: d ? d.open : null, visible: shown };
  });
  ok('the mistake book carries the control inside the collapsed worked-solution panel',
     r.hasDetails && r.inside && r.open === false && r.visible === false, JSON.stringify(r));
  await browser.close();
}

/* 6. an unplayable file shows the English message (error event simulated) */
{
  const { browser, page } = await open();
  await startRound(page, 'forces-1');
  await answerIt(page);
  await page.evaluate(() => { document.querySelector('[data-vx-open]').click(); }); await sleep(300);
  await page.evaluate(() => { const v = document.querySelector('video'); v.dispatchEvent(new Event('error')); }); await sleep(200);
  const msg = await page.evaluate(() => { const e = document.querySelector('.vx-media-error'); return e && !e.hidden ? e.textContent : null; });
  ok('an unplayable video shows the short English message', /could not play the video/.test(msg || ''), msg || 'none');
  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
