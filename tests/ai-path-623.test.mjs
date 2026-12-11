/* Batch 623 — the AI path, MOCK ONLY. No provider is contacted. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/a23';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b623-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
async function fresh(opts = {}) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport({ width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
  if (opts.mockOn) await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ai.path.mock', '1'); } catch (e) {} });
  return { ctx, p, errs, reqs };
}
const go = async (p, h) => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2400)); };

/* the interface, the switch, the label */
{
  const { ctx, p, reqs } = await fresh();
  await go(p, 'settings');
  const api = await p.evaluate(() => ({ provider: window.__ai623.provider(), label: window.__ai623.label, on: window.__ai623.on(), state: window.__ai623.state() }));
  check(api.provider === 'mock', `(1) the default provider is mock (${api.provider})`);
  check(api.on === false, '(2) the AI helper is off by default');
  check(/switched off until a key is entered/.test(api.state.text), `(2) with no key it says the path is off (${api.state.text})`);
  check(api.label === 'AI answer, unverified. Check with your lesson or teacher.', `(1) the visible label is exact (${api.label})`);
  const row = await p.evaluate(() => { const el = document.querySelector('[data-ai-helper]'); return el ? el.innerText : ''; });
  check(/AI helper/.test(row) && /Off/.test(row), `(2) the Settings row exists and reads Off (${row.split('\n')[1] || ''})`);
  check(await p.evaluate(() => !!document.querySelector('#ai-helper-key')), '(2) the key field is present');
  check(reqs.length === 0, `(2) entering the page makes no network request (${reqs.slice(0, 1).join('')})`);
  await ctx.close();
}

/* a key does not turn anything on, and never leaves the device */
{
  const { ctx, p, reqs } = await fresh();
  await go(p, 'settings');
  await p.type('#ai-helper-key', 'test-key-not-real');
  await p.evaluate(() => document.querySelector('[data-ai-helper-save]').click());
  await new Promise(r => setTimeout(r, 400));
  const after = await p.evaluate(() => ({ hasKey: window.__ai623.hasKey(), on: window.__ai623.on(), state: window.__ai623.state(), stored: Object.keys(localStorage) }));
  check(after.hasKey, '(2) the key is held for the session');
  check(after.on === false, '(2) entering a key does not switch the helper on');
  check(!after.stored.some(k => /key/i.test(k)), `(2) the key is not written to storage (${after.stored.join(',')})`);
  check(reqs.length === 0, '(2) entering a key makes no network request');
  await ctx.close();
}

/* the mock answer, the label, and the unverified flag */
{
  const { ctx, p } = await fresh({ mockOn: true });
  await go(p, 'settings');
  const r = await p.evaluate(() => window.__ai623.ask({ question: 'why is horizontal velocity constant?', lessonContext: { topic: 'Projectile Motion' }, mode: 'doubt' }));
  check(/^\[MOCK\]/.test(r.text), `(1) the mock reply is clearly fake (${r.text.slice(0, 18)}...)`);
  check(r.provider === 'mock', '(1) the reply names its provider');
  check(r.verified === false, '(1) every answer is marked unverified');
  check(r.label === 'AI answer, unverified. Check with your lesson or teacher.', '(1) the reply carries the label');
  await ctx.close();
}

/* personal fields never reach the provider context */
{
  const { ctx, p } = await fresh();
  await go(p, 'settings');
  const ctxOut = await p.evaluate(() => window.__ai623.context('my question', { topic: 'Newton', title: 'Newton', name: 'Prabhu', email: 'a@b.c', age: 17, dob: '2008-01-01', dateOfBirth: '2008-01-01', fullName: 'Prabhu X' }, 'doubt'));
  const keys = Object.keys(ctxOut);
  check(!keys.some(k => ['name', 'fullName', 'email', 'age', 'dob', 'dateOfBirth'].includes(k)), `(4) no personal field survives (${keys.join(',')})`);
  check(ctxOut.question === 'my question' && ctxOut.lessonTopic === 'Newton', `(4) only the question and the topic are kept (${JSON.stringify(ctxOut)})`);
  check(await p.evaluate(() => window.__ai623.personal.length >= 6), '(4) the personal-field list is explicit');
  await ctx.close();
}

