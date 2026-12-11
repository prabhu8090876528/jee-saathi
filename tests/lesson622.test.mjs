/* Batch 622 — the three new lessons open, render, mark and persist */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/l22';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
const IDS = ['newton-laws', 'work-energy-power', 'relative-motion-1d'];
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b622-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
async function fresh(vp) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(vp || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
  return { ctx, p, errs, reqs };
}
const go = async (p, h) => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2500)); };

/* the list */
{
  const { ctx, p, errs } = await fresh();
  await go(p, 'ai');
  const rows = await p.evaluate(() => [...document.querySelectorAll('[data-lesson-open]')].map(x => x.getAttribute('data-lesson-open')));
  /* batch 628 added three lessons, so the list is longer; the 622 lessons must all still be there */
  check(rows.length >= 4 && IDS.every(id => rows.includes(id)), `the Coach lists every lesson including the 622 ones (${rows.length})`);
  check(IDS.every(id => rows.includes(id)), 'the three new lessons appear in the list');
  check(rows[0] === 'projectile-motion', 'the sample lesson stays first');
  check(errs.length === 0, `no page errors on the list (${errs.slice(0, 1).join('')})`);
  await ctx.close();
}

/* each lesson opens, every slide renders, next/back to the end */
for (const id of IDS) {
  const { ctx, p, errs } = await fresh();
  await go(p, 'ai');
  await p.evaluate(i => window.__lesson622open(i, 0), id);
  await new Promise(r => setTimeout(r, 900));
  const opened = await p.evaluate(() => !!document.querySelector('[data-lesson-player]'));
  check(opened, `${id}: opens in the player`);
  const total = await p.evaluate(() => window.__lesson605Data.slides.length);
  let rendered = 0;
  for (let i = 0; i < total; i++) {
    const ok = await p.evaluate(() => !!document.querySelector('[data-lesson-player]') && (document.querySelector('[data-lesson-player]').innerText || '').length > 20);
    if (ok) rendered++;
    await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="continue"]') || document.querySelector('[data-lesson-player] [data-act="next"]'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 320));
  }
  check(rendered === total, `${id}: all ${total} slides render (${rendered})`);
  check(errs.length === 0, `${id}: no page errors (${errs.slice(0, 1).join('')})`);
  await ctx.close();
}



/* the Newton board draws exactly one arrow per force */
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  await p.evaluate(() => window.__lesson622open('newton-laws', 0));
  await new Promise(r => setTimeout(r, 800));
  const board = await p.evaluate(() => {
    const s2 = window.__lesson605Data.slides.find(x => x.type === 'board');
    return { strokes: s2.strokes.length, arrows: (s2.arrows || []).length, kinds: s2.arrows || [],
      coloured: s2.strokes.filter(x => x.c === 'blue' || x.c === 'green' || x.c === 'red').length,
      labels: (s2.texts || []).map(t => t.t) };
  });
  check(board.arrows === 3, `the Newton board declares three force arrows (${board.arrows})`);
  check(board.kinds.join(',') === 'weight,normal,along', `the arrows are weight, normal and along-slope (${board.kinds.join(',')})`);
  check(board.coloured === 3, `exactly three coloured strokes are drawn (${board.coloured})`);
  check(board.labels.length === 3 && board.labels.some(t => /^N/.test(t)) && board.labels.some(t => /W = mg/.test(t)), `each arrow has one label (${board.labels.join(' | ')})`);
  await ctx.close();
}

