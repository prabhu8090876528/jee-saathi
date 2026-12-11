/* Batch 628 — the three new lessons open, render, mark and persist */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/n28';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
const IDS = ['uniform-circular', 'friction', 'momentum-collisions'];
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b628-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
async function fresh(vp) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(vp || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
  return { ctx, p, errs, reqs };
}
const go = async (p, h) => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2600)); };

/* seven lessons listed, the three new ones present */
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  const rows = await p.evaluate(() => [...document.querySelectorAll('[data-lesson-open]')].map(x => x.getAttribute('data-lesson-open')));
  /* batch 630 added three lessons: ten in total, and the seven earlier ones must all still be there */
check(rows.length === 10 && ['projectile-motion','newton-laws','work-energy-power','relative-motion-1d','uniform-circular','friction','momentum-collisions'].every(id => rows.includes(id)), `the Coach lists ten lessons with all seven earlier ones (${rows.length})`);
  check(IDS.every(id => rows.includes(id)), 'the three new lessons appear in the list');
  check(rows[0] === 'projectile-motion', 'the sample lesson stays first');
  await ctx.close();
}

/* each lesson: opens, every slide renders, subtitle, lines visible, quick checks */
for (const id of IDS) {
  const { ctx, p, errs, reqs } = await fresh();
  await go(p, 'ai');
  await p.evaluate(i => window.__lesson622open(i, 0), id);
  await new Promise(r => setTimeout(r, 900));
  const total = await p.evaluate(() => window.__lesson605Data.slides.length);
  let rendered = 0, subOk = true, linesOk = true;
  for (let i = 0; i < total; i++) {
    const s = await p.evaluate(() => {
      const root = document.querySelector('[data-lesson-player]');
      const sub = document.querySelector('[data-sub]');
      var idx = 0; try { idx = window.__lesson605.index ? window.__lesson605.index() : (window.__lesson605.state ? window.__lesson605.state().i : 0); } catch (e) { idx = 0; }
      const sl = window.__lesson605Data.slides[idx];
      const needs = sl && (sl.type === 'board' || sl.type === 'notes') && (sl.lines || []).length > 0;
      const panel = document.querySelector('[data-lesson-player] [data-lines]');
      return { ok: !!root && (root.innerText || '').length > 20, sub: sub ? sub.textContent : '', needs, lines: !!panel, panel: panel ? panel.innerText.length : 0 };
    });
    if (s.ok) rendered++;
    if (/Teacher is writing/.test(s.sub)) subOk = false;
    if (s.needs && (!s.lines || s.panel < 10)) linesOk = false;
    await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="continue"]') || document.querySelector('[data-lesson-player] [data-act="next"]'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 300));
  }
  check(rendered === total, `${id}: all ${total} slides render (${rendered})`);
  check(subOk, `${id}: the subtitle never says "Teacher is writing..."`);
  check(linesOk, `${id}: every slide shows its working lines`);
  check(errs.length === 0, `${id}: no page errors (${errs.slice(0, 1).join('')})`);
  check(reqs.length === 0, `${id}: no network request from our code`);
  await ctx.close();
}

/* the keyed option marks Correct, a wrong one Incorrect */
for (const id of IDS) {
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  const key = await p.evaluate(i => {
    const l = window.__lessons628.list.find(x => x.id === i);
    const idx = l.slides.findIndex(s => s.type === 'quiz');
    return { idx, answer: l.slides[idx].answer };
  }, id);
  await p.evaluate(i => window.__lesson622open(i, 0), id);
  await new Promise(r => setTimeout(r, 800));
  await p.evaluate(i => window.__lesson605.goTo(i), key.idx);
  await new Promise(r => setTimeout(r, 600));
  await p.evaluate(a => { const o = document.querySelectorAll('[data-lesson-player] [data-opt]'); if (o[a]) o[a].click(); }, key.answer);
  await new Promise(r => setTimeout(r, 250));
  await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="submit"]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 700));
  const right = await p.evaluate(() => (document.querySelector('[data-lesson-player]').innerText || '').match(/Correct|Incorrect/i));
  check(right && /Correct/.test(right[0]) && !/Incorrect/.test(right[0]), `${id}: the keyed option marks Correct (${right && right[0]})`);
  await p.evaluate(i => window.__lesson605.goTo(i), key.idx);
  await new Promise(r => setTimeout(r, 600));
  await p.evaluate(a => { const o = document.querySelectorAll('[data-lesson-player] [data-opt]'); const w = a === 0 ? 1 : 0; if (o[w]) o[w].click(); }, key.answer);
  await new Promise(r => setTimeout(r, 250));
  await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="submit"]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 700));
  const wrong = await p.evaluate(() => (document.querySelector('[data-lesson-player]').innerText || '').match(/Correct|Incorrect/i));
  check(wrong && /Incorrect/.test(wrong[0]), `${id}: a wrong option marks Incorrect (${wrong && wrong[0]})`);
  await ctx.close();
}

/* status and the Revise tag */
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  await p.evaluate(() => window.__voice621.mark('friction', 'no'));
  await go(p, 'ai');
  const tag = await p.evaluate(() => { const el = document.querySelector('[data-lesson-open="friction"]'); return el ? el.innerText : ''; });
  check(/Revise/.test(tag), `the lesson row shows a Revise tag (${tag.trim().slice(0, 24)})`);
  await ctx.close();
}


/* batch 629: Latin script only, and the slide/answer invariants are unchanged */
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  const out = await p.evaluate(() => {
    const all = [window.__lesson605Data].concat(window.__lessons622 ? window.__lessons622.list : []);
    let deva = [], slides = {}, answers = {};
    all.forEach(L => {
      if (!L || !L.slides) return;
      slides[L.id] = L.slides.length;
      answers[L.id] = L.slides.filter(s => s.type === 'quiz').map(s => s.answer).join(',');
      L.slides.forEach(s => {
        const bits = [s.caption || '', ...(s.lines || []), s.why || '', ...((s.mistakes) || []), s.heading || ''].filter(Boolean);
        bits.forEach(t => { if (/[\u0900-\u097F]/.test(t)) deva.push(L.id + ': ' + t.slice(0, 40)); });
      });
    });
    return { deva, slides, answers, n: all.filter(l => l && l.slides).length };
  });
  check(out.deva.length === 0, `no Devanagari in any lesson line (${out.deva.slice(0, 2).join(' | ') || 'none'})`);
  check(out.n === 10, `all ten lessons are present (${out.n})`);
  check(out.slides['uniform-circular'] === 10 && out.slides['friction'] === 10 && out.slides['momentum-collisions'] === 10,
    `the three 628 lessons still have ten slides each (${out.slides['uniform-circular']}/${out.slides['friction']}/${out.slides['momentum-collisions']})`);
  check(out.answers['uniform-circular'] === '0,0,0' && out.answers['friction'] === '0,0,0' && out.answers['momentum-collisions'] === '0,0,0',
    `the quiz answers are unchanged (${out.answers['uniform-circular']} | ${out.answers['friction']} | ${out.answers['momentum-collisions']})`);
  await ctx.close();
}

/* layout at three widths */
for (const w of [320, 390, 1280]) {
  const { ctx, p, errs } = await fresh({ width: w, height: 800 });
  await go(p, 'ai');
  await p.evaluate(() => window.__lesson622open('momentum-collisions', 0));
  await new Promise(r => setTimeout(r, 900));
  const bad = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(!bad, `${w}px: no horizontal scroll in the lesson`);
  check(errs.length === 0, `${w}px: no page errors`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
