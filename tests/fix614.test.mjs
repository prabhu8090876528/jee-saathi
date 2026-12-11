/* Batch 614 item 1 — the flashcards page polish */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/q4';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b614-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
await p.goto(`http://127.0.0.1:${port}/candidate.html#cards`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2500));
await p.evaluate(() => { try { state.cards = state.cards || []; for (let i = 1; i <= 3; i++) state.cards.push({ id: 'x' + i, front: 'F' + i, back: 'B' + i, due: '2099-01-01', box: 0, created: '2026-01-01' }); if (typeof save === 'function') save(); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub/flashcards`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2800));
const m = await p.evaluate(() => {
  const crumb = (document.querySelector('#fd-screen') || {}).textContent || '';
  const heads = [...document.querySelectorAll('#content h1,#content h2')].map(x => x.textContent.trim()).filter(Boolean);
  const del = document.querySelector('.btn.danger'); const edit = [...document.querySelectorAll('#content .btn')].filter(x => /Edit/.test(x.textContent))[0];
  const d = del ? getComputedStyle(del) : null, e = edit ? getComputedStyle(edit) : null;
  const text = document.querySelector('#content').innerText;
  return { crumb, heads, delBg: d && d.backgroundColor, delBorder: d && d.borderTopColor, delColor: d && d.color,
    editBg: e && e.backgroundColor, editBorder: e && e.borderTopColor, text };
});
check(/AI Hub/.test(m.crumb) && /Flashcards/.test(m.crumb) && m.crumb.indexOf('AI Hub') < m.crumb.indexOf('Flashcards'), `(1) the breadcrumb reads AI Hub / Flashcards (${m.crumb})`);
check(m.heads.length === 1 && /Flashcards/.test(m.heads[0]), `(1) exactly one heading reading Flashcards (${m.heads.join('|')})`);
check(/Saved on this device\. Back up in Settings\./.test(m.text), '(1) the page keeps the one-line device note');
check(/Your own deck\. Not AI-generated\./.test(m.text), '(1) the honesty line is one short sentence');
check(m.delBg === 'rgb(255, 255, 255)' && m.delBorder === 'rgb(179, 57, 43)' && m.delColor === 'rgb(179, 57, 43)', `(1) Delete is a red secondary (${m.delBg} / ${m.delBorder})`);
check(m.editBg === 'rgb(255, 255, 255)', `(1) Edit is unchanged (white, ${m.editBorder})`);
check(errs.length === 0, `(1) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