/* the calculation lines must be visible on board and notes slides */
for (const id of IDS) {
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  await p.evaluate(i => window.__lesson622open(i, 0), id);
  await new Promise(r => setTimeout(r, 800));
  const kinds = await p.evaluate(() => window.__lesson605Data.slides.map((s, i) => ({ i, type: s.type, lines: (s.lines || []).length })));
  for (const k of kinds.filter(k => (k.type === 'board' || k.type === 'notes') && k.lines)) {
    await p.evaluate(i => window.__lesson605.goTo(i), k.i);
    await new Promise(r => setTimeout(r, 600));
    const seen = await p.evaluate(() => {
      const panel = document.querySelector('[data-lesson-player] [data-lines]');
      if (!panel) return { ok: false, n: 0 };
      const rows = [...panel.querySelectorAll('[data-line]')];
      const box = panel.getBoundingClientRect();
      const nav = document.querySelector('#bottomnav');
      const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
      const inside = rows.every(r => { const b = r.getBoundingClientRect(); return b.bottom <= navTop + 1 && b.top >= 0; });
      return { ok: inside && rows.length > 0, n: rows.length, text: panel.innerText.slice(0, 40) };
    });
    check(seen.ok, `${id} slide ${k.i + 1} (${k.type}): ${seen.n} calculation lines are visible and above the nav`);
  }
  await ctx.close();
}

/* a quick check marks right and wrong correctly */
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  await p.evaluate(() => window.__lesson622open('newton-laws', 0));
  await new Promise(r => setTimeout(r, 800));
  await p.evaluate(() => window.__lesson605.goTo(2));
  await new Promise(r => setTimeout(r, 700));
  const opts = await p.evaluate(() => [...document.querySelectorAll('[data-lesson-player] [data-opt]')].map(x => x.textContent.trim()));
  check(opts.length === 4, `the Newton quick check shows four options (${opts.length})`);
  // the key is index 2 (30 N) — pick it
  await p.evaluate(() => { const o = document.querySelectorAll('[data-lesson-player] [data-opt]'); if (o[2]) o[2].click(); });
  await new Promise(r => setTimeout(r, 300));
  await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="submit"]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 800));
  const right = await p.evaluate(() => (document.querySelector('[data-lesson-player]').innerText || '').match(/Correct|Incorrect/i));
  check(right && /Correct/.test(right[0]) && !/Incorrect/.test(right[0]), `the keyed option is marked correct (${right && right[0]})`);
  await p.evaluate(() => window.__lesson605.goTo(2));
  await new Promise(r => setTimeout(r, 700));
  await p.evaluate(() => { const o = document.querySelectorAll('[data-lesson-player] [data-opt]'); if (o[0]) o[0].click(); });
  await new Promise(r => setTimeout(r, 300));
  await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="submit"]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 800));
  const wrong = await p.evaluate(() => (document.querySelector('[data-lesson-player]').innerText || '').match(/Correct|Incorrect/i));
  check(wrong && /Incorrect/.test(wrong[0]), `a wrong option is marked incorrect (${wrong && wrong[0]})`);
  await ctx.close();
}

/* lesson status and the Revise tag */
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  await p.evaluate(() => window.__voice621.mark('newton-laws', 'no'));
  await go(p, 'ai');
  const tag = await p.evaluate(() => { const el = document.querySelector('[data-lesson-open="newton-laws"]'); return el ? el.innerText : ''; });
  check(/Revise/.test(tag), `the lesson row shows a Revise tag (${tag.trim().slice(0, 30)})`);
  const stored = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('lesson-status-v1') || '{}'); } catch (e) { return {}; } });
  check(stored['newton-laws'] && stored['newton-laws'].status === 'no', 'the lesson status is stored');
  await ctx.close();
}

/* no horizontal scroll, no network */
for (const w of [320, 390, 1280]) {
  const { ctx, p, errs, reqs } = await fresh({ width: w, height: 800 });
  await go(p, 'ai');
  await p.evaluate(() => window.__lesson622open('work-energy-power', 0));
  await new Promise(r => setTimeout(r, 900));
  const bad = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(!bad, `(e) ${w}px: no horizontal scroll in the lesson`);
  check(errs.length === 0, `(e) ${w}px: no page errors (${errs.slice(0, 1).join('')})`);
  check(reqs.length === 0, `(e) ${w}px: no network request from our code (${reqs.slice(0, 1).join('')})`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