/* adapters: not enabled, and the :free guard */
{
  const { ctx, p } = await fresh();
  await go(p, 'settings');
  const res = await p.evaluate(async () => {
    const out = {};
    for (const name of ['groq', 'openrouter', 'cloudflare']) {
      window.__ai623.cfg.provider = name;
      try { await window.__ai623.ask({ question: 'q' }); out[name] = 'RESOLVED'; }
      catch (e) { out[name] = e.message; }
    }
    window.__ai623.cfg.provider = 'mock';
    out.freeOk = (function () { try { return window.__ai623.freeOnly('x/y:free'); } catch (e) { return 'THREW'; } })();
    out.freeBad = (function () { try { window.__ai623.freeOnly('x/y'); return 'ALLOWED'; } catch (e) { return e.message; } })();
    return out;
  });
  check(res.groq === 'not enabled: no key entered', `(1) groq adapter refuses (${res.groq})`);
  check(res.openrouter === 'not enabled: no key entered', `(1) openrouter adapter refuses (${res.openrouter})`);
  check(res.cloudflare === 'not enabled: no key entered', `(1) cloudflare adapter refuses (${res.cloudflare})`);
  check(res.freeOk === 'x/y:free', `(1) a :free model id is accepted (${res.freeOk})`);
  check(/must end in :free/.test(String(res.freeBad)), `(1) a non-:free model id is rejected (${res.freeBad})`);
  await ctx.close();
}

/* the doubt sheet: off behaves as today, on shows the labelled mock */
{
  const { ctx, p } = await fresh();
  await go(p, 'today');
  await p.evaluate(() => window.__lesson605.open(0));
  await new Promise(r => setTimeout(r, 1500));
  await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="doubt"]').click());
  await new Promise(r => setTimeout(r, 800));
  await p.evaluate(() => { const b = document.querySelector('[data-doubt-send]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 700));
  const off = await p.evaluate(() => !!document.querySelector('[data-ai-answer]'));
  check(!off, '(3) with AI off the doubt sheet shows no AI answer');
  await ctx.close();
  const on = await fresh({ mockOn: true });
  await go(on.p, 'today');
  await on.p.evaluate(() => window.__lesson605.open(0));
  await new Promise(r => setTimeout(r, 1500));
  await on.p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="doubt"]').click());
  await new Promise(r => setTimeout(r, 800));
  await on.p.evaluate(() => { const b = document.querySelector('[data-doubt-input]'); if (b) b.value = 'test doubt'; const s2 = document.querySelector('[data-doubt-send]'); if (s2) s2.click(); });
  await new Promise(r => setTimeout(r, 900));
  const shown = await on.p.evaluate(() => { const a = document.querySelector('[data-ai-answer]'); return a ? { text: a.innerText, label: (a.querySelector('[data-ai-label]') || {}).textContent } : null; });
  check(shown && /\[MOCK\]/.test(shown.text), `(3) with the mock on the sheet shows the mock answer (${shown && shown.text.slice(0, 16)})`);
  check(shown && shown.label === 'AI answer, unverified. Check with your lesson or teacher.', '(3) the label is visible above the answer');
  await on.ctx.close();
}

/* no network from our code, no page errors */
{
  const { ctx, p, errs, reqs } = await fresh({ mockOn: true });
  await go(p, 'today');
  await p.evaluate(() => window.__ai623.ask({ question: 'q', lessonContext: { topic: 't' } }));
  await new Promise(r => setTimeout(r, 600));
  check(reqs.length === 0, `(7) no network request from our code (${reqs.slice(0, 1).join('')})`);
  check(errs.length === 0, `(7) no page errors (${errs.slice(0, 1).join('')})`);
  const parses = await p.evaluate(() => { let bad = 0; document.querySelectorAll('script').forEach(sc => { if ((sc.type || '').indexOf('json') >= 0) return; try { new Function(sc.textContent); } catch (e) { bad++; } }); return bad; });
  check(parses === 0, `(7) every inline script parses (${parses} bad)`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
