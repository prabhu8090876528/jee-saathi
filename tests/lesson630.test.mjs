/* Batch 630 — the three kinematics lessons */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/s30';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
const IDS = ['kin-distance-displacement', 'kin-uniform-acceleration', 'kin-graphs'];
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b630-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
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

{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  const rows = await p.evaluate(() => [...document.querySelectorAll('[data-lesson-open]')].map(x => x.getAttribute('data-lesson-open')));
  check(rows.length === 10, `the Coach lists ten lessons (${rows.length})`);
  check(IDS.every(id => rows.includes(id)), 'the three new kinematics lessons appear');
  await ctx.close();
}
for (const id of IDS) {
  const { ctx, p, errs, reqs } = await fresh();
  await go(p, 'ai');
  await p.evaluate(i => window.__lesson622open(i, 0), id);
  await new Promise(r => setTimeout(r, 900));
  const total = await p.evaluate(() => window.__lesson605Data.slides.length);
  let rendered = 0, deva = 0, subOk = true;
  for (let i = 0; i < total; i++) {
    const s = await p.evaluate(() => {
      const root = document.querySelector('[data-lesson-player]');
      const sub = document.querySelector('[data-sub]');
      return { ok: !!root && (root.innerText || '').length > 20, sub: sub ? sub.textContent : '', txt: root ? root.innerText : '' };
    });
    if (s.ok) rendered++;
    if (/[\u0900-\u097F]/.test(s.txt)) deva++;
    if (/Teacher is writing/.test(s.sub)) subOk = false;
    await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="continue"]') || document.querySelector('[data-lesson-player] [data-act="next"]'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 300));
  }
  check(rendered === total, `${id}: all ${total} slides render (${rendered})`);
  check(deva === 0, `${id}: no Devanagari on any slide (${deva})`);
  check(subOk, `${id}: never says "Teacher is writing..."`);
  check(errs.length === 0, `${id}: no page errors`);
  check(reqs.length === 0, `${id}: no network request from our code`);
  await ctx.close();
}
for (const id of IDS) {
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  const key = await p.evaluate(i => { const l = window.__lessons630.list.find(x => x.id === i); const idx = l.slides.findIndex(s => s.type === 'quiz'); return { idx, answer: l.slides[idx].answer }; }, id);
  await p.evaluate(i => window.__lesson622open(i, 0), id);
  await new Promise(r => setTimeout(r, 800));
  await p.evaluate(i => window.__lesson605.goTo(i), key.idx);
  await new Promise(r => setTimeout(r, 600));
  await p.evaluate(a => { const o = document.querySelectorAll('[data-lesson-player] [data-opt]'); if (o[a]) o[a].click(); }, key.answer);
  await new Promise(r => setTimeout(r, 250));
  await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="submit"]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 700));
  const right = await p.evaluate(() => (document.querySelector('[data-lesson-player]').innerText || '').match(/Correct|Incorrect/i));
  check(right && /Correct/.test(right[0]) && !/Incorrect/.test(right[0]), `${id}: the keyed option marks Correct`);
  await ctx.close();
}
{
  const { ctx, p } = await fresh();
  await go(p, 'ai');
  await p.evaluate(() => window.__voice621.mark('kin-graphs', 'no'));
  await go(p, 'ai');
  const tag = await p.evaluate(() => { const el = document.querySelector('[data-lesson-open="kin-graphs"]'); return el ? el.innerText : ''; });
  check(/Revise/.test(tag), `the lesson row shows a Revise tag (${tag.trim().slice(0, 22)})`);
  await ctx.close();
}
for (const w of [320, 390, 1280]) {
  const { ctx, p, errs } = await fresh({ width: w, height: 800 });
  await go(p, 'ai');
  await p.evaluate(() => window.__lesson622open('kin-uniform-acceleration', 0));
  await new Promise(r => setTimeout(r, 900));
  const bad = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(!bad, `${w}px: no horizontal scroll`);
  check(errs.length === 0, `${w}px: no page errors`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
