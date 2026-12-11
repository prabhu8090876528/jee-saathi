/* Batch 626 — multi-correct support, exercised on the six-question fixture */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/m26';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b626-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
async function fresh(vp) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(vp || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
  return { ctx, p, errs, reqs };
}
const go = async (p, h) => { await p.goto(`http://127.0.0.1:${port}/candidate.html?fixture=1#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2600)); };
const pick = async (p, id, idx) => { await p.evaluate((a, b) => { const w = document.querySelector('[data-multi-id="' + a + '"]'); const x = w.querySelector('[data-multi-box="' + b + '"]'); x.click(); }, id, idx); await new Promise(r => setTimeout(r, 250)); };
const submit = async (p, id) => { await p.evaluate(a => { const w = document.querySelector('[data-multi-id="' + a + '"]'); w.querySelector('[data-multi-submit]').click(); }, id); await new Promise(r => setTimeout(r, 350)); };
const marksOf = async (p, id) => p.evaluate(a => { const w = document.querySelector('[data-multi-id="' + a + '"]'); const r = w.querySelector('[data-multi-result]'); return r ? r.innerText : ''; }, id);

{
  const { ctx, p, reqs } = await fresh();
  await go(p, 'practice');
  const cards = await p.evaluate(() => document.querySelectorAll('[data-multi-card]').length);
  check(cards === 6, `six fixture questions render (${cards})`);
  const first = await p.evaluate(() => {
    const w = document.querySelector('[data-multi-id="m626-1"]');
    return { line: /Select all correct options/.test(w.innerText), scheme: /Marking:/.test(w.innerText),
      boxes: w.querySelectorAll('input[type="checkbox"]').length, labels: [...w.querySelectorAll('input[type="checkbox"]')].every(i => !!i.getAttribute('aria-label')) };
  });
  check(first.line, '(1) the card says "Select all correct options"');
  check(first.scheme, '(2) the marking scheme is shown on screen');
  check(first.boxes === 4, `(4) the options are real checkbox inputs (${first.boxes})`);
  check(first.labels, '(4) every checkbox has an aria-label');
  await ctx.close();
}

/* minimum one selection */
{
  const { ctx, p } = await fresh();
  await go(p, 'practice');
  await submit(p, 'm626-1');
  const r = await p.evaluate(() => { const w = document.querySelector('[data-multi-id="m626-1"]'); const h = w.querySelector('[data-multi-hint]'); return { hint: h && h.style.display !== 'none', done: !!w.querySelector('[data-multi-result]') }; });
  check(r.hint && !r.done, '(1) submitting with nothing selected is refused with a hint');
  await ctx.close();
}

/* exact set = full marks, partial, wrong, none */
{
  const { ctx, p } = await fresh();
  await go(p, 'practice');
  await pick(p, 'm626-1', 0); await pick(p, 'm626-1', 1);
  await submit(p, 'm626-1');
  const exact = await marksOf(p, 'm626-1');
  check(/Marks: 4/.test(exact), `(2) the exact set earns full marks (${exact.split('\n')[0]})`);
  check(/Missed: none/.test(exact) && /Wrong: none/.test(exact), '(2) the result names right, wrong and missed');
  await pick(p, 'm626-2', 0);
  await submit(p, 'm626-2');
  const partial = await marksOf(p, 'm626-2');
  check(/Marks: 1/.test(partial), `(2) a partial correct answer earns +1 (${partial.split('\n')[0]})`);
  check(/Missed: There is a centripetal acceleration/.test(partial), '(2) the missed option is named');
  await pick(p, 'm626-3', 0); await pick(p, 'm626-3', 3);
  await submit(p, 'm626-3');
  const wrong = await marksOf(p, 'm626-3');
  check(/Marks: -2/.test(wrong), `(2) any wrong option costs -2 (${wrong.split('\n')[0]})`);
  const retry = await p.evaluate(() => window.__multi626.retry());
  check(retry.indexOf('m626-2') >= 0 && retry.indexOf('m626-3') >= 0, `(3) partial and wrong both go to the retry list (${retry.join(',')})`);
  check(retry.indexOf('m626-1') < 0, '(3) an exact answer is not in the retry list');
  await ctx.close();
}

/* the marking function itself, straight from the stated scheme */
{
  const { ctx, p } = await fresh();
  await go(p, 'practice');
  const out = await p.evaluate(() => {
    const q = window.__multi626.fixture[0];
    return { exact: window.__multi626.mark(q, [0, 1]).marks, partial: window.__multi626.mark(q, [0]).marks,
      wrong: window.__multi626.mark(q, [0, 3]).marks, none: window.__multi626.mark(q, []).marks,
      bothWrong: window.__multi626.mark(q, [3]).marks };
  });
  check(out.exact === 4, `full marks for the exact set (${out.exact})`);
  check(out.partial === 1, `+1 for one correct of two (${out.partial})`);
  check(out.wrong === -2, `-2 when a wrong option is picked (${out.wrong})`);
  check(out.none === 0, `0 when nothing is picked (${out.none})`);
  check(out.bothWrong === -2, `-2 when only a wrong option is picked (${out.bothWrong})`);
  await ctx.close();
}

/* layout and network */
for (const w of [320, 390, 1280]) {
  const { ctx, p, errs, reqs } = await fresh({ width: w, height: 800 });
  await go(p, 'practice');
  const bad = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(!bad, `${w}px: no horizontal scroll with the multi cards`);
  check(errs.length === 0, `${w}px: no page errors (${errs.slice(0, 1).join('')})`);
  check(reqs.length === 0, `${w}px: no network request from our code (${reqs.slice(0, 1).join('')})`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
