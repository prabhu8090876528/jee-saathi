/* Batch 620 — first-run onboarding */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/o1';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b620-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const URL = h => `http://127.0.0.1:${port}/candidate.html#${h}`;

async function fresh(opts = {}) {
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(opts.viewport || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 110)));
  if (opts.seed) await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, opts.seed);
  if (opts.corrupt) await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', v); } catch (e) {} }, opts.corrupt);
  if (opts.raw) await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', v); } catch (e) {} }, JSON.stringify(opts.raw));
  return { ctx, p, errs };
}
const go = async (p, h) => { await p.goto(URL(h), { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2400)); };
const state = p => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('jee-saathi-onboarding-v1')); } catch (e) { return null; } });
const sheet = p => p.evaluate(() => !!document.querySelector('[data-onb-sheet]'));
const click = async (p, sel) => { await p.evaluate(s => document.querySelector(s).click(), sel); await new Promise(r => setTimeout(r, 350)); };

/* (a) fresh load: dialog, step 1, defaults */
{
  const { ctx, p } = await fresh();
  await go(p, 'today');
  check(await sheet(p), '(a) a fresh load shows the dialog');
  const st = await p.evaluate(() => (document.querySelector('[data-onb-step]') || {}).textContent);
  check(st === '1 / 2', `(a) the indicator reads 1 / 2 (${st})`);
  const sel = await p.evaluate(() => [...document.querySelectorAll('[data-onb-act][aria-pressed="true"]')].map(x => x.getAttribute('data-onb-act')));
  check(sel.includes('year:2028') && sel.includes('cls:11'), `(a) 2028 and Class 11 are pre-selected (${sel.join(',')})`);
  await ctx.close();
}

/* (b) full walk-through */
{
  const { ctx, p } = await fresh();
  await go(p, 'today');
  await click(p, '[data-onb-act="year:2029"]');
  await click(p, '[data-onb-act="cls:12"]');
  await click(p, '[data-onb-act="next"]');
  const rows = await p.evaluate(() => document.querySelectorAll('[data-onb-sheet] [data-subject-dot]').length);
  check(rows === 3, `(b) step 2 shows three rows (${rows})`);
  await click(p, '[data-onb-act="next"]');
  const s2 = await state(p);
  check(!(await sheet(p)), '(b) Start studying closes the dialog');
  check(s2 && s2.year === 2029 && s2.cls === '12' && s2.done === true && s2.skipped === false && s2.goalMin === undefined, `(b) the stored profile is 2029/12/90 (${JSON.stringify(s2)})`);
  check(await p.evaluate(() => /today/.test(location.hash)), `(b) it lands on #today (${await p.evaluate(() => location.hash)})`);
  await ctx.close();
}

/* (c) repeat load: no dialog, and never created */
{
  const { ctx, p } = await fresh({ seed: SEED });
  await p.evaluateOnNewDocument(() => { window.__sawDialog = false; new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && (n.hasAttribute && n.hasAttribute('data-onb-sheet') || (n.querySelector && n.querySelector('[data-onb-sheet]')))) window.__sawDialog = true; })); }).observe(document.documentElement, { childList: true, subtree: true }); });
  await go(p, 'today');
  check(!(await sheet(p)), '(c) no dialog on a repeat load');
  check(!(await p.evaluate(() => window.__sawDialog)), '(c) no dialog node was ever created');
  await ctx.close();
}

/* (d) skip on step 1 */
{
  const { ctx, p } = await fresh();
  await go(p, 'today');
  await click(p, '[data-onb-act="skip"]');
  const s3 = await state(p);
  check(!(await sheet(p)) && s3 && s3.skipped === true && s3.year === 2028 && s3.cls === '11' && s3.done === true, `(d) Skip stores the defaults and closes (${JSON.stringify(s3)})`);
  await ctx.close();
}

/* (e) Escape and Back */
{
  const { ctx, p } = await fresh();
  await go(p, 'today');
  await click(p, '[data-onb-act="year:2029"]');
  await click(p, '[data-onb-act="next"]');
  await click(p, '[data-onb-act="back"]');
  const kept = await p.evaluate(() => [...document.querySelectorAll('[data-onb-act][aria-pressed="true"]')].map(x => x.getAttribute('data-onb-act')));
  check(kept.includes('year:2029'), `(e) Back returns to step 1 with the earlier choice kept (${kept.join(',')})`);
  await p.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 400));
  const s4 = await state(p);
  check(!(await sheet(p)) && s4 && s4.skipped === true, '(e) Escape closes like Skip');
  await ctx.close();
}

