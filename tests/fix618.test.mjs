/* Batch 618 — the exact-string word diet */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/y8';
const BEFORE = { library: 16651, formulas: 13570, settings: 15512, books: 15620, review: 10129 };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b618-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 110)));
const text = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2500)); return p.evaluate(() => document.querySelector('#content').innerText); };

/* (a) each item: old fragment gone, new text present */
const lib = await text('library');
check(!/Each pack states exactly what it covers/.test(lib) && /short study packs\. Not full textbook chapters\./.test(lib), '(a1) the Library intro is the short version');
check(/Search above to jump to a concept\./.test(lib), '(a1) the search hint is one short line');
check(!/Keep the idea, the formula and a worked use within reach/.test(lib), '(a2) the Library subtitle is gone');
const f = await text('formulas');
check(!/Formula cards from the/.test(f) && !/Meaning, conditions and a worked use stay attached/.test(f), '(a3) the Formulas subtitle is gone');
check(/formula cards\. Not a full JEE formula set\./.test(f) && !/not a full JEE formula collection/.test(f), '(a3) the Formulas box is one short line');
const st = await text('settings');
check(/Backup includes notes, cards, lectures, study history and tool data\./.test(st), '(a4) backup line 1');
check(/Not included: PDF files, reading positions, open drafts, Coach mode\./.test(st), '(a4) backup line 2');
check(/PDF backup and recovery are separate\. Restore is done per section\./.test(st), '(a4) backup line 3');
check(!/Study backup below: notes, cards/.test(st) && !/No one-click whole-app restore/.test(st), '(a4) the long block is gone');
const rec = await text('review');
check(/Wrong answers return next day\. Correct ones after 1, 2, 4, 8… up to 30 days\./.test(rec) && !/scientifically measured mastery score/.test(rec), '(a5) the Recall note is one line');
const bk = await text('books');
check(/Official NTA 2026 papers and sources\. Nothing is bundled\./.test(bk), '(a6) books intro');
check(/Files stay on this device\. Keep your original\./.test(bk), '(a6) reader card');
check(/Opens in the app\. AI answers are not connected\./.test(bk), '(a6) reader note keeps the AI honesty');
check(/External official sources\. Open in a new tab\./.test(bk), '(a6) official links');

/* (b) the button and link labels are unchanged on eight screens */
const screens = ['today', 'library', 'practice', 'review', 'notebook', 'ai', 'settings', 'books'];
let labelSet = [];
for (const s of screens) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2300));
  labelSet.push(...await p.evaluate(() => [...document.querySelectorAll('#content a, #content button')].map(x => x.textContent.trim()).filter(Boolean)));
}
console.log('LABELS ' + JSON.stringify(labelSet.sort()));
check(labelSet.length > 60, `(b) the eight screens still carry their controls (${labelSet.length} labels)`);
check(labelSet.filter(l => /PDF backup/i.test(l)).length >= 1, '(b) the PDF backup control survives');

/* (c) the text drop table */
const now = {};
for (const s of ['library', 'formulas', 'settings', 'books', 'review']) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2400));
  now[s] = await p.evaluate(() => document.querySelector('#content').innerText.replace(/\s+/g, ' ').trim().length);
}
console.log('TEXT ' + JSON.stringify(now));
for (const s of Object.keys(now)) console.log(`  ${s}: ${BEFORE[s]} -> ${now[s]} (${now[s] < BEFORE[s] ? 'down' : 'UP'})`);
check(Object.keys(now).every(s => now[s] < BEFORE[s]), `(c) every measured screen is shorter (${Object.keys(now).filter(s => now[s] >= BEFORE[s]).join(',') || 'all down'})`);

/* (d) no horizontal scroll, no errors, every script parses */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards']) {
    await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 2200));
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(d) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
const parses = await p.evaluate(() => { let bad = 0; document.querySelectorAll('script').forEach(sc => { if ((sc.type || '').indexOf('json') >= 0) return; try { new Function(sc.textContent); } catch (e) { bad++; } }); return bad; });
check(parses === 0, `(d) every inline script parses (${parses} bad)`);
check(errs.length === 0, `(d) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