/* (f) Settings card */
{
  const { ctx, p } = await fresh({ seed: { ...SEED, year: 2029, cls: '12' } });
  await go(p, 'settings');
  const line = await p.evaluate(() => (document.querySelector('[data-setup-line]') || {}).textContent);
  check(/Exam 2029/.test(line || '') && /Class 12/.test(line || '') && !/Goal/.test(line || ''), `(f) the setup card reads the stored values, with no goal (${line})`);
  await click(p, '[data-onb-edit]');
  check(await sheet(p), '(f) Edit setup reopens the sheet');
  const pre = await p.evaluate(() => [...document.querySelectorAll('[data-onb-act][aria-pressed="true"]')].map(x => x.getAttribute('data-onb-act')));
  check(pre.includes('year:2029') && pre.includes('cls:12'), `(f) it is pre-filled from the saved values (${pre.join(',')})`);
  await click(p, '[data-onb-act="year:2027"]');
  await click(p, '[data-onb-act="next"]');
  await click(p, '[data-onb-act="next"]');
  check((await state(p)).year === 2027, '(f) saving changes the stored value');
  await click(p, '[data-onb-again]');
  check(await sheet(p), '(f) Show intro again reopens the sheet');
  await ctx.close();
}

/* (g) corrupt and done:false */
{
  const { ctx, p, errs } = await fresh({ corrupt: '{bad' });
  await go(p, 'today');
  check(await sheet(p), '(g) a corrupt value shows the dialog');
  check(errs.length === 0, `(g) no page error on a corrupt value (${errs.slice(0, 1).join('')})`);
  await ctx.close();
  const b2 = await fresh({ raw: { done: false, skipped: false, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' } });
  await go(b2.p, 'today');
  check(await sheet(b2.p), '(g) done:false shows the dialog');
  await b2.ctx.close();
}

/* (h) 360x640 layout and the focus trap */
{
  const { ctx, p } = await fresh({ viewport: { width: 360, height: 640 } });
  await go(p, 'today');
  const m = await p.evaluate(() => ({ hx: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    next: (() => { const b2 = document.querySelector('[data-onb-act="next"]').getBoundingClientRect(); return b2.bottom <= window.innerHeight && b2.top >= 0; })(),
    skip: (() => { const b3 = document.querySelector('[data-onb-act="skip"]').getBoundingClientRect(); return b3.bottom <= window.innerHeight && b3.top >= 0; })(),
    bodyLocked: getComputedStyle(document.body).overflow }));
  check(!m.hx, '(h) no horizontal scroll at 360x640');
  check(m.next && m.skip, `(h) Next and Skip are fully visible without scrolling (${m.next}, ${m.skip})`);
  check(m.bodyLocked === 'hidden', `(h) the page behind is locked (${m.bodyLocked})`);
  for (let i = 0; i < 10; i++) await p.keyboard.press('Tab');
  const inside = await p.evaluate(() => !!document.querySelector('[data-onb-sheet]') && document.querySelector('[data-onb-sheet]').contains(document.activeElement));
  check(inside, '(h) Tab stays inside the sheet after ten presses');
  await ctx.close();
}

/* (i) deep link */
{
  const { ctx, p } = await fresh();
  await go(p, 'learn/motion');
  check(await sheet(p), '(i) a first visit through a deep link shows the dialog');
  await click(p, '[data-onb-act="skip"]');
  check(await p.evaluate(() => /learn\/motion/.test(location.hash)), `(i) finishing keeps the deep link (${await p.evaluate(() => location.hash)})`);
  await go(p, 'learn/motion');
  check(!(await sheet(p)), '(i) a repeat visit shows none');
  await ctx.close();
}

/* (j) errors, scripts, keys, network */
{
  const { ctx, p, errs } = await fresh();
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await go(p, 'today');
  const before = await p.evaluate(() => Object.keys(localStorage).sort());
  await click(p, '[data-onb-act="skip"]');
  const after = await p.evaluate(() => Object.keys(localStorage).sort());
  const added = after.filter(k => !before.includes(k));
  check(added.length === 1 && added[0] === 'jee-saathi-onboarding-v1', `(j) exactly one new key appears (${added.join(',')})`);
  check(reqs.length === 0, `(j) no new network request (${reqs.slice(0, 1).join('')})`);
  const parses = await p.evaluate(() => { let bad = 0; document.querySelectorAll('script').forEach(sc => { if ((sc.type || '').indexOf('json') >= 0) return; try { new Function(sc.textContent); } catch (e) { bad++; } }); return bad; });
  check(parses === 0, `(j) every inline script parses (${parses} bad)`);
  check(errs.length === 0, `(j) no page errors (${errs.slice(0, 1).join('')})`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
